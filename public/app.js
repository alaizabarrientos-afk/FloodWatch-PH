(function () {
'use strict';

/* ================= basics ================= */
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => new Date(t).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60);
  return h < 24 ? h + ' hr ago' : Math.round(h / 24) + ' d ago';
}

const LEVELS = {
  ankle: { label: 'Ankle-deep (below 15 cm)', short: 'Ankle-deep', color: '#2e9e5b', pass: { Motorcycle: true, Car: true, Truck: true } },
  knee:  { label: 'Knee-deep (15 to 50 cm)',  short: 'Knee-deep',  color: '#f59e0b', pass: { Motorcycle: false, Car: false, Truck: true } },
  waist: { label: 'Waist-deep or higher (50 cm+)', short: 'Waist-deep+', color: '#d62828', pass: { Motorcycle: false, Car: false, Truck: false } }
};
const VEHICLES = ['Motorcycle', 'Car', 'Truck'];
const STATUS = { pending: 'Unverified', verified: 'Verified', rejected: 'Rejected', resolved: 'Resolved' };

let token = localStorage.getItem('fw_token');
let user = null;
let config = null;
let onLive = null;
let es = null;
let currentMap = null;
let routeSeq = 0;
let lastPath = '';
let vehicle = 'Car';
const adminFilter = { status: 'all', level: 'all' };

const badge = s => '<span class="badge ' + s + '">' + STATUS[s] + '</span>';
const passLine = lv => '<div class="pass">' + VEHICLES.map(v => LEVELS[lv].pass[v] ? '<span class="ok">&#10004; ' + v + '</span>' : '<span class="no">&#10008; ' + v + '</span>').join(' &nbsp; ') + '</div>';

function toast(msg, type) {
  const d = document.createElement('div');
  d.className = 'toast ' + (type || '');
  d.textContent = msg;
  $('#toasts').appendChild(d);
  setTimeout(() => d.remove(), 5000);
}

async function api(path, opts) {
  opts = opts || {};
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch('/api' + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  let data = null;
  try { data = await r.json(); } catch (e) { /* no body */ }
  if (!r.ok) {
    if (r.status === 401 && token && !path.startsWith('/auth/')) { logout(); }
    throw new Error((data && data.error) || 'Request failed (' + r.status + ')');
  }
  return data;
}

/* ================= map helpers ================= */
function destroyMap() { if (currentMap) { currentMap.remove(); currentMap = null; } }

function makeMap(id) {
  const b = config.barangay;
  const c = L.latLng(b.center[0], b.center[1]);
  const m = L.map(id).setView(c, 16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m);
  L.circle(c, { radius: b.radiusMeters, color: '#0b2a4a', weight: 2, dashArray: '6 6', fillColor: '#4aa3df', fillOpacity: 0.07 }).addTo(m);
  m.fitBounds(L.circle(c, { radius: b.radiusMeters * 1.15 }).getBounds());
  m.setMaxBounds(L.circle(c, { radius: b.radiusMeters * 3 }).getBounds());
  currentMap = m;
  return m;
}

function markerFor(r) {
  const unverified = r.status === 'pending';
  const mk = L.circleMarker([r.lat, r.lng], {
    radius: 11, color: '#fff', weight: 2, fillColor: LEVELS[r.level].color, fillOpacity: unverified ? 0.55 : 0.95
  });
  mk.bindPopup('<b>' + esc(LEVELS[r.level].short) + '</b> ' + badge(r.status) + '<br>' + esc(r.location_text) +
    '<br><small>' + ago(r.created_at) + '</small><br><a href="#/report/' + r.id + '">View details</a>');
  return mk;
}

const activeReports = list => list.filter(r => r.status === 'pending' || r.status === 'verified');

/* ================= shell ================= */
const RESIDENT_NAV = [['#/home', '&#127968;', 'Home'], ['#/map', '&#128506;', 'Map'], ['#/report', '&#10133;', 'Report'], ['#/passability', '&#128739;', 'Roads'], ['#/evacuation', '&#127979;', 'Help']];
const ADMIN_NAV = [['#/admin', '&#128202;', 'Dashboard'], ['#/admin/reports', '&#128221;', 'Reports'], ['#/admin/verify', '&#9989;', 'Verify'], ['#/admin/hazard', '&#127754;', 'Hazard map'], ['#/admin/announce', '&#128226;', 'Announce'], ['#/admin/analytics', '&#128200;', 'Analytics']];

function renderShell(path) {
  const authed = !!user;
  $('#topbar').hidden = !authed;
  $('#nav').hidden = !authed;
  if (!authed) return;
  $('#brgy').textContent = config.barangay.name;
  $('#uname').textContent = user.name + (user.role === 'admin' ? ' (admin)' : '');
  const items = user.role === 'admin' ? ADMIN_NAV : RESIDENT_NAV;
  $('#nav').innerHTML = items.map(i => {
    const href = i[0].slice(1);
    const active = path === href || (href !== '/admin' && href !== '/home' && path.startsWith(href)) ||
      (href === '/evacuation' && path === '/contacts');
    return '<a href="' + i[0] + '" class="' + (active ? 'active' : '') + '"><b>' + i[1] + '</b>' + i[2] + '</a>';
  }).join('');
}

function setLive(on) { const l = $('#live'); l.className = 'live ' + (on ? 'on' : 'off'); }

function connectLive() {
  if (es) { es.close(); es = null; }
  if (!token) return;
  es = new EventSource('/api/events?token=' + encodeURIComponent(token));
  es.onopen = () => setLive(true);
  es.onerror = () => setLive(false);
  es.addEventListener('reports', () => { if (onLive) onLive(); });
  es.addEventListener('announcement', e => {
    let d = {};
    try { d = JSON.parse(e.data); } catch (x) { /* ignore */ }
    toast('Announcement: ' + (d.title || 'New update'), d.severity === 'danger' ? 'danger' : d.severity === 'warning' ? 'warning' : '');
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('FloodWatch PH', { body: d.title || 'New announcement' }); } catch (x) { /* ignore */ }
    }
    if (onLive) onLive();
  });
  es.addEventListener('announcements', () => { if (onLive) onLive(); });
}

