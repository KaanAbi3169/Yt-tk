/* Lignatherm Werk-Simulation – 3D-Welt (Three.js r128): Raster, Bau-/Verbinden-/Abriss-Modus, Maschinen, Förderbild, Personal, LKW, Kamera.
   Liest nur den Spielzustand S – verändert ihn nie (Änderungen laufen über die Callbacks). Global: World */
(function (root) {
'use strict';
const T = root.THREE;
const CELL = 2, GW = 48, GH = 36, SW = GW * CELL, SH = GH * CELL;
const SV = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const World = { mode: 'view', buildType: null, rot: 0, linkKind: 'belt', sel: null, ready: false, modelsReady: false, ghost: { visible: false, ok: false, type: null, gx: 0, gz: 0, rot: 0 }, pr: 1 };
let opts = {}, Sim = null, S = null, parent, canvas, renderer, scene, camera, sun;
const cam = { tx: 48, tz: 36, dist: 120, az: 0, pol: 0.85, taz: 0, fov: 38 };
World.cam = cam;
const protos = {}, phCache = {}, objs = new Map(), seen = new WeakSet();
let time = 0, lastStats = { calls: 0, triangles: 0 }, fpsAvg = 1 / 60, focusT = null;

/* ---------- Hilfen ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const col = h => new T.Color(h).convertSRGBToLinear();
const warn = (...a) => { try { console.warn(...a); } catch (e) {} };
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
let sd = 7; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
const vcMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 });

/* Geometrie-Sammler: viele Teile → ein Mesh (Vertexfarben) */
const UB = new T.BoxGeometry(1, 1, 1), US = new T.SphereGeometry(1, 10, 8), UC = {};
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _n3 = new T.Matrix3(), _p = new T.Vector3();
function GB() { this.p = []; this.n = []; this.c = []; }
GB.prototype.addGeo = function (g, mat, color) {
  g = g.index ? g.toNonIndexed() : g; const pa = g.attributes.position, na = g.attributes.normal; _n3.getNormalMatrix(mat);
  for (let i = 0; i < pa.count; i++) { _p.fromBufferAttribute(pa, i).applyMatrix4(mat); this.p.push(_p.x, _p.y, _p.z); _p.fromBufferAttribute(na, i).applyMatrix3(_n3).normalize(); this.n.push(_p.x, _p.y, _p.z); this.c.push(color.r, color.g, color.b); }
  return this;
};
GB.prototype.box = function (x, y, z, sx, sy, sz, c, ry, rx) { _e.set(rx || 0, ry || 0, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_v.set(x, y + sy / 2, z), _q, _s.set(sx, sy, sz)); return this.addGeo(UB, _m, col(c)); };
GB.prototype.sphere = function (x, y, z, rx, c, ry, rz) { _q.identity(); _m.compose(_v.set(x, y, z), _q, _s.set(rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz)); return this.addGeo(US, _m, col(c)); };
GB.prototype.cyl = function (x, y, z, rb, rt, h, c, seg, ax) {   // y = Unterkante (ax y) bzw. Mittelhöhe (ax x/z)
  const k = rt + '|' + seg; const g = UC[k] || (UC[k] = new T.CylinderGeometry(rt, 1, 1, seg || 14)); _e.set(ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0); _q.setFromEuler(_e);
  _m.compose(_v.set(x, ax ? y : y + h / 2, z), _q, _s.set(rb, h, rb)); return this.addGeo(g, _m, col(c));
};
GB.prototype.prism = function (x, y, z, len, hw, rh, c) { // Satteldach, First entlang x
  const P = [[-len / 2, 0, -hw], [-len / 2, 0, hw], [-len / 2, rh, 0], [len / 2, 0, -hw], [len / 2, 0, hw], [len / 2, rh, 0]], g = new T.BufferGeometry(), a = [];
  [[0, 2, 1], [3, 4, 5], [0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 1, 4], [0, 4, 3]].forEach(t => t.forEach(i => a.push(P[i][0], P[i][1], P[i][2]))); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
  _q.identity(); _m.compose(_v.set(x, y, z), _q, _s.set(1, 1, 1)); return this.addGeo(g, _m, col(c));
};
GB.prototype.build = function () { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
const meshOf = (g, mat, cast, recv) => { const o = new T.Mesh(g, mat || vcMat); o.castShadow = !!cast; o.receiveShadow = recv !== false; return o; };

/* ---------- Platzhalter-Modelle je Maschinentyp ---------- */
const PH = {};
function plinth(b, W, D) { b.box(0, 0, 0, W + 0.1, 0.14, D + 0.1, 0x8d949a); }
function windows(b, n, x0, x1, y, z, h, ax) { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; ax === 'z' ? b.box(z, y, x, 0.06, h, 0.7, 0x2e5f86) : b.box(x, y, z, 0.7, h, 0.06, 0x2e5f86); } }
PH.fuel_in = (b, W, D) => { plinth(b, W, D); b.box(0, .14, -D / 2 + .2, W - .2, 1.6, .3, 0x7d5a3a); b.box(-W / 2 + .2, .14, 0, .3, 1.6, D - .3, 0x7d5a3a); b.box(W / 2 - .2, .14, 0, .3, 1.6, D - .3, 0x7d5a3a);
  for (let i = 0; i < 9; i++) b.cyl(-W / 2 + .9 + (i % 3) * .75 + (i > 5 ? .3 : 0), 0.55 + Math.floor(i / 3) * .5, -.2 + (i % 2) * .15, .27, .27, D - 1.0, i % 2 ? 0x6b4423 : 0x8a5a2e, 8, 'z');
  b.box(W / 2 - .2, .14, 0, 1.0, .7, 1.2, 0x555d66); };
PH.chip_in = (b, W, D) => { plinth(b, W, D); b.box(-.4, .14, -.3, W * .55, 2.2, D * .6, 0x9aa7b0); b.cyl(1.6, .14, 0, 1.0, .5, 1.6, 0xc9a46a, 4); b.box(W / 2 - .6, .14, .1, .8, .9, 1.2, 0x555d66); b.cyl(-W / 2 + 1.0, 1.5, D / 2 - .5, .45, .45, 1.4, 0x6d7b8a, 12, 'x'); };
PH.silo = (b, W, D) => { const r = Math.min(W, D) / 2 * .8; plinth(b, W, D); b.cyl(0, .6, 0, r, r, 6.2, 0xdde3e8, 20); for (let k = 1; k < 5; k++) b.cyl(0, .6 + k * 1.2, 0, r + .05, r + .05, .12, 0xb7c0c8, 20); b.cyl(0, 6.8, 0, r, .15, 1.0, 0xc9372a, 20); b.box(r + .12, .6, 0, .12, 6.2, .3, 0x30353b); for (let k = 0; k < 4; k++) b.box(Math.cos(k * 1.57 + .8) * (r - .2), .14, Math.sin(k * 1.57 + .8) * (r - .2), .25, .6, .25, 0x30353b); };
PH.boiler = (b, W, D) => { plinth(b, W, D); b.box(-.6, .14, -.8, W * .62, 3.4, D * .55, 0xb5523b); b.box(-.6, 3.54, -.8, W * .62 + .2, .25, D * .55 + .2, 0x7a3a2a); b.cyl(-.4, 1.35, D / 2 - 1.0, 1.0, 1.0, W * .55, 0x6d7b8a, 16, 'x'); for (let k = 0; k < 6; k++) b.cyl(W / 2 - 1.1, .14 + k * 1.5, -D / 2 + 1.0, .5 - k * .02, .5 - k * .02, 1.5, k % 2 ? 0xe9ecef : 0xc9372a, 14); b.box(-W / 2 + .6, .14, D / 2 - .9, .8, 1.8, .8, 0x555d66); };
PH.refiner = (b, W, D) => { plinth(b, W, D); b.cyl(-.3, 1.7, 0, 1.15, 1.15, W * .62, 0x3d6fa3, 18, 'x'); b.cyl(-W / 2 + 1.2, 1.7, 0, .75, .75, 1.8, 0x2f4858, 14, 'x'); b.cyl(-W / 2 + 1.3, 2.4, 0, .5, .5, 2.2, 0x6d7b8a, 12); b.box(W / 2 - 1.1, .14, -.4, 1.4, 2.0, 1.4, 0x2f4858); for (const sx of [-1.8, 1.0]) b.box(sx, .14, 0, .35, 1.6, 2.0, 0x8f979e); b.cyl(.6, 2.8, -.2, .5, .5, 1.4, 0xe6edf2, 12); };
PH.dryer = (b, W, D) => { plinth(b, W, D); b.cyl(-W / 2 + 1.0, .14, -.2, .62, .62, 7.2, 0xd9d9d9, 14); b.cyl(0, .14, -.2, .62, .62, 7.2, 0xd9d9d9, 14); b.cyl(-W / 4 + .4, 7.0, -.2, .62, .62, W / 2 - .4, 0xd9d9d9, 14, 'x'); b.cyl(W / 2 - 1.0, 2.8, .2, 1.1, 1.1, 2.4, 0x9fb6c9, 16); b.cyl(W / 2 - 1.0, .14, .2, .2, 1.1, 2.7, 0x9fb6c9, 16); b.box(-.2, .14, D / 2 - .9, 1.4, 1.2, 1.2, 0x30535c); b.box(W / 2 - 1.0, 5.2, .2, .2, 1.4, .2, 0x8f979e); };
PH.glue = (b, W, D) => { plinth(b, W, D); b.box(0, .14, -.3, W - .8, 2.8, D * .5, 0xeef2f5); b.cyl(-.7, .14, D / 2 - .7, .5, .5, 2.2, 0x2b8fe0, 14); b.cyl(.7, .14, D / 2 - .7, .5, .5, 2.2, 0xf2c200, 14); b.box(0, 3.0, -.3, W - .5, .3, .5, 0x6d7b8a); };
PH.former = (b, W, D) => { plinth(b, W, D); b.box(.5, .14, 0, W - 1.4, 1.3, D - .8, 0xe0a030); b.box(.5, 1.44, 0, W - 1.4, .12, D - 1.6, 0x30353b); b.box(-W / 2 + 1.0, .14, 0, 1.6, 3.2, D - .6, 0xcfd6dc); b.box(-W / 2 + 1.0, 3.34, 0, 1.4, .3, D - 1.0, 0x6d7b8a); };
PH.press = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .6, 1.4, D - .6, 0x2b5fa6); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (W / 2 - .8), 1.54, sz * (D / 2 - .8), .55, 4.0, .55, 0x1f4478); b.box(0, 5.5, 0, W - .6, 1.0, D - .6, 0x2b5fa6); b.cyl(-1.1, 6.5, 0, .5, .5, 1.1, 0x9aa3ab, 12); b.cyl(1.1, 6.5, 0, .5, .5, 1.1, 0x9aa3ab, 12); b.box(0, 1.54, 0, W - 1.5, .35, D - 1.5, 0xc9372a); };
PH.saw = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 1.0, D - .4, 0x7a8793); b.box(0, 1.14, -D / 2 + .5, W - .5, .1, .8, 0x30353b); b.box(-W / 2 + .5, 1.14, 0, .3, 1.7, D - .6, 0xf2c200); b.box(W / 2 - .5, 1.14, 0, .3, 1.7, D - .6, 0xf2c200); b.box(0, 2.84, 0, W - .6, .3, D - .6, 0xf2c200); b.cyl(0, 2.0, 0, .8, .8, .08, 0xc9372a, 20, 'z'); };
PH.profiler = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 1.6, D - .4, 0x3aa8a0); b.box(0, 1.74, 0, W - 1.0, .8, D - 1.0, 0x2d7f79); b.cyl(-.5, 2.8, 0, .4, .4, .8, 0xcfd6dc, 12, 'z'); b.cyl(.5, 2.8, 0, .4, .4, .8, 0xcfd6dc, 12, 'z'); };
PH.packer = (b, W, D) => { plinth(b, W, D); b.box(-.3, .14, -.2, W * .55, 2.0, D * .6, 0x8b6bb8); b.box(-.3, 2.14, -.2, W * .55 + .2, .2, D * .6 + .2, 0x5f4a85); b.box(W / 2 - .9, .14, .3, 1.1, .2, 1.1, 0xb88a52); for (let k = 0; k < 3; k++) b.box(W / 2 - .9, .34 + k * .45, .3, 1.0, .42, .9, 0xf2f6f8); };
PH.warehouse = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 3.8, D - .4, 0xe8d9b5); b.prism(0, 3.94, 0, W - .1, (D - .4) / 2 + .2, 1.8, 0x9aa4ad); b.box(0, .14, D / 2 - .18, 2.6, 2.6, .12, 0x555d66); b.box(0, 3.0, D / 2 - .16, 3.2, .5, .1, 0xc9372a); for (let k = 0; k < 3; k++) b.box(-W / 2 + .7 + k * 1.2, .14, D / 2 + .2, 1.0, .12, .9, 0xb88a52); };
PH.filter = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .6, 3.0, D - .6, 0x9aa3ab); for (const sx of [-.55, .55]) for (const sz of [-.55, .55]) b.cyl(sx, 3.14, sz, .15, .45, .9, 0x6d7b8a, 4); b.cyl(0, 3.14, 0, .4, .4, 4.8, 0xe9ecef, 14); b.cyl(0, 7.4, 0, .43, .43, .5, 0xc9372a, 14); };
PH.lab = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 3.2, D - .4, 0xf4f7f8); b.box(0, 3.34, 0, W - .2, .25, D - .2, 0x2b8fe0); windows(b, 2, -W / 2 + .6, W / 2 - .6, 1.2, D / 2 - .18, 1.1); windows(b, 2, -D / 2 + .6, D / 2 - .6, 1.2, W / 2 - .18, 1.1, 'z'); b.box(W / 2 - 1.1, 3.59, -D / 2 + 1.0, .7, .8, .7, 0xcfd6dc); b.cyl(-.8, 3.6, -.8, .3, .1, .9, 0x7ad0c9, 10); };
PH.control = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 3.4, D - .4, 0xcfd8e0); b.box(0, 1.1, D / 2 - .15, W - .7, 1.4, .12, 0x4aa3d9); b.box(0, 3.54, 0, W - .2, .25, D - .2, 0xf2c200); b.cyl(.8, 3.8, -.6, .08, .08, 1.8, 0x30353b, 6); b.sphere(.8, 5.5, -.6, .55, 0xe9ecef, .25, .55); };
PH.canteen = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 2.8, D - .4, 0xf2c889); b.box(0, 2.94, 0, W + .3, .3, D + .3, 0xc9372a); windows(b, 2, -W / 2 + .6, W / 2 - .6, 1.0, D / 2 - .18, 1.0); b.box(0, 2.0, D / 2 + .3, W - .6, .12, .8, 0xc9372a); };
PH.generic = (b, W, D) => { plinth(b, W, D); b.box(0, .14, 0, W - .4, 2.4, D - .4, 0xa9b4bd); };
const SMOKE = { boiler: [(W, D) => [W / 2 - 1.1, 11.5, -D / 2 + 1.0], 0x4a4f55], refiner: [(W, D) => [-W / 2 + 1.3, 5.0, 0], 0xffffff], dryer: [(W, D) => [W / 2 - 1.0, 5.4, .2], 0xffffff], press: [(W, D) => [0, 7.6, 0], 0xffffff] };
const NAMEC = { fuel_in: 0x8a5a2e, chip_in: 0xc9a46a, silo: 0x6d7b8a };
function placeholder(type) {
  if (phCache[type]) return phCache[type]; const dm = Sim.TYPES[type] ? Sim.dims(type, 0) : [2, 2], W = dm[0] * CELL - .3, D = dm[1] * CELL - .3, b = new GB(); (PH[type] || PH.generic)(b, W, D);
  const g = b.build(), r = { geo: g, h: g.boundingBox.max.y, smoke: SMOKE[type] ? { p: SMOKE[type][0](W, D), c: SMOKE[type][1] } : null }; return (phCache[type] = r);
}

