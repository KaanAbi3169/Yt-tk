'use strict';
// node build.js → index.html (eine Datei, offlinefähig). Nur relative Pfade.
const fs = require('fs'), path = require('path');
const r = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let t = r('src/template.html');
const app = ['core.js', 'art.js', 'view.js', 'ui.js'].map(f => r('src/' + f)).join('\n');
t = t.replace('/*CSS*/', () => r('src/style.css')).replace('/*THREE*/', () => r('vendor/three.min.js')).replace('/*APP*/', () => app);
fs.writeFileSync(path.join(__dirname, 'index.html'), t);
console.log('index.html', Math.round(t.length / 1024) + ' KB');
