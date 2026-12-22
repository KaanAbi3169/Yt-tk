/* Oberfläche + Spielschleife. Alle Aktionen laufen über Core.* – hier wird nie direkt an Geld/Beständen gedreht. */
(function (root) {
'use strict';
const C = root.Core, V = root.View, $ = id => document.getElementById(id);
const KEY = 'lignatherm2.save';
let S, tab = 'werk', speed = 1, paused = false, hist = [], lastSaveT = 0, hl = -1, dirty = true;
const eur = c => { const e = c / 100; if (e >= 1e12) return (e / 1e12).toFixed(2).replace('.', ',') + ' Bio €'; if (e >= 1e9) return (e / 1e9).toFixed(2).replace('.', ',') + ' Mrd €'; if (e >= 1e6) return (e / 1e6).toFixed(2).replace('.', ',') + ' Mio €'; return Math.floor(e).toLocaleString('de-DE') + ' €'; };
const dur = s => { if (!isFinite(s)) return '–'; s = Math.ceil(s); return s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' min' : s + ' s'; };
const num1 = x => x.toFixed(2).replace('.', ',');

function start() {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
  S = raw ? C.load(raw) : null; let note = '';
  if (raw && !S) note = 'Der Spielstand war beschädigt und wurde nicht geladen. Neues Spiel gestartet.';
  if (!S) S = C.fresh((Date.now() ^ 0x5bd1e995) >>> 0, Date.now());
  else { const r = C.offline(S, Date.now()); if (r.seconds > 30) note = 'Willkommen zurück! In ' + dur(r.seconds) + ' Abwesenheit (zu 50 % gewertet) wurden ' + r.sold + ' Platten verkauft. Kontostand: ' + (r.money >= 0 ? '+' : '−') + eur(Math.abs(r.money)) + ' (nach Holzkosten).'; }
  V.init($('gl'), S, $('labels'), $('fx'));
  V.onEv = e => { if (e.k === 'earn' && (e.why === 'sale' || e.why === 'order')) root.Sfx.coin(); };
  V.onPick = i => { hl = i; tab = i >= 5 ? 'lab' : 'werk'; dirty = true; sheet(true); };
  buildChrome(); if (note) modal(note); sheet(false);
  if (!raw) tutorial();
  root.addEventListener('resize', V.resize); document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  root.addEventListener('pagehide', persist);
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (!paused && !document.hidden) C.advance(S, dt * speed, 120);
    adapt(dt); V.frame(dt, now / 1000); hud(); if (dirty || now - lastRender > 500) { renderSheet(); dirty = false; lastRender = now; }
    if (S.t - lastSaveT > 10) persist();
    requestAnimationFrame(loop);
  })(last);
  root.__game = { S, C, V };      // nur für automatische Tests
}
const TIPS = ['Willkommen im Werk! Hackschnitzel kommen per LKW, werden gesiebt, im Refiner zerfasert, getrocknet, beleimt, gepresst und als Dämmplatten verkauft.',
  'Steuerung: ein Finger fährt über die Karte, zwei Finger drehen, kippen und zoomen. Tippe ein Gebäude an, um es auszubauen.',
  'Der rot markierte Engpass bremst alles: Baue zuerst ihn aus. Strom kostet Geld, Störungen tippst du an, ⚡ ist der Turbo.'];
function tutorial() {
  try { if (localStorage.getItem('lignatherm2.tut')) return; } catch (e) {}
  let i = 0; const t = $('tip'), show = () => { t.querySelector('p').textContent = TIPS[i]; t.querySelector('button').textContent = i === TIPS.length - 1 ? 'Los geht’s' : 'Weiter'; t.classList.add('on'); };
  t.querySelector('button').onclick = () => { i++; if (i >= TIPS.length) { t.classList.remove('on'); try { localStorage.setItem('lignatherm2.tut', '1'); } catch (e) {} } else show(); };
  show();
}
let fAcc = 0, fN = 0, fCool = 0;
function adapt(dt) {      // Bildrate zu niedrig (< ~28 fps im Mittel über 3 s) → Grafik eine Stufe runter, nie automatisch hoch
  if (document.hidden || dt > 0.25) return; fAcc += dt; fN++; fCool -= dt;
  if (fAcc >= 3) { const avg = fAcc / fN; fAcc = 0; fN = 0; if (avg > 0.036 && V.quality > 0 && fCool <= 0) { V.setQuality(V.quality - 1); fCool = 6; toast('Grafik automatisch reduziert'); dirty = true; } }
}
let lastRender = 0;
function persist() { try { localStorage.setItem(KEY, C.save(S, Date.now())); lastSaveT = S.t; } catch (e) {} }

