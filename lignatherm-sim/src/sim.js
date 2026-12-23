/* Lignatherm Werk-Simulation – reiner Logikkern (keine Darstellung). Spezifikation: SPEC.md
   Geld = ganze Cent (nur earn/spend), Stoffe = ganze Einheiten mit Hauptbuch (S.led), fester Schritt DT = 0.1 s, Zufall = mulberry32 im Spielstand. */
(function (root) {
'use strict';
const DT = 0.1, GW = 48, GH = 36, DAY = 600, MONEY_CAP = 1e15;
const START_MONEY = 300000000;   // 3.000.000 €
const SIDES = ['N', 'E', 'S', 'W'], SV = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const LINKV = { belt: 1.6, pipe: 3.0, plate: 1.2, steam: 0 }, LINKCOST = { belt: 2500, pipe: 6000, plate: 4000, steam: 5000 };
const ST = ['fuel', 'chips', 'fiber', 'dry', 'glued', 'mat', 'raw', 'cut', 'board', 'pack'];
const STNAME = { fuel: 'Brennstoff', chips: 'Hackschnitzel', fiber: 'Nassfaser', dry: 'Trockenfaser', glued: 'Beleimte Faser', mat: 'Fasermatte', raw: 'Rohplatte', cut: 'Platte (abgelängt)', board: 'Platte (profiliert)', pack: 'Palette' };
const KIND_OF = { fuel: 'belt', chips: 'belt', fiber: 'pipe', dry: 'pipe', glued: 'pipe', mat: 'belt', raw: 'plate', cut: 'plate', board: 'plate', pack: 'plate' };
const P = (k, dx, dz, side, dir) => ({ k, dx, dz, side, dir });
/* Maschinentypen. cost in Cent, power kW, steam t/h, cycle s je Einheit, startT Anfahrzeit s */
const TYPES = {
  fuel_in: { name: 'Brennstoff-Annahme', w: 3, d: 2, cost: 4500000, power: 12, steam: 0, staff: 0, cycle: 6, startT: 5, out: 'fuel', cap: 12, ports: [P('belt', 2, 0, 'E', 'out')], sp: { rate: 6 }, spLimits: { rate: [0, 12] }, wear: 0.02 },
  chip_in: { name: 'Hackschnitzel-Annahme', w: 3, d: 2, cost: 6000000, power: 25, steam: 0, staff: 0, cycle: 5, startT: 5, out: 'chips', cap: 12, ports: [P('belt', 2, 0, 'E', 'out')], sp: { rate: 8 }, spLimits: { rate: [0, 12] }, wear: 0.02 },
  silo: { name: 'Silo', w: 2, d: 2, cost: 3500000, power: 6, steam: 0, staff: 0, cycle: 1, startT: 2, in: 'chips', out: 'chips', cap: 60, ports: [P('belt', 0, 0, 'W', 'in'), P('belt', 1, 0, 'E', 'out')], sp: {}, spLimits: {}, wear: 0.01 },
  boiler: { name: 'Energieanlage (Dampf)', w: 3, d: 3, cost: 25000000, power: 150, steam: 0, staff: 1, cycle: 30, startT: 40, in: 'fuel', cap: 20, steamCap: 8, ports: [P('belt', 0, 0, 'W', 'in'), P('steam', 2, 0, 'E', 'out'), P('steam', 2, 2, 'E', 'out'), P('steam', 1, 0, 'N', 'out')], sp: { rate: 100 }, spLimits: { rate: [30, 110] }, wear: 0.06, needsControl: true },
  refiner: { name: 'Refiner (Kocher + Mühle)', w: 3, d: 3, cost: 30000000, power: 1200, steam: 3.5, staff: 1, cycle: 8, startT: 45, in: 'chips', out: 'fiber', cap: 16, ports: [P('belt', 0, 0, 'W', 'in'), P('steam', 0, 0, 'N', 'in'), P('steam', 2, 0, 'N', 'out'), P('pipe', 2, 1, 'E', 'out')], sp: { rate: 100, fine: 50 }, spLimits: { rate: [40, 110], fine: [20, 80] }, wear: 0.08, needsControl: true },
  dryer: { name: 'Rohrstromtrockner', w: 3, d: 3, cost: 22000000, power: 450, steam: 2.5, staff: 1, cycle: 7, startT: 35, in: 'fiber', out: 'dry', cap: 16, ports: [P('pipe', 0, 1, 'W', 'in'), P('steam', 0, 0, 'N', 'in'), P('steam', 2, 0, 'N', 'out'), P('pipe', 2, 1, 'E', 'out')], sp: { rate: 100, moist: 8 }, spLimits: { rate: [40, 110], moist: [3, 14] }, wear: 0.06, needsControl: true },
  glue: { name: 'Beleimung (EVOjet)', w: 2, d: 2, cost: 9000000, power: 90, steam: 0, staff: 1, cycle: 5, startT: 20, in: 'dry', out: 'glued', cap: 12, ports: [P('pipe', 0, 0, 'W', 'in'), P('pipe', 1, 0, 'E', 'out')], sp: { rate: 100, glue: 10 }, spLimits: { rate: [40, 110], glue: [4, 16] }, wear: 0.05, needsControl: true, matCost: 600 },
  former: { name: 'Formstation + Vorpresse', w: 3, d: 2, cost: 18000000, power: 220, steam: 0, staff: 1, cycle: 6, startT: 30, in: 'glued', out: 'mat', cap: 12, ports: [P('pipe', 0, 0, 'W', 'in'), P('belt', 2, 0, 'E', 'out')], sp: { rate: 100, weight: 100 }, spLimits: { rate: [40, 110], weight: [80, 120] }, wear: 0.05, needsControl: true },
  press: { name: 'Hauptpresse (Dampf)', w: 3, d: 3, cost: 60000000, power: 900, steam: 4.5, staff: 2, cycle: 9, startT: 60, in: 'mat', out: 'raw', cap: 12, ports: [P('belt', 0, 1, 'W', 'in'), P('steam', 0, 0, 'N', 'in'), P('steam', 2, 0, 'N', 'out'), P('plate', 2, 1, 'E', 'out')], sp: { rate: 100, temp: 200, press: 100 }, spLimits: { rate: [40, 110], temp: [160, 240], press: [70, 130] }, wear: 0.10, needsControl: true },
  saw: { name: 'Säge (Länge)', w: 2, d: 2, cost: 8000000, power: 75, steam: 0, staff: 1, cycle: 4, startT: 10, in: 'raw', out: 'cut', cap: 12, ports: [P('plate', 0, 0, 'W', 'in'), P('plate', 1, 0, 'E', 'out')], sp: { rate: 100 }, spLimits: { rate: [40, 110] }, wear: 0.07 },
  profiler: { name: 'Profilierung (Nut & Feder)', w: 2, d: 2, cost: 9000000, power: 110, steam: 0, staff: 1, cycle: 5, startT: 10, in: 'cut', out: 'board', cap: 12, ports: [P('plate', 0, 0, 'W', 'in'), P('plate', 1, 0, 'E', 'out')], sp: { rate: 100 }, spLimits: { rate: [40, 110] }, wear: 0.07 },
  packer: { name: 'Verpackung / Palettierer', w: 2, d: 2, cost: 10000000, power: 40, steam: 0, staff: 1, cycle: 5, startT: 8, in: 'board', out: 'pack', cap: 12, ports: [P('plate', 0, 0, 'W', 'in'), P('plate', 1, 0, 'E', 'out')], sp: { rate: 100 }, spLimits: { rate: [40, 110] }, wear: 0.04, matCost: 150 },
  warehouse: { name: 'Fertigwarenlager', w: 3, d: 3, cost: 14000000, power: 20, steam: 0, staff: 0, cycle: 1, startT: 2, in: 'pack', cap: 200, ports: [P('plate', 0, 1, 'W', 'in'), P('plate', 0, 2, 'W', 'in')], sp: {}, spLimits: {}, wear: 0.01 },
  filter: { name: 'Gewebefilter', w: 2, d: 2, cost: 12000000, power: 55, steam: 0, staff: 0, cycle: 1, startT: 5, cap: 0, ports: [], sp: {}, spLimits: {}, wear: 0.03 },
  lab: { name: 'Labor', w: 2, d: 2, cost: 8000000, power: 15, steam: 0, staff: 1, cycle: 1, startT: 3, cap: 0, ports: [], sp: {}, spLimits: {}, wear: 0.01 },
  control: { name: 'Leitwarte', w: 2, d: 2, cost: 10000000, power: 20, steam: 0, staff: 1, cycle: 1, startT: 3, cap: 0, ports: [], sp: {}, spLimits: {}, wear: 0.0 },
  canteen: { name: 'Sozialgebäude', w: 2, d: 2, cost: 5000000, power: 10, steam: 0, staff: 0, cycle: 1, startT: 1, cap: 0, ports: [], sp: {}, spLimits: {}, wear: 0.0 }
};
/* Footprints und Anschlüsse stammen aus den Blender-Modellen (models/MANIFEST.json) */
const MODEL = {"fuel_in":[3,3,[["belt",1,0,"N","out"]]],"chip_in":[3,3,[["belt",1,0,"N","out"]]],"silo":[2,2,[["belt",1,0,"N","in"],["belt",0,1,"S","out"]]],"boiler":[4,3,[["belt",0,1,"W","in"],["steam",3,1,"E","out"]]],"refiner":[4,3,[["belt",0,1,"W","in"],["steam",2,0,"N","in"],["pipe",3,1,"E","out"]]],"dryer":[3,3,[["pipe",0,1,"W","in"],["steam",1,0,"N","in"],["pipe",2,1,"E","out"]]],"glue":[2,3,[["pipe",0,1,"W","in"],["pipe",1,1,"E","out"]]],"former":[4,3,[["pipe",0,1,"W","in"],["belt",3,1,"E","out"]]],"press":[5,3,[["belt",0,1,"W","in"],["steam",2,0,"N","in"],["plate",4,1,"E","out"]]],"saw":[3,3,[["plate",0,1,"W","in"],["plate",2,1,"E","out"]]],"profiler":[4,3,[["plate",0,1,"W","in"],["plate",3,1,"E","out"]]],"packer":[3,3,[["plate",0,1,"W","in"],["plate",2,1,"E","out"]]],"warehouse":[5,4,[["plate",0,1,"W","in"]]],"filter":[3,3,[["pipe",0,1,"W","in"]]],"lab":[3,2,[]],"control":[4,3,[]],"canteen":[3,2,[]]};
for (const k in MODEL) { const t = TYPES[k]; t.w = MODEL[k][0]; t.d = MODEL[k][1]; t.ports = MODEL[k][2].map(p => P(p[0], p[1], p[2], p[3], p[4])); }
const ALWAYS_ON = { silo: 1, warehouse: 1, filter: 1, lab: 1, control: 1, canteen: 1 };   // laufen ohne Start-Befehl
const ROLES = { operator: { name: 'Bediener', wage: 20000 }, mech: { name: 'Instandhalter', wage: 24000 }, lab: { name: 'Laborant', wage: 26000 }, driver: { name: 'Fahrer', wage: 17000 } };
const PRICE_PACK = 120000, PRICE_CHIP = 1200, PRICE_FUEL = 600, KWH = 18;      // Cent
const NAMES = ['Anna Keller', 'Jonas Roth', 'Selin Graf', 'Paul Weber', 'Hanna Brandt', 'Luca Vogel', 'Mia Schuster', 'Tim Arnold', 'Lea Hoffmann', 'Ben Wagner', 'Nora Fuchs', 'Emil Kraus', 'Zoe Lang', 'Finn Maier', 'Ida Sommer', 'Max Peters'];

/* ---------- Hilfen ---------- */
const isInt = n => Number.isInteger(n);
function rnd(S) { S.rng = (S.rng + 0x6D2B79F5) >>> 0; let t = S.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function earn(S, c, why) { c = Math.max(0, Math.floor(c)); if (!c) return 0; c = Math.min(c, MONEY_CAP - S.money); S.money += c; S.earned += c; S.ev.length < 300 && S.ev.push({ k: 'earn', c, why }); return c; }
function spend(S, c) { c = Math.floor(c); if (c <= 0) return true; if (S.money < c) return false; S.money -= c; S.spent += c; return true; }
function spendUpTo(S, c) { c = Math.min(Math.floor(c), S.money); if (c > 0) { S.money -= c; S.spent += c; } return c; }
const key = (x, z) => z * GW + x;
function dims(type, rot) { const t = TYPES[type]; return rot % 2 ? [t.d, t.w] : [t.w, t.d]; }
function rotCell(dx, dz, w, d, rot) { for (let r = 0; r < rot; r++) { const nx = d - 1 - dz, nz = dx; dx = nx; dz = nz; const t = w; w = d; d = t; } return [dx, dz]; }
function rotSide(s, rot) { return SIDES[(SIDES.indexOf(s) + rot) % 4]; }
function portsOf(m) {                       // Ports in Weltkoordinaten: {k,dir,cell:[x,z],out:[x,z] (Nachbarzelle außerhalb)}
  const t = TYPES[m.type], res = [];
  t.ports.forEach((p, i) => { const [dx, dz] = rotCell(p.dx, p.dz, t.w, t.d, m.rot), side = rotSide(p.side, m.rot), v = SV[side], x = m.gx + dx, z = m.gz + dz; res.push({ i, k: p.k, dir: p.dir, cell: [x, z], out: [x + v[0], z + v[1]], side }); });
  return res;
}
function occupancy(S) {                     // Zelle → {m:id} | {l:id}
  const o = new Map();
  for (const m of S.machines) { const [w, d] = dims(m.type, m.rot); for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) o.set(key(m.gx + x, m.gz + z), { m: m.id }); }
  for (const l of S.links) for (const c of l.path) o.set(key(c[0], c[1]), { l: l.id });
  return o;
}
const byId = (list, id) => list.find(x => x.id === id);

/* ---------- Spielstand ---------- */
function newGame(seed) {
  const S = { v: 1, rng: (seed >>> 0) || 1, t: 0, acc: 0, nextId: 1, money: START_MONEY, m0: START_MONEY, earned: 0, spent: 0,
    machines: [], links: [], staff: [], batches: [], orders: [], alarms: [], ev: [],
    led: {}, stock: { n: 0, lots: [] }, ctl: { autoLab: true, speed: 1 }, eAcc: 0, wAcc: 0, oT: 20, steamNets: 0,
    stats: { bought: 0, sold: 0, packs: 0, scrap: 0, complaints: 0, fines: 0, faults: 0, energy: 0, wages: 0, late: 0 }, goals: {} };
  ST.forEach(s => { S.led[s] = { made: 0, used: 0 }; });
  return S;
}
function led(S, st, made, used) { S.led[st].made += made; S.led[st].used += used; }
function alarm(S, sev, text, id) { const l = S.alarms; if (l.length && l[0].text === text && S.t - l[0].t < 20) return; l.unshift({ t: Math.round(S.t), sev, text, id: id || 0 }); if (l.length > 60) l.pop(); S.ev.length < 300 && S.ev.push({ k: 'alarm', sev, text }); }

function place(S, type, gx, gz, rot) {
  const t = TYPES[type]; rot = ((rot | 0) % 4 + 4) % 4; if (!t) return { ok: false, why: 'Unbekannter Typ' };
  if (!isInt(gx) || !isInt(gz)) return { ok: false, why: 'Ungültige Position' };
  const [w, d] = dims(type, rot); if (gx < 0 || gz < 0 || gx + w > GW || gz + d > GH) return { ok: false, why: 'Außerhalb des Grundstücks' };
  if ((type === 'control' || type === 'lab' || type === 'canteen') && S.machines.some(m => m.type === type)) return { ok: false, why: TYPES[type].name + ' gibt es nur einmal' };
  const occ = occupancy(S); for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (occ.has(key(gx + x, gz + z))) return { ok: false, why: 'Fläche belegt' };
  if (!spend(S, t.cost)) return { ok: false, why: 'Zu wenig Geld' };
  const m = { id: S.nextId++, type, gx, gz, rot, state: ALWAYS_ON[type] ? 'run' : 'off', want: !!ALWAYS_ON[type], startT: 0, prog: 0, buf: {}, out: 0, qa: 100, bq: 100, sp: Object.assign({}, t.sp), wear: 0, faultT: 0, level: 1, staff: 0, steamF: 1, idle: 0, made: 0, svcT: 0 };
  S.machines.push(m); S.ev.push({ k: 'build', id: m.id }); return { ok: true, id: m.id };
}
function remove(S, id) {
  const m = byId(S.machines, id); if (!m) return { ok: false, why: 'Nicht gefunden' };
  for (const l of S.links.slice()) if (l.from === id || l.to === id) disconnect(S, l.id);
  const t = TYPES[m.type]; let lost = 0; if (t.in) lost = m.buf[t.in] || 0; if (t.out) lost += m.out || 0;
  if (t.in && m.buf[t.in]) led(S, t.in, 0, m.buf[t.in]); if (t.out && m.out) led(S, t.out, 0, m.out);
  if (m.type === 'warehouse') { const n = S.stock.n; if (n) { led(S, 'pack', 0, n); S.stock.n = 0; S.stock.lots = []; } }
  S.staff.forEach(s => { if (s.assigned === id) s.assigned = null; });
  S.machines.splice(S.machines.indexOf(m), 1); earn(S, Math.floor(t.cost / 2), 'refund'); return { ok: true };
}
function steamNet(S, id) {            // alle Anlagen, die über Dampfrohre mit id zusammenhängen
  const set = new Set([id]); let ch = true; while (ch) { ch = false; for (const l of S.links) if (l.kind === 'steam' && (set.has(l.from) !== set.has(l.to))) { set.add(l.from); set.add(l.to); ch = true; } } return set;
}
function steamStarts(S, m) {          // freie Zellen, an denen ein Dampfrohr dieser Anlage beginnen/enden darf
  const occ = occupancy(S), net = steamNet(S, m.id), res = new Map(), add = (x, z) => { if (x >= 0 && z >= 0 && x < GW && z < GH && !occ.has(key(x, z))) res.set(key(x, z), [x, z]); };
  portsOf(m).filter(p => p.k === 'steam').forEach(p => add(p.out[0], p.out[1]));
  for (const l of S.links) if (l.kind === 'steam' && (net.has(l.from) || net.has(l.to))) for (const c of l.path) for (const v of Object.values(SV)) add(c[0] + v[0], c[1] + v[1]);
  return Array.from(res.values());
}
function connect(S, kind, path, fromId, toId) {
  const a = byId(S.machines, fromId), b = byId(S.machines, toId); if (!a || !b || a === b) return { ok: false, why: 'Anlagen fehlen' };
  if (!LINKCOST[kind]) return { ok: false, why: 'Unbekannte Verbindung' };
  if (!Array.isArray(path) || !path.length || path.length > 200) return { ok: false, why: 'Kein Weg' };
  const used = new Set(S.links.filter(l => l.from === fromId || l.to === fromId || l.to === toId || l.from === toId).map(l => l.fromPort + '|' + l.from).concat(S.links.filter(l => l.from === fromId || l.to === fromId || l.to === toId || l.from === toId).map(l => l.toPort + '|' + l.to)));
  const portsA = portsOf(a).filter(p => p.k === kind && (kind === 'steam' || p.dir === 'out')), portsB = portsOf(b).filter(p => p.k === kind && (kind === 'steam' || p.dir === 'in'));
  const steam = kind === 'steam';
  const first = path[0], last = path[path.length - 1];
  let pa, pb; if (steam) { if (!steamStarts(S, a).some(c => c[0] === first[0] && c[1] === first[1])) return { ok: false, why: 'Am Start ist kein Dampfanschluss' }; pa = portsA[0] || { i: 0 }; } else { pa = portsA.find(p => p.out[0] === first[0] && p.out[1] === first[1] && !used.has(p.i + '|' + a.id)); if (!pa) return { ok: false, why: 'Am Start passt kein freier Ausgang' }; }
  if (steam) { if (!steamStarts(S, b).some(c => c[0] === last[0] && c[1] === last[1])) return { ok: false, why: 'Am Ziel ist kein Dampfanschluss' }; pb = portsB[0] || { i: 0 }; } else { pb = portsB.find(p => p.out[0] === last[0] && p.out[1] === last[1] && !used.has(p.i + '|' + b.id)); if (!pb) return { ok: false, why: 'Am Ziel passt kein freier Eingang' }; }
  if (kind !== 'steam') { const ta = TYPES[a.type], tb = TYPES[b.type]; if (!ta.out || ta.out !== tb.in) return { ok: false, why: 'Stoff passt nicht (' + (ta.out ? STNAME[ta.out] : '–') + ' → ' + (tb.in ? STNAME[tb.in] : '–') + ')' }; if (KIND_OF[ta.out] !== kind) return { ok: false, why: STNAME[ta.out] + ' braucht ' + ({ belt: 'ein Band', pipe: 'eine Rohrleitung', plate: 'eine Rollenbahn' })[KIND_OF[ta.out]] }; }
  const occ = occupancy(S), seen = new Set();
  for (let i = 0; i < path.length; i++) {
    const c = path[i]; if (!Array.isArray(c) || !isInt(c[0]) || !isInt(c[1]) || c[0] < 0 || c[1] < 0 || c[0] >= GW || c[1] >= GH) return { ok: false, why: 'Weg außerhalb' };
    if (occ.has(key(c[0], c[1])) || seen.has(key(c[0], c[1]))) return { ok: false, why: 'Weg ist belegt' }; seen.add(key(c[0], c[1]));
    if (i && Math.abs(c[0] - path[i - 1][0]) + Math.abs(c[1] - path[i - 1][1]) !== 1) return { ok: false, why: 'Weg ist nicht zusammenhängend' };
  }
  const cost = LINKCOST[kind] * path.length; if (!spend(S, cost)) return { ok: false, why: 'Zu wenig Geld' };
  const l = { id: S.nextId++, kind, path: path.map(c => [c[0], c[1]]), from: a.id, to: b.id, fromPort: pa.i, toPort: pb.i, q: [], st: kind === 'steam' ? null : TYPES[a.type].out };
  S.links.push(l); return { ok: true, id: l.id };
}
function disconnect(S, id) {
  const l = byId(S.links, id); if (!l) return { ok: false }; if (l.st) led(S, l.st, 0, l.q.length);
  S.links.splice(S.links.indexOf(l), 1); earn(S, Math.floor(LINKCOST[l.kind] * l.path.length / 2), 'refund'); return { ok: true };
}

/* ---------- Personal ---------- */
function hire(S, role) {
  if (!ROLES[role]) return { ok: false, why: 'Unbekannte Rolle' }; if (S.staff.length >= 40) return { ok: false, why: 'Maximal 40 Mitarbeiter' };
  const skill = 1 + Math.floor(rnd(S) * 3), nm = NAMES[Math.floor(rnd(S) * NAMES.length)];
  const s = { id: S.nextId++, name: nm, role, skill, wage: Math.round(ROLES[role].wage * (0.9 + skill * 0.1)), mood: 0.8, assigned: null, x: 24 + rnd(S) * 3, z: GH - 1, task: 'idle' };
  S.staff.push(s); return { ok: true, id: s.id };
}
function fire(S, id) { const i = S.staff.findIndex(s => s.id === id); if (i < 0) return { ok: false }; S.staff.splice(i, 1); return { ok: true }; }
function assign(S, staffId, machineId) {
  const s = byId(S.staff, staffId); if (!s) return { ok: false, why: 'Mitarbeiter fehlt' };
  if (machineId === null) { s.assigned = null; return { ok: true }; }
  const m = byId(S.machines, machineId); if (!m) return { ok: false, why: 'Anlage fehlt' };
  if (s.role === 'mech') return { ok: false, why: 'Instandhalter arbeiten ohne feste Zuteilung' };
  if (s.role === 'lab' && m.type !== 'lab') return { ok: false, why: 'Laborant gehört ins Labor' };
  if (s.role === 'driver') return { ok: false, why: 'Fahrer fahren automatisch' };
  if (s.role === 'operator' && m.type === 'lab') return { ok: false, why: 'Im Labor arbeitet ein Laborant' };
  const need = TYPES[m.type].staff; if (S.staff.filter(x => x.assigned === machineId && x.id !== staffId).length >= need) return { ok: false, why: 'Anlage ist voll besetzt' };
  s.assigned = machineId; return { ok: true };
}
function manned(S, m) { return S.staff.filter(s => s.assigned === m.id).length; }

/* ---------- Befehle ---------- */
function controlManned(S) { const c = S.machines.find(m => m.type === 'control'); return !!c && manned(S, c) >= 1; }
function command(S, id, cmd) {
  const m = byId(S.machines, id); if (!m) return { ok: false, why: 'Anlage fehlt' }; const t = TYPES[m.type];
  if (cmd === 'start') {
    if (ALWAYS_ON[m.type]) return { ok: false, why: 'Läuft von selbst' }; if (m.state === 'fault') return { ok: false, why: 'Störung – erst Instandhaltung' };
    if (t.needsControl && !controlManned(S)) return { ok: false, why: 'Leitwarte fehlt oder ist unbesetzt' };
    if (manned(S, m) < t.staff) return { ok: false, why: 'Zu wenig Personal an der Anlage' };
    m.want = true; if (m.state === 'off') { m.state = 'starting'; m.startT = t.startT; } return { ok: true };
  }
  if (cmd === 'stop') { if (ALWAYS_ON[m.type]) return { ok: false }; m.want = false; if (m.state !== 'fault') m.state = 'off'; return { ok: true }; }
  if (cmd === 'reset') { if (m.state !== 'fault') return { ok: false, why: 'Keine Störung' }; if (!spend(S, 150000)) return { ok: false, why: 'Zu wenig Geld (Ersatzteile 1.500 €)' }; m.state = m.want ? 'starting' : 'off'; m.startT = 8; m.faultT = 0; return { ok: true }; }
  if (cmd === 'service') { if (ALWAYS_ON[m.type]) return { ok: false }; if (!spend(S, Math.floor(t.cost / 100))) return { ok: false, why: 'Zu wenig Geld' }; m.svcT = 20; m.wear = 0; if (m.state === 'run' || m.state === 'starved' || m.state === 'blocked') m.state = 'off'; return { ok: true }; }
  if (cmd === 'upgrade') { if (m.level >= 5 || !t.cycle) return { ok: false, why: 'Höchste Stufe' }; if (!spend(S, Math.floor(t.cost * 0.4 * m.level))) return { ok: false, why: 'Zu wenig Geld' }; m.level++; return { ok: true }; }
  return { ok: false, why: 'Unbekannter Befehl' };
}
function setSp(S, id, k, v) {
  const m = byId(S.machines, id); if (!m) return { ok: false }; const t = TYPES[m.type], lim = t.spLimits[k]; if (!lim || typeof v !== 'number' || !isFinite(v)) return { ok: false, why: 'Sollwert ungültig' };
  if (!controlManned(S)) return { ok: false, why: 'Leitwarte unbesetzt' };
  m.sp[k] = Math.round(Math.max(lim[0], Math.min(lim[1], v)) * 10) / 10; return { ok: true };
}

/* ---------- Bestellungen & Labor ---------- */
function acceptOrder(S, id) { const o = byId(S.orders, id); if (!o || o.accepted) return { ok: false }; if (S.orders.filter(x => x.accepted).length >= 3) return { ok: false, why: 'Maximal 3 aktive Aufträge' }; o.accepted = true; o.due = S.t + o.span; return { ok: true }; }
function labTest(S, batchId) { const b = byId(S.batches, batchId); if (!b || b.tested || b.testing) return { ok: false }; const lab = S.machines.find(m => m.type === 'lab'); if (!lab) return { ok: false, why: 'Kein Labor' }; if (!S.staff.some(s => s.role === 'lab' && s.assigned === lab.id)) return { ok: false, why: 'Kein Laborant im Labor' }; if (S.batches.some(x => x.testing)) return { ok: false, why: 'Labor ist beschäftigt' }; b.testing = 30; return { ok: true }; }

/* ---------- Schritt ---------- */
function qPenalty(m) {                       // Qualitätsabzug dieser Anlage aus Sollwerten und Verschleiß
  const sp = m.sp; let p = m.wear * 8;
  if (m.type === 'dryer') p += Math.abs(sp.moist - 8) * 3.2;
  if (m.type === 'glue') p += Math.abs(sp.glue - 10) * 2.6;
  if (m.type === 'press') p += Math.abs(sp.temp - 200) * 0.35 + Math.abs(sp.press - 100) * 0.25;
  if (m.type === 'refiner') p += Math.abs(sp.fine - 50) * 0.15;
  if (m.type === 'former') p += Math.abs(sp.weight - 100) * 0.3;
  return p;
}
function stepMachines(S) {
  // Dampfnetze (Zusammenhang über steam-Links)
  const par = new Map(); const f = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  S.machines.forEach(m => par.set(m.id, m.id)); S.links.forEach(l => { if (l.kind === 'steam') par.set(f(l.from), f(l.to)); });
  const net = new Map();
  for (const m of S.machines) { const t = TYPES[m.type], r = f(m.id); const n = net.get(r) || net.set(r, { sup: 0, dem: 0, ms: [] }).get(r);
    if (t.steamCap && (m.state === 'run' || m.state === 'starved')) n.sup += t.steamCap * m.sp.rate / 100 * (m.fuelOk ? 1 : 0.0) * Math.min(1, m.level * 0.25 + 0.75);
    if (t.steam && (m.state === 'run' || m.state === 'starved' || m.state === 'blocked' || m.state === 'nosteam')) n.dem += t.steam * (m.sp.rate || 100) / 100;
    n.ms.push(m); }
  S.steamNets = net.size;
  for (const n of net.values()) { const fac = n.dem <= 0 ? 1 : Math.min(1, n.sup / n.dem); n.ms.forEach(m => { m.steamF = fac; m.load = n.sup > 0 ? Math.min(1, n.dem / n.sup) : 0; }); }
  const ctlOk = controlManned(S); let kw = 0;
  for (const m of S.machines) {
    const t = TYPES[m.type]; m.staff = manned(S, m); m.level = m.level || 1;
    if (m.svcT > 0) { m.svcT -= DT; if (m.svcT <= 0 && m.want) { m.state = 'starting'; m.startT = 5; } else if (m.svcT <= 0) m.state = ALWAYS_ON[m.type] ? 'run' : 'off'; continue; }
    if (m.state === 'fault') { m.faultT += DT; continue; }
    if (m.state === 'off') continue;
    if (m.state === 'starting') { if (manned(S, m) >= t.staff && (!t.needsControl || ctlOk)) m.startT -= DT * (1 + (m.staff ? 0 : 0)); if (m.startT <= 0) m.state = 'run'; kw += t.power * 0.5; continue; }
    // laufender Betrieb
    m.wear = Math.min(1, m.wear + t.wear * DT / 3600);
    const haz = (0.35 + m.wear * 3) / 3600 * (t.wear > 0 ? 1 : 0); if (!ALWAYS_ON[m.type] && rnd(S) < haz * DT) { m.state = 'fault'; m.faultT = 0; S.stats.faults++; alarm(S, 2, 'Störung: ' + t.name, m.id); continue; }
    if (ALWAYS_ON[m.type]) { kw += t.power; continue; }
    if (t.steamCap) {   // Kessel
      const have = m.buf.fuel || 0; m.fuelOk = have > 0 || m.prog > 0;
      const load = Math.max(0.12, m.load || 0); m.prog += DT * load * (m.sp.rate / 100) / t.cycle;
      if (m.prog >= 1) { if (have > 0) { m.buf.fuel--; led(S, 'fuel', 0, 1); m.prog -= 1; } else { m.prog = 1; m.fuelOk = false; } }
      m.state = m.fuelOk ? 'run' : 'starved'; if (!m.fuelOk) alarm(S, 1, 'Energieanlage ohne Brennstoff', m.id); kw += t.power * (0.4 + 0.6 * load); continue;
    }
    if (!t.in) {        // Annahme (Lieferung)
      const room = (t.cap - m.out) > 0, rate = (m.sp.rate || 0) * (0.8 + 0.2 * m.level) / 60;      // Einheiten/s
      if (rate <= 0) { m.state = 'starved'; continue; }
      if (!room) { m.state = 'blocked'; kw += t.power * 0.3; continue; }
      m.state = 'run'; m.prog += DT * rate; kw += t.power;
      if (m.prog >= 1) { const price = t.out === 'fuel' ? PRICE_FUEL : PRICE_CHIP; if (spend(S, price)) { m.prog -= 1; m.out++; led(S, t.out, 1, 0); S.stats.bought += price; m.qa = 100; S.ev.length < 300 && S.ev.push({ k: 'truck', id: m.id }); } else { m.prog = 1; m.state = 'starved'; alarm(S, 2, 'Kein Geld für Lieferungen', m.id); } }
      continue;
    }
    if (m.type === 'silo') { kw += t.power * 0.5; continue; }
    // Verarbeitung
    const need = t.in, haveIn = m.buf[need] || 0;
    if (manned(S, m) < t.staff) { m.state = 'nostaff'; continue; }
    if (t.steam && m.steamF < 0.05) { m.state = 'nosteam'; kw += t.power * 0.2; alarm(S, 1, 'Kein Dampf: ' + t.name, m.id); continue; }
    if (!t.out) { m.state = 'run'; kw += t.power; continue; }   // Lager
    if (haveIn < 1) { m.state = 'starved'; kw += t.power * 0.25; continue; }
    if (m.out >= t.cap) { m.state = 'blocked'; kw += t.power * 0.25; continue; }
    m.state = 'run'; kw += t.power * (0.5 + 0.5 * (m.sp.rate / 100));
    const crew = S.staff.filter(s => s.assigned === m.id), mood = crew.length ? crew.reduce((a, s) => a + s.mood, 0) / crew.length : 1, skill = Math.min(1.2, 0.85 + 0.1 * (crew.reduce((a, s) => a + s.skill, 0) / Math.max(1, t.staff))) * (0.8 + 0.2 * mood);
    const eff = (m.sp.rate / 100) * (t.steam ? m.steamF : 1) * skill * (1 - m.wear * 0.4) * (0.8 + 0.2 * m.level);
    m.prog += DT * eff / t.cycle;
    if (m.prog >= 1) {
      if (t.matCost && !spend(S, t.matCost)) { m.prog = 1; m.state = 'starved'; alarm(S, 2, 'Kein Geld für Material: ' + t.name, m.id); continue; }
      m.prog -= 1; m.buf[need]--; led(S, need, 0, 1); m.out++; led(S, t.out, 1, 0);
      const qin = m.bq; m.qa = Math.max(0, Math.min(100, qin - qPenalty(m) + (rnd(S) - 0.5) * 2)); m.made++;
      if (m.type === 'press') { S.pressN = (S.pressN || 0) + 1; }
    }
  }
  // Staubgrenzwert: je 5 staubende Anlagen wird ein laufender Gewebefilter benötigt, sonst Bußgeld
  const dusty = S.machines.filter(m => ['refiner', 'dryer', 'press', 'saw', 'profiler'].includes(m.type) && m.state === 'run').length, filters = S.machines.filter(m => m.type === 'filter' && m.state === 'run').length, miss = Math.max(0, Math.ceil(dusty / 5) - filters);
  S.dustMiss = miss; if (miss) { S.fineAcc = (S.fineAcc || 0) + miss * 2500000 / 3600 * DT; if (S.fineAcc >= 1) { const c = Math.floor(S.fineAcc); S.fineAcc -= c; S.stats.fines = (S.stats.fines || 0) + spendUpTo(S, c); } alarm(S, 2, 'Staubgrenzwert überschritten – Gewebefilter fehlt (Bußgeld)'); }
  const price = KWH * (0.8 + 0.4 * (0.5 + 0.5 * Math.sin(S.t / 300)));
  S.eAcc += kw * DT / 3600 * price; if (S.eAcc >= 1) { const c = Math.floor(S.eAcc); S.eAcc -= c; S.stats.energy += spendUpTo(S, c); }
  S.kw = kw;
}
function stepLinks(S) {
  const mach = new Map(S.machines.map(m => [m.id, m]));
  // Ausgang → Link
  for (const l of S.links) {
    if (l.kind === 'steam') continue; const a = mach.get(l.from), b = mach.get(l.to), len = l.path.length, cap = len * 2;
    if (a.out > 0 && l.q.length < cap && (!l.q.length || l.q[l.q.length - 1].s >= 0.5)) { a.out--; l.q.push({ s: 0, q: a.qa }); }
    const v = LINKV[l.kind] * DT;
    for (let i = 0; i < l.q.length; i++) { const it = l.q[i], lim = i ? l.q[i - 1].s - 0.5 : len; it.s = Math.min(it.s + v, lim); }
    const head = l.q[0];
    if (head && head.s >= len - 1e-6) {
      const tb = TYPES[b.type], have = b.buf[tb.in] || 0;
      if (have < tb.cap) { l.q.shift(); b.buf[tb.in] = have + 1; b.bq = (b.bq * have + head.q) / (have + 1); if (b.type === 'warehouse') { b.buf[tb.in]--; stockIn(S, b, head.q); } }
    }
  }
}
function stockIn(S, wh, q) {
  led(S, 'pack', 0, 0);
  S.stats.packs++; S.stock.n++; const lots = S.stock.lots; let lot = lots.length ? lots[lots.length - 1] : null;
  if (!lot || lot.n >= 10) { const b = { id: S.nextId++, t: Math.round(S.t), q: 0, n: 0, tested: false, testing: 0, ok: null }; S.batches.push(b); if (S.batches.length > 60) S.batches.shift(); lot = { bid: b.id, n: 0 }; lots.push(lot); }
  const b = byId(S.batches, lot.bid); if (b) { b.q = (b.q * b.n + q) / (b.n + 1); b.n++; } lot.n++;
}
function stockOut(S, n, minQ, take) {     // entnimmt n Stück FIFO, wenn Durchschnittsqualität ≥ minQ; gibt {ok,q}
  if (S.stock.n < n) return { ok: false };
  let cnt = 0, qs = 0; for (const lot of S.stock.lots) { const b = byId(S.batches, lot.bid), q = b ? b.q : 50, use = Math.min(lot.n, n - cnt); if (b && b.tested && b.ok === false) continue; qs += q * use; cnt += use; if (cnt >= n) break; }
  if (cnt < n) return { ok: false }; const avg = qs / n; if (avg < minQ) return { ok: false, q: avg };
  if (!take) return { ok: true, q: avg };
  let left = n; for (const lot of S.stock.lots.slice()) { if (left <= 0) break; const b = byId(S.batches, lot.bid); if (b && b.tested && b.ok === false) continue; const use = Math.min(lot.n, left); lot.n -= use; left -= use; if (lot.n <= 0) S.stock.lots.splice(S.stock.lots.indexOf(lot), 1); }
  S.stock.n -= n; led(S, 'pack', 0, n); return { ok: true, q: avg };
}
function stepMarket(S) {
  S.oT -= DT; if (S.oT <= 0) { S.oT = 50 + rnd(S) * 40; if (S.orders.filter(o => !o.accepted).length < 4) { const qty = 8 + Math.floor(rnd(S) * 5) * 4, minQ = 55 + Math.floor(rnd(S) * 5) * 7; S.orders.push({ id: S.nextId++, qty, price: Math.round(PRICE_PACK * (0.95 + rnd(S) * 0.5 + (minQ - 55) / 140)), minQ, span: 600 + Math.floor(rnd(S) * 600), due: 0, accepted: false, exp: S.t + 420 }); } }
  for (const o of S.orders.slice()) {
    if (!o.accepted && S.t > o.exp) { S.orders.splice(S.orders.indexOf(o), 1); continue; }
    if (o.accepted) {
      if (S.stock.n >= o.qty) { const r = stockOut(S, o.qty, o.minQ, true); if (r.ok) { earn(S, o.qty * o.price, 'order'); S.stats.sold += o.qty; S.orders.splice(S.orders.indexOf(o), 1); S.ev.push({ k: 'ship', n: o.qty }); continue; } if (r.q !== undefined) o.lowQ = true; }
      if (S.t > o.due) { const pen = Math.floor(o.qty * o.price * 0.2); spendUpTo(S, pen); S.stats.late++; alarm(S, 2, 'Auftrag zu spät – Strafe ' + Math.round(pen / 100) + ' €'); S.orders.splice(S.orders.indexOf(o), 1); }
    }
  }
  // Überschuss im Lager wird zum Spotpreis verkauft (Lager voll → sonst Stau)
  const wh = S.machines.filter(m => m.type === 'warehouse').length * TYPES.warehouse.cap;
  if (wh && S.stock.n > wh * 0.9) { const r = stockOut(S, 10, 0, true); if (r.ok) { let c = Math.round(10 * PRICE_PACK * 0.6); if (r.q < 70) { c = Math.round(c * 0.5); S.stats.complaints++; alarm(S, 1, 'Reklamation: schwache Charge als Überschuss verkauft'); } earn(S, c, 'spot'); S.stats.sold += 10; } }
}
function stepLab(S) {
  const lab = S.machines.find(m => m.type === 'lab'), tech = lab && S.staff.some(s => s.role === 'lab' && s.assigned === lab.id);
  for (const b of S.batches) if (b.testing > 0) { if (!tech) continue; b.testing -= DT; if (b.testing <= 0) { b.testing = 0; b.tested = true; b.ok = b.q >= 65; if (!b.ok) { alarm(S, 2, 'Labor: Charge ' + b.id + ' durchgefallen (Qualität ' + Math.round(b.q) + ') – gesperrt'); } } }
  if (S.ctl.autoLab && tech && !S.batches.some(b => b.testing)) { const nxt = S.batches.find(b => !b.tested && b.n >= 10); if (nxt) nxt.testing = 30; }
  // gesperrte Chargen werden verschrottet
  for (const lot of S.stock.lots.slice()) { const b = byId(S.batches, lot.bid); if (b && b.tested && b.ok === false) { S.stats.scrap += lot.n; S.stock.n -= lot.n; led(S, 'pack', 0, lot.n); S.stock.lots.splice(S.stock.lots.indexOf(lot), 1); } }
}
function stepStaff(S) {
  const day = 1 / DAY * DT; let w = 0; for (const s of S.staff) w += s.wage * day; S.wAcc += w; if (S.wAcc >= 1) { const c = Math.floor(S.wAcc); S.wAcc -= c; S.stats.wages += spendUpTo(S, c); }
  const canteen = S.machines.some(m => m.type === 'canteen');
  const faults = S.machines.filter(m => m.state === 'fault' && !m.fixing);
  for (const s of S.staff) {
    s.mood = Math.max(0, Math.min(1, s.mood + ((canteen ? 0.00012 : -0.00005) + (s.assigned ? 0 : -0.00002)) * DT));
    if (s.role === 'mech') {
      let tgt = s.fixing ? byId(S.machines, s.fixing) : null;
      if (tgt && tgt.state !== 'fault') { s.fixing = null; tgt = null; }
      if (!tgt && faults.length) { tgt = faults.sort((a, b) => Math.hypot(a.gx - s.x, a.gz - s.z) - Math.hypot(b.gx - s.x, b.gz - s.z))[0]; tgt.fixing = s.id; s.fixing = tgt.id; faults.splice(faults.indexOf(tgt), 1); }
      if (tgt) { const dx = tgt.gx + 1 - s.x, dz = tgt.gz + TYPES[tgt.type].d + 0.5 - s.z, d = Math.hypot(dx, dz); s.task = 'walk'; if (d > 0.6) { const v = Math.min(d, 3 * DT); s.x += dx / d * v; s.z += dz / d * v; } else { s.task = 'repair'; tgt.rep = (tgt.rep || 0) + DT * (0.7 + 0.2 * s.skill); if (tgt.rep >= 40) { tgt.rep = 0; tgt.fixing = null; s.fixing = null; tgt.state = tgt.want ? 'starting' : 'off'; tgt.startT = 8; tgt.wear = Math.max(0, tgt.wear - 0.3); S.ev.push({ k: 'fixed', id: tgt.id }); } } }
      else { s.task = 'idle'; }
    } else {
      const m = s.assigned ? byId(S.machines, s.assigned) : null;
      if (m) { const dx = m.gx + 1 - s.x, dz = m.gz + TYPES[m.type].d + 0.4 - s.z, d = Math.hypot(dx, dz); if (d > 0.4) { const v = Math.min(d, 3 * DT); s.x += dx / d * v; s.z += dz / d * v; s.task = 'walk'; } else s.task = m.state === 'run' ? 'work' : 'stand'; } else s.task = 'idle';
    }
  }
}
function stepGoals(S) { /* Ziele später */ }
function step(S) {
  S.t += DT; S.ev.length = Math.min(S.ev.length, 300);
  stepStaff(S); stepMachines(S); stepLinks(S); stepMarket(S); stepLab(S);
  if (S.money < 20000 && Math.floor(S.t * 10) % 600 === 0) alarm(S, 2, 'Fast kein Geld mehr');
}
function advance(S, sec) { S.acc += sec; let n = 0; while (S.acc >= DT - 1e-9 && n < 20000) { S.acc -= DT; step(S); n++; } return n; }

/* ---------- Prüfung & Speichern ---------- */
function countStuff(S) {
  const c = {}; ST.forEach(s => { c[s] = 0; });
  for (const m of S.machines) { const t = TYPES[m.type]; if (t.in && m.type !== 'warehouse') c[t.in] += m.buf[t.in] || 0; if (t.out) c[t.out] += m.out; }
  for (const l of S.links) if (l.st) c[l.st] += l.q.length; c.pack += S.stock.n; return c;
}
function audit(S) {
  const e = [];
  if (!Number.isInteger(S.money) || S.money < 0 || S.money > MONEY_CAP) e.push('Geld ungültig ' + S.money);
  if (S.money !== S.m0 + S.earned - S.spent) e.push('Geldbilanz ' + (S.money - (S.m0 + S.earned - S.spent)));
  const c = countStuff(S); for (const st of ST) { const l = S.led[st]; if (l.made - l.used !== c[st]) e.push('Stoffbilanz ' + st + ': ' + (l.made - l.used) + ' ≠ ' + c[st]); }
  const occ = new Map(); for (const m of S.machines) { const [w, d] = dims(m.type, m.rot); if (m.gx < 0 || m.gz < 0 || m.gx + w > GW || m.gz + d > GH) e.push('Anlage außerhalb ' + m.id); for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const k = key(m.gx + x, m.gz + z); if (occ.has(k)) e.push('Überlappung bei ' + m.id); occ.set(k, 1); } }
  for (const l of S.links) { if (!byId(S.machines, l.from) || !byId(S.machines, l.to)) e.push('Link ohne Anlage ' + l.id); for (const p of l.path) { const k = key(p[0], p[1]); if (occ.has(k)) e.push('Link auf belegter Zelle ' + l.id); occ.set(k, 1); } }
  for (const m of S.machines) { for (const k in m.buf) if (!isInt(m.buf[k]) || m.buf[k] < 0) e.push('Puffer ' + m.id + ' ' + k); if (!isInt(m.out) || m.out < 0) e.push('Ausgang ' + m.id); if (!(m.wear >= 0 && m.wear <= 1)) e.push('Verschleiß ' + m.id); if (!(m.qa >= 0 && m.qa <= 100)) e.push('Qualität ' + m.id); }
  if (S.stock.lots.reduce((a, l) => a + l.n, 0) !== S.stock.n) e.push('Lagerposten ≠ Lagerstand');
  return e;
}
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); }
function serialize(S) { const o = Object.assign({}, S, { ev: [] }); const j = JSON.stringify(o); return fnv(j) + ':' + j; }
function deserialize(txt) {
  try { const i = txt.indexOf(':'); if (i < 1) return null; const j = txt.slice(i + 1); if (fnv(j) !== txt.slice(0, i)) return null; const S = JSON.parse(j); if (S.v !== 1 || !Array.isArray(S.machines) || !Array.isArray(S.links) || !Number.isInteger(S.m0) || S.m0 < 0) return null; S.ev = []; if (audit(S).length) return null; return S; } catch (e) { return null; }
}

root.Sim = { DT, GW, GH, DAY, START_MONEY, TYPES, ROLES, ST, STNAME, KIND_OF, LINKCOST, LINKV, PRICE_PACK, newGame, step, advance, place, remove, connect, disconnect, hire, fire, assign, command, setSp, acceptOrder, labTest, audit, serialize, deserialize, portsOf, dims, occupancy, steamStarts, manned, controlManned, qPenalty, stockOut, countStuff };
if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);
