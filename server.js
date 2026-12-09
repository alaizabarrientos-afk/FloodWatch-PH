'use strict';

const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config.json');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ---------- secret for login tokens ---------- */
let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  const secretFile = path.join(DATA_DIR, 'jwt.secret');
  if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(48).toString('hex'));
  SECRET = fs.readFileSync(secretFile, 'utf8').trim();
}

/* ---------- database ---------- */
const db = new Database(path.join(DATA_DIR, 'floodwatch.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'resident',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  level TEXT NOT NULL,
  location_text TEXT,
  description TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  photo TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS votes (
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  vote INTEGER NOT NULL,
  PRIMARY KEY (report_id, user_id)
);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  author_id INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
`);

const LEVELS = ['ankle', 'knee', 'waist'];
const STATUSES = ['pending', 'verified', 'rejected', 'resolved'];
const SEVERITIES = ['info', 'warning', 'danger'];
const ACTIVE_MS = (config.activeHours || 24) * 3600 * 1000;

/* ---------- first-run admin account ---------- */
if (!db.prepare("SELECT id FROM users WHERE role = 'admin'").get()) {
  const email = (process.env.ADMIN_EMAIL || 'admin@floodwatch.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  db.prepare('INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?,?,?,?,?,?)')
    .run('Barangay Admin', email, '', bcrypt.hashSync(password, 10), 'admin', Date.now());
  console.log('Admin account created: ' + email);
  if (!process.env.ADMIN_PASSWORD) {
    console.log('WARNING: using the default admin password "ChangeMe123!". Set ADMIN_PASSWORD before first run, or change it.');
  }
}

/* ---------- helpers ---------- */
function bad(res, msg, code) { return res.status(code || 400).json({ error: msg }); }

function distanceM(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function cleanText(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

function savePhoto(dataUrl) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 4 || buf.length > 4000000) return null;
  if (!(buf[0] === 0xff && buf[1] === 0xd8)) return null; // must be a real JPEG
  const name = crypto.randomBytes(12).toString('hex') + '.jpg';
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return '/uploads/' + name;
}
function deletePhoto(p) {
  if (!p) return;
  try { fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(p))); } catch (e) { /* already gone */ }
}

function userFromToken(t) {
  if (!t) return null;
  try {
    const p = jwt.verify(t, SECRET);
    return db.prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?').get(p.id) || null;
  } catch (e) { return null; }
}
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const u = userFromToken(h.startsWith('Bearer ') ? h.slice(7) : null);
  if (!u) return bad(res, 'Please log in.', 401);
  req.user = u;
  next();
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return bad(res, 'Admin access only.', 403);
  next();
}
function makeToken(u) { return jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' }); }

/* simple login throttle: 5 failures per 15 minutes per IP + email */
const fails = new Map();
const WINDOW = 15 * 60 * 1000;
function throttled(key) {
  const e = fails.get(key);
  if (!e) return false;
  if (Date.now() - e.t >= WINDOW) { fails.delete(key); return false; }
  return e.n >= 5;
}
function recordFail(key) {
  const e = fails.get(key) || { n: 0, t: 0 };
  e.n += 1; e.t = Date.now();
  fails.set(key, e);
}

/* ---------- live updates (Server-Sent Events) ---------- */
const clients = new Set();
function broadcast(event, data) {
  const msg = 'event: ' + event + '\ndata: ' + JSON.stringify(data || {}) + '\n\n';
  for (const c of clients) { try { c.write(msg); } catch (e) { /* client gone */ } }
}

/* ---------- report queries ---------- */
const REPORT_SQL = `
SELECT r.*, u.name AS reporter_name,
  (SELECT COUNT(*) FROM votes v WHERE v.report_id = r.id AND v.vote = 1)  AS confirms,
  (SELECT COUNT(*) FROM votes v WHERE v.report_id = r.id AND v.vote = -1) AS disputes,
  (SELECT vote FROM votes v WHERE v.report_id = r.id AND v.user_id = @me) AS my_vote
FROM reports r JOIN users u ON u.id = r.user_id`;

function shape(r, user) {
  const o = {
    id: r.id, level: r.level, location_text: r.location_text, description: r.description,
    lat: r.lat, lng: r.lng, photo: r.photo, status: r.status, admin_note: r.admin_note,
    created_at: r.created_at, updated_at: r.updated_at,
    confirms: r.confirms, disputes: r.disputes, my_vote: r.my_vote || 0,
    mine: r.user_id === user.id
  };
  if (user.role === 'admin') o.reporter = r.reporter_name;
  return o;
}
function getReport(id, user) {
  return db.prepare(REPORT_SQL + ' WHERE r.id = @id').get({ id, me: user.id });
}
function canSee(r, user) {
  if (user.role === 'admin' || r.user_id === user.id) return true;
  return (r.status === 'pending' || r.status === 'verified') && r.created_at > Date.now() - ACTIVE_MS;
}

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  next();
});
app.use(express.json({ limit: '6mb' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public')));

/* ----- public config ----- */
app.get('/api/config', (req, res) => {
  res.json({
    barangay: config.barangay,
    activeHours: config.activeHours || 24,
    evacuationCenters: config.evacuationCenters || [],
    emergencyContacts: config.emergencyContacts || []
  });
});

/* ----- auth ----- */
app.post('/api/auth/register', (req, res) => {
  const b = req.body || {};
  const name = cleanText(b.name, 80);
  const email = cleanText(b.email, 120).toLowerCase();
  const phone = cleanText(b.phone, 30);
  const password = String(b.password || '');
  if (name.length < 2) return bad(res, 'Please enter your full name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, 'Please enter a valid email address.');
  if (password.length < 8) return bad(res, 'Password must be at least 8 characters.');
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return bad(res, 'That email is already registered.', 409);
  const info = db.prepare('INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?,?,?,?,?,?)')
    .run(name, email, phone, bcrypt.hashSync(password, 10), 'resident', Date.now());
  const u = db.prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: makeToken(u), user: u });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanText((req.body || {}).email, 120).toLowerCase();
  const password = String((req.body || {}).password || '');
  const key = req.ip + '|' + email;
  if (throttled(key)) return bad(res, 'Too many failed attempts. Please try again in 15 minutes.', 429);
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    recordFail(key);
    return bad(res, 'Incorrect email or password.', 401);
  }
  fails.delete(key);
  const u = { id: row.id, name: row.name, email: row.email, phone: row.phone, role: row.role };
  res.json({ token: makeToken(u), user: u });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

/* ----- resident management (admin only) ----- */
app.get('/api/admin/residents', auth, adminOnly, (req, res) => {
  const residents = db.prepare(`
    SELECT id, name, email, phone, created_at
    FROM users
    WHERE role = 'resident'
    ORDER BY name COLLATE NOCASE ASC
  `).all();
  res.json(residents);
});

app.get('/api/admin/residents/:id', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return bad(res, 'Invalid resident ID.', 400);

  const resident = db.prepare(`
    SELECT id, name, email, phone, created_at
    FROM users
    WHERE id = ? AND role = 'resident'
  `).get(id);
  if (!resident) return bad(res, 'Resident not found.', 404);

  const reports = db.prepare(REPORT_SQL + ' WHERE r.user_id = @residentId ORDER BY r.created_at DESC LIMIT 500')
    .all({ me: req.user.id, residentId: id })
    .map(r => shape(r, req.user));
  res.json({ resident, reports });
});

/* ----- reports ----- */
app.get('/api/reports', auth, (req, res) => {
  let sql = REPORT_SQL;
  const params = { me: req.user.id };
  const where = [];
  if (req.user.role === 'admin') {
    if (STATUSES.includes(req.query.status)) { where.push('r.status = @status'); params.status = req.query.status; }
  } else {
    where.push("((r.status IN ('pending','verified') AND r.created_at > @since) OR r.user_id = @me)");
    params.since = Date.now() - ACTIVE_MS;
  }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY r.created_at DESC LIMIT 500';
  res.json(db.prepare(sql).all(params).map(r => shape(r, req.user)));
});

app.get('/api/reports/:id', auth, (req, res) => {
  const r = getReport(Number(req.params.id), req.user);
  if (!r || !canSee(r, req.user)) return bad(res, 'Report not found.', 404);
  res.json(shape(r, req.user));
});

app.post('/api/reports', auth, (req, res) => {
  const b = req.body || {};
  if (!LEVELS.includes(b.level)) return bad(res, 'Please choose a flood level.');
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return bad(res, 'Please mark the flood location on the map.');
  const c = config.barangay;
  if (distanceM(lat, lng, c.center[0], c.center[1]) > c.radiusMeters) {
    return bad(res, 'That location is outside ' + c.name + '. Please choose a spot inside the dashed circle.');
  }
  const recent = db.prepare('SELECT COUNT(*) AS n FROM reports WHERE user_id = ? AND created_at > ?')
    .get(req.user.id, Date.now() - 3600000).n;
  if (recent >= 10 && req.user.role !== 'admin') return bad(res, 'Too many reports in the last hour. Please try again later.', 429);

  let photo = null;
  if (b.photo) {
    photo = savePhoto(b.photo);
    if (!photo) return bad(res, 'Invalid photo. Please upload a JPEG image under 4 MB.');
  }
  const location_text = cleanText(b.location_text, 120);
  if (!location_text) { deletePhoto(photo); return bad(res, 'Please enter the street or landmark.'); }

  const now = Date.now();
  const status = req.user.role === 'admin' ? 'verified' : 'pending';
  const info = db.prepare(`INSERT INTO reports
    (user_id, level, location_text, description, lat, lng, photo, status, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(req.user.id, b.level, location_text, cleanText(b.description, 300), lat, lng, photo, status, now, now);
  broadcast('reports', { id: info.lastInsertRowid });
  res.status(201).json(shape(getReport(info.lastInsertRowid, req.user), req.user));
});

app.post('/api/reports/:id/vote', auth, (req, res) => {
  const id = Number(req.params.id);
  const r = getReport(id, req.user);
  if (!r || !canSee(r, req.user)) return bad(res, 'Report not found.', 404);
  if (r.user_id === req.user.id) return bad(res, 'You cannot vote on your own report.');
  if (r.status !== 'pending' && r.status !== 'verified') return bad(res, 'This report is closed.');
  const vote = Number((req.body || {}).vote);
  if (vote !== 1 && vote !== -1) return bad(res, 'Invalid vote.');
  const existing = db.prepare('SELECT vote FROM votes WHERE report_id = ? AND user_id = ?').get(id, req.user.id);
  if (existing && existing.vote === vote) {
    db.prepare('DELETE FROM votes WHERE report_id = ? AND user_id = ?').run(id, req.user.id); // tap again to undo
  } else {
    db.prepare('INSERT OR REPLACE INTO votes (report_id, user_id, vote) VALUES (?,?,?)').run(id, req.user.id, vote);
  }
  broadcast('reports', { id });
  res.json(shape(getReport(id, req.user), req.user));
});

app.patch('/api/reports/:id/status', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const status = (req.body || {}).status;
  if (!STATUSES.includes(status)) return bad(res, 'Invalid status.');
  if (!db.prepare('SELECT id FROM reports WHERE id = ?').get(id)) return bad(res, 'Report not found.', 404);
  db.prepare('UPDATE reports SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?')
    .run(status, cleanText((req.body || {}).note, 200), Date.now(), id);
  broadcast('reports', { id });
  res.json(shape(getReport(id, req.user), req.user));
});

