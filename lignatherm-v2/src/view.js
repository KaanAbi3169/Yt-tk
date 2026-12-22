/* Darstellung (Three.js). Liest nur den Spielzustand – verändert ihn nie.
   Fahrzeuge werden aus der Bogenlänge s der Kernlogik positioniert → keine eigene Bewegung, kein Zittern. */
(function (root) {
'use strict';
const C = root.Core, T = root.THREE;
const V = { sel: -1, onPick: null, quality: 2 };
let renderer, scene, camera, S, canvas, labelsEl, fxEl;
const cam = { tx: 1, tz: 2, dist: 52, az: 0.35, pol: 0.95 };
const mats = {};
const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return mats[k] || (mats[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0.05 }, o || {}))); };
function box(w, h, d, c, x, y, z, parent, shadow) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); m.castShadow = shadow !== false; m.receiveShadow = true; parent && parent.add(m); return m;
}
function cyl(r, h, c, x, y, z, parent, seg, rotZ) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg || 14), mat(c)); m.position.set(x, y + h / 2, z); if (rotZ) { m.rotation.z = Math.PI / 2; m.position.y = y + r; } m.castShadow = true; m.receiveShadow = true; parent && parent.add(m); return m;
}
const bld = [], belts = [], items = [], labels = [], truckMesh = new Map(), steam = [];
const COL = { log: 0x8a5a2b, chip: 0xc9a46a, fiber: 0xe8dcc0, board: 0xd9b36c };
const ITEMCOL = [COL.log, COL.chip, COL.fiber, COL.board];

function ribbon(path, w, c, y) {
  const P = path.pts, pos = [], idx = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    pos.push(P[i].x - dz * w / 2, y, P[i].z + dx * w / 2, P[i].x + dz * w / 2, y, P[i].z - dx * w / 2);
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: 1, side: T.DoubleSide })); m.receiveShadow = true; return m;
}