/* ---------- GLB-Modelle ---------- */
const ANIM = {
  fuel_in: [{ n: 'belt', a: 'slide', dir: [0, 0, -1], pitch: .65 }], chip_in: [{ n: 'belt', a: 'slide', dir: [0, 0, -1], pitch: .65 }], boiler: [{ n: 'fan', a: 'rotate', axis: [0, 0, -1], rpm: 200 }], refiner: [{ n: 'flywheel', a: 'rotate', axis: [0, 0, -1], rpm: 90 }], dryer: [{ n: 'fan', a: 'rotate', axis: [0, 0, -1], rpm: 200 }],
  former: [{ n: 'belt', a: 'slide', dir: [1, 0, 0], pitch: .6 }, { n: 'rollT2', a: 'rotate', axis: [0, 0, -1], rpm: 40 }, { n: 'rollB2', a: 'rotate', axis: [0, 0, -1], rpm: 40 }, { n: 'rollT3', a: 'rotate', axis: [0, 0, -1], rpm: 40 }, { n: 'rollB3', a: 'rotate', axis: [0, 0, -1], rpm: 40 }],
  press: [{ n: 'belt', a: 'slide', dir: [1, 0, 0], pitch: .675 }, { n: 'ram', a: 'bob', axis: [0, 1, 0], amp: .25, period: 3 }], saw: [{ n: 'blade', a: 'rotate', axis: [0, 0, -1], rpm: 600 }],
  profiler: [{ n: 'belt', a: 'slide', dir: [1, 0, 0], pitch: .52 }, { n: 'cutterS-2', a: 'rotate', axis: [0, 1, 0], rpm: 500 }, { n: 'cutterN-2', a: 'rotate', axis: [0, 1, 0], rpm: 500 }, { n: 'cutterS2', a: 'rotate', axis: [0, 1, 0], rpm: 500 }, { n: 'cutterN2', a: 'rotate', axis: [0, 1, 0], rpm: 500 }],
  packer: [{ n: 'arm', a: 'swing', axis: [0, 1, 0], deg: 55, period: 6 }], filter: [{ n: 'fan', a: 'rotate', axis: [0, 0, -1], rpm: 220 }], lab: [{ n: 'fan', a: 'rotate', axis: [0, 1, 0], rpm: 120 }],
  worker: [{ n: 'legL', a: 'swing', axis: [1, 0, 0], deg: 28 }, { n: 'armL', a: 'swing', axis: [1, 0, 0], deg: 25 }, { n: 'legR', a: 'swing', axis: [1, 0, 0], deg: 28 }, { n: 'armR', a: 'swing', axis: [1, 0, 0], deg: 25 }] };
const vcDull = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .05 }), vcMetal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .3 });
function makeProto(sceneRoot, type) {
  sceneRoot.updateMatrixWorld(true); const groups = new Map(), anims = ANIM[type] || [], animByName = {}; anims.forEach(a => { animByName[a.n] = a; }); const apart = new Map(); let any = false;
  sceneRoot.traverse(o => { if (!o.isMesh || !o.geometry || o.isSkinnedMesh) return; const ms = [].concat(o.material); ms.forEach(m => { if (m && m.metalness > 0.3) m.metalness = 0.3; });
    let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals();
    let mat = ms[0]; if (!mat) return; any = true; let an = null, pv = null;
    if (!mat.map && !mat.transparent && mat.color && (!mat.emissive || mat.emissive.getHex() === 0) && !mat.alphaMap) { const n = g.attributes.position.count, ca = new Float32Array(n * 3); for (let k = 0; k < n; k++) { ca[k * 3] = mat.color.r; ca[k * 3 + 1] = mat.color.g; ca[k * 3 + 2] = mat.color.b; } g.setAttribute('color', new T.BufferAttribute(ca, 3)); mat = mat.metalness > .15 ? vcMetal : vcDull; } for (let q = o; q && q !== sceneRoot; q = q.parent) if (animByName[q.name]) { an = animByName[q.name]; pv = q; break; }
    if (an) { const pw = new T.Vector3().setFromMatrixPosition(pv.matrixWorld); g.translate(-pw.x, -pw.y, -pw.z); const k = an.n + '|' + mat.uuid; let ap = apart.get(k); if (!ap) apart.set(k, ap = { an, mat, pivot: [pw.x, pw.y, pw.z], gs: [] }); ap.gs.push(g); return; }
    let gr = groups.get(mat.uuid); if (!gr) groups.set(mat.uuid, gr = { mat, gs: [] }); gr.gs.push(g); });
  if (!any) throw new Error('leer');
  const merge = gs => { let n = 0; gs.forEach(g => { n += g.attributes.position.count; }); const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = gs[0].attributes.color ? new Float32Array(n * 3) : null; let k = 0;
    gs.forEach(g => { const c = g.attributes.position.count; P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, k * 2); if (C) C.set(g.attributes.color.array, k * 3); k += c; g.dispose(); });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setAttribute('uv', new T.BufferAttribute(U, 2)); if (C) geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.computeBoundingBox(); return geo; };
  const parts = [], aparts = [], box = new T.Box3();
  groups.forEach(gr => { const geo = merge(gr.gs); box.union(geo.boundingBox); parts.push({ geo, mat: gr.mat }); });
  apart.forEach(ap => { const geo = merge(ap.gs), bb = geo.boundingBox.clone().translate(new T.Vector3(...ap.pivot)); box.union(bb); aparts.push({ geo, mat: ap.mat, pivot: ap.pivot, an: ap.an }); });
  return { parts, aparts, box };
}
function loadModels(cb) {
  const data = root.MODELDATA || {}, names = Object.keys(data); if (!names.length || !T.GLTFLoader) { World.modelsReady = true; return cb && cb(0); }
  let left = names.length, ok = 0; const ld = new T.GLTFLoader(); const done = () => { if (--left === 0) { World.modelsReady = true; cb && cb(ok); } };
  names.forEach(n => { try { const bin = atob(data[n]), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    ld.parse(u.buffer, '', gl => { try { protos[n] = makeProto(gl.scene, n); ok++; } catch (e) { warn('Modell leer', n, e); } done(); }, err => { warn('Modell fehlgeschlagen', n, err); done(); }); } catch (e) { warn('Modell defekt', n, e); done(); } });
}
// Modellgruppe (Footprint-Mitte = Ursprung, unrotiert) für Typ; ghost = durchscheinendes Material
function modelGroup(type, ghostMat) {
  const g = new T.Group(), dm = Sim.dims(type, 0), W = dm[0] * CELL, D = dm[1] * CELL, pr = protos[type]; let h;
  if (pr) { const b = pr.box, sx = b.max.x - b.min.x, sz = b.max.z - b.min.z, sc = Math.min(1, W * 1.12 / Math.max(sx, 1e-3), D * 1.12 / Math.max(sz, 1e-3)); const grp = new T.Group(); grp.scale.setScalar(sc); if (Math.abs(b.min.y) > 0.05) grp.position.y = -b.min.y * sc;
    pr.parts.forEach(p => grp.add(meshOf(p.geo, ghostMat || p.mat, !ghostMat, !ghostMat))); const am = []; pr.aparts.forEach(p => { const me = meshOf(p.geo, ghostMat || p.mat, !ghostMat, !ghostMat); me.position.set(p.pivot[0], p.pivot[1], p.pivot[2]); me.userData.an = p.an; me.userData.p0 = me.position.clone(); grp.add(me); am.push(me); }); g.userData.anim = am; g.add(grp); h = b.max.y * sc; g.userData.smoke = { p: [0, h * 0.95, 0], c: 0xffffff }; if (SMOKE[type]) { const sp = SMOKE[type][0](W - .3, D - .3); g.userData.smoke = { p: [sp[0] * .5, h * .97, sp[2] * .5], c: SMOKE[type][1] }; } }
  else { const ph = placeholder(type); g.add(meshOf(ph.geo, ghostMat || vcMat, !ghostMat, !ghostMat)); h = ph.h; g.userData.smoke = ph.smoke; }
  g.userData.h = h; g.userData.placeholder = !pr; return g;
}