function logout() {
  token = null; user = null;
  localStorage.removeItem('fw_token');
  if (es) { es.close(); es = null; }
  location.hash = '#/login';
  route();
}

/* ================= auth views ================= */
function authBox(title, inner) {
  return '<div class="authbox"><div class="card"><h2>' + title + '</h2>' + inner + '</div><p class="muted" style="text-align:center">' + esc(config.barangay.name) + '</p></div>';
}

async function viewLogin() {
  return {
    html: authBox('Log in', '<form id="f"><label>Email<input type="email" id="email" required autocomplete="username"></label><label>Password<input type="password" id="pw" required autocomplete="current-password"></label><div class="row"><button class="btn" style="flex:1">Log in</button></div></form><p class="muted">No account yet? <a href="#/register">Register as a resident</a></p>'),
    after() {
      $('#f').onsubmit = async e => {
        e.preventDefault();
        const b = e.target.querySelector('button'); b.disabled = true;
        try {
          const d = await api('/auth/login', { method: 'POST', body: { email: $('#email').value, password: $('#pw').value } });
          startSession(d);
        } catch (err) { toast(err.message, 'err'); b.disabled = false; }
      };
    }
  };
}

async function viewRegister() {
  return {
    html: authBox('Create an account', '<form id="f"><label>Full name<input id="name" required maxlength="80"></label><label>Email<input type="email" id="email" required></label><label>Mobile number (optional)<input id="phone" maxlength="30" inputmode="tel"></label><label>Password (at least 8 characters)<input type="password" id="pw" required minlength="8" autocomplete="new-password"></label><div class="row"><button class="btn" style="flex:1">Register</button></div></form><p class="muted">Already registered? <a href="#/login">Log in</a></p>'),
    after() {
      $('#f').onsubmit = async e => {
        e.preventDefault();
        const b = e.target.querySelector('button'); b.disabled = true;
        try {
          const d = await api('/auth/register', { method: 'POST', body: { name: $('#name').value, email: $('#email').value, phone: $('#phone').value, password: $('#pw').value } });
          startSession(d);
        } catch (err) { toast(err.message, 'err'); b.disabled = false; }
      };
    }
  };
}

