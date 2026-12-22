// Erzeugt alle App-Icons und Splash-Bilder per Playwright (SVG -> PNG).
// Aufruf: NODE_PATH=$(npm root -g) node pwa/tools/make_icons.js
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, '..', 'icons');

// Motiv in 1024er-Koordinaten; scale<1 verkleinert es fuer die Maskable-Safe-Zone.
function motif(s) {
  return `<g transform="translate(512 512) scale(${s}) translate(-512 -512)">
  <!-- Rauch -->
  <circle cx="662" cy="236" r="46" fill="#e8edf2" opacity=".95"/>
  <circle cx="722" cy="170" r="36" fill="#e8edf2" opacity=".7"/>
  <circle cx="770" cy="118" r="26" fill="#e8edf2" opacity=".45"/>
  <!-- Schornstein -->
  <rect x="610" y="280" width="104" height="330" fill="#c7782f"/>
  <rect x="598" y="262" width="128" height="38" rx="6" fill="#e39445"/>
  <rect x="610" y="360" width="104" height="22" fill="#1f2a37" opacity=".35"/>
  <rect x="610" y="440" width="104" height="22" fill="#1f2a37" opacity=".35"/>
  <!-- Halle mit Saegezahndach -->
  <path d="M170 780 V470 L330 380 V470 L490 380 V470 L610 400 V780 Z" fill="#f2f4f7"/>
  <path d="M170 470 L330 380 V470 Z M330 470 L490 380 V470 Z" fill="#d5dbe3"/>
  <rect x="610" y="520" width="300" height="260" fill="#e7ebf0"/>
  <rect x="610" y="500" width="300" height="30" fill="#c7782f"/>
  <!-- Fenster + Tor -->
  <rect x="215" y="560" width="70" height="70" rx="8" fill="#1f2a37"/>
  <rect x="335" y="560" width="70" height="70" rx="8" fill="#1f2a37"/>
  <rect x="455" y="560" width="70" height="70" rx="8" fill="#1f2a37"/>
  <rect x="660" y="590" width="130" height="190" rx="10" fill="#c7782f"/>
  <rect x="810" y="590" width="60" height="60" rx="8" fill="#1f2a37"/>
  <!-- Boden + Holzstapel (gruen = Nachhaltigkeit) -->
  <rect x="90" y="780" width="844" height="44" rx="12" fill="#2f9e5b"/>
  <circle cx="800" cy="745" r="32" fill="#2f9e5b"/><circle cx="800" cy="745" r="14" fill="#b9e6cb"/>
  </g>`;
}
function squareSvg(size, s) { // quadratisch, voll deckend, Motiv in 1024er viewBox
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3a4d"/><stop offset="1" stop-color="#1f2a37"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>${motif(s)}</svg>`;
}
function splashSvg(w, h) {
  const m = Math.min(w, h) * 0.34, k = m / 1024;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#1f2a37"/>
  <g transform="translate(${(w - m) / 2} ${h * 0.42 - m / 2}) scale(${k})">${motif(1)}</g>
  <text x="${w / 2}" y="${h * 0.42 + m / 2 + m * 0.2}" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-weight="700" font-size="${m * 0.16}" fill="#f2f4f7">Lignatherm Werk</text>
  </svg>`;
}
const squares = { // Dateiname: [Pixel, Motivskalierung]
  'icon-1024.png': [1024, 1], 'icon-512.png': [512, 1], 'icon-192.png': [192, 1],
  'icon-maskable-512.png': [512, 0.72], 'icon-maskable-192.png': [192, 0.72],
  'apple-touch-icon.png': [180, 1], 'apple-touch-icon-167.png': [167, 1], 'apple-touch-icon-152.png': [152, 1],
  'apple-touch-icon-120.png': [120, 1], 'favicon-32.png': [32, 1],
};
const splashes = [ // [Breite, Hoehe] in Pixeln (Portrait)
  [1290, 2796], [1179, 2556], [1284, 2778], [1170, 2532], [1125, 2436], [1242, 2688], [828, 1792], [750, 1334], [2048, 2732], [1668, 2388],
];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  async function shot(file, w, h, markup) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><body style="margin:0;background:#1f2a37">${markup}</body></html>`);
    await p.screenshot({ path: path.join(OUT, file), omitBackground: false, clip: { x: 0, y: 0, width: w, height: h } });
  }
  for (const [f, [px, s]] of Object.entries(squares)) await shot(f, px, px, squareSvg(px, s));
  for (const [w, h] of splashes) await shot(`splash-${w}x${h}.png`, w, h, splashSvg(w, h));
  await b.close(); console.log('Icons erzeugt in', OUT);
})();
