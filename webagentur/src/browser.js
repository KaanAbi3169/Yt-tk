'use strict';
// Optionaler Handy-Test mit echtem Browser (Playwright), falls installiert. Sonst wird er übersprungen.
let pw = null;
function available() { if (pw === null) { try { pw = require('playwright'); } catch { pw = false; } } return !!pw; }

async function mobileProbe(url) {
  if (!available()) return null;
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 15000 });
    return await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 4,
    }));
  } finally { await browser.close(); }
}
module.exports = { available, mobileProbe };