/* ---------- Wegsuche (Dijkstra mit Kurvenstrafe) ---------- */
function findPath(start, startDir, goalFn, costFn, turnCost) {
  const NS = GW * GH * 5, dist = new Float32Array(NS).fill(1e9), par = new Int32Array(NS).fill(-1), D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]], heap = [];
  const push = (c, i) => { heap.push([c, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } } return top; };
  (Array.isArray(start[0]) ? start : [start]).forEach(st0 => { const si = (st0[1] * GW + st0[0]) * 5 + (startDir < 0 ? 4 : startDir); dist[si] = 0; push(0, si); });
  while (heap.length) { const [c, i] = pop(); if (c > dist[i]) continue; const d = i % 5, cell = (i - d) / 5, x = cell % GW, z = (cell - x) / GW;
    if (goalFn(x, z)) { const p = []; let k = i; while (k >= 0) { const dd = k % 5, cc = (k - dd) / 5; p.unshift([cc % GW, Math.floor(cc / GW)]); k = par[k]; } return p; }
    for (let nd = 0; nd < 4; nd++) { if (d < 4 && nd === (d + 2) % 4) continue; const nx = x + D4[nd][0], nz = z + D4[nd][1]; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue; const cc = costFn(nx, nz); if (cc < 0) continue;
      const nc = c + 1 + cc + (d < 4 && nd !== d ? turnCost : 0), ni = (nz * GW + nx) * 5 + nd; if (nc < dist[ni]) { dist[ni] = nc; par[ni] = i; push(nc, ni); } } }
  return null;
}
const ckey = (x, z) => z * GW + x;
World.findPath = findPath;
function freeCostFn() { const occ = Sim.occupancy(S); return (x, z) => occ.has(ckey(x, z)) ? -1 : 0; }
// Weg zwischen Ausgang a (Port pa) und Eingang b (Port pb) – Zellenliste für Sim.connect oder null
World.routeSteam = function (aId, bId) {
  const a = S.machines.find(m => m.id === aId), b = S.machines.find(m => m.id === bId); if (!a || !b || !Sim.steamStarts) return null; const sa = Sim.steamStarts(S, a), sb = new Set(Sim.steamStarts(S, b).map(c => ckey(c[0], c[1]))); if (!sa.length || !sb.size) return null;
  return findPath(sa, -1, (x, z) => sb.has(ckey(x, z)), freeCostFn(), 3);
};
World.route = function (aId, pa, bId, pb) {
  const a = S.machines.find(m => m.id === aId), b = S.machines.find(m => m.id === bId); if (!a || !b) return null;
  const A = Sim.portsOf(a)[pa], B = Sim.portsOf(b)[pb]; if (!A || !B) return null; const cf = freeCostFn(), s = A.out, t = B.out;
  if (cf(s[0], s[1]) < 0 || cf(t[0], t[1]) < 0 || s[0] < 0 || t[0] < 0 || s[0] >= GW || t[0] >= GW || s[1] < 0 || t[1] < 0 || s[1] >= GH || t[1] >= GH) return null;
  return findPath(s, -1, (x, z) => x === t[0] && z === t[1], cf, 3);
};