function annex(g, w, d, lv) {     // sichtbare Ausbaustufen: Anbau ab 5 / 10 / 20, Solardach ab 15
  const a = [];
  const a1 = box(2.4, 2.6, 3, 0xaab4bd, w / 2 + 1.2, 0, d / 2 - 1.5, g); const a2 = box(2.4, 3.4, 3, 0x95a1ac, -w / 2 - 1.2, 0, -d / 2 + 1.5, g);
  const a3 = box(3, 2.2, 2.4, 0xb9c2c9, 0, 0, d / 2 + 1.2, g);
  const sol = box(w - 1, 0.15, 2.4, 0x1b2c55, 0, 4.6, 0, g); sol.visible = false;
  a.push([5, a1], [10, a2], [20, a3], [15, sol]); return a;
}
function building(i) {
  const g = new T.Group(); g.position.set(C.BX[i], 0, -4); scene.add(g);
  const W = 7, D = 6; const info = { g, annex: [], dyn: null };
  box(W + 1.6, 0.25, D + 1.6, 0xb7b9ba, 0, 0, 0, g, false);
  if (i === 0) {            // Rundholzplatz: Holzstapel + Portalkran
    const logs = []; for (let k = 0; k < 48; k++) { const col = k % 6, row = Math.floor(k / 6);
      const m = cyl(0.42, 2.6, COL.log, 0, 0, 0, g, 10, true); m.rotation.set(Math.PI / 2, 0, 0); m.position.set(-2.4 + col * 0.96, 0.45 + (row % 4) * 0.78, -1.6 + Math.floor(row / 4) * 3.2); logs.push(m); }
    info.dyn = logs;
    [-3.6, 3.6].forEach(x => { [-2.6, 2.6].forEach(z => box(0.35, 5.2, 0.35, 0xd0412e, x, 0, z, g)); box(0.5, 0.5, 6.2, 0xd0412e, x, 5.2, 0, g); });
    box(7.6, 0.5, 0.6, 0xd0412e, 0, 5.4, 0, g);
  } else if (i === 1) {     // Hackerei: Halle, Trichter, Zyklon
    box(W, 4, D, 0x6f8fa8, 0, 0, 0, g); const r = box(W + .3, .5, D + .3, 0x4f6a80, 0, 4, 0, g);
    const hop = new T.Mesh(new T.ConeGeometry(1.6, 2.4, 4), mat(0x8a8f94)); hop.rotation.x = Math.PI; hop.rotation.y = Math.PI / 4; hop.position.set(-W / 2 - 1.2, 4.3, 0); hop.castShadow = true; g.add(hop);
    cyl(0.9, 3, 0x9aa3ab, 2, 4.5, 0.5, g); const c = new T.Mesh(new T.ConeGeometry(0.9, 1.4, 14), mat(0x9aa3ab)); c.rotation.x = Math.PI; c.position.set(2, 4.2, 0.5); g.add(c);
    cyl(0.35, 4.5, 0x7a838b, -1.5, 4.5, -1.5, g);
  } else if (i === 2) {     // Faserwerk: Sheddach, Schornstein, Tanks
    box(W + 1, 4.4, D, 0x4f9d93, 0, 0, 0, g);
    for (let k = 0; k < 3; k++) { const s = new T.Mesh(new T.BoxGeometry(2.6, 1.6, D), mat(0x3d7f76)); s.position.set(-2.8 + k * 2.8, 4.4 + 0.5, 0); s.rotation.z = -0.35; s.castShadow = true; g.add(s); }
    cyl(0.6, 10, 0xc8cdd1, 3.2, 4.4, -1.8, g, 16); cyl(0.7, 0.4, 0xd0412e, 3.2, 14.2, -1.8, g, 16);
    cyl(1.3, 3.6, 0xe9eef2, -W / 2 - 1.6, 0, 1.4, g, 18); cyl(1.3, 3.6, 0xe9eef2, -W / 2 - 1.6, 0, -1.4, g, 18);
  } else if (i === 3) {     // Presse & Trockner: lange Halle, zwei Schlote, Dampf
    box(W + 1.5, 4.6, D, 0xc7803a, 0, 0, 0, g); box(W + 1.8, 0.4, D + .3, 0x8f5a28, 0, 4.6, 0, g);
    cyl(0.55, 8, 0x8b9096, -2.4, 5, 0, g, 14); cyl(0.55, 7, 0x8b9096, -0.9, 5, 0, g, 14);
    for (let k = 0; k < 8; k++) { const s = new T.Mesh(new T.SphereGeometry(0.5, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); s.userData = { x: k < 4 ? -2.4 : -0.9, y: k < 4 ? 13.2 : 12.2, ph: (k % 4) / 4 }; g.add(s); steam.push(s); }
    for (let k = 0; k < 3; k++) box(1.6, 1.2, 1.6, 0xa9afb4, 2.2 + k * 0.1, 4.6, -1.8 + k * 1.8, g);
  } else {                  // Versandlager: Halle mit Rolltoren + Plattenstapel
    box(W + 1, 4, D, 0xd9dde0, 0, 0, 0, g); box(W + 1.2, 0.3, D + .3, 0x8a98a3, 0, 4, 0, g);
    for (let k = 0; k < 3; k++) box(1.8, 2.6, 0.1, 0x8f9aa3, -2.2 + k * 2.2, 0, D / 2 + 0.05, g);
    const st = []; for (let k = 0; k < 40; k++) { const col = k % 5, lay = Math.floor(k / 5); const m = box(1.7, 0.28, 1.1, COL.board, -3.8 + col * 1.9, 0.29 * lay, -D / 2 - 2.4, g); st.push(m); }
    info.dyn = st;
  }
  info.annex = annex(g, W, D, 1);
  bld.push(info);
  const el = document.createElement('div'); el.className = 'lab'; el.innerHTML = '<b></b><i></i>'; labelsEl.appendChild(el); labels.push(el);
}
function belt(i) {
  const x0 = C.BX[i] + 4.6, x1 = C.BX[i + 1] - 4.6, L = x1 - x0;
  const m = box(L, 0.35, 1.1, 0x2f343a, (x0 + x1) / 2, 0.15, -4, scene, false); belts.push({ x0, x1 });
  box(L, 0.08, 0.12, 0xf2c200, (x0 + x1) / 2, 0.5, -4.55, scene, false); box(L, 0.08, 0.12, 0xf2c200, (x0 + x1) / 2, 0.5, -3.45, scene, false);
}
function truckModel(dir) {
  const g = new T.Group(), body = dir === 'in' ? 0x3b6ea5 : 0xd0412e;
  box(1.9, 1.6, 1.4, body, 0, 0.5, 1.6, g); box(1.5, 0.7, 0.1, 0xbfe3f5, 0, 1.2, 2.32, g, false);
  box(2.0, 0.3, 3.1, 0x444b52, 0, 0.5, -0.9, g); box(2.0, 1.7, 3.1, dir === 'in' ? 0xe9ecef : 0xf4f6f7, 0, 0.8, -0.9, g);
  [[-1, 1.5], [1, 1.5], [-1, -1.4], [1, -1.4], [-1, -0.2], [1, -0.2]].forEach(w => { const c = cyl(0.42, 0.35, 0x1d1f22, w[0] * 1.0, 0, w[1], g, 12, false); c.rotation.z = Math.PI / 2; c.position.y = 0.42; });
  const cargo = new T.Group(); cargo.position.set(0, 2.5, -0.9); g.add(cargo);
  if (dir === 'in') { for (let k = 0; k < 6; k++) { const l = cyl(0.3, 2.8, COL.log, -0.6 + (k % 3) * 0.6, 0, 0, cargo, 8, false); l.rotation.x = Math.PI / 2; l.position.set(-0.6 + (k % 3) * 0.6, 0.0 + Math.floor(k / 3) * 0.55, 0); } }
  else { for (let k = 0; k < 3; k++) box(1.7, 0.45, 2.7, COL.board, 0, k * 0.5 - 0.1, 0, cargo); }
  g.userData.cargo = cargo; g.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); return g;
}
function lights() {
  scene.add(new T.HemisphereLight(0xdfeeff, 0x6b7a55, 0.6));
  const d = new T.DirectionalLight(0xfff1d6, 0.95); d.position.set(-22, 38, 26); d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048); const c = d.shadow.camera; c.left = -48; c.right = 48; c.top = 32; c.bottom = -30; c.near = 5; c.far = 120; d.shadow.bias = -0.0006; scene.add(d); V.sun = d;
}
function world() {
  scene.background = new T.Color(0xcfe6f2); scene.fog = new T.Fog(0xcfe6f2, 130, 260);
  const g = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: 0x86b15f, roughness: 1 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  box(66, 0.12, 24, 0xa9aeb1, 1, 0, 0.5, scene, false).position.y = 0.0;
  scene.add(ribbon(C.PATHS.in, 4.4, 0x3b4048, 0.07)); scene.add(ribbon(C.PATHS.out, 4.4, 0x3b4048, 0.07));
  // Randbäume (feste Positionen, keine Zufallsbewegung)
  const tr = new T.Group(); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 70; k++) { const x = -60 + r() * 120, z = -28 - r() * 30 + (r() < 0.3 ? 52 : 0); if (Math.abs(x) < 36 && z > -14 && z < 16) continue; if (z > 16 && z < 22) continue;
    const h = 2 + r() * 2; cyl(0.25, h * 0.4, 0x6b4a2b, x, 0, z, tr, 6); const c = new T.Mesh(new T.ConeGeometry(1.2 + r() * .5, h, 7), mat(0x2f6b3a)); c.position.set(x, h * 0.4 + h / 2, z); c.castShadow = true; tr.add(c); }
  scene.add(tr);
}
V.init = function (cv, state, lab, fx) {
  canvas = cv; S = state; labelsEl = lab; fxEl = fx;
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputEncoding = T.sRGBEncoding;
  scene = new T.Scene(); camera = new T.PerspectiveCamera(38, 1, 1, 400);
  lights(); world(); for (let i = 0; i < 5; i++) building(i); for (let i = 0; i < 4; i++) belt(i);
  for (let k = 0; k < 80; k++) { const m = new T.Mesh(new T.BoxGeometry(0.7, 0.5, 0.7), mat(COL.log)); m.visible = false; m.castShadow = true; scene.add(m); items.push({ m, t: 1, i: 0 }); }
  V.setQuality(V.quality); V.resize(); bindInput();
};
V.setQuality = function (q) {
  V.quality = q; const dpr = root.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 0 ? 1 : Math.min(dpr, q === 1 ? 1.5 : 2));
  renderer.shadowMap.enabled = q > 0; V.sun.castShadow = q > 0; V.sun.shadow.mapSize.set(q >= 2 ? 2048 : 1024, q >= 2 ? 2048 : 1024);
  if (V.sun.shadow.map) { V.sun.shadow.map.dispose(); V.sun.shadow.map = null; }
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); V.resize();
};
V.fit = function () {
  const port = (canvas.clientWidth || root.innerWidth) < (canvas.clientHeight || root.innerHeight);
  if (port) Object.assign(cam, { tx: 2, tz: 3, az: 1.42, pol: 0.72, dist: 108 }); else Object.assign(cam, { tx: 1, tz: 2, az: 0.3, pol: 0.95, dist: 56 });
};
V.resize = function () {
  const w = canvas.clientWidth || root.innerWidth, h = canvas.clientHeight || root.innerHeight;
  if (V.lastPort !== (w < h)) { V.lastPort = w < h; V.fit(); }
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
};
function bindInput() {
  const pts = new Map(); let moved = 0, pinch = 0, start = null;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; start = { x: e.clientX, y: e.clientY }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { const k = cam.dist * 0.0011; cam.tx -= (dx * Math.cos(cam.az) + dy * Math.sin(cam.az) * 1.4) * k * 1.0; cam.tz -= (-dx * Math.sin(cam.az) + dy * Math.cos(cam.az) * 1.4) * k * 1.0; }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.dist *= pinch / d; pinch = d; }
    clampCam();
  });
  const up = e => { const had = pts.delete(e.pointerId); if (had && moved < 8 && start && pts.size === 0) pick(e.clientX, e.clientY); if (pts.size < 2) pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.001); clampCam(); }, { passive: false });
}
function clampCam() { cam.dist = Math.min(130, Math.max(20, cam.dist)); cam.tx = Math.min(34, Math.max(-34, cam.tx)); cam.tz = Math.min(14, Math.max(-12, cam.tz)); }
function pick(x, y) {
  const r = canvas.getBoundingClientRect(), v = new T.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  const rc = new T.Raycaster(); rc.setFromCamera(v, camera);
  let best = -1, bd = 1e9;
  bld.forEach((b, i) => { const hit = rc.intersectObject(b.g, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = i; } });
  V.sel = best; V.onPick && V.onPick(best);
}
V.focus = i => { if (i >= 0) { cam.tx += (C.BX[i] - cam.tx) * 0.6; } };
const fmt = c => (c / 100).toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €';
V.floatText = function (txt, wx, wz, cls) {
  const p = new T.Vector3(wx, 3, wz).project(camera), el = document.createElement('div'); el.className = 'fl ' + (cls || '');
  el.textContent = txt; el.style.left = ((p.x + 1) / 2 * 100) + '%'; el.style.top = ((1 - p.y) / 2 * 100) + '%'; fxEl.appendChild(el); setTimeout(() => el.remove(), 1400);
};
const STATLAB = { run: 'läuft', starved: 'wartet auf Material', blocked: 'Ausgang voll', idle: '' };
V.frame = function (dt, time) {
  // Kamera
  camera.position.set(cam.tx + Math.sin(cam.az) * Math.sin(cam.pol) * cam.dist, Math.cos(cam.pol) * cam.dist, cam.tz + Math.cos(cam.az) * Math.sin(cam.pol) * cam.dist);
  camera.lookAt(cam.tx, 0, cam.tz);
  // Ereignisse aus dem Kern → Zierelemente
  for (const e of S.ev) {
    if (e.k === 'belt') { const it = items.find(x => x.t >= 1); if (it) { it.t = 0; it.i = e.i; it.m.material = mat(ITEMCOL[e.i]); it.m.visible = true; } }
    else if (e.k === 'earn' && e.why === 'sale') V.floatText('+' + fmt(e.c), C.PATHS.out.at(C.PATHS.out.dockS).x, 2, 'g');
  }
  S.ev.length = 0;
  for (const it of items) if (it.t < 1) { it.t += dt / 1.1; const b = belts[it.i]; if (it.t >= 1) { it.m.visible = false; continue; } it.m.position.set(b.x0 + (b.x1 - b.x0) * it.t, 0.65, -4); }
  // Gebäude: Bestände, Ausbaustufen, Beschriftung
  const keys = ['yard', 'chip', 'fiber', 'press', 'ship'];
  bld.forEach((b, i) => {
    const lv = S.lvl[keys[i]]; b.annex.forEach(a => { a[1].visible = lv >= a[0]; });
    if (i === 0) { const n = Math.ceil(b.dyn.length * S.buf[0] / C.yardCap(S)); b.dyn.forEach((m, k) => { m.visible = k < n; }); }
    if (i === 4) { const n = Math.ceil(b.dyn.length * S.buf[3] / C.shipCap(S)); b.dyn.forEach((m, k) => { m.visible = k < n; }); }
    const st = C.stageStatus(S, i), L = labels[i], p = new T.Vector3(C.BX[i], 7.5, -4).project(camera);
    L.style.left = ((p.x + 1) / 2 * 100) + '%'; L.style.top = ((1 - p.y) / 2 * 100) + '%'; L.className = 'lab s-' + st + (V.sel === i ? ' sel' : '');
    L.firstChild.textContent = C.STAGES[i].name + ' · ' + lv; L.lastChild.textContent = i === 0 ? S.buf[0] + ' / ' + C.yardCap(S) : i === 4 ? S.buf[3] + ' / ' + C.shipCap(S) : STATLAB[st];
  });
  steam.forEach(s => { const u = (time * 0.35 + s.userData.ph) % 1; s.position.set(s.userData.x + Math.sin(u * 6) * 0.3, s.userData.y + u * 4, 0); s.scale.setScalar(0.6 + u * 1.6); s.material.opacity = 0.6 * (1 - u); s.visible = S.buf[2] > 0 && S.buf[3] < C.shipCap(S); });
  // LKW
  const alive = new Set();
  for (const dir of ['in', 'out']) {
    const P = C.PATHS[dir], list = S.trucks.filter(t => t.dir === dir).sort((a, b) => b.s - a.s);
    for (const t of list) {
      const a = Math.min(1, S.acc / C.DT), s = (t.ps === undefined ? t.s : t.ps) + (t.s - (t.ps === undefined ? t.s : t.ps)) * a;
      let m = truckMesh.get(t.id); if (!m) { m = truckModel(dir); scene.add(m); truckMesh.set(t.id, m); }
      alive.add(t.id); const q = P.at(s); m.position.set(q.x, 0, q.z); m.rotation.y = q.h;
      m.userData.cargo.visible = dir === 'in' ? t.state !== 'go' : t.cargo > 0;
    }
  }
  truckMesh.forEach((m, id) => { if (!alive.has(id)) { scene.remove(m); truckMesh.delete(id); } });
  renderer.render(scene, camera);
};
V.trucks = truckMesh; V.camera = () => camera; V.cam = cam;
root.View = V;
})(window);
