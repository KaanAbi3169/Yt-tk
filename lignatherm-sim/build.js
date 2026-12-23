'use strict';
// node build.js → index.html (eine Datei, offlinefähig).
const fs = require('fs'), path = require('path'); const r = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), ex = f => fs.existsSync(path.join(__dirname, f));
let t = r('src/template.html');
const md = path.join(__dirname, 'models'), models = ex('models') ? fs.readdirSync(md).filter(f => f.endsWith('.glb')).sort() : [];
const data = 'window.MODELDATA={' + models.map(f => JSON.stringify(f.slice(0, -4)) + ':"' + fs.readFileSync(path.join(md, f)).toString('base64') + '"').join(',') + '};\n';
const files = ['sim.js', 'sfx.js', 'world.js', 'hmi.js', 'ui.js'].filter(f => ex('src/' + f));
const css = r('src/style.css') + (ex('src/hmi.css') ? '\n' + r('src/hmi.css') : '');
t = t.replace('/*CSS*/', () => css).replace('/*THREE*/', () => r('vendor/three.min.js') + '\n' + r('vendor/GLTFLoader.js')).replace('/*APP*/', () => data + files.map(f => r('src/' + f)).join('\n'));
fs.writeFileSync(path.join(__dirname, 'index.html'), t); console.log(models.length + ' Modelle,', files.join('+'), '→ index.html', Math.round(t.length / 1024) + ' KB');
