'use strict';
// Dauertest: komplettes Werk, 10 h Spielzeit mit echtem Renderer; Bilanz, Speicher, Objektzahlen, Zustand bleibt gültig
const { chromium } = require('playwright'); const path = require('path'); const { factory } = require('./factory.js'); const Sim = require('../src/sim.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-precise-memory-info'] });
  const p = await b.newPage({ viewport: { width: 700, height: 440 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const { S } = factory({ rich: false }); await p.addInitScript(t => localStorage.setItem('lignatherm.sim.v1', t), Sim.serialize(S));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2500);
  const r = await p.evaluate(async () => {
    const g = __game, S = g.S, out = { heap: [], calls: [], audit: 0, minMoney: S.money, trucks: 0 }; document.querySelector('#spd [data-s="0"]').click();
    for (let h = 0; h < 10; h++) { for (let i = 0; i < 360; i++) { g.Sim.advance(S, 10); if (i % 6 === 0) g.World.update(S, 0.05); S.ev.length = 0; if (S.money < out.minMoney) out.minMoney = S.money; } out.audit += g.Sim.audit(S).length; out.heap.push(Math.round(performance.memory.usedJSHeapSize / 1e6)); out.calls.push(g.World.stats().calls); await new Promise(r => setTimeout(r, 50)); }
    out.t = Math.round(S.t); out.packs = S.stats.packs; out.sold = S.stats.sold; out.faults = S.stats.faults; out.money = S.money; out.alarms = S.alarms.length; out.batches = S.batches.length; out.ev = S.ev.length; out.json = g.Sim.serialize(S).length; return out;
  });
  console.log(JSON.stringify(r));
  ok(r.t >= 36000, 'zehn Stunden Spielzeit simuliert (' + r.t + ' s)'); ok(r.audit === 0, 'Bilanz in jeder Stunde ok'); ok(r.minMoney >= 0 && Number.isInteger(r.money), 'Geld nie negativ');
  ok(r.heap[9] <= r.heap[1] * 2 + 40, 'Speicher wächst nicht unbegrenzt (' + r.heap.join(',') + ' MB)'); ok(Math.max(...r.calls) < 350, 'Draw-Calls < 350 (max ' + Math.max(...r.calls) + ')');
  ok(r.alarms <= 60 && r.batches <= 60 && r.json < 400000, 'Listen und Spielstand bleiben klein (Spielstand ' + Math.round(r.json / 1000) + ' kB)'); ok(r.packs > 1000, 'Produktion läuft dauerhaft (' + r.packs + ' Paletten)');
  ok(errs.length === 0, 'keine JS-Fehler ' + errs.slice(0, 2).join('|')); await b.close(); console.log(fails ? fails + ' FEHLER' : 'DAUERTEST OK'); process.exit(fails ? 1 : 0);
})();
