'use strict';
// HMI-Test (Playwright). Aufruf: NODE_PATH=$(npm root -g) node tests/hmi.test.js
const fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require('playwright');
const Sim = require('../src/sim.js'); const { factory } = require('./factory.js');
const SHOT = process.env.HMI_SHOTS || '/tmp/claude-0/-home-user-Yt-tk/26d7853b-a301-5efe-8315-4165d733c369/scratchpad/hmi/';
fs.mkdirSync(SHOT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const page_html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%}' + rd('hmi.css') + '</style></head><body><div id="r"></div><script>' + rd('sim.js') + '</script><script>' + rd('hmi.js') + '</script><script>' +
`window.S=null;window.closed=0;window.setup=function(txt,withCtl){S=Sim.deserialize(txt);if(!S)throw new Error('load');
 const A={start:id=>Sim.command(S,id,'start'),stop:id=>Sim.command(S,id,'stop'),reset:id=>Sim.command(S,id,'reset'),service:id=>Sim.command(S,id,'service'),upgrade:id=>Sim.command(S,id,'upgrade'),setSp:(id,k,v)=>Sim.setSp(S,id,k,v),hire:r=>Sim.hire(S,r),fire:id=>Sim.fire(S,id),assign:(s,m)=>Sim.assign(S,s,m),acceptOrder:id=>Sim.acceptOrder(S,id),labTest:id=>Sim.labTest(S,id),setAutoLab:v=>{S.ctl.autoLab=!!v;return{ok:true}},remove:id=>Sim.remove(S,id)};
 HMI.init(document.getElementById('r'),{Sim,getS:()=>S,act:A,close:()=>{closed++}});};</script></body></html>`;