/* ---------- Szene aufbauen ---------- */
const skyDefs = { top: '#6fb2e8', mid: '#bfe0f3', low: '#e8f2f6' };
function buildScene() {
  scene = new T.Scene(); scene.fog = new T.Fog(0xd8e9f1, 230, 520);
  scene.background = canvasTex(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, skyDefs.top); gr.addColorStop(.55, skyDefs.mid); gr.addColorStop(1, skyDefs.low); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  camera = new T.PerspectiveCamera(cam.fov, 1, 2, 1200);
  scene.add(new T.HemisphereLight(0xe3f0ff, 0x8a9a6a, 0.82));
  sun = new T.DirectionalLight(0xfff1d6, 0.95); sun.position.set(48 - 46, 100, 36 + 54); sun.target.position.set(48, 0, 36); scene.add(sun.target); scene.add(sun);
  sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -78; sc.right = 78; sc.top = 62; sc.bottom = -62; sc.near = 20; sc.far = 260; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  // Boden
  const grass = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#74a84f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = rnd(); g.fillStyle = v < .33 ? 'rgba(40,90,30,.25)' : v < .66 ? 'rgba(160,210,100,.25)' : 'rgba(90,140,50,.22)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); } }, [160, 160]) }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(48, 0, 36); grass.receiveShadow = true; scene.add(grass);
  const gravel = new T.Mesh(new T.PlaneGeometry(SW + 14, SH + 14), new T.MeshStandardMaterial({ roughness: 1, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a9488'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { g.fillStyle = 'rgba(' + (rnd() < .5 ? '0,0,0,' : '255,255,255,') + rnd() * .35 + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } }, [28, 22]) }));
  gravel.rotation.x = -Math.PI / 2; gravel.position.set(48, 0.02, 36); gravel.receiveShadow = true; scene.add(gravel);
  const conc = new T.Mesh(new T.PlaneGeometry(SW, SH), new T.MeshStandardMaterial({ roughness: .95, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c3c5c6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(' + (rnd() < .5 ? '0,0,0,' : '255,255,255,') + rnd() * .09 + ')'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); } g.strokeStyle = 'rgba(70,75,80,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, [16, 12]) }));
  conc.rotation.x = -Math.PI / 2; conc.position.set(48, 0.04, 36); conc.receiveShadow = true; scene.add(conc);
  // Raster (nur im Bau-Modus)
  World.gridMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, map: canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(40,60,80,.55)'; g.lineWidth = 1.2; g.strokeRect(2, 2, w - 4, h - 4); }, [GW, GH]) });
  const grid = new T.Mesh(new T.PlaneGeometry(SW, SH), World.gridMat); grid.rotation.x = -Math.PI / 2; grid.position.set(48, 0.07, 36); grid.visible = false; grid.renderOrder = 2; scene.add(grid); World.grid = grid;
  // Straße + Einfahrt
  const rtex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#3f444b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(' + (rnd() < .5 ? '0,0,0,' : '255,255,255,') + rnd() * .2 + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } g.fillStyle = '#e9ecef'; g.fillRect(0, 6, w, 5); g.fillRect(0, h - 11, w, 5); g.fillStyle = '#f2c200'; for (let x = 0; x < w; x += 64) g.fillRect(x, h / 2 - 2, 36, 4); }, [46, 1]);
  const road = new T.Mesh(new T.PlaneGeometry(1400 / 4.7, 12), new T.MeshStandardMaterial({ map: rtex, roughness: .95 })); road.rotation.x = -Math.PI / 2; road.position.set(48, 0.05, 81); road.receiveShadow = true; scene.add(road);
  const drv = new T.Mesh(new T.PlaneGeometry(10, 4), new T.MeshStandardMaterial({ color: col(0x474c53), roughness: .95 })); drv.rotation.x = -Math.PI / 2; drv.position.set(8, 0.06, 74); drv.receiveShadow = true; scene.add(drv);
  const sb = new GB(); // Zaun, Torpfosten, Schild
  const post = (x, z) => { sb.box(x, 0, z, .16, 1.9, .16, 0x4b535b); };
  const fenceLine = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4)), ang = Math.atan2(x1 - x0, z1 - z0); for (let k = 0; k <= n; k++) post(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n); sb.box((x0 + x1) / 2, 1.55, (z0 + z1) / 2, .05, .06, L, 0x9aa3ab, ang - Math.PI / 2 + Math.PI / 2 * 0).p; sb.box((x0 + x1) / 2, .55, (z0 + z1) / 2, .05, .06, L, 0x9aa3ab, 0); };
  // Zaunstücke (Boxen entlang der Achse – Achsparallel, daher ohne Drehung)
  const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4)); for (let k = 0; k <= n; k++) post(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hz = Math.abs(z1 - z0) > Math.abs(x1 - x0); [1.6, .6].forEach(y => hz ? sb.box(cx, y, cz, .06, .07, L, 0xaab3ba) : sb.box(cx, y, cz, L, .07, .06, 0xaab3ba)); hz ? sb.box(cx, .3, cz, .03, 1.3, L, 0x7b858d) : sb.box(cx, .3, cz, L, 1.3, .03, 0x7b858d); };
  void fenceLine; rail(-.5, -.5, 96.5, -.5); rail(-.5, -.5, -.5, 72.5); rail(96.5, -.5, 96.5, 72.5); rail(-.5, 72.5, 3, 72.5); rail(13, 72.5, 96.5, 72.5);
  sb.box(3, 0, 72.5, .5, 3.2, .5, 0xc9372a); sb.box(13, 0, 72.5, .5, 3.2, .5, 0xc9372a); sb.box(8, 3.2, 72.5, 10.5, .25, .4, 0xc9372a);
  scene.add(meshOf(sb.build(), vcMat, false, false));
  const sign = new T.Mesh(new T.PlaneGeometry(9, 2.2), new T.MeshBasicMaterial({ transparent: true, map: canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#1f6f4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 66px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LIGNATHERM', w / 2, h / 2 + 4); g.strokeStyle = '#f2c200'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); }) })); sign.position.set(8, 4.6, 72.8); scene.add(sign);
  // Bäume, Büsche, Hügel
  const tb = new GB(), leaf = [0x2f6b3a, 0x3d8044, 0x4f9150, 0x2a5e35, 0x5a9a4a];
  for (let k = 0; k < 140; k++) { const x = -60 + rnd() * 216, z = -70 + rnd() * 190; if (x > -12 && x < 108 && z > -12 && z < 90) continue; if (z > 72 && z < 92 && x > -80 && x < 170) continue; const h = 3 + rnd() * 3.5, c = leaf[k % 5];
    tb.cyl(x, 0, z, .3, .22, h * .5, 0x6b4a2b, 6); if (k % 3 === 0) tb.sphere(x, h * .6 + 1, z, 1.5 + rnd(), c, 1.3); else for (let q = 0; q < 3; q++) tb.cyl(x, h * .3 + q * h * .2, z, 1.8 - q * .45, 0, h * .5, c, 8); }
  for (let k = 0; k < 60; k++) { const x = -8 + rnd() * 112, z = -4 - rnd() * 3; tb.sphere(x, .4, z, .6 + rnd() * .5, leaf[k % 5], .8); }
  scene.add(meshOf(tb.build(), vcMat, true, false));
  const hb = new GB(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, R = 380 + rnd() * 60, r = 70 + rnd() * 70; hb.sphere(48 + Math.cos(a) * R, -r * .55, 36 + Math.sin(a) * R, r, k % 2 ? 0x6b9a5a : 0x7aa862, .55, 1); }
  scene.add(meshOf(hb.build(), vcMat, false, false));
  buildTextures();
  // Maschinen-/Link-/Item-Wurzeln
  World.mRoot = new T.Group(); scene.add(World.mRoot);
  buildLinkMeshes(); buildItems(); buildStaffMeshes(); buildOverlay();
}

/* ---------- Texturen für Lampen/Rauch ---------- */
const TX = {};
function buildTextures() {
  const lamp = c => canvasTex(128, 128, (g, w, h) => { const gl = g.createRadialGradient(64, 64, 20, 64, 64, 62); gl.addColorStop(0, c + 'aa'); gl.addColorStop(1, c + '00'); g.fillStyle = gl; g.fillRect(0, 0, w, h); g.fillStyle = '#20262c'; g.beginPath(); g.arc(64, 64, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 29, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(64, 64, 25, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(56, 54, 10, 6, -.6, 0, 7); g.fill(); });
  TX.green = lamp('#2ecc71'); TX.yellow = lamp('#f5c518'); TX.red = lamp('#e74c3c'); TX.grey = lamp('#9aa3ab');
  TX.puff = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TX.hi = canvasTex(128, 128, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); });
}
const LAMP = { run: 'green', starting: 'yellow', starved: 'yellow', blocked: 'yellow', nosteam: 'yellow', nostaff: 'yellow', fault: 'red', off: 'grey' };
const STXT = { run: 'läuft', off: 'aus', starting: 'fährt an', starved: 'wartet auf Material', blocked: 'Ausgang voll', fault: 'STÖRUNG', nosteam: 'zu wenig Dampf', nostaff: 'unbesetzt' };

/* ---------- Maschinen ---------- */
function footprint(m) { const [w, d] = Sim.dims(m.type, m.rot); return { w, d, cx: (m.gx + w / 2) * CELL, cz: (m.gz + d / 2) * CELL }; }
function nameSprite(text, sub, w, bg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = sub ? 144 : 96; const g = c.getContext('2d'); g.fillStyle = bg || 'rgba(24,32,40,.88)'; const r = 18; g.beginPath(); g.moveTo(r, 4); g.arcTo(c.width - 4, 4, c.width - 4, c.height - 4, r); g.arcTo(c.width - 4, c.height - 4, 4, c.height - 4, r); g.arcTo(4, c.height - 4, 4, 4, r); g.arcTo(4, 4, c.width - 4, 4, r); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 44px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, sub ? 40 : 48); if (sub) { g.fillStyle = '#ffd86b'; g.font = '36px system-ui,sans-serif'; g.fillText(sub, 256, 100); }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
}
function makeMachine(m) {
  const t = Sim.TYPES[m.type]; if (!t) return null; const f = footprint(m), o = { id: m.id, type: m.type, sig: sigOf(m), g: new T.Group(), puffs: [], state: null, born: time, base: 0 };
  o.g.position.set(f.cx, 0, f.cz); o.g.userData.mid = m.id; o.model = modelGroup(m.type); o.model.rotation.y = -m.rot * Math.PI / 2; o.model.userData.mid = m.id; o.g.add(o.model); o.h = o.model.userData.h || 3;
  o.lamp = new T.Sprite(new T.SpriteMaterial({ map: TX.grey, depthTest: false, depthWrite: false, transparent: true })); o.lamp.renderOrder = 10; o.lamp.position.set(0, o.h + 1.6, 0); o.lamp.userData.mid = m.id; o.g.add(o.lamp);
  if (o.model.userData.placeholder) { o.nm = new T.Sprite(new T.SpriteMaterial({ map: nameSprite(t.name, null), depthTest: false, transparent: true })); o.nm.scale.set(7, 1.3, 1); o.nm.position.set(0, o.h + .5, 0); o.nm.renderOrder = 9; o.g.add(o.nm); }
  const sm = o.model.userData.smoke; if (sm) { o.smoke = sm; for (let i = 0; i < 4; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: TX.puff, color: sm.c, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData.ph = i / 4; scene.add(s); o.puffs.push(s); } }
  World.mRoot.add(o.g); return o;
}
function sigOf(m) { return m.type + ':' + m.gx + ':' + m.gz + ':' + m.rot; }
function disposeMachine(o) { World.mRoot.remove(o.g); o.puffs.forEach(p => { scene.remove(p); p.material.dispose(); }); o.lamp.material.dispose(); if (o.nm) { o.nm.material.map.dispose(); o.nm.material.dispose(); } }
function syncMachines() {
  const ids = new Set(); const needNew = World._rebuildModels; World._rebuildModels = false;
  for (const m of S.machines) { ids.add(m.id); let o = objs.get(m.id); if (o && (o.sig !== sigOf(m) || needNew)) { disposeMachine(o); objs.delete(m.id); o = null; if (!needNew) fx('dust', footprint(m).cx, 0.3, footprint(m).cz, 3); }
    if (!o) { o = makeMachine(m); if (!o) continue; objs.set(m.id, o); o.born = World._initial ? -9 : time; } }
  for (const [id, o] of objs) if (!ids.has(id)) { disposeMachine(o); objs.delete(id); if (World.sel === id) World.sel = null; }
  World._initial = false;
}
const AX = new T.Vector3();
function updateMachines(dt) {
  const ls = clamp(cam.dist * 0.03, 1.3, 5);
  for (const m of S.machines) { const o = objs.get(m.id); if (!o) continue; const st = m.state || 'off';
    if (o.state !== st) { o.state = st; o.lamp.material.map = TX[LAMP[st] || 'grey']; o.lamp.material.needsUpdate = true; }
    const blink = st === 'fault' ? (Math.sin(time * 9) > 0 ? 1 : .35) : st === 'starting' ? (Math.sin(time * 5) > 0 ? 1 : .55) : 1; o.lamp.material.opacity = blink;
    o.lamp.scale.set(ls, ls, 1); o.lamp.position.y = o.h + 1.4 + ls * .4 + Math.sin(time * 2 + m.id) * .12;
    if (o.nm) { o.nm.position.y = o.h + .4; const k = clamp(cam.dist / 60, .8, 2.4); o.nm.scale.set(7 * k * .6, 1.3 * k * .6, 1); }
    const an = o.model.userData.anim; if (an && an.length) { if (st === 'run') o.at = (o.at || 0) + dt; const at = o.at || 0;
      for (const me of an) { const a = me.userData.an, p0 = me.userData.p0; if (a.a === 'rotate') me.rotation.set(0, 0, 0), me.rotateOnAxis(AX.set(a.axis[0], a.axis[1], a.axis[2]).normalize(), at * a.rpm / 60 * Math.PI * 2 % (Math.PI * 2));
        else if (a.a === 'slide') { const off = (at * .8) % a.pitch; me.position.set(p0.x + a.dir[0] * off, p0.y + a.dir[1] * off, p0.z + a.dir[2] * off); }
        else if (a.a === 'bob') { const v = Math.sin(at * Math.PI * 2 / (a.period || 3)) * a.amp; me.position.set(p0.x + a.axis[0] * v, p0.y + a.axis[1] * v, p0.z + a.axis[2] * v); }
        else if (a.a === 'swing') { me.rotation.set(0, 0, 0); me.rotateOnAxis(AX.set(a.axis[0], a.axis[1], a.axis[2]).normalize(), Math.sin(at * Math.PI * 2 / (a.period || 6)) * a.deg * Math.PI / 180); } } }
    const age = time - o.born; let sc = 1; if (age < .5) { const u = age / .5; sc = 1 + (1 - u) * (-.6) + Math.sin(u * Math.PI) * .12; } o.g.scale.setScalar(Math.max(.05, sc));
    const run = st === 'run' && o.smoke; o.puffs.forEach(p => { if (!run) { if (p.visible) { p.visible = false; } return; } const u = (time * .22 + p.userData.ph) % 1, f = footprint(m); const lp = o.smoke.p, c = Math.cos(-m.rot * Math.PI / 2), s2 = Math.sin(-m.rot * Math.PI / 2); // lokale Rauchquelle in Weltkoordinaten (Drehung um y)
      const wx = f.cx + lp[0] * c + lp[2] * s2, wz = f.cz - lp[0] * s2 + lp[2] * c; p.visible = true; p.position.set(wx + u * 3.0, lp[1] + u * 5.5, wz + u * 1.2); const z = .9 + u * 3.2; p.scale.set(z, z, 1); p.material.opacity = .62 * (1 - u) * Math.min(1, u * 6); }); }
}

/* ---------- Verbindungen (Geometrie) ---------- */
const LK = { belt: { c: 0xf2a900, y: .42 }, plate: { c: 0x7d8a99, y: .6 }, pipe: { c: 0xe8f1f6, y: .94 }, steam: { c: 0xffffff, y: 1.7 } };
let linkMeshes = {}, linkSig = '', linkData = new Map(), cellLink = new Map();
function buildLinkMeshes() { ['belt', 'plate', 'pipe', 'steam'].forEach(k => { const mat = k === 'pipe' ? new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .1, transparent: true, opacity: .45, depthWrite: false }) : vcMat; const m = new T.Mesh(new T.BufferGeometry(), mat); m.frustumCulled = false; m.castShadow = k !== 'pipe'; m.receiveShadow = true; scene.add(m); linkMeshes[k] = m; }); }
function linkPts(l) {
  const a = S.machines.find(m => m.id === l.from), b = S.machines.find(m => m.id === l.to); if (!a || !b) return null; const pa = Sim.portsOf(a)[l.fromPort], pb = Sim.portsOf(b)[l.toPort]; if (!pa || !pb) return null; const cc = c => [c[0] * CELL + 1, c[1] * CELL + 1], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const pts = [mid(cc(pa.cell), cc(pa.out))]; l.path.forEach(c => pts.push(cc(c))); pts.push(mid(cc(pb.cell), cc(pb.out))); return pts;
}
function syncLinks() {
  let h = S.links.length * 7919; for (const l of S.links) h = (h * 31 + l.id * 17 + l.path.length + l.from * 3 + l.to) | 0; const sig = h + ':' + S.machines.length + ':' + S.machines.reduce((a, m) => (a * 31 + m.gx * 7 + m.gz + m.rot + m.id) | 0, 0); if (sig === linkSig) return; linkSig = sig;
  const gbs = { belt: new GB(), plate: new GB(), pipe: new GB(), steam: new GB() }; linkData.clear(); cellLink.clear();
  for (const l of S.links) { const pts = linkPts(l); if (!pts) continue; const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); linkData.set(l.id, { pts, cum }); l.path.forEach(c => cellLink.set(ckey(c[0], c[1]), l.id)); const g = gbs[l.kind]; if (g) drawLink(g, l.kind, pts); }
  for (const k in gbs) { const m = linkMeshes[k]; m.geometry.dispose(); m.geometry = gbs[k].p.length ? gbs[k].build() : new T.BufferGeometry(); }
  World._portDirty = true;
}
function drawLink(g, kind, pts) {
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], hz = Math.abs(b[0] - a[0]) < 1e-6, L = Math.hypot(b[0] - a[0], b[1] - a[1]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, ex = (i > 0 ? .5 : 0) + (i < n - 2 ? .5 : 0), ox = (i > 0 ? .5 : 0) - (i < n - 2 ? .5 : 0), dirv = hz ? Math.sign(b[1] - a[1]) : Math.sign(b[0] - a[0]);
    const seg = (w, y, h, c, off) => { const len = L + (kind === 'steam' || kind === 'pipe' ? 0 : ex * .0) + ex * (w / 2), sh = (i > 0 ? w / 4 : 0) - (i < n - 2 ? w / 4 : 0); void ox; const px = hz ? cx + (off || 0) : cx + sh * dirv, pz = hz ? cz + sh * dirv : cz + (off || 0); hz ? g.box(px, y, pz, w, h, len, c) : g.box(px, y, pz, len, h, w, c); };
    if (kind === 'belt') { seg(.9, .3, .12, 0x3a3f45); [-.5, .5].forEach(o => seg(.1, .3, .32, 0xf2a900, o)); }
    else if (kind === 'plate') { seg(1.2, .38, .14, 0x59636f); [-.62, .62].forEach(o => seg(.1, .38, .26, 0x7d8a99, o)); const nr = Math.max(1, Math.round(L / .5)); for (let r = 0; r < nr; r++) { const t = (r + .5) / nr, rx = a[0] + (b[0] - a[0]) * t, rz = a[1] + (b[1] - a[1]) * t; hz ? g.cyl(rx, .56, rz, .07, .07, 1.2, 0xcfd6dc, 6, 'x') : g.cyl(rx, .56, rz, .07, .07, 1.2, 0xcfd6dc, 6, 'z'); } }
    else if (kind === 'pipe') { const r = .3; hz ? g.cyl(cx, LK.pipe.y, cz, r, r, L, 0xdcecf5, 10, 'z') : g.cyl(cx, LK.pipe.y, cz, r, r, L, 0xdcecf5, 10, 'x'); const nf = Math.max(1, Math.round(L / 1)); for (let f = 0; f <= nf; f++) { const t = f / nf, fx = a[0] + (b[0] - a[0]) * t, fz = a[1] + (b[1] - a[1]) * t; if (f % 2 === 0 || nf === 1) hz ? g.cyl(fx, LK.pipe.y, fz, r + .07, r + .07, .1, 0x5aa9e6, 10, 'z') : g.cyl(fx, LK.pipe.y, fz, r + .07, r + .07, .1, 0x5aa9e6, 10, 'x'); } }
    else { const r = .2; hz ? g.cyl(cx, LK.steam.y, cz, r, r, L, 0xffffff, 10, 'z') : g.cyl(cx, LK.steam.y, cz, r, r, L, 0xffffff, 10, 'x'); const nf = Math.max(1, Math.round(L / 1)); for (let f = 0; f <= nf; f += 2) { const t = f / nf, fx = a[0] + (b[0] - a[0]) * t, fz = a[1] + (b[1] - a[1]) * t; hz ? g.cyl(fx, LK.steam.y, fz, r + .07, r + .07, .12, 0x4a5560, 10, 'z') : g.cyl(fx, LK.steam.y, fz, r + .07, r + .07, .12, 0x4a5560, 10, 'x'); } }
  }
  for (let i = 1; i < n - 1; i++) { const c = pts[i], p = pts[i - 1], q = pts[i + 1], corner = (p[0] !== q[0] && p[1] !== q[1]);
    if (kind === 'pipe') { if (corner) g.sphere(c[0], LK.pipe.y, c[1], .3, 0xdcecf5); g.box(c[0], 0, c[1], .14, .62, .14, 0x707a85); }
    else if (kind === 'steam') { if (corner) g.sphere(c[0], LK.steam.y, c[1], .2, 0xffffff); g.box(c[0], 0, c[1], .14, 1.5, .14, 0x6b7480); }
    else { [-.4, .4].forEach(o => g.box(c[0] + o, 0, c[1] + o, .12, kind === 'belt' ? .3 : .38, .12, 0x6b7480)); } }
}

