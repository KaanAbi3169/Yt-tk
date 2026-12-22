/* Werk-Anlage: Rohrbrücke, Förderbänder, Materialströme und Mitarbeiter. Reine Optik – verändert nie den Spielstand.
   Vorlage: Leitwarten-Fließbilder (Annahme → Silos 1–3 → Refiner/Kocher → Trockner/Zyklone → Faserbunker/Leim → Formstation/Presse → Säge → Lager,
   dazu Dampf vom Kessel und Absaugung zu den Gewebefiltern F1–F4). */
(function (root) {
'use strict';
const T = root.THREE, C = root.Core, A = root.Art;
const P = {};
const V3 = (x, y, z) => new T.Vector3(x, y, z);
const SH = [0, -1, 0, -1, 0];                                    // Verschiebung der Modelle (siehe tools/blender/buildings3.py)
const Wp = (i, x, yb, z) => V3(C.BX[i] + x, z, -4 - (yb + SH[i]));   // Modell-Koordinate (Blender x,y,z) → Welt
P.KW = { x: 4, z: -30 }; P.BR = { x: -16, z: -27 }; P.FI = { x: 20, z: -29 }; P.LAB = { x: 36, z: -27 };

/* ---------- Geometrie zusammenführen (wenige Draw-Calls) ---------- */
function bake(geo, m) { const g = geo.clone(); g.applyMatrix4(m); return g; }
function merge(list) {
  let n = 0, ni = 0; list.forEach(g => { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = list.every(g => g.attributes.color) ? new Float32Array(n * 3) : null, idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  list.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (col) col.set(g.attributes.color.array, o * 3);
    if (g.index) for (let k = 0; k < g.index.count; k++) idx[oi++] = g.index.array[k] + o; else for (let k = 0; k < g.attributes.position.count; k++) idx[oi++] = k + o; o += g.attributes.position.count; });
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(pos, 3)); r.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (col) r.setAttribute('color', new T.BufferAttribute(col, 3)); r.setIndex(new T.BufferAttribute(idx, 1)); return r;
}
const UP = V3(0, 1, 0), Q = new T.Quaternion(), M4 = new T.Matrix4();
const unitCyl = new T.CylinderGeometry(1, 1, 1, 10), unitBox = new T.BoxGeometry(1, 1, 1), unitSph = new T.SphereGeometry(1, 8, 6);
function cylSeg(a, b, r) { const d = b.clone().sub(a), l = d.length(); Q.setFromUnitVectors(UP, d.clone().normalize()); M4.compose(a.clone().addScaledVector(d, .5), Q, V3(r, l, r)); return bake(unitCyl, M4); }
function boxAt(x, y, z, sx, sy, sz) { M4.compose(V3(x, y, z), new T.Quaternion(), V3(sx, sy, sz)); return bake(unitBox, M4); }
function boxSeg(a, b, w, th) { const d = b.clone().sub(a), l = d.length(); Q.setFromUnitVectors(V3(1, 0, 0), d.clone().normalize()); M4.compose(a.clone().addScaledVector(d, .5), Q, V3(l, th, w)); return bake(unitBox, M4); }
function ball(p, r) { M4.compose(p, new T.Quaternion(), V3(r, r, r)); return bake(unitSph, M4); }

const mats = {
  steam: new T.MeshStandardMaterial({ color: 0xe9eef2, roughness: .5, metalness: .2 }),
  fiber: new T.MeshStandardMaterial({ color: 0xd9c9a6, roughness: .55, metalness: .15 }),
  air: new T.MeshStandardMaterial({ color: 0x8fa3b5, roughness: .5, metalness: .2 }),
  steel: new T.MeshStandardMaterial({ color: 0x4a5057, roughness: .6, metalness: .3 }),
  belt: new T.MeshStandardMaterial({ color: 0x3b4652, roughness: .85, metalness: .1 }),
  rail: new T.MeshStandardMaterial({ color: 0xf2c200, roughness: .6 })
};
const FLOW = { fuel: 0x5b3a1a, chips: 0x8a5a2b, fiber: 0xffc83d, steam: 0x7fdcff, air: 0x4da3ff, plate: 0xf3d9a0 };
const lines = [], acc = { steam: [], fiber: [], air: [], belt: [], steel: [], rail: [] }, dotGeo = new T.BoxGeometry(.6, .5, .6);

function polyLine(pts, kind, flow, stage, o) {
  o = o || {}; const r = o.r || .28, parts = { [kind]: [], steel: [], rail: [] };
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1], len = a.distanceTo(b); if (len < .01) continue;
    if (kind === 'belt') {
      parts.belt.push(boxSeg(a.clone().add(V3(0, .1, 0)), b.clone().add(V3(0, .1, 0)), 1.0, .22));
      const d = b.clone().sub(a).setY(0).normalize(), side = V3(-d.z, 0, d.x);
      [-1, 1].forEach(s => parts.rail.push(boxSeg(a.clone().addScaledVector(side, s * .55).add(V3(0, .5, 0)), b.clone().addScaledVector(side, s * .55).add(V3(0, .5, 0)), .06, .5)));
      parts.rail.push(boxSeg(a.clone().add(V3(0, .38, 0)), b.clone().add(V3(0, .38, 0)), 1.1, .05));
    } else {
      parts[kind].push(cylSeg(a, b, r));
      for (let f = 3; f < len - 1; f += 3.5) parts.steel.push(cylSeg(a.clone().lerp(b, f / len), a.clone().lerp(b, (f + .16) / len), r * 1.28));
      if (!o.noJoint) parts[kind].push(ball(b, r * 1.12));
    }
    if (!o.noSupport) {                                              // Stützen nur hinter den Hallen (z < -14) oder bei freien Bandstrecken
      const horiz = Math.abs(b.y - a.y) < .5 || kind === 'belt', n = Math.max(1, Math.round(len / 6));
      if (horiz || kind === 'belt') for (let s = 0; s <= n; s++) { const p = a.clone().lerp(b, s / n); if ((p.z < -14 || o.supportAll) && p.y > 1.2) { parts.steel.push(boxAt(p.x, (p.y - r - .2) / 2, p.z, .32, p.y - r - .2, .32)); parts.steel.push(boxAt(p.x, p.y - r - .12, p.z, 1.3, .14, .22)); } }
    }
  }
  const grp = new T.Group();
  Object.keys(parts).forEach(k => { acc[k].push(...parts[k]); });
  // Laufweg für die Materialpunkte
  const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + pts[k].distanceTo(pts[k - 1]));
  const total = cum[cum.length - 1], count = Math.max(3, Math.round(total / (o.gap || 4)));
  const mesh = new T.InstancedMesh(dotGeo, new T.MeshStandardMaterial({ color: FLOW[flow], roughness: .6, emissive: FLOW[flow], emissiveIntensity: flow === 'chips' || flow === 'plate' || flow === 'fuel' ? .05 : .55 }), count);
  mesh.castShadow = false; mesh.frustumCulled = false; mesh.visible = false; grp.add(mesh);
  lines.push({ pts, cum, total, mesh, count, stage, flow, belt: kind === 'belt', speed: o.speed || 5, skip: o.skip || 0 });
  return grp;
}
function at(L, s) { s = ((s % L.total) + L.total) % L.total; let k = 1; while (k < L.cum.length - 1 && L.cum[k] < s) k++; const u = (s - L.cum[k - 1]) / ((L.cum[k] - L.cum[k - 1]) || 1); return L.pts[k - 1].clone().lerp(L.pts[k], u); }