function startSession(d) {
  token = d.token; user = d.user;
  localStorage.setItem('fw_token', token);
  connectLive();
  location.hash = user.role === 'admin' ? '#/admin' : '#/home';
  route();
}

/* ================= resident views ================= */
async function viewHome() {
  const [reps, anns] = await Promise.all([api('/reports'), api('/announcements')]);
  const act = activeReports(reps);
  const n = l => act.filter(r => r.level === l).length;
  const notifBtn = ('Notification' in window && Notification.permission === 'default')
    ? '<button class="btn tiny alt" id="notif">Enable alerts on this device</button>' : '';
  return {
    live: true,
    html: '<h2>Hello, ' + esc(user.name.split(' ')[0]) + '</h2>' +
      (act.length === 0 ? '<div class="banner good">No active flood reports in ' + esc(config.barangay.name) + ' right now.</div>'
        : n('waist') ? '<div class="banner danger">' + n('waist') + ' location(s) with waist-deep or higher flooding. Avoid these roads.</div>'
        : '<div class="banner warning">' + act.length + ' active flood report(s) in your barangay.</div>') +
      '<div class="grid"><div class="stat g"><b>' + n('ankle') + '</b>Ankle-deep</div><div class="stat o"><b>' + n('knee') + '</b>Knee-deep</div><div class="stat r"><b>' + n('waist') + '</b>Waist-deep+</div></div>' +
      '<div class="quick"><a href="#/map"><b>&#128506;</b>Flood map</a><a href="#/report"><b>&#10133;</b>Report flood</a><a href="#/passability"><b>&#128739;</b>Road passability</a><a href="#/evacuation"><b>&#127979;</b>Evacuation centers</a><a href="#/contacts"><b>&#128222;</b>Emergency contacts</a></div>' +
      '<h3>Announcements</h3>' + (anns.length ? anns.slice(0, 4).map(a => '<div class="card ann ' + esc(a.severity) + '"><b>' + esc(a.title) + '</b><div>' + esc(a.body) + '</div><div class="muted">' + fmt(a.created_at) + '</div></div>').join('') : '<p class="muted">No announcements yet.</p>') +
      '<h3>Latest reports</h3>' + (act.length ? act.slice(0, 5).map(repCard).join('') : '<p class="muted">Nothing to show.</p>') + notifBtn,
    after() {
      const b = $('#notif');
      if (b) b.onclick = async () => { await Notification.requestPermission(); route(); };
    }
  };
}

function repCard(r) {
  return '<a class="rep" href="#/report/' + r.id + '" style="border-left-color:' + LEVELS[r.level].color + '"><b>' + esc(LEVELS[r.level].label) + '</b> ' + badge(r.status) +
    '<div>' + esc(r.location_text) + '</div><div class="meta">' + ago(r.created_at) + (r.confirms || r.disputes ? ' &middot; ' + r.confirms + ' confirm, ' + r.disputes + ' dispute' : '') + '</div>' + passLine(r.level) + '</a>';
}

async function viewMap() {
  let reps = await api('/reports');
  let verifiedOnly = false;
  let layer = null;
  function draw() {
    if (!currentMap) return;
    if (layer) layer.remove();
    layer = L.layerGroup().addTo(currentMap);
    activeReports(reps).filter(r => !verifiedOnly || r.status === 'verified').forEach(r => markerFor(r).addTo(layer));
    $('#mcount').textContent = activeReports(reps).filter(r => !verifiedOnly || r.status === 'verified').length;
  }
  return {
    html: '<h2>Live flood map</h2><div class="legend"><span><span class="dot" style="background:#2e9e5b"></span>Passable</span><span><span class="dot" style="background:#f59e0b"></span>Limited</span><span><span class="dot" style="background:#d62828"></span>Not passable</span><span class="muted">Faded = unverified</span></div>' +
      '<div id="map" class="map"></div><div class="row"><label style="margin:0;font-weight:400"><input type="checkbox" id="vo" style="width:auto"> Verified reports only</label><span class="muted"><span id="mcount">0</span> active report(s) &middot; updates live</span></div>',
    after() {
      makeMap('map');
      draw();
      $('#vo').onchange = e => { verifiedOnly = e.target.checked; draw(); };
    },
    onLive: async () => { try { reps = await api('/reports'); draw(); } catch (e) { /* ignore */ } }
  };
}

