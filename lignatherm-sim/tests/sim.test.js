'use strict';
const Sim = require('../src/sim.js'); let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { route, factory } = require('./factory.js');
{ const { S, m } = factory({ run: true }); const money0 = S.money;
  ok(Sim.audit(S).length === 0, 'Bilanz nach dem Bauen'); ok(S.links.length === 13, 'Linie vollständig verbunden (' + S.links.length + ' Verbindungen)');
  { const S0 = factory({ run: false }); ok(!Sim.command(S0.S, S0.m.press.id, 'start').ok, 'Start ohne Leitwarte/Personal wird abgelehnt'); }
  let bad = 0; for (let i = 0; i < 36000; i++) { Sim.step(S); if (i % 200 === 0) { const a = Sim.audit(S); if (a.length) { bad++; if (bad < 3) console.log(a); } } }
  ok(bad === 0, 'Bilanz hält über 1 h Spielzeit');
  ok(S.stats.packs > 100, 'Paletten im Lager: ' + S.stats.packs + ' (Presse ' + m.press.state + ', Kessel ' + m.boiler.state + ', Refiner ' + m.refiner.state + ')');
  ok(S.stats.sold > 0 || S.stock.n > 0, 'Verkauf/Lager ' + S.stats.sold + '/' + S.stock.n);
  const s = Sim.serialize(S), S2 = Sim.deserialize(s); ok(!!S2 && Sim.audit(S2).length === 0, 'Speichern/Laden');
  ok(Sim.deserialize(s.replace('"money":', '"money":9')) === null, 'Manipulierter Spielstand abgelehnt');
}
{ // Filterpflicht: ohne Filter Bußgeld, mit Filter keins
  const A = factory({ run: true }); const noF = A.S.machines.find(m => m.type === 'filter'); Sim.remove(A.S, noF.id); Sim.advance(A.S, 600); ok(A.S.stats.fines > 0 && A.S.dustMiss > 0, 'ohne Filter: Bußgeld (' + Math.round(A.S.stats.fines / 100) + ' €)');
  const B = factory({ run: true }); Sim.advance(B.S, 600); ok(!B.S.stats.fines, 'mit Filter: kein Bußgeld'); ok(Sim.audit(A.S).length + Sim.audit(B.S).length === 0, 'Bilanz mit Bußgeld'); }
{ const S = Sim.newGame(1); ok(!Sim.place(S, 'refiner', 1000, 0, 0).ok, 'außerhalb abgelehnt'); S.money = 100; ok(!Sim.place(S, 'press', 0, 0, 0).ok && S.money === 100, 'zu wenig Geld ändert nichts'); }
{ // Fuzz
  let n = 0; for (let seed = 1; seed <= 300; seed++) { const S = Sim.newGame(seed); let r = seed; const rn = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
    const types = Object.keys(Sim.TYPES); for (let i = 0; i < 400; i++) { const k = rn(); const ms = S.machines;
      if (k < .2) Sim.place(S, types[Math.floor(rn() * types.length)], Math.floor(rn() * 48), Math.floor(rn() * 36), Math.floor(rn() * 4));
      else if (k < .3 && ms.length) Sim.remove(S, ms[Math.floor(rn() * ms.length)].id);
      else if (k < .45 && ms.length) { const a = ms[Math.floor(rn() * ms.length)], b = ms[Math.floor(rn() * ms.length)]; const p = route(S, a, Math.floor(rn() * 3), b, Math.floor(rn() * 3)); if (p) Sim.connect(S, ['belt', 'pipe', 'plate', 'steam'][Math.floor(rn() * 4)], p, a.id, b.id); }
      else if (k < .55) Sim.hire(S, ['operator', 'mech', 'lab'][Math.floor(rn() * 3)]);
      else if (k < .65 && S.staff.length && ms.length) Sim.assign(S, S.staff[Math.floor(rn() * S.staff.length)].id, rn() < .2 ? null : ms[Math.floor(rn() * ms.length)].id);
      else if (k < .75 && ms.length) Sim.command(S, ms[Math.floor(rn() * ms.length)].id, ['start', 'stop', 'reset', 'service', 'upgrade'][Math.floor(rn() * 5)]);
      else if (k < .8 && S.links.length) Sim.disconnect(S, S.links[Math.floor(rn() * S.links.length)].id);
      else if (k < .85 && S.staff.length) Sim.fire(S, S.staff[0].id);
      else if (k < .9 && ms.length) { const m = ms[Math.floor(rn() * ms.length)], t = Sim.TYPES[m.type], ks = Object.keys(t.spLimits); if (ks.length) Sim.setSp(S, m.id, ks[0], rn() * 300 - 20); }
      else Sim.advance(S, rn() * 30);
      n++; const a = Sim.audit(S); if (a.length) { ok(false, 'Fuzz seed ' + seed + ' Schritt ' + i + ': ' + a[0]); process.exit(1); } } }
  ok(true, 'Fuzz 300 Spiele × 400 Aktionen (' + n + ') ohne Bilanzfehler'); }
console.log(fails ? fails + ' FEHLER' : 'SIM OK'); process.exit(fails ? 1 : 0);
