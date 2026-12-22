/* Optik: Texturen (zur Laufzeit gezeichnet, keine Dateien), Gebäude, Fahrzeuge, Umgebung. Reine Zierde – kein Spielzustand. */
(function (root) {
'use strict';
const T = root.THREE, C = root.Core;
const A = {};
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, rep, aniso) => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = aniso || 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
const cache = {};
const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return cache[k] || (cache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0.05 }, o || {}))); };
A.mat = mat;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function speckle(g, W, H, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (rnd() < .5 ? '0,0,0,' : '255,255,255,') + (rnd() * a) + ')'; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); } }

/* ---------- Texturen ---------- */
function facade(wu, hu, o) {
  const px = 44, W = Math.round(wu * px), H = Math.round(hu * px), c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = o.wall; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 6) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(x, 0, 2, H); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 2, 0, 1, H); }
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = o.plinth || '#6a7077'; g.fillRect(0, H - 0.5 * px, W, 0.5 * px);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, H - 0.5 * px, W, 2);
  g.fillStyle = o.trim || '#e8eaec'; g.fillRect(0, 0, W, 0.32 * px); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0.32 * px, W, 2);
  if (o.win) { const q = o.win; for (let i = 0; i < q.n; i++) {
    const ww = q.w * px, hh = q.h * px, x = (i + 0.5) * W / q.n - ww / 2 + (q.dx || 0) * px, y = H - (q.y + q.h) * px;
    g.fillStyle = '#2b3036'; g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
    const gl = g.createLinearGradient(x, y, x + ww, y + hh); gl.addColorStop(0, '#bfe0f2'); gl.addColorStop(.5, '#6d9ec4'); gl.addColorStop(1, '#35607f'); g.fillStyle = gl; g.fillRect(x, y, ww, hh);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x + ww * .45, y); g.lineTo(x + ww * .62, y); g.lineTo(x + ww * .17, y + hh); g.fill();
    g.fillStyle = '#2b3036'; g.fillRect(x + ww / 2 - 1.5, y, 3, hh); g.fillRect(x, y + hh / 2 - 1.5, ww, 3);
    g.fillStyle = '#e6e9ec'; g.fillRect(x - 4, y + hh + 3, ww + 8, 3); } }
  (o.doors || []).forEach(d => {
    const dw = d.w * px, dh = d.h * px, x = d.x * px - dw / 2, y = H - 0.5 * px + 2 - dh;
    g.fillStyle = '#31363c'; g.fillRect(x - 4, y - 4, dw + 8, dh + 6); g.fillStyle = d.col || '#a9b2b9'; g.fillRect(x, y, dw, dh);
    for (let yy = y; yy < y + dh; yy += 5) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, yy, dw, 1.5); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, yy + 2, dw, 1); }
    g.fillStyle = '#f2c200'; for (let k = 0; k < dw + 10; k += 14) { g.beginPath(); g.moveTo(x - 4 + k, y - 12); g.lineTo(x + 3 + k, y - 12); g.lineTo(x - 3 + k, y - 4); g.lineTo(x - 10 + k, y - 4); g.fill(); }
    g.fillStyle = '#d0412e'; g.fillRect(x + dw / 2 - 5, y + dh - 6, 10, 3); });
  if (o.sign) { const sw = Math.min(W - 16, o.sign.length * 15 + 40), sh = 0.95 * px, x = (o.signX === undefined ? W / 2 : o.signX * px) - sw / 2, y = 0.5 * px;
    g.fillStyle = o.accent; g.fillRect(x, y, sw, sh); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, sw, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + sh - 3, sw, 3);
    g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(sh * 0.58) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.sign, x + sw / 2, y + sh / 2 + 1); }
  if (o.stripe) { g.fillStyle = o.stripe; g.fillRect(0, H - 0.85 * px, W, 0.12 * px); }
  speckle(g, W, H, 220, .12); return c;
}
function roofTex(col) { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 128, 128); for (let x = 0; x < 128; x += 16) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 2, 128); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x + 2, 0, 2, 128); } speckle(g, 128, 128, 120, .1); return c; }
function ribTex(col, bands) { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, 128, 2); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 2, 128, 2); } for (let x = 0; x < 128; x += 32) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, 1, 128); } if (bands) { g.fillStyle = bands; for (let y = 0; y < 128; y += 64) g.fillRect(0, y, 128, 32); } return c; }
function ringTex() { const c = cv(64, 64), g = c.getContext('2d'); g.fillStyle = '#c99a5b'; g.fillRect(0, 0, 64, 64); for (let r = 30; r > 0; r -= 4) { g.strokeStyle = r % 8 ? '#a97a3f' : '#d9b27a'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, r, 0, 7); g.stroke(); } g.fillStyle = '#7b5226'; g.beginPath(); g.arc(32, 32, 3, 0, 7); g.fill(); return c; }
function barkTex() { const c = cv(64, 64), g = c.getContext('2d'); g.fillStyle = '#7a4f28'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(' + (rnd() < .5 ? '40,22,8,' : '170,120,70,') + (0.15 + rnd() * .25) + ')'; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 4 + rnd() * 18); } return c; }
function asphaltTex() { const c = cv(128, 256), g = c.getContext('2d'); g.fillStyle = '#3e434a'; g.fillRect(0, 0, 128, 256); speckle(g, 128, 256, 1400, .22);
  g.fillStyle = '#e9ecef'; g.fillRect(6, 0, 4, 256); g.fillRect(118, 0, 4, 256); g.fillStyle = '#f2c200'; for (let y = 0; y < 256; y += 64) g.fillRect(62, y, 4, 32); return c; }
function grassTex() { const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#6fa04c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = rnd(); g.fillStyle = v < .33 ? 'rgba(40,90,30,.28)' : v < .66 ? 'rgba(150,200,90,.28)' : 'rgba(90,140,50,.25)'; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 2 + rnd() * 3); } return c; }
function plazaTex() { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#b2b6b8'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 900, .18); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128); g.fillRect(0, 63, 128, 1); g.fillRect(63, 0, 1, 128); return c; }
function gravelTex() { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#8f8a80'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 1800, .45); return c; }
function blobTex() { const c = cv(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; }
function truckSideTex(col) { const c = cv(256, 96), g = c.getContext('2d'); g.fillStyle = '#f2f4f5'; g.fillRect(0, 0, 256, 96); g.fillStyle = col; g.fillRect(0, 62, 256, 14); g.fillStyle = '#1f2a37'; g.font = 'bold 26px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('LIGNATHERM', 128, 40); g.fillStyle = col; g.font = 'bold 13px system-ui,sans-serif'; g.fillText('HOLZFASER-DÄMMSTOFFE', 128, 56); speckle(g, 256, 96, 120, .1); return c; }

/* ---------- Bausteine ---------- */
const box = (p, w, h, d, m, x, y, z, sh) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = sh !== false; o.receiveShadow = true; p && p.add(o); return o; };
const cyl = (p, r, h, m, x, y, z, seg, r2) => { const o = new T.Mesh(new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg || 16), m); o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true; p && p.add(o); return o; };
function pipe(p, a, b, r, m) { const A3 = new T.Vector3(...a), B3 = new T.Vector3(...b), d = B3.clone().sub(A3), l = d.length(); const o = new T.Mesh(new T.CylinderGeometry(r, r, l, 10), m); o.position.copy(A3).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; p.add(o); return o; }
function slab(p, a, b, w, thick, m) { const A3 = new T.Vector3(...a), B3 = new T.Vector3(...b), d = B3.clone().sub(A3), l = d.length(); const o = new T.Mesh(new T.BoxGeometry(l, thick, w), m); o.position.copy(A3).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), d.normalize()); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }
const metal = mat(0x8f979e, { metalness: .55, roughness: .45 }), dark = mat(0x30353b, { roughness: .7 }), red = mat(0xc9372a, { roughness: .55 }), white = mat(0xeef1f3, { roughness: .6 }), yellow = mat(0xf2c200, { roughness: .6 });

function hall(p, x, z, w, h, d, o) {
  const wall = o.wall || '#cfd6dc', fo = Object.assign({ wall, trim: o.trim, accent: o.accent, plinth: o.plinth, stripe: o.stripe }, o.front || {});
  const sd = Object.assign({ wall, trim: o.trim, plinth: o.plinth, stripe: o.stripe }, o.side || {}), bk = Object.assign({ wall, trim: o.trim, plinth: o.plinth }, o.back || {});
  const M = c => new T.MeshStandardMaterial({ map: tex(c), roughness: .78, metalness: .05 });
  const roof = new T.MeshStandardMaterial({ map: tex(roofTex(o.roof || '#7d868d'), null), roughness: .6, metalness: .3 });
  const mats = [M(facade(d, h, sd)), M(facade(d, h, sd)), roof, mat(0x555555), M(facade(w, h, fo)), M(facade(w, h, bk))];
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mats); m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; p.add(m);
  box(p, w + .3, .22, d + .3, mat(o.cap || 0xdde1e4), x, h, z);          // Attika
  return m;
}
function gable(p, x, y, z, w, rh, d, col) {
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, rh); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); const m = new T.Mesh(g, [mat(col, { roughness: .5, metalness: .3 }), new T.MeshStandardMaterial({ map: tex(roofTex('#' + col.toString(16).padStart(6, '0'))), roughness: .55, metalness: .3 })]);
  m.position.set(x, y, z - d / 2); m.castShadow = true; m.receiveShadow = true; p.add(m); return m;
}
function silo(p, x, z, r, h, col, band) {
  const t = tex(ribTex('#' + col.toString(16).padStart(6, '0'), band), [3, 2]); const m = new T.MeshStandardMaterial({ map: t, roughness: .5, metalness: .45 });
  const b = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), m); b.position.set(x, h / 2 + .6, z); b.castShadow = true; b.receiveShadow = true; p.add(b);
  const c = new T.Mesh(new T.ConeGeometry(r, r * .55, 24), m); c.position.set(x, h + .6 + r * .275, z); c.castShadow = true; p.add(c);
  cyl(p, r + .12, .6, mat(0x5b6168), x, 0, z, 24);
  box(p, .08, h, .25, dark, x + r + .1, .6, z);                       // Leiter
  for (let k = 0; k < h / .8; k++) box(p, .5, .05, .05, dark, x + r + .2, .9 + k * .8, z, false);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .6; box(p, .18, .6, .18, dark, x + Math.cos(a) * (r - .15), 0, z + Math.sin(a) * (r - .15)); }
}
function stack(p, x, z, r, h) {
  const c = cv(64, 128), g = c.getContext('2d'); for (let y = 0; y < 128; y += 32) { g.fillStyle = (y / 32) % 2 ? '#e9ecef' : '#c9372a'; g.fillRect(0, y, 64, 32); }
  const m = new T.MeshStandardMaterial({ map: tex(c), roughness: .6 }); const s = new T.Mesh(new T.CylinderGeometry(r * .75, r, h, 18), m); s.position.set(x, h / 2, z); s.castShadow = true; p.add(s);
  cyl(p, r * .85, .25, dark, x, h, z, 18);
}
function lamp(p, x, z, rot) { cyl(p, .08, 4.6, dark, x, 0, z, 8); const a = box(p, .9, .12, .3, dark, x + (rot || 0) * .5, 4.5, z); box(p, .8, .06, .24, mat(0xfff2c2, { emissive: 0xffd88a, emissiveIntensity: .8 }), x + (rot || 0) * .5, 4.42, z, false); }
function fence(p, x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.round(d / 1.6), ang = Math.atan2(x1 - x0, z1 - z0); const f = new T.Group(); f.position.set(x0, 0, z0); f.rotation.y = ang - Math.PI / 2 * 0; p.add(f);
  for (let k = 0; k <= n; k++) box(f, .12, 1.7, .12, dark, 0, 0, d * k / n, false);
  const r1 = box(f, .05, .05, d, metal, 0, 1.5, d / 2, false), r2 = box(f, .05, .05, d, metal, 0, .5, d / 2, false); box(f, .02, 1.1, d, mat(0x6e777f, { transparent: true, opacity: .45 }), 0, .45, d / 2, false); }
