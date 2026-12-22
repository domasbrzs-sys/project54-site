// Mesozoic Arena v0.5: your dinosaur's plot on PANGAEA, the island where every fighter from the reels lives.
// A small living 3D scene with the chunky models (model3d/dino3d.js), rendered small and blown up as pixel art.
// Nothing here runs down or costs anything: it is a place to look at your animal between hunts.
// sanctuaryScene(o) -> { frame(t) -> canvas, tap(), status(), labels(), events }
import * as THREE from './model3d/three.module.min.js';
import * as CH from './model3d/dino3d.js';
import * as RG from './model3d/rigged.js';
import { grow, useRig } from './moments3d.js';
// models: the reel engine's rigs (rigged.js) where one exists, the chunky set otherwise or with ?chunky
const lib = k => useRig(k) ? RG : CH, theropod = k => lib(k).theropod(k), pose = (m, ...a) => (m.userData.rig ? RG : CH).pose(m, ...a);
const SPEC = new Proxy({}, { get: (_, k) => lib(k).SPEC[k] });

export const SW = 240, SH = 330;
const GRAD = (() => { const d = new Uint8Array([80, 80, 80, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const M = (c, o) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: GRAD }, o || {}));
let R = null;
function renderer(w = SW, h = SH) { if (!R) { R = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1) } const v = R.getSize(new THREE.Vector2()); if (v.x !== w || v.y !== h) R.setSize(w, h, false); return R }
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const blob = (c, s, seg = [8, 6]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg[0], seg[1]), M(c)); m.scale.set(...s); return m };
// real shadows: the sun follows the scene's size; everything solid casts and receives, 'ground' only receives. The first pass must not hide the
// animals (a hidden animal has no shadow), so ghost() stops them painting instead
function shadows(scene, sun, S, res, ground = []) { const r = renderer(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(res, res); const c = sun.shadow.camera; c.left = c.bottom = -S; c.right = c.top = S; c.near = .1; c.far = sun.position.length() + S * 3; sun.shadow.bias = -.0015; sun.shadow.normalBias = S * .002;
  scene.traverse(o => { if (!o.isMesh || o.material.transparent) return; o.receiveShadow = !o.userData.noRec; o.castShadow = !ground.includes(o) }) }
const ghost = (list, on) => list.forEach(d => d.traverse(q => { if (q.isMesh) for (const m of Array.isArray(q.material) ? q.material : [q.material]) { m.colorWrite = !on; m.depthWrite = !on } }));
const ss = x => x * x * (3 - 2 * x), cl = (x, a, b) => Math.max(a, Math.min(b, x));
const face = (dx, dz) => Math.atan2(-dz, dx);                       // model forward is +x
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// neighbours: fighters from the reels who live on Pangaea (episode numbers as posted)
const RES = { spino: ['SPINOSAURUS', 'EP 04'], cerato: ['CERATOSAURUS', 'EP 04'], allo: ['ALLOSAURUS', 'EP 02'], giga: ['GIGANOTOSAURUS', 'EP 05'],
  carcharo: ['CARCHARODONTOSAURUS', 'EP 05'], sucho: ['SUCHOMIMUS', 'EP 08'], trex: ['T. REX', 'EP 01'], trike: ['TRICERATOPS', 'EP 01'], anky: ['ANKYLOSAURUS', 'EP 02'] };
const NB = { trex: ['trike', 'spino'], trike: ['trex', 'cerato'], anky: ['allo', 'sucho'] };

// light by the player's own clock: dawn, day, dusk, night
function sky(h) {
  const K = [[0, 0x0c1428, 0x3a4870, .35, .25], [5, 0x1a2038, 0x4a5078, .4, .35], [7, 0xe8b088, 0xffd8a8, .7, 1.2], [9, 0x8cc0d8, 0xfff4d8, .8, 1.6],
    [17, 0x8cc0d8, 0xfff0d0, .8, 1.6], [19, 0xd88858, 0xffb070, .65, 1.1], [21, 0x1c2038, 0x50588a, .4, .4], [24, 0x0c1428, 0x3a4870, .35, .25]];
  let i = 0; while (K[i + 1][0] <= h) i++; const [h0, a0, b0, c0, d0] = K[i], [h1, a1, b1, c1, d1] = K[i + 1], k = (h - h0) / (h1 - h0);
  const mix = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
  return { bg: mix(a0, a1), sun: mix(b0, b1), amb: c0 + (c1 - c0) * k, int: d0 + (d1 - d0) * k, night: h >= 21 || h < 6 };
}

export function sanctuaryScene(o) {
  const { key, st, len, name } = o, R0 = rng(11), S = SPEC[key], L = len, P = Math.max(6, L * 2.4);
  const hour = o.hour ?? (new Date().getHours() + new Date().getMinutes() / 60), SK = sky(hour);
  const scene = new THREE.Scene(), env = new THREE.Group(), occ = new THREE.Group(); scene.add(env, occ);
  scene.background = SK.bg; scene.fog = new THREE.Fog(SK.bg, P * 2.2, P * 6);
  scene.add(new THREE.AmbientLight(0xffffff, SK.amb)); const sun = new THREE.DirectionalLight(SK.sun, SK.int); sun.position.set(-P, P * 2, P * .8); scene.add(sun);
  const nightK = SK.night ? 1 : 0;
  // ground (an occluder: legs of a lying animal go under it), grass patches, sand and the sea to the north
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(P * 8, 40), M(0x5a7f34)); gnd.rotation.x = -Math.PI / 2; occ.add(gnd);
  for (let i = 0; i < 26; i++) { const p = blob([0x4e7230, 0x67903c, 0x7a8a40, 0x8a7a4a][i % 4], [P * (.2 + R0() * .4), .01, P * (.15 + R0() * .3)], [10, 3]);
    p.position.set((R0() - .5) * P * 5, .02, (R0() - .5) * P * 4); env.add(p) }
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(P * 16, P * 1.2), M(0xe0cc8c)); sand.rotation.x = -Math.PI / 2; sand.position.set(0, .03, -P * 3.1); env.add(sand);
  const seaM = M(0x2c6e8c), sea = new THREE.Mesh(new THREE.PlaneGeometry(P * 16, P * 6), seaM); sea.rotation.x = -Math.PI / 2; sea.position.set(0, .05, -P * 6.6); env.add(sea);
  const foam = []; for (let i = 0; i < 9; i++) { const f = blob(0xf4f0e0, [P * .25, .01, P * .02], [6, 3]); f.position.set((i - 4) * P * .9, .07, -P * 3.65); env.add(f); foam.push(f) }
  // grass tufts (instanced) that sway
  const tuftG = new THREE.ConeGeometry(.05, .3, 3); tuftG.translate(0, .15, 0);
  const NT = 420, tufts = new THREE.InstancedMesh(tuftG, M(0x7fa44a), NT), TT = [], dm = new THREE.Object3D();
  for (let i = 0; i < NT; i++) { const a = R0() * 7, r = Math.sqrt(R0()) * P * 1.6; TT.push([Math.cos(a) * r, Math.sin(a) * r, .6 + R0() * 1.2, R0() * 7]) }
  env.add(tufts);
  // the plot: a fence ring with a gate, a nest and a pond
  const fM = M(0x8a6a3a), posts = Math.round(P * 2.4);
  for (let i = 0; i < posts; i++) { const a = i / posts * Math.PI * 2; if (Math.abs(Math.sin(a - Math.PI / 2)) < .08 && Math.cos(a - Math.PI / 2) > 0) continue;
    const p = new THREE.Mesh(new THREE.BoxGeometry(.18 + P * .01, .9 + P * .03, .18 + P * .01), fM); p.position.set(Math.cos(a) * P, (.9 + P * .03) / 2, Math.sin(a) * P); occ.add(p) }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(P, .05 + P * .004, 4, 60), M(0xa88a54)); rail.rotation.x = -Math.PI / 2; rail.position.y = .6 + P * .02; occ.add(rail);
  const POND = [P * .42, P * .32], PR = P * .26;
  const pondM = M(0x3d8fb0), pond = new THREE.Mesh(new THREE.CircleGeometry(PR, 28), pondM); pond.rotation.x = -Math.PI / 2; pond.position.set(POND[0], .06, POND[1]); env.add(pond);
  const shore = new THREE.Mesh(new THREE.CircleGeometry(PR * 1.18, 28), M(0xcdb880)); shore.rotation.x = -Math.PI / 2; shore.position.set(POND[0], .04, POND[1]); env.add(shore);
  for (let i = 0; i < 14; i++) { const a = R0() * 7, r = new THREE.Mesh(new THREE.ConeGeometry(.04 * P / 6, .9 * P / 6, 4), M(0x8aa04a)); r.position.set(POND[0] + Math.cos(a) * PR * 1.05, .45 * P / 6, POND[1] + Math.sin(a) * PR * 1.05); env.add(r) }
  const ripM = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0 }), rips = [];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 24), ripM.clone()); r.rotation.x = -Math.PI / 2; r.position.set(POND[0], .08, POND[1]); env.add(r); rips.push({ r, t0: -9 }) }
  const NEST = [-P * .42, -P * .28];
  { const n = new THREE.Mesh(new THREE.TorusGeometry(P * .09, P * .03, 6, 18), M(0x6a4a2a)); n.rotation.x = -Math.PI / 2; n.scale.set(1, 1, .5); n.position.set(NEST[0], P * .01, NEST[1]); env.add(n);
    for (let i = 0; i < 3; i++) { const sh = blob(0xe8e0c8, [P * .02, P * .012, P * .025], [6, 4]); sh.position.set(NEST[0] + (i - 1) * P * .05, P * .01, NEST[1] + (i % 2) * P * .03); env.add(sh) } }
  // trees: conifers and cycads, a few rocks and a log; the trees sway
  const sway = [], TREES = [];
  function conifer(x, z, s) { const g = new THREE.Group(); g.position.set(x, 0, z); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.25 * s, .35 * s, 2.4 * s, 5), M(0x6a4a2a)); tr.position.y = 1.2 * s; g.add(tr);
    const top = new THREE.Group(); top.position.y = 2 * s; g.add(top); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.9 - k * .5) * s, 2.2 * s, 6), M([0x2f5a26, 0x3f6a2e, 0x4f7d36][k])); c.position.y = (.6 + k * 1.1) * s; top.add(c) }
    occ.add(g); TREES.push([g, s]); sway.push({ o: top, p: R0() * 7, a: .03 }) }
  function cycad(x, z, s) { const g = new THREE.Group(); g.position.set(x, 0, z); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.3 * s, .4 * s, 1.1 * s, 6), M(0x7a5a34)); tr.position.y = .55 * s; g.add(tr);
    const cr = new THREE.Group(); cr.position.y = 1.1 * s; g.add(cr); for (let k = 0; k < 9; k++) { const f = new THREE.Group(); f.rotation.y = k / 9 * Math.PI * 2; f.rotation.z = .5;
      const lf = blob(k % 2 ? 0x5d8c38 : 0x4a7a2e, [.9 * s, .05 * s, .18 * s], [6, 3]); lf.position.x = .8 * s; f.add(lf); cr.add(f) } occ.add(g); TREES.push([g, s]); sway.push({ o: cr, p: R0() * 7, a: .06 }) }
  for (let i = 0; i < 16; i++) { const a = R0() * 7, r = P * (1.25 + R0() * 1.6), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > P * 1.2 && Math.abs(x) < P * .6) continue; (i % 3 ? conifer : cycad)(x, z, P / 7 * (.8 + R0() * .6)) }
  cycad(-P * .7, P * .45, P / 9); cycad(P * .15, -P * .7, P / 10);
  for (let i = 0; i < 10; i++) { const a = R0() * 7, r = P * (1.05 + R0() * .8), s = P * (.02 + R0() * .05), rk = blob([0xb8b29e, 0x8a8470][i % 2], [s * 1.4, s * .8, s], [6, 4]); rk.position.set(Math.cos(a) * r, s * .3, Math.sin(a) * r); env.add(rk) }
  { const lg = new THREE.Mesh(new THREE.CylinderGeometry(P * .035, P * .035, P * .45, 7), M(0x6a4a2a)); lg.rotation.z = Math.PI / 2; lg.rotation.y = .6; lg.position.set(-P * .1, P * .03, P * .62); env.add(lg) }
  // fireflies at night, dragonflies over the pond by day, pterosaurs overhead
  const bugM = new THREE.MeshBasicMaterial({ color: SK.night ? 0xf8ff9a : 0x4ad0e0, fog: false }), bugs = [];
  for (let i = 0; i < (SK.night ? 22 : 5); i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(P * .012, P * .012, P * .012), bugM); env.add(b); bugs.push({ b, a: R0() * 7, r: R0(), s: .5 + R0(), h: R0() }) }
  const pteros = []; if (!SK.night) for (let i = 0; i < 3; i++) { const g = new THREE.Group(), bd = blob(0x6a4a3a, [P * .05, P * .015, P * .015], [6, 4]); g.add(bd);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, P * .03, 0, 0, 0, 0, P * .14], 3)); wg.computeVertexNormals();
    const wm = M(0x9a6a4a, { side: THREE.DoubleSide }), w1 = new THREE.Mesh(wg, wm), w2 = new THREE.Mesh(wg, wm); w2.scale.z = -1; g.add(w1, w2); env.add(g); pteros.push({ g, w1, w2, a: R0() * 7, r: P * (1.2 + R0() * .8), h: P * (1.3 + R0() * .5), s: .12 + R0() * .08 }) }

  // your dinosaur
  const dino = theropod(key); grow(dino, key, st); const ds = L / S.len; dino.scale.setScalar(ds); scene.add(dino);
  const me = { x: -P * .1, z: P * .1, h: 0, v: 0, wk: 0, s: SK.night ? 'sleep' : 'look', T: 2, tx: 0, tz: 0, k: 0, call: -9, head: 0 };
  if (SK.night) { me.x = NEST[0] + P * .12; me.z = NEST[1] + P * .1 } me.h = face(1, .4);
  const events = []; let say = '';
  // scripted visits: leaving the plot for the daily hunt, or coming back from it
  if (o.script === 'leave') { me.x = P * .1; me.z = -P * .15; me.h = face(0, 1); me.s = 'look'; me.wp = [[0, P * .8], [0, P * 2.2]] }
  if (o.script === 'return') { me.x = 0; me.z = P * 1.9; me.h = face(0, -1); me.s = 'look'; me.wp = [[0, P * .4]] }
  if (o.script) me.T = .3;
  // neighbours: two reel fighters wander outside the fence, at their real size
  const nbs = (NB[key] || ['spino', 'allo']).map((k, i) => { const m = theropod(k); m.scale.setScalar(1); scene.add(m); const a = i ? -.9 : Math.PI + .9, r = P + SPEC[k].len * .3 + 1;
    return { k, m, x: Math.cos(a) * r, z: Math.sin(a) * r * .9, h: 0, a, r, wk: 0, T: 4 + i * 3, s: SK.night ? 'sleep' : 'walk', dir: i ? 1 : -1 } });
  const dinos = [dino, ...nbs.map(n => n.m)];

  // poses on top of pose(): head down (graze, drink), lying down (rest, sleep)
  function headDown(m, k) { if (m.userData.rig) return RG.act(m, { graze: k }); const j = m.userData.j; if (j.neck) j.neck.rotation.z -= (m.userData.S.quad ? .45 : 1.0) * k; if (j.head && !m.userData.S.quad) j.head.rotation.z -= .2 * k }
  function lie(m, k, t) { if (m.userData.rig) return RG.act(m, { lie: k }); const j = m.userData.j, Sx = m.userData.S; j.hips.position.y = Sx.hip * (1 - .62 * k) + Math.sin(t * 1.2) * .02 * k;
    if (j.legs) j.legs.forEach(Lg => { if (Lg.knee) Lg.knee.rotation.z -= 1.2 * k * (Lg.front ? -1 : 1); if (Lg.hip) Lg.hip.rotation.z += .5 * k * (Lg.front ? -1 : 1) });
    if (j.neck) j.neck.rotation.z -= .55 * k; if (j.tail) j.tail.forEach(s => s.rotation.z -= .02 * k) }
  const inPlot = (x, z) => Math.hypot(x, z) < P * .86 && Math.hypot(x - POND[0], z - POND[1]) > PR * 1.25;
  function pick() { for (let n = 0; n < 20; n++) { const a = R0() * 7, r = Math.sqrt(R0()) * P * .8, x = Math.cos(a) * r, z = Math.sin(a) * r; if (inPlot(x, z)) return [x, z] } return [0, 0] }
  function next() { const r = R0(); me.k = 0;
    if (me.wp) { if (me.wp.length) { me.s = 'walk'; me.goal = 'script'; [me.tx, me.tz] = me.wp.shift(); return } me.wp = null;
      if (o.end === 'roar') { me.s = 'call'; me.call = last; events.push('roar'); return } me.s = 'rest'; me.T = 99; return }
    if (me.s === 'walk') { me.s = me.goal || 'look'; me.goal = null; me.T = me.s === 'graze' ? 4 + R0() * 4 : me.s === 'drink' ? 4 + R0() * 3 : me.s === 'rest' ? 9 + R0() * 8 : me.s === 'watch' ? 3 + R0() * 2 : 2 + R0() * 2;
      if (me.s === 'drink') rips.forEach((q, i) => q.t0 = -9) ; return }
    me.s = 'walk'; if (r < .32) { me.goal = 'graze';[me.tx, me.tz] = pick() } else if (r < .52) { me.goal = 'drink'; const a = face(me.x - POND[0], me.z - POND[1]); me.tx = POND[0] + Math.cos(-a) * PR * 1.3; me.tz = POND[1] - Math.sin(-a) * PR * 1.3 }
    else if (r < .66) { me.goal = 'rest';[me.tx, me.tz] = [NEST[0] + P * .12, NEST[1] + P * .1] } else if (r < .8) { me.goal = 'watch'; const n = nbs[0]; const d = Math.hypot(n.x, n.z); me.tx = n.x / d * P * .7; me.tz = n.z / d * P * .7 }
    else { me.goal = 'look';[me.tx, me.tz] = pick() } }
  const cam = new THREE.PerspectiveCamera(36, SW / SH, .1, P * 12), out = document.createElement('canvas'); out.width = SW; out.height = SH;
  const camP = new THREE.Vector3(me.x + L * 1.3, L * 1.1 + 2.2, me.z + L * 2.2 + 3), camL = new THREE.Vector3(me.x, L * .2, me.z);
  const tmp = document.createElement('canvas'); tmp.width = SW; tmp.height = SH; const tx = tmp.getContext('2d', { willReadFrequently: true });
  let last = 0, WIDE = 0;

  function frame(t) {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    // your dinosaur's day
    if (me.s === 'call') { const u = t - me.call; me.h = turn(me.h, face(camP.x - me.x, camP.z - me.z), .15); if (u < .5) pose(dino, t, 'idle'); else if (u < 1.7) pose(dino, t, 'wind', Math.min(1, (u - .5) * 2.2), 0); else { pose(dino, t, 'idle'); if (u > 2.4) { me.s = SK.night ? 'sleep' : 'look'; me.T = 1.5; me.k = 0 } } }
    else if (me.s === 'walk') { const dx = me.tx - me.x, dz = me.tz - me.z, d = Math.hypot(dx, dz), sp = Math.max(.6, L * .18);
      me.h = turn(me.h, face(dx, dz), .08); me.v = Math.min(me.goal === 'script' ? Math.max(sp, P * .45) : sp, d * 1.5); me.x += Math.cos(me.h) * me.v * dt; me.z -= Math.sin(me.h) * me.v * dt; me.wk += me.v * dt / ds;
      pose(dino, t, 'walk', 0, me.v / ds, me.wk); if (d < Math.max(.3, L * .08)) next() }
    else { me.T -= dt; me.k = Math.min(1, me.k + dt * 1.2); pose(dino, t, 'idle', 0, 0);
      if (me.s === 'graze') headDown(dino, ss(me.k) * (.75 + .25 * Math.sin(t * 2.3)));
      if (me.s === 'drink') { headDown(dino, ss(me.k)); if (me.k >= 1) rips.forEach((q, i) => { if (t - q.t0 > 2.4 && (Math.floor(t * 1.3) % 3) === i) { q.t0 = t; const a = me.h, hx = me.x + Math.cos(a) * L * .45, hz = me.z - Math.sin(a) * L * .45; q.r.position.set(hx, .08, hz) } }) }
      if (me.s === 'rest' || me.s === 'sleep') lie(dino, ss(me.k), t);
      if (me.s === 'watch') { const n = nbs[0]; me.h = turn(me.h, face(n.x - me.x, n.z - me.z), .05) }
      if (me.s === 'look') { const j = dino.userData.j, lk = Math.sin(t * .7) * .35; if (dino.userData.rig) RG.act(dino, { look: lk * 1.6 }); else if (j.neck) j.neck.rotation.y = lk }
      if (me.T <= 0 && me.s !== 'sleep') next() }
    dino.position.set(me.x, 0, me.z); dino.rotation.y = me.h;
    // neighbours stroll along the far side of the fence, or sleep at night
    nbs.forEach(n => { if (n.s === 'sleep') { pose(n.m, t, 'idle'); lie(n.m, 1, t) } else { n.T -= dt;
      if (n.s === 'walk') { const sp = SPEC[n.k].len * .09; n.a += n.dir * sp * dt / n.r; const nx = Math.cos(n.a) * n.r, nz = Math.sin(n.a) * n.r * .9; n.h = turn(n.h, face(nx - n.x, nz - n.z), .1); n.x = nx; n.z = nz; n.wk += sp * dt; pose(n.m, t, 'walk', 0, sp, n.wk); if (n.T < 0) { n.s = 'graze'; n.T = 5 + R0() * 5 } }
      else { pose(n.m, t, 'idle'); headDown(n.m, .8); if (n.T < 0) { n.s = 'walk'; n.T = 6 + R0() * 6; if (R0() < .3) n.dir *= -1 } } }
      n.m.position.set(n.x, 0, n.z); n.m.rotation.y = n.h });
    // world motion
    sway.forEach(s => { s.o.rotation.z = Math.sin(t * .9 + s.p) * s.a; s.o.rotation.x = Math.cos(t * .7 + s.p) * s.a * .6 });
    for (let i = 0; i < NT; i++) { const [x, z, h, p] = TT[i]; dm.position.set(x, 0, z); dm.scale.set(P / 7, h * P / 7, P / 7); dm.rotation.set(Math.sin(t * 1.6 + p + x * .2) * .18, 0, Math.cos(t * 1.3 + p) * .12); dm.updateMatrix(); tufts.setMatrixAt(i, dm.matrix) } tufts.instanceMatrix.needsUpdate = true;
    pondM.color.setHex(0x3d8fb0).lerp(new THREE.Color(0x5aa8c8), (Math.sin(t * 1.1) * .5 + .5) * .25);
    seaM.color.setHex(0x2c6e8c).lerp(new THREE.Color(0x3a84a4), (Math.sin(t * .6) * .5 + .5) * .3); foam.forEach((f, i) => { f.position.z = -P * 3.65 + Math.sin(t * .8 + i) * P * .05; f.scale.x = P * (.2 + .08 * Math.sin(t + i * 2)) });
    rips.forEach(q => { const u = (t - q.t0) / 2.2; q.r.material.opacity = u >= 0 && u < 1 ? .6 * (1 - u) : 0; const s = (.05 + u * .5) * L * .5; q.r.scale.set(s, s, s) });
    bugs.forEach((b, i) => { const a = b.a + t * b.s * .6; if (SK.night) { b.b.position.set(Math.cos(a) * P * (.3 + b.r * .9), P * (.04 + .08 * (Math.sin(t * 2 + i) * .5 + .5)), Math.sin(a * 1.3) * P * (.3 + b.r * .7)); b.b.visible = Math.sin(t * 3 + i * 1.7) > -.3 }
      else b.b.position.set(POND[0] + Math.cos(a * 2) * PR * (.4 + b.r * .5) + Math.sin(t * 9 + i) * .05 * P / 6, P * .05 + Math.sin(t * 5 + i) * P * .01, POND[1] + Math.sin(a * 1.7) * PR * .6) });
    pteros.forEach(q => { const a = q.a + t * q.s, x = Math.cos(a) * q.r + me.x * .3, z = Math.sin(a) * q.r * .7 + me.z * .3; q.g.position.set(x, q.h + Math.sin(t + q.a) * P * .05, z); q.g.rotation.y = face(-Math.sin(a), -Math.cos(a) * .7); const f = Math.sin(t * 7 + q.a) * .6; q.w1.rotation.x = f; q.w2.rotation.x = -f });
    // camera: drift around your animal, keep it framed, slowly
    // close on your animal most of the time; every ~40 s pull back to show the plot, the neighbours and the coast
    const cyc = t % 40, wide = o.script || t - me.call < 6 ? 0 : cyc > 28 ? ss(cl((cyc - 28) / 3, 0, 1)) * ss(cl((40 - cyc) / 3, 0, 1)) : 0; WIDE = wide;
    const ca = o.script ? 1.25 : .5 + Math.sin(t * .05) * .5, D = (o.script ? L * 2.7 + 2 : L * 1.7 + 1.6) * (1 - wide) + P * 3.3 * wide, want = new THREE.Vector3(me.x * (1 - wide) + Math.sin(ca) * D, (L * .8 + 1.1) * (1 - wide) + P * 1.9 * wide, me.z * (1 - wide) + Math.cos(ca) * D);
    camP.lerp(want, Math.min(1, dt * (o.script ? 3 : .8))); camL.lerp(new THREE.Vector3(me.x * (1 - wide), L * .18, me.z * (1 - wide) - P * .6 * wide), Math.min(1, dt * (o.script ? 4 : 1.5))); cam.position.copy(camP); cam.lookAt(camL); scene.fog.near = D * 1.3; scene.fog.far = D * 4.5;
    TREES.forEach(([g, s]) => { const dx = g.position.x - camP.x, dz = g.position.z - camP.z, d = Math.hypot(dx, dz), tx = camL.x - camP.x, tz = camL.z - camP.z, tl = Math.hypot(tx, tz) || 1, along = (dx * tx + dz * tz) / tl, side = Math.abs(dx * tz - dz * tx) / tl;
      g.visible = !(d < s * 3.2 || (along > 0 && along < tl && side < s * 2.2)) });  // never let a tree block the view
    say = { walk: me.goal === 'drink' ? 'IS HEADING TO THE POND' : me.goal === 'rest' ? 'IS GOING BACK TO ITS NEST' : me.goal === 'watch' ? 'HAS NOTICED THE ' + RES[nbs[0].k][0] : 'IS WANDERING ITS PLOT',
      graze: 'IS SNIFFING THROUGH THE FERNS', drink: 'IS DRINKING AT THE POND', rest: 'IS RESTING BY THE NEST', sleep: 'IS ASLEEP. NIGHT ON PANGAEA', watch: 'IS WATCHING THE ' + RES[nbs[0].k][0],
      look: 'IS LOOKING AROUND', call: 'CALLS BACK TO YOU' }[me.s] || '';
    // render: environment, then the animals alone with trees, fence and ground writing depth only, then a 1 px outline
    const r = renderer(), g = out.getContext('2d');
    if (!me.sh) { me.sh = 1; shadows(scene, sun, P * 1.7, 1024, [gnd, sand, sea, pond, shore]) } ghost(dinos, true); r.setClearColor(SK.bg, 1); r.render(scene, cam); g.drawImage(r.domElement, 0, 0);
    env.visible = false; occ.traverse(q => { if (q.material) q.material.colorWrite = false }); ghost(dinos, false); const bg = scene.background; scene.background = null; r.setClearColor(0, 0); r.shadowMap.autoUpdate = false; r.render(scene, cam); r.shadowMap.autoUpdate = true; scene.background = bg;
    tx.clearRect(0, 0, SW, SH); tx.drawImage(r.domElement, 0, 0); const im = tx.getImageData(0, 0, SW, SH), d = im.data, m = new Uint8Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const i = y * SW + x, q = i * 4; if (m[i]) d[q + 3] = 255; else if ((x > 0 && m[i - 1]) || (x < SW - 1 && m[i + 1]) || (y > 0 && m[i - SW]) || (y < SH - 1 && m[i + SW])) { d[q] = 14; d[q + 1] = 16; d[q + 2] = 10; d[q + 3] = 255 } else d[q + 3] = 0 }
    tx.putImageData(im, 0, 0); g.drawImage(tmp, 0, 0); env.visible = true; occ.traverse(q => { if (q.material) q.material.colorWrite = true });
    if (nightK) { g.fillStyle = 'rgba(10,16,40,.18)'; g.fillRect(0, 0, SW, SH) }
    return out }
  const proj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return v.z > 1 ? null : [(v.x + 1) / 2 * SW, (1 - v.y) / 2 * SH] };
  return {
    frame,
    tap() { if (me.s === 'call') return false; const wasAsleep = me.s === 'sleep'; me.s = 'call'; me.call = t0(); events.push(wasAsleep ? 'wake' : 'roar'); return true },
    status: () => o.say ? o.say(me.s) : (name || 'YOUR DINOSAUR') + ' ' + say,
    labels: () => nbs.map(n => { const p = proj(n.x, SPEC[n.k].hip * 1.9, n.z); return p && { x: p[0], y: p[1], t: RES[n.k][0], ep: RES[n.k][1] } }).filter(Boolean),
    events, night: SK.night, wide: () => WIDE,
  };
  function t0() { return last }
}