/* ---------- Fördergut (Instanzen) ---------- */
const ITEM = {}, ICAP = 700;
function buildItems() {
  const defs = { fuel: b => { b.cyl(-.2, .22, 0, .2, .2, .9, 0x6b4423, 8, 'z'); b.cyl(.2, .22, 0, .2, .2, .8, 0x8a5a2e, 8, 'z'); b.cyl(0, .52, 0, .18, .18, .85, 0x7a4e2a, 8, 'z'); },
    chips: b => { b.sphere(0, .16, 0, .42, 0xd2a679, .38, .42); }, fiber: b => b.sphere(0, .2, 0, .22, 0xb98d55), dry: b => b.sphere(0, .2, 0, .22, 0xf4e8c8), glued: b => b.sphere(0, .2, 0, .22, 0xe8c15a),
    mat: b => b.box(0, 0, 0, .8, .1, .9, 0xeadcb4), raw: b => b.box(0, 0, 0, .85, .14, .7, 0x7d5230), cut: b => b.box(0, 0, 0, .8, .12, .6, 0xc89a5b), board: b => { b.box(0, 0, 0, .8, .12, .6, 0xe0c28a); b.box(.35, 0, 0, .1, .12, .6, 0xc9a266); },
    pack: b => { b.box(0, 0, 0, .85, .12, .6, 0xb88a52); b.box(0, .12, 0, .78, .4, .52, 0xf2f6f8); } };
  Sim.ST.forEach(st => { const b = new GB(); (defs[st] || defs.mat)(b); const im = new T.InstancedMesh(b.build(), vcMat, ICAP); im.count = 0; im.frustumCulled = false; im.castShadow = false; scene.add(im); ITEM[st] = im; });
}
const _o = new T.Object3D();
function updateItems() {
  const cnt = {}; Sim.ST.forEach(st => { cnt[st] = 0; });
  for (const l of S.links) { if (!l.st || !l.q.length) continue; const D = linkData.get(l.id), im = ITEM[l.st]; if (!D || !im) continue; const by = l.kind === 'belt' ? .42 : l.kind === 'plate' ? .6 : .72, pts = D.pts, cum = D.cum, tot = cum[cum.length - 1]; let seg = 0;
    const qs = l.q; for (let i = qs.length - 1; i >= 0; i--) { const d = clamp(qs[i].s * CELL, 0, tot); if (cnt[l.st] >= ICAP) break; while (seg < cum.length - 2 && cum[seg + 1] < d) seg++; while (seg > 0 && cum[seg] > d) seg--;
      const a = pts[seg], b = pts[seg + 1], L = cum[seg + 1] - cum[seg] || 1, t = (d - cum[seg]) / L; _o.position.set(a[0] + (b[0] - a[0]) * t, by, a[1] + (b[1] - a[1]) * t); _o.rotation.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0); _o.updateMatrix(); im.setMatrixAt(cnt[l.st]++, _o.matrix); } }
  Sim.ST.forEach(st => { ITEM[st].count = cnt[st]; ITEM[st].instanceMatrix.needsUpdate = true; }); World._items = Sim.ST.reduce((a, st) => a + cnt[st], 0);
}

/* ---------- Personal ---------- */
const ROLEC = { operator: { vest: 0xf2c200, hat: 0xffffff }, mech: { vest: 0xff7a1a, hat: 0xff7a1a, box: true }, lab: { vest: 0xf4f7f8, hat: 0x6b4a2b }, driver: { vest: 0x2b8fe0, hat: 0x2b8fe0 } };
const staffMeshes = {}, stState = new Map(); let wkProto = null;
function buildStaffMeshes() {
  for (const r in ROLEC) { const c = ROLEC[r], up = new GB(), lg = new GB(), K = 1.25;
    up.box(0, .0, 0, .5 * K, .62 * K, .3 * K, c.vest); up.box(0, .0, 0, .5 * K + .02, .1, .3 * K + .02, 0x2d3640); up.sphere(0, .62 * K + .17, 0, .17 * K, 0xe8b894); up.sphere(0, .62 * K + .24, 0, .19 * K, c.hat, .6 * 1, 1.0); if (r === 'lab') up.box(0, -.0, 0, .54 * K, .5 * K, .34 * K, 0xffffff);
    up.box(-.33 * K, .06, 0, .12 * K, .5 * K, .13 * K, c.vest); up.box(.33 * K, .06, 0, .12 * K, .5 * K, .13 * K, c.vest); if (c.box) up.box(.4 * K, -.12, .08, .25, .2, .34, 0x333a42);
    lg.box(0, -.52 * K, 0, .2 * K, .52 * K, .22 * K, 0x2f3b4a); const mk = (gb) => { const im = new T.InstancedMesh(gb.build(), vcMat, 60); im.count = 0; im.frustumCulled = false; im.castShadow = false; scene.add(im); return im; };
    staffMeshes[r] = { up: mk(up), l: mk(lg), r: mk(lg) }; staffMeshes[r].up.geometry.translate(0, 0, 0); }
}
let wk = null; const _b = new T.Matrix4(), _t = new T.Matrix4(), _r = new T.Matrix4(), _X = new T.Vector3(1, 0, 0);
function buildWorkerGlb() {
  const pr = protos.worker; if (!pr || wk) return; wk = { sc: 1.15, sta: [], parts: [], marks: {} }; const mk = (geo, mat) => { const im = new T.InstancedMesh(geo, mat, 80); im.count = 0; im.frustumCulled = false; scene.add(im); return im; };
  pr.parts.forEach(p => wk.sta.push(mk(p.geo, p.mat))); pr.aparts.forEach(p => wk.parts.push({ im: mk(p.geo, p.mat), pivot: p.pivot, name: p.an.n, deg: p.an.deg }));
  for (const r in ROLEC) { const g = new GB(); g.cyl(0, 0, 0, .001, .3, .55, ROLEC[r].vest, 8); g.cyl(0, .55, 0, .3, .3, .06, 0x2d3640, 8); wk.marks[r] = mk(g.build(), vcMat); }
  const tg = new GB(); tg.box(0, 0, 0, .32, .26, .42, 0x333a42); tg.box(0, .26, 0, .12, .05, .2, 0xff7a1a); wk.tool = mk(tg.build(), vcMat);
  for (const r in staffMeshes) { const M = staffMeshes[r]; M.up.visible = M.l.visible = M.r.visible = false; }
}
function updateStaff(dt) {
  if (protos.worker && !wk) buildWorkerGlb(); let gi = 0, ti = 0; const gm = {}; for (const r in ROLEC) gm[r] = 0;
  const idx = {}; for (const r in ROLEC) idx[r] = 0; const alive = new Set(); const K = 1.25, hip = .52 * K + .05;
  for (const s of S.staff) { const role = ROLEC[s.role] ? s.role : 'operator', M = staffMeshes[role]; if (idx[role] >= 60) continue; alive.add(s.id); const tx = s.x * CELL, tz = s.z * CELL; let st = stState.get(s.id);
    if (!st) { st = { x: tx, z: tz, h: Math.PI, ph: rnd() * 6 }; stState.set(s.id, st); } const dx = tx - st.x, dz = tz - st.z, d = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 12); st.x += dx * k; st.z += dz * k; const moving = d > 0.03 || s.task === 'walk';
    let tgt = st.h; if (d > 0.05 && moving) tgt = Math.atan2(dx, dz); else tgt = Math.PI; let dh = tgt - st.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; st.h += dh * (1 - Math.exp(-dt * 10));
    let swing = 0, bob = 0, lean = 0; if (moving && d > 0.02) { st.ph += dt * 11; swing = Math.sin(st.ph) * .75; bob = Math.abs(Math.sin(st.ph)) * .06; } else if (s.task === 'work') { st.ph += dt * 5; lean = .12 + Math.sin(st.ph) * .08; } else if (s.task === 'repair') { st.ph += dt * 14; lean = .55 + Math.sin(st.ph) * .12; } else { st.ph += dt * 1.5; bob = Math.sin(st.ph) * .01; }
    if (wk) { if (gi >= 80) continue; const amp = moving && d > .02 ? 1 : 0, wa = amp ? Math.sin(st.ph) : 0, arm = s.task === 'repair' ? Math.sin(st.ph) * 1.4 : s.task === 'work' ? Math.sin(st.ph) * .6 : wa;
      _o.position.set(st.x, bob, st.z); _o.rotation.set(lean, st.h, 0, 'YXZ'); _o.scale.setScalar(wk.sc); _o.updateMatrix(); _b.copy(_o.matrix); _o.scale.setScalar(1); wk.sta.forEach(im => im.setMatrixAt(gi, _b));
      wk.parts.forEach(pt => { const sgn = pt.name.endsWith('L') ? 1 : -1, isArm = pt.name.startsWith('arm'), ang = (isArm ? -sgn * arm : sgn * wa) * pt.deg * Math.PI / 180; _t.makeTranslation(pt.pivot[0], pt.pivot[1], pt.pivot[2]); _r.makeRotationAxis(_X, ang); _t.multiply(_r); _t.premultiply(_b); pt.im.setMatrixAt(gi, _t); });
      _o.position.set(st.x, 2.55 * wk.sc / 1.15 + bob, st.z); _o.rotation.set(0, st.h, 0); _o.updateMatrix(); wk.marks[role].setMatrixAt(gm[role]++, _o.matrix);
      if (role === 'mech') { _o.position.set(st.x + Math.cos(st.h) * .5, .45 + bob, st.z - Math.sin(st.h) * .5); _o.rotation.set(0, st.h, 0); _o.updateMatrix(); wk.tool.setMatrixAt(ti++, _o.matrix); }
      gi++; idx[role]++; continue; }
    const i = idx[role]++; _o.position.set(st.x, hip + bob, st.z); _o.rotation.set(lean, st.h, 0, 'YXZ'); _o.updateMatrix(); M.up.setMatrixAt(i, _o.matrix);
    for (const side of [-1, 1]) { const im = side < 0 ? M.l : M.r; _o.position.set(st.x + Math.cos(st.h) * side * .13 * K, hip + bob, st.z - Math.sin(st.h) * side * .13 * K); _o.rotation.set(swing * side, st.h, 0, 'YXZ'); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); } }
  if (wk) { wk.sta.forEach(im => { im.count = gi; im.instanceMatrix.needsUpdate = true; }); wk.parts.forEach(p => { p.im.count = gi; p.im.instanceMatrix.needsUpdate = true; }); for (const r in wk.marks) { wk.marks[r].count = gm[r]; wk.marks[r].instanceMatrix.needsUpdate = true; } wk.tool.count = ti; wk.tool.instanceMatrix.needsUpdate = true; }
  for (const r in ROLEC) { const M = staffMeshes[r]; M.up.count = M.l.count = M.r.count = idx[r]; M.up.instanceMatrix.needsUpdate = M.l.instanceMatrix.needsUpdate = M.r.instanceMatrix.needsUpdate = true; }
  for (const id of stState.keys()) if (!alive.has(id)) stState.delete(id); World._staff = alive.size; void wkProto;
}

