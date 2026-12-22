'use strict';
// Kamera-Bedienung: 1 Finger fährt (Karte folgt dem Finger), 2 Finger drehen/neigen/zoomen. NODE_PATH=$(npm root -g) node tests/camera.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); let fails = 0;
  const ok = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' → ' + d)); if (!c) fails++; };
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(1200);
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  const scr = () => p.evaluate(() => { const V = __game.V, c = V.cam; const cam = V.camera(); const v = cam.position.clone ? null : null; return { c: { ...c } }; });
  // Bildschirmposition eines Bodenpunkts (Mitte der Werke)
  const proj = () => p.evaluate(() => { const V = __game.V, cam = V.camera(); const q = new cam.position.constructor(0, 0, -4).project(cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; });
  const cam0 = (await scr()).c, a = await proj();
  // 1 Finger nach rechts ziehen → Bodenpunkt wandert mit nach rechts
  await touch('touchStart', [[150, 300]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[150 + i * 10, 300]]); await touch('touchEnd', []);
  await p.waitForTimeout(150); const b1 = await proj(), c1 = (await scr()).c;
  ok('1 Finger rechts: Karte folgt nach rechts', b1[0] - a[0] > 20, a + ' → ' + b1);
  ok('1 Finger: Blickrichtung (Drehung) bleibt gleich', Math.abs(c1.az - cam0.az) < 1e-6 && Math.abs(c1.pol - cam0.pol) < 1e-6 && Math.abs(c1.dist - cam0.dist) < 1e-6, JSON.stringify(c1));
  // 1 Finger nach unten ziehen → Bodenpunkt wandert nach unten
  const a2 = await proj(); await touch('touchStart', [[150, 300]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[150, 300 + i * 10]]); await touch('touchEnd', []);
  await p.waitForTimeout(150); const b2 = await proj();
  ok('1 Finger runter: Karte folgt nach unten', b2[1] - a2[1] > 10, a2 + ' → ' + b2);
  // 2 Finger spreizen → Zoom näher
  const c2 = (await scr()).c; await touch('touchStart', [[150, 400], [250, 400]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[150 - i * 6, 400], [250 + i * 6, 400]]); await touch('touchEnd', []);
  await p.waitForTimeout(150); const c3 = (await scr()).c;
  ok('2 Finger spreizen: näher ran', c3.dist < c2.dist * 0.8, c2.dist + ' → ' + c3.dist);
  ok('2 Finger spreizen: Karte wird nicht verschoben', Math.hypot(c3.tx - c2.tx, c3.tz - c2.tz) < 0.01, JSON.stringify([c2.tx, c3.tx]));
  // 2 Finger drehen (Uhrzeigersinn): wie ein Kopf, der sich dreht – die Kamera folgt den Fingern, die Karte wandert gegenläufig (so gewünscht)
  const rel = () => p.evaluate(() => { const V = __game.V, cam = V.camera(), c = V.cam, T = cam.position.constructor; const q0 = new T(c.tx, 0, c.tz).project(cam), q1 = new T(c.tx + 10, 0, c.tz).project(cam); return Math.atan2(-(q1.y - q0.y), q1.x - q0.x); });
  const c4 = (await scr()).c, ang0 = await rel(); await touch('touchStart', [[150, 400], [250, 400]]);
  for (let i = 1; i <= 10; i++) { const w = i * 0.08, cx = 200, cy = 400, r = 50; await touch('touchMove', [[cx - r * Math.cos(w), cy - r * Math.sin(w)], [cx + r * Math.cos(w), cy + r * Math.sin(w)]]); } await touch('touchEnd', []);
  await p.waitForTimeout(300); const c5 = (await scr()).c, ang1 = await rel(); let dA = ang1 - ang0; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA < -Math.PI) dA += 2 * Math.PI;
  ok('2 Finger drehen: Ansicht dreht sich', Math.abs(c5.az - c4.az) > 0.3, c4.az + ' → ' + c5.az);
  ok('2 Finger im Uhrzeigersinn: die Kamera dreht mit den Fingern (Karte scheint gegenläufig)', dA > 0.3, 'Winkeländerung ' + dA.toFixed(2));
  // 2 Finger hoch → neigen
  const c6 = (await scr()).c; await touch('touchStart', [[150, 500], [250, 500]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[150, 500 - i * 12], [250, 500 - i * 12]]); await touch('touchEnd', []);
  await p.waitForTimeout(150); const c7 = (await scr()).c;
  ok('2 Finger hoch/runter: Neigung ändert sich', Math.abs(c7.pol - c6.pol) > 0.1, c6.pol + ' → ' + c7.pol);
  ok('keine JS-Fehler', errs.length === 0, errs.join(';'));
  await b.close(); console.log(fails ? 'KAMERA FEHLER' : 'KAMERA OK'); process.exit(fails ? 1 : 0);
})();