// ---------- the Pangaea map for the menu: the whole island from above, every reel fighter at home, your plot marked ----------
export const MW = 240, MH = 200;
const HOME = [ // key, x, z, name, episode, requested by (from the reels)
  ['trex', -30, 14, 'T. REX', 'EP 01', ''], ['trike', -8, 16, 'TRICERATOPS', 'EP 01', ''], ['allo', -32, -6, 'ALLOSAURUS', 'EP 02', '@nechmebytsvabe'], ['anky', -10, -6, 'ANKYLOSAURUS', 'EP 02', '@nechmebytsvabe'],
  ['spino', -28, -32, 'SPINOSAURUS', 'EP 04', '@mohamad_rizki01'], ['cerato', -6, -30, 'CERATOSAURUS', 'EP 04', '@mohamad_rizki01'], ['giga', 16, -20, 'GIGANOTOSAURUS', 'EP 05', '@gomezmiltonn'],
  ['carcharo', 30, -6, 'CARCHARODONTOSAURUS', 'EP 05', '@gomezmiltonn'], ['deinosuchus', -16, 37, 'DEINOSUCHUS', 'EP 06', '@cody_homerunner'], ['sucho', 8, 31, 'SUCHOMIMUS', 'EP 08', '@faxhecux750x'],
  ['stego', 24, 14, 'STEGOSAURUS', 'EP 09', '@joaquinfernandez6311'],
  // newer reel fighters (rigged models only; the chunky set has none of them)
  ['tyranno', 4, -14, 'TYRANNOTITAN', 'EP 07', '@gomezmiltonn'], ['acro', 24, 0, 'ACROCANTHOSAURUS', 'EP 07', '@gomezmiltonn'], ['anax', 6, 6, 'ALLOSAURUS ANAX', 'EP 09', '@joaquinfernandez6311'],
  ['utah', -20, 26, 'UTAHRAPTOR', 'EP 10', '@cody_homerunner'], ['compy', 16, 22, 'COMPSOGNATHUS', 'EP 12', '@defa_554']];
