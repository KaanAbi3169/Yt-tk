'use strict';
// Gemeinsame Testhilfen: Wegesuche und eine komplette, besetzte, gestartete Produktionslinie.
const Sim = require('../src/sim.js');
function route(S, a, pa, b, pb) {
  const key = (x, z) => z * Sim.GW + x, occ = Sim.occupancy(S), free = (x, z) => x >= 0 && z >= 0 && x < Sim.GW && z < Sim.GH && !occ.has(key(x, z));
  let srcs, tgts; if (pa === 'steam') { srcs = Sim.steamStarts(S, a); tgts = new Set(Sim.steamStarts(S, b).map(c => key(...c))); } else { const A = Sim.portsOf(a)[pa], B = Sim.portsOf(b)[pb]; if (!A || !B) return null; if (!free(...A.out) || !free(...B.out)) return null; srcs = [A.out]; tgts = new Set([key(...B.out)]); }
  const prev = new Map(), q = []; srcs.forEach(s => { prev.set(key(...s), null); q.push(s); });
  while (q.length) { const c = q.shift(); if (tgts.has(key(...c))) { const p = []; let k = key(...c); while (k !== null) { p.unshift([k % Sim.GW, Math.floor(k / Sim.GW)]); k = prev.get(k); } return p; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c[0] + dx, z = c[1] + dz, k = key(x, z); if (free(x, z) && !prev.has(k)) { prev.set(k, key(...c)); q.push([x, z]); } } }
  return null;
}
function link(S, kind, a, pa, b, pb) { if (kind === 'steam') { pa = 'steam'; pb = 0; } const p = route(S, a, pa, b, pb); if (!p) return { ok: false, why: 'kein Weg' }; return Sim.connect(S, kind, p, a.id, b.id); }
function factory(opts) {
  opts = opts || {}; const S = Sim.newGame(opts.seed || 7); if (opts.rich) { S.money = S.m0 = 2e10; }
  const P = (t, x, z, r) => { const r2 = Sim.place(S, t, x, z, r || 0); if (!r2.ok) throw new Error(t + ': ' + r2.why); return S.machines.find(m => m.id === r2.id); };
  const m = {}; m.fuel = P('fuel_in', 0, 2); m.boiler = P('boiler', 6, 2); m.chip = P('chip_in', 0, 10); m.refiner = P('refiner', 8, 10); m.dryer = P('dryer', 14, 10); m.glue = P('glue', 20, 10); m.former = P('former', 24, 10); m.press = P('press', 30, 10);
  m.saw = P('saw', 33, 15, 2); m.prof = P('profiler', 27, 15, 2); m.pack = P('packer', 22, 15, 2); m.wh = P('warehouse', 16, 15, 2); m.ctl = P('control', 40, 4); m.lab = P('lab', 40, 8); P('canteen', 40, 12); P('filter', 40, 16);
  const L = [link(S, 'belt', m.fuel, 0, m.boiler, 0), link(S, 'belt', m.chip, 0, m.refiner, 0), link(S, 'pipe', m.refiner, 2, m.dryer, 0), link(S, 'pipe', m.dryer, 2, m.glue, 0), link(S, 'pipe', m.glue, 1, m.former, 0), link(S, 'belt', m.former, 1, m.press, 0), link(S, 'plate', m.press, 2, m.saw, 0), link(S, 'plate', m.saw, 1, m.prof, 0), link(S, 'plate', m.prof, 1, m.pack, 0), link(S, 'plate', m.pack, 1, m.wh, 0), link(S, 'steam', m.boiler, 'steam', m.refiner), link(S, 'steam', m.boiler, 'steam', m.dryer), link(S, 'steam', m.boiler, 'steam', m.press)];
  if (L.some(x => !x.ok)) throw new Error('Link fehlt bei Index ' + L.map((x, i) => x.ok ? '' : i).filter(x => x !== '').join(',') + ' ' + JSON.stringify(L.filter(x => !x.ok)[0]));
  if (opts.run !== false) { const ops = []; for (let i = 0; i < 12; i++) ops.push(Sim.hire(S, 'operator').id); Sim.hire(S, 'mech'); Sim.assign(S, Sim.hire(S, 'lab').id, m.lab.id); Sim.assign(S, ops.pop(), m.ctl.id);
    [m.boiler, m.refiner, m.dryer, m.glue, m.former, m.saw, m.prof, m.pack].forEach(x => Sim.assign(S, ops.pop(), x.id)); Sim.assign(S, ops.pop(), m.press.id); Sim.assign(S, ops.pop(), m.press.id);
    for (const x of [m.fuel, m.chip, m.boiler, m.refiner, m.dryer, m.glue, m.former, m.press, m.saw, m.prof, m.pack]) Sim.command(S, x.id, 'start'); }
  return { S, m };
}
module.exports = { route, link, factory };