/* ---------- Anlage aufbauen ---------- */
P.build = function (scene) {
  const g = new T.Group(); P.group = g; scene.add(g);
  const bx = C.BX;
  // 1) Hackschnitzel: Annahme → Silos (Band zum Silokopf) und Silos → Refiner-Eintrag
  g.add(polyLine([Wp(0, 4.6, 7.4, 6.2), Wp(1, -3.9, 4.2, 10.9)], 'belt', 'chips', 1, { speed: 4.5, gap: 3 }));
  g.add(polyLine([Wp(1, 4.5, 2.5, 1.0), V3(C.BX[1] + 4.5 + 2.2, 1.0, Wp(1, 0, 2.5, 0).z), V3(C.BX[2] - 4.4 - 1.2, 3.0, Wp(2, 0, 3.6, 0).z), Wp(2, -4.4, 3.6, 3.0)], 'belt', 'chips', 2, { speed: 4.5, gap: 3, supportAll: true }));
  // 2) Trockenfaser: Zyklon Trockner → Rohrbrücke → Faserbunker der Leimung (pneumatisch)
  const fa = Wp(2, 3.3, 8.2, 6.0), fb = Wp(3, -2.8, 4.8, 7.7);
  g.add(polyLine([fa, V3(fa.x, 11.4, fa.z), V3(fa.x, 11.4, -17.5), V3(fb.x, 11.4, -17.5), V3(fb.x, 11.4, fb.z), fb], 'fiber', 'fiber', 3, { r: .24, speed: 7, gap: 3.2 }));
  // 3) Prozessdampf vom Kessel: Kocher/Refiner und Presse
  const s0 = V3(P.KW.x - 3.5, 5.5, P.KW.z + 3.9), kx = C.BX[2] + 1.2, ko = Wp(2, 1.2, 3.6, 8.95), pr = Wp(3, -.1, 0, 8.0);
  g.add(polyLine([s0, V3(s0.x, 12.6, s0.z), V3(kx, 12.6, s0.z), V3(kx, 12.6, ko.z), V3(kx, ko.y, ko.z)], 'steam', 'steam', 2, { r: .27, speed: 6, gap: 3.5 }));
  g.add(polyLine([V3(kx, 12.6, -17.5), V3(pr.x, 12.6, -17.5), V3(pr.x, 12.6, pr.z), pr], 'steam', 'steam', 3, { r: .25, speed: 6, gap: 3.5, skip: 1 }));
  // 3b) Dampf zum Trockner (Wärmetauscher) und Brennstoff von der Brennstoff-Annahme zur Energieanlage
  const wt = Wp(2, 3.2, -3.0, 2.8), tx = wt.x;
  g.add(polyLine([V3(kx, 12.6, ko.z), V3(tx, 12.6, ko.z), V3(tx, 12.6, wt.z), V3(tx, wt.y, wt.z)], 'steam', 'steam', 2, { r: .22, speed: 6, gap: 3.5, skip: 2 }));
  const bo = V3(P.BR.x + 4.6, 6.2, P.BR.z - 7.4);
  g.add(polyLine([bo, V3(bo.x, 6.2, P.KW.z), V3(P.KW.x - 2.0, 4.5, P.KW.z)], 'belt', 'fuel', 2, { speed: 4, gap: 3, supportAll: true }));
  // 4) Absaugung zu den Gewebefiltern
  const fz = P.FI.z - 1.0, ft = (dx) => V3(P.FI.x + dx, 6.6, fz);
  const ab1 = Wp(2, 3.3, 5.6, 4.9), ab2 = Wp(3, 3.2, 4.6, 4.7), ab3 = Wp(4, -3.2, 0, 8.3);
  g.add(polyLine([ab1, V3(ab1.x, 9.2, ab1.z), V3(ab1.x, 9.2, -21.5), V3(P.FI.x - 3, 9.2, -21.5), V3(P.FI.x - 3, 9.2, fz), ft(-3)], 'air', 'air', 2, { r: .2, speed: 7, gap: 4 }));
  g.add(polyLine([ab2, V3(ab2.x, 10.0, ab2.z), V3(ab2.x, 10.0, -22.4), V3(P.FI.x, 10.0, -22.4), V3(P.FI.x, 10.0, fz), ft(0)], 'air', 'air', 3, { r: .2, speed: 7, gap: 4 }));
  g.add(polyLine([ab3, V3(ab3.x, 10.8, ab3.z), V3(ab3.x, 10.8, -23.3), V3(P.FI.x + 3, 10.8, -23.3), V3(P.FI.x + 3, 10.8, fz), ft(3)], 'air', 'air', 4, { r: .2, speed: 7, gap: 4 }));
  // 5) Rohplatten von der Presse zur Säge: überdachte Rollenbahn
  const pa = V3(bx[3] + 4.5, .9, -4), pb = V3(bx[4] - 5.4, .9, -4);
  g.add(polyLine([pa, pb], 'belt', 'plate', 4, { speed: 3, gap: 2.6, noSupport: true }));
  // Dachhaube der Rollenbahn
  const hood = new T.Mesh(new T.BoxGeometry(pb.x - pa.x, .5, 1.5), new T.MeshStandardMaterial({ color: 0xaab4bc, metalness: .5, roughness: .45 })); hood.position.set((pa.x + pb.x) / 2, 1.9, -4); hood.castShadow = true; g.add(hood);
  [0, 1, 2].forEach(k => { const c = new T.Mesh(new T.BoxGeometry(.25, 1.9, .25), mats.steel); c.position.set(pa.x + (pb.x - pa.x) * (k + .5) / 3, .95, -4); g.add(c); });
  Object.keys(acc).forEach(k => { if (!acc[k].length) return; const m = new T.Mesh(merge(acc[k]), mats[k]); m.castShadow = k !== 'rail' && k !== 'steel'; m.receiveShadow = true; g.add(m); });
  P.lines = lines;
};