async function viewReportForm() {
  let picked = null, pickMarker = null;
  return {
    html: '<h2>Report a flood</h2><form id="rf" class="card"><label>Flood level<select id="lv">' + Object.keys(LEVELS).map(k => '<option value="' + k + '">' + LEVELS[k].label + '</option>').join('') + '</select></label><div id="pv"></div>' +
      '<label>Street or landmark<input id="loc" required maxlength="120" placeholder="e.g. Rizal St. near the barangay hall"></label>' +
      '<label>Details (optional)<textarea id="desc" maxlength="300"></textarea></label>' +
      '<label>Photo (optional)<input type="file" id="photo" accept="image/*"></label>' +
      '<div class="loc" id="li">Tap the map to mark the flooded spot, or use GPS.</div><div id="pm" class="map small"></div>' +
      '<div class="row"><button type="button" class="btn alt" id="gps">Use my location</button><button class="btn" id="sub" style="flex:1">Submit report</button></div>' +
      '<p class="muted">Reports must be inside the dashed circle. Your report stays "Unverified" until an admin confirms it.</p></form>',
    after() {
      const m = makeMap('pm');
      const c = L.latLng(config.barangay.center[0], config.barangay.center[1]);
      const pv = () => { $('#pv').innerHTML = passLine($('#lv').value); };
      $('#lv').onchange = pv; pv();
      function pick(ll) {
        if (m.distance(c, ll) > config.barangay.radiusMeters) { toast('That spot is outside ' + config.barangay.name + '.', 'err'); return false; }
        picked = ll;
        if (pickMarker) pickMarker.remove();
        pickMarker = L.marker(ll).addTo(m);
        $('#li').textContent = 'Location set: ' + ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5);
        return true;
      }
      m.on('click', e => pick(e.latlng));
      $('#gps').onclick = () => {
        if (!navigator.geolocation) return toast('GPS is not supported on this device.', 'err');
        navigator.geolocation.getCurrentPosition(p => {
          const ll = L.latLng(p.coords.latitude, p.coords.longitude);
          if (pick(ll)) m.setView(ll, 18);
        }, () => toast('Could not get your location. Allow location access or tap the map.', 'err'), { enableHighAccuracy: true, timeout: 10000 });
      };
      $('#rf').onsubmit = async e => {
        e.preventDefault();
        if (!picked) return toast('Please mark the flood location on the map.', 'err');
        const btn = $('#sub'); btn.disabled = true;
        try {
          let photo = null;
          const f = $('#photo').files[0];
          if (f) photo = await compressImage(f);
          const r = await api('/reports', { method: 'POST', body: { level: $('#lv').value, location_text: $('#loc').value, description: $('#desc').value, lat: picked.lat, lng: picked.lng, photo } });
          toast('Report submitted. Thank you!');
          location.hash = '#/report/' + r.id;
        } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
      };
    }
  };
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not a valid image.')); };
    img.src = url;
  });
}

