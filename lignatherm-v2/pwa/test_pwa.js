#!/usr/bin/env node
// Automatischer PWA-Test: baut dist/, startet statischen Server, prueft per Playwright
// Manifest, Icons, Service Worker, Offline-Start, Cache-Versionierung, Unveraendertheit der Quelle.
// Aufruf: NODE_PATH=$(npm root -g) node pwa/test_pwa.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const DIST_A = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-a-')), DIST_B = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-b-'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let root = DIST_A;
let pass = 0, fail = 0;
function check(name, ok, detail) { (ok ? pass++ : fail++); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail !== undefined ? ' — ' + detail : ''}`); }
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function pngInfo(f) { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] }; }

(async () => {
  const srcBefore = sha(path.join(ROOT, 'index.html'));
  execFileSync('node', [path.join(__dirname, 'build_pwa.js'), '--out', DIST_A], { stdio: 'pipe' });
  execFileSync('node', [path.join(__dirname, 'build_pwa.js'), '--out', DIST_B], { stdio: 'pipe', env: { ...process.env, PWA_BUILD_SALT: 'v2' } });
  check('Original index.html unveraendert', sha(path.join(ROOT, 'index.html')) === srcBefore && !/manifest\.webmanifest/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')));

  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(fs.readFileSync(f));
  }).listen(0);
  const base = `http://localhost:${server.address().port}/`;

  // --- Manifest statisch ---
  const mf = JSON.parse(fs.readFileSync(path.join(DIST_A, 'manifest.webmanifest'), 'utf8'));
  for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'background_color', 'theme_color', 'icons'])
    check(`Manifest-Feld ${k}`, mf[k] !== undefined && mf[k] !== '');
  check('Manifest display=standalone', mf.display === 'standalone');
  check('Manifest: 192, 512 und maskable vorhanden', ['192x192', '512x512'].every((s) => mf.icons.some((i) => i.sizes === s && /any/.test(i.purpose))) && mf.icons.some((i) => /maskable/.test(i.purpose)));
  for (const i of mf.icons) {
    const f = path.join(DIST_A, i.src), ok = fs.existsSync(f); const info = ok && pngInfo(f);
    check(`Icon ${i.src} (${i.purpose})`, ok && `${info.w}x${info.h}` === i.sizes, ok ? `${info.w}x${info.h}` : 'fehlt');
  }
  const appstore = pngInfo(path.join(DIST_A, 'icons/icon-1024.png'));
  check('App-Store-Icon 1024x1024 ohne Alpha (PNG-Farbtyp RGB)', appstore.w === 1024 && appstore.h === 1024 && appstore.colorType === 2, `Farbtyp ${appstore.colorType}`);
  const html = fs.readFileSync(path.join(DIST_A, 'index.html'), 'utf8');
  check('dist/index.html: Manifest-Link, apple-touch-icon, SW-Registrierung', /rel="manifest"/.test(html) && /rel="apple-touch-icon"/.test(html) && /serviceWorker/.test(html));
  const startupLinks = [...html.matchAll(/apple-touch-startup-image"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  check('Alle Splash-Links zeigen auf existierende Dateien', startupLinks.length > 0 && startupLinks.every((u) => fs.existsSync(path.join(DIST_A, u))), `${startupLinks.length} Splash-Bilder`);

  // --- Browser ---
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.waitForSelector('#money', { timeout: 30000 });
  const mfHref = await page.getAttribute('link[rel=manifest]', 'href');
  const mfRes = await page.evaluate(async (h) => { const r = await fetch(h); return { ok: r.ok, type: r.headers.get('content-type'), j: await r.json() }; }, mfHref);
  check('Manifest im Browser ladbar und JSON-gueltig', mfRes.ok && mfRes.j.name === mf.name, mfRes.type);
  const icoOk = await page.evaluate(async (icons) => Promise.all(icons.map((s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => r('FEHLER'); i.src = s; }))), mf.icons.map((i) => i.src));
  check('Icons laden im Browser (naturalWidth stimmt)', icoOk.every((v, k) => v === mf.icons[k].sizes), icoOk.join(', '));
  const touch = await page.evaluate(() => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = document.querySelector('link[rel=apple-touch-icon]').href; }));
  check('apple-touch-icon lädt (180 px)', touch === 180, String(touch));

  const reg = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, state: r.active && r.active.state }; });
  check('Service Worker registriert und aktiv', reg.state === 'activated', `${reg.scope} / ${reg.state}`);
  await page.reload(); await page.waitForSelector('#money');
  check('Seite wird nach Reload vom Service Worker kontrolliert', await page.evaluate(() => !!navigator.serviceWorker.controller));
  const keys1 = await page.evaluate(() => caches.keys());
  const cached = await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); return (await c.keys()).map((r) => new URL(r.url).pathname); });
  check('Precache enthaelt index.html, Manifest, Icons', cached.includes('/index.html') && cached.includes('/manifest.webmanifest') && cached.some((p) => p.includes('icon-512')), `${cached.length} Eintraege, Cache ${keys1.join(',')}`);

  // --- Offline ---
  await ctx.setOffline(true);
  const failed = []; page.on('requestfailed', (r) => failed.push(r.url()));
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#money', { timeout: 30000 });
  const off = await page.evaluate(() => ({ title: document.title, canvas: !!document.getElementById('gl'), money: document.getElementById('money').textContent, glCtx: (() => { const c = document.getElementById('gl'); return !!(c.getContext('webgl2') || c.getContext('webgl')); })() }));
  check('Offline-Reload liefert die Seite (Titel)', /^Lignatherm Werk/.test(off.title), off.title);
  check('Offline: Canvas + HUD vorhanden, WebGL-Kontext', off.canvas && off.money.length > 0 && off.glCtx, `money="${off.money}"`);
  const offNav = await page.goto(base + '?source=pwa'); // Query-String-Navigation offline
  check('Offline: Navigation mit ?source=pwa (start_url) funktioniert', offNav && offNav.ok());
  const offIcon = await page.evaluate(() => fetch('icons/icon-192.png').then((r) => r.status));
  check('Offline: Icons kommen aus dem Cache', offIcon === 200, String(offIcon));
  await page.waitForTimeout(1500);
  check('Offline: keine JS-Fehler auf der Seite', errors.length === 0, errors.join(' | ') || 'keine');
  await ctx.setOffline(false);

  // --- Cache-Versionierung: neue Version, alter Cache wird entfernt ---
  await page.evaluate(() => caches.open('lignatherm-veraltet-test'));
  root = DIST_B;
  await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  for (let i = 0; i < 90; i++) { // bis zu 45 s auf Aktivierung der neuen Version warten
    const k = await page.evaluate(() => caches.keys());
    if (k.length === 1 && !k.includes('lignatherm-veraltet-test') && k[0] !== keys1[0]) break;
    await page.waitForTimeout(500);
  }
  const keys2 = await page.evaluate(() => caches.keys());
  check('Neue SW-Version: genau ein Cache, veraltete Caches geloescht', keys2.length === 1 && keys2[0] !== keys1[0] && !keys2.includes('lignatherm-veraltet-test'), `vorher ${keys1} -> nachher ${keys2}`);

  await browser.close(); server.close();
  for (const d of [DIST_A, DIST_B]) fs.rmSync(d, { recursive: true, force: true });
  console.log(`\nErgebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('Testabbruch:', e); process.exit(2); });
