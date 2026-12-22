'use strict';
// node build.js → index.html (eine Datei, offlinefähig). Nur relative Pfade.
const fs = require('fs'), path = require('path');
const r = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let t = r('src/template.html');
// nur Modelle einbetten, die das Spiel wirklich benutzt (die übrigen liegen für spätere Ausbaustufen bereit)
const USED = ['s_annahme', 's_silos', 's_refiner', 's_form', 's_ship', 's_filter', 's_brennstoff', 'truck_in', 'truck_out', 'bhkw', 'labor', 'tree_a', 'tree_b', 'bush', 'lamp'];
const models = fs.existsSync(path.join(__dirname, 'models')) ? fs.readdirSync(path.join(__dirname, 'models')).filter(f => f.endsWith('.glb') && USED.includes(f.slice(0, -4))).sort() : [];
const md = 'window.MODELDATA={' + models.map(f => JSON.stringify(f.replace('.glb', '')) + ':"' + fs.readFileSync(path.join(__dirname, 'models', f)).toString('base64') + '"').join(',') + '};\n';
const app = md + ['core.js', 'sfx.js', 'art.js', 'plant.js', 'view.js', 'ui.js'].map(f => r('src/' + f)).join('\n');
t = t.replace('/*CSS*/', () => r('src/style.css')).replace('/*THREE*/', () => r('vendor/three.min.js') + '\n' + r('vendor/GLTFLoader.js')).replace('/*APP*/', () => app);
fs.writeFileSync(path.join(__dirname, 'index.html'), t);
console.log(models.length + ' Modelle,', 'index.html', Math.round(t.length / 1024) + ' KB');
