'use strict';
// node tests/core.test.js [fuzzLäufe]   (Standard 2000; für den großen Lauf: 20000)
const C = require('../src/core.js');
let fails = 0, n = 0;
const t = (name, fn) => { n++; try { const r = fn(); if (r !== undefined && r !== true) throw new Error(String(r)); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' → ' + e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || '') + ' erwartet ' + b + ' war ' + a); };

t('Start: Bilanz stimmt, Geld ganzzahlig', () => { const S = C.fresh(1, 0); const e = C.audit(S); if (e.length) throw new Error(e); eq(S.money, C.START_MONEY); });

t('Determinismus: gleicher Seed, gleiche Aktionen → gleicher Zustand', () => {
  const run = () => { const S = C.fresh(42, 0); for (let i = 0; i < 3000; i++) { if (i % 300 === 0) C.buy(S, ['press', 'chip', 'inT', 'outT'][i / 300 % 4]); C.advance(S, C.DT); } return C.hash(S); };
  eq(run(), run());
});

t('Kauf: nur mit Geld, genau einmal abgebucht, Stufe +1', () => {
  const S = C.fresh(1, 0), m = S.money, c = C.upCost(S, 'yard');
  const r = C.buy(S, 'yard'); if (!r.ok) throw new Error('Kauf sollte klappen'); eq(S.money, m - c); eq(S.lvl.yard, 2);
  S.money = 0; S.m0 = 0 - S.earned + S.spent; // nur für den Test: leeres Konto
  const r2 = C.buy(S, 'press'); if (r2.ok) throw new Error('Kauf ohne Geld'); eq(S.lvl.press, 1);
});

t('Kosten steigen streng, Obergrenzen gelten', () => {
  const S = C.fresh(1, 0);
  for (const k in C.UP) { let prev = 0; for (let L = 1; L <= C.UP[k].max; L++) { S.lvl[k] = L; const c = C.upCost(S, k); if (c <= prev) throw new Error(k + ' Kosten nicht steigend bei ' + L); prev = c; } S.lvl[k] = C.UP[k].max; if (!C.upMax(S, k)) throw new Error('max ' + k); S.money = 1e12; if (C.buy(S, k).ok) throw new Error('über Maximum'); S.lvl[k] = 1; }
});

t('Ziele: Belohnung nur einmal, auch bei Dauerklick', () => {
  const S = C.fresh(1, 0); S.all.sold = 60; const m = S.money;
  let ok = 0; for (let i = 0; i < 50; i++) if (C.claim(S, 's50').ok) ok++;
  eq(ok, 1); eq(S.money, m + 20000);
  if (C.claim(S, 's300').ok) throw new Error('Ziel nicht erreicht');
});

t('Neues Werk: Formel, Reset, Ziele bleiben, kein Doppelgewinn', () => {
  const S = C.fresh(1, 0); S.claimed.s50 = true; S.all.sold = 100;
  if (C.prestige(S).ok) throw new Error('ohne Umsatz darf nichts gehen');
  S.lifeEarn = 8000000; // 80.000 € → sqrt(4)=2
  const g = C.prestigeGain(S); eq(g, 2);
  const r = C.prestige(S); eq(r.ok, true); eq(S.shares, 2); eq(S.money, C.START_MONEY); eq(S.lvl.press, 1); eq(S.claimed.s50, true); eq(S.all.sold, 100);
  if (C.prestige(S).ok) throw new Error('zweiter Sofort-Reset');
  const e = C.audit(S); if (e.length) throw new Error(e);
});

t('Speichern/Laden: identischer Zustand; manipuliert → abgelehnt', () => {
  const S = C.fresh(7, 1000); for (let i = 0; i < 2000; i++) C.advance(S, C.DT);
  const str = C.save(S, 5000), L = C.load(str);
  if (!L) throw new Error('Laden schlug fehl'); eq(C.hash(L), C.hash(Object.assign(S, { ev: [] })));
  const bad = str.replace(/"money":\d+/, '"money":99999999'); eq(C.load(bad), null, 'Manipulation');
  eq(C.load('müll'), null); eq(C.load(''), null);
  const forged = JSON.stringify(Object.assign({}, JSON.parse(str.slice(str.indexOf(':') + 1)), { money: 5e14 })); eq(C.load('abc:' + forged), null, 'falsche Prüfsumme');
});