async function viewPassability() {
  const reps = activeReports(await api('/reports'));
  const items = reps.map(r => ({ r, ok: LEVELS[r.level].pass[vehicle] })).sort((a, b) => (a.ok - b.ok) || (b.r.created_at - a.r.created_at));
  const blocked = items.filter(i => !i.ok).length;
  return {
    live: true,
    html: '<h2>Road passability</h2><div class="card"><label style="margin-top:0">I am travelling by<select id="veh">' + VEHICLES.map(v => '<option' + (v === vehicle ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label></div>' +
      (blocked ? '<div class="banner danger">' + blocked + ' flooded location(s) NOT passable by ' + vehicle.toLowerCase() + '.</div>' : '<div class="banner good">All reported roads are passable by ' + vehicle.toLowerCase() + '.</div>') +
      (items.length ? items.map(i => '<a class="rep" href="#/report/' + i.r.id + '" style="border-left-color:' + (i.ok ? '#2e9e5b' : '#d62828') + '"><b>' + esc(i.r.location_text) + '</b> ' + badge(i.r.status) +
        '<div class="pass">' + (i.ok ? '<span class="ok">&#10004; Passable by ' + vehicle.toLowerCase() + '</span>' : '<span class="no">&#10008; Not passable by ' + vehicle.toLowerCase() + '</span>') + '</div><div class="meta">' + esc(LEVELS[i.r.level].label) + ' &middot; ' + ago(i.r.created_at) + '</div></a>').join('')
        : '<p class="muted">No flood reports right now.</p>') +
      '<p class="muted">Guide only. Depth levels are community estimates. Follow official advisories.</p>',
    after() { $('#veh').onchange = e => { vehicle = e.target.value; route(); }; }
  };
}

async function viewDetails(id) {
  const r = await api('/reports/' + id);
  const isAdmin = user.role === 'admin';
  const canVote = !r.mine && (r.status === 'pending' || r.status === 'verified');
  return {
    live: true,
    html: '<p><a href="javascript:history.back()">&larr; Back</a></p><div class="card" style="border-left:6px solid ' + LEVELS[r.level].color + '"><h2 style="margin-top:0">' + esc(LEVELS[r.level].label) + '</h2>' + badge(r.status) +
      '<p><b>' + esc(r.location_text) + '</b></p>' + (r.description ? '<p>' + esc(r.description) + '</p>' : '') +
      (r.photo ? '<img class="photo" src="' + esc(r.photo) + '" alt="Flood photo">' : '') + passLine(r.level) +
      '<p class="muted">Reported ' + fmt(r.created_at) + (isAdmin && r.reporter ? ' by ' + esc(r.reporter) : r.mine ? ' by you' : '') + '</p>' +
      (r.admin_note ? '<p class="muted">Admin note: ' + esc(r.admin_note) + '</p>' : '') +
      '<p><b>' + r.confirms + '</b> confirmed &middot; <b>' + r.disputes + '</b> disputed</p>' +
      (canVote ? '<div class="row"><button class="btn ' + (r.my_vote === 1 ? 'ok' : 'ghost') + '" id="cf">&#128077; Still flooded</button><button class="btn ' + (r.my_vote === -1 ? 'danger' : 'ghost') + '" id="ds">&#128078; Not flooded anymore</button></div>' : '') +
      (isAdmin ? '<hr><label>Admin note (optional)<input id="note" maxlength="200" value="' + esc(r.admin_note || '') + '"></label><div class="row">' +
        (r.status !== 'verified' ? '<button class="btn ok" data-st="verified">Verify</button>' : '') +
        (r.status !== 'rejected' ? '<button class="btn warn" data-st="rejected">Reject</button>' : '') +
        (r.status !== 'resolved' ? '<button class="btn alt" data-st="resolved">Mark resolved</button>' : '') +
        '<button class="btn danger" id="del">Delete</button></div>' : '') + '</div><div id="dm" class="map small"></div>',
    after() {
      const m = makeMap('dm');
      markerFor(r).addTo(m);
      m.setView([r.lat, r.lng], 18);
      const vote = async v => { try { await api('/reports/' + id + '/vote', { method: 'POST', body: { vote: v } }); route(); } catch (e) { toast(e.message, 'err'); } };
      if ($('#cf')) { $('#cf').onclick = () => vote(1); $('#ds').onclick = () => vote(-1); }
      document.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
        try { await api('/reports/' + id + '/status', { method: 'PATCH', body: { status: b.dataset.st, note: $('#note').value } }); toast('Report updated.'); route(); } catch (e) { toast(e.message, 'err'); }
      });
      if ($('#del')) $('#del').onclick = async () => {
        if (!confirm('Delete this report permanently?')) return;
        try { await api('/reports/' + id, { method: 'DELETE' }); toast('Report deleted.'); location.hash = '#/admin/reports'; } catch (e) { toast(e.message, 'err'); }
      };
    }
  };
}

function helpTabs(active) {
  return '<div class="tabs"><a href="#/evacuation" class="' + (active === 'e' ? 'active' : '') + '">Evacuation centers</a><a href="#/contacts" class="' + (active === 'c' ? 'active' : '') + '">Emergency contacts</a></div>';
}