/* ---------- LKW ---------- */
const trucks = []; const truckLast = new Map(); let truckSeq = 1; const GATE_IN = [2, 35], GATE_OUT = [5, 35], LANE_Y = 84;
function truckGeo(kind) {
  const b = new GB(), body = kind === 'in' ? 0x2f6fa8 : 0xc9372a; b.box(0, .5, 3.1, 2.3, 1.7, 1.7, body); b.box(0, .5, 3.9, 2.2, .8, 1.0, body); b.box(0, 1.55, 3.7, 2.0, .7, .08, 0x9fd0ea, .0); b.box(0, 2.2, 3.0, 2.2, .12, 1.4, body); b.box(0, .55, 4.7, 1.9, .5, .12, 0x30353b); [-.7, .7].forEach(x => b.box(x, .9, 4.74, .35, .2, .1, 0xfff2b0));
  b.box(0, .5, -.4, 2.1, .3, 6.2, 0x3a4046); [[-1.1, 3.3], [1.1, 3.3], [-1.1, -1.6], [1.1, -1.6], [-1.1, -2.8], [1.1, -2.8]].forEach(w => { b.cyl(w[0], .5, w[1], .5, .5, .4, 0x17191c, 14, 'x'); b.cyl(w[0], .5, w[1], .25, .25, .44, 0xb8bec4, 8, 'x'); });
  if (kind === 'in') { [-1, 1].forEach(x => b.box(x * 1.1, .8, -.4, .1, 1.5, 6.2, 0x2a5a8a)); b.box(0, .8, -3.45, 2.3, 1.5, .1, 0x2a5a8a); b.box(0, .8, 2.7, 2.3, 1.5, .1, 0x2a5a8a); }
  else { b.box(0, .8, -.4, 2.4, 2.6, 6.2, 0xf2f4f5); b.box(0, 1.6, -.4, 2.44, .5, 6.24, 0xc9372a); }
  return b.build();
}
function truckObj(kind, mtype) {
  const pk = kind === 'out' ? 'truck_out' : mtype === 'fuel_in' ? 'truck_fuel' : 'truck_in', g = new T.Group(), proto = protos[pk] || (kind === 'in' ? protos.truck_in : null); let geo; g.userData.glb = !!proto;
  if (proto) { const b = proto.box, len = Math.max(b.max.z - b.min.z, b.max.x - b.min.x), sc = len > 14 || len < 3 ? 9 / len : 1; const gg = new T.Group(); gg.scale.setScalar(sc); proto.parts.forEach(p => gg.add(meshOf(p.geo, p.mat, true, true))); g.add(gg); }
  else { geo = truckGeo(kind); g.add(meshOf(geo, vcMat, true, true)); }
  const cb = new GB(); if (kind === 'in') { if (mtype === 'fuel_in') { for (let i = 0; i < 6; i++) cb.cyl(-.7 + (i % 3) * .7, 1.0 + Math.floor(i / 3) * .45, -.4 + (i % 2) * .3, .3, .3, 4.8, i % 2 ? 0x6b4423 : 0x8a5a2e, 8, 'z'); } else { cb.sphere(0, 1.9, -.4, 1.1, 0xd2a679, .7, 2.9); } } else { for (let k = 0; k < 4; k++) cb.box(-.5 + (k % 2) * 1.0, 3.0 + Math.floor(k / 2) * .0, -.4 + (k < 2 ? -1.2 : 1.2), .9, .7, .9, 0xf2f6f8); }
  const cargo = meshOf(cb.build(), vcMat, false, false); cargo.visible = !proto; g.add(cargo); g.userData.cargo = cargo; scene.add(g); return g;
}
function smoothPath(raw, r) {
  const out = [raw[0]]; for (let i = 1; i < raw.length - 1; i++) { const A = raw[i - 1], B = raw[i], C = raw[i + 1], d1 = Math.hypot(B[0] - A[0], B[1] - A[1]), d2 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (d1 < 1e-6 || d2 < 1e-6) continue; const cr = (B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0]);
    if (Math.abs(cr) < 1e-6) { out.push(B); continue; } const rr = Math.min(r, d1 / 2, d2 / 2), P1 = [B[0] + (A[0] - B[0]) / d1 * rr, B[1] + (A[1] - B[1]) / d1 * rr], P2 = [B[0] + (C[0] - B[0]) / d2 * rr, B[1] + (C[1] - B[1]) / d2 * rr];
    for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([u * u * P1[0] + 2 * u * t * B[0] + t * t * P2[0], u * u * P1[1] + 2 * u * t * B[1] + t * t * P2[1]]); } }
  out.push(raw[raw.length - 1]); return out;
}
function truckRoute(kind, m) {
  const ctr = c => [c[0] * CELL + 1, c[1] * CELL + 1], gin = ctr(GATE_IN), gout = ctr(GATE_OUT), pre = [[-90, LANE_Y], [gin[0], LANE_Y], [gin[0], 74]], post = [[gout[0], 74], [gout[0], LANE_Y], [200, LANE_Y]]; let raw, dock = null;
  if (m) { const f = footprint(m), occ = Sim.occupancy(S), cost = (x, z) => { const o = occ.get(ckey(x, z)); return o ? (o.m ? -1 : 3) : 0; }, mine = new Set(); for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) mine.add(ckey(m.gx + x, m.gz + z));
    const adj = (x, z) => { if (occ.has(ckey(x, z))) return false; return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => mine.has(ckey(x + d[0], z + d[1]))); };
    if (cost(GATE_IN[0], GATE_IN[1]) >= 0) { const pIn = findPath(GATE_IN, 0, adj, cost, 4); if (pIn) { const last = pIn[pIn.length - 1], dir = pIn.length > 1 ? (() => { const p = pIn[pIn.length - 2]; const dx = last[0] - p[0], dz = last[1] - p[1]; return dx > 0 ? 1 : dx < 0 ? 3 : dz > 0 ? 2 : 0; })() : 0;
      const used = new Set(pIn.map(c => ckey(c[0], c[1]))), cost2 = (x, z) => { const c = cost(x, z); if (c < 0) return c; return c + (used.has(ckey(x, z)) ? 6 : 0); }, pOut = cost2(GATE_OUT[0], GATE_OUT[1]) >= 0 ? findPath(last, dir, (x, z) => x === GATE_OUT[0] && z === GATE_OUT[1], cost2, 4) : null;
      if (pOut) { dock = ctr(last); raw = pre.concat(pIn.map(ctr), pOut.slice(1).map(ctr), post); } } } }
  if (!raw) { raw = [[-90, LANE_Y], [8, LANE_Y], [200, LANE_Y]]; dock = [8, LANE_Y]; }
  const rawC = [raw[0]]; for (let i = 1; i < raw.length; i++) if (Math.hypot(raw[i][0] - rawC[rawC.length - 1][0], raw[i][1] - rawC[rawC.length - 1][1]) > 1e-6) rawC.push(raw[i]);
  const pts = smoothPath(rawC, 3.2), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let best = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - dock[0], p[1] - dock[1]); if (d < bd) { bd = d; best = i; } });
  return { pts, cum, len: cum[cum.length - 1], dockS: cum[best] };
}
function spawnTruck(kind, m) {
  if (trucks.length >= 4) return; if (m) { if (trucks.some(t => t.mid === m.id)) return; if (time - (truckLast.get(m.id) || -99) < 7) return; truckLast.set(m.id, time); }
  const r = truckRoute(kind, m); trucks.push({ id: truckSeq++, kind, mid: m ? m.id : 0, route: r, s: 0, wait: 0, docked: false, obj: truckObj(kind, m && m.type), x: 0, z: 0, h: 0, px: null, pz: null });
}
function updateTrucks(dt) {
  for (let i = trucks.length - 1; i >= 0; i--) { const t = trucks[i], R = t.route; let adv = 0;
    if (t.wait > 0) { t.wait -= dt; if (t.wait <= 0) { t.docked = true; t.s += .01; } } else { const sp = t.s < R.dockS - 6 || t.s > R.dockS + 1 ? 9 : 4; adv = Math.min(sp * dt, R.len - t.s); if (!t.docked && t.s + adv >= R.dockS) { adv = R.dockS - t.s; t.wait = 2.6; } t.s += adv; }
    let k = 0; while (k < R.cum.length - 2 && R.cum[k + 1] < t.s) k++; const a = R.pts[k], b = R.pts[k + 1], L = R.cum[k + 1] - R.cum[k] || 1, u = clamp((t.s - R.cum[k]) / L, 0, 1);
    t.x = a[0] + (b[0] - a[0]) * u; t.z = a[1] + (b[1] - a[1]) * u; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6) t.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
    t.obj.position.set(t.x, 0, t.z); t.obj.rotation.y = t.h; if (!t.obj.userData.glb) t.obj.userData.cargo.visible = t.kind === 'in' ? !t.docked : t.docked;
    if (t.s >= R.len - 1e-3) { scene.remove(t.obj); if (!t.obj.userData.glb) t.obj.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); trucks.splice(i, 1); } }
}
World.trucks = () => trucks.map(t => ({ id: t.id, kind: t.kind, x: t.x, z: t.z, h: t.h, s: t.s, docked: t.docked }));

/* ---------- Effekte ---------- */
const fxs = [];
function fx(kind, x, y, z, n) { n = n || 4; for (let i = 0; i < n; i++) { if (fxs.length > 60) fxs.shift().s.parent && scene.remove(fxs[0].s); const col2 = kind === 'ok' ? 0x4cd964 : kind === 'dust' ? 0xcbb892 : 0xffffff; const s = new T.Sprite(new T.SpriteMaterial({ map: TX.puff, color: col2, transparent: true, depthWrite: false, opacity: .8 })); s.position.set(x, y, z); scene.add(s);
  const a = rnd() * 6.28; fxs.push({ s, t: 0, life: kind === 'ok' ? 1.1 : .9, vx: Math.cos(a) * (kind === 'ok' ? .6 : 2.2), vz: Math.sin(a) * (kind === 'ok' ? .6 : 2.2), vy: kind === 'ok' ? 2.4 : 1.0, sz: kind === 'ok' ? 1.2 : 2.4 }); } }
function updateFx(dt) { for (let i = fxs.length - 1; i >= 0; i--) { const f = fxs[i]; f.t += dt; const u = f.t / f.life; if (u >= 1) { scene.remove(f.s); f.s.material.dispose(); fxs.splice(i, 1); continue; } f.s.position.x += f.vx * dt; f.s.position.z += f.vz * dt; f.s.position.y += f.vy * dt; const z = f.sz * (.5 + u); f.s.scale.set(z, z, 1); f.s.material.opacity = .8 * (1 - u); } }