function pallet(p, x, y, z) { box(p, 1.5, .14, 1.1, mat(0xb88a52), x, y, z, false); }

/* ---------- Gebäude ---------- */
A.infos = [];
const BNAME = ['s_annahme', 's_silos', 's_refiner', 's_form', 's_ship'];
A.glb = {};
// Platzhalter bis die Blender-Modelle geladen sind (sie liegen eingebettet vor, das dauert Sekundenbruchteile) + bewegliche Teile
A.makeBuilding = function (i, parent) {
  const g = new T.Group(); g.position.set(C.BX[i], 0, -4); parent.add(g);
  const info = { g, annex: [], dyn: null, steam: [] };
  const bl = new T.Mesh(new T.PlaneGeometry(14, 13), new T.MeshBasicMaterial({ map: tex(blobTex()), transparent: true, depthWrite: false })); bl.rotation.x = -Math.PI / 2; bl.position.y = .03; g.add(bl);
  box(g, 7, 4, 6, mat([0xc9a46a, 0xc8d3dc, 0xb9d6d2, 0xe1c8a2, 0xe4e8eb][i]), 0, 0, 0);
  const puff = (x, y, z, n) => { for (let k = 0; k < n; k++) { const s2 = new T.Mesh(new T.SphereGeometry(.5, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthWrite: false })); s2.userData = { x, y, z, ph: k / n }; g.add(s2); info.steam.push(s2); } };
  if (i === 0) {                 // Annahmebunker: Hackschnitzel-Haufen wächst mit dem Lager
    const mound = new T.Mesh(new T.ConeGeometry(2.2, 1.9, 24), mat(0xc9a46a, { roughness: 1 })); mound.position.set(0, .34 + .95, -.9); mound.castShadow = true; g.add(mound); info.pile = mound; info.dyn = [mound];
  } else if (i === 2) {          // Kocher + Trockner: Dampf, Faserballen
    puff(1.2, 9.2, -3.6, 4); puff(-2.3, 9.0, -1.6, 3);
    const bales = []; for (let k = 0; k < 6; k++) bales.push(box(g, 1.3, .9, .9, mat(0xe7dcc0), 6.0, .22 + Math.floor(k / 3) * .9, -1.9 + (k % 3) * .95)); info.dyn2 = bales;
  } else if (i === 3) {          // Presse: Prozessdampf
    puff(-.1, 8.4, -3, 4); puff(3.4, 7.2, -3.5, 3);
  } else if (i === 4) {          // Lager: Paletten mit Dämmplatten (Menge = Lagerstand)
    const st = [], wrap = mat(0xf0f3f4, { roughness: .35, metalness: .1 });
    for (let pl = 0; pl < 8; pl++) { const px = 7.0 + (pl % 4) * 1.75, pz = -2.2 + Math.floor(pl / 4) * 1.5; pallet(g, px, .22, pz); for (let k = 0; k < 5; k++) st.push(box(g, 1.4, .3, 1.0, k % 2 ? wrap : mat(0xdcb878), px, .36 + k * .3, pz)); }
    info.dyn = st.sort((a, b) => a.position.y - b.position.y);
  }
  // Ausbaustufen (Stufe 5/10/15/20): Büro, Zusatzsilos, Solarfläche, Parkplatz
  const ax = new T.Group(); g.add(ax);
  const a1 = hall(ax, 0, 0, 2.6, 2.6, 3.2, { wall: '#d9dee2', trim: '#eef0f2', accent: '#2b8fe0', front: { sign: 'BÜRO', win: { n: 1, y: 1.2, h: .9, w: .9 } }, side: { win: { n: 1, y: 1.2, h: .9, w: .8 } } }); a1.position.set(-6.6, 1.3, 2.2); a1.visible = false;
  const a2 = new T.Group(); a2.visible = false; g.add(a2); cyl(a2, .9, 3.2, mat(0xe3e7ea, { metalness: .4 }), -7.2, 0, 2.2, 18); cyl(a2, .9, 3.2, mat(0xe3e7ea, { metalness: .4 }), -7.2, 0, -.2, 18);
  const a3 = new T.Group(); a3.visible = false; g.add(a3); [0, 1, 2].forEach(k => box(a3, 3.2, .12, 1.6, mat(0x16275a, { metalness: .6, roughness: .25 }), 7.4, .9, -3.4 - k * 1.9, false).rotation.x = -.35);
  const a4 = new T.Group(); a4.visible = false; g.add(a4); [-2, 0, 2].forEach(x => box(a4, 1.3, .15, 1.3, mat(0x16275a, { metalness: .6, roughness: .25 }), x, .25, 5.0, false));
  info.annex = [[5, a1], [10, a2], [15, a3], [20, a4]];
  info.keep = new Set([bl, ax, a2, a3, a4].concat(info.dyn || [], info.dyn2 || [], info.steam));
  info.idx = i; A.infos.push(info);
  return info;
};