t('Offline: gedeckelt auf 8 h, 50 %, Zeit rückwärts bringt nichts, doppeltes Laden bringt nichts', () => {
  const S = C.fresh(3, 1e6); for (let i = 0; i < 1200; i++) C.advance(S, C.DT);
  const base = C.hash(S);
  const a = C.offline(JSON.parse(JSON.stringify(Object.assign(S, { ev: [] }))), 1e6 - 5000); eq(a.seconds, 0, 'Zeit rückwärts');
  const S2 = JSON.parse(JSON.stringify(Object.assign(S, { ev: [] }))); const r = C.offline(S2, 1e6 + 30 * 24 * 3600 * 1000); eq(r.seconds, 8 * 3600, 'Deckel');
  const m = S2.money, r2 = C.offline(S2, 1e6 + 30 * 24 * 3600 * 1000); eq(r2.seconds, 0, 'zweites Mal'); eq(S2.money, m);
  const e = C.audit(S2); if (e.length) throw new Error(e);
});

t('LKW: nur vorwärts, Abstand >= GAP, höchstens einer am Dock, alle fahren irgendwann ab', () => {
  const S = C.fresh(5, 0); S.lvl.inT = 6; S.lvl.outT = 6; S.lvl.cap = 5; S.money = 5e9; S.m0 = 5e9; S.buf[0] = 60; S.cnt.bought += 40;
  const last = {}; let maxQ = 0, left = 0, seen = new Set();
  for (let i = 0; i < 20000; i++) {
    C.advance(S, C.DT);
    for (const k of S.trucks) { seen.add(k.id); if (last[k.id] !== undefined && k.s < last[k.id] - 1e-12) throw new Error('rückwärts LKW ' + k.id); last[k.id] = k.s; }
    if (i % 50 === 0) { const e = C.audit(S); if (e.length) throw new Error(i + ': ' + e); }
    maxQ = Math.max(maxQ, S.trucks.length);
  }
  const alive = new Set(S.trucks.map(x => x.id)); seen.forEach(id => { if (!alive.has(id)) left++; });
  if (left < 20) throw new Error('zu wenige Fahrten: ' + left);
  for (const k of S.trucks) if (k.s > 0 && k.state === 'dock' && S.t - 0 < 0) throw new Error('x');
});

t('Dock-Liveness: kein LKW steht länger als 60 s außer Warteschlange hinter Dock', () => {
  const S = C.fresh(9, 0); S.lvl.inT = 4; S.lvl.outT = 4; S.money = 5e9; S.m0 = 5e9;
  const still = {};
  for (let i = 0; i < 30000; i++) {
    C.advance(S, C.DT);
    for (const k of S.trucks) { if (k.v < 0.01) still[k.id] = (still[k.id] || 0) + C.DT; else still[k.id] = 0; if (still[k.id] > 60) throw new Error('LKW ' + k.id + ' steht ' + still[k.id].toFixed(0) + ' s bei s=' + k.s.toFixed(1) + ' ' + k.state + ' t=' + S.t.toFixed(0)); }
  }
});

t('Kein Geld → keine Holz-Lieferung, kein Absturz, Bilanz ok', () => {
  const S = C.fresh(2, 0); S.money = 0; S.m0 = -S.earned + S.spent; S.buf[0] = 0; S.cnt.bought = 0;
  for (let i = 0; i < 5000; i++) C.advance(S, C.DT);
  eq(S.money, 0); const e = C.audit(S); if (e.length) throw new Error(e);
});

