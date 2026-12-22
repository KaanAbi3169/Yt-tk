'use strict';
// node build.js → index.html (eine Datei, offlinefähig). Nur relative Pfade.
const fs = require('fs'), path = require('path');
const r = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let t = r('src/template.html');
const models = fs.existsSync(path.join(__dirname, 'models')) ? fs.readdirSync(path.join(__dirname, 'models')).filter(f => f.endsWith('.glb')).sort() : [];
const md = 'window.MODELDATA={' + models.map(f => JSON.stringify(f.replace('.glb', '')) + ':"' + fs.readFileSync(path.join(__dirname, 'models', f)).toString('base64') + '"').join(',') + '};\n';
const app = md + ['core.js', 'art.js', 'view.js', 'ui.js'].map(f => r('src/' + f)).join('\n');
t = t.replace('/*CSS*/', () => r('src/style.css')).replace('/*THREE*/', () => r('vendor/three.min.js') + '\n' + r('vendor/GLTFLoader.js')).replace('/*APP*/', () => app);
fs.writeFileSync(path.join(__dirname, 'index.html'), t);
console.log(models.length + ' Modelle,', 'index.html', Math.round(t.length / 1024) + ' KB');