async function viewEvac() {
  const list = config.evacuationCenters;
  return {
    html: '<h2>Evacuation centers</h2>' + helpTabs('e') + (list.length ? list.map(e => '<div class="card"><h3>' + esc(e.name) + '</h3><div>' + esc(e.address) + '</div><div class="muted">Capacity: ' + esc(e.capacity) + ' people &middot; Contact: ' + esc(e.contact) + '</div><div class="row"><a class="btn tiny alt" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + encodeURIComponent(e.lat + ',' + e.lng) + '">Open in Google Maps</a></div></div>').join('') : '<p class="muted">No evacuation centers listed yet.</p>')
  };
}

async function viewContacts() {
  return {
    html: '<h2>Emergency contacts</h2>' + helpTabs('c') + config.emergencyContacts.map(c => {
      const digits = String(c.number).replace(/[^\d+]/g, '');
      const callable = /^\+?\d{3,}$/.test(digits);
      return '<div class="card"><h3>' + esc(c.name) + '</h3><div class="muted">' + esc(c.category) + '</div><div class="row"><b>' + esc(c.number) + '</b>' + (callable ? '<a class="btn tiny ok" href="tel:' + esc(digits) + '">Call</a>' : '') + '</div></div>';
    }).join('')
  };
}

/* ================= admin views ================= */
async function viewAdminDash() {
  const [s, pend] = await Promise.all([api('/stats'), api('/reports?status=pending')]);
  return {
    live: true,
    html: '<h2>Admin dashboard</h2><div class="grid"><div class="stat o"><b>' + s.byStatus.pending + '</b>Awaiting verification</div><div class="stat g"><b>' + s.byStatus.verified + '</b>Verified</div><div class="stat"><b>' + s.byStatus.resolved + '</b>Resolved</div><div class="stat r"><b>' + s.byStatus.rejected + '</b>Rejected</div><div class="stat"><b>' + s.residents + '</b>Registered residents</div></div>' +
      '<h3>Needs verification</h3>' + (pend.length ? pend.slice(0, 6).map(r => repCard(r)).join('') + '<a class="btn" href="#/admin/verify">Open verification queue</a>' : '<p class="muted">Nothing waiting. All caught up.</p>')
  };
}

async function viewAdminReports() {
  const q = adminFilter.status === 'all' ? '' : '?status=' + adminFilter.status;
  let list = await api('/reports' + q);
  if (adminFilter.level !== 'all') list = list.filter(r => r.level === adminFilter.level);
  return {
    live: true,
    html: '<h2>Flood report management</h2><div class="row" style="margin-bottom:10px"><select id="fs" style="width:auto"><option value="all">All statuses</option>' + Object.keys(STATUS).map(k => '<option value="' + k + '"' + (adminFilter.status === k ? ' selected' : '') + '>' + STATUS[k] + '</option>').join('') + '</select><select id="fl" style="width:auto"><option value="all">All levels</option>' + Object.keys(LEVELS).map(k => '<option value="' + k + '"' + (adminFilter.level === k ? ' selected' : '') + '>' + LEVELS[k].short + '</option>').join('') + '</select><span class="muted">' + list.length + ' report(s)</span></div>' +
      '<div class="tw"><table><thead><tr><th>When</th><th>Location</th><th>Level</th><th>Status</th><th>Votes</th><th>By</th><th></th></tr></thead><tbody>' +
      (list.map(r => '<tr><td>' + fmt(r.created_at) + '</td><td>' + esc(r.location_text) + '</td><td>' + esc(LEVELS[r.level].short) + '</td><td>' + badge(r.status) + '</td><td>+' + r.confirms + ' / -' + r.disputes + '</td><td>' + esc(r.reporter) + '</td><td><a class="btn tiny" href="#/report/' + r.id + '">Open</a></td></tr>').join('') || '<tr><td colspan="7" class="muted">No reports.</td></tr>') + '</tbody></table></div>',
    after() {
      $('#fs').onchange = e => { adminFilter.status = e.target.value; route(); };
      $('#fl').onchange = e => { adminFilter.level = e.target.value; route(); };
    }
  };
}

async function viewAdminVerify() {
  const list = (await api('/reports?status=pending')).reverse();
  return {
    live: true,
    html: '<h2>Report verification</h2>' + (list.length ? list.map(r => '<div class="card" style="border-left:6px solid ' + LEVELS[r.level].color + '"><b>' + esc(LEVELS[r.level].label) + '</b> ' + badge(r.status) + '<div>' + esc(r.location_text) + '</div>' + (r.description ? '<div class="muted">' + esc(r.description) + '</div>' : '') + (r.photo ? '<img class="photo" src="' + esc(r.photo) + '" alt="Flood photo">' : '') +
      '<div class="muted">' + fmt(r.created_at) + ' by ' + esc(r.reporter) + ' &middot; +' + r.confirms + ' / -' + r.disputes + '</div><div class="row"><input id="n' + r.id + '" placeholder="Note (optional)" maxlength="200" style="flex:1;min-width:160px"><button class="btn ok" data-id="' + r.id + '" data-st="verified">Approve</button><button class="btn warn" data-id="' + r.id + '" data-st="rejected">Reject</button><a class="btn ghost" href="#/report/' + r.id + '">Details</a></div></div>').join('') : '<p class="muted">No reports waiting for verification.</p>'),
    after() {
      document.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
        try { await api('/reports/' + b.dataset.id + '/status', { method: 'PATCH', body: { status: b.dataset.st, note: $('#n' + b.dataset.id).value } }); toast('Report ' + b.dataset.st + '.'); route(); } catch (e) { toast(e.message, 'err'); }
      });
    }
  };
}