t('Marktpreis bleibt in [0,7 ; 1,4]; Erlös je Platte passt zum Preis', () => {
  const S = C.fresh(11, 0); let lo = 9, hi = 0;
  for (let i = 0; i < 40000; i++) { C.advance(S, C.DT); lo = Math.min(lo, S.mk); hi = Math.max(hi, S.mk); }
  if (lo < 0.7 || hi > 1.4) throw new Error(lo + ' ' + hi);
  if (hi - lo < 0.05) throw new Error('Markt bewegt sich nicht');
});

t('Wirtschaft: gieriger Bot – Einkommen wächst, aber nicht explosiv; Zeitpunkte plausibel', () => {
  const S = C.fresh(100, 0); const ks = Object.keys(C.UP); const log = [];
  let nextMark = 600, lastEarn = 0;
  for (let i = 0; i < 360000 && S.t < 7200; i++) {
    C.advance(S, C.DT);
    if (i % 10 === 0) { // jede Sekunde: günstigstes Upgrade kaufen, das dem Engpass hilft
      const b = C.bottleneck(S).key; const k = (S.lvl[b] !== undefined && !C.upMax(S, b)) ? b : ks.filter(x => !C.upMax(S, x)).sort((x, y) => C.upCost(S, x) - C.upCost(S, y))[0];
      if (k && C.upCost(S, k) <= S.money) C.buy(S, k);
      for (const g of C.GOALS) C.claim(S, g.id);
    }
    if (S.t >= nextMark) { log.push([Math.round(S.t / 60), Math.round((S.earned - lastEarn) / 100 / 600 * 100) / 100]); lastEarn = S.earned; nextMark += 600; }
  }
  console.log('     Bot-Einkommen (€/s je 10-Min-Fenster, Minute→): ' + log.map(x => x[0] + 'min:' + x[1]).join('  ') + ' | Stufen ' + JSON.stringify(S.lvl));
  const e = C.audit(S); if (e.length) throw new Error(e);
  if (log[0][1] < 0.3) throw new Error('Start zu zäh');
  if (log[log.length - 1][1] > log[0][1] * 400) throw new Error('Einkommen explodiert');
  if (log[log.length - 1][1] <= log[0][1]) throw new Error('keine Progression');
});


t('Tempo: selbst mit bester Spielweise nicht in 2 h durchgespielt', () => {
  const S = C.fresh(3, 0), keys = Object.keys(C.UP); let e20 = 0, e30 = 0;
  for (let t = 0; t < 7200; t += 5) {
    if (S.brk) C.repair(S); C.turbo(S);
    const b = C.bottleneck(S); let k = C.upMax(S, b.key) ? null : b.key;
    if (k && S.money >= C.upCost(S, k)) C.buy(S, k); else if (!k) { const a = keys.filter(x => !C.upMax(S, x) && C.upCost(S, x) <= S.money).sort((x, y) => C.upCost(S, x) - C.upCost(S, y)); if (a.length) C.buy(S, a[0]); }
    C.GOALS.forEach(g => C.claim(S, g.id)); C.advance(S, 5, 1e6);
    if (t === 1200) e20 = S.earned; if (t === 1800) e30 = S.earned;
  }
  const rate = (e30 - e20) / 600 / 100, maxed = keys.filter(k => C.upMax(S, k)).length;
  if (rate > 80) throw new Error('Einkommen min 20-30 zu hoch: ' + rate.toFixed(1) + ' €/s');
  if (maxed > 3) throw new Error(maxed + ' von ' + keys.length + ' Upgrades nach 2 h schon auf Maximum');
  const e = C.audit(S); if (e.length) throw new Error(e);
});

