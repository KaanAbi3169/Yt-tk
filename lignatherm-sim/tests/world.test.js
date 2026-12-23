'use strict';
// Playwright-Test für src/world.js.  NODE_PATH=$(npm root -g) node tests/world.test.js [--models]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..'); const OUT = process.env.WORLD_OUT || path.join(os.tmpdir(), 'world-test'); fs.mkdirSync(OUT, { recursive: true });
const WITH_MODELS = process.argv.includes('--models'); let fails = 0;
const ok = (c, m, d) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  → ' + d)); if (!c) fails++; };
function modelData() { if (!WITH_MODELS) return ''; const dir = path.join(ROOT, 'models'); if (!fs.existsSync(dir)) return ''; const o = {}; fs.readdirSync(dir).filter(f => f.endsWith('.glb')).forEach(f => { o[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f)).toString('base64'); }); return 'window.MODELDATA=' + JSON.stringify(o) + ';'; }
function tinyGlb() { // ein Würfel mit metallischem Material (Test: Metalness wird gekappt)
  const pos = new Float32Array([-1,0,-1, 1,0,-1, 1,0,1, -1,0,1, -1,2,-1, 1,2,-1, 1,2,1, -1,2,1]); const idx = new Uint16Array([0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 2,3,7,2,7,6, 1,2,6,1,6,5, 3,0,4,3,4,7]);
  const nor = new Float32Array(24); for (let i = 0; i < 8; i++) { nor[i * 3 + 1] = i < 4 ? -1 : 1; } const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(nor.buffer), Buffer.from(idx.buffer)]);
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [.8, .3, .2, 1], metallicFactor: 1, roughnessFactor: .5 } }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96 }, { buffer: 0, byteOffset: 96, byteLength: 96 }, { buffer: 0, byteOffset: 192, byteLength: 72 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [-1, 0, -1], max: [1, 2, 1] }, { bufferView: 1, componentType: 5126, count: 8, type: 'VEC3' }, { bufferView: 2, componentType: 5123, count: 36, type: 'SCALAR' }] };
  let js = Buffer.from(JSON.stringify(json)); while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]); let b = bin; while (b.length % 4) b = Buffer.concat([b, Buffer.alloc(1)]);
  const h = Buffer.alloc(12); h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + js.length + 8 + b.length, 8); const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4E4F534A, 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(b.length, 0); c2.writeUInt32LE(0x004E4942, 4);
  return Buffer.concat([h, c1, js, c2, b]).toString('base64'); }