async function viewAdminHazard() {
  let reps = await api('/reports');
  let showPending = true;
  let layer = null;
  function draw() {
    if (!currentMap) return;
    if (layer) layer.remove();
    layer = L.layerGroup().addTo(currentMap);
    activeReports(reps).filter(r => showPending || r.status === 'verified').forEach(r => {
      L.circle([r.lat, r.lng], { radius: r.level === 'waist' ? 70 : r.level === 'knee' ? 50 : 30, color: LEVELS[r.level].color, weight: 1, fillColor: LEVELS[r.level].color, fillOpacity: 0.3 }).addTo(layer);
      markerFor(r).addTo(layer);
    });
    config.evacuationCenters.forEach(e => L.marker([e.lat, e.lng], { title: e.name }).bindPopup('<b>' + esc(e.name) + '</b><br>Capacity: ' + esc(e.capacity)).addTo(layer));
  }
  return {
    html: '<h2>Flood hazard map</h2><div class="legend"><span><span class="dot" style="background:#2e9e5b"></span>Ankle</span><span><span class="dot" style="background:#f59e0b"></span>Knee</span><span><span class="dot" style="background:#d62828"></span>Waist+</span><span class="muted">Pins = evacuation centers. Shaded areas are estimated hazard zones.</span></div><div id="hm" class="map"></div><div class="row"><label style="margin:0;font-weight:400"><input type="checkbox" id="sp" style="width:auto" checked> Include unverified reports</label></div>',
    after() { makeMap('hm'); draw(); $('#sp').onchange = e => { showPending = e.target.checked; draw(); }; },
    onLive: async () => { try { reps = await api('/reports'); draw(); } catch (e) { /* ignore */ } }
  };
}

async function viewAdminAnnounce() {
  const anns = await api('/announcements');
  return {
    html: '<h2>Emergency announcements</h2><form id="af" class="card"><label>Title<input id="at" required maxlength="100"></label><label>Message<textarea id="ab" required maxlength="500"></textarea></label><label>Severity<select id="as"><option value="info">Information</option><option value="warning">Warning</option><option value="danger">Danger / evacuate</option></select></label><div class="row"><button class="btn">Send announcement to all residents</button></div></form>' +
      '<h3>Sent announcements</h3>' + (anns.map(a => '<div class="card ann ' + esc(a.severity) + '"><b>' + esc(a.title) + '</b><div>' + esc(a.body) + '</div><div class="muted">' + fmt(a.created_at) + '</div><div class="row"><button class="btn tiny danger" data-del="' + a.id + '">Delete</button></div></div>').join('') || '<p class="muted">None yet.</p>'),
    after() {
      $('#af').onsubmit = async e => {
        e.preventDefault();
        try { await api('/announcements', { method: 'POST', body: { title: $('#at').value, body: $('#ab').value, severity: $('#as').value } }); toast('Announcement sent.'); route(); } catch (err) { toast(err.message, 'err'); }
      };
      document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete this announcement?')) return;
        try { await api('/announcements/' + b.dataset.del, { method: 'DELETE' }); route(); } catch (err) { toast(err.message, 'err'); }
      });
    }
  };
}

