'use strict';
// Dauertest im Browser: ~10 h Spielzeit mit Bot-Spieler, dazwischen echtes Rendern. Prüft Bilanz, Fehler, Objekt- und Speicher-Wachstum.
// NODE_PATH=$(npm root -g) node tests/soak.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-precise-memory-info'] });
  const p = await b.newPage({ viewport: { width: 420, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => localStorage.setItem('lignatherm2.tut', '1'));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2500);
  const res = await p.evaluate(async () => {
    const g = __game, S = g.S, C = g.C, V = g.V, out = { audit: [], trucks: 0, fx: 0, labels: 0, heap: [], minMoney: 1e18, prestiges: 0, orders: 0, repairs: 0 };
    const keys = Object.keys(C.UP); const sleep = ms => new Promise(r => setTimeout(r, ms));
    for (let round = 0; round < 60; round++) {
      for (let k = 0; k < 6; k++) {                          // Bot: Störung beheben, Turbo, billigstes Upgrade, Ziele, Forschung, Neues Werk
        if (S.brk) { C.repair(S); out.repairs++; } C.turbo(S);
        const aff = keys.filter(x => !C.upMax(S, x) && C.upCost(S, x) <= S.money).sort((a, b) => C.upCost(S, a) - C.upCost(S, b)); if (aff.length) C.buy(S, aff[0]);
        C.GOALS.forEach(gl => C.claim(S, gl.id)); C.buyRes(S, 'flex'); C.buyRes(S, 'dach'); if (S.res.dach) C.setProd(S, 'dach'); else if (S.res.flex) C.setProd(S, 'flex');
        if (C.prestigeGain(S) >= 3 && S.lvl.press >= 25) { C.prestige(S); out.prestiges++; }
        C.advance(S, 100, 1e6); out.minMoney = Math.min(out.minMoney, S.money);
        const e = C.audit(S); if (e.length) out.audit.push(e.join(';'));
      }
      for (let f = 0; f < 3; f++) { V.frame(0.016, round + f * .016); await new Promise(r => requestAnimationFrame(r)); }
      if (round % 10 === 9) { await sleep(50); out.heap.push(performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : -1); }
      out.trucks = Math.max(out.trucks, V.trucks.size); out.fx = Math.max(out.fx, document.querySelectorAll('#fx div').length); out.labels = document.querySelectorAll('.lab').length;
    }
    out.t = Math.round(S.t / 3600 * 10) / 10; out.money = S.money; out.shares = S.shares; out.sold = S.all.sold; out.orders = S.all.orders; out.lvl = S.lvl; return out;
  });
  await b.close();
  let fails = 0; const ok = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' → ' + d)); if (!c) fails++; };
  console.log('     Spielzeit', res.t, 'h · Neue Werke', res.prestiges, '· Anteile', res.shares, '· verkauft', res.sold, '· Aufträge', res.orders, '· Reparaturen', res.repairs, '· Heap MB', res.heap.join(','));
  ok('Bilanz nach jedem Schritt stimmt', res.audit.length === 0, res.audit.slice(0, 3).join(' | '));
  ok('Geld nie negativ', res.minMoney >= 0, res.minMoney);
  ok('Fahrzeug-Objekte bleiben begrenzt (≤ 14)', res.trucks <= 14, res.trucks);
  ok('Schwebetexte werden aufgeräumt (≤ 12)', res.fx <= 12, res.fx);
  ok('Beschriftungen konstant (7)', res.labels === 7, res.labels);
  const h = res.heap.filter(x => x > 0); ok('Speicher wächst nicht unbegrenzt (letzter ≤ 2× erster + 40 MB)', !h.length || h[h.length - 1] <= h[0] * 2 + 40, h.join(','));
  ok('keine JS-Fehler', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(fails ? 'SOAK FEHLER' : 'SOAK OK'); process.exit(fails ? 1 : 0);
})();
