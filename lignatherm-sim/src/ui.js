/* Oberfläche & Spielkreislauf: verdrahtet Sim (Logik), World (3D) und HMI (Leitwarte). */
(function () {
'use strict';
const $ = s => document.querySelector(s), KEY = 'lignatherm.sim.v1';
const eur = c => (Math.round(c / 100)).toLocaleString('de-DE') + ' €';
let S = null, mode = 'view', buildType = null, linkKind = 'belt', speed = 1, selId = null, lastSave = 0, hmiOpen = false;
function toast(t) { const d = document.createElement('div'); d.textContent = t; $('#toast').appendChild(d); setTimeout(() => d.remove(), 2600); }
function load() { try { const t = localStorage.getItem(KEY); if (t) { const s = Sim.deserialize(t); if (s) return s; } } catch (e) {} return null; }
function save() { try { localStorage.setItem(KEY, Sim.serialize(S)); } catch (e) {} }
const R = r => { if (!r.ok && r.why) { toast(r.why); window.Sfx && Sfx.no(); } return r; };

/* ---- Ziele (geführter Einstieg) ---- */
const has = t => S.machines.some(m => m.type === t), linked = (a, b, kind) => S.links.some(l => l.kind === kind && S.machines.find(m => m.id === l.from).type === a && S.machines.find(m => m.id === l.to).type === b);
const GOALS = [
  ['Baue eine <b>Hackschnitzel-Annahme</b> (Bauen → Annahme) – hier kommen die LKW an.', () => has('chip_in')],
  ['Baue einen <b>Refiner</b>. Er mahlt die Hackschnitzel zu Fasern.', () => has('refiner')],
  ['Verbinde Annahme und Refiner mit einem <b>Band</b> (Verbinden: erst Ausgang, dann Eingang antippen).', () => linked('chip_in', 'refiner', 'belt')],
  ['Baue Brennstoff-Annahme und <b>Energieanlage</b> und verbinde sie mit einem Band – sie macht den Dampf.', () => linked('fuel_in', 'boiler', 'belt')],
  ['Verbinde Energieanlage und Refiner mit einem <b>Dampfrohr</b>.', () => S.links.some(l => l.kind === 'steam')],
  ['Baue die <b>Leitwarte</b>. Ohne sie startet keine Hauptanlage.', () => has('control')],
  ['Stelle in der Leitwarte (Personal) <b>Bediener</b> ein und teile sie der Leitwarte, dem Kessel und dem Refiner zu.', () => Sim.controlManned(S) && S.machines.some(m => m.type === 'refiner' && Sim.manned(S, m) >= 1)],
  ['<b>Starte</b> Annahmen, Kessel und Refiner (Anlage antippen → Start).', () => S.machines.some(m => m.type === 'refiner' && m.state === 'run')],
  ['Baue die restliche Linie: Trockner, Beleimung, Formstation, Presse, Säge, Profilierung, Verpackung, Lager – und verbinde alles.', () => ['dryer', 'glue', 'former', 'press', 'saw', 'profiler', 'packer', 'warehouse'].every(has) && S.links.length >= 9],
  ['Bringe die Linie zum Laufen und produziere die erste <b>Palette</b>.', () => S.stats.packs > 0],
  ['Baue ein <b>Labor</b>, stelle einen Laborant ein und prüfe eine Charge.', () => S.batches.some(b => b.tested)],
  ['Nimm in der Leitwarte (Aufträge) einen <b>Kundenauftrag</b> an und beliefere ihn.', () => S.stats.sold > 0]
];
function goalUpdate() { const i = GOALS.findIndex(g => !g[1]()), el = $('#goal'); if (i < 0) { el.classList.add('done'); return; } el.classList.remove('done'); el.innerHTML = 'Ziel ' + (i + 1) + '/' + GOALS.length + ': ' + GOALS[i][0]; }

/* ---- Bauen / Verbinden ---- */
const LK = { belt: ['Band', 'Hackschnitzel, Brennstoff, Matten'], pipe: ['Rohrleitung', 'Fasern (pneumatisch)'], steam: ['Dampfrohr', 'Dampf zwischen Anlagen'], plate: ['Rollenbahn', 'Platten und Paletten'] };
function showSheet(html, fn) { const s = $('#sheet'); s.hidden = !html; s.innerHTML = html || ''; if (fn) fn(s); }
function buildSheet() {
  const types = Object.keys(Sim.TYPES); let h = '<h3>Anlage bauen</h3><div class="grid">';
  for (const t of types) { const T = Sim.TYPES[t], ex = ['control', 'lab', 'canteen'].includes(t) && S.machines.some(m => m.type === t); h += '<button class="card' + (buildType === t ? ' sel' : '') + (ex || S.money < T.cost ? ' dis' : '') + '" data-t="' + t + '"><b>' + T.name + '</b>' + eur(T.cost) + ' · ' + T.w + '×' + T.d + (T.power ? ' · ' + T.power + ' kW' : '') + (T.staff ? ' · 👷' + T.staff : '') + '</button>'; }
  showSheet(h + '</div>', s => s.querySelectorAll('.card').forEach(b => b.onclick = () => { buildType = b.dataset.t; World.setBuildType(buildType); $('#bRot').hidden = false; buildSheet(); toast(Sim.TYPES[buildType].name + ': Zelle antippen zum Setzen'); }));
}
function linkSheet() {
  let h = '<h3>Verbindung</h3><div class="stat">Erst den <b>Ausgang</b> einer Anlage antippen, dann den <b>Eingang</b> der nächsten. Der Weg wird automatisch gelegt.</div><div class="grid" style="margin-top:6px">';
  for (const k in LK) h += '<button class="card' + (linkKind === k ? ' sel' : '') + '" data-k="' + k + '"><b>' + LK[k][0] + '</b>' + LK[k][1] + '<br>' + eur(Sim.LINKCOST[k]) + ' je Feld</button>'; 
  showSheet(h + '</div>', s => s.querySelectorAll('.card').forEach(b => b.onclick = () => { linkKind = b.dataset.k; World.setLinkKind(linkKind); linkSheet(); }));
}
function setMode(m) {
  mode = m; document.querySelectorAll('#bar [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m)); World.setMode(m); $('#bRot').hidden = m !== 'build' || !buildType;
  if (m === 'build') buildSheet(); else if (m === 'connect') { World.setLinkKind(linkKind); linkSheet(); } else if (m === 'remove') showSheet('<h3>Abriss</h3><div class="stat">Anlage oder Verbindung antippen. 50 % der Kosten kommen zurück.</div>'); else { buildType = null; World.setBuildType(null); showSheet(selId ? machineSheetHtml() : '', machineBind); }
}
function machineSheetHtml() {
  const m = S.machines.find(x => x.id === selId); if (!m) return ''; const T = Sim.TYPES[m.type], cls = m.state === 'run' ? 'p-run' : m.state === 'fault' ? 'p-fault' : m.state === 'off' ? '' : 'p-warn';
  const names = { off: 'Aus', starting: 'Fährt an', run: 'Läuft', starved: 'Wartet auf Material', blocked: 'Ausgang voll', fault: 'Störung', nosteam: 'Kein Dampf', nostaff: 'Nicht besetzt' };
  const alw = ['silo', 'warehouse', 'filter', 'lab', 'control', 'canteen'].includes(m.type);
  return '<h3>' + T.name + ' <span class="pill ' + cls + '">' + (names[m.state] || m.state) + '</span></h3><div class="stat">Personal ' + Sim.manned(S, m) + '/' + T.staff + ' · Verschleiß ' + Math.round(m.wear * 100) + ' % · Stufe ' + m.level + (T.out ? ' · Ausgang ' + m.out : '') + (T.in ? ' · Eingang ' + (m.buf[T.in] || 0) : '') + '</div><div class="row">' +
    (alw ? '' : (m.want ? '<button data-a="stop">Stopp</button>' : '<button data-a="start" style="background:#2f8f5b">Start</button>')) + (m.state === 'fault' ? '<button data-a="reset" style="background:#b5483d">Quittieren (1.500 €)</button>' : '') + '<button data-a="det">Leitwarte-Details</button></div>';
}
function machineBind(s) { s.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'det') { openHmi('anlage'); return; } R(Sim.command(S, selId, a)); showSheet(machineSheetHtml(), machineBind); }); }
function select(id) { selId = id; if (mode === 'view') showSheet(id ? machineSheetHtml() : '', machineBind); }

