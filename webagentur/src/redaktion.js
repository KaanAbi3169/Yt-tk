'use strict';
// Redaktion: Kunden pflegen Neuigkeiten und Anlässe selbst. Zugang über geheimen Link (Token, nur als Hash gespeichert),
// öffentlicher Feed (JSON) wird von der Kunden-Website zur Laufzeit geladen – keine Neuveröffentlichung der Seite nötig.
const crypto = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const U = require('./util');
const { logEvent } = require('./db');

const bad = (m, code = 400) => Object.assign(new Error(m), { code });
const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const zurichToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z'));

function createEditor(db, companyId) {
  const c = db.get('SELECT id,contact_state,status FROM companies WHERE id=?', companyId);
  if (!c) throw bad('Firma nicht gefunden', 404);
  const token = crypto.randomBytes(24).toString('base64url');
  return db.tx(() => {
    const ex = db.get('SELECT public_id FROM editors WHERE company_id=?', companyId);
    const pub = ex?.public_id || crypto.randomBytes(10).toString('hex');
    db.run(`INSERT INTO editors(company_id,token_hash,public_id,created_at) VALUES(?,?,?,?)
      ON CONFLICT(company_id) DO UPDATE SET token_hash=excluded.token_hash, rotated_at=?`, companyId, hashToken(token), pub, U.nowIso(), U.nowIso());
    logEvent(db, companyId, 'redaktion', ex ? 'Redaktionszugang neu erzeugt (alter Link ungültig)' : 'Redaktionszugang erzeugt');
    return { token, public_id: pub, rotated: !!ex };
  });
}
function editorFor(db, token) {
  if (!token || typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  return db.get('SELECT e.company_id, e.public_id, c.name FROM editors e JOIN companies c ON c.id=e.company_id WHERE e.token_hash=?', hashToken(token)) || null;
}

function cleanPost(b) {
  const kind = b.kind === 'event' ? 'event' : 'news';
  const title = String(b.title || '').trim(); if (!title) throw bad('Bitte einen Titel eingeben'); if (title.length > 140) throw bad('Titel ist zu lang (max. 140 Zeichen)');
  const body = String(b.body || '').trim(); if (body.length > 2000) throw bad('Text ist zu lang (max. 2000 Zeichen)');
  const link = String(b.link || '').trim(); if (link && !/^https:\/\/[^\s<>"']{3,290}$/i.test(link)) throw bad('Link muss mit https:// beginnen');
  const date_from = String(b.date_from || b.date || zurichToday()).slice(0, 10); if (!isDate(date_from)) throw bad('Datum ungültig');
  let date_to = String(b.date_to || '').slice(0, 10) || null; if (date_to) { if (!isDate(date_to)) throw bad('Enddatum ungültig'); if (date_to < date_from) throw bad('Das Enddatum liegt vor dem Beginn'); }
  const time = String(b.time || '').trim().slice(0, 40) || null, place = String(b.place || '').trim().slice(0, 120) || null;
  return { kind, title, body, link: link || null, date_from, date_to: kind === 'event' ? date_to : null, time: kind === 'event' ? time : null, place: kind === 'event' ? place : null, published: b.published ? 1 : 0 };
}

function listPosts(db, companyId) { return db.all('SELECT * FROM posts WHERE company_id=? ORDER BY date_from DESC, id DESC LIMIT 500', companyId); }
function savePost(db, companyId, b) {
  const p = cleanPost(b); const now = U.nowIso();
  return db.tx(() => {
    if (b.id) {
      const ex = db.get('SELECT id FROM posts WHERE id=? AND company_id=?', Number(b.id), companyId);   // nur eigene Beiträge
      if (!ex) throw bad('Beitrag nicht gefunden', 404);
      db.run('UPDATE posts SET kind=?,title=?,body=?,link=?,date_from=?,date_to=?,time=?,place=?,published=?,updated_at=? WHERE id=? AND company_id=?', p.kind, p.title, p.body, p.link, p.date_from, p.date_to, p.time, p.place, p.published, now, ex.id, companyId);
      logEvent(db, companyId, 'redaktion', `Beitrag geändert: ${p.title}${p.published ? ' (veröffentlicht)' : ' (Entwurf)'}`);
      return db.get('SELECT * FROM posts WHERE id=?', ex.id);
    }
    if (db.get('SELECT COUNT(*) n FROM posts WHERE company_id=?', companyId).n >= 500) throw bad('Maximal 500 Beiträge – bitte alte löschen');
    const r = db.run('INSERT INTO posts(company_id,kind,title,body,link,date_from,date_to,time,place,published,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', companyId, p.kind, p.title, p.body, p.link, p.date_from, p.date_to, p.time, p.place, p.published, now, now);
    logEvent(db, companyId, 'redaktion', `Beitrag erstellt: ${p.title}${p.published ? ' (veröffentlicht)' : ' (Entwurf)'}`);
    return db.get('SELECT * FROM posts WHERE id=?', Number(r.lastInsertRowid));
  });
}
function deletePost(db, companyId, id) {
  return db.tx(() => {
    const ex = db.get('SELECT title FROM posts WHERE id=? AND company_id=?', Number(id), companyId); if (!ex) throw bad('Beitrag nicht gefunden', 404);
    db.run('DELETE FROM posts WHERE id=? AND company_id=?', Number(id), companyId); logEvent(db, companyId, 'redaktion', `Beitrag gelöscht: ${ex.title}`); return true;
  });
}

function feed(db, publicId) {
  const e = db.get('SELECT company_id FROM editors WHERE public_id=?', publicId); if (!e) return null;
  const today = zurichToday();
  const pick = (r) => ({ id: r.id, title: r.title, body: r.body, link: r.link, date: r.date_from, date_to: r.date_to, time: r.time, place: r.place });
  const news = db.all("SELECT * FROM posts WHERE company_id=? AND kind='news' AND published=1 ORDER BY date_from DESC, id DESC LIMIT 30", e.company_id).map(pick);
  const events = db.all("SELECT * FROM posts WHERE company_id=? AND kind='event' AND published=1 AND COALESCE(date_to,date_from)>=? ORDER BY date_from ASC, id ASC LIMIT 30", e.company_id, today).map(pick);
  return { updated: new Date().toISOString(), news, events };
}
const publishedFor = (db, companyId) => ({ news: db.all("SELECT * FROM posts WHERE company_id=? AND kind='news' AND published=1 ORDER BY date_from DESC, id DESC LIMIT 6", companyId), events: db.all("SELECT * FROM posts WHERE company_id=? AND kind='event' AND published=1 AND COALESCE(date_to,date_from)>=? ORDER BY date_from ASC LIMIT 6", companyId, zurichToday()) });

// ---------- HTTP ----------
const PUB = path.join(__dirname, '..', 'public', 'redaktion');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const fails = new Map();   // IP → [Zeitstempel] falscher Token
function tooMany(ip) { const now = Date.now(); const a = (fails.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000); fails.set(ip, a); return a.length >= 20; }
function noteFail(ip) { const a = fails.get(ip) || []; a.push(Date.now()); fails.set(ip, a); }
const SEC = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' };

/** Gibt true zurück, wenn die Anfrage zur Redaktion gehört und beantwortet wurde. */
async function handle(db, req, res, url) {
  const p = url.pathname; let g;
  const send = (code, body, h = {}) => { const o = body !== null && typeof body === 'object' && !Buffer.isBuffer(body); res.writeHead(code, { ...SEC, ...(o ? { 'content-type': 'application/json; charset=utf-8' } : {}), ...h }); res.end(o ? JSON.stringify(body) : body); return true; };
  if ((g = p.match(/^\/feed\/([a-f0-9]{20})\.json$/))) {
    if (req.method === 'OPTIONS') return send(204, '', { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET' });
    const f = feed(db, g[1]); if (!f) return send(404, { error: 'Nicht gefunden' });
    return send(200, f, { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' });
  }
  if (/^\/redaktion\/[\w-]{20,100}\/?$/.test(p) && req.method === 'GET') {
    return send(200, fs.readFileSync(path.join(PUB, 'index.html')), { 'content-type': MIME['.html'], 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-robots-tag': 'noindex' });
  }
  if ((g = p.match(/^\/redaktion-assets\/(redaktion\.(?:js|css))$/)) && req.method === 'GET') return send(200, fs.readFileSync(path.join(PUB, g[1])), { 'content-type': MIME[path.extname(g[1])], 'cache-control': 'no-cache' });
  if ((g = p.match(/^\/redaktion-api\/(state|save|delete)$/))) {
    const ip = req.socket.remoteAddress || '?';
    if (tooMany(ip)) return send(429, { error: 'Zu viele Versuche. Bitte später erneut versuchen.' });
    const ed = editorFor(db, req.headers['x-redaktion-token']);
    if (!ed) { noteFail(ip); return send(404, { error: 'Dieser Zugangslink ist ungültig oder wurde ersetzt.' }); }
    try {
      if (g[1] === 'state') return send(200, { name: ed.name, public_id: ed.public_id, posts: listPosts(db, ed.company_id) });
      if (req.method !== 'POST') return send(405, { error: 'Methode nicht erlaubt' });
      if (!/application\/json/.test(req.headers['content-type'] || '')) return send(415, { error: 'Nur JSON erlaubt' });
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return send(403, { error: 'Fremde Herkunft nicht erlaubt' });
      const chunks = []; let n = 0; for await (const c of req) { n += c.length; if (n > 50_000) return send(413, { error: 'Anfrage zu gross' }); chunks.push(c); }
      const b = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      if (g[1] === 'save') return send(200, { post: savePost(db, ed.company_id, b) });
      return send(200, { ok: deletePost(db, ed.company_id, b.id) });
    } catch (e) { return send(e.code && Number.isInteger(e.code) ? e.code : (e instanceof SyntaxError ? 400 : 500), { error: e instanceof SyntaxError ? 'Ungültiges JSON' : e.message }); }
  }
  return false;
}

/** Eigener, schlanker Server NUR für Redaktion + Feed (kann öffentlich erreichbar sein; das Dashboard bleibt privat). */
function createRedaktionServer(db) {
  const server = http.createServer(async (req, res) => {
    try { if (!(await handle(db, req, res, new URL(req.url, 'http://x')))) { res.writeHead(404, { ...SEC, 'content-type': 'text/plain; charset=utf-8' }); res.end('Nicht gefunden'); } }
    catch (e) { console.error(e); res.writeHead(500, SEC); res.end('Fehler'); }
  });
  return { server, listen: (port, host = process.env.AGENCY_REDAKTION_HOST || '0.0.0.0') => new Promise((r) => server.listen(port, host, () => r(server.address().port))), close: () => new Promise((r) => server.close(r)) };
}

module.exports = { createEditor, editorFor, savePost, deletePost, listPosts, feed, publishedFor, handle, createRedaktionServer, cleanPost };