export function mapScene(o) {
  const { key, st, name } = o, PPM = 2.05, EL = 36 * Math.PI / 180, R0 = rng(5);
  const scene = new THREE.Scene(), env = new THREE.Group(), occ = new THREE.Group(); scene.add(env, occ); scene.background = new THREE.Color(0x24607c);
  scene.add(new THREE.AmbientLight(0xffffff, .65)); const sun = new THREE.DirectionalLight(0xfff4d8, 1.5); sun.position.set(-90, 95, -20); scene.add(sun);
  const cam = new THREE.OrthographicCamera(-MW / 2 / PPM, MW / 2 / PPM, MH / 2 / PPM, -MH / 2 / PPM, .1, 600); cam.position.set(0, Math.sin(EL) * 250, Math.cos(EL) * 250); cam.lookAt(0, 0, 0);
  function blobShape(rx, rz, seed, n = 40, amp = .12) { const sh = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 1 + amp * Math.sin(a * 3 + seed) + amp * .6 * Math.sin(a * 5 + seed * 2); const x = Math.cos(a) * rx * r, z = Math.sin(a) * rz * r; i ? sh.lineTo(x, z) : sh.moveTo(x, z) } return sh }
  function slab(shape, y, c, h = .6, x = 0, z = 0) { const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(x, y + h, z); const m = new THREE.Mesh(g, M(c)); env.add(m); return m }
  const seaM = M(0x2c6e8c), sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), seaM); sea.rotation.x = -Math.PI / 2; sea.position.y = -.6; env.add(sea);
  const surf = slab(blobShape(53, 61, 1), -.62, 0x4a90b0, .05);
  slab(blobShape(50, 58, 1), -.6, 0xe2cf8e, .6); slab(blobShape(46, 53, 1), -.4, 0x7fa24a, .5);
  // relief: green hills, a red mesa range and one smoking volcano, placed clear of the animals' homes
  const hill = (x, z, r, h, c, top) => { const g = new THREE.ConeGeometry(r, h, 9, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + .5, k = y < .02 || y > .98 ? 1 : 1 + .28 * Math.sin(i * 12.9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } g.computeVertexNormals(); const m = new THREE.Mesh(g, M(c, { flatShading: true })); m.position.set(x, h / 2 - .1, z); occ.add(m); if (top) { const t = new THREE.Mesh(new THREE.ConeGeometry(r * .36, h * .34, 9), M(top, { flatShading: true })); t.position.set(x, h * .84, z); occ.add(t) } return m };
  [[-43, 14, 5, 6], [-40, -20, 5, 7], [2, -44, 6, 8], [-6, 26, 4.5, 4], [18, 8, 4, 4.5], [-20, 6, 4, 4], [40, 18, 4, 5]].forEach(q => hill(q[0], q[1], q[2], q[3], 0x6d9440)); [[34, -26, 6, 10], [27, -31, 5, 7], [39, -17, 4.5, 7]].forEach(q => hill(q[0], q[1], q[2], q[3], 0x9a4a30, 0xc87850)); hill(12, -4, 7.5, 13, 0x5e4a40, 0xe0d8d0);
  const smoke = []; for (let i = 0; i < 6; i++) { const b = blob(0xe8e4dc, [1, 1, 1], [7, 5]); b.userData.noRec = 1; occ.add(b); smoke.push(b) }
  const patch = (x, z, rx, rz, seed, c, y = .1) => slab(blobShape(rx, rz, seed, 32, .15), y, c, .05, x, z);
  patch(-14, 4, 18, 14, 2, 0xb3a466); patch(22, -2, 16, 22, 4, 0xa85a38); patch(-20, -30, 19, 14, 1, 0xd9c486, .08); const lake = patch(-20, -30, 15, 10, 1, 0x3d8fb0);
  patch(4, 36, 34, 10, 3, 0xd9c486, .08); const river = patch(4, 36, 30, 6, 3, 0x3d8fb0);
  const sway = [];
  function tree(x, z, s) { const g = new THREE.Group(); g.position.set(x, 0, z); const t = new THREE.Mesh(new THREE.CylinderGeometry(.35 * s, .45 * s, 3 * s, 5), M(0x6a4a2a)); t.position.y = 1.5 * s; g.add(t);
    const c = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 5 * s, 6), M(0x3f6a2e)); c.position.y = 5 * s; g.add(c); occ.add(g); sway.push({ o: c, p: R0() * 7 }) }
  [[-40, -10], [-38, 8], [-30, 24], [38, -30], [40, 2], [30, 30], [-4, -44], [8, -46], [-44, -22], [14, -32], [-2, -14], [4, 8], [-22, 28], [36, -18]].forEach(([x, z]) => tree(x, z, .8 + R0() * .5));
  // your plot: a fenced square near the east coast with a gold flag
  const PL = [34, 34]; { const p = new THREE.Mesh(new THREE.BoxGeometry(10, .15, 8), M(0x9a8a4a)); p.position.set(PL[0], .2, PL[1]); env.add(p);
    for (let i = 0; i <= 5; i++) for (const [dx, dz] of [[i * 2 - 5, -4], [i * 2 - 5, 4]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.45, 1.4, .45), M(0xd8c8a0)); f.position.set(PL[0] + dx, .9, PL[1] + dz); occ.add(f) } }
  const flag = new THREE.Group(); flag.position.set(PL[0] - 4, 0, PL[1] - 4); occ.add(flag); { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 9, 5), M(0xd8c8a0)); pole.position.y = 4.5; flag.add(pole) }
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, .2), M(0xf2b62a)); cloth.position.set(2, 7.6, 0); flag.add(cloth);
  // residents: wander around home in slow loops
  const res = HOME.filter(h => SPEC[h[0]]).map((h, i) => { const m = theropod(h[0]); m.scale.setScalar(Math.max(1.25, 3 / SPEC[h[0]].len)); scene.add(m); return { h, m, a: R0() * 7, r: 3 + R0() * 4, sp: .05 + R0() * .05, dir: i % 2 ? 1 : -1, wk: 0, x: h[1], z: h[2], hd: 0, rest: 0 } });
  const mine = key ? theropod(key) : new THREE.Group(); if (key) { grow(mine, key, st); mine.scale.setScalar(Math.max(1.25, 4 / SPEC[key].len) * [.5, .65, .82, 1][st]) } scene.add(mine);
  const me = { a: 0, x: PL[0], z: PL[1], wk: 0 };
  const dinos = [...res.map(r => r.m), mine], out = document.createElement('canvas'); out.width = MW; out.height = MH;
  const tmp = document.createElement('canvas'); tmp.width = MW; tmp.height = MH; const tx = tmp.getContext('2d', { willReadFrequently: true });
  let last = 0;
  function frame(t) { const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    res.forEach(r => { if (r.rest > 0) { r.rest -= dt; pose(r.m, t + r.a, 'idle'); } else { r.a += r.dir * r.sp * dt * 6; const nx = r.h[1] + Math.cos(r.a) * r.r, nz = r.h[2] + Math.sin(r.a) * r.r * .8, d = Math.hypot(nx - r.x, nz - r.z);
      r.hd = face(nx - r.x, nz - r.z); r.x = nx; r.z = nz; r.wk += d / 1.25; pose(r.m, t + r.a, 'walk', 0, dt > 0 ? d / dt / 1.25 : 0, r.wk); if (R0() < dt * .08) r.rest = 2 + R0() * 4 }
      r.m.position.set(r.x, .15, r.z); r.m.rotation.y = r.hd });
    me.a += dt * .5; const mx = PL[0] + Math.cos(me.a) * 2.2, mz = PL[1] + Math.sin(me.a) * 1.6; mine.rotation.y = face(mx - me.x, mz - me.z); const md = Math.hypot(mx - me.x, mz - me.z) / mine.scale.x; me.wk += md; me.x = mx; me.z = mz;
    if (key) pose(mine, t, 'walk', 0, mine.userData.rig ? (dt > 0 ? md / dt : 0) : 1.2, me.wk); mine.position.set(me.x, .3, me.z);
    sway.forEach(s => { s.o.rotation.z = Math.sin(t * .8 + s.p) * .04 }); cloth.rotation.y = Math.sin(t * 2.4) * .25; cloth.scale.x = .85 + .15 * Math.sin(t * 3.1);
    seaM.color.setHex(0x2c6e8c).lerp(new THREE.Color(0x3a84a4), (Math.sin(t * .6) * .5 + .5) * .35); surf.scale.setScalar(1 + Math.sin(t * .9) * .012);
    lake.material.color.setHex(0x3d8fb0).lerp(new THREE.Color(0x5aa8c8), (Math.sin(t * 1.1) * .5 + .5) * .3); river.material.color.copy(lake.material.color);
    smoke.forEach((b, i) => { const u = (t * .12 + i / 6) % 1, k = .5 + 2 * u; b.position.set(12 + u * 7, 13.5 + u * 10, -4 - u * 2); b.scale.setScalar(k * Math.min(1, (1 - u) * 4)) });
    const r = renderer(MW, MH), g = out.getContext('2d');
    if (!me.sh) { me.sh = 1; shadows(scene, sun, 70, 1024, [sea, surf]) } r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = (me.n = (me.n || 0) + 1) % 4 === 1; ghost(dinos, true); r.setClearColor(0x24607c, 1); r.render(scene, cam); g.drawImage(r.domElement, 0, 0);
    env.visible = false; occ.traverse(q => { if (q.material) q.material.colorWrite = false }); ghost(dinos, false); const bg = scene.background; scene.background = null; r.setClearColor(0, 0); r.shadowMap.autoUpdate = false; r.render(scene, cam); r.shadowMap.autoUpdate = true; scene.background = bg;
    tx.clearRect(0, 0, MW, MH); tx.drawImage(r.domElement, 0, 0); const im = tx.getImageData(0, 0, MW, MH), d = im.data, m = new Uint8Array(MW * MH);
    for (let i = 0; i < MW * MH; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x, q = i * 4; if (m[i]) d[q + 3] = 255; else if ((x > 0 && m[i - 1]) || (x < MW - 1 && m[i + 1]) || (y > 0 && m[i - MW]) || (y < MH - 1 && m[i + MW])) { d[q] = 14; d[q + 1] = 16; d[q + 2] = 10; d[q + 3] = 255 } else d[q + 3] = 0 }
    tx.putImageData(im, 0, 0); g.drawImage(tmp, 0, 0); env.visible = true; occ.traverse(q => { if (q.material) q.material.colorWrite = true });
    return out }
  const proj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * MW, (1 - v.y) / 2 * MH] };
  return { frame, count: res.length,
    mine: () => { const p = proj(me.x, 4, me.z); return { x: p[0], y: p[1], t: name } },
    spot: i => { const r = res[i % res.length], p = proj(r.x, SPEC[r.h[0]].hip * 1.6 + 1, r.z); return { x: p[0], y: p[1], t: r.h[3], ep: r.h[4], by: r.h[5] } },
    plotAt: (x, y) => { const p = proj(PL[0], 0, PL[1]); return Math.hypot(x - p[0], y - p[1]) < 26 } };
}

