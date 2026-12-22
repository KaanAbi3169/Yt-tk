'use strict';
// Prüft die Werksoptik: alle fünf Prozess-Anlagen als Modell, Rohrbrücke mit Materialströmen, Mitarbeiter (Laufzone, Störungseinsatz), Draw-Calls.
// NODE_PATH=$(npm root -g) node tests/plant.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 700, height: 440 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2500);
  const r = await p.evaluate(async () => {
    const g = __game, S = g.S, P = window.Plant, out = {};
    out.models = g.V.models; out.infos = Art.infos.length === 5 && Art.infos.every(i => i.swapped);
    out.lines = P.lines.length;
    S.helpT = 1e9; S.money += 1e8; S.m0 += 1e8; ['yard', 'chip', 'fiber', 'press', 'ship'].forEach(k => S.lvl[k] = 12); g.C.advance(S, 400, 3000); S.buf[0] = 200; S.buf[1] = 20; S.buf[2] = 20; S.buf[3] = 10;
    await new Promise(r => setTimeout(r, 1500));
    out.flowVisible = P.lines.filter(l => l.mesh.visible).length;
    out.workersVisible = P.workers.filter(w => w.g.visible).length;
    let bad = 0; P.workers.forEach(w => { if (!w.g.visible) return; const x = w.g.position.x, z = w.g.position.z; if (!isFinite(x) || !isFinite(z) || x < -45 || x > 55 || z > 0.9 || z < -3) bad++; }); out.badWorkers = bad;
    S.brk = 2; S.brkT = 1e9; await new Promise(r => setTimeout(r, 7000));
    out.repairCrew = P.workers.filter(w => w.st === 2 && w.g.visible && w.work && Math.abs(w.x - g.C.BX[2]) < 2.5 && w.path.length === 0).length;
    S.brk = null; S.brkT = 0; await new Promise(r => setTimeout(r, 800)); out.crewReleased = P.workers.filter(w => w.work).length;
    out.calls = g.V.info().render.calls; out.tris = g.V.info().render.triangles;
    return out;
  });
  await b.close();
  console.log(JSON.stringify(r), '| JS-Fehler', errs.length);
  const ok = r.models >= 12 && r.infos && r.lines >= 9 && r.flowVisible >= 6 && r.workersVisible >= 10 && r.badWorkers === 0 && r.repairCrew >= 2 && r.crewReleased === 0 && r.calls < 420 && errs.length === 0;
  console.log(ok ? 'WERK OK' : 'WERK FEHLER'); process.exit(ok ? 0 : 1);
})();