/* ---- Leitwarte ---- */
function openHmi(tab) { hmiOpen = true; $('#hmi').hidden = false; HMI.open(tab === 'anlage' ? undefined : tab); if (tab === 'anlage' && selId) HMI.showMachine(selId); }
const act = {
  start: id => R(Sim.command(S, id, 'start')), stop: id => R(Sim.command(S, id, 'stop')), reset: id => R(Sim.command(S, id, 'reset')), service: id => R(Sim.command(S, id, 'service')), upgrade: id => R(Sim.command(S, id, 'upgrade')),
  setSp: (id, k, v) => R(Sim.setSp(S, id, k, v)), hire: role => R(Sim.hire(S, role)), fire: id => Sim.fire(S, id), assign: (sid, mid) => R(Sim.assign(S, sid, mid)), acceptOrder: id => R(Sim.acceptOrder(S, id)), labTest: id => R(Sim.labTest(S, id)),
  setAutoLab: v => { S.ctl.autoLab = !!v; return { ok: true }; }, remove: id => { const r = Sim.remove(S, id); if (selId === id) select(null); return r; }
};

/* ---- Menü ---- */
function menu() {
  const m = $('#menu'); m.hidden = false; m.innerHTML = '<div><h3 style="margin-top:0">Lignatherm Werk-Simulation</h3><div class="stat">Spielzeit ' + Math.floor(S.t / 60) + ' min · ' + S.machines.length + ' Anlagen · ' + S.staff.length + ' Mitarbeiter</div><button id="mS">Ton: ' + (Sfx.on ? 'an' : 'aus') + '</button><button id="mC">Weiter spielen</button><button id="mN" style="background:#8a3b34">Neues Spiel (löscht den Stand)</button></div>';
  $('#mS').onclick = () => { Sfx.set(!Sfx.on); menu(); }; $('#mC').onclick = () => { m.hidden = true; }; $('#mN').onclick = () => { if (confirm('Wirklich neu anfangen? Der Spielstand geht verloren.')) { S = Sim.newGame((Date.now() & 0xffffff) | 1); save(); World.setS(S); select(null); setMode('view'); m.hidden = true; goalUpdate(); } };
}