/* ---------- Overlay: Geist, Ports, Vorschau, Markierung ---------- */
let ghostG, ghostMat, ghostTile, ghostModel = null, ghostModelType = null, hiMesh, portMesh, prevMesh, selLabel, ghostRotApplied = 0;
const KCOL = { belt: 0xff9f1c, pipe: 0x2ec4b6, plate: 0xb388eb, steam: 0xff4d6d };
function buildOverlay() {
  ghostG = new T.Group(); ghostG.visible = false; scene.add(ghostG); ghostMat = new T.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: .5, depthWrite: false });
  ghostTile = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: .45, depthWrite: false })); ghostTile.rotation.x = -Math.PI / 2; ghostTile.position.y = .1; ghostTile.renderOrder = 3; scene.add(ghostTile); ghostTile.visible = false;
  hiMesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: TX.hi, transparent: true, depthWrite: false, color: 0xffd23f })); hiMesh.rotation.x = -Math.PI / 2; hiMesh.position.y = .11; hiMesh.visible = false; hiMesh.renderOrder = 4; scene.add(hiMesh);
  portMesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); portMesh.frustumCulled = false; portMesh.renderOrder = 5; portMesh.visible = false; scene.add(portMesh);
  prevMesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true })); prevMesh.frustumCulled = false; prevMesh.renderOrder = 6; prevMesh.visible = false; scene.add(prevMesh);
  selLabel = new T.Sprite(new T.SpriteMaterial({ depthTest: false, transparent: true })); selLabel.renderOrder = 12; selLabel.visible = false; scene.add(selLabel);
}
function ghostCheck() {
  const gh = World.ghost; if (!gh.type || !Sim.TYPES[gh.type]) return false; const [w, d] = Sim.dims(gh.type, gh.rot); if (gh.gx < 0 || gh.gz < 0 || gh.gx + w > GW || gh.gz + d > GH) return false; const occ = Sim.occupancy(S);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (occ.has(ckey(gh.gx + x, gh.gz + z))) return false; return true;
}
function updateGhost() {
  const gh = World.ghost, show = World.mode === 'build' && !!World.buildType && gh.cell;
  if (!show) { ghostG.visible = ghostTile.visible = false; gh.visible = false; return; }
  if (ghostModelType !== World.buildType) { if (ghostModel) ghostG.remove(ghostModel); ghostModel = Sim.TYPES[World.buildType] ? modelGroup(World.buildType, ghostMat) : null; if (ghostModel) ghostG.add(ghostModel); ghostModelType = World.buildType; }
  gh.type = World.buildType; gh.rot = World.rot; const [w, d] = Sim.dims(gh.type, gh.rot); gh.gx = Math.round(gh.cell[0] / CELL - w / 2); gh.gz = Math.round(gh.cell[1] / CELL - d / 2); gh.ok = ghostCheck(); gh.visible = true; gh.color = gh.ok ? 0x3ddc84 : 0xff4444;
  const cx = (gh.gx + w / 2) * CELL, cz = (gh.gz + d / 2) * CELL; ghostG.position.set(cx, .02, cz); if (ghostModel) ghostModel.rotation.y = -gh.rot * Math.PI / 2; ghostG.visible = true;
  ghostMat.color.setHex(gh.color); ghostTile.material.color.setHex(gh.color); ghostTile.scale.set(w * CELL, d * CELL, 1); ghostTile.position.set(cx, .1, cz); ghostTile.visible = true;
}
function setHi(x0, z0, w, d, color) { if (x0 === null) { hiMesh.visible = false; return; } hiMesh.visible = true; hiMesh.material.color.setHex(color); hiMesh.scale.set(w * CELL, d * CELL, 1); hiMesh.position.set((x0 + w / 2) * CELL, .11, (z0 + d / 2) * CELL); }
// Portpfeile
let portList = [], portHover = null, conFrom = null;
function usedPorts() { const u = new Set(); for (const l of S.links) { u.add(l.from + '|' + l.fromPort); u.add(l.to + '|' + l.toPort); } return u; }
function rebuildPorts() {
  portList = []; const gb = new GB(), used = usedPorts();
  const tri = (b, ax, az, bx, bz, cx, cz, y, c) => { const cc = col(c); [[ax, az], [bx, bz], [cx, cz]].forEach(p => { b.p.push(p[0], y, p[1]); b.n.push(0, 1, 0); b.c.push(cc.r, cc.g, cc.b); }); };
  const arrow = (b, x, z, dx, dz, s, y, c) => { const px = -dz, pz = dx, P = (a, w) => [x + dx * a * s + px * w * s, z + dz * a * s + pz * w * s]; const [a1, a2, a3, a4, a5, a6, a7] = [P(-.75, -.26), P(-.75, .26), P(.05, .26), P(.05, -.26), P(.05, -.62), P(.05, .62), P(.8, 0)]; tri(b, ...a1, ...a2, ...a3, y, c); tri(b, ...a1, ...a3, ...a4, y, c); tri(b, ...a5, ...a6, ...a7, y, c); };
  for (const m of S.machines) for (const p of Sim.portsOf(m)) { if (p.out[0] < 0 || p.out[1] < 0 || p.out[0] >= GW || p.out[1] >= GH) continue; const v = SV[p.side], inb = p.dir === 'in', dx = inb ? -v[0] : v[0], dz = inb ? -v[1] : v[1], x = p.out[0] * CELL + 1 - v[0] * .1, z = p.out[1] * CELL + 1 - v[1] * .1;
    const isUsed = used.has(m.id + '|' + p.i), match = p.k === World.linkKind; let valid = !isUsed && match; if (conFrom) valid = valid && m.id !== conFrom.mid && (p.k === 'steam' || p.dir === 'in'); else valid = valid && (p.k === 'steam' || p.dir === 'out');
    const isSel = conFrom && conFrom.mid === m.id && conFrom.port === p.i, hov = portHover && portHover.mid === m.id && portHover.port === p.i, s = (hov ? 1.35 : valid || isSel ? 1.1 : .8) * 1.4;
    let c = KCOL[p.k] || 0xffffff; if (isUsed) c = 0x6b7480; else if (!match) c = (new T.Color(c).multiplyScalar(.55)).getHex(); if (isSel) c = 0xffffff;
    arrow(gb, x, z, dx, dz, s * 1.18, .14, hov || isSel ? 0xffffff : 0x1b2229); arrow(gb, x, z, dx, dz, s, .16, c); portList.push({ mid: m.id, port: p.i, k: p.k, dir: p.dir, used: isUsed, valid, x, z, cell: p.cell, out: p.out }); }
  if (World.linkKind === 'steam' && Sim.steamStarts) { const sq = (cc, c) => { const x = cc[0] * CELL + 1, z = cc[1] * CELL + 1, q = (r, y, cl) => { tri(gb, x - r, z - r, x + r, z - r, x + r, z + r, y, cl); tri(gb, x - r, z - r, x + r, z + r, x - r, z + r, y, cl); }; q(.5, .15, 0x1b2229); q(.38, .17, c); };
    [[conFrom && conFrom.mid, 0xffffff], [World._hm && (!conFrom || World._hm !== conFrom.mid) ? World._hm : null, 0xff4d6d]].forEach(([id, c]) => { const m = id && S.machines.find(x => x.id === id); if (m) Sim.steamStarts(S, m).forEach(cc => sq(cc, c)); }); }
  portMesh.geometry.dispose(); portMesh.geometry = gb.p.length ? gb.build() : new T.BufferGeometry();
}
function portAt(wx, wz) { let best = null, bd = 2.3; for (const p of portList) { const d = Math.hypot(p.x - wx, p.z - wz); if (d < bd) { bd = d; best = p; } } return best; }
World.portScreen = (mid, i) => { const p = portList.find(q => q.mid === mid && q.port === i); if (!p) { const m = S.machines.find(x => x.id === mid); if (!m) return null; const q = Sim.portsOf(m)[i]; if (!q) return null; return worldToScreen(q.out[0] * CELL + 1, .2, q.out[1] * CELL + 1); } return worldToScreen(p.x, .2, p.z); };
function setPreview(path, color) {
  if (!path) { prevMesh.visible = false; return; } const gb = new GB(); const pts = path.map(c => [c[0] * CELL + 1, c[1] * CELL + 1]);
  for (let i = 0; i < pts.length; i++) { gb.box(pts[i][0], .2, pts[i][1], .8, .12, .8, color); if (i) { const a = pts[i - 1], b = pts[i]; gb.box((a[0] + b[0]) / 2, .2, (a[1] + b[1]) / 2, a[0] === b[0] ? .8 : 2, .12, a[0] === b[0] ? 2 : .8, color); } }
  prevMesh.geometry.dispose(); prevMesh.geometry = gb.build(); prevMesh.visible = true;
}
function setLabelFor(id) {
  const o = objs.get(id), m = S && S.machines.find(x => x.id === id); if (!o || !m) { selLabel.visible = false; selLabel._k = null; return; } const t = Sim.TYPES[m.type], txt = STXT[m.state] || m.state || '', k = id + '|' + txt;
  if (selLabel._k !== k) { selLabel._k = k; if (selLabel.material.map) selLabel.material.map.dispose(); selLabel.material.map = nameSprite(t.name, txt); selLabel.material.needsUpdate = true; }
  const sc = clamp(cam.dist * .022, .9, 5), f = footprint(m); selLabel.scale.set(8 * sc * .5, 2.1 * sc * .5, 1); selLabel.position.set(f.cx, o.h + 3 + sc * .6, f.cz); selLabel.visible = true;
}

