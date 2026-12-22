'use strict';
// NODE_PATH=$(npm root -g) node tests/browser.js [shotDir]
const { chromium } = require('playwright'); const path = require('path');
const dir = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(1500);
  await p.screenshot({ path: dir + '/a_start.png' });
  // Spiel beschleunigen: Kernzeit vorspulen, Geld geben (nur Test), dann Bild
  await p.evaluate(() => { const g = __game; g.C.advance(g.S, 200, 3000); });
  await p.waitForTimeout(500); await p.screenshot({ path: dir + '/b_run.png' });
  await p.click('#sheetTog'); await p.waitForTimeout(500); await p.screenshot({ path: dir + '/c_sheet.png' });
  await p.click('#sheetTog'); await p.setViewportSize({ width: 1100, height: 650 }); await p.waitForTimeout(700); await p.screenshot({ path: dir + '/d_wide.png' });
  console.log('Fehler:', errs.length ? errs : 'keine');
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