/* ---------- Fahrzeuge ---------- */
const sideCache = {};
A.makeTruck = function (dir) {
  const tm = A.glb['truck_' + dir];
  if (tm) { const g = new T.Group(); g.add(prep(tm.clone(true))); const cargo = new T.Group(); cargo.position.set(0, 1.1, .85 * 0 - .85); g.add(cargo);
    if (dir === 'in') { const h = new T.Mesh(new T.SphereGeometry(1, 14, 8), mat(0xc9a46a, { roughness: 1 })); h.scale.set(1.0, .55, 1.7); h.position.set(0, .35, 0); h.castShadow = true; cargo.add(h); }
    g.userData.cargo = cargo; return g; }
  const g = new T.Group(), body = dir === 'in' ? 0x2f6fa8 : 0xc9372a, M = c => mat(c);
  const cab = box(g, 2.0, 1.55, 1.5, M(body), 0, .55, 1.65); box(g, 1.95, .5, 1.3, M(body), 0, .35, 2.05);
  box(g, 1.7, .75, .06, mat(0x9fd0ea, { metalness: .5, roughness: .15 }), 0, 1.35, 2.43, false); box(g, 1.9, .06, .9, mat(body), 0, 2.1, 1.9, false);
  box(g, 1.7, .5, .06, dark, 0, .5, 2.8, false); [-.7, .7].forEach(x => box(g, .3, .18, .08, mat(0xfff7d6, { emissive: 0xffe9a0, emissiveIntensity: .9 }), x, .95, 2.8, false));
  box(g, .2, .5, .12, dark, -1.1, 1.3, 2.3, false); box(g, .2, .5, .12, dark, 1.1, 1.3, 2.3, false);
  box(g, 2.0, .35, 3.4, mat(0x3a4046), 0, .55, -.9);
  [[-1, 1.7], [1, 1.7], [-1, -.3], [1, -.3], [-1, -1.7], [1, -1.7]].forEach(w => { const c = cyl(g, .45, .38, mat(0x17191c), w[0] * 1.0, 0, w[1], 14); c.rotation.z = Math.PI / 2; c.position.y = .45; const hub = cyl(g, .22, .4, mat(0xb8bec4, { metalness: .6 }), w[0] * 1.0, 0, w[1], 10); hub.rotation.z = Math.PI / 2; hub.position.y = .45; });
  const cargo = new T.Group(); cargo.position.set(0, .95, -.9); g.add(cargo);
  if (dir === 'in') {
    [-1, 1].forEach(x => [-2.2, 0, 2.2].forEach(z => box(cargo, .1, 1.6, .1, dark, x * .95, 0, z * .75)));
    const h = new T.Mesh(new T.SphereGeometry(1, 14, 8), mat(0xc9a46a, { roughness: 1 })); h.scale.set(1.0, .55, 1.7); h.position.set(0, .3, 0); cargo.add(h);
  } else {
    if (!sideCache.out) sideCache.out = new T.MeshStandardMaterial({ map: tex(truckSideTex('#c9372a')), roughness: .6 });
    const sm = sideCache.out, trl = new T.Mesh(new T.BoxGeometry(2.1, 2.2, 3.3), [sm, sm, mat(0xe9ecef), mat(0x333333), mat(0xe9ecef), mat(0xe9ecef)]); trl.position.set(0, 2.0, -.9); trl.castShadow = true; g.add(trl);
  }
  g.userData.cargo = cargo; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
};