/* ---- Start ---- */
function boot() {
  S = load() || Sim.newGame(12345);
  World.init($('#world'), { Sim, S,
    onSelect: id => select(id),
    onPlace: (t, gx, gz, rot) => { const r = Sim.place(S, t, gx, gz, rot); window.Sfx && (r.ok ? Sfx.buy() : Sfx.no()); return r; },
    onConnect: (kind, path, a, b) => { const r = Sim.connect(S, kind, path, a, b); window.Sfx && (r.ok ? Sfx.buy() : Sfx.no()); return r; },
    onRemove: id => Sim.remove(S, id),
    onToast: toast,
    onAction: (id, cmd) => { if (cmd === 'unlink') R(Sim.disconnect(S, id)); else R(Sim.command(S, id, cmd)); } });
  HMI.init($('#hmi'), { Sim, getS: () => S, act, close: () => { hmiOpen = false; $('#hmi').hidden = true; } });
  document.querySelectorAll('#bar [data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));
  document.querySelector('#bar [data-h]').onclick = () => openHmi();
  document.querySelector('#bar [data-menu]').onclick = menu;
  $('#bRot').onclick = () => World.rotateGhost();
  document.querySelectorAll('#spd button').forEach(b => b.onclick = () => { speed = +b.dataset.s; document.querySelectorAll('#spd button').forEach(x => x.classList.toggle('on', x === b)); });
  window.addEventListener('resize', () => World.resize());
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.__game = { get S() { return S; }, Sim, World, HMI, setMode, select };
  let last = performance.now(), hmiT = 0, uiT = 0;
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (speed) { const n = Sim.advance(S, dt * speed); if (n > 400) S.acc = 0; }
    World.update(S, dt); if (window.Sfx) for (const e of S.ev) { if (e.k === 'alarm' && e.sev >= 2) Sfx.alarm(); else if (e.k === 'fixed') Sfx.fix(); else if (e.k === 'ship') Sfx.coin(); } S.ev.length = 0;
    hmiT += dt; if (hmiT > 0.25) { hmiT = 0; if (hmiOpen) HMI.update(); }
    uiT += dt; if (uiT > 0.5) { uiT = 0; $('#money').textContent = eur(S.money); const day = Math.floor(S.t / Sim.DAY) + 1; $('#sub').innerHTML = 'Tag ' + day + ' · ' + Math.round(S.kw || 0) + ' kW · Lager ' + S.stock.n + (S.alarms.length && S.alarms[0].t > S.t - 30 ? '<br><span style="color:#ff9b8a">⚠ ' + S.alarms[0].text + '</span>' : ''); goalUpdate(); if (mode === 'view' && selId && !$('#sheet').hidden) showSheet(machineSheetHtml(), machineBind); }
    if (now - lastSave > 10000) { lastSave = now; save(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame); goalUpdate();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