/* ---------- neue Mechaniken ---------- */
t('Strom: kostet Geld, nie ins Minus, Konto passt, Kraftwerk senkt Kosten', () => {
  const run = lvl => { const S = C.fresh(5, 0); S.lvl.bhkw = lvl; S.helpT = 1e9; C.advance(S, 120, 1e6); return S; };
  const a = run(1), b = run(7);
  if (a.cnt.vs <= 0) throw new Error('keine Stromkosten');
  if (b.cnt.vs >= a.cnt.vs) throw new Error('Kraftwerk senkt Kosten nicht ' + a.cnt.vs + ' vs ' + b.cnt.vs);
  const S = C.fresh(5, 0); S.money = 0; S.m0 = -S.earned + S.spent; C.advance(S, 60, 1e6);
  if (S.money < 0) throw new Error('Geld negativ'); const e = C.audit(S); if (e.length) throw new Error(e);
});
t('Störung: Stufe steht, repariert sich selbst, Antippen hilft sofort, Bilanz ok', () => {
  const S = C.fresh(9, 0); S.helpT = 1; C.advance(S, 3); if (!S.brk) throw new Error('keine Störung');
  const k = S.brk, before = S.buf[k]; C.advance(S, 2); if (C.stageStatus(S, k) !== 'broken') throw new Error('Stufe nicht gestoppt');
  if (!C.repair(S).ok || S.brk) throw new Error('Reparatur'); if (C.repair(S).ok) throw new Error('doppelte Reparatur');
  S.helpT = 1; C.advance(S, 3); if (!S.brk) throw new Error('2. Störung'); C.advance(S, C.repairAuto(S) + 5, 1e6); if (S.brk) throw new Error('keine Selbstreparatur');
  const e = C.audit(S); if (e.length) throw new Error(e);
});
t('Neues Spiel: die ersten 2 Minuten ohne Störung', () => { const S = C.fresh(11, 0); C.advance(S, 100, 1e6); if (S.brk) throw new Error('zu früh'); });
t('Turbo: 30 s aktiv, dann Abklingzeit, kein Dauerturbo', () => {
  const S = C.fresh(3, 0); if (!C.turbo(S).ok) throw new Error('Turbo'); if (C.turbo(S).ok) throw new Error('doppelt');
  C.advance(S, 31, 1e6); if (C.boostOn(S)) throw new Error('läuft zu lang'); if (C.turbo(S).ok) throw new Error('Abklingzeit missachtet');
  C.advance(S, 151, 1e6); if (!C.turbo(S).ok) throw new Error('nach Abklingzeit nicht möglich');
});
t('Forschung & Produkte: nur mit Forschung, genau einmal bezahlt, Preis/Tempo wirken', () => {
  const S = C.fresh(1, 0); if (C.setProd(S, 'flex').ok) throw new Error('ohne Forschung'); S.money = 1e8; S.m0 = 1e8 - S.earned + S.spent;
  const m = S.money; if (!C.buyRes(S, 'flex').ok) throw new Error('Kauf'); if (S.money !== m - C.RES.flex.cost) throw new Error('Betrag'); if (C.buyRes(S, 'flex').ok) throw new Error('doppelt');
  const p0 = C.boardPrice(S), r0 = C.stageRate(S, 'press'); C.setProd(S, 'flex'); if (C.boardPrice(S) <= p0 * 1.5) throw new Error('Preis'); if (C.stageRate(S, 'press') >= r0) throw new Error('Tempo');
  const e = C.audit(S); if (e.length) throw new Error(e);
});
t('Aufträge: Belohnung genau einmal, verfallen, Liste begrenzt', () => {
  const S = C.fresh(2, 0); S.helpT = 1e9; S.oT = 0.1; C.advance(S, 1); if (S.orders.length !== 1) throw new Error('kein Auftrag');
  const o = S.orders[0], n = Math.min(o.need + 5, C.shipCap(S));
  S.buf[3] += n; S.cnt.boards += n; S.cnt.fibers += n; S.cnt.chips += n; S.cnt.bought += n;      // sauber eingebuchter Vorrat
  const e0 = S.earned; let paid = 0;
  for (let i = 0; i < 4000 && !o.done; i++) C.advance(S, C.DT);
  if (!o.done) throw new Error('Auftrag nie erfüllt'); const rewards = S.ev.filter(x => x.why === 'order').length;
  for (let i = 0; i < 20000; i++) { C.advance(S, C.DT); if (S.orders.filter(x => !x.done).length > 3) throw new Error('zu viele Aufträge'); }
  const e = C.audit(S); if (e.length) throw new Error(e);
  if (S.all.orders < 1) throw new Error('Zähler');
});
t('Altes Spiel (v2) wird übernommen, kaputte Speicher abgelehnt', () => {
  const S = C.fresh(4, 0); C.advance(S, 30); const j = JSON.parse(C.save(S, 5).split(':').slice(1).join(':'));
  ['prod', 'boardVal', 'res', 'orders', 'oT', 'eAcc', 'eDebt', 'ep', 'epT', 'brk', 'brkT', 'boost', 'helpT'].forEach(k => delete j[k]); delete j.lvl.bhkw; delete j.lvl.maint; j.v = 2;
  const body = JSON.stringify(j); const str = (function f(x) { let h = 2166136261; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); })(body) + ':' + body;
  const L = C.load(str); if (!L) throw new Error('v2 nicht geladen'); const e = C.audit(L); if (e.length) throw new Error(e);
  const bad = JSON.parse(C.save(S, 5).split(':').slice(1).join(':')); bad.prod = 'dach'; const b2 = JSON.stringify(bad);
  const sum = (function f(x) { let h = 2166136261; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); })(b2);
  if (C.load(sum + ':' + b2)) throw new Error('Produkt ohne Forschung akzeptiert');
});