function bars(rows, color) {
  const max = Math.max(1, ...rows.map(r => r.n));
  return rows.map(r => '<div class="bar"><span class="lb">' + esc(r.label) + '</span><span class="tr"><span class="fl" style="display:block;width:' + Math.round(r.n / max * 100) + '%;background:' + (r.color || color || '#4aa3df') + '"></span></span><span class="n">' + r.n + '</span></div>').join('');
}

async function viewAdminAnalytics() {
  const s = await api('/stats');
  return {
    live: true,
    html: '<h2>Incident analytics</h2><div class="grid"><div class="stat"><b>' + s.total + '</b>Total reports</div><div class="stat g"><b>' + s.byStatus.verified + '</b>Verified</div><div class="stat"><b>' + s.residents + '</b>Residents</div></div>' +
      '<div class="card"><h3>By flood level</h3>' + bars(Object.keys(LEVELS).map(k => ({ label: LEVELS[k].short, n: s.byLevel[k], color: LEVELS[k].color }))) + '</div>' +
      '<div class="card"><h3>By status</h3>' + bars(Object.keys(STATUS).map(k => ({ label: STATUS[k], n: s.byStatus[k] }))) + '</div>' +
      '<div class="card"><h3>Reports in the last 7 days</h3>' + bars(s.days.map(d => ({ label: new Date(d.start).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' }), n: d.count })), '#0b2a4a') + '</div>'
  };
}

/* ================= router ================= */
const ROUTES = [
  [/^\/login$/, viewLogin], [/^\/register$/, viewRegister],
  [/^\/home$/, viewHome], [/^\/map$/, viewMap], [/^\/report$/, viewReportForm], [/^\/passability$/, viewPassability],
  [/^\/report\/(\d+)$/, viewDetails], [/^\/evacuation$/, viewEvac], [/^\/contacts$/, viewContacts],
  [/^\/admin$/, viewAdminDash], [/^\/admin\/reports$/, viewAdminReports], [/^\/admin\/verify$/, viewAdminVerify],
  [/^\/admin\/hazard$/, viewAdminHazard], [/^\/admin\/announce$/, viewAdminAnnounce], [/^\/admin\/analytics$/, viewAdminAnalytics]
];

async function route() {
  const seq = ++routeSeq;
  destroyMap();
  onLive = null;
  const path = (location.hash || '').replace(/^#/, '') || '/';
  const home = user && user.role === 'admin' ? '#/admin' : '#/home';

  if (!user) {
    if (path !== '/login' && path !== '/register') { location.hash = '#/login'; return; }
  } else {
    if (path === '/' || path === '/login' || path === '/register') { location.hash = home; return; }
    if (path.startsWith('/admin') && user.role !== 'admin') { location.hash = '#/home'; return; }
  }
  const hit = ROUTES.find(r => r[0].test(path));
  if (!hit) { location.hash = user ? home : '#/login'; return; }

  renderShell(path);
  const first = path !== lastPath;
  lastPath = path;
  if (first) $('#view').innerHTML = '<p class="muted">Loading...</p>';
  try {
    const out = await hit[1].apply(null, hit[0].exec(path).slice(1));
    if (seq !== routeSeq) return;
    $('#view').innerHTML = out.html;
    if (first) window.scrollTo(0, 0);
    if (out.after) out.after();
    onLive = out.live ? () => route() : (out.onLive || null);
  } catch (e) {
    if (seq !== routeSeq) return;
    $('#view').innerHTML = '<div class="card error">' + esc(e.message) + '</div>';
  }
}

/* ================= start ================= */
async function boot() {
  try {
    config = await (await fetch('/api/config')).json();
    if (token) {
      try { user = (await api('/auth/me')).user; } catch (e) { token = null; localStorage.removeItem('fw_token'); }
    }
    $('#logout').onclick = logout;
    window.addEventListener('hashchange', route);
    if (user) connectLive();
    await route();
  } catch (e) {
    $('#view').innerHTML = '<div class="card error">Cannot reach the FloodWatch server. Make sure it is running (npm start).</div>';
  }
  setTimeout(() => { $('#splash').classList.add('hide'); }, 1100);
}
boot();
})();
