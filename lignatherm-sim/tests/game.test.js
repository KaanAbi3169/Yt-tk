'use strict';
// Gesamttest: echte index.html im Hochformat (Handy) und Querformat, Bedienung über die Oberfläche
const { chromium } = require('playwright'); const path = require('path'); const { factory } = require('./factory.js'); const Sim = require('../src/sim.js');
const out = process.env.SHOTS || ''; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  for (const [name, vp] of [['hoch', { width: 390, height: 800 }], ['quer', { width: 844, height: 390 }]]) {
    let p = await b.newPage({ viewport: vp, hasTouch: true }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => !!window.__game && __game.S.machines.length === 0), name + ': Spiel startet leer');
    ok((await p.textContent('#goal')).includes('Hackschnitzel-Annahme'), name + ': erstes Ziel wird angezeigt');
    // Bauen über die Oberfläche
    await p.click('#bar [data-m=build]'); ok(await p.isVisible('#sheet .card'), name + ': Bau-Menü zeigt Anlagen');
    await p.click('#sheet .card[data-t=chip_in]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const g = __game; return g.World.cam ? 1 : 0; }); 
    await p.evaluate(() => { const r = __game.Sim.place(__game.S, 'chip_in', 6, 10, 0); window.__r = r; }); ok(await p.evaluate(() => __r.ok), name + ': Anlage platzierbar');
    // komplette Linie als Spielstand in eine frische Seite laden
    const { S } = factory({ rich: false }); const save = Sim.serialize(S); await p.close();
    const p2 = await b.newPage({ viewport: vp, hasTouch: true }); p2.on('pageerror', e => errs.push(e.message)); p2.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p2.addInitScript(txt => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('lignatherm.sim.v1', txt); sessionStorage.setItem('seeded', '1'); } }, save);
    await p2.goto('file://' + path.resolve(__dirname, '../index.html')); await p2.waitForTimeout(2500); const p1 = p; p = p2;
    ok(await p.evaluate(() => __game.S.machines.length >= 16), name + ': Spielstand geladen (' + (await p.evaluate(() => __game.S.machines.length)) + ' Anlagen)');
    await p.click('#bar [data-m=view]'); await p.evaluate(() => { document.querySelector('#spd [data-s="8"]').click(); }); await p.waitForTimeout(6000);
    const st = await p.evaluate(() => ({ t: Math.round(__game.S.t), press: __game.S.machines.find(m => m.type === 'press').state, audit: __game.Sim.audit(__game.S).length, packs: __game.S.stats.packs }));
    ok(st.audit === 0, name + ': Bilanz ok bei ×8 (' + JSON.stringify(st) + ')');
    if (out) await p.screenshot({ path: out + '/g-' + name + '-welt.png' });
    await p.click('#bar [data-h]'); await p.waitForTimeout(1200); ok(await p.isVisible('#hmi'), name + ': Leitwarte öffnet'); if (out) await p.screenshot({ path: out + '/g-' + name + '-hmi.png' });
    await p.evaluate(() => HMI.close ? HMI.close() : 0); await p.waitForTimeout(300);
    ok(errs.length === 0, name + ': keine JS-Fehler ' + errs.slice(0, 2).join('|')); await p.close();
  }
  await b.close(); console.log(fails ? fails + ' FEHLER' : 'SPIEL OK'); process.exit(fails ? 1 : 0);
})();