/* ---------- Kamera & Eingabe ---------- */
function clampCam() { cam.dist = clamp(cam.dist, 14, 260); cam.pol = clamp(cam.pol, .25, 1.3); cam.tx = clamp(cam.tx, -14, 110); cam.tz = clamp(cam.tz, -14, 92); }
function pan(dx, dy) { const h = canvas.clientHeight || 600, k = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.dist / h, rx = Math.cos(cam.az), rz = -Math.sin(cam.az), fx = -Math.sin(cam.az), fz = -Math.cos(cam.az), ky = k / Math.max(.4, Math.cos(cam.pol)); cam.tx += -rx * dx * k + fx * dy * ky; cam.tz += -rz * dx * k + fz * dy * ky; }
function fitCam() { const w = canvas.clientWidth || 800, h = canvas.clientHeight || 600, asp = w / h; Object.assign(cam, { tx: 48, tz: 40, az: 0, taz: 0, pol: asp < 1 ? .75 : .85, dist: clamp(clamp(56 / (Math.tan(cam.fov * Math.PI / 360) * asp), 70, 200) * (asp < 1 ? .8 : 1), 60, 200) }); }
function worldToScreen(x, y, z) { const v = new T.Vector3(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }
World.worldToScreen = worldToScreen; World.cellToScreen = (gx, gz) => worldToScreen(gx * CELL + 1, 0, gz * CELL + 1);
function ground(cx, cy) { const r = canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(nd, camera); const o = rc.ray.origin, d = rc.ray.direction; if (d.y > -1e-5) return null; const t = -o.y / d.y; return [o.x + d.x * t, o.z + d.z * t]; }
function machineAtCell(x, z) { const o = Sim.occupancy(S).get(ckey(x, z)); return o && o.m ? o.m : null; }
function pickMachine(cx, cy) {
  const r = canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(nd, camera);
  const hit = rc.intersectObjects(World.mRoot.children, true)[0]; if (hit) { let o = hit.object; while (o && o.userData.mid === undefined) o = o.parent; if (o) return o.userData.mid; }
  const g = ground(cx, cy); if (g) return machineAtCell(Math.floor(g[0] / CELL), Math.floor(g[1] / CELL)); return null;
}
function hover(cx, cy) {
  const g = ground(cx, cy); if (!g) return; World.hoverPt = g;
  if (World.mode === 'build') World.ghost.cell = g;
  else if (World.mode === 'connect' && World.linkKind === 'steam') { const mid = machineAtCell(Math.floor(g[0] / CELL), Math.floor(g[1] / CELL)) || (portAt(g[0], g[1]) || {}).mid || null; if (mid !== World._hm) { World._hm = mid; World._portDirty = true; if (conFrom && mid && mid !== conFrom.mid) setPreview(World.routeSteam(conFrom.mid, mid), KCOL.steam); else setPreview(null); } }
  else if (World.mode === 'connect') { const p = portAt(g[0], g[1]), k = p ? p.mid + '|' + p.port : ''; if ((portHover ? portHover.mid + '|' + portHover.port : '') !== k) { portHover = p; World._portDirty = true; if (conFrom && p && p.valid) { const path = World.route(conFrom.mid, conFrom.port, p.mid, p.port); setPreview(path, KCOL[World.linkKind]); } else setPreview(null); } }
  else if (World.mode === 'remove') { const cx2 = Math.floor(g[0] / CELL), cz2 = Math.floor(g[1] / CELL), l = cellLink.get(ckey(cx2, cz2)); if (l) setHi(cx2, cz2, 1, 1, 0xff4444); else { const mid = machineAtCell(cx2, cz2); const m = mid && S.machines.find(x => x.id === mid); if (m) { const f = footprint(m); setHi(m.gx, m.gz, f.w, f.d, 0xff4444); } else setHi(null); } }
}
function tap(cx, cy) {
  if (!S) return; const g = ground(cx, cy);
  if (World.mode === 'view') { const id = pickMachine(cx, cy); World.select(id, true); }
  else if (World.mode === 'build') { if (!g || !World.buildType) return; World.ghost.cell = g; updateGhost(); const gh = World.ghost; if (!gh.ok) { opts.onToast && opts.onToast(!gh.visible ? 'Nicht möglich' : 'Hier ist kein Platz'); return; } const r = opts.onPlace && opts.onPlace(gh.type, gh.gx, gh.gz, gh.rot); if (r && !r.ok) opts.onToast && opts.onToast(r.why || 'Nicht möglich'); }
  else if (World.mode === 'connect' && World.linkKind === 'steam') tapSteam(cx, cy, g);
  else if (World.mode === 'connect') { if (!g) return; rebuildPorts(); const p = portAt(g[0], g[1]);
    if (!p) { if (conFrom) { conFrom = null; setPreview(null); World._portDirty = true; opts.onToast && opts.onToast('Verbindung abgebrochen'); } return; }
    if (!conFrom) { if (p.used) { opts.onToast && opts.onToast('Dieser Anschluss ist schon belegt'); return; } if (p.k !== World.linkKind) { opts.onToast && opts.onToast('Das ist ein Anschluss für ' + ({ belt: 'Band', pipe: 'Rohr', plate: 'Rollenbahn', steam: 'Dampfrohr' }[p.k]) + ' – oben die Art wechseln'); return; } if (p.k !== 'steam' && p.dir !== 'out') { opts.onToast && opts.onToast('Zuerst einen Ausgang (Pfeil nach außen) antippen'); return; }
      conFrom = { mid: p.mid, port: p.port }; World._portDirty = true; opts.onToast && opts.onToast('Ausgang gewählt – jetzt den Eingang der nächsten Anlage antippen'); return; }
    if (conFrom.mid === p.mid && conFrom.port === p.port) { conFrom = null; setPreview(null); World._portDirty = true; return; }
    if (p.mid === conFrom.mid) { opts.onToast && opts.onToast('Ziel muss eine andere Anlage sein'); return; } if (p.used) { opts.onToast && opts.onToast('Dieser Anschluss ist schon belegt'); return; } if (p.k !== World.linkKind) { opts.onToast && opts.onToast('Anschluss passt nicht zur gewählten Verbindung'); return; } if (p.k !== 'steam' && p.dir !== 'in') { opts.onToast && opts.onToast('Hier muss ein Eingang (Pfeil nach innen) gewählt werden'); return; }
    const path = World.route(conFrom.mid, conFrom.port, p.mid, p.port); if (!path) { opts.onToast && opts.onToast('Kein freier Weg dorthin'); setPreview(null); return; }
    setPreview(path, KCOL[World.linkKind]); const from = conFrom; World.lastPath = path; const r = opts.onConnect && opts.onConnect(World.linkKind, path, from.mid, p.mid);
    if (r && !r.ok) { opts.onToast && opts.onToast(r.why || 'Nicht möglich'); } else { conFrom = null; World._portDirty = true; World._prevT = .8; } }
  else if (World.mode === 'remove') { if (!g) return; const cx2 = Math.floor(g[0] / CELL), cz2 = Math.floor(g[1] / CELL), l = cellLink.get(ckey(cx2, cz2)); if (l) { opts.onAction && opts.onAction(l, 'unlink'); return; } const mid = pickMachine(cx, cy); if (mid) opts.onRemove && opts.onRemove(mid); }
}
function tapSteam(cx, cy, g) {
  const T_ = opts.onToast || (() => {}); let mid = null; if (g) { rebuildPorts(); const p = portAt(g[0], g[1]); if (p) mid = p.mid; } if (!mid) mid = pickMachine(cx, cy);
  if (!mid) { if (conFrom) { conFrom = null; setPreview(null); World._portDirty = true; T_('Verbindung abgebrochen'); } return; } const m = S.machines.find(x => x.id === mid);
  if (!conFrom) { if (!Sim.steamStarts(S, m).length) { T_('Diese Anlage hat keinen freien Dampfanschluss'); return; } conFrom = { mid }; World._portDirty = true; T_('Dampf: erste Anlage gewählt – jetzt die zweite Anlage antippen'); return; }
  if (conFrom.mid === mid) { conFrom = null; setPreview(null); World._portDirty = true; return; }
  const path = World.routeSteam(conFrom.mid, mid); if (!path) { T_('Kein freier Weg (Dampfanschluss zugebaut?)'); setPreview(null); return; }
  setPreview(path, KCOL.steam); World.lastPath = path; const from = conFrom, r = opts.onConnect && opts.onConnect('steam', path, from.mid, mid);
  if (r && !r.ok) T_(r.why || 'Nicht möglich'); else { conFrom = null; World._portDirty = true; World._prevT = .8; }
}
function bindInput() {
  const pts = new Map(); let moved = 0, pinch = 0, ang = 0, mid = null, downBtn = 0, multi = false;
  const midOf = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} if (pts.size === 0) { multi = false; moved = 0; } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); downBtn = e.button; if (pts.size === 1) hover(e.clientX, e.clientY); if (pts.size === 2) { multi = true; mid = midOf(); pinch = mid.d; ang = mid.a; } });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') hover(e.clientX, e.clientY); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (downBtn === 2 || e.shiftKey) { cam.az -= dx * 0.008; cam.taz = cam.az; cam.pol -= dy * 0.006; } else if (moved >= 8) pan(dx, dy); else hover(e.clientX, e.clientY); }
    else if (pts.size === 2) { const m = midOf(); let da = m.a - ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; cam.az += da; cam.taz = cam.az; cam.pol -= (m.y - mid.y) * 0.006; if (pinch > 0 && m.d > 0) cam.dist *= pinch / m.d; mid = m; pinch = m.d; ang = m.a; }
    clampCam(); });
  const up = e => { const had = pts.delete(e.pointerId); if (had && moved < 8 && pts.size === 0 && !multi && downBtn !== 2) tap(e.clientX, e.clientY); if (pts.size < 2) pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.001); clampCam(); }, { passive: false });
  root.addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName || '')) return; if (e.key === 'q' || e.key === 'ArrowLeft') cam.taz -= Math.PI / 8; if (e.key === 'e' || e.key === 'ArrowRight') cam.taz += Math.PI / 8; if (e.key === 'r') World.rotateGhost(); });
}

/* ---------- Öffentliche API ---------- */
World.init = function (parentEl, o) {
  opts = o || {}; Sim = opts.Sim || root.Sim; S = opts.S; parent = parentEl; World.ready = false;
  try {
    canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none;outline:none'; parent.appendChild(canvas);
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; World.renderer = renderer;
    buildScene(); World.camera = camera; World.pr = Math.min(root.devicePixelRatio || 1, 2); World.maxPr = World.pr; World.resize(); fitCam(); bindInput(); World.ready = true; if (S) World.setS(S); World._initial = true;
    loadModels(() => { World._rebuildModels = true; });
  } catch (e) { warn('World.init', e); throw e; }
};
World.setS = function (s) { S = s; for (const o of objs.values()) disposeMachine(o); objs.clear(); linkSig = ''; trucks.forEach(t => scene.remove(t.obj)); trucks.length = 0; truckLast.clear(); stState.clear(); conFrom = null; World.sel = null; World._initial = true; setPreview(null); };
World.resize = function () { if (!renderer) return; const w = Math.max(1, parent.clientWidth || root.innerWidth), h = Math.max(1, parent.clientHeight || root.innerHeight); renderer.setPixelRatio(World.pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
World.setMode = function (m) { World.mode = m; conFrom = null; portHover = null; setPreview(null); setHi(null); World._portDirty = true; if (m !== 'build') World.ghost.cell = null; };
World.setBuildType = function (t) { World.buildType = t || null; ghostModelType = undefined; };
World.rotateGhost = function () { World.rot = (World.rot + 1) % 4; };
World.setLinkKind = function (k) { World.linkKind = k; conFrom = null; setPreview(null); World._portDirty = true; };
World.setGhostCell = function (gx, gz) { const [w, d] = Sim.dims(World.buildType, World.rot); World.ghost.cell = [(gx + w / 2) * CELL, (gz + d / 2) * CELL]; };
World.select = function (id, fromTap) { World.sel = id || null; if (fromTap && opts.onSelect) opts.onSelect(World.sel); };
World.focus = function (id) { const m = S && S.machines.find(x => x.id === id); if (!m) return; const f = footprint(m); focusT = { tx: f.cx, tz: f.cz, dist: Math.min(cam.dist, 46) }; World.sel = id; };
World.rotateView = d => { cam.taz += d; };
World.stats = () => Object.assign({ pr: World.pr, fps: Math.round(1 / fpsAvg) }, lastStats);
World.debug = () => ({ machines: objs.size, links: Object.keys(linkData).length || linkData.size, items: World._items || 0, staff: World._staff || 0, trucks: trucks.length, mode: World.mode, ports: portList.length, hasConFrom: !!conFrom });
World.machineObj = id => objs.get(id) || null;
World.ghostColor = () => World.ghost.color;
World.update = function (s, dtReal, skipRender) {
  if (!World.ready) return; if (s && s !== S) World.setS(s); if (!S) return; const dt = clamp(dtReal || 0.016, 0, 0.1); time += dt; fpsAvg += (clamp(dtReal || .016, .005, .5) - fpsAvg) * .05;
  if (World._rebuildModels) { World.modelsReady = true; }
  syncMachines(); syncLinks();
  for (const e of S.ev || []) { if (typeof e !== 'object' || seen.has(e)) continue; seen.add(e);
    if (e.k === 'truck') { const m = S.machines.find(x => x.id === e.id); if (m) spawnTruck('in', m); }
    else if (e.k === 'ship') { const w = S.machines.find(x => x.type === 'warehouse'); spawnTruck('out', w || null); }
    else if (e.k === 'build') { const m = S.machines.find(x => x.id === e.id); if (m) { const f = footprint(m); fx('dust', f.cx, .4, f.cz, 6); } }
    else if (e.k === 'fixed') { const m = S.machines.find(x => x.id === e.id); if (m) { const f = footprint(m), o = objs.get(m.id); fx('ok', f.cx, (o ? o.h : 3) * .6, f.cz, 6); } } }
  cam.az += (cam.taz - cam.az) * Math.min(1, dt * 9);
  if (focusT) { const k = Math.min(1, dt * 5); cam.tx += (focusT.tx - cam.tx) * k; cam.tz += (focusT.tz - cam.tz) * k; cam.dist += (focusT.dist - cam.dist) * k; if (Math.abs(focusT.tx - cam.tx) + Math.abs(focusT.tz - cam.tz) < .1) focusT = null; }
  clampCam(); camera.position.set(cam.tx + Math.sin(cam.az) * Math.sin(cam.pol) * cam.dist, Math.cos(cam.pol) * cam.dist, cam.tz + Math.cos(cam.az) * Math.sin(cam.pol) * cam.dist); camera.lookAt(cam.tx, 0, cam.tz); camera.updateMatrixWorld();
  updateMachines(dt); updateItems(); updateStaff(dt); updateTrucks(dt); updateFx(dt);
  const gridWant = World.mode === 'build' || World.mode === 'connect' ? .85 : 0; World.gridMat.opacity += (gridWant - World.gridMat.opacity) * Math.min(1, dt * 8); World.grid.visible = World.gridMat.opacity > .02;
  updateGhost(); if (World.mode === 'connect' && (World._portDirty || World._portStamp !== linkSig)) { rebuildPorts(); World._portDirty = false; World._portStamp = linkSig; } portMesh.visible = World.mode === 'connect';
  if (World._prevT > 0) { World._prevT -= dt; if (World._prevT <= 0) setPreview(null); }
  if (World.mode === 'view' || World.mode === 'connect') { if (World.sel) { const m = S.machines.find(x => x.id === World.sel); if (m) { const f = footprint(m); setHi(m.gx, m.gz, f.w, f.d, 0xffd23f); hiMesh.material.opacity = .75 + Math.sin(time * 4) * .2; setLabelFor(World.sel); } else { World.sel = null; selLabel.visible = false; setHi(null); } } else { selLabel.visible = false; if (World.mode === 'view') setHi(null); } } else { selLabel.visible = false; }
  if (World.mode === 'remove' && !World.hoverPt) setHi(null);
  // adaptive Auflösung
  World._pt = (World._pt || 0) + dt; if (World._pt > 1.5 && !World.fixedPr) { World._pt = 0; const f = fpsAvg; if (f > 1 / 26 && World.pr > .8) { World.pr = Math.max(.8, World.pr - .25); World.resize(); } else if (f < 1 / 50 && World.pr < World.maxPr) { World.pr = Math.min(World.maxPr, World.pr + .25); World.resize(); } }
  if (!skipRender) { renderer.render(scene, camera); const i = renderer.info.render; lastStats = { calls: i.calls, triangles: i.triangles }; }
};
root.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
