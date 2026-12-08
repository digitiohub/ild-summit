// Zero-dependency server: node:http + node:sqlite (Node >= 22.13).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'pacs@2026';
// The default is public in the repo, so never let it reach production.
if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
  console.error('ADMIN_PASSWORD must be set in production.');
  process.exit(1);
}
const SPECIALITIES = ['Chest Physician/Pulmonologist', 'Consulting Physician', 'Post-Graduate'];

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'registrations.db'));
db.exec(`CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, email TEXT NOT NULL, mobile TEXT NOT NULL,
  speciality TEXT NOT NULL, city TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`);

// shortcut: sessions live in memory, so admins re-login after a restart; move to the DB if that annoys.
const sessions = new Set();

function validate(b) {
  const v = {
    name: String(b.name ?? '').trim(),
    email: String(b.email ?? '').trim().toLowerCase(),
    mobile: String(b.mobile ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''),
    speciality: String(b.speciality ?? ''),
    city: String(b.city ?? '').trim(),
  };
  if (v.name.length < 2 || v.name.length > 100) return { error: 'Please enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) || v.email.length > 150) return { error: 'Please enter a valid email ID.' };
  if (!/^[6-9]\d{9}$/.test(v.mobile)) return { error: 'Please enter a valid 10-digit mobile number.' };
  if (!SPECIALITIES.includes(v.speciality)) return { error: 'Please select your speciality.' };
  if (v.city.length < 2 || v.city.length > 100) return { error: 'Please enter your city.' };
  return { value: v };
}

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': isJson ? 'application/json' : 'text/plain', ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readJson(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve({}); } });
  });
}

const isAdmin = (req) => sessions.has((req.headers.cookie || '').match(/sid=([a-f0-9]+)/)?.[1]);
const csvCell = (s) => `"${String(s).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`; // blocks Excel formula injection

const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.css': 'text/css' };
const STATIC = { '/': 'index.html', '/admin': 'admin.html', '/banner.png': 'banner.png' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (req.method === 'GET' && STATIC[p]) {
    const file = path.join(__dirname, 'public', STATIC[p]);
    return send(res, 200, fs.readFileSync(file), { 'Content-Type': TYPES[path.extname(file)] });
  }

  if (req.method === 'POST' && p === '/api/register') {
    const { error, value } = validate(await readJson(req));
    if (error) return send(res, 400, { error });
    db.prepare('INSERT INTO registrations (name, email, mobile, speciality, city) VALUES (?, ?, ?, ?, ?)')
      .run(value.name, value.email, value.mobile, value.speciality, value.city);
    return send(res, 201, { ok: true });
  }

  if (req.method === 'POST' && p === '/api/login') {
    const { password } = await readJson(req);
    const a = Buffer.from(String(password ?? '')), b = Buffer.from(ADMIN_PASSWORD);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return send(res, 401, { error: 'Incorrect password.' });
    const sid = crypto.randomBytes(24).toString('hex');
    sessions.add(sid);
    return send(res, 200, { ok: true }, { 'Set-Cookie': `sid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200` });
  }

  if (p.startsWith('/api/admin/') && !isAdmin(req)) return send(res, 401, { error: 'Not logged in.' });

  if (req.method === 'POST' && p === '/api/admin/logout') {
    sessions.delete((req.headers.cookie || '').match(/sid=([a-f0-9]+)/)?.[1]);
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
  }

  if (req.method === 'GET' && p === '/api/admin/registrations') {
    return send(res, 200, db.prepare('SELECT * FROM registrations ORDER BY id DESC').all());
  }

  if (req.method === 'GET' && p === '/api/admin/export.csv') {
    const rows = db.prepare('SELECT * FROM registrations ORDER BY id').all();
    const head = ['ID', 'Name', 'Email', 'Mobile', 'Speciality', 'City', 'Registered At (UTC)'];
    const csv = [head, ...rows.map((r) => [r.id, r.name, r.email, r.mobile, r.speciality, r.city, r.created_at])]
      .map((r) => r.map(csvCell).join(',')).join('\r\n');
    return send(res, 200, '﻿' + csv, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="pacs-ild-registrations.csv"',
    });
  }

  send(res, 404, { error: 'Not found' });
});

// PID 1 in Docker ignores SIGTERM by default; exit promptly on redeploy (SQLite writes are synchronous).
process.on('SIGTERM', () => process.exit(0));
if (require.main === module) server.listen(PORT, () => console.log(`Form: http://localhost:${PORT}  Admin: http://localhost:${PORT}/admin`));
module.exports = { server, validate };
