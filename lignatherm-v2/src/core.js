/* Lignatherm Werk 2 – Spielkern. Reine Logik, keine Grafik, kein DOM.
   Regeln, die Fehler von vornherein ausschließen:
   1. Geld ist eine ganze Zahl in Cent. Es ändert sich NUR über earn()/spend().
   2. Jede Ware ist eine ganze Zahl; sie wird nie erzeugt, nur verschoben (Bilanz-Invariante).
   3. Fester Zeitschritt DT, eigener Zufallsgenerator (Seed im Spielstand) → reproduzierbar.
   4. Fahrzeuge fahren nur vorwärts auf einer festen Strecke (Bogenlänge s), Abstand wird hart erzwungen. */
(function (root) {
'use strict';
const DT = 0.1, VMAX = 6, ACC = 6, BRK = 12, GAP = 5, DOCKT = 2.0;
const LVL_MAX = 40, CAP_MAX = 10, TRUCK_MAX = 6, BUF_MID = 30;
const PRICE_WOOD = 300, PRICE_BOARD = 1000, START_MONEY = 15000, MONEY_CAP = 1e15;
const OFFLINE_MAX = 8 * 3600, OFFLINE_EFF = 0.5;

/* ---------- Strecken ---------- */
function buildPath(pts, r) {
  const out = [], dock = [];
  out.push({ x: pts[0].x, z: pts[0].z });
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1];
    if (p.d) { out.push({ x: p.x, z: p.z, dock: true }); continue; }
    const l1 = Math.hypot(p.x - a.x, p.z - a.z), l2 = Math.hypot(b.x - p.x, b.z - p.z);
    const t = Math.min(r, l1 / 2, l2 / 2);
    const s0 = { x: p.x + (a.x - p.x) / l1 * t, z: p.z + (a.z - p.z) / l1 * t };
    const s1 = { x: p.x + (b.x - p.x) / l2 * t, z: p.z + (b.z - p.z) / l2 * t };
    for (let k = 0; k <= 10; k++) {
      const u = k / 10, w = 1 - u;
      out.push({ x: w * w * s0.x + 2 * w * u * p.x + u * u * s1.x, z: w * w * s0.z + 2 * w * u * p.z + u * u * s1.z });
    }
  }
  out.push({ x: pts[pts.length - 1].x, z: pts[pts.length - 1].z });
  const cum = [0], hd = [];
  for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z));
  const seg = i => Math.atan2(out[i + 1].x - out[i].x, out[i + 1].z - out[i].z);
  for (let i = 0; i < out.length; i++) {
    if (i === 0) hd.push(seg(0)); else if (i === out.length - 1) hd.push(seg(i - 1));
    else { const a = seg(i - 1), b = seg(i); let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; hd.push(a + d / 2); }
  }
  let dockS = 0; out.forEach((p, i) => { if (p.dock) dockS = cum[i]; });
  const len = cum[cum.length - 1];
  function at(s) {
    if (s <= 0) s = 0; if (s >= len) s = len;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const f = cum[hi] === cum[lo] ? 0 : (s - cum[lo]) / (cum[hi] - cum[lo]);
    let d = hd[hi] - hd[lo]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return { x: out[lo].x + (out[hi].x - out[lo].x) * f, z: out[lo].z + (out[hi].z - out[lo].z) * f, h: hd[lo] + d * f };
  }
  return { pts: out, cum, len, dockS, at };
}
const PATHS = {
  in: buildPath([{ x: -52, z: 2 }, { x: -26, z: 2, d: 1 }, { x: -21, z: 2 }, { x: -21, z: 9 }, { x: -52, z: 9 }], 3.5),
  out: buildPath([{ x: 56, z: 2 }, { x: 32, z: 2, d: 1 }, { x: 26, z: 2 }, { x: 26, z: 9 }, { x: 56, z: 9 }], 3.5)
};
const BX = [-26, -12, 2, 16, 32];            // x der fünf Gebäude (Reihe bei z = -4)
const STAGES = [
  { id: 'yard', name: 'Hackschnitzel-Annahme', out: 'Hackschnitzel' },
  { id: 'chip', name: 'Siebung & Silos', out: 'Siebgut' },
  { id: 'fiber', name: 'Refiner & Trockner', out: 'Trockenfaser' },
  { id: 'press', name: 'Leim, Form & Presse', out: 'Rohplatten' },
  { id: 'ship', name: 'Säge, Profil & Lager', out: 'Dämmplatten' }
];