/* ---------- Mitarbeiter ---------- */
const skin = new T.Color(0xe8b48a), vest = [0xff7a1a, 0xd7e11a, 0xff9a2e, 0x3b8cff];
const wmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
function tint(geo, hex) { const c = new T.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo; }
let wUp = null;
function workerGeo(vc) {
  if (wUp && wUp[vc]) return wUp[vc];
  wUp = wUp || {};
  const u = [tint(boxAt(-.16, .42, 0, .27, .84, .3), 0x2a3a57), tint(boxAt(.16, .42, 0, .27, .84, .3), 0x2a3a57), tint(boxAt(0, 1.2, 0, .62, .8, .38), vc), tint(boxAt(0, 1.62, 0, .5, .08, .34), 0xf2f2f2), tint(bake(unitSph, new T.Matrix4().compose(V3(0, 1.88, 0), new T.Quaternion(), V3(.24, .26, .24))), skin),
    tint(bake(unitSph, new T.Matrix4().compose(V3(0, 2.0, 0), new T.Quaternion(), V3(.27, .2, .27))), 0xf4c400), tint(boxAt(-.42, 1.2, 0, .16, .7, .18), vc), tint(boxAt(.42, 1.2, 0, .16, .7, .18), vc)];
  wUp[vc] = merge(u); return wUp[vc];
}
P.workers = [];
P.buildWorkers = function (scene) {
  const grp = new T.Group(); scene.add(grp); P.wgroup = grp;
  let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let st = 0; st < 5; st++) for (let k = 0; k < 4; k++) {
    const w = new T.Group(), up = new T.Mesh(workerGeo(vest[(st + k) % 4]), wmat); w.add(up); w.scale.setScalar(1.15); grp.add(w);
    const x = C.BX[st] + (k - 1.5) * 2.2;
    P.workers.push({ g: w, up, st, k, x, z: -.2, tx: x, tz: -.2, path: [], wait: r() * 4, ph: r() * 6, work: false, mech: k === 0 });
  }
};
const WALK = .1;                                                   // z der Laufzone vor den Hallen
function plan(w, x, z) { w.path = []; if (Math.abs(w.z - WALK) > .3) w.path.push([w.x, WALK]); w.path.push([x, WALK]); w.path.push([x, z]); }
P.buildLab = function () {
  const w = new T.Group(), up = new T.Mesh(workerGeo(0xffffff), wmat); w.add(up); w.scale.setScalar(1.15); P.wgroup.add(w);
  P.lab = { g: w, up, x: P.LAB.x + 6, z: P.LAB.z + 5, path: [], wait: 2, t: 0, st: 0 };
};
function updateLab(time, dt, S) {                            // Laborant holt Proben am Ausgang der Presse/Säge und geht zurück ins Labor
  const L = P.lab; if (!L) return; L.g.visible = true;
  if (!L.path.length) { L.wait -= dt; if (L.wait <= 0) { L.st ^= 1; const tx = L.st ? C.BX[4] + 2 : P.LAB.x + 6; if (L.st) L.path = [[P.LAB.x + 6, -20], [P.LAB.x + 6, .1], [tx, .1], [tx, -.6]]; else L.path = [[tx, .1], [P.LAB.x + 6, .1], [P.LAB.x + 6, -20], [P.LAB.x + 6, P.LAB.z + 5]]; L.wait = L.st ? 5 : 20; } L.up.rotation.z = 0; return; }
  const t = L.path[0], dx = t[0] - L.x, dz = t[1] - L.z, d = Math.hypot(dx, dz), v = 2.6 * dt;
  if (d <= v) { L.x = t[0]; L.z = t[1]; L.path.shift(); } else { L.x += dx / d * v; L.z += dz / d * v; L.g.rotation.y = Math.atan2(dx, dz); }
  L.up.rotation.z = Math.sin(time * 6) * .05; L.g.position.set(L.x, Math.abs(Math.sin(time * 6)) * .05, L.z);
}
P.updateWorkers = function (time, dt, S) {
  updateLab(time, dt, S);
  const keys = ['yard', 'chip', 'fiber', 'press', 'ship'], brk = S.brk;
  for (const w of P.workers) {
    const lv = S.lvl[keys[w.st]], show = w.k < 2 + Math.min(2, Math.floor(lv / 10));
    w.g.visible = show; if (!show) continue;
    const repairing = brk && brk === w.st && w.k < 2;                // zwei Leute laufen zur Störung
    if (repairing && !w.work) { w.work = true; plan(w, C.BX[w.st] + (w.k ? 1.6 : -1.6), -.5); }
    if (!repairing && w.work) { w.work = false; w.wait = 0; }
    if (w.path.length) {
      const t = w.path[0], dx = t[0] - w.x, dz = t[1] - w.z, d = Math.hypot(dx, dz), v = (w.work ? 5.2 : 2.4) * dt;
      if (d <= v) { w.x = t[0]; w.z = t[1]; w.path.shift(); } else { w.x += dx / d * v; w.z += dz / d * v; w.g.rotation.y = Math.atan2(dx, dz); }
      const sw = Math.sin(time * (w.work ? 11 : 6) + w.ph) * .6; w.up.rotation.z = sw * .08; w.g.position.y = Math.abs(Math.sin(time * (w.work ? 11 : 6) + w.ph)) * .05;
    } else {
      w.up.rotation.z = 0;
      if (w.work) { w.g.rotation.y = Math.PI * (w.k ? -.5 : .5) + 0; w.up.rotation.x = .35 + Math.sin(time * 14 + w.ph) * .12; w.g.position.y = 0; }
      else { w.up.rotation.x = 0; w.wait -= dt; if (w.wait <= 0) { const st = Math.max(0, Math.min(4, w.st + Math.round((Math.sin(time * .37 + w.ph * 3.1) * 1.4)))); plan(w, C.BX[st] + Math.sin(time + w.ph * 7) * 3.5, -.6 + (Math.sin(w.ph * 5 + time) > .3 ? .7 : 0)); w.wait = 3 + (w.ph % 3) * 2; } }
    }
    w.g.position.x = w.x; w.g.position.z = w.z;
  }
};

/* ---------- Materialströme ---------- */
const DM = new T.Matrix4();
P.update = function (time, dt, S) {
  P.updateWorkers(time, dt, S);
  for (const L of lines) {
    const run = C.stageStatus(S, L.stage) === 'run'; L.mesh.visible = run; if (!run) continue;
    const sp = L.total / L.count, off = (time * L.speed) % sp;
    for (let k = 0; k < L.count; k++) { const p = at(L, k * sp + off); DM.makeTranslation(p.x, p.y + (L.belt ? .55 : 0), p.z); L.mesh.setMatrixAt(k, DM); }
    L.mesh.instanceMatrix.needsUpdate = true;
  }
};
root.Plant = P;
})(window);