// ---------- the menu portrait: your dinosaur up close, breathing, looking about, now and then calling ----------
export const PW = 240, PHT = 120;
export function portraitScene(o) {
  const { key, st, len } = o, L = len, R0 = rng(23), hour = new Date().getHours() + new Date().getMinutes() / 60, SK = sky(hour);
  const scene = new THREE.Scene(), env = new THREE.Group(); scene.add(env); scene.background = SK.bg; scene.fog = new THREE.Fog(SK.bg, L * 3, L * 9);
  scene.add(new THREE.AmbientLight(0xffffff, SK.amb + .1)); const sun = new THREE.DirectionalLight(SK.sun, SK.int); sun.position.set(-L * 2, L * 4, L * 3); scene.add(sun);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(L * 12, 30), M(0x5a7f34)); gnd.rotation.x = -Math.PI / 2; env.add(gnd);
  for (let i = 0; i < 12; i++) { const p = blob([0x4e7230, 0x67903c, 0x8a7a4a][i % 3], [L * (.3 + R0() * .6), .01, L * (.2 + R0() * .4)], [10, 3]); p.position.set((R0() - .5) * L * 8, .01, -R0() * L * 5); env.add(p) }
  const tuftG = new THREE.ConeGeometry(.05, .3, 3); tuftG.translate(0, .15, 0); const NT = 160, tufts = new THREE.InstancedMesh(tuftG, M(0x7fa44a), NT), TT = [], dm = new THREE.Object3D();
  for (let i = 0; i < NT; i++) TT.push([(R0() - .5) * L * 7, -R0() * L * 4 + L, .6 + R0(), R0() * 7]); env.add(tufts);
  const sway = []; for (let i = 0; i < 6; i++) { const s = L / 4 * (.7 + R0() * .6), g = new THREE.Group(), x = (i - 2.5) * L * 1.4 + (R0() - .5) * L, z = -L * (2.2 + R0() * 2);
    g.position.set(x, 0, z); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.3 * s, .4 * s, 1.1 * s, 6), M(0x7a5a34)); tr.position.y = .55 * s; g.add(tr); const cr = new THREE.Group(); cr.position.y = 1.1 * s; g.add(cr);
    for (let k = 0; k < 9; k++) { const f = new THREE.Group(); f.rotation.y = k / 9 * Math.PI * 2; f.rotation.z = .5; const lf = blob(k % 2 ? 0x5d8c38 : 0x4a7a2e, [.9 * s, .05 * s, .18 * s], [6, 3]); lf.position.x = .8 * s; f.add(lf); cr.add(f) } env.add(g); sway.push({ o: cr, p: R0() * 7 }) }
  const dino = theropod(key); grow(dino, key, st); dino.scale.setScalar(L / SPEC[key].len); scene.add(dino);
  const cam = new THREE.PerspectiveCamera(30, PW / PHT, .05, L * 30), out = document.createElement('canvas'); out.width = PW; out.height = PHT;
  const tmp = document.createElement('canvas'); tmp.width = PW; tmp.height = PHT; const tx = tmp.getContext('2d', { willReadFrequently: true });
  let act = 'idle', aT = 3, aU = 0, look = 0, lookT = 0, callAt = -9, pend = false; const events = [];
  function frame(t) {
    aT -= .08; if (aT <= 0) { const r = R0(); act = r < .35 ? 'look' : r < .55 ? 'sniff' : r < .7 ? 'call' : 'idle'; aT = act === 'call' ? 2.2 : 2 + R0() * 3; aU = 0; lookT = (R0() - .5) * 1.2; if (act === 'call') { callAt = t; events.push('call') } }
    if (pend) { pend = false; act = 'call'; aT = 2.2; callAt = t }
    aU += .08; look += (((act === 'look') ? lookT : 0) - look) * .08;
    if (act === 'call') { const u = t - callAt; if (u < 1.3) pose(dino, t, 'wind', Math.min(1, u * 1.6), 0); else pose(dino, t, 'idle') } else pose(dino, t, 'idle', 0, 0);
    const j = dino.userData.j; if (dino.userData.rig) RG.act(dino, { look: look * 1.6, graze: act === 'sniff' ? .55 * Math.min(1, aU) : 0 }); else if (j.neck) { j.neck.rotation.y = look; if (act === 'sniff') j.neck.rotation.z -= (dino.userData.S.quad ? .4 : .9) * Math.min(1, aU) * (.8 + .2 * Math.sin(t * 3)) }
    dino.rotation.y = -Math.PI / 2 + .9 + Math.sin(t * .15) * .15;
    for (let i = 0; i < NT; i++) { const [x, z, h, p] = TT[i]; dm.position.set(x, 0, z); dm.scale.set(L / 4, h * L / 4, L / 4); dm.rotation.set(Math.sin(t * 1.6 + p + x) * .2, 0, Math.cos(t * 1.3 + p) * .12); dm.updateMatrix(); tufts.setMatrixAt(i, dm.matrix) } tufts.instanceMatrix.needsUpdate = true;
    sway.forEach(s => { s.o.rotation.z = Math.sin(t * .9 + s.p) * .05 });
    const a = .35 + Math.sin(t * .1) * .12, D = L * 1.35 + .6; cam.position.set(Math.sin(a) * D, L * .32 + .25, Math.cos(a) * D); cam.lookAt(0, SPEC[key].hip * L / SPEC[key].len * .75, 0);
    const r = renderer(PW, PHT), g = out.getContext('2d');
    if (!dino.userData.sh) { dino.userData.sh = 1; shadows(scene, sun, L * 1.6, 1024, [gnd]) } ghost([dino], true); r.setClearColor(SK.bg, 1); r.render(scene, cam); g.drawImage(r.domElement, 0, 0);
    env.visible = false; ghost([dino], false); const bg = scene.background; scene.background = null; r.setClearColor(0, 0); r.shadowMap.autoUpdate = false; r.render(scene, cam); r.shadowMap.autoUpdate = true; scene.background = bg; env.visible = true;
    tx.clearRect(0, 0, PW, PHT); tx.drawImage(r.domElement, 0, 0); const im = tx.getImageData(0, 0, PW, PHT), d = im.data, m = new Uint8Array(PW * PHT);
    for (let i = 0; i < PW * PHT; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
    for (let y = 0; y < PHT; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x, q = i * 4; if (m[i]) d[q + 3] = 255; else if ((x > 0 && m[i - 1]) || (x < PW - 1 && m[i + 1]) || (y > 0 && m[i - PW]) || (y < PHT - 1 && m[i + PW])) { d[q] = 14; d[q + 1] = 16; d[q + 2] = 10; d[q + 3] = 255 } else d[q + 3] = 0 }
    tx.putImageData(im, 0, 0); g.drawImage(tmp, 0, 0); return out }
  return { frame, events, poke() { if (act === 'call') return false; pend = true; return true } };
}
