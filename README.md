# FloodWatch PH

A crowdsourced flood and road passability monitoring web app for **one barangay**.
Residents report floods (with a photo and a map location), see a live map, check which roads
are passable by motorcycle, car, or truck, and view evacuation centers and emergency contacts.
Barangay admins verify reports, post emergency announcements, and view analytics.

## Features
**Residents:** splash, register, login, home dashboard, live flood map, report flood (GPS or tap
the map, photo upload), road passability by vehicle type, report details with community
confirm/dispute, evacuation centers, emergency contacts, live alerts.

**Admin:** dashboard, report management (filter by status and level), verification queue,
hazard map, emergency announcements (sent live to residents), incident analytics.

**Tech:** Node.js, Express, SQLite (better-sqlite3), JWT login, bcrypt passwords,
Server-Sent Events for live updates, Leaflet + OpenStreetMap.

## Setup (VS Code)
1. Install **Node.js 20 or newer** (https://nodejs.org).
2. Open this folder in VS Code, then open the terminal (`Ctrl+``).
3. Edit **`config.json`**: barangay name, center `[latitude, longitude]`, coverage radius,
   evacuation centers, and emergency contacts. (Right-click a place in Google Maps to copy its coordinates.)
4. Run:
   ```bash
   npm install
   npm start
   ```
5. Open http://localhost:3000

### Admin account
Created automatically on first run. To choose your own credentials, set them **before the first run**:
```bash
# Windows PowerShell
$env:ADMIN_EMAIL="admin@yourbarangay.ph"; $env:ADMIN_PASSWORD="a-strong-password"; npm start
```
Default if you set nothing: `admin@floodwatch.local` / `ChangeMe123!` (change this before real use).
To reset everything, stop the server and delete the `data/` folder.

## Push to GitHub
```bash
git init
git add .
git commit -m "FloodWatch PH"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/FloodWatch-PH.git
git push -u origin main
```
`data/` (database, photos, secret) and `node_modules/` are ignored by `.gitignore`.

## Deploying so residents can use it
GPS and phone notifications need **HTTPS**. Host it on a Node-friendly service (Render, Railway, Fly.io)
with a persistent disk for the `data/` folder, and set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_SECRET`
as environment variables.

## Project structure
```
server.js        API, database, auth, live events
config.json      barangay, evacuation centers, emergency contacts
public/          the app screens (index.html, app.js, styles.css)
data/            created at runtime (database, uploaded photos)
```

## Known limits
- Flood levels are community estimates; admins verify. Always follow official LGU/DRRMO advisories.
- The barangay coverage is a circle, not the exact boundary.
- Phone alerts work only while the app is open in the browser (no background push yet).
- Plain-HTTP deployments are not safe for real logins; use HTTPS.
# FloodWatch-PH
# FloodWatch-PH