/* ---------- Zufall (mulberry32, Zustand serialisierbar) ---------- */
function rnd(S) {
  S.rng = (S.rng + 0x6D2B79F5) >>> 0;
  let t = S.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ---------- Zustand ---------- */
function newGame(seed, now) {
  return {
    v: 3, rng: (seed >>> 0) || 1, t: 0, acc: 0, nextId: 1,
    money: START_MONEY, m0: START_MONEY, earned: 0, spent: 0, lifeEarn: 0,
    shares: 0, lvl: { yard: 1, chip: 1, fiber: 1, press: 1, ship: 1, inT: 1, outT: 1, cap: 1, bhkw: 1, maint: 1 },
    prod: 'std', boardVal: 0, res: { flex: 0, dach: 0 }, orders: [], oT: 20, eAcc: 0, eDebt: 0, ep: 1, epT: 60, brk: null, brkT: 0, boost: { t: 0, cd: 0 }, helpT: 120,
    buf: [20, 0, 0, 0], prog: [0, 0, 0, 0],
    cnt: { bought: 0, chips: 0, fibers: 0, boards: 0, sold: 0, vp: 0, vs: 0 },     // seit letztem Neustart (Bilanz)
    all: { sold: 0, earned: 0, orders: 0, helped: 0 },                                      // über alle Neustarts
    claimed: {}, mk: 1, mkTrend: 0, mkT: 0, trucks: [], spawnIn: 0, spawnOut: 0,
    savedAt: now || 0, ev: []
  };
}
const STARTBUF = 20;   // Startvorrat Hackschnitzel – zählt als „gekauft“, damit die Bilanz aufgeht
function fresh(seed, now) { const S = newGame(seed, now); S.cnt.bought = STARTBUF; return S; }

/* ---------- Geld: der einzige Weg ---------- */
function earn(S, c, why) {
  c = Math.floor(c); if (!(c > 0)) return 0;
  c = Math.min(c, MONEY_CAP - S.money); if (c <= 0) return 0;
  S.money += c; S.earned += c; S.lifeEarn += c; S.all.earned += c;
  S.ev.length < 400 && S.ev.push({ k: 'earn', c, why });
  return c;
}
function spend(S, c) {
  c = Math.floor(c);
  if (!(c >= 0) || c > S.money) return false;
  S.money -= c; S.spent += c; return true;
}

/* ---------- Produkte & Forschung ---------- */
const PROD = {
  std: { name: 'Standard-Dämmplatte', price: 1000, spd: 1, res: null },
  flex: { name: 'Flex-Dämmplatte', price: 1900, spd: 0.75, res: 'flex' },
  dach: { name: 'Aufdach-Dämmplatte', price: 3400, spd: 0.5, res: 'dach' }
};
const RES = {
  flex: { name: 'Flex-Dämmplatte', cost: 200000, desc: 'Verkaufspreis ×1,9, Presse arbeitet mit 75 % Tempo' },
  dach: { name: 'Aufdach-Dämmplatte', cost: 2500000, desc: 'Verkaufspreis ×3,4, Presse arbeitet mit 50 % Tempo' }
};
function buyRes(S, k) { const r = RES[k]; if (!r || S.res[k]) return { ok: false }; if (!spend(S, r.cost)) return { ok: false, msg: 'Zu wenig Geld' }; S.res[k] = 1; return { ok: true }; }
function setProd(S, p) { if (!PROD[p] || (PROD[p].res && !S.res[PROD[p].res])) return { ok: false }; S.prod = p; return { ok: true }; }

/* ---------- Werte ---------- */
const mil = L => Math.pow(1.35, Math.floor(L / 10));
const RATE = {
  chip: L => (0.6 + 0.16 * (L - 1)) * mil(L),
  fiber: L => (0.5 + 0.13 * (L - 1)) * mil(L),
  press: L => (0.4 + 0.10 * (L - 1)) * mil(L)
};
const boostOn = S => S.boost.t > 0;
const stageRate = (S, id) => RATE[id](S.lvl[id]) * (id === 'press' ? PROD[S.prod].spd : 1) * (boostOn(S) ? 1.5 : 1);
const yardCap = S => 40 + 20 * S.lvl.yard;
const shipCap = S => 40 + 20 * S.lvl.ship;
const truckCap = S => 8 + 4 * (S.lvl.cap - 1);
const bufCap = (S, i) => i === 0 ? yardCap(S) : i === 3 ? shipCap(S) : BUF_MID;
const revMult = S => 1 + 0.1 * S.shares;
const boardPrice = S => Math.round(PROD[S.prod].price * S.mk * revMult(S));
const DRAWK = { yard: 3, chip: 8, fiber: 10, press: 14, ship: 3 };
const power = S => { let d = 0; for (const k in DRAWK) d += DRAWK[k] * S.lvl[k]; return d; };            // kW
const energyPerSec = S => power(S) * 2 * S.ep * (1 - 0.1 * (S.lvl.bhkw - 1)) * (boostOn(S) ? 2 : 1);   // Cent/s
const UP = {
  yard: { name: 'Hackschnitzel-Annahme', base: 8000, g: 1.29, max: LVL_MAX, eff: S => `Lager ${yardCap(S)} → ${yardCap(S) + 20}` },
  chip: { name: 'Siebung & Silos', base: 12000, g: 1.31, max: LVL_MAX, eff: S => `${stageRate(S, 'chip').toFixed(2)} → ${RATE.chip(S.lvl.chip + 1).toFixed(2)} /s` },
  fiber: { name: 'Refiner & Trockner', base: 25000, g: 1.31, max: LVL_MAX, eff: S => `${stageRate(S, 'fiber').toFixed(2)} → ${RATE.fiber(S.lvl.fiber + 1).toFixed(2)} /s` },
  press: { name: 'Leim, Form & Presse', base: 40000, g: 1.31, max: LVL_MAX, eff: S => `${stageRate(S, 'press').toFixed(2)} → ${RATE.press(S.lvl.press + 1).toFixed(2)} /s` },
  ship: { name: 'Säge, Profil & Lager', base: 10000, g: 1.29, max: LVL_MAX, eff: S => `Lager ${shipCap(S)} → ${shipCap(S) + 20}` },
  inT: { name: 'Anlieferung: LKW', base: 40000, g: 2, max: TRUCK_MAX, eff: S => `${S.lvl.inT} → ${S.lvl.inT + 1} LKW` },
  outT: { name: 'Abtransport: LKW', base: 40000, g: 2, max: TRUCK_MAX, eff: S => `${S.lvl.outT} → ${S.lvl.outT + 1} LKW` },
  bhkw: { name: 'Biomasse-Kraftwerk', base: 30000, g: 1.7, max: 7, eff: S => `Stromkosten −${10 * (S.lvl.bhkw - 1)} % → −${10 * S.lvl.bhkw} %` },
  maint: { name: 'Instandhaltung', base: 25000, g: 1.6, max: 6, eff: S => `Störungen seltener, Selbstreparatur ${repairAuto(S)} s → ${repairAuto({ lvl: { maint: S.lvl.maint + 1 } })} s` },
  cap: { name: 'Ladekapazität', base: 20000, g: 1.6, max: CAP_MAX, eff: S => `${truckCap(S)} → ${truckCap(S) + 4} je LKW` }
};
const upCost = (S, k) => Math.round(UP[k].base * Math.pow(UP[k].g, S.lvl[k] - 1));
const upMax = (S, k) => S.lvl[k] >= UP[k].max;
function buy(S, k) {
  if (!UP[k]) return { ok: false, msg: 'Unbekannt' };
  if (upMax(S, k)) return { ok: false, msg: 'Maximal' };
  const c = upCost(S, k);
  if (!spend(S, c)) return { ok: false, msg: 'Zu wenig Geld' };
  S.lvl[k]++; S.ev.length < 400 && S.ev.push({ k: 'up', key: k });
  return { ok: true, cost: c };
}

/* ---------- Ziele ---------- */
const GOALS = [
  { id: 's50', text: '50 Platten verkaufen', test: S => S.all.sold >= 50, rw: 20000 },
  { id: 's300', text: '300 Platten verkaufen', test: S => S.all.sold >= 300, rw: 100000 },
  { id: 's2000', text: '2.000 Platten verkaufen', test: S => S.all.sold >= 2000, rw: 600000 },
  { id: 's15000', text: '15.000 Platten verkaufen', test: S => S.all.sold >= 15000, rw: 4000000 },
  { id: 'p5', text: 'Presse auf Stufe 5', test: S => S.lvl.press >= 5, rw: 50000 },
  { id: 'p15', text: 'Presse auf Stufe 15', test: S => S.lvl.press >= 15, rw: 800000 },
  { id: 't3', text: '3 LKW auf beiden Strecken', test: S => S.lvl.inT >= 3 && S.lvl.outT >= 3, rw: 300000 },
  { id: 'e100k', text: '100.000 € verdient', test: S => S.all.earned >= 10000000, rw: 1000000 }
];
function claim(S, id) {
  const g = GOALS.find(x => x.id === id);
  if (!g || S.claimed[id] || !g.test(S)) return { ok: false };
  S.claimed[id] = true; earn(S, g.rw, 'goal'); return { ok: true, rw: g.rw };
}

/* ---------- Neues Werk (Prestige) ---------- */
const prestigeGain = S => Math.floor(Math.sqrt(S.lifeEarn / 2000000));   // je 20.000 € Umsatz²
function prestige(S) {
  const g = prestigeGain(S); if (g < 1) return { ok: false };
  const keep = { res: S.res, shares: S.shares + g, claimed: S.claimed, all: S.all, rng: S.rng, nextId: S.nextId, savedAt: S.savedAt };
  const N = fresh(keep.rng, keep.savedAt);
  Object.keys(N).forEach(k => { S[k] = N[k]; });
  S.res = keep.res; S.shares = keep.shares; S.claimed = keep.claimed; S.all = keep.all; S.nextId = keep.nextId;
  return { ok: true, gain: g };
}

/* ---------- Simulation ---------- */
function stageStatus(S, i) {         // 'run' | 'starved' | 'blocked' | 'idle'
  if (i < 1 || i > 3) return 'idle';
  if (S.brk === i) return 'broken';
  if (S.buf[i - 1] < 1) return 'starved';
  if (S.buf[i] >= bufCap(S, i)) return 'blocked';
  return 'run';
}
function produce(S) {
  for (let k = 1; k <= 3; k++) {
    const id = STAGES[k].id, rate = stageRate(S, id);
    if (S.brk === k) continue;
    if (S.buf[k - 1] >= 1 && S.buf[k] < bufCap(S, k)) S.prog[k] = Math.min(S.prog[k] + rate * DT, 4);
    else S.prog[k] = Math.min(S.prog[k], 1);
    while (S.prog[k] >= 1 && S.buf[k - 1] >= 1 && S.buf[k] < bufCap(S, k)) {
      S.prog[k] -= 1; S.buf[k - 1]--; S.buf[k]++;
      if (k === 1) S.cnt.chips++; else if (k === 2) S.cnt.fibers++; else S.cnt.boards++;
      S.ev.length < 400 && S.ev.push({ k: 'belt', i: k - 1 });
      if (k === 3) S.ev.length < 400 && S.ev.push({ k: 'belt', i: 3 });
    }
  }
}
function trucksStep(S) {
  for (const dir of ['in', 'out']) {
    const P = PATHS[dir], list = S.trucks.filter(t => t.dir === dir).sort((a, b) => b.s - a.s);
    for (let i = 0; i < list.length; i++) {
      const T = list[i], lead = i > 0 ? list[i - 1] : null;
      T.ps = T.s;
      if (T.state === 'dock') {
        T.timer -= DT;
        if (T.timer <= 0) {
          if (dir === 'in') {
            const free = yardCap(S) - S.buf[0];
            const n = Math.max(0, Math.min(T.cap, free, Math.floor(S.money / PRICE_WOOD)));
            if (n > 0 && spend(S, n * PRICE_WOOD)) { S.buf[0] += n; S.cnt.bought += n; }
          } else if (T.cargo > 0) {
            const n = T.cargo; T.cargo = 0;
            S.cnt.sold += n; S.all.sold += n; earn(S, n * boardPrice(S), 'sale'); orderSold(S, n);
          }
          T.state = 'go'; T.v = 0;
        }
        continue;
      }
      let vdes = VMAX;
      if (T.state === 'toDock') vdes = Math.min(vdes, Math.sqrt(2 * ACC * Math.max(0, P.dockS - T.s)));
      if (lead) vdes = Math.min(vdes, Math.sqrt(2 * ACC * Math.max(0, lead.s - GAP - T.s)));
      T.v += vdes > T.v ? Math.min(vdes - T.v, ACC * DT) : -Math.min(T.v - vdes, BRK * DT);
      if (T.v < 0) T.v = 0;
      let ns = T.s + T.v * DT;
      if (lead) ns = Math.min(ns, lead.s - GAP);
      if (ns < T.s) ns = T.s;                                  // nie rückwärts
      if (T.state === 'toDock' && ns >= P.dockS - 0.02) {
        ns = P.dockS; T.s = ns; T.v = 0; T.state = 'dock'; T.timer = DOCKT;
        if (dir === 'out') { const n = Math.min(T.cap, S.buf[3]); S.buf[3] -= n; T.cargo = n; }
      } else T.s = ns;
    }
  }
  S.trucks = S.trucks.filter(t => t.s < PATHS[t.dir].len - 0.01);
}
function spawn(S) {
  const cap = truckCap(S);
  for (const dir of ['in', 'out']) {
    const n = S.trucks.filter(t => t.dir === dir).length, max = dir === 'in' ? S.lvl.inT : S.lvl.outT;
    if (n >= max) continue;
    if (S.trucks.some(t => t.dir === dir && t.s < GAP + 1)) continue;
    // Gebuchte Ware unterwegs (noch nicht entladen) zählt für den Platzbedarf mit
    const want = dir === 'in'
      ? (yardCap(S) - S.buf[0] - S.trucks.filter(t => t.dir === 'in' && t.state !== 'go').length * cap >= Math.ceil(cap / 2) && S.money >= PRICE_WOOD * Math.ceil(cap / 2))
      : (S.buf[3] >= Math.ceil(cap / 2));
    if (!want) continue;
    if (dir === 'out' && S.trucks.filter(t => t.dir === 'out' && t.state === 'toDock').length * cap >= S.buf[3]) continue;
    S.trucks.push({ id: S.nextId++, dir, s: 0, ps: 0, v: VMAX, state: 'toDock', timer: 0, cap, cargo: 0 });
  }
}
function market(S) {
  S.mkT += DT;
  if (S.mkT >= 15) {
    S.mkT -= 15;
    const old = S.mk;
    S.mk += (1 - S.mk) * 0.15 + (rnd(S) - 0.5) * 0.25;
    S.mk = Math.min(1.4, Math.max(0.7, S.mk));
    S.mk = Math.round(S.mk * 1000) / 1000;
    S.mkTrend = Math.sign(S.mk - old);
  }
}
/* ---------- Strom, Aufträge, Störungen, Turbo ---------- */
const repairAuto = S => Math.round(90 * Math.pow(0.8, S.lvl.maint - 1));
const faultEvery = S => 150 * (1 + 0.25 * (S.lvl.maint - 1));
function energyStep(S) {
  let d = DRAWK.yard * S.lvl.yard + DRAWK.ship * S.lvl.ship;
  for (let k = 1; k <= 3; k++) if (stageStatus(S, k) === 'run') d += DRAWK[STAGES[k].id] * S.lvl[STAGES[k].id];
  S.eAcc += d * 2 * S.ep * (1 - 0.1 * (S.lvl.bhkw - 1)) * (boostOn(S) ? 2 : 1) * DT;
  const c = Math.floor(S.eAcc);
  if (c >= 1) { S.eAcc -= c; const pay = Math.min(c, S.money); if (pay > 0) { S.money -= pay; S.spent += pay; S.cnt.vs += pay; } }   // nie ins Minus, nie Sackgasse
  S.epT -= DT;
  if (S.epT <= 0) { S.epT = 60; S.ep = Math.round((0.8 + rnd(S) * 0.8) * 100) / 100; }
}
function orderSold(S, n) {
  for (const o of S.orders) { if (o.got >= o.need) continue; const t = Math.min(n, o.need - o.got); o.got += t; n -= t; if (n <= 0) break; }
  for (const o of S.orders.filter(o => o.got >= o.need && !o.done)) { o.done = true; earn(S, o.rw, 'order'); S.all.orders++; }
}
function ordersStep(S) {
  for (const o of S.orders) o.left -= DT;
  S.orders = S.orders.filter(o => !(o.done && o.left < -3) && !(!o.done && o.left <= 0));
  S.oT -= DT;
  if (S.oT <= 0) {
    S.oT = 45;
    if (S.orders.filter(o => !o.done).length < 3) {
      const base = Math.max(6, Math.round(stageRate(S, 'press') * 25));
      const need = Math.max(4, Math.round(base * (0.8 + rnd(S) * 0.8)));
      S.orders.push({ id: S.nextId++, need, got: 0, left: 150, rw: Math.round(need * boardPrice(S) * (0.5 + rnd(S) * 0.4)), done: false });
    }
  }
}
function faultStep(S) {
  if (S.brk) { S.brkT -= DT; if (S.brkT <= 0) S.brk = null; return; }
  S.helpT -= DT;
  if (S.helpT <= 0) { S.helpT = faultEvery(S) * (0.7 + rnd(S) * 0.6); S.brk = 1 + Math.floor(rnd(S) * 3); S.brkT = repairAuto(S); }
}
function repair(S) { if (!S.brk) return { ok: false }; S.brk = null; S.brkT = 0; S.all.helped++; return { ok: true }; }
function turbo(S) { if (S.boost.t > 0 || S.boost.cd > 0) return { ok: false }; S.boost.t = 30; S.boost.cd = 150; return { ok: true }; }
function timersStep(S) { if (S.boost.t > 0) S.boost.t = Math.max(0, S.boost.t - DT); else if (S.boost.cd > 0) S.boost.cd = Math.max(0, S.boost.cd - DT); }
function step(S) {
  market(S); faultStep(S); energyStep(S); produce(S); trucksStep(S); spawn(S); ordersStep(S); timersStep(S); S.t += DT;
}
function advance(S, sec, maxSteps) {
  S.acc += sec; let n = 0, mx = maxSteps || 600;
  while (S.acc >= DT - 1e-9 && n < mx) { step(S); S.acc -= DT; n++; }
  if (S.acc > DT * 2) S.acc = DT * 2;
}

/* ---------- Auswertung ---------- */
function cycle(dir, S) { const P = PATHS[dir]; return P.len / VMAX + DOCKT + 3; }
function bottleneck(S) {
  const cap = truckCap(S);
  const c = [
    { k: 'inT', n: 'Anlieferung', r: S.lvl.inT * cap / cycle('in') },
    { k: 'chip', n: 'Siebung & Silos', r: stageRate(S, 'chip') },
    { k: 'fiber', n: 'Refiner & Trockner', r: stageRate(S, 'fiber') },
    { k: 'press', n: 'Presse', r: stageRate(S, 'press') },
    { k: 'outT', n: 'Abtransport', r: S.lvl.outT * cap / cycle('out') }
  ];
  c.sort((a, b) => a.r - b.r);
  return { name: c[0].n, key: c[0].k, rate: c[0].r, list: c };
}

/* ---------- Speichern / Laden / Offline ---------- */
function fnv(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
function plain(S) { const o = Object.assign({}, S); delete o.ev; return o; }
function hash(S) { return fnv(JSON.stringify(plain(S))); }
function save(S, now) { S.savedAt = now; const body = JSON.stringify(plain(S)); return fnv(body) + ':' + body; }
const isInt = x => Number.isInteger(x);
function validate(S) {
  if (!S || S.v !== 3) return false;
  if (!S.res || !S.boost || !Array.isArray(S.orders) || !PROD[S.prod] || !Number.isFinite(S.eAcc) || !Number.isFinite(S.ep) || S.ep < 0.5 || S.ep > 2) return false;
  if (PROD[S.prod].res && !S.res[PROD[S.prod].res]) return false;
  if (!(S.boost.t >= 0 && S.boost.cd >= 0 && S.boost.t <= 30 && S.boost.cd <= 150)) return false;
  const nums = [S.money, S.m0, S.earned, S.spent, S.lifeEarn, S.shares, S.t, S.mk, S.rng, S.nextId];
  if (!nums.every(Number.isFinite)) return false;
  if (![S.money, S.m0, S.earned, S.spent, S.lifeEarn, S.shares].every(isInt) || S.money < 0 || S.money > MONEY_CAP) return false;
  if (S.money !== S.m0 + S.earned - S.spent) return false;
  for (const k in UP) if (!isInt(S.lvl[k]) || S.lvl[k] < 1 || S.lvl[k] > UP[k].max) return false;
  if (!Array.isArray(S.buf) || S.buf.length !== 4 || !S.buf.every(x => isInt(x) && x >= 0)) return false;
  if (!Array.isArray(S.prog) || !S.prog.every(Number.isFinite)) return false;
  if (S.buf[0] > yardCap(S) || S.buf[3] > shipCap(S)) return false;
  if (!Array.isArray(S.trucks)) return false;
  for (const t of S.trucks) if (!t || !PATHS[t.dir] || !Number.isFinite(t.s) || t.s < 0 || !isInt(t.cargo) || t.cargo < 0 || t.cargo > 200) return false;
  const c = S.cnt; if (!c || !Object.values(c).every(x => isInt(x) && x >= 0)) return false;
  return true;
}
function migrate(S) {
  const N = newGame(1, 0);
  S.v = 3; S.lvl.bhkw = 1; S.lvl.maint = 1;
  ['prod', 'boardVal', 'res', 'orders', 'oT', 'eAcc', 'eDebt', 'ep', 'epT', 'brk', 'brkT', 'boost', 'helpT'].forEach(k => { S[k] = N[k]; });
  S.cnt.vp = 0; S.cnt.vs = 0; S.all.orders = 0; S.all.helped = 0;
}
function load(str) {
  try {
    const i = str.indexOf(':'); if (i < 0) return null;
    const body = str.slice(i + 1); if (fnv(body) !== str.slice(0, i)) return null;
    const S = JSON.parse(body); if (S && S.v === 2) migrate(S); S.ev = []; if (Array.isArray(S.trucks)) S.trucks.forEach(t => { if (t && !Number.isFinite(t.ps)) t.ps = t.s; });
    return validate(S) ? S : null;
  } catch (e) { return null; }
}
function offline(S, now) {
  let el = (now - S.savedAt) / 1000;
  if (!(el > 0)) el = 0;
  el = Math.min(el, OFFLINE_MAX);
  const m = S.money, sold = S.cnt.sold;
  advance(S, el * OFFLINE_EFF, 1e7);
  S.savedAt = now; S.ev.length = 0;
  return { seconds: el, money: S.money - m, sold: S.cnt.sold - sold };
}

/* ---------- Prüfung der Bilanz (für Tests und Debug) ---------- */
function audit(S) {
  const e = [];
  const outCargo = S.trucks.filter(t => t.dir === 'out').reduce((a, t) => a + t.cargo, 0);
  if (!Number.isInteger(S.money) || S.money < 0) e.push('money ungültig ' + S.money);
  if (S.money !== S.m0 + S.earned - S.spent) e.push('Buchungsbilanz');
  if (S.cnt.bought !== S.buf[0] + S.cnt.chips) e.push('Holz-Bilanz');
  if (S.cnt.chips !== S.buf[1] + S.cnt.fibers) e.push('Hack-Bilanz');
  if (S.cnt.fibers !== S.buf[2] + S.cnt.boards) e.push('Faser-Bilanz');
  if (S.cnt.boards !== S.buf[3] + S.cnt.sold + outCargo) e.push('Platten-Bilanz');
  if (S.buf.some((x, i) => !Number.isInteger(x) || x < 0 || x > bufCap(S, i))) e.push('Puffer ' + S.buf);
  if (S.prog.some(x => !Number.isFinite(x) || x < 0)) e.push('prog');
  for (const dir of ['in', 'out']) {
    const l = S.trucks.filter(t => t.dir === dir).sort((a, b) => b.s - a.s);
    for (let i = 1; i < l.length; i++) if (l[i - 1].s - l[i].s < GAP - 1e-6) e.push('LKW-Abstand ' + dir);
    if (l.length > (dir === 'in' ? S.lvl.inT : S.lvl.outT)) e.push('zu viele LKW');
    if (l.filter(t => t.state === 'dock').length > 1) e.push('zwei LKW am Dock');
  }
  if (S.cnt.vs > S.spent) e.push('Strom-Konto');
  if (S.brk && ![1, 2, 3].includes(S.brk)) e.push('Störung');
  if (S.mk < 0.7 - 1e-9 || S.mk > 1.4 + 1e-9) e.push('Markt');
  return e;
}

root.Core = { DT, VMAX, GAP, DOCKT, PRICE_WOOD, PRICE_BOARD, START_MONEY, STARTBUF, PATHS, BX, STAGES, UP, GOALS, LVL_MAX,
  fresh, rnd, earn, spend, buy, upCost, upMax, claim, prestige, prestigeGain, step, advance, stageStatus, stageRate, bottleneck,
  yardCap, shipCap, truckCap, bufCap, boardPrice, revMult, PROD, RES, buyRes, setProd, repair, turbo, power, repairAuto, boostOn, save, load, offline, hash, audit, validate, MONEY_CAP };
if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof window !== 'undefined' ? window : globalThis);
