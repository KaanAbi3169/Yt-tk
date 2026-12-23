/* Lignatherm Leitwarte (HMI) – Fließbild, Alarme, Personal, Labor, Aufträge, Finanzen, Anlagen-Detail.
   Reine Darstellung/Bedienung; alle Änderungen laufen über act.* (Rückgabe {ok,why}). Globales Objekt: HMI */
(function (root) {
'use strict';
let Sim = null, getS = null, act = null, closeCb = null, host = null;
const E = {};                                  // DOM-Referenzen
let isOpen = false, tab = 'flow', sheetId = null, fromOutside = false, confirmRm = null;
let seenAlarmT = -1, hist = [], toastT = 0, lastUpd = 0, raf = 0;
const view = { cs: 12, ox: 0, oy: 0, auto: true, n: -1 };
const ptrs = new Map(); let pinch = null, tapInfo = null;

const ALWAYS = { silo: 1, warehouse: 1, filter: 1, lab: 1, control: 1, canteen: 1 };
const SHORT = { fuel_in: 'Brennstoff', chip_in: 'Hackschnitzel', silo: 'Silo', boiler: 'Energieanlage', refiner: 'Refiner', dryer: 'Trockner', glue: 'Beleimung', former: 'Formstation', press: 'Hauptpresse', saw: 'Säge', profiler: 'Profilierung', packer: 'Verpackung', warehouse: 'Lager', filter: 'Filter', lab: 'Labor', control: 'Leitwarte', canteen: 'Sozial' };
const STT = { off: ['Aus', 'off'], starting: ['Anfahrt', 'warn'], run: ['Läuft', 'ok'], starved: ['Wartet auf Material', 'wait'], blocked: ['Stau – Ausgang voll', 'warn'], fault: ['Störung', 'bad'], nosteam: ['Kein Dampf', 'bad'], nostaff: ['Kein Personal', 'warn'] };
const SCOL = { off: '#8a94a3', starting: '#e8b020', run: '#27b24a', starved: '#3fa0d8', blocked: '#f08a24', fault: '#e53935', nosteam: '#b03fd0', nostaff: '#f08a24' };
const LCOL = { belt: '#8b5a2b', pipe: '#e0b400', steam: '#7fd0ff', plate: '#d8c7a0' };
const LNAME = { belt: 'Band', pipe: 'Pfeifenrohr', steam: 'Dampf', plate: 'Rollenbahn' };
const STCOL = { fuel: '#6b4423', chips: '#c9a46a', fiber: '#f1e6cf', dry: '#f7d774', glued: '#f0a04b', mat: '#d9b98a', raw: '#a67c52', cut: '#c59a6b', board: '#e3c08d', pack: '#ffffff' };
const SPN = { rate: ['Leistung', '%'], fine: ['Mahlfeinheit', '%'], moist: ['Restfeuchte', '%'], glue: ['Leimanteil', '%'], weight: ['Flächengewicht', '%'], temp: ['Temperatur', '°C'], press: ['Pressdruck', '%'] };
const SPSTEP = { rate: 5, fine: 2, moist: 0.5, glue: 0.5, weight: 2, temp: 5, press: 5 };
const ROLEN = { operator: 'Bediener', mech: 'Instandhalter', lab: 'Laborant', driver: 'Fahrer' };
const TABS = [['flow', 'Fließbild', '<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 6h9M6.5 8l4 8M17.5 8l-4 8"/>'],
  ['alarms', 'Alarme', '<path d="M6 17v-6a6 6 0 0112 0v6l1.5 2h-15z"/><path d="M10 21.5h4"/>'],
  ['staff', 'Personal', '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>'],
  ['lab', 'Labor', '<path d="M9 3h6M10 3v6L5 19a1.6 1.6 0 001.4 2.2h11.2A1.6 1.6 0 0019 19l-5-10V3"/><path d="M7.5 15h9"/>'],
  ['orders', 'Aufträge', '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 17.5h3"/>'],
  ['fin', 'Finanzen', '<path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/>']];

/* ---------- Hilfen ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function eur(c) { c = Math.round((c || 0) / 100); const neg = c < 0; let s = String(Math.abs(c)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (neg ? '−' : '') + s + ' €'; }
const n1 = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
const n0 = x => String(Math.round(x));
function fmtT(t) { t = Math.max(0, Math.floor(t)); const d = Math.floor(t / Sim.DAY) + 1, r = t % Sim.DAY; return 'T' + d + ' ' + String(Math.floor(r / 60)).padStart(2, '0') + ':' + String(r % 60).padStart(2, '0'); }
function fmtDur(s) { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0') + ' min'; }
const S_ = () => getS();
const byId = (l, id) => l.find(x => x.id === id);
function ctlState(S) { const c = S.machines.find(m => m.type === 'control'); if (!c) return { ok: false, txt: 'Leitwarte bauen und besetzen' }; if (!Sim.controlManned(S)) return { ok: false, txt: 'Leitwarte besetzen (Bediener zuweisen)' }; return { ok: true, txt: 'Leitwarte besetzt' }; }
const bar = (v, max, cls) => { const p = Math.max(0, Math.min(100, max > 0 ? v / max * 100 : 0)); return '<div class="bar ' + (cls || '') + '"><i style="width:' + p.toFixed(1) + '%"></i></div>'; };
const stars = n => '<span class="stars">' + '★'.repeat(n) + '<s>' + '★'.repeat(Math.max(0, 3 - n)) + '</s></span>';
function toast(msg, kind) { if (!E.toast) return; E.toast.textContent = msg; E.toast.className = 'hmi-toast on ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => { E.toast.className = 'hmi-toast ' + (kind || ''); }, 2800); }
function res(r, okMsg) { if (r && r.ok === false) toast(r.why || 'Nicht möglich', 'bad'); else if (okMsg) toast(okMsg, 'ok'); HMI.update(); return r; }
function sev(a) { return a.sev === 2 ? 2 : a.sev === 1 ? 1 : 0; }
function shortVal(S, m) {
  const t = Sim.TYPES[m.type];
  switch (m.type) {
    case 'fuel_in': case 'chip_in': return 'Aus ' + m.out + '/' + t.cap;
    case 'boiler': return 'Holz ' + (m.buf.fuel || 0) + '/' + t.cap;
    case 'warehouse': return 'Lager ' + S.stock.n;
    case 'lab': return S.staff.some(s => s.role === 'lab' && s.assigned === m.id) ? 'besetzt' : 'unbesetzt';
    case 'control': return Sim.manned(S, m) ? 'besetzt' : 'unbesetzt';
    case 'canteen': case 'filter': return 'aktiv';
    case 'silo': return (m.buf.chips || 0) + '/' + t.cap;
    default: return (m.buf[t.in] || 0) + '/' + t.cap + ' → ' + m.out;
  }
}

/* ---------- Morph: DOM an neues HTML angleichen (erhält Fokus, Schieber, Scrollposition) ---------- */
function syncAttrs(f, t) {
  for (const a of Array.from(f.attributes)) if (!t.hasAttribute(a.name)) f.removeAttribute(a.name);
  for (const a of Array.from(t.attributes)) if (f.getAttribute(a.name) !== a.value) f.setAttribute(a.name, a.value);
}
function morph(from, to) {
  const fc = from.childNodes, tc = to.childNodes;
  for (let i = 0; i < tc.length; i++) {
    const t = tc[i], f = fc[i];
    if (!f) { from.appendChild(t.cloneNode(true)); continue; }
    if (f.nodeType !== t.nodeType || f.nodeName !== t.nodeName) { from.replaceChild(t.cloneNode(true), f); continue; }
    if (t.nodeType === 3) { if (f.nodeValue !== t.nodeValue) f.nodeValue = t.nodeValue; continue; }
    if (t.nodeType !== 1) continue;
    syncAttrs(f, t);
    if (f.nodeName === 'INPUT') { if (f !== document.activeElement && !f._drag) f.value = t.getAttribute('data-val'); continue; }
    morph(f, t);
    if (f.nodeName === 'SELECT' && f !== document.activeElement) f.value = t.getAttribute('data-val');
  }
  while (fc.length > tc.length) from.removeChild(from.lastChild);
}
const tpl = document.createElement('template');
function setHtml(el, html) { tpl.innerHTML = html; const d = document.createElement('div'); d.appendChild(tpl.content.cloneNode(true)); if (el._h === html) return; el._h = html; morph(el, d); }

/* ---------- Aufbau ---------- */
function build() {
  host.classList.add('hmi');
  host.innerHTML =
    '<div class="hmi-top"><div class="hdr"><button class="hmi-x" data-a="close" aria-label="Schließen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>' +
    '<div class="hmi-title">LIGNATHERM · PROGUIDE<small data-r="sub"></small></div><span class="hmi-ctl" data-r="ctl"></span><div class="hmi-money"><small>Kasse</small><span data-r="money"></span></div></div>' +
    '<div class="hmi-tabs" data-r="tabs"></div></div>' +
    '<div class="hmi-main"><div class="hmi-flow" data-r="flow"><canvas data-r="cv"></canvas><div class="hmi-empty" data-r="empty">Noch keine Anlagen gebaut.<br>Baue Anlagen und verbinde sie mit Bändern und Rohren.</div>' +
    '<div class="hmi-flowtools"><button data-a="zin" aria-label="Vergrößern">+</button><button data-a="zout" aria-label="Verkleinern">−</button><button data-a="zfit" aria-label="Einpassen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="margin:auto"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>' +
    '<div class="hmi-legend"><span><i style="background:' + LCOL.belt + '"></i>Band</span><span><i style="background:' + LCOL.pipe + '"></i>Pfeifenrohr</span><span><i style="background:' + LCOL.steam + '"></i>Dampf</span><span><i style="background:' + LCOL.plate + '"></i>Rollenbahn</span></div></div>' +
    '<div class="hmi-pane" data-r="pane"></div></div>' +
    '<div class="hmi-bot" data-a="tab" data-t="alarms"><div class="hmi-tick" data-r="tick"></div><div class="hmi-botr"><b>PROGUIDE</b><span data-r="clock"></span></div></div>' +
    '<div class="hmi-sheet" data-r="sheet"><div class="sheet"><div class="sheet-h"><div class="nm" data-r="shn"></div><button class="hmi-x" data-a="sclose" aria-label="Schließen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div class="sheet-b" data-r="shb"></div></div></div>' +
    '<div class="hmi-toast" data-r="toast"></div>';
  host.querySelectorAll('[data-r]').forEach(e => { E[e.getAttribute('data-r')] = e; });
  E.tabs.innerHTML = TABS.map(t => '<button class="hmi-tab" data-a="tab" data-t="' + t[0] + '"><svg viewBox="0 0 24 24">' + t[2] + '</svg><span>' + t[1] + '</span><em class="hmi-badge" style="display:none"></em></button>').join('');
  E.ctx = E.cv.getContext('2d');
  host.addEventListener('click', onClick);
  host.addEventListener('input', onInput);
  host.addEventListener('change', onChange);
  host.addEventListener('pointerdown', e => { if (e.target.type === 'range') e.target._drag = true; });
  document.addEventListener('pointerup', () => host.querySelectorAll('input[type=range]').forEach(i => { i._drag = false; }));
  document.addEventListener('pointercancel', () => host.querySelectorAll('input[type=range]').forEach(i => { i._drag = false; }));
  E.sheet.addEventListener('click', e => { if (e.target === E.sheet) closeSheet(); });
  bindCanvas();
  if (window.ResizeObserver) new ResizeObserver(() => { sizeCanvas(); }).observe(E.flow);
  window.addEventListener('resize', sizeCanvas);
}

/* ---------- Eingaben ---------- */
function onClick(e) {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.getAttribute('disabled') !== null) return;
  const a = b.getAttribute('data-a'), id = +b.getAttribute('data-id'), sid = +b.getAttribute('data-sid'), k = b.getAttribute('data-k'), S = S_();
  switch (a) {
    case 'close': HMI.close(); break;
    case 'tab': HMI.open(b.getAttribute('data-t')); break;
    case 'sclose': closeSheet(); break;
    case 'm': HMI.showMachine(id); break;
    case 'start': res(act.start(id)); break;
    case 'stop': res(act.stop(id)); break;
    case 'reset': res(act.reset(id), 'Störung quittiert'); break;
    case 'service': res(act.service(id), 'Wartung läuft'); break;
    case 'upgrade': res(act.upgrade(id), 'Ausgebaut'); break;
    case 'spd': case 'spi': { const m = byId(S.machines, id), lim = Sim.TYPES[m.type].spLimits[k], st = SPSTEP[k] || (lim[1] - lim[0]) / 20; res(act.setSp(id, k, (m.sp[k] || 0) + (a === 'spi' ? st : -st))); break; }
    case 'rmask': confirmRm = id; HMI.update(); break;
    case 'rmno': confirmRm = null; HMI.update(); break;
    case 'rmyes': { confirmRm = null; const r = act.remove(id); if (r && r.ok === false) toast(r.why || 'Nicht möglich', 'bad'); else { toast('Anlage entfernt', 'ok'); closeSheet(); } HMI.update(); break; }
    case 'asg': res(act.assign(sid, id)); break;
    case 'unasg': res(act.assign(sid, null)); break;
    case 'hire': res(act.hire(b.getAttribute('data-role')), 'Eingestellt'); break;
    case 'fire': res(act.fire(sid), 'Entlassen'); break;
    case 'accept': res(act.acceptOrder(id), 'Auftrag angenommen'); break;
    case 'test': res(act.labTest(id), 'Prüfung gestartet'); break;
    case 'autolab': res(act.setAutoLab(!S.ctl.autoLab)); break;
    case 'zin': zoom(1.3); break;
    case 'zout': zoom(1 / 1.3); break;
    case 'zfit': view.auto = true; fitView(); break;
  }
}
function onInput(e) { const t = e.target; if (t.getAttribute && t.getAttribute('data-a') === 'sprng') { const r = act.setSp(+t.getAttribute('data-id'), t.getAttribute('data-k'), +t.value); if (r && r.ok === false) toast(r.why || 'Gesperrt', 'bad'); else renderSheet(); } }
function onChange(e) { const t = e.target; if (t.getAttribute && t.getAttribute('data-a') === 'asgsel') { res(act.assign(+t.getAttribute('data-sid'), t.value === '' ? null : +t.value)); } }

/* ---------- Tabs ---------- */
function renderChrome(S) {
  const c = ctlState(S);
  E.money.textContent = eur(S.money); E.ctl.textContent = c.ok ? 'Leitwarte ●' : 'Leitwarte aus'; E.ctl.className = 'hmi-ctl' + (c.ok ? '' : ' bad');
  E.sub.textContent = 'Werk Lignatherm · ' + fmtT(S.t);
  const newAl = S.alarms.filter(a => a.t > seenAlarmT && sev(a) > 0).length;
  E.tabs.querySelectorAll('.hmi-tab').forEach((b, i) => { const id = TABS[i][0]; b.classList.toggle('on', id === tab); const bd = b.querySelector('.hmi-badge'); if (id === 'alarms') { const n = tab === 'alarms' ? 0 : newAl; bd.style.display = n ? '' : 'none'; bd.textContent = n > 99 ? '99+' : n; bd.className = 'hmi-badge' + (S.alarms.some(a => a.t > seenAlarmT && a.sev === 2) ? '' : ' w'); } else bd.style.display = 'none'; });
  const al = S.alarms.slice(0, 2);
  E.tick.innerHTML = al.length ? al.map(a => '<div class="s' + sev(a) + '">' + fmtT(a.t) + '  ' + esc(a.text) + '</div>').join('') : '<div class="none">Keine Meldungen</div>';
  E.clock.textContent = fmtT(S.t) + (S.kw != null ? ' · ' + n0(S.kw) + ' kW' : '');
}
function banner(S) { const c = ctlState(S); return c.ok ? '' : '<div class="notice bad"><b>' + esc(c.txt) + '</b><br><span class="sub">Ohne besetzte Leitwarte sind Sollwerte gesperrt und Hauptanlagen lassen sich nicht starten.</span></div>'; }
function paneHtml(S) {
  switch (tab) {
    case 'alarms': return alarmsHtml(S);
    case 'staff': return staffHtml(S);
    case 'lab': return labHtml(S);
    case 'orders': return ordersHtml(S);
    case 'fin': return finHtml(S);
  }
  return '';
}
function alarmsHtml(S) {
  const n2 = S.alarms.filter(a => a.sev === 2).length, n1_ = S.alarms.filter(a => a.sev === 1).length;
  let h = '<div class="kpis"><div class="kpi"><div class="l">Meldungen</div><div class="v">' + S.alarms.length + '</div></div><div class="kpi"><div class="l">Störungen</div><div class="v ' + (n2 ? 'neg' : '') + '">' + n2 + '</div></div><div class="kpi"><div class="l">Warnungen</div><div class="v">' + n1_ + '</div></div><div class="kpi"><div class="l">Gesamtstörungen</div><div class="v">' + S.stats.faults + '</div></div></div>';
  if (!S.alarms.length) return h + '<div class="card sub">Keine Meldungen. Die Anlage läuft ruhig.</div>';
  h += '<div class="alist">' + S.alarms.map(a => '<div class="al s' + sev(a) + (a.t > seenAlarmT ? ' nw' : '') + '"' + (a.id && byId(S.machines, a.id) ? ' data-a="m" data-id="' + a.id + '"' : '') + '><span class="dot"></span><span class="t">' + fmtT(a.t) + '</span><span class="x">' + esc(a.text) + '</span></div>').join('') + '</div>';
  return h;
}
function staffHtml(S) {
  let h = banner(S);
  const wageDay = S.staff.reduce((a, s) => a + s.wage, 0);
  h += '<div class="kpis"><div class="kpi"><div class="l">Mitarbeiter</div><div class="v">' + S.staff.length + ' / 40</div></div><div class="kpi"><div class="l">Lohn je Tag</div><div class="v">' + eur(wageDay) + '</div></div></div>';
  h += '<h3>Einstellen</h3><div class="btns">' + ['operator', 'mech', 'lab'].map(r => '<button class="btn sec" data-a="hire" data-role="' + r + '"><span>' + ROLEN[r] + '<br><span class="sub">ab ' + eur(Math.round(Sim.ROLES[r].wage * 1.0)) + ' / Tag</span></span></button>').join('') + '</div>';
  h += '<div class="sub" style="margin:4px 2px">Je höher das Können (★), desto höher Lohn und Leistung. Lohn wird laufend je Spieltag gezahlt.</div>';
  h += '<h3>Besetzung der Anlagen</h3><div class="card">';
  const need = S.machines.filter(m => Sim.TYPES[m.type].staff > 0).sort((a, b) => a.id - b.id);
  if (!need.length) h += '<div class="sub">Noch keine Anlagen mit Personalbedarf.</div>';
  need.forEach(m => { const t = Sim.TYPES[m.type], n = Sim.manned(S, m), full = n >= t.staff; h += '<div class="need" data-a="m" data-id="' + m.id + '"><span>' + esc(t.name) + ' <span class="sub">#' + m.id + '</span>' + (m.type === 'control' ? ' <span class="sub">(Voraussetzung für Sollwerte)</span>' : '') + '</span><span class="pill ' + (full ? 'ok' : 'bad') + '">' + n + ' / ' + t.staff + '</span></div>'; });
  h += '</div><h3>Belegschaft</h3>';
  if (!S.staff.length) h += '<div class="card sub">Noch niemand angestellt. Stelle zuerst einen Bediener ein und setze ihn in die Leitwarte.</div>';
  S.staff.forEach(s => {
    const m = s.assigned ? byId(S.machines, s.assigned) : null;
    let ctl;
    if (s.role === 'mech') ctl = '<div class="sub">Springt bei Störungen ein (' + (s.task === 'repair' ? 'repariert' : s.task === 'walk' ? 'unterwegs' : 'bereit') + ')</div>';
    else {
      const opts = S.machines.filter(x => Sim.TYPES[x.type].staff > 0 && (s.role === 'lab' ? x.type === 'lab' : x.type !== 'lab' && s.role === 'operator')).sort((a, b) => a.id - b.id);
      ctl = '<select data-a="asgsel" data-sid="' + s.id + '" data-val="' + (s.assigned || '') + '" aria-label="Zuordnung"><option value="">– nicht zugeordnet –</option>' + opts.map(x => '<option value="' + x.id + '"' + (x.id === s.assigned ? ' selected' : '') + '>' + esc(Sim.TYPES[x.type].name) + ' #' + x.id + ' (' + Sim.manned(S, x) + '/' + Sim.TYPES[x.type].staff + ')</option>').join('') + '</select>';
    }
    h += '<div class="card person"><div class="top"><div class="grow"><b>' + esc(s.name) + '</b> <span class="pill blue">' + ROLEN[s.role] + '</span><br><span class="sub">' + stars(s.skill) + ' · ' + eur(s.wage) + ' / Tag' + (m ? ' · an: ' + esc(SHORT[m.type]) + ' #' + m.id : s.role === 'mech' ? '' : ' · <span style="color:var(--warn)">ohne Zuordnung</span>') + '</span></div><button class="btn sm bad" data-a="fire" data-sid="' + s.id + '">Entlassen</button></div>' +
      '<div class="barrow"><span class="sub" style="width:62px">Stimmung</span>' + bar(s.mood, 1, s.mood < .35 ? 'bad' : s.mood < .6 ? 'warn' : 'ok') + '<span class="sub" style="width:34px;text-align:right">' + n0(s.mood * 100) + ' %</span></div>' + ctl + '</div>';
  });
  return h;
}
function labHtml(S) {
  const lab = S.machines.find(m => m.type === 'lab'), tech = lab && S.staff.some(s => s.role === 'lab' && s.assigned === lab.id);
  let h = banner(S);
  h += '<div class="card"><div class="kv"><span>Labor</span><span>' + (lab ? '<span class="pill ok">vorhanden</span>' : '<span class="pill bad">nicht gebaut</span>') + '</span></div><div class="kv"><span>Laborant</span><span>' + (tech ? '<span class="pill ok">im Labor</span>' : '<span class="pill bad">fehlt</span>') + '</span></div>';
  h += '<div class="kv"><span>Auto-Prüfung</span><span><button class="sw ' + (S.ctl.autoLab ? 'on' : '') + '" data-a="autolab" role="switch" aria-checked="' + (S.ctl.autoLab ? 'true' : 'false') + '"><i></i><span>' + (S.ctl.autoLab ? 'an' : 'aus') + '</span></button></span></div></div>';
  if (!lab) h += '<div class="notice">Ohne Labor kann nichts geprüft werden – Labor bauen und einen Laborant einstellen.</div>';
  else if (!tech) h += '<div class="notice">Ein Laborant muss dem Labor zugeordnet sein (Tab Personal).</div>';
  const list = S.batches.slice().reverse(), tested = list.filter(b => b.tested), bad = tested.filter(b => b.ok === false).length;
  h += '<div class="kpis"><div class="kpi"><div class="l">Chargen</div><div class="v">' + list.length + '</div></div><div class="kpi"><div class="l">Geprüft</div><div class="v">' + tested.length + '</div></div><div class="kpi"><div class="l">Gesperrt</div><div class="v ' + (bad ? 'neg' : '') + '">' + bad + '</div></div><div class="kpi"><div class="l">Im Lager</div><div class="v">' + S.stock.n + '</div></div></div>';
  h += '<h3>Chargen (neueste zuerst)</h3>';
  if (!list.length) h += '<div class="card sub">Noch keine Charge. Chargen entstehen im Fertigwarenlager (je 10 Paletten).</div>';
  list.forEach(b => {
    const st = b.tested ? (b.ok ? '<span class="pill ok">OK</span>' : '<span class="pill bad">gesperrt</span>') : b.testing > 0 ? '<span class="pill wait">prüft … ' + n0(b.testing) + ' s</span>' : '<span class="pill off">ungeprüft</span>';
    const can = !b.tested && !(b.testing > 0);
    h += '<div class="card"><div class="batch"><span class="id">Charge ' + b.id + '</span><span class="sub">' + fmtT(b.t) + ' · ' + b.n + ' Pal.</span>' + st +
      '<span class="sub">Qualität</span><div class="barrow">' + bar(b.q, 100, b.q >= 65 ? 'ok' : b.q >= 55 ? 'warn' : 'bad') + '<b style="min-width:34px;text-align:right">' + n0(b.q) + '</b></div>' +
      (can ? '<button class="btn sm" data-a="test" data-id="' + b.id + '">Prüfen</button>' : '<span></span>') + '</div></div>';
  });
  return h;
}
function ordersHtml(S) {
  let h = banner(S);
  const act_ = S.orders.filter(o => o.accepted), open = S.orders.filter(o => !o.accepted);
  const avgQ = (() => { let n = 0, q = 0; for (const l of S.stock.lots) { const b = byId(S.batches, l.bid); if (b) { n += l.n; q += b.q * l.n; } } return n ? q / n : 0; })();
  h += '<div class="kpis"><div class="kpi"><div class="l">Lagerbestand</div><div class="v">' + S.stock.n + ' Pal.</div></div><div class="kpi"><div class="l">Ø Qualität Lager</div><div class="v">' + (S.stock.n ? n0(avgQ) : '–') + '</div></div><div class="kpi"><div class="l">Aktive Aufträge</div><div class="v">' + act_.length + ' / 3</div></div><div class="kpi"><div class="l">Verkauft</div><div class="v">' + S.stats.sold + '</div></div></div>';
  h += '<h3>Aktive Aufträge</h3>';
  if (!act_.length) h += '<div class="card sub">Kein aktiver Auftrag. Nimm unten einen Auftrag an.</div>';
  act_.forEach(o => { const left = o.due - S.t, ok = S.stock.n >= o.qty; h += '<div class="card"><div class="batch"><span class="id">Auftrag ' + o.id + '</span><span class="sub">' + o.qty + ' Pal. · ' + eur(o.price) + '/Stk · min. Qualität ' + o.minQ + '</span><span class="pill ' + (left < 90 ? 'bad' : 'blue') + '">' + fmtDur(left) + '</span>' +
    '<span class="sub">Lager</span><div class="barrow">' + bar(Math.min(S.stock.n, o.qty), o.qty, ok ? 'ok' : '') + '<b style="min-width:52px;text-align:right">' + S.stock.n + '/' + o.qty + '</b></div><b>' + eur(o.qty * o.price) + '</b></div>' + (o.lowQ ? '<div class="notice bad" style="margin:8px 0 0">Lagerqualität zu niedrig für diesen Auftrag!</div>' : '') + '</div>'; });
  h += '<h3>Angebote</h3>';
  if (!open.length) h += '<div class="card sub">Gerade keine Anfragen. Neue Angebote treffen laufend ein.</div>';
  open.forEach(o => { h += '<div class="card"><div class="batch"><span class="id">' + o.qty + ' Paletten</span><span class="sub">' + eur(o.price) + ' / Stk · Mindestqualität ' + o.minQ + '</span><b>' + eur(o.qty * o.price) + '</b><span class="sub">Frist ' + fmtDur(o.span) + ' ab Annahme · Angebot noch ' + fmtDur(o.exp - S.t) + '</span><span></span><button class="btn sm ok" data-a="accept" data-id="' + o.id + '">Annehmen</button></div></div>'; });
  return h;
}
function finHtml(S) {
  const st = S.stats, bal = S.money - S.m0, wh = S.machines.filter(m => m.type === 'warehouse').length * Sim.TYPES.warehouse.cap;
  let h = '<div class="kpis"><div class="kpi"><div class="l">Kasse</div><div class="v">' + eur(S.money) + '</div></div><div class="kpi"><div class="l">Saldo seit Start</div><div class="v ' + (bal < 0 ? 'neg' : 'pos') + '">' + (bal > 0 ? '+' : '') + eur(bal) + '</div></div><div class="kpi"><div class="l">Einnahmen</div><div class="v pos">' + eur(S.earned) + '</div></div><div class="kpi"><div class="l">Ausgaben</div><div class="v neg">' + eur(S.spent) + '</div></div></div>';
  if (hist.length > 1) { const mn = Math.min(...hist.map(p => p.m)), mx = Math.max(...hist.map(p => p.m)), t0 = hist[0].t, t1 = hist[hist.length - 1].t; const pts = hist.map(p => ((p.t - t0) / Math.max(1, t1 - t0) * 300).toFixed(1) + ',' + (56 - (p.m - mn) / Math.max(1, mx - mn) * 52).toFixed(1)).join(' '); h += '<h3>Kassenverlauf</h3><div class="card" style="padding:8px"><svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none"><polyline points="' + pts + '"/></svg></div>'; }
  h += '<h3>Kosten & Erlöse</h3><div class="card">' +
    '<div class="kv"><span>Einkauf Brennstoff/Hackschnitzel</span><span>' + eur(st.bought) + '</span></div><div class="kv"><span>Energie</span><span>' + eur(st.energy) + '</span></div><div class="kv"><span>Löhne</span><span>' + eur(st.wages) + '</span></div>' +
    '<div class="kv"><span>Verkaufte Paletten</span><span>' + st.sold + '</span></div><div class="kv"><span>Produzierte Paletten</span><span>' + st.packs + '</span></div><div class="kv"><span>Ausschuss (gesperrt)</span><span>' + st.scrap + '</span></div><div class="kv"><span>Reklamationen / verspätete Aufträge</span><span>' + st.complaints + ' / ' + st.late + '</span></div><div class="kv"><span>Störungen gesamt</span><span>' + st.faults + '</span></div></div>';
  h += '<h3>Werk</h3><div class="card"><div class="kv"><span>Stromverbrauch</span><span>' + n0(S.kw || 0) + ' kW</span></div><div class="kv"><span>Lagerbestand</span><span>' + S.stock.n + (wh ? ' / ' + wh : ' (kein Lager)') + ' Pal.</span></div><div class="kv"><span>Dampfnetze</span><span>' + (S.steamNets || 0) + '</span></div><div class="kv"><span>Mitarbeiter / Lohn je Tag</span><span>' + S.staff.length + ' / ' + eur(S.staff.reduce((a, s) => a + s.wage, 0)) + '</span></div></div>';
  h += '<h3>Anlagen nach Verschleiß</h3><div class="card">';
  const ms = S.machines.filter(m => !ALWAYS[m.type]).sort((a, b) => b.wear - a.wear);
  if (!ms.length) h += '<div class="sub">Keine verschleißbehafteten Anlagen.</div>';
  ms.forEach(m => { h += '<div class="wl" data-a="m" data-id="' + m.id + '"><span>' + esc(SHORT[m.type]) + ' <span class="sub">#' + m.id + ' · Stufe ' + m.level + '</span></span><span class="pill ' + STT[m.state][1] + '">' + STT[m.state][0] + '</span><div class="barrow">' + bar(m.wear, 1, m.wear > .7 ? 'bad' : m.wear > .4 ? 'warn' : 'ok') + '<b style="min-width:38px;text-align:right">' + n0(m.wear * 100) + ' %</b></div></div>'; });
  return h + '</div>';
}

/* ---------- Anlagen-Detail ---------- */
function stateHint(S, m, t) {
  switch (m.state) {
    case 'off': return 'Anlage ist ausgeschaltet.' + (t.needsControl ? ' Start nur mit besetzter Leitwarte.' : '');
    case 'starting': return 'Anfahrt läuft – noch ' + n0(Math.max(0, m.startT)) + ' s.' + (Sim.manned(S, m) < t.staff ? ' Es fehlt Personal – die Anfahrt wartet.' : '') + (t.needsControl && !Sim.controlManned(S) ? ' Leitwarte ist unbesetzt – die Anfahrt wartet.' : '');
    case 'run': return ALWAYS[m.type] ? 'Betriebsbereit.' : 'Läuft normal.';
    case 'starved': return m.type === 'boiler' ? 'Kein Brennstoff im Puffer.' : 'Wartet auf Eingangsmaterial – Zufuhr und Vorgängeranlage prüfen.';
    case 'blocked': return 'Ausgang voll – Verbindung oder Folgeanlage prüfen.';
    case 'fault': return 'Störung seit ' + n0(m.faultT) + ' s. Ein Instandhalter repariert automatisch, oder sofort quittieren (1.500 € Ersatzteile).';
    case 'nosteam': return 'Dampfmangel – Kessel, Brennstoff und Dampfleitungen prüfen.';
    case 'nostaff': return 'Es fehlt Personal an der Anlage (' + Sim.manned(S, m) + '/' + t.staff + ').';
  }
  return '';
}
function sheetHtml(S, m) {
  const t = Sim.TYPES[m.type], c = ctlState(S), stt = STT[m.state] || ['?', 'off'], always = !!ALWAYS[m.type], prod = !!(t.out || t.steamCap);
  const svcCost = Math.floor(t.cost / 100), upCost = Math.floor(t.cost * 0.4 * m.level);
  let h = '<div class="card"><div class="state-big"><span class="led ' + m.state + '"></span><div class="grow"><b>' + esc(stt[0]) + '</b><div class="sub">' + esc(stateHint(S, m, t)) + '</div></div></div></div>';
  // Aktionen
  h += '<div class="btns">';
  if (!always) h += m.state === 'off' ? '<button class="btn ok" data-a="start" data-id="' + m.id + '">▶ Start</button>' : '<button class="btn bad" data-a="stop" data-id="' + m.id + '">■ Stopp</button>';
  if (m.state === 'fault') h += '<button class="btn warn" data-a="reset" data-id="' + m.id + '">Quittieren · ' + eur(150000) + '</button>';
  if (!always) h += '<button class="btn sec" data-a="service" data-id="' + m.id + '">Wartung · ' + eur(svcCost) + '</button>';
  if (prod) h += m.level < 5 ? '<button class="btn sec" data-a="upgrade" data-id="' + m.id + '">Ausbau Stufe ' + (m.level + 1) + ' · ' + eur(upCost) + '</button>' : '<button class="btn sec" disabled>Höchste Stufe</button>';
  h += '</div>';
  // Sollwerte
  const keys = Object.keys(t.spLimits || {});
  if (keys.length) {
    h += '<h3>Sollwerte</h3>';
    if (!c.ok) h += '<div class="notice bad"><b>Gesperrt: ' + esc(c.txt) + '</b></div>';
    h += '<div class="card">';
    keys.forEach(k => {
      const lim = t.spLimits[k], v = m.sp[k], nm = (m.type === 'fuel_in' || m.type === 'chip_in') && k === 'rate' ? ['Lieferrate', '/min'] : m.type === 'boiler' && k === 'rate' ? ['Feuerungsleistung', '%'] : (SPN[k] || [k, '']), st = SPSTEP[k] || (lim[1] - lim[0]) / 20, dis = c.ok ? '' : ' disabled';
      h += '<div class="sp"><div class="lab"><span>' + nm[0] + '</span><span class="val">' + n1(v) + ' ' + nm[1] + '</span></div><div class="ctl"><button class="btn sec step" data-a="spd" data-id="' + m.id + '" data-k="' + k + '"' + dis + ' aria-label="weniger">−</button><div class="rng"><input type="range" data-a="sprng" data-id="' + m.id + '" data-k="' + k + '" min="' + lim[0] + '" max="' + lim[1] + '" step="' + st + '" value="' + v + '" data-val="' + v + '"' + dis + '><div class="lim"><span>' + lim[0] + '</span><span>' + lim[1] + '</span></div></div><button class="btn sec step" data-a="spi" data-id="' + m.id + '" data-k="' + k + '"' + dis + ' aria-label="mehr">+</button></div></div>';
    });
    h += '</div>';
  }
  // Istwerte
  h += '<h3>Istwerte</h3><div class="card">';
  if (t.in && m.type !== 'warehouse') h += '<div class="kv"><span>Puffer ' + esc(Sim.STNAME[t.in]) + '</span><span>' + (m.buf[t.in] || 0) + ' / ' + t.cap + '</span></div>';
  if (m.type === 'warehouse') h += '<div class="kv"><span>Lagerbestand</span><span>' + S.stock.n + ' / ' + t.cap + ' Pal.</span></div>';
  if (t.out && !t.steamCap) h += '<div class="kv"><span>Ausgang ' + esc(Sim.STNAME[t.out]) + '</span><span>' + m.out + ' / ' + t.cap + '</span></div>';
  if (t.steamCap) { const run = m.state === 'run'; h += '<div class="kv"><span>Dampfleistung</span><span>' + n1(run ? t.steamCap * m.sp.rate / 100 * Math.min(1, m.level * .25 + .75) : 0) + ' t/h</span></div><div class="kv"><span>Netzlast</span><span>' + n0((m.load || 0) * 100) + ' %</span></div>'; }
  if (t.steam) h += '<div class="kv"><span>Dampffaktor</span><span>' + n0((m.steamF == null ? 1 : m.steamF) * 100) + ' % <span class="sub">(Bedarf ' + n1(t.steam * (m.sp.rate || 100) / 100) + ' t/h)</span></span></div>';
  if (t.cycle && t.out && !t.steamCap) h += '<div class="kv"><span>Zyklusfortschritt</span><span>' + n0(Math.min(1, m.prog) * 100) + ' %</span></div>';
  if (!always) h += '<div class="kv"><span>Qualität (letzte Einheit)</span><span>' + n0(m.qa) + ' / 100</span></div>';
  h += '<div class="kv"><span>Personal</span><span><span class="pill ' + (Sim.manned(S, m) >= t.staff ? 'ok' : 'bad') + '">' + Sim.manned(S, m) + ' / ' + t.staff + '</span></span></div>';
  h += '<div class="kv"><span>Leistungsaufnahme</span><span>' + t.power + ' kW <span class="sub">(max.)</span></span></div>';
  if (!always) h += '<div class="kv"><span>Gefertigt</span><span>' + m.made + '</span></div><div class="kv"><span>Stufe</span><span>' + m.level + ' / 5</span></div>';
  if (!(always && m.type !== 'warehouse' && m.type !== 'silo')) h += '<div class="kv"><span>Verschleiß</span><span style="flex:1;max-width:180px"><div class="barrow">' + bar(m.wear, 1, m.wear > .7 ? 'bad' : m.wear > .4 ? 'warn' : 'ok') + '<span style="min-width:36px">' + n0(m.wear * 100) + ' %</span></div></span></div>';
  h += '</div>';
  // Personal zuweisen
  if (t.staff > 0) {
    const role = m.type === 'lab' ? 'lab' : 'operator', here = S.staff.filter(s => s.assigned === m.id), cand = S.staff.filter(s => s.role === role && s.assigned !== m.id);
    h += '<h3>Personal (' + here.length + ' / ' + t.staff + ')</h3><div class="card">';
    if (!here.length && !cand.length) h += '<div class="sub">Kein passender Mitarbeiter vorhanden – im Tab Personal einen ' + ROLEN[role] + ' einstellen.</div>';
    here.forEach(s => { h += '<div class="kv" style="align-items:center"><span><b>' + esc(s.name) + '</b> ' + stars(s.skill) + '</span><span><button class="btn sm sec" data-a="unasg" data-sid="' + s.id + '">Abziehen</button></span></div>'; });
    cand.forEach(s => { const o = s.assigned ? byId(S.machines, s.assigned) : null; h += '<div class="kv" style="align-items:center"><span>' + esc(s.name) + ' ' + stars(s.skill) + '<br><span class="sub">' + (o ? 'derzeit an: ' + esc(SHORT[o.type]) + ' #' + o.id : 'frei') + '</span></span><span><button class="btn sm" data-a="asg" data-id="' + m.id + '" data-sid="' + s.id + '">Zuweisen</button></span></div>'; });
    h += '</div>';
  }
  // Entfernen
  h += '<h3>Anlage</h3>';
  if (confirmRm === m.id) h += '<div class="confirm"><b>' + esc(t.name) + ' wirklich entfernen?</b><div class="sub">Erstattung 50 %: ' + eur(Math.floor(t.cost / 2)) + '. Angeschlossene Verbindungen werden mit entfernt.</div><div class="btns" style="margin-top:8px"><button class="btn bad" data-a="rmyes" data-id="' + m.id + '">Ja, entfernen</button><button class="btn sec" data-a="rmno" data-id="' + m.id + '">Abbrechen</button></div></div>';
  else h += '<button class="btn sec" style="width:100%;color:var(--bad)" data-a="rmask" data-id="' + m.id + '">Entfernen · Erstattung ' + eur(Math.floor(t.cost / 2)) + '</button>';
  return h;
}
function renderSheet() {
  if (sheetId == null) { E.sheet.classList.remove('on'); return; }
  const S = S_(), m = byId(S.machines, sheetId);
  if (!m) { closeSheet(); return; }
  E.sheet.classList.add('on'); const t = Sim.TYPES[m.type];
  E.shn.innerHTML = esc(t.name) + '<small>#' + m.id + ' · Position ' + m.gx + '/' + m.gz + ' · Stufe ' + m.level + '</small>';
  setHtml(E.shb, sheetHtml(S, m));
}
function closeSheet() { sheetId = null; confirmRm = null; E.sheet.classList.remove('on'); if (fromOutside) { fromOutside = false; HMI.close(); } }

/* ---------- Fließbild (Canvas) ---------- */
function bbox(S) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  S.machines.forEach(m => { const [w, d] = Sim.dims(m.type, m.rot); x0 = Math.min(x0, m.gx); z0 = Math.min(z0, m.gz); x1 = Math.max(x1, m.gx + w); z1 = Math.max(z1, m.gz + d); });
  S.links.forEach(l => l.path.forEach(c => { x0 = Math.min(x0, c[0]); z0 = Math.min(z0, c[1]); x1 = Math.max(x1, c[0] + 1); z1 = Math.max(z1, c[1] + 1); }));
  return S.machines.length ? { x0, z0, x1, z1 } : null;
}
function sizeCanvas() {
  const r = E.flow.getBoundingClientRect(); if (!r.width) return; const dpr = Math.min(window.devicePixelRatio || 1, 2);
  E.cw = r.width; E.ch = r.height; E.dpr = dpr;
  if (E.cv.width !== Math.round(r.width * dpr) || E.cv.height !== Math.round(r.height * dpr)) { E.cv.width = Math.round(r.width * dpr); E.cv.height = Math.round(r.height * dpr); }
  if (view.auto) fitView();
}
function fitView() {
  const S = S_(), b = bbox(S); if (!b || !E.cw) return; const padT = 34, padB = 40, padX = 14, bw = b.x1 - b.x0, bh = b.z1 - b.z0;
  const cs = Math.max(9, Math.min(44, Math.min((E.cw - padX * 2) / bw, (E.ch - padT - padB) / bh)));
  view.cs = cs; view.ox = bw * cs > E.cw - padX * 2 ? padX - b.x0 * cs : (E.cw - bw * cs) / 2 - b.x0 * cs; view.oy = padT + (E.ch - padT - padB - bh * cs) / 2 - b.z0 * cs; view.n = S.machines.length + S.links.length;
}
function zoom(f, cx, cz) { view.auto = false; cx = cx == null ? E.cw / 2 : cx; cz = cz == null ? E.ch / 2 : cz; const ns = Math.max(6, Math.min(60, view.cs * f)), k = ns / view.cs; view.ox = cx - (cx - view.ox) * k; view.oy = cz - (cz - view.oy) * k; view.cs = ns; }
function bindCanvas() {
  const cv = E.cv;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); if (ptrs.size === 1) tapInfo = { x: e.offsetX, y: e.offsetY, moved: false }; else { tapInfo = null; const a = [...ptrs.values()]; pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; } });
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
    if (ptrs.size === 1) { if (tapInfo && Math.hypot(e.offsetX - tapInfo.x, e.offsetY - tapInfo.y) > 8) tapInfo.moved = true; if (!tapInfo || tapInfo.moved) { view.auto = false; view.ox += dx; view.oy += dy; } }
    else if (pinch) { const a = [...ptrs.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch.d > 0) zoom(d / pinch.d, (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2); pinch.d = d; }
  });
  const up = e => { const had = ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (had && tapInfo && !tapInfo.moved && e.type === 'pointerup') { const id = hitMachine(tapInfo.x, tapInfo.y); if (id) HMI.showMachine(id); } if (!ptrs.size) tapInfo = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY); }, { passive: false });
}
function mrect(m) { const [w, d] = Sim.dims(m.type, m.rot), cs = view.cs; return { x: view.ox + m.gx * cs, y: view.oy + m.gz * cs, w: w * cs, h: d * cs }; }
function hitMachine(px, py) {
  const S = S_(); let best = null, bd = 1e9;
  for (const m of S.machines) { const r = mrect(m), cx = r.x + r.w / 2, cy = r.y + r.h / 2, hw = Math.max(r.w, 44) / 2, hh = Math.max(r.h, 44) / 2; if (Math.abs(px - cx) <= hw && Math.abs(py - cy) <= hh) { const d = Math.hypot(px - cx, py - cy); if (d < bd) { bd = d; best = m.id; } } }
  return best;
}
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function linkPts(S, l) {
  const a = S.machines.find(m => m.id === l.from), b = S.machines.find(m => m.id === l.to), pts = l.path.map(c => [c[0] + .5, c[1] + .5]);
  if (a && b) { const pa = Sim.portsOf(a)[l.fromPort], pb = Sim.portsOf(b)[l.toPort]; if (pa) pts.unshift([pa.cell[0] + .5, pa.cell[1] + .5]); if (pb) pts.push([pb.cell[0] + .5, pb.cell[1] + .5]); }
  return pts;
}
function along(pts, u) { // u in Zellen entlang der Punktfolge (Index-Einheit)
  u = Math.max(0, Math.min(pts.length - 1, u)); const i = Math.min(pts.length - 2, Math.floor(u)), f = u - i; if (pts.length < 2) return pts[0];
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
}
function drawFlow(now) {
  const S = S_(), c = E.ctx, cs = view.cs, dpr = E.dpr || 1; if (!c || !E.cw) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#e3e7ed'; c.fillRect(0, 0, E.cw, E.ch);
  // Rasterpunkte
  c.fillStyle = 'rgba(40,60,100,.13)'; const step = cs >= 16 ? 1 : 2, gx0 = Math.max(0, Math.floor(-view.ox / cs)), gx1 = Math.min(Sim.GW, Math.ceil((E.cw - view.ox) / cs)), gz0 = Math.max(0, Math.floor(-view.oy / cs)), gz1 = Math.min(Sim.GH, Math.ceil((E.ch - view.oy) / cs));
  for (let z = gz0; z <= gz1; z += step) for (let x = gx0; x <= gx1; x += step) c.fillRect(view.ox + x * cs - 1, view.oy + z * cs - 1, 2, 2);
  E.empty.style.display = S.machines.length ? 'none' : 'flex'; if (!S.machines.length) return;
  const dt = Math.min(.3, (now - lastUpd) / 1000), mach = new Map(S.machines.map(m => [m.id, m]));
  // Verbindungen
  c.lineCap = 'round'; c.lineJoin = 'round';
  const lw = Math.max(5, cs * .46);
  for (const l of S.links) {
    const pts = linkPts(S, l).map(p => [view.ox + p[0] * cs, view.oy + p[1] * cs]); if (pts.length < 2) continue;
    const path = new Path2D(); pts.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]));
    const steam = l.kind === 'steam', w = steam ? lw * .62 : lw;
    c.setLineDash([]); c.strokeStyle = 'rgba(25,40,70,.75)'; c.lineWidth = w + 3; c.stroke(path);
    c.strokeStyle = LCOL[l.kind]; c.lineWidth = w; c.stroke(path);
    if (steam) { const a = mach.get(l.from), live = a && (a.state === 'run' || a.state === 'starved'); c.strokeStyle = live ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.3)'; c.lineWidth = Math.max(1.5, w * .32); c.setLineDash([cs * .45, cs * .7]); c.lineDashOffset = live ? -now / 1000 * cs * 1.4 : 0; c.stroke(path); c.setLineDash([]); }
    else {
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = Math.max(1, w * .22); c.stroke(path);
      const v = Sim.LINKV[l.kind] || 1, len = l.path.length, q = l.q;
      for (let i = 0; i < q.length; i++) { const lim = i ? q[i - 1].s - .5 : len, s = Math.min(q[i].s + v * dt, lim), p = along(linkPts(S, l), s + (linkPts(S, l).length - len) / 2); const r = Math.max(2.5, cs * .17); c.beginPath(); c.arc(view.ox + p[0] * cs, view.oy + p[1] * cs, r, 0, 6.3); c.fillStyle = STCOL[l.st] || '#fff'; c.fill(); c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = 1.2; c.stroke(); }
    }
  }
  // Anlagen
  for (const m of S.machines) drawMachine(c, S, m, now);
  drawLabels(c, S, now);
}
const GLYPH = {
  silo: (c, x, y, w, h) => { c.beginPath(); c.ellipse(x + w / 2, y + h * .18, w * .38, h * .12, 0, 0, 6.3); c.moveTo(x + w * .12, y + h * .18); c.lineTo(x + w * .12, y + h * .8); c.ellipse(x + w / 2, y + h * .8, w * .38, h * .12, 0, Math.PI, 0, true); c.lineTo(x + w * .88, y + h * .18); c.stroke(); },
  boiler: (c, x, y, w, h) => { rr(c, x + w * .12, y + h * .35, w * .6, h * .55, 3); c.stroke(); c.strokeRect(x + w * .76, y + h * .1, w * .12, h * .8); c.beginPath(); c.moveTo(x + w * .42, y + h * .78); c.quadraticCurveTo(x + w * .25, y + h * .6, x + w * .42, y + h * .4); c.quadraticCurveTo(x + w * .6, y + h * .6, x + w * .42, y + h * .78); c.fill(); },
  refiner: (c, x, y, w, h) => { c.beginPath(); c.arc(x + w * .38, y + h * .55, Math.min(w, h) * .3, 0, 6.3); c.stroke(); c.beginPath(); c.arc(x + w * .38, y + h * .55, Math.min(w, h) * .1, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(x + w * .1, y + h * .1); c.lineTo(x + w * .3, y + h * .28); c.moveTo(x + w * .66, y + h * .55); c.lineTo(x + w * .92, y + h * .55); c.stroke(); },
  dryer: (c, x, y, w, h) => { rr(c, x + w * .15, y + h * .12, w * .7, h * .76, 4); c.stroke(); c.beginPath(); c.moveTo(x + w * .3, y + h * .3); c.bezierCurveTo(x + w * .5, y + h * .15, x + w * .5, y + h * .45, x + w * .7, y + h * .3); c.moveTo(x + w * .3, y + h * .6); c.bezierCurveTo(x + w * .5, y + h * .45, x + w * .5, y + h * .75, x + w * .7, y + h * .6); c.stroke(); },
  glue: (c, x, y, w, h) => { rr(c, x + w * .2, y + h * .15, w * .6, h * .4, 3); c.stroke(); c.beginPath(); c.moveTo(x + w * .5, y + h * .55); c.lineTo(x + w * .5, y + h * .8); c.moveTo(x + w * .35, y + h * .75); c.lineTo(x + w * .65, y + h * .75); c.stroke(); c.beginPath(); c.arc(x + w * .5, y + h * .9, 2, 0, 6.3); c.fill(); },
  former: (c, x, y, w, h) => { rr(c, x + w * .08, y + h * .3, w * .84, h * .4, 3); c.stroke(); c.beginPath(); c.arc(x + w * .25, y + h * .5, h * .1, 0, 6.3); c.arc(x + w * .75, y + h * .5, h * .1, 0, 6.3); c.stroke(); c.fillRect(x + w * .3, y + h * .42, w * .4, h * .16); },
  press: (c, x, y, w, h) => { c.fillRect(x + w * .1, y + h * .12, w * .8, h * .14); c.fillRect(x + w * .1, y + h * .74, w * .8, h * .14); c.strokeRect(x + w * .3, y + h * .26, w * .4, h * .48); c.beginPath(); c.moveTo(x + w * .18, y + h * .26); c.lineTo(x + w * .18, y + h * .74); c.moveTo(x + w * .82, y + h * .26); c.lineTo(x + w * .82, y + h * .74); c.stroke(); },
  saw: (c, x, y, w, h) => { const r = Math.min(w, h) * .34; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, rr_ = i % 2 ? r : r * 1.25; c.lineTo(x + w / 2 + Math.cos(a) * rr_, y + h / 2 + Math.sin(a) * rr_); } c.closePath(); c.stroke(); c.beginPath(); c.arc(x + w / 2, y + h / 2, r * .22, 0, 6.3); c.fill(); },
  profiler: (c, x, y, w, h) => { c.strokeRect(x + w * .1, y + h * .25, w * .8, h * .5); c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(x + w * (.25 + i * .17), y + h * .25); c.lineTo(x + w * (.25 + i * .17), y + h * .75); } c.stroke(); },
  packer: (c, x, y, w, h) => { c.strokeRect(x + w * .15, y + h * .5, w * .7, h * .3); c.strokeRect(x + w * .25, y + h * .26, w * .5, h * .24); c.beginPath(); c.moveTo(x + w * .1, y + h * .86); c.lineTo(x + w * .9, y + h * .86); c.stroke(); },
  warehouse: (c, x, y, w, h) => { c.beginPath(); c.moveTo(x + w * .08, y + h * .4); c.lineTo(x + w * .5, y + h * .15); c.lineTo(x + w * .92, y + h * .4); c.moveTo(x + w * .16, y + h * .4); c.lineTo(x + w * .16, y + h * .85); c.lineTo(x + w * .84, y + h * .85); c.lineTo(x + w * .84, y + h * .4); c.moveTo(x + w * .16, y + h * .62); c.lineTo(x + w * .84, y + h * .62); c.stroke(); },
  filter: (c, x, y, w, h) => { for (let i = 0; i < 4; i++) c.strokeRect(x + w * (.14 + i * .19), y + h * .3, w * .12, h * .5); c.beginPath(); c.moveTo(x + w * .1, y + h * .22); c.lineTo(x + w * .9, y + h * .22); c.stroke(); },
  lab: (c, x, y, w, h) => { c.beginPath(); c.moveTo(x + w * .4, y + h * .12); c.lineTo(x + w * .4, y + h * .4); c.lineTo(x + w * .2, y + h * .82); c.lineTo(x + w * .8, y + h * .82); c.lineTo(x + w * .6, y + h * .4); c.lineTo(x + w * .6, y + h * .12); c.stroke(); c.fillRect(x + w * .3, y + h * .62, w * .4, h * .12); },
  control: (c, x, y, w, h) => { rr(c, x + w * .12, y + h * .2, w * .76, h * .5, 3); c.stroke(); c.beginPath(); c.moveTo(x + w * .3, y + h * .38); c.lineTo(x + w * .45, y + h * .5); c.lineTo(x + w * .55, y + h * .4); c.lineTo(x + w * .7, y + h * .55); c.moveTo(x + w * .5, y + h * .7); c.lineTo(x + w * .5, y + h * .82); c.moveTo(x + w * .3, y + h * .82); c.lineTo(x + w * .7, y + h * .82); c.stroke(); },
  canteen: (c, x, y, w, h) => { c.beginPath(); c.moveTo(x + w * .2, y + h * .3); c.lineTo(x + w * .2, y + h * .65); c.quadraticCurveTo(x + w * .2, y + h * .82, x + w * .4, y + h * .82); c.lineTo(x + w * .5, y + h * .82); c.quadraticCurveTo(x + w * .7, y + h * .82, x + w * .7, y + h * .65); c.lineTo(x + w * .7, y + h * .3); c.closePath(); c.moveTo(x + w * .7, y + h * .4); c.quadraticCurveTo(x + w * .9, y + h * .4, x + w * .88, y + h * .55); c.quadraticCurveTo(x + w * .85, y + h * .66, x + w * .7, y + h * .64); c.stroke(); },
  intake: (c, x, y, w, h) => { c.strokeRect(x + w * .08, y + h * .35, w * .55, h * .3); c.beginPath(); c.moveTo(x + w * .63, y + h * .42); c.lineTo(x + w * .92, y + h * .42); c.lineTo(x + w * .92, y + h * .65); c.lineTo(x + w * .63, y + h * .65); c.stroke(); c.beginPath(); c.arc(x + w * .25, y + h * .75, h * .08, 0, 6.3); c.arc(x + w * .78, y + h * .75, h * .08, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(x + w * .12, y + h * .35); c.lineTo(x + w * .5, y + h * .15); c.lineTo(x + w * .58, y + h * .35); c.fill(); }
};
function drawMachine(c, S, m, now) {
  const t = Sim.TYPES[m.type], r = mrect(m), cs = view.cs, off = m.state === 'off' || m.state === 'fault', col = SCOL[m.state] || '#888', pad = Math.max(1.5, cs * .1);
  const x = r.x + pad, y = r.y + pad, w = r.w - pad * 2, h = r.h - pad * 2;
  if (m.state === 'fault' && Math.floor(now / 350) % 2) { c.fillStyle = 'rgba(229,57,53,.28)'; rr(c, x - 4, y - 4, w + 8, h + 8, 8); c.fill(); }
  c.save(); c.shadowColor = 'rgba(10,30,80,.35)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
  const g = c.createLinearGradient(x, y, x, y + h); if (off) { g.addColorStop(0, '#9fb0c9'); g.addColorStop(1, '#6a7f9f'); } else { g.addColorStop(0, '#5f9bff'); g.addColorStop(.55, '#2f6ee0'); g.addColorStop(1, '#173f9c'); }
  rr(c, x, y, w, h, Math.min(8, cs * .5)); c.fillStyle = g; c.fill(); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = col; rr(c, x, y, w, h, Math.min(8, cs * .5)); c.stroke();
  const gl = GLYPH[m.type] || (m.type === 'fuel_in' || m.type === 'chip_in' ? GLYPH.intake : null);
  if (gl) { c.save(); c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = 'rgba(255,255,255,.92)'; c.lineWidth = Math.max(1.4, cs * .11); c.lineJoin = 'round'; c.lineCap = 'round'; const gp = Math.max(2, Math.min(w, h) * .08); gl(c, x + gp, y + gp, w - gp * 2, h - gp * 2 - (cs >= 12 ? 4 : 0)); c.restore(); }
  // Füllstand Puffer (links) und Fortschritt (unten)
  if (t.cap > 0 && (t.in || t.out)) { const lv = m.type === 'warehouse' ? S.stock.n / (t.cap) : m.type === 'boiler' ? (m.buf.fuel || 0) / t.cap : t.in && m.type !== 'warehouse' ? (m.buf[t.in] || 0) / t.cap : m.out / t.cap; c.fillStyle = 'rgba(0,0,30,.35)'; c.fillRect(x + 2, y + 3, 3, h - 6); c.fillStyle = lv > .85 ? '#ffb454' : '#bfe0ff'; const hh = (h - 6) * Math.min(1, lv); c.fillRect(x + 2, y + 3 + (h - 6) - hh, 3, hh); }
  if (!ALWAYS[m.type] && m.state === 'run') { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x + 7, y + h - 4, (w - 14) * Math.min(1, Math.max(0, m.prog)), 2.5); }
  // LED
  c.beginPath(); c.arc(x + w - 5, y + 5, Math.max(3, cs * .22), 0, 6.3); c.fillStyle = col; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#fff'; c.stroke();
}
function drawLabels(c, S, now) {
  const cs = view.cs, boxes = S.machines.map(m => ({ m, r: mrect(m) })), taken = [];
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const free = (rect, self) => !boxes.some(o => o.m !== self && hit(rect, o.r)) && !taken.some(t => hit(rect, t));
  const fs = Math.max(9, Math.min(13, cs * .85)); c.textAlign = 'center'; c.textBaseline = 'top';
  const order = boxes.slice().sort((a, b) => (b.m.state === 'fault') - (a.m.state === 'fault'));
  for (const { m, r } of order) {
    const cx = r.x + r.w / 2; c.font = '700 ' + fs + 'px -apple-system,Segoe UI,Roboto,Arial,sans-serif';
    const lab = SHORT[m.type] + (cs >= 11 ? ' ' + m.id : ''), tw = c.measureText(lab).width + 6, v = cs >= 9 ? shortVal(S, m) : '';
    c.font = '600 ' + (fs - 1) + 'px -apple-system,Segoe UI,Roboto,Arial,sans-serif'; const vw = v ? c.measureText(v).width + 8 : 0; c.font = '700 ' + fs + 'px -apple-system,Segoe UI,Roboto,Arial,sans-serif';
    const H1 = fs + 3, H2 = fs + 3;
    let done = false;
    for (const below of [true, false]) {
      const y1 = below ? r.y + r.h + 1 : r.y - H1 - H2 - 2, y2 = y1 + H1 + 1, n1_ = { x: cx - tw / 2, y: y1, w: tw, h: H1 }, p1 = vw ? { x: cx - vw / 2, y: y2, w: vw, h: H2 } : null;
      const bad = c => !free(c, m);
      let nameOk = !bad(n1_), pillOk = p1 && !bad(p1) && nameOk;
      if (!nameOk && below) continue;
      if (!nameOk) break;
      c.fillStyle = 'rgba(255,255,255,.9)'; rr(c, n1_.x, n1_.y, n1_.w, n1_.h, 4); c.fill(); c.fillStyle = '#0d2a72'; c.fillText(lab, cx, y1 + 1); taken.push(n1_);
      if (pillOk) { c.font = '600 ' + (fs - 1) + 'px -apple-system,Segoe UI,Roboto,Arial,sans-serif'; c.fillStyle = '#fff'; rr(c, p1.x, p1.y, p1.w, p1.h, 4); c.fill(); c.strokeStyle = '#8ea6d8'; c.lineWidth = 1; c.stroke(); c.fillStyle = m.state === 'fault' || m.state === 'nosteam' ? '#c01e1e' : '#10357f'; c.fillText(v, cx, y2 + 1); taken.push(p1); }
      done = true; break;
    }
  }
}
function loop(now) { raf = 0; if (!isOpen) return; if (tab === 'flow') { if (!E.cw) sizeCanvas(); drawFlow(now); } raf = requestAnimationFrame(loop); }

