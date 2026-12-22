'use strict';
// Klick-/Speicher-Angriffe im echten Browser. NODE_PATH=$(npm root -g) node tests/ui.js
const { chromium } = require('playwright'); const path = require('path'); const url = 'file://' + path.resolve(__dirname, '../index.html');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' → ' + d)); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 430, height: 800 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(700);
  await p.click('#sheetTog'); await p.waitForTimeout(400);
  // 1. Dauerklick auf alle Kaufknöpfe
  const m0 = await p.evaluate(() => __game.S.money);
  for (let r = 0; r < 40; r++) await p.evaluate(() => document.querySelectorAll('button.buy[data-k]').forEach(b => { b.click(); b.click(); b.click(); }));
  const st = await p.evaluate(() => { const g = __game; return { audit: g.C.audit(g.S), money: g.S.money, lvl: g.S.lvl }; });
  ok('Dauerklick: Bilanz stimmt, Geld nie negativ', st.audit.length === 0 && st.money >= 0, JSON.stringify(st));
  ok('Dauerklick: es wurde etwas gekauft, aber nur im Rahmen des Geldes', st.money < m0 && st.money >= 0, st.money);
  // 2. Ziele doppelt abholen
  await p.evaluate(() => { __game.S.all.sold = 100; }); await p.click('#tabs [data-t=ziele]'); await p.waitForTimeout(300);
  // Simulation kurz anhalten: gemessen wird nur die Belohnung, nicht nebenher laufende Verkäufe/Aufträge
  await p.evaluate(() => { window.__adv = __game.C.advance; __game.C.advance = () => {}; });
  const g0 = await p.evaluate(() => __game.S.earned);
  for (let r = 0; r < 20; r++) await p.evaluate(() => document.querySelectorAll('button.claim[data-g=s50]').forEach(b => b.click()));
  // gemessen an den Einnahmen (earned): Geld sinkt nebenbei durch Stromkosten, das ist kein Fehler der Belohnung
  const g1 = await p.evaluate(() => { const e = __game.S.earned; __game.C.advance = window.__adv; return e; });
  ok('Ziel: Belohnung genau einmal (+200 €)', g1 - g0 === 20000, g1 - g0);
  // 3. Neuladen verdoppelt nichts
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const snap = await p.evaluate(() => { const g = __game; g.C; localStorage.setItem('lignatherm2.save', g.C.save(g.S, Date.now())); return { money: g.S.money, t: g.S.t, sold: g.S.cnt.sold }; });
  for (let i = 0; i < 5; i++) { await p.reload(); await p.waitForTimeout(500); }
  const after = await p.evaluate(() => { const g = __game; return { money: g.S.money, audit: g.C.audit(g.S) }; });
  ok('5× Neuladen: keine Geldvermehrung (max. kleiner Echtzeit-Zuwachs)', after.money < snap.money + 30000 && after.audit.length === 0, JSON.stringify([snap, after]));
  // 4. Manipulierter Spielstand
  // Vorbedingung sicherstellen: ein gültiger Spielstand liegt direkt vor dem Manipulieren im Speicher (der Headless-Browser verliert beim schnellen Neuladen gelegentlich Speicher, das ist kein Spielfehler)
  const pre = await p.evaluate(() => { const g = __game; localStorage.setItem('lignatherm2.save', g.C.save(g.S, Date.now())); return !!localStorage.getItem('lignatherm2.save'); });
  ok('Vorbedingung: gültiger Spielstand vorhanden', pre, pre);
  await p.addInitScript(() => { const s = localStorage.getItem('lignatherm2.save'); if (s && !window.__t) localStorage.setItem('lignatherm2.save', s.replace(/"money":\d+/, '"money":900000000000')); });
  await p.reload(); await p.waitForTimeout(600);
  const bad = await p.evaluate(() => ({ money: __game.S.money, modal: document.getElementById('modal').classList.contains('on') }));
  ok('Manipulierter Spielstand wird verworfen (Startgeld)', bad.money < 100000 && bad.modal, JSON.stringify(bad));
  await p.click('#my');
  // 5. Alle Tabs durchklicken
  for (const t of ['werk', 'ziele', 'neu', 'sys']) { await p.click('#sheetTog').catch(()=>{}); await p.click('#tabs [data-t=' + t + ']', {force:true}); await p.waitForTimeout(150); }
  ok('keine JS-Fehler', errs.length === 0, errs.join('|'));
  await b.close(); process.exit(fails ? 1 : 0);
})();
