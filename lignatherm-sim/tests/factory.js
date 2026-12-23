'use strict';
// Gemeinsame Testhilfen: Wegesuche und eine komplette, besetzte, gestartete Produktionslinie.
const Sim = require('../src/sim.js');
function route(S, a, pa, b, pb) {
  const A = Sim.portsOf(a)[pa], B = Sim.portsOf(b)[pb]; if (!A || !B) return null; const occ = Sim.occupancy(S), key = (x, z) => z * Sim.GW + x;
  const free = (x, z) => x >= 0 && z >= 0 && x < Sim.GW && z < Sim.GH && !occ.has(key(x, z)); const s = A.out, t = B.out; if (!free(...s) || !free(...t)) return null;
  const prev = new Map([[key(...s), null]]), q = [s];
  while (q.length) { const c = q.shift(); if (c[0] === t[0] && c[1] === t[1]) { const p = []; let k = key(...c); while (k !== null) { p.unshift([k % Sim.GW, Math.floor(k / Sim.GW)]); k = prev.get(k); } return p; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c[0] + dx, z = c[1] + dz, k = key(x, z); if (free(x, z) && !prev.has(k)) { prev.set(k, key(...c)); q.push([x, z]); } } }
  return null;
}
function link(S, kind, a, pa, b, pb) { const p = route(S, a, pa, b, pb); if (!p) return { ok: false, why: 'kein Weg' }; return Sim.connect(S, kind, p, a.id, b.id); }
function factory(opts) {
  opts = opts || {}; const S = Sim.newGame(opts.seed || 7); if (opts.rich) { S.money = S.m0 = 2e10; }
  const P = (t, x, z, r) => { const r2 = Sim.place(S, t, x, z, r || 0); if (!r2.ok) throw new Error(t + ': ' + r2.why); return S.machines.find(m => m.id === r2.id); };
  const m = {}; m.fuel = P('fuel_in', 0, 0); m.boiler = P('boiler', 6, 0); m.chip = P('chip_in', 0, 8); m.refiner = P('refiner', 8, 8); m.dryer = P('dryer', 14, 8); m.glue = P('glue', 20, 8); m.former = P('former', 24, 8); m.press = P('press', 30, 8);
  m.saw = P('saw', 30, 14); m.prof = P('profiler', 26, 14); m.pack = P('packer', 22, 14); m.wh = P('warehouse', 16, 14); m.ctl = P('control', 40, 2); m.lab = P('lab', 40, 6); P('canteen', 40, 10); P('filter', 40, 14);
  const L = [link(S, 'belt', m.fuel, 0, m.boiler, 0), link(S, 'belt', m.chip, 0, m.refiner, 0), link(S, 'pipe', m.refiner, 3, m.dryer, 0), link(S, 'pipe', m.dryer, 3, m.glue, 0), link(S, 'pipe', m.glue, 1, m.former, 0), link(S, 'belt', m.former, 1, m.press, 0), link(S, 'plate', m.press, 3, m.saw, 0), link(S, 'plate', m.saw, 1, m.prof, 0), link(S, 'plate', m.prof, 1, m.pack, 0), link(S, 'plate', m.pack, 1, m.wh, 0), link(S, 'steam', m.boiler, 1, m.refiner, 1), link(S, 'steam', m.refiner, 2, m.dryer, 1), link(S, 'steam', m.dryer, 2, m.press, 1)];
  if (L.some(x => !x.ok)) throw new Error('Link: ' + JSON.stringify(L.filter(x => !x.ok)));
  if (opts.run !== false) { const ops = []; for (let i = 0; i < 12; i++) ops.push(Sim.hire(S, 'operator').id); Sim.hire(S, 'mech'); Sim.assign(S, Sim.hire(S, 'lab').id, m.lab.id); Sim.assign(S, ops.pop(), m.ctl.id);
    [m.boiler, m.refiner, m.dryer, m.glue, m.former, m.saw, m.prof, m.pack].forEach(x => Sim.assign(S, ops.pop(), x.id)); Sim.assign(S, ops.pop(), m.press.id); Sim.assign(S, ops.pop(), m.press.id);
    for (const x of [m.fuel, m.chip, m.boiler, m.refiner, m.dryer, m.glue, m.former, m.press, m.saw, m.prof, m.pack]) Sim.command(S, x.id, 'start'); }
  return { S, m };
}
module.exports = { route, link, factory };
