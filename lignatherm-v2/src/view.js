/* Darstellung (Three.js). Liest nur den Spielzustand – verändert ihn nie.
   Fahrzeuge werden aus der Bogenlänge s der Kernlogik positioniert (Interpolation zwischen zwei Schritten). */
(function (root) {
'use strict';
const C = root.Core, T = root.THREE, Art = root.Art;
const V = { sel: -1, onPick: null, quality: 2 };
let renderer, scene, camera, S, canvas, labelsEl, fxEl;
const cam = { tx: 1, tz: 2, dist: 58, az: 0.35, pol: 0.95, taz: 0.35 };
const bld = [], belts = [], items = [], labels = [], truckMesh = new Map();
const ITEMCOL = [0x8a5a2b, 0xc9a46a, 0xe8dcc0, 0xd9b36c];
const itemMat = ITEMCOL.map(c => Art.mat(c));

function belt(i) {
  const x0 = C.BX[i] + 4.1, x1 = C.BX[i + 1] - 4.1, L = x1 - x0, m = (x0 + x1) / 2;
  Art.box(scene, L, .3, 1.2, Art.mat(0x2b3036), m, .15, -4, false);
  Art.box(scene, L, .1, .12, Art.mat(0xf2c200), m, .45, -4.6, false); Art.box(scene, L, .1, .12, Art.mat(0xf2c200), m, .45, -3.4, false);
  belts.push({ x0, x1 });
}
V.init = function (cv, state, lab, fx) {
  canvas = cv; S = state; labelsEl = lab; fxEl = fx;
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  scene = new T.Scene(); scene.fog = new T.Fog(0xd5e8f1, 120, 300); camera = new T.PerspectiveCamera(38, 1, 1, 500);
  scene.add(new T.HemisphereLight(0xdcecff, 0x6f7f55, 0.7));
  const d = new T.DirectionalLight(0xfff0d2, 1.15); d.position.set(-26, 42, 30); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  const c = d.shadow.camera; c.left = -52; c.right = 52; c.top = 34; c.bottom = -34; c.near = 5; c.far = 140; d.shadow.bias = -0.0005; d.shadow.normalBias = 0.04; scene.add(d); V.sun = d;
  Art.makeWorld(scene);
  for (let i = 0; i < 5; i++) { const b = Art.makeBuilding(i, scene); bld.push(b); const el = document.createElement('div'); el.className = 'lab'; el.innerHTML = '<b></b><i></i>'; labelsEl.appendChild(el); labels.push(el); }
  for (let i = 0; i < 4; i++) belt(i);
  const ig = new T.BoxGeometry(.75, .5, .75);
  for (let k = 0; k < 80; k++) { const m = new T.Mesh(ig, itemMat[0]); m.visible = false; m.castShadow = true; scene.add(m); items.push({ m, t: 1, i: 0 }); }
  V.setQuality(V.quality); V.resize(); bindInput();
  Art.loadModels(n => { Art.infos.forEach(Art.swap); Art.decorate(); V.models = n; Art.extra.forEach(() => { const el = document.createElement('div'); el.className = 'lab'; el.innerHTML = '<b></b><i></i>'; labelsEl.appendChild(el); labels.push(el); }); });
};
V.setQuality = function (q) {
  V.quality = q; const dpr = root.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 0 ? 1 : Math.min(dpr, q === 1 ? 1.5 : 2));
  renderer.shadowMap.enabled = q > 0; V.sun.castShadow = q > 0; const sz = q >= 2 ? 2048 : 1024; V.sun.shadow.mapSize.set(sz, sz);
  if (V.sun.shadow.map) { V.sun.shadow.map.dispose(); V.sun.shadow.map = null; }
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); V.resize();
};
V.fit = function () {
  const port = (canvas.clientWidth || root.innerWidth) < (canvas.clientHeight || root.innerHeight);
  if (port) Object.assign(cam, { tx: 2, tz: 3, az: 1.42, taz: 1.42, pol: 0.72, dist: 108 }); else Object.assign(cam, { tx: 1, tz: 2, az: 0.3, taz: 0.3, pol: 0.95, dist: 58 });
};
V.resize = function () {
  const w = canvas.clientWidth || root.innerWidth, h = canvas.clientHeight || root.innerHeight;
  if (V.lastPort !== (w < h)) { V.lastPort = w < h; V.fit(); }
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
};
V.rotate = d => { cam.taz += d; };
V.reset = () => V.fit();
function clampCam() { cam.dist = Math.min(150, Math.max(18, cam.dist)); cam.pol = Math.min(1.25, Math.max(0.35, cam.pol)); cam.tx = Math.min(36, Math.max(-36, cam.tx)); cam.tz = Math.min(16, Math.max(-14, cam.tz)); }
function pan(dx, dy) {
  const k = cam.dist * 0.0016, rx = Math.cos(cam.az), rz = -Math.sin(cam.az), fx = -Math.sin(cam.az), fz = -Math.cos(cam.az);
  cam.tx += -rx * dx * k + fx * dy * k * 1.5; cam.tz += -rz * dx * k + fz * dy * k * 1.5;
}
function bindInput() {
  // 1 Finger = über die Karte fahren · 2 Finger = drehen (Drehbewegung), neigen (beide hoch/runter), zoomen (spreizen)
  const pts = new Map(); let moved = 0, pinch = 0, ang = 0, mid = null, downBtn = 0;
  const midOf = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; downBtn = e.button; if (pts.size === 2) { mid = midOf(); pinch = mid.d; ang = mid.a; } });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) {
      if (downBtn === 2 || e.shiftKey) { cam.az -= dx * 0.008; cam.taz = cam.az; cam.pol -= dy * 0.006; }   // Maus: rechte Taste/Shift = drehen
      else pan(dx, dy);                                                                                 // Finger / linke Taste = fahren
    } else if (pts.size === 2) {
      const m = midOf(); let da = m.a - ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      cam.az += da; cam.taz = cam.az; /* Kamera dreht mit den Fingern */ cam.pol -= (m.y - mid.y) * 0.006;
      if (pinch > 0 && m.d > 0) cam.dist *= pinch / m.d;
      mid = m; pinch = m.d; ang = m.a;
    }
    clampCam();
  });
  const up = e => { const had = pts.delete(e.pointerId); if (had && moved < 8 && pts.size === 0) pick(e.clientX, e.clientY); if (pts.size < 2) pinch = 0; if (pts.size === 1) { /* verbleibender Finger fährt weiter, ohne Sprung */ } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.001); clampCam(); }, { passive: false });
  root.addEventListener('keydown', e => { if (e.key === 'q' || e.key === 'ArrowLeft') V.rotate(-Math.PI / 8); if (e.key === 'e' || e.key === 'ArrowRight') V.rotate(Math.PI / 8); });
}
function pick(x, y) {
  const r = canvas.getBoundingClientRect(), v = new T.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  const rc = new T.Raycaster(); rc.setFromCamera(v, camera); let best = -1, bd = 1e9;
  bld.forEach((b, i) => { const hit = rc.intersectObject(b.g, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = i; } });
  Art.extra.forEach(e => { const hit = rc.intersectObject(e.g, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = e.i; } });
  V.sel = best; V.onPick && V.onPick(best);
}
const fmt = c => (c / 100).toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €';
V.floatText = function (txt, wx, wz, cls) {
  if (fxEl.children.length >= 8) return;          // bei Ereignis-Schwall (z. B. nach Rückkehr in die App) nicht fluten
  const p = new T.Vector3(wx, 3, wz).project(camera), el = document.createElement('div'); el.className = 'fl ' + (cls || '');
  el.textContent = txt; el.style.left = ((p.x + 1) / 2 * 100) + '%'; el.style.top = ((1 - p.y) / 2 * 100) + '%'; fxEl.appendChild(el); setTimeout(() => el.remove(), 1400);
};
const STATLAB = { run: 'läuft', starved: 'wartet auf Material', blocked: 'Ausgang voll', broken: '⚠ Störung', idle: '' };
V.frame = function (dt, time) {
  cam.az += (cam.taz - cam.az) * Math.min(1, dt * 9);
  camera.position.set(cam.tx + Math.sin(cam.az) * Math.sin(cam.pol) * cam.dist, Math.cos(cam.pol) * cam.dist, cam.tz + Math.cos(cam.az) * Math.sin(cam.pol) * cam.dist);
  camera.lookAt(cam.tx, 0, cam.tz); camera.updateMatrixWorld();
  Art.tick(time, S.lvl.bhkw);
  for (const e of S.ev) {
    V.onEv && V.onEv(e);
    if (e.k === 'belt') { const it = items.find(x => x.t >= 1); if (it) { it.t = 0; it.i = e.i; it.m.material = itemMat[e.i]; it.m.visible = true; } }
    else if (e.k === 'earn' && e.why === 'sale') V.floatText('+' + fmt(e.c), C.PATHS.out.at(C.PATHS.out.dockS).x, 2, 'g');
  }
  S.ev.length = 0;
  for (const it of items) if (it.t < 1) { it.t += dt / 1.1; const b = belts[it.i]; if (it.t >= 1) { it.m.visible = false; continue; } it.m.position.set(b.x0 + (b.x1 - b.x0) * it.t, .6, -4); }
  const keys = ['yard', 'chip', 'fiber', 'press', 'ship'], v3 = new T.Vector3();
  bld.forEach((b, i) => {
    const lv = S.lvl[keys[i]]; b.annex.forEach(a => { a[1].visible = lv >= a[0]; });
    if (i === 0) { const n = Math.ceil(b.dyn.length * S.buf[0] / C.yardCap(S)); b.dyn.forEach((m, k) => { m.visible = k < n; }); }
    if (i === 4) { const n = Math.ceil(b.dyn.length * S.buf[3] / C.shipCap(S)); b.dyn.forEach((m, k) => { m.visible = k < n; }); }
    if (i === 1 && b.pile) b.pile.scale.setScalar(.25 + .75 * S.buf[1] / 30);
    if (i === 2 && b.dyn2) { const n = Math.ceil(b.dyn2.length * S.buf[2] / 30); b.dyn2.forEach((m, k) => { m.visible = k < n; }); }
    b.steam.forEach(s => { const u = (time * 0.35 + s.userData.ph) % 1; s.position.set(s.userData.x + Math.sin(u * 6) * 0.3, s.userData.y + u * 4, s.userData.z); s.scale.setScalar(0.6 + u * 1.6); s.material.opacity = 0.6 * (1 - u); s.visible = S.buf[2] > 0 && S.buf[3] < C.shipCap(S) && !S.brk; });
    const st = C.stageStatus(S, i), L = labels[i]; v3.set(C.BX[i], i === 2 || i === 3 ? 12 : 8, -4).project(camera);
    L.style.display = v3.z > 1 ? 'none' : ''; L.style.left = ((v3.x + 1) / 2 * 100) + '%'; L.style.top = ((1 - v3.y) / 2 * 100) + '%'; L.className = 'lab s-' + st + (V.sel === i ? ' sel' : '');
    L.firstChild.textContent = C.STAGES[i].name + ' · ' + lv; L.lastChild.textContent = i === 0 ? S.buf[0] + ' / ' + C.yardCap(S) : i === 4 ? S.buf[3] + ' / ' + C.shipCap(S) : STATLAB[st];
  });
  Art.extra.forEach((e, k) => {
    const L = labels[5 + k]; if (!L) return; v3.set(e.x, e.y, e.z).project(camera);
    L.style.display = v3.z > 1 ? 'none' : ''; L.style.left = ((v3.x + 1) / 2 * 100) + '%'; L.style.top = ((1 - v3.y) / 2 * 100) + '%'; L.className = 'lab s-run' + (V.sel === e.i ? ' sel' : '');
    if (e.i === 5) { L.firstChild.textContent = 'Kraftwerk · ' + S.lvl.bhkw; L.lastChild.textContent = 'Strom −' + (10 * (S.lvl.bhkw - 1)) + ' %'; }
    else { const n = (S.res.flex ? 1 : 0) + (S.res.dach ? 1 : 0); L.firstChild.textContent = 'Labor'; L.lastChild.textContent = 'Forschung ' + n + ' / 2'; }
  });
  const alive = new Set();
  for (const t of S.trucks) {
    const P = C.PATHS[t.dir], a = Math.min(1, S.acc / C.DT), ps = t.ps === undefined ? t.s : t.ps, s = ps + (t.s - ps) * a;
    let m = truckMesh.get(t.id); if (!m) { m = Art.makeTruck(t.dir); scene.add(m); truckMesh.set(t.id, m); }
    alive.add(t.id); const q = P.at(s); m.position.set(q.x, 0, q.z); m.rotation.y = q.h;
    m.userData.cargo.visible = t.dir === 'in' ? t.state !== 'go' : false;
  }
  truckMesh.forEach((m, id) => { if (!alive.has(id)) { scene.remove(m); truckMesh.delete(id); } });
  renderer.render(scene, camera);
};
V.info = () => renderer.info; V.trucks = truckMesh; V.camera = () => camera; V.cam = cam;
root.View = V;
})(window);