/* ---------- Umgebung ---------- */
function ribbon(path, w, m) {
  const P = path.pts, pos = [], uv = [], idx = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    pos.push(P[i].x - dz * w / 2, .07, P[i].z + dx * w / 2, P[i].x + dz * w / 2, .07, P[i].z - dx * w / 2); const v = path.cum[i] / 8; uv.push(0, v, 1, v);
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const o = new T.Mesh(g, m); o.receiveShadow = true; return o;
}
A.makeWorld = function (scene) {
  const grass = new T.Mesh(new T.PlaneGeometry(500, 500), new T.MeshStandardMaterial({ map: tex(grassTex(), [90, 90]), roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const pz = new T.Mesh(new T.PlaneGeometry(118, 11), new T.MeshStandardMaterial({ map: tex(plazaTex(), [30, 3]), roughness: .95 })); pz.rotation.x = -Math.PI / 2; pz.position.set(3, .04, -3.2); pz.receiveShadow = true; scene.add(pz);
  const am = new T.MeshStandardMaterial({ map: tex(asphaltTex()), roughness: .95 });
  scene.add(ribbon(C.PATHS.in, 4.6, am)); scene.add(ribbon(C.PATHS.out, 4.6, am));
  // Bordstein-Streifen entlang der Plaza
  box(scene, 118, .2, .3, mat(0xd8dadb), 3, 0, .9, false);
  // Lampen
  const lampG = new T.Group(); A.lampPos = [];
  for (let x = -56; x <= 60; x += 7) { if (Math.abs(x + 23.5) < 4.5 || Math.abs(x - 29) < 4.5) continue; lamp(lampG, x, .45, 1); A.lampPos.push(x); }
  scene.add(lampG); A.lampG = lampG; A.vegG = null;
  // Zäune hinter dem Werk
  const fz = -38; fence(scene, -52, fz, 56, fz); fence(scene, -52, fz, -52, 8); fence(scene, 56, fz, 56, 8);
  // Hofflächen hinter den Hallen (Schotter, Rohrbrücke)
  const yard = new T.Mesh(new T.PlaneGeometry(112, 31), new T.MeshStandardMaterial({ map: tex(gravelTex(), [28, 8]), roughness: 1 })); yard.rotation.x = -Math.PI / 2; yard.position.set(2, .035, -22.5); yard.receiveShadow = true; scene.add(yard);
  // Bäume und Büsche (feste Verteilung)
  const tr = new T.Group(); seed = 7;
  const leaf = [0x2f6b3a, 0x3d8044, 0x4f9150, 0x2a5e35].map(c => mat(c, { roughness: .9 }));
  for (let k = 0; k < 120; k++) {
    const x = -75 + rnd() * 150, z = -70 + rnd() * 120; if (z > -40 && z < 25 && Math.abs(x) < 60) continue;
    const h = 3 + rnd() * 3.5, mm = leaf[k % 4]; cyl(tr, .22 + rnd() * .1, h * .45, mat(0x6b4a2b), x, 0, z, 6);
    if (k % 3 === 0) { const s = new T.Mesh(new T.IcosahedronGeometry(1.4 + rnd(), 1), mm); s.scale.y = .9; s.position.set(x, h * .55 + 1, z); s.castShadow = true; tr.add(s); }
    else for (let c = 0; c < 3; c++) { const cn = new T.Mesh(new T.ConeGeometry(1.7 - c * .35, h * .5, 8), mm); cn.position.set(x, h * .35 + c * h * .22 + h * .2, z); cn.castShadow = true; tr.add(cn); }
  }
  for (let k = 0; k < 60; k++) { const x = -50 + rnd() * 100, z = -41; if (z > -9.3) continue; const b = new T.Mesh(new T.IcosahedronGeometry(.6 + rnd() * .5, 1), leaf[k % 4]); b.position.set(x, .4, -11 - rnd() * 2); b.castShadow = true; tr.add(b); }
  scene.add(tr); A.vegG = tr; A.scene = scene;
  // Himmel (Verlauf)
  const sc = cv(16, 256), g = sc.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fb2e8'); gr.addColorStop(.55, '#bfe0f3'); gr.addColorStop(1, '#e8f2f6'); g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const st = new T.CanvasTexture(sc); st.encoding = T.sRGBEncoding; scene.background = st;
};
function prep(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
A.swap = function (info) {
  const t = A.glb[BNAME[info.idx]]; if (!t || info.swapped) return; info.swapped = true;
  info.g.children.slice().forEach(c => { if (!info.keep.has(c)) info.g.remove(c); });
  info.g.add(prep(t.clone(true)));
};
A.puffs = []; A.extra = [];
// Blender-Modelle in die Welt setzen: Bäume/Büsche/Lampen als Instanzen, Kraftwerk und Labor hinter dem Zaun
A.decorate = function () {
  const sc = A.scene; if (!sc || A.decorated || !A.glb.tree_a) return; A.decorated = true;
  const inst = (name, list) => {
    const root3 = A.glb[name]; if (!root3 || !list.length) return; root3.updateMatrixWorld(true);
    root3.traverse(m => { if (!m.isMesh) return; const im = new T.InstancedMesh(m.geometry, m.material, list.length), mm = new T.Matrix4(), q = new T.Matrix4();
      list.forEach((o, i) => { q.makeRotationY(o.r).setPosition(o.x, 0, o.z); q.multiply(new T.Matrix4().makeScale(o.s, o.s, o.s)); mm.multiplyMatrices(q, m.matrixWorld); im.setMatrixAt(i, mm); });
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; sc.add(im); });
  };
  let sd = 11; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const A_ = [], B_ = [], K_ = [];
  for (let k = 0; k < 150; k++) {
    const x = -78 + r() * 156, z = -72 + r() * 124;
    if (z > -41 && z < 25 && x > -58 && x < 62) continue;                       // Werk, Straßen, Hof
    (k % 3 === 0 ? A_ : B_).push({ x, z, r: r() * 6.28, s: .9 + r() * .6 });
  }
  for (let k = 0; k < 70; k++) K_.push({ x: -56 + r() * 116, z: -40.5 - r() * 2.5, r: r() * 6.28, s: .8 + r() * .7 });
  inst('tree_a', A_); inst('tree_b', B_); inst('bush', K_);
  if (A.vegG) { sc.remove(A.vegG); A.vegG = null; }
  if (A.glb.lamp && A.lampG) { sc.remove(A.lampG); inst('lamp', A.lampPos.map(x => ({ x, z: .45, r: 0, s: 1 }))); }
  const put = (name, x, z, ry) => { const m = A.glb[name]; if (!m) return null; const g = new T.Group(); g.add(prep(m.clone(true))); g.position.set(x, 0, z); g.rotation.y = ry || 0; sc.add(g); return g; };
  const PL = root.Plant, gb = put('bhkw', PL.KW.x, PL.KW.z, 0), gl = put('labor', PL.LAB.x, PL.LAB.z, 0); put('s_filter', PL.FI.x, PL.FI.z, 0); put('s_brennstoff', PL.BR.x, PL.BR.z, 0);
  if (gb) A.extra.push({ g: gb, i: 5, x: PL.KW.x, y: 13.2, z: PL.KW.z }); if (gl) A.extra.push({ g: gl, i: 6, x: PL.LAB.x, y: 13, z: PL.LAB.z });
  // Rauch am Schornstein des Kraftwerks (Mündung laut Modell bei x 2,25 / y 11,6 / z −1,9)
  const sm = new T.MeshStandardMaterial({ color: 0xf2f2f2, transparent: true, opacity: .6, roughness: 1, depthWrite: false });
  for (let k = 0; k < 14; k++) { const s2 = new T.Mesh(new T.SphereGeometry(.7, 8, 6), sm.clone()); s2.userData.ph = (k % 7) / 7; s2.userData.k = k; sc.add(s2); A.puffs.push(s2); }
};
A.tick = function (time, lvl) {
  for (const s2 of A.puffs) { s2.visible = s2.userData.k < 3 + (lvl || 1) * 1.5; if (!s2.visible) continue; const u = (time * 0.12 + s2.userData.ph) % 1; s2.position.set(root.Plant.KW.x + 2.25 + u * 5, 11.6 + u * 9, root.Plant.KW.z - 1.9 + u * 2); s2.scale.setScalar(.6 + u * 2.4); s2.material.opacity = .55 * (1 - u); }
};
A.loadModels = function (done) {
  const data = root.MODELDATA || {}, names = Object.keys(data); let left = names.length; if (!left) return done && done(0);
  const ld = new T.GLTFLoader(); let ok = 0;
  names.forEach(n => {
    const bin = atob(data[n]), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    ld.parse(u.buffer, '', gl => { gl.scene.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m && m.metalness > .3) m.metalness = .3; }); }); A.glb[n] = gl.scene; ok++; if (--left === 0) done && done(ok); }, err => { console.warn('Modell fehlgeschlagen', n, err); if (--left === 0) done && done(ok); });
  });
};
A.box = box;
root.Art = A;
})(window);