app.delete('/api/reports/:id', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const r = db.prepare('SELECT photo FROM reports WHERE id = ?').get(id);
  if (!r) return bad(res, 'Report not found.', 404);
  db.prepare('DELETE FROM reports WHERE id = ?').run(id);
  deletePhoto(r.photo);
  broadcast('reports', { id });
  res.json({ ok: true });
});

/* ----- announcements ----- */
app.get('/api/announcements', auth, (req, res) => {
  res.json(db.prepare('SELECT id, title, body, severity, created_at FROM announcements ORDER BY created_at DESC LIMIT 50').all());
});

app.post('/api/announcements', auth, adminOnly, (req, res) => {
  const b = req.body || {};
  const title = cleanText(b.title, 100), body = cleanText(b.body, 500);
  const severity = SEVERITIES.includes(b.severity) ? b.severity : 'info';
  if (!title || !body) return bad(res, 'Please enter a title and a message.');
  const info = db.prepare('INSERT INTO announcements (title, body, severity, author_id, created_at) VALUES (?,?,?,?,?)')
    .run(title, body, severity, req.user.id, Date.now());
  broadcast('announcement', { id: info.lastInsertRowid, title, severity });
  res.status(201).json({ id: info.lastInsertRowid });
});

app.delete('/api/announcements/:id', auth, adminOnly, (req, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(Number(req.params.id));
  broadcast('announcements', {});
  res.json({ ok: true });
});