/* ---------- Öffentliche API ---------- */
const HMI = {
  init(rootEl, opts) { Sim = opts.Sim || root.Sim; getS = opts.getS; act = opts.act; closeCb = opts.close; host = rootEl; build(); return HMI; },
  open(t) {
    if (t && TABS.some(x => x[0] === t)) { if (t !== tab) { tab = t; E.pane._h = null; E.pane.innerHTML = ''; E.pane.scrollTop = 0; } }
    if (!isOpen) { isOpen = true; host.classList.add('open'); view.auto = true; }
    if (tab === 'alarms') { const S = S_(); seenAlarmT = S.alarms.length ? Math.max(seenAlarmT, ...S.alarms.map(a => a.t)) : seenAlarmT; }
    E.flow.style.display = tab === 'flow' ? 'block' : 'none'; E.pane.style.display = tab === 'flow' ? 'none' : 'block';
    HMI.update(); if (tab === 'flow') { sizeCanvas(); } if (!raf) raf = requestAnimationFrame(loop);
  },
  close() { if (!isOpen) return; isOpen = false; sheetId = null; fromOutside = false; confirmRm = null; E.sheet.classList.remove('on'); host.classList.remove('open'); if (closeCb) closeCb(); },
  isOpen() { return isOpen; },
  showMachine(id) { const S = S_(); if (!byId(S.machines, id)) return; if (!isOpen) { fromOutside = true; HMI.open(); } sheetId = id; confirmRm = null; E.shb._h = null; E.shb.innerHTML = ''; E.shb.scrollTop = 0; renderSheet(); },
  update() {
    if (!host || !getS) return; const S = S_(); if (!S) return;
    if (S.t < (hist.length ? hist[hist.length - 1].t : 0)) hist = [];
    if (!hist.length || S.t - hist[hist.length - 1].t >= 5) { hist.push({ t: S.t, m: S.money }); if (hist.length > 120) hist.shift(); }
    lastUpd = performance.now();
    if (!isOpen) return;
    if (tab === 'alarms' && S.alarms.length) seenAlarmT = Math.max(seenAlarmT, ...S.alarms.map(a => a.t));
    renderChrome(S);
    if (tab === 'flow') { const n = S.machines.length + S.links.length; if (view.auto && n !== view.n) fitView(); } else setHtml(E.pane, paneHtml(S));
    renderSheet();
  },
  _rect(id) { const m = byId(S_().machines, id); if (!m) return null; const r = mrect(m), b = E.cv.getBoundingClientRect(); return { x: b.left + r.x + r.w / 2, y: b.top + r.y + r.h / 2 }; },
  toast
};
root.HMI = HMI;
if (typeof module !== 'undefined') module.exports = HMI;
})(typeof window !== 'undefined' ? window : globalThis);