function buildChrome() {
  $('spd').onclick = () => { if (paused) { paused = false; speed = 1; } else if (speed === 1) speed = 3; else { speed = 1; paused = true; } $('spd').textContent = paused ? '⏸' : '×' + speed; };
  $('rl').onclick = () => V.rotate(-Math.PI / 4); $('rr').onclick = () => V.rotate(Math.PI / 4); $('rc').onclick = () => V.reset();
  $('tb').onclick = () => { const r = C.turbo(S); toast(r.ok ? 'Turbo: 30 s schneller, doppelter Stromverbrauch' : 'Turbo noch nicht bereit'); if (!r.ok) root.Sfx.no(); };
  $('alert').onclick = () => { if (C.repair(S).ok) { toast('Repariert'); root.Sfx.fix(); } };
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; dirty = true; sheet(true); });
  $('sheetTog').onclick = () => sheet(!$('sheet').classList.contains('open'));
}
function sheet(open) { $('sheet').classList.toggle('open', open); document.body.classList.toggle('so', open); setTimeout(V.resize, 260); renderSheet(); }

function netIncome() {       // gemessen: Erlöse minus Holzeinkauf der letzten 60 Spielsekunden
  const e = S.earned - S.cnt.bought * C.PRICE_WOOD * 0;   // Erlöse
  hist.push([S.t, S.earned, S.cnt.bought * C.PRICE_WOOD]); while (hist.length > 1 && S.t - hist[0][0] > 60) hist.shift();
  const a = hist[0], b = hist[hist.length - 1], dt = b[0] - a[0];
  return dt > 20 ? ((b[1] - a[1]) - (b[2] - a[2])) / dt : null;
}
let net = null, netT = 0;
let pBrk = null, pOrd = 0, pTurbo = false;
function hud() {
  if (S.brk && !pBrk) root.Sfx.alarm(); pBrk = S.brk; if (S.all.orders > pOrd) { if (pOrd >= 0) root.Sfx.win(); } pOrd = S.all.orders; if (C.boostOn(S) && !pTurbo) root.Sfx.turbo(); pTurbo = C.boostOn(S);
  $('money').textContent = eur(S.money);
  if (S.t - netT > 1) { netT = S.t; net = netIncome(); }
  $('inc').textContent = net === null ? 'Einkommen wird gemessen …' : '≈ ' + eur(Math.max(0, net)) + ' / s netto';
  const tr = S.mkTrend > 0 ? '▲' : S.mkTrend < 0 ? '▼' : '■';
  $('mk').textContent = 'Plattenpreis ' + tr + ' ' + eur(C.boardPrice(S)) + ' · Strom ' + (S.ep > 1.2 ? '▲' : S.ep < 1 ? '▼' : '■') + ' ' + num1(S.ep) + '×'; $('mk').className = S.mkTrend > 0 ? 'up' : S.mkTrend < 0 ? 'dn' : '';
  const al = $('alert'); if (S.brk) { al.classList.add('on'); al.textContent = '⚠ Störung: ' + C.STAGES[S.brk].name + ' steht – antippen zum Reparieren (' + Math.ceil(S.brkT) + ' s)'; } else al.classList.remove('on');
  const tb = $('tb'); tb.className = C.boostOn(S) ? 'on' : S.boost.cd > 0 ? 'cd' : ''; tb.innerHTML = '⚡' + (C.boostOn(S) ? '<small>' + Math.ceil(S.boost.t) + '</small>' : S.boost.cd > 0 ? '<small>' + Math.ceil(S.boost.cd) + '</small>' : '');
  $('mk').title = 'Strom ' + S.ep;
  const b = C.bottleneck(S); $('hint').innerHTML = '<span>Engpass</span> ' + b.name + ' · ' + num1(b.rate) + ' Platten/s';
}
function card(k, bn) {
  const u = C.UP[k], max = C.upMax(S, k), c = C.upCost(S, k), can = !max && S.money >= c;
  let when = ''; if (!max && !can) { when = net && net > 0.01 ? 'in ' + dur((c - S.money) / 100 / net) : 'zu teuer'; }
  return '<div class="card' + (bn === k ? ' bn' : '') + (hl >= 0 && ['yard', 'chip', 'fiber', 'press', 'ship', 'bhkw', 'bhkw'][hl] === k ? ' hl' : '') + '"><div class="ct"><b>' + u.name + '</b><span class="lv">Stufe ' + S.lvl[k] + (max ? ' (max)' : '') + '</span>' + (bn === k ? '<em>Engpass</em>' : '') + '</div>' +
    '<div class="ef">' + (max ? 'Höchste Stufe erreicht' : u.eff(S)) + '</div>' +
    (max ? '' : '<button class="buy' + (can ? '' : ' no') + '" data-k="' + k + '"><span>' + eur(c) + '</span><small>' + (can ? 'Kaufen' : when) + '</small></button>') + '</div>';
}
function renderSheet() {
  const el = $('sbody'); if (!$('sheet').classList.contains('open')) return;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  let h = '';
  if (tab === 'werk') {
    const bn = C.bottleneck(S);
    h += '<div class="info">Die Produktion ist nur so schnell wie ihr schwächstes Glied. Aktuell bremst: <b>' + bn.name + '</b>.</div>';
    h += '<h4>Produktion</h4>' + ['yard', 'chip', 'fiber', 'press', 'ship'].map(k => card(k, bn.key)).join('') + '<h4>Logistik</h4>' + ['inT', 'outT', 'cap'].map(k => card(k, bn.key)).join('');
    h += '<div class="info small">Kosten steigen mit jeder Stufe schneller als der Ertrag. Alle 10 Stufen gibt es einen Leistungssprung (×1,35).</div>';
  } else if (tab === 'auftr') {
    h += '<div class="info">Kunden bestellen Platten mit Frist. Alles, was du in dieser Zeit verkaufst, zählt für den Auftrag – dann gibt es einen Bonus obendrauf.</div>';
    h += S.orders.length ? S.orders.map(o => '<div class="card ord' + (o.done ? ' done' : '') + '"><div class="ct"><b>' + o.need + ' Platten liefern</b>' + (o.done ? '<span class="tag">✓ erledigt</span>' : '<span class="tag">' + dur(o.left) + '</span>') + '</div><div class="bar"><i style="width:' + Math.min(100, o.got / o.need * 100) + '%"></i></div><div class="ef">' + Math.min(o.got, o.need) + ' / ' + o.need + ' · Bonus ' + eur(o.rw) + '</div></div>').join('') : '<div class="info">Gerade keine Bestellung. Alle 45 s kommt eine neue (maximal 3 offen).</div>';
    h += '<div class="info small">Erfüllte Aufträge insgesamt: ' + S.all.orders + '</div>';
  } else if (tab === 'lab') {
    h += '<div class="info">Forschung ist dauerhaft (bleibt auch bei einem Neuen Werk). Höherwertige Produkte bringen mehr Geld je Platte, die Presse arbeitet dafür langsamer.</div>';
    h += Object.keys(C.PROD).map(k => { const p = C.PROD[k], has = !p.res || S.res[p.res], on = S.prod === k, r = p.res && C.RES[p.res];
      return '<div class="card' + (on ? ' hl' : '') + '"><div class="ct"><b>' + p.name + '</b>' + (on ? '<em>in Produktion</em>' : '') + '</div><div class="ef">Preis ×' + (p.price / 1000).toFixed(1).replace('.', ',') + ' · Pressen-Tempo ' + Math.round(p.spd * 100) + ' %' + (r && !has ? '<br>' + r.desc : '') + '</div>' +
        (has ? (on ? '' : '<button class="buy" data-p="' + k + '"><span>Produzieren</span></button>') : '<button class="buy' + (S.money >= r.cost ? '' : ' no') + '" data-r="' + p.res + '"><span>' + eur(r.cost) + '</span><small>Erforschen</small></button>') + '</div>'; }).join('');
    h += '<h4>Energie</h4><div class="card"><div class="ct"><b>Stromverbrauch</b><span class="lv">' + C.power(S) + ' kW</span></div><div class="ef">Strompreis aktuell ×' + num1(S.ep) + ' (wechselt jede Minute). Bisherige Stromkosten: ' + eur(S.cnt.vs) + '</div></div>';
    h += ['bhkw', 'maint'].map(k => card(k, '')).join('');
  } else if (tab === 'ziele') {
    h += C.GOALS.map(g => { const ok = g.test(S), cl = S.claimed[g.id]; return '<div class="card goal' + (cl ? ' done' : '') + '"><div class="ct"><b>' + g.text + '</b></div><div class="ef">Belohnung ' + eur(g.rw) + '</div>' + (cl ? '<div class="ok">✓ erledigt</div>' : '<button class="claim' + (ok ? '' : ' no') + '" data-g="' + g.id + '">' + (ok ? 'Abholen' : 'noch nicht') + '</button>') + '</div>'; }).join('');
  } else if (tab === 'neu') {
    const g = C.prestigeGain(S);
    h += '<div class="info">Mit einem <b>Neuen Werk</b> setzt du Geld, Stufen und Lager zurück. Du behältst Ziele und erhältst <b>Gesellschafter-Anteile</b>: jeder Anteil erhöht dauerhaft alle Verkaufserlöse um 10 %.</div>' +
      '<div class="card"><div class="ct"><b>Anteile</b><span class="lv">' + S.shares + ' (+' + (S.shares * 10) + ' % Erlös)</span></div><div class="ef">Umsatz seit Neustart: ' + eur(S.lifeEarn) + '</div><div class="ef">Mögliche neue Anteile jetzt: <b>' + g + '</b> (ab 20.000 € Umsatz; ' + (g < 1 ? 'noch ' + eur(2000000 - S.lifeEarn) : 'bereit') + ')</div>' +
      '<button class="buy' + (g >= 1 ? '' : ' no') + '" id="pre">Neues Werk gründen</button></div>';
  } else {
    h += '<div class="card"><div class="ct"><b>Spielstand</b></div><div class="ef">Wird alle 10 s und beim Schließen automatisch gespeichert und gegen Manipulation geprüft.</div><button class="buy" id="exp">Sicherung kopieren</button><button class="buy" id="imp">Sicherung einspielen</button></div>' +
      '<div class="card"><div class="ct"><b>Ton</b></div><div class="seg"><button data-snd="1" class="' + (root.Sfx.on ? 'on' : '') + '">An</button><button data-snd="0" class="' + (root.Sfx.on ? '' : 'on') + '">Aus</button></div></div>' +
      '<div class="card"><div class="ct"><b>Grafik</b></div><div class="seg">' + ['Niedrig', 'Mittel', 'Hoch'].map((n, i) => '<button data-q="' + i + '" class="' + (V.quality === i ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
      '<div class="card"><div class="ct"><b>Neu beginnen</b></div><div class="ef">Löscht alles, auch Anteile.</div><button class="buy dng" id="wipe">Alles löschen</button></div>';
  }
  el.innerHTML = h;
}
function modal(txt, yes, no) {
  const m = $('modal'); m.innerHTML = '<div class="mb"><p>' + txt + '</p><div>' + (yes ? '<button id="my" class="buy">Ja</button><button id="mn" class="buy no">Abbrechen</button>' : '<button id="my" class="buy">OK</button>') + '</div></div>'; m.classList.add('on');
  $('my').onclick = () => { m.classList.remove('on'); yes && yes(); }; const n = $('mn'); if (n) n.onclick = () => m.classList.remove('on');
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.k) { const r = C.buy(S, t.dataset.k); if (!r.ok) { toast(r.msg); root.Sfx.no(); } else { persist(); root.Sfx.buy(); } dirty = true; renderSheet(); }
  else if (t.dataset.r) { const r = C.buyRes(S, t.dataset.r); toast(r.ok ? 'Erforscht!' : (r.msg || 'Nicht möglich')); r.ok ? root.Sfx.win() : root.Sfx.no(); dirty = true; renderSheet(); if (r.ok) persist(); }
  else if (t.dataset.p) { const r = C.setProd(S, t.dataset.p); if (r.ok) toast('Produktion umgestellt'); dirty = true; renderSheet(); persist(); }
  else if (t.dataset.g) { const r = C.claim(S, t.dataset.g); if (r.ok) { toast('Belohnung erhalten'); persist(); root.Sfx.win(); } dirty = true; renderSheet(); }
  else if (t.dataset.snd) { root.Sfx.set(t.dataset.snd === '1'); dirty = true; renderSheet(); }
  else if (t.dataset.q) { V.setQuality(+t.dataset.q); try { localStorage.setItem('lignatherm2.q', t.dataset.q); } catch (x) {} dirty = true; renderSheet(); }
  else if (t.id === 'pre' && !t.classList.contains('no')) modal('Neues Werk gründen? Geld, Stufen und Lager werden zurückgesetzt, du erhältst ' + C.prestigeGain(S) + ' Anteil(e).', () => { const r = C.prestige(S); if (r.ok) { persist(); toast('Neues Werk! +' + r.gain + ' Anteile'); } dirty = true; renderSheet(); });
  else if (t.id === 'wipe') modal('Wirklich alles löschen?', () => { try { localStorage.removeItem(KEY); } catch (x) {} location.reload(); });
  else if (t.id === 'exp') { const s = C.save(S, Date.now()); (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast('Kopiert'), () => modal('Sicherung (markieren und kopieren):<br><textarea readonly style="width:100%;height:90px">' + s + '</textarea>')); }
  else if (t.id === 'imp') { const s = prompt('Sicherung einfügen:'); if (s) { const L = C.load(s.trim()); if (!L) toast('Ungültige oder veränderte Sicherung'); else { try { localStorage.setItem(KEY, s.trim()); } catch (x) {} location.reload(); } } }
});
let tt; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); }
try { const q = localStorage.getItem('lignatherm2.q'); if (q !== null) V.quality = +q; } catch (e) {}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