/* ----- analytics (admin) ----- */
app.get('/api/stats', auth, adminOnly, (req, res) => {
  const byStatus = {}, byLevel = {};
  STATUSES.forEach(s => { byStatus[s] = 0; });
  LEVELS.forEach(l => { byLevel[l] = 0; });
  db.prepare('SELECT status, COUNT(*) AS n FROM reports GROUP BY status').all().forEach(r => { byStatus[r.status] = r.n; });
  db.prepare('SELECT level, COUNT(*) AS n FROM reports GROUP BY level').all().forEach(r => { byLevel[r.level] = r.n; });

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const start = today.getTime() - i * 86400000;
    const n = db.prepare('SELECT COUNT(*) AS n FROM reports WHERE created_at >= ? AND created_at < ?').get(start, start + 86400000).n;
    days.push({ start, count: n });
  }
  res.json({
    total: db.prepare('SELECT COUNT(*) AS n FROM reports').get().n,
    residents: db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'resident'").get().n,
    byStatus, byLevel, days
  });
});

/* ----- live stream ----- */
app.get('/api/events', (req, res) => {
  if (!userFromToken(req.query.token)) return res.status(401).end();
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  clients.add(res);
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { /* closed */ } }, 25000);
  req.on('close', () => { clearInterval(ping); clients.delete(res); });
});

app.use('/api', (req, res) => bad(res, 'Not found.', 404));

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err && err.type === 'entity.too.large') return bad(res, 'Upload is too large.', 413);
  if (err instanceof SyntaxError) return bad(res, 'Invalid request.');
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log('FloodWatch PH running at http://localhost:' + PORT);
  console.log('Coverage: ' + config.barangay.name);
});