const tmp = path.join(os.tmpdir(), 'hmi-test-' + process.pid + '.html'); fs.writeFileSync(tmp, page_html);
const { S: S0 } = factory({ rich: true }); Sim.advance(S0, 600); // 10 min laufen lassen
const saved = Sim.serialize(S0);
const { S: S1 } = factory({ rich: true, run: false }); const savedCold = Sim.serialize(S1); // ohne Personal/Leitwarte besetzt
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  for (const vp of [{ n: 'portrait', w: 390, h: 800 }, { n: 'landscape', w: 844, h: 390 }]) {
    const ctx = await br.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, hasTouch: true }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await pg.goto('file://' + tmp); const tag = vp.n + ': ';
    await pg.evaluate(t => { setup(t); HMI.open('flow'); }, saved); await pg.waitForTimeout(600);
    const overflow = async (what) => { const r = await pg.evaluate(() => { const bad = []; document.querySelectorAll('.hmi *').forEach(e => { if (e.closest('.hmi-sheet:not(.on)')) return; const cs = getComputedStyle(e); if ((cs.overflowX === 'auto' || cs.overflowX === 'hidden' || e.classList.contains('hmi')) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !e.closest('svg') && e.tagName !== 'SELECT' && !e.closest('.hmi-tick') && !e.classList.contains('nm') && !e.classList.contains('hmi-title')) bad.push(e.className + ' ' + e.scrollWidth + '>' + e.clientWidth); }); return bad; }); ok(r.length === 0, tag + 'kein Überlauf ' + what + (r.length ? ' ' + r.join(';') : '')); };
    await pg.screenshot({ path: SHOT + vp.n + '-flow.png' }); await overflow('Fließbild');
    // Tabs
    for (const [id, name] of [['alarms', 'Alarme'], ['staff', 'Personal'], ['lab', 'Labor'], ['orders', 'Aufträge'], ['fin', 'Finanzen'], ['flow', 'Fließbild']]) {
      await pg.click('.hmi-tab[data-t="' + id + '"]'); await pg.waitForTimeout(350);
      const txt = await pg.evaluate(() => document.querySelector('.hmi-pane').innerText.length + document.querySelector('.hmi-flow').offsetHeight);
      ok(txt > 50, tag + 'Tab ' + name + ' rendert'); await pg.screenshot({ path: SHOT + vp.n + '-' + id + '.png' }); await overflow(name);
      const small = await pg.evaluate(() => [...document.querySelectorAll('.hmi button, .hmi select')].filter(b => b.offsetParent && !b.closest('.hmi-sheet:not(.on)') && (b.offsetHeight < 43.5 || b.offsetWidth < 43.5)).map(b => b.className + b.textContent.slice(0, 12) + b.offsetWidth + 'x' + b.offsetHeight));
      ok(small.length === 0, tag + 'Touch-Ziele ≥44px in ' + name + (small.length ? ' ' + small.join(',') : ''));
    }
    // Anlagen-Detail (Presse)
    const pid = await pg.evaluate(() => S.machines.find(m => m.type === 'press').id);
    await pg.evaluate(id => HMI.showMachine(id), pid); await pg.waitForTimeout(300);
    const sheet = await pg.evaluate(() => document.querySelector('.hmi-sheet').innerText);
    ok(/Temperatur/.test(sheet) && /Pressdruck/.test(sheet) && /Puffer/.test(sheet) && /Verschleiß/.test(sheet) && /Dampffaktor/.test(sheet), tag + 'Detail zeigt Sollwerte und Istwerte');
    await pg.screenshot({ path: SHOT + vp.n + '-detail.png' }); await overflow('Detail');
    const t0 = await pg.evaluate(id => S.machines.find(m => m.id === id).sp.temp, pid);
    await pg.click('[data-a="spi"][data-k="temp"]'); await pg.waitForTimeout(100);
    ok(await pg.evaluate(([id, t0]) => S.machines.find(m => m.id === id).sp.temp === t0 + 5, [pid, t0]), tag + 'Sollwert + ändert S');
    await pg.click('[data-a="spd"][data-k="press"]');
    ok(await pg.evaluate(id => S.machines.find(m => m.id === id).sp.press === 95, pid), tag + 'Sollwert − ändert S');
    await pg.evaluate(() => { const i = document.querySelector('input[data-k="temp"]'); i.value = 170; i.dispatchEvent(new Event('input', { bubbles: true })); });
    ok(await pg.evaluate(id => S.machines.find(m => m.id === id).sp.temp === 170, pid), tag + 'Schieber ändert S');
    await pg.click('[data-a="stop"]'); ok(await pg.evaluate(id => S.machines.find(m => m.id === id).state === 'off', pid), tag + 'Stopp');
    await pg.click('[data-a="start"]'); ok(await pg.evaluate(id => ['starting', 'run'].includes(S.machines.find(m => m.id === id).state), pid), tag + 'Start');
    // Entfernen mit Rückfrage
    const mc = await pg.evaluate(() => S.machines.length); await pg.click('[data-a="rmask"]'); ok(await pg.evaluate(() => !!document.querySelector('[data-a="rmyes"]')), tag + 'Rückfrage beim Entfernen');
    await pg.click('[data-a="rmno"]'); ok(await pg.evaluate(c => S.machines.length === c, mc), tag + 'Abbrechen entfernt nichts');
    await pg.click('[data-a="sclose"]');
    // Störung → Quittieren
    await pg.evaluate(id => { const m = S.machines.find(x => x.id === id); m.state = 'fault'; m.faultT = 3; HMI.showMachine(id); }, pid); await pg.waitForTimeout(200);
    await pg.screenshot({ path: SHOT + vp.n + '-fault.png' });
    await pg.click('[data-a="reset"]'); ok(await pg.evaluate(id => S.machines.find(m => m.id === id).state !== 'fault', pid), tag + 'Quittieren behebt Störung');
    await pg.click('[data-a="sclose"]');
    // Personal
    await pg.click('.hmi-tab[data-t="staff"]'); const n0 = await pg.evaluate(() => S.staff.length);
    await pg.click('[data-a="hire"][data-role="operator"]'); ok(await pg.evaluate(n => S.staff.length === n + 1, n0), tag + 'Einstellen');
    const sid = await pg.evaluate(() => S.staff[S.staff.length - 1].id), sawid = await pg.evaluate(() => S.machines.find(m => m.type === 'saw').id);
    await pg.waitForTimeout(300); await pg.evaluate(sid => { const s = document.querySelector('select[data-sid="' + sid + '"]'); s.value = String(S.machines.find(m => m.type === 'canteen') ? S.machines.find(m => m.type === 'press').id : ''); s.dispatchEvent(new Event('change', { bubbles: true })); }, sid);
    const pressFull = await pg.evaluate(() => document.querySelector('.hmi-toast').textContent);
    ok(/voll/.test(pressFull), tag + 'Zuweisen auf volle Anlage zeigt Hinweis-Toast: ' + pressFull);
    await pg.evaluate(() => { const s = S.staff[S.staff.length - 1]; Sim.assign(S, s.id, null); }); // Saege-Bediener frei machen
    const op = await pg.evaluate(sawid => { const s = S.staff.find(x => x.assigned === sawid); Sim.assign(S, s.id, null); return s.id; }, sawid); await pg.waitForTimeout(300);
    await pg.evaluate(([sid, sawid]) => { const s = document.querySelector('select[data-sid="' + sid + '"]'); s.value = String(sawid); s.dispatchEvent(new Event('change', { bubbles: true })); }, [sid, sawid]);
    ok(await pg.evaluate(([sid, sawid]) => S.staff.find(s => s.id === sid).assigned === sawid, [sid, sawid]), tag + 'Zuweisen');
    await pg.click('[data-a="fire"][data-sid="' + sid + '"]'); ok(await pg.evaluate(sid => !S.staff.find(s => s.id === sid), sid), tag + 'Entlassen');
    // Aufträge
    await pg.evaluate(() => { if (!S.orders.some(o => !o.accepted)) S.orders.push({ id: 9999, qty: 8, price: 4500, minQ: 55, span: 600, due: 0, accepted: false, exp: S.t + 400 }); }); await pg.click('.hmi-tab[data-t="orders"]'); await pg.waitForTimeout(300);
    await pg.click('[data-a="accept"]'); ok(await pg.evaluate(() => S.orders.some(o => o.accepted)), tag + 'Auftrag annehmen');
    await pg.screenshot({ path: SHOT + vp.n + '-orders2.png' });
    // Labor
    await pg.evaluate(() => { if (!S.batches.length) S.batches.push({ id: 8888, t: 1, q: 80, n: 10, tested: false, testing: 0, ok: null }); S.ctl.autoLab = false; S.batches.forEach(b => { if (b.tested) { b.tested = false; b.ok = null; } b.testing = 0; }); }); await pg.click('.hmi-tab[data-t="lab"]'); await pg.waitForTimeout(300);
    await pg.screenshot({ path: SHOT + vp.n + '-lab2.png' });
    await pg.click('[data-a="test"]'); ok(await pg.evaluate(() => S.batches.some(b => b.testing > 0)), tag + 'Labor Prüfen');
    await pg.click('[data-a="autolab"]'); ok(await pg.evaluate(() => S.ctl.autoLab === true), tag + 'Auto-Prüfung-Schalter');
    // Fließbild antippen
    await pg.click('.hmi-tab[data-t="flow"]'); await pg.waitForTimeout(300);
    const pt = await pg.evaluate(() => { const m = S.machines.find(x => x.type === 'refiner'); const r = HMI._rect(m.id); r.id = m.id; return r; });
    await pg.touchscreen.tap(pt.x, pt.y); await pg.waitForTimeout(300);
    ok(await pg.evaluate(() => document.querySelector('.hmi-sheet.on') && /Refiner/.test(document.querySelector('.hmi-sheet .nm').textContent)), tag + 'Tippen im Fließbild öffnet Anlagen-Detail');
    await pg.click('[data-a="sclose"]');
    ok(errs.length === 0, tag + 'keine JS-Fehler ' + errs.slice(0, 3).join('|'));
    await ctx.close();

    // Ohne besetzte Leitwarte
    const c2 = await br.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, hasTouch: true }), p2 = await c2.newPage(), e2 = [];
    p2.on('pageerror', e => e2.push(String(e)));
    await p2.goto('file://' + tmp); await p2.evaluate(t => { setup(t); HMI.open('flow'); }, savedCold); await p2.waitForTimeout(300);
    await p2.screenshot({ path: SHOT + vp.n + '-cold-flow.png' });
    const rid = await p2.evaluate(() => S.machines.find(m => m.type === 'refiner').id);
    await p2.evaluate(id => HMI.showMachine(id), rid); await p2.waitForTimeout(200);
    ok(await p2.evaluate(() => /Gesperrt/.test(document.querySelector('.hmi-sheet').innerText) && document.querySelector('[data-a="spi"]').disabled && document.querySelector('input[data-a="sprng"]').disabled), tag + 'ohne Leitwarte: Sollwerte gesperrt');
    await p2.screenshot({ path: SHOT + vp.n + '-cold-detail.png' });
    await p2.evaluate(() => { document.querySelector('[data-a="sclose"]').click(); }); await p2.click('.hmi-tab[data-t="staff"]'); await p2.waitForTimeout(200);
    ok(await p2.evaluate(() => /Leitwarte besetzen|Leitwarte bauen/.test(document.querySelector('.hmi-pane').innerText)), tag + 'Hinweis „Leitwarte besetzen“');
    ok(e2.length === 0, tag + 'keine JS-Fehler (kalt) ' + e2.join('|')); await c2.close();
  }
  await br.close(); fs.unlinkSync(tmp); console.log(fails ? fails + ' FEHLER' : 'HMI OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
