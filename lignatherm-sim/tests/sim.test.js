'use strict';
const Sim = require('../src/sim.js'); let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// Hilfsfunktion: Weg zwischen zwei Ports per Breitensuche
function route(S, a, pa, b, pb) {
  const A = Sim.portsOf(a)[pa], B = Sim.portsOf(b)[pb]; if (!A || !B) return null; const occ = Sim.occupancy(S), key = (x, z) => z * Sim.GW + x;
  const free = (x, z) => x >= 0 && z >= 0 && x < Sim.GW && z < Sim.GH && !occ.has(key(x, z));
  const s = A.out, t = B.out; if (!free(...s) || !free(...t)) return null;
  const prev = new Map([[key(...s), null]]), q = [s];
  while (q.length) { const c = q.shift(); if (c[0] === t[0] && c[1] === t[1]) { const p = []; let k = key(...c); while (k !== null) { p.unshift([k % Sim.GW, Math.floor(k / Sim.GW)]); k = prev.get(k); } return p; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c[0] + dx, z = c[1] + dz, k = key(x, z); if (free(x, z) && !prev.has(k)) { prev.set(k, key(...c)); q.push([x, z]); } } }
  return null;
}
function link(S, kind, a, pa, b, pb) { const p = route(S, a, pa, b, pb); if (!p) return { ok: false, why: 'kein Weg' }; return Sim.connect(S, kind, p, a.id, b.id); }
function build() {
  const S = Sim.newGame(7); S.money = S.m0 = 2e10; const P = (t, x, z, r) => { const r2 = Sim.place(S, t, x, z, r || 0); if (!r2.ok) throw new Error(t + ': ' + r2.why); return S.machines.find(m => m.id === r2.id); };
  const m = {}; m.fuel = P('fuel_in', 0, 0); m.boiler = P('boiler', 6, 0); m.chip = P('chip_in', 0, 8); m.refiner = P('refiner', 8, 8); m.dryer = P('dryer', 14, 8); m.glue = P('glue', 20, 8); m.former = P('former', 24, 8); m.press = P('press', 30, 8);
  m.saw = P('saw', 30, 14); m.prof = P('profiler', 26, 14); m.pack = P('packer', 22, 14); m.wh = P('warehouse', 16, 14); P('control', 40, 2); P('lab', 40, 6); P('canteen', 40, 10); P('filter', 40, 14);
  return { S, m };
}
{ const { S, m } = build(); const L = [];
  L.push(link(S, 'belt', m.fuel, 0, m.boiler, 0), link(S, 'belt', m.chip, 0, m.refiner, 0), link(S, 'pipe', m.refiner, 3, m.dryer, 0), link(S, 'pipe', m.dryer, 3, m.glue, 0), link(S, 'pipe', m.glue, 1, m.former, 0), link(S, 'belt', m.former, 1, m.press, 0), link(S, 'plate', m.press, 3, m.saw, 0), link(S, 'plate', m.saw, 1, m.prof, 0), link(S, 'plate', m.prof, 1, m.pack, 0), link(S, 'plate', m.pack, 1, m.wh, 0));
  ok(L.every(x => x.ok), 'Linie verbindbar ' + JSON.stringify(L.filter(x => !x.ok)));
  const st = link(S, 'steam', m.boiler, 1, m.refiner, 1); ok(st.ok, 'Dampf Kessel→Refiner ' + (st.why || '')); const st2 = link(S, 'steam', m.refiner, 2, m.dryer, 1); ok(st2.ok, 'Dampf Refiner→Trockner ' + (st2.why || '')); const st3 = link(S, 'steam', m.dryer, 2, m.press, 1); ok(st3.ok, 'Dampf Trockner→Presse ' + (st3.why || ''));
  ok(Sim.audit(S).length === 0, 'Bilanz nach dem Bauen');
  ok(!Sim.command(S, m.press.id, 'start').ok, 'Start ohne Leitwarte/Personal wird abgelehnt');
  const ctl = S.machines.find(x => x.type === 'control'), lab = S.machines.find(x => x.type === 'lab');
  const ops = []; for (let i = 0; i < 14; i++) ops.push(Sim.hire(S, 'operator').id); const mech = Sim.hire(S, 'mech').id, lt = Sim.hire(S, 'lab').id; Sim.assign(S, lt, lab.id);
  Sim.assign(S, ops.pop(), ctl.id); [m.boiler, m.refiner, m.dryer, m.glue, m.former, m.saw, m.prof, m.pack].forEach(x => Sim.assign(S, ops.pop(), x.id)); Sim.assign(S, ops.pop(), m.press.id); Sim.assign(S, ops.pop(), m.press.id);
  for (const x of [m.fuel, m.chip, m.boiler, m.refiner, m.dryer, m.glue, m.former, m.press, m.saw, m.prof, m.pack]) { const r = Sim.command(S, x.id, 'start'); if (!r.ok) console.log('start', x.type, r.why); }
  let bad = 0, t = 0; const money0 = S.money; for (let i = 0; i < 3600 * 10; i++) { Sim.step(S); if (i % 200 === 0) { const a = Sim.audit(S); if (a.length) { bad++; if (bad < 3) console.log(a); } } }
  ok(bad === 0, 'Bilanz hält über 1 h Spielzeit');
  ok(S.stats.packs > 0, 'Paletten im Lager: ' + S.stats.packs + ' (Status Presse ' + m.press.state + ', Kessel ' + m.boiler.state + ', Refiner ' + m.refiner.state + ')');
  ok(S.stats.sold > 0 || S.stock.n > 0, 'Verkauf/Lager ' + S.stats.sold + '/' + S.stock.n);
  console.log('Geld', (S.money / 100) | 0, 'Start', (money0 / 100) | 0, 'Störungen', S.stats.faults, 'Alarme', S.alarms.length, 'Qualität Charge', (S.batches[0] || {}).q);
  const s = Sim.serialize(S), S2 = Sim.deserialize(s); ok(!!S2 && Sim.audit(S2).length === 0, 'Speichern/Laden');
  ok(Sim.deserialize(s.replace('"money":', '"money":9')) === null, 'Manipulierter Spielstand abgelehnt');
}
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