function page(withGlb) { const f = path.join(OUT, 'world-test.html'); const md = withGlb === 'tiny' ? 'window.MODELDATA={"press":"' + tinyGlb() + '"};' : modelData();
  fs.writeFileSync(f, '<!doctype html><meta name=viewport content="width=device-width"><style>html,body{margin:0;height:100%;overflow:hidden}#world{position:fixed;inset:0}</style><div id="world"></div><script>' + md + '</script>' +
    ['vendor/three.min.js', 'vendor/GLTFLoader.js', 'src/sim.js', 'src/world.js'].map(s => '<script src="file://' + path.join(ROOT, s) + '"></script>').join('') + '<script>window.CALLS=[];</script>'); return 'file://' + f; }

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 }, hasTouch: true }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(page());
  // Spielaufbau im Browser (Hilfsfunktionen wie sim.test.js)
  await p.evaluate(() => {
    const Sim = window.Sim, key = (x, z) => z * Sim.GW + x;
    window.route = function (S, a, pa, b, pb) { const A = Sim.portsOf(a)[pa], B = Sim.portsOf(b)[pb]; if (!A || !B) return null; const occ = Sim.occupancy(S), free = (x, z) => x >= 0 && z >= 0 && x < Sim.GW && z < Sim.GH && !occ.has(key(x, z)); const s = A.out, t = B.out; if (!free(...s) || !free(...t)) return null; const prev = new Map([[key(...s), null]]), q = [s];
      while (q.length) { const c = q.shift(); if (c[0] === t[0] && c[1] === t[1]) { const p = []; let k = key(...c); while (k !== null) { p.unshift([k % Sim.GW, Math.floor(k / Sim.GW)]); k = prev.get(k); } return p; } for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c[0] + dx, z = c[1] + dz, k = key(x, z); if (free(x, z) && !prev.has(k)) { prev.set(k, key(...c)); q.push([x, z]); } } } return null; };
    window.link = (S, kind, a, pa, b, pb) => { const p = window.route(S, a, pa, b, pb); return p ? Sim.connect(S, kind, p, a.id, b.id) : { ok: false, why: 'kein Weg' }; };
    const S = Sim.newGame(7); S.money = S.m0 = 2e10; const m = {}; const P = (t, x, z, r) => { const r2 = Sim.place(S, t, x, z, r || 0); if (!r2.ok) throw new Error(t + ': ' + r2.why); return S.machines.find(q => q.id === r2.id); };
    m.fuel = P('fuel_in', 0, 0); m.boiler = P('boiler', 6, 0); m.chip = P('chip_in', 0, 8); m.refiner = P('refiner', 8, 8); m.dryer = P('dryer', 14, 8); m.glue = P('glue', 20, 8); m.former = P('former', 24, 8); m.press = P('press', 30, 8);
    m.saw = P('saw', 30, 14); m.prof = P('profiler', 26, 14); m.pack = P('packer', 22, 14); m.wh = P('warehouse', 16, 14); P('control', 40, 2); P('lab', 40, 6); P('canteen', 40, 10); P('filter', 40, 14); P('silo', 0, 14);
    const L = [link(S, 'belt', m.fuel, 0, m.boiler, 0), link(S, 'belt', m.chip, 0, m.refiner, 0), link(S, 'pipe', m.refiner, 3, m.dryer, 0), link(S, 'pipe', m.dryer, 3, m.glue, 0), link(S, 'pipe', m.glue, 1, m.former, 0), link(S, 'belt', m.former, 1, m.press, 0), link(S, 'plate', m.press, 3, m.saw, 0), link(S, 'plate', m.saw, 1, m.prof, 0), link(S, 'plate', m.prof, 1, m.pack, 0), link(S, 'plate', m.pack, 1, m.wh, 0)];
    L.push(link(S, 'steam', m.boiler, 1, m.refiner, 1), link(S, 'steam', m.refiner, 2, m.dryer, 1), link(S, 'steam', m.dryer, 2, m.press, 1)); window.BUILD = { L, ids: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.id])) };
    const ctl = S.machines.find(x => x.type === 'control'), lab = S.machines.find(x => x.type === 'lab'); const ops = []; for (let i = 0; i < 14; i++) ops.push(Sim.hire(S, 'operator').id); Sim.hire(S, 'mech'); Sim.hire(S, 'mech'); const lt = Sim.hire(S, 'lab').id; Sim.assign(S, lt, lab.id); Sim.assign(S, ops.pop(), ctl.id);
    [m.boiler, m.refiner, m.dryer, m.glue, m.former, m.saw, m.prof, m.pack].forEach(x => Sim.assign(S, ops.pop(), x.id)); Sim.assign(S, ops.pop(), m.press.id); Sim.assign(S, ops.pop(), m.press.id);
    for (const x of [m.fuel, m.chip, m.boiler, m.refiner, m.dryer, m.glue, m.former, m.press, m.saw, m.prof, m.pack]) Sim.command(S, x.id, 'start');
    window.S = S; window.calls = []; window.toasts = [];
    World.init(document.getElementById('world'), { Sim, S, onSelect: id => calls.push(['select', id]), onPlace: (t, gx, gz, r) => { calls.push(['place', t, gx, gz, r]); return Sim.place(S, t, gx, gz, r); }, onConnect: (k, p, a, b) => { calls.push(['connect', k, p, a, b]); return Sim.connect(S, k, p, a, b); }, onRemove: id => { calls.push(['remove', id]); return Sim.remove(S, id); }, onToast: t => toasts.push(t), onAction: (id, c) => { calls.push(['action', id, c]); if (c === 'unlink') Sim.disconnect(S, id); } });
    World.fixedPr = true; World.pr = 1; World.resize();
  });
  ok((await p.evaluate(() => World.ready)) === true, 'World.init läuft');
  ok(errs.length === 0, 'keine JS-Fehler nach Init', errs.join('|'));
  ok((await p.evaluate(() => BUILD.L.every(x => x.ok))) === true, 'Testlinie gebaut', await p.evaluate(() => JSON.stringify(BUILD.L.filter(x => !x.ok))));
  // 5 Minuten laufen lassen
  const maxCalls = { v: 0, tri: 0 }; let truckMax = 0; const trk = new Map(); let backwards = 0, steps = 0, seenTrucks = new Set();
  const frame = async (adv, dt) => { const r = await p.evaluate(([adv, dt]) => { Sim.advance(S, adv); World.update(S, dt); const evs = S.ev.length; S.ev.length = 0; return { st: World.stats(), tr: World.trucks(), evs }; }, [adv, dt]);
    maxCalls.v = Math.max(maxCalls.v, r.st.calls); maxCalls.tri = Math.max(maxCalls.tri, r.st.triangles); truckMax = Math.max(truckMax, r.tr.length);
    for (const t of r.tr) { seenTrucks.add(t.id); const o = trk.get(t.id); if (o) { const dx = t.x - o.x, dz = t.z - o.z, dot = dx * Math.sin(t.h) + dz * Math.cos(t.h); steps++; if (dot < -1e-4) backwards++; } trk.set(t.id, t); } return r; };
  for (let i = 0; i < 300; i++) await frame(1, 0.016); // 300 s Spielzeit
  await p.evaluate(() => { World.fixedPr = true; });
  ok(errs.length === 0, 'keine JS-Fehler nach 5 Min.', errs.slice(0, 3).join('|'));
  const dbg = await p.evaluate(() => ({ d: World.debug(), nm: S.machines.length, nl: S.links.length, ns: S.staff.length, audit: Sim.audit(S), packs: S.stats.packs, st: S.machines.map(m => m.type + ':' + m.state).join(' ') }));
  console.log('   ', JSON.stringify(dbg.d), dbg.st, 'packs', dbg.packs);
  ok(dbg.d.machines === dbg.nm, 'Maschinen-Objekte = S.machines (' + dbg.d.machines + ')'); ok(dbg.d.links === dbg.nl, 'Link-Objekte = S.links (' + dbg.d.links + ')'); ok(dbg.d.staff === dbg.ns, 'Personal-Figuren = S.staff (' + dbg.d.staff + ')');
  ok(maxCalls.v < 350, 'Draw-Calls < 350 (max ' + maxCalls.v + ', Dreiecke max ' + maxCalls.tri + ')');
  ok(dbg.d.items > 0, 'Fördergut sichtbar (' + dbg.d.items + ')');
  // LKW: synthetische Ereignisse zusätzlich, damit sicher Fahrzeuge fahren
  for (let k = 0; k < 40; k++) { await p.evaluate(() => { const S2 = S; S2.ev.push({ k: 'truck', id: BUILD.ids.fuel }, { k: 'truck', id: BUILD.ids.chip }, { k: 'ship', n: 1 }); }); await frame(0.2, 0.25 / 1); await frame(0.2, 0.1); }
  for (let k = 0; k < 600; k++) await frame(0.05, 0.05);
  ok(seenTrucks.size >= 3, 'LKW erscheinen (' + seenTrucks.size + ')'); ok(truckMax <= 4, 'höchstens 4 LKW gleichzeitig (max ' + truckMax + ')'); ok(steps > 50 && backwards === 0, 'LKW fahren nie rückwärts (' + steps + ' Schritte, ' + backwards + ' rückwärts)');
  await p.screenshot({ path: path.join(OUT, 'a_view.png') });
  await p.evaluate(() => { World.focus(BUILD.ids.press); }); for (let i = 0; i < 40; i++) await frame(0.1, 0.05); await p.screenshot({ path: path.join(OUT, 'b_focus_press.png') });
  // Bau-Modus: Geist
  await p.evaluate(() => { World.setMode('build'); World.setBuildType('saw'); const c = World.cam; c.tx = 30; c.tz = 20; c.dist = 70; c.az = c.taz = 0; }); await frame(0.1, 0.1);
  const ghostTest = async (gx, gz) => { const [x, y] = await p.evaluate(([gx, gz]) => World.cellToScreen(gx + 1, gz + 1), [gx, gz]); await p.mouse.move(x, y); await frame(0, 0.05); return p.evaluate(() => ({ ...World.ghost, cell: null })); };
  const gOcc = await ghostTest(30, 8), gFree = await ghostTest(34, 24);
  ok(gOcc.visible && gOcc.ok === false && gOcc.color === 0xff4444, 'Geist über belegter Zelle ist rot', JSON.stringify(gOcc)); ok(gFree.ok === true && gFree.color === 0x3ddc84, 'Geist über freier Zelle ist grün', JSON.stringify(gFree));
  const gOut = await ghostTest(47, 35); ok(gOut.ok === false, 'Geist am Rand/außerhalb rot');
  await p.screenshot({ path: path.join(OUT, 'c_build_ghost.png') });
  await p.evaluate(() => { World.rotateGhost(); }); await frame(0.1, 0.05); ok((await p.evaluate(() => World.ghost.rot)) === 1, 'rotateGhost dreht');
  const [fx, fy] = await p.evaluate(() => World.cellToScreen(35, 24)); await p.mouse.move(fx, fy); await frame(0, .05); const n0 = await p.evaluate(() => S.machines.length); await p.mouse.click(fx, fy); await frame(0, .05);
  ok((await p.evaluate(() => S.machines.length)) === n0 + 1 && (await p.evaluate(() => calls.filter(c => c[0] === 'place').length)) === 1, 'Tippen platziert (onPlace → Maschine)');
  await frame(0, 0.1); await frame(0.1, 0.5); ok((await p.evaluate(() => World.debug().machines)) === n0 + 1, 'neue Maschine als Objekt sichtbar');
  // Verbinden
  await p.evaluate(() => { World.setBuildType(null); World.setMode('view'); });
  const fresh = await p.evaluate(() => { const S2 = Sim.newGame(3); S2.money = S2.m0 = 2e9; const a = Sim.place(S2, 'silo', 4, 4, 0), b = Sim.place(S2, 'refiner', 12, 4, 0), c = Sim.place(S2, 'boiler', 12, 14, 0); World.setS(S2); window.S = S2; window.F = { a: a.id, b: b.id, c: c.id }; window.calls.length = 0; World.cam.tx = 14; World.cam.tz = 10; World.cam.dist = 60; World.cam.az = World.cam.taz = 0; World.setMode('connect'); World.setLinkKind('belt'); return S2.machines.length; });
  await frame(0.1, 0.2);
  // Silo Port 1 (out, E) → Refiner Port 0 (in, W)
  const tapPort = async (mid, pi) => { const pos = await p.evaluate(([mid, pi]) => World.portScreen(mid, pi), [mid, pi]); await p.mouse.move(pos[0], pos[1]); await frame(0, .05); await p.mouse.click(pos[0], pos[1]); await frame(0, .05); };
  await p.screenshot({ path: path.join(OUT, 'd_connect_ports.png') });
  await tapPort(await p.evaluate(() => F.a), 1); await tapPort(await p.evaluate(() => F.b), 0);
  const cres = await p.evaluate(() => ({ c: calls.filter(x => x[0] === 'connect'), n: S.links.length, t: toasts.slice(-3) })); ok(cres.c.length === 1 && cres.n === 1 && cres.c[0][2].length >= 1, 'Verbinden-Modus erzeugt gültigen Weg (' + (cres.c[0] ? cres.c[0][2].length : 0) + ' Zellen)', JSON.stringify(cres.t));
  await frame(0.1, .1); ok((await p.evaluate(() => World.debug().links)) === 1, 'Link als Objekt');
  // Abweichender Weg: Steam Boiler → Refiner
  await p.evaluate(() => World.setLinkKind('steam')); await frame(0, .1);
  await tapPort(await p.evaluate(() => F.c), 3); await tapPort(await p.evaluate(() => F.b), 1);
  const c2 = await p.evaluate(() => ({ n: S.links.length, k: S.links.map(l => l.kind), t: toasts.slice(-2) })); ok(c2.n === 2, 'Dampf-Verbindung per Breitensuche (' + c2.k + ')', JSON.stringify(c2));
  await frame(.1, .1); await p.screenshot({ path: path.join(OUT, 'e_connected.png') });
  // Entfernen
  await p.evaluate(() => { World.setMode('remove'); calls.length = 0; });
  const lid = await p.evaluate(() => S.links[0].id), lc = await p.evaluate(() => S.links[0].path[Math.floor(S.links[0].path.length / 2)]); const lp = await p.evaluate(c => World.cellToScreen(c[0], c[1]), lc); await p.mouse.move(lp[0], lp[1]); await frame(0, .05); await p.mouse.click(lp[0], lp[1]); await frame(0.1, .1);
  ok((await p.evaluate(() => calls.some(c => c[0] === 'action' && c[2] === 'unlink'))) && (await p.evaluate(() => S.links.length)) === 1, 'Entfernen: Link → onAction(unlink)');
  const mp = await p.evaluate(() => World.cellToScreen(S.machines[0].gx + 1, S.machines[0].gz + 1)); const mid0 = await p.evaluate(() => S.machines[0].id); await p.mouse.move(mp[0], mp[1]); await frame(0, .05); await p.mouse.click(mp[0], mp[1]); await frame(0.1, .6);
  ok((await p.evaluate(m => calls.some(c => c[0] === 'remove' && c[1] === m), mid0)) && (await p.evaluate(m => !S.machines.some(x => x.id === m), mid0)) && (await p.evaluate(() => World.debug().machines)) === 2, 'Entfernen: Maschine → onRemove, Objekt verschwindet');
  // Ansicht: Tippen wählt
  await p.evaluate(() => { World.setMode('view'); calls.length = 0; }); await frame(0.1, .1); const bp = await p.evaluate(() => { const m = S.machines[0]; return [m.id, World.cellToScreen(m.gx + 1, m.gz + 1)]; }); await p.mouse.click(bp[1][0], bp[1][1]); await frame(0, .05);
  ok((await p.evaluate(() => calls.filter(c => c[0] === 'select' && c[1]).length)) === 1, 'Ansicht: Tippen auf Maschine → onSelect(id)'); await p.screenshot({ path: path.join(OUT, 'f_select.png') });
  // Kamera Touch (CDP)
  const cdp = await p.context().newCDPSession(p); const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  await p.evaluate(() => { const c = World.cam; Object.assign(c, { tx: 30, tz: 20, dist: 80, az: 0, taz: 0, pol: .85 }); }); await frame(0, .05);
  const proj = () => p.evaluate(() => World.worldToScreen(30, 0, 20)); const camS = () => p.evaluate(() => ({ ...World.cam }));
  const a0 = await proj(), c0 = await camS(); await touch('touchStart', [[300, 300]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[300 + i * 10, 300]]); await touch('touchEnd', []); await frame(0, .05); const a1 = await proj(), c1 = await camS();
  ok(a1[0] - a0[0] > 20, '1 Finger rechts: Karte folgt dem Finger', a0 + '→' + a1); ok(Math.abs(c1.az - c0.az) < 1e-6 && Math.abs(c1.dist - c0.dist) < 1e-6, '1 Finger: Drehung/Zoom unverändert');
  await touch('touchStart', [[300, 300]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[300, 300 + i * 10]]); await touch('touchEnd', []); await frame(0, .05); const a2 = await proj(); ok(a2[1] - a1[1] > 10, '1 Finger runter: Karte folgt nach unten', a1 + '→' + a2);
  const c2b = await camS(); await touch('touchStart', [[300, 400], [400, 400]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[300 - i * 6, 400], [400 + i * 6, 400]]); await touch('touchEnd', []); await frame(0, .05); const c3 = await camS(); ok(c3.dist < c2b.dist * .8, '2 Finger spreizen: Zoom', c2b.dist + '→' + c3.dist);
  const rel = () => p.evaluate(() => { const c = World.cam, cm = World.camera, V = cm.position.constructor, q0 = new V(c.tx, 0, c.tz).project(cm), q1 = new V(c.tx + 10, 0, c.tz).project(cm); return Math.atan2(-(q1.y - q0.y), q1.x - q0.x); });
  const c4 = await camS(), ang0 = await rel(); await touch('touchStart', [[300, 400], [400, 400]]); for (let i = 1; i <= 10; i++) { const w = i * .08, cx = 350, cy = 400, r = 50; await touch('touchMove', [[cx - r * Math.cos(w), cy - r * Math.sin(w)], [cx + r * Math.cos(w), cy + r * Math.sin(w)]]); } await touch('touchEnd', []); await frame(0, .3); await frame(0, .3);
  const c5 = await camS(), ang1 = await rel(); let dA = ang1 - ang0; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA < -Math.PI) dA += 2 * Math.PI; ok(Math.abs(c5.az - c4.az) > .3 && dA > .3, '2 Finger im Uhrzeigersinn: Ansicht dreht wie in v2 (Δaz ' + (c5.az - c4.az).toFixed(2) + ', Karte ' + dA.toFixed(2) + ')');
  const c6 = await camS(); await touch('touchStart', [[300, 500], [400, 500]]); for (let i = 1; i <= 10; i++) await touch('touchMove', [[300, 500 - i * 12], [400, 500 - i * 12]]); await touch('touchEnd', []); await frame(0, .05); const c7 = await camS(); ok(Math.abs(c7.pol - c6.pol) > .1, '2 Finger hoch/runter: Neigung', c6.pol + '→' + c7.pol);
  await p.mouse.move(500, 300); await p.mouse.wheel(0, 300); await frame(0, .05); ok((await camS()).dist > c7.dist, 'Mausrad zoomt');
  // Screenshots Gesamtansicht + Telefon
  await p.evaluate(() => { World.setS(window.S); }); await p.evaluate(() => { const c = World.cam; Object.assign(c, { tx: 48, tz: 38, dist: 125, az: 0, taz: 0, pol: .8 }); });
  ok(errs.length === 0, 'keine JS-Fehler gesamt', errs.slice(0, 3).join('|'));
  await b.close(); console.log(fails ? fails + ' FEHLER' : 'WORLD OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