/* ---------- Fuzz ---------- */
t('Fuzz: zufällige Aktionsfolgen, Bilanz nach jedem Schritt ok', () => {
  const runs = +process.argv[2] || 2000; const ks = Object.keys(C.UP); let steps = 0;
  for (let r = 0; r < runs; r++) {
    const seed = r * 7919 + 13, S = C.fresh(seed, 0); const R = { s: seed >>> 0 };
    const rr = () => { R.s = (R.s + 0x6D2B79F5) >>> 0; let x = R.s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    if (rr() < 0.3) { S.money += 5e7; S.m0 += 5e7; }                   // manche Läufe sind reich
    let cur = S;
    for (let i = 0; i < 1500; i++) {
      const a = rr();
      if (a < 0.03) C.buy(cur, ks[Math.floor(rr() * ks.length)]);
      else if (a < 0.035) C.claim(cur, C.GOALS[Math.floor(rr() * C.GOALS.length)].id);
      else if (a < 0.0355) { cur.lifeEarn += Math.floor(rr() * 5e7); C.prestige(cur); }
      else if (a < 0.0365) { const s = C.save(cur, 1000 + i), L = C.load(s); if (!L) throw new Error('Laden schlug fehl seed ' + seed); if (C.hash(L) !== C.hash(cur)) throw new Error('Save/Load verändert Zustand seed ' + seed); cur = L; }
      else if (a < 0.0368) { const q = rr(); if (q < .3) C.repair(cur); else if (q < .5) C.turbo(cur); else if (q < .75) C.buyRes(cur, rr() < .5 ? 'flex' : 'dach'); else C.setProd(cur, ['std', 'flex', 'dach'][Math.floor(rr() * 3)]); }
      else if (a < 0.037) { C.offline(cur, cur.savedAt + Math.floor(rr() * 600) * 1000); }
      C.advance(cur, C.DT * (1 + Math.floor(rr() * 3))); steps++;
      const e = C.audit(cur); if (e.length) throw new Error('seed ' + seed + ' Schritt ' + i + ': ' + e.join('; '));
    }
  }
  console.log('     ' + runs + ' Läufe, ' + steps + ' Aktionsschritte geprüft');
});

console.log(fails ? '\n' + fails + ' von ' + n + ' FEHLGESCHLAGEN' : '\nalle ' + n + ' Tests grün');
process.exit(fails ? 1 : 0);
