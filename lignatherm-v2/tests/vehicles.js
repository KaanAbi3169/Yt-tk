'use strict';
// Misst in der echten Darstellung (Browser): Fahrzeuge dürfen nicht rückwärts fahren, nicht springen, nicht ruckartig drehen,
// sich nicht überlappen. NODE_PATH=$(npm root -g) node tests/vehicles.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 500, height: 360 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800);
  await p.evaluate(() => { const g = __game; g.S.lvl.inT = 3; g.S.lvl.outT = 3; g.S.helpT = 1e9; // Störungen aus: der Test misst Fahrverhalten, nicht Produktion
    g.S.money += 1e7; g.S.m0 += 1e7; g.C.advance(g.S, 60, 1000);
    window.__rec = []; (function s() { const g = __game, o = []; g.V.trucks.forEach((m, id) => o.push([id, m.position.x, m.position.z, m.rotation.y, m.visible])); __rec.push([g.S.t, o]); requestAnimationFrame(s); })(); });
  await p.waitForTimeout(40000);
  const rec = await p.evaluate(() => __rec); await b.close();
  const hist = new Map(); let maxWin = 0; const last = new Map(); let frames = 0, maxJump = 0, maxTurn = 0, back = 0, over = 0, moves = 0;
  for (const [t, o] of rec) {
    frames++;
    for (const [id, x, z, h] of o) {
      const l = last.get(id);
      if (l && t > l.t) {
        const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz), dt = t - l.t;
        maxJump = Math.max(maxJump, d / dt);
        if (d > 0.02) { moves++; const fwd = dx * Math.sin(h) + dz * Math.cos(h); if (fwd < -0.02) back++; let dh = Math.abs(h - l.h); while (dh > Math.PI) dh = Math.abs(dh - 2 * Math.PI); maxTurn = Math.max(maxTurn, dh / d); if (dh / d > 0.6 && d > 0.2) back += 0; }
      }
      last.set(id, { t, x, z, h });
      const hh = hist.get(id) || []; hh.push([t, x, z]); hist.set(id, hh); while (hh.length > 1 && t - hh[0][0] > 1.2) hh.shift(); if (t - hh[0][0] >= 1.0) maxWin = Math.max(maxWin, Math.hypot(x - hh[0][1], z - hh[0][2]) / (t - hh[0][0]));
    }
    for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) if (Math.hypot(o[i][1] - o[j][1], o[i][2] - o[j][2]) < 3.6) over++;
  }
  console.log('Bilder', frames, '| Bewegungen', moves, '| max. Geschw. über >=1 s (Einheiten/s)', maxWin.toFixed(2), '(Einzelbild-Spitze', maxJump.toFixed(1) + ')', '| max. Drehung je Einheit (rad)', maxTurn.toFixed(2), '| Rückwärts', back, '| Überlappungen', over, '| JS-Fehler', errs.length);
  const ok = frames > 20 && moves > 30 && maxWin < 6.6 /* VMAX 6 + 10 % Rundung der 0,1-s-Taktung im 1-s-Fenster */ && maxTurn < 0.6 && back === 0 && over === 0 && !errs.length;
  console.log(ok ? 'FAHRZEUGE OK' : 'FAHRZEUGE FEHLER'); process.exit(ok ? 0 : 1);
})();
