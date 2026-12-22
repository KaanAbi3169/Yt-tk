#!/usr/bin/env node
// Erzeugt aus ../index.html ein auslieferbares Verzeichnis pwa/dist/ (PWA + Capacitor-webDir).
// Das Original-index.html wird NICHT veraendert.
// Aufruf: node pwa/build_pwa.js [--out <verzeichnis>]
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1]) : path.join(__dirname, 'dist');
const SRC_HTML = path.join(ROOT, 'index.html');
if (!fs.existsSync(SRC_HTML)) { console.error('index.html fehlt – erst `node build.js` ausfuehren'); process.exit(1); }

const splash = [ // [Pixelbreite, Pixelhoehe, CSS-Breite, CSS-Hoehe, Ratio]
  [1290, 2796, 430, 932, 3], [1179, 2556, 393, 852, 3], [1284, 2778, 428, 926, 3], [1170, 2532, 390, 844, 3],
  [1125, 2436, 375, 812, 3], [1242, 2688, 414, 896, 3], [828, 1792, 414, 896, 2], [750, 1334, 375, 667, 2],
  [2048, 2732, 1024, 1366, 2], [1668, 2388, 834, 1194, 2],
];
const headTags = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  '<link rel="apple-touch-icon" sizes="152x152" href="icons/apple-touch-icon-152.png">',
  '<link rel="apple-touch-icon" sizes="167x167" href="icons/apple-touch-icon-167.png">',
  '<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Lignatherm">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="format-detection" content="telephone=no">',
  ...splash.map(([w, h, cw, ch, r]) =>
    `<link rel="apple-touch-startup-image" media="(device-width:${cw}px) and (device-height:${ch}px) and (-webkit-device-pixel-ratio:${r}) and (orientation:portrait)" href="icons/splash-${w}x${h}.png">`),
].join('\n');
const swReg = `<script>if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(e){console.warn('SW:',e)})})}</script>`;

let html = fs.readFileSync(SRC_HTML, 'utf8');
if (!/<\/head>/i.test(html) || !/<\/body>/i.test(html)) { console.error('index.html hat kein </head>/</body>'); process.exit(1); }
html = html.replace(/<\/head>/i, headTags + '\n</head>');
html = html.replace(/<\/body>/i, swReg + '\n</body>');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.copyFileSync(path.join(__dirname, 'manifest.webmanifest'), path.join(OUT, 'manifest.webmanifest'));
const icons = fs.readdirSync(path.join(__dirname, 'icons')).filter((f) => f.endsWith('.png')).sort();
for (const f of icons) fs.copyFileSync(path.join(__dirname, 'icons', f), path.join(OUT, 'icons', f));

// Precache: Shell + Manifest + Icons (Splash-Bilder nur fuer iOS-Homescreen-Start, nicht noetig fuer Offline-Betrieb)
const precache = ['./', './index.html', './manifest.webmanifest', ...icons.filter((f) => !f.startsWith('splash-')).map((f) => './icons/' + f)];
const h = crypto.createHash('sha256');
for (const f of ['index.html', 'manifest.webmanifest', ...icons.map((f) => 'icons/' + f)]) h.update(fs.readFileSync(path.join(OUT, f)));
h.update(process.env.PWA_BUILD_SALT || ''); // nur fuer Tests (Cache-Versionierung)
const buildId = h.digest('hex').slice(0, 12);
const sw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8')
  .replace('__BUILD_ID__', buildId).replace('__PRECACHE__', JSON.stringify(precache));
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);
console.log(`PWA gebaut: ${OUT}\n  Build-ID ${buildId}, index.html ${(html.length / 1048576).toFixed(2)} MB, ${icons.length} Icons, ${precache.length} Precache-Eintraege`);
