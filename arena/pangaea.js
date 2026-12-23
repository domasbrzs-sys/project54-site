// Mesozoic Arena: PANGAEA, the island where every dinosaur lives, as its own full-window screen.
// mapScene({ mine: [{ key, st, name }] }) -> { frame(t) -> canvas, labels() } ; label positions are shares of the window (0..1).
// Nothing here runs down or costs anything: it is a place to look at your animals between hunts.
import * as THREE from './model3d/three.module.min.js';
import { theropod, pose, SPEC } from './model3d/rigged.js';

const GRAD = (() => { const d = new Uint8Array([80, 80, 80, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const M = (c, o) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: GRAD }, o || {}));
let R = null;
function renderer(w, h) { if (!R) { R = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1) } const v = R.getSize(new THREE.Vector2()); if (v.x !== w || v.y !== h) R.setSize(w, h, false); return R }
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const blob = (c, s, seg = [8, 6]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg[0], seg[1]), M(c)); m.scale.set(...s); return m };
// real shadows: the sun follows the scene's size; everything solid casts and receives, 'ground' only receives. The first pass must not hide the
// animals (a hidden animal has no shadow), so ghost() stops them painting instead
function shadows(scene, sun, S, res, ground = []) { const r = R; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(res, res); const c = sun.shadow.camera; c.left = c.bottom = -S; c.right = c.top = S; c.near = .1; c.far = sun.position.length() + S * 3; sun.shadow.bias = -.0015; sun.shadow.normalBias = S * .002;
  scene.traverse(o => { if (!o.isMesh || o.material.transparent) return; o.receiveShadow = !o.userData.noRec; o.castShadow = !ground.includes(o) }) }
const ghost = (list, on) => list.forEach(d => d.traverse(q => { if (q.isMesh) for (const m of Array.isArray(q.material) ? q.material : [q.material]) { m.colorWrite = !on; m.depthWrite = !on } }));
const ss = x => x * x * (3 - 2 * x), cl = (x, a, b) => Math.max(a, Math.min(b, x));
const face = (dx, dz) => Math.atan2(-dz, dx);                       // model forward is +x
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;


// ---------- the island from above: every fighter at home, your land marked with the gold flag ----------
const HOME = [ // key, x, z, name, episode, requested by (from the reels)
  ['trex', -30, 14, 'T. REX', 'EP 01', ''], ['trike', -8, 16, 'TRICERATOPS', 'EP 01', ''], ['allo', -32, -6, 'ALLOSAURUS', 'EP 02', '@nechmebytsvabe'], ['anky', -10, -6, 'ANKYLOSAURUS', 'EP 02', '@nechmebytsvabe'],
  ['spino', -28, -32, 'SPINOSAURUS', 'EP 04', '@mohamad_rizki01'], ['cerato', -6, -30, 'CERATOSAURUS', 'EP 04', '@mohamad_rizki01'], ['giga', 16, -20, 'GIGANOTOSAURUS', 'EP 05', '@gomezmiltonn'],
  ['carcharo', 30, -6, 'CARCHARODONTOSAURUS', 'EP 05', '@gomezmiltonn'], ['deinosuchus', -16, 37, 'DEINOSUCHUS', 'EP 06', '@cody_homerunner'], ['sucho', 8, 31, 'SUCHOMIMUS', 'EP 08', '@faxhecux750x'],
  ['stego', 24, 14, 'STEGOSAURUS', 'EP 09', '@joaquinfernandez6311'],
  // newer reel fighters (rigged models only; the chunky set has none of them)
  ['tyranno', 4, -14, 'TYRANNOTITAN', 'EP 07', '@gomezmiltonn'], ['acro', 24, 0, 'ACROCANTHOSAURUS', 'EP 07', '@gomezmiltonn'], ['anax', 6, 6, 'ALLOSAURUS ANAX', 'EP 09', '@joaquinfernandez6311'],
  ['utah', -20, 26, 'UTAHRAPTOR', 'EP 10', '@cody_homerunner'], ['compy', 16, 22, 'COMPSOGNATHUS', 'EP 12', '@defa_554']];
export function mapScene(o) {
  // the island is about 108 x 84 units on the screen; on a wide window it sits right of the text, on a phone under it
  const kf = Math.min(1, 560 / Math.min(innerWidth, innerHeight)), MW = Math.round(innerWidth * kf), MH = Math.round(innerHeight * kf), wide = MW > MH * 1.1;
  const PPM = wide ? Math.min(MW * .62 / 108, MH * .92 / 88) : MW * .98 / 108, OX = wide ? MW * .15 / PPM : 0, EL = 36 * Math.PI / 180, R0 = rng(5);
  const scene = new THREE.Scene(), env = new THREE.Group(), occ = new THREE.Group(); scene.add(env, occ); scene.background = new THREE.Color(0x24607c);
  scene.add(new THREE.AmbientLight(0xffffff, .65)); const sun = new THREE.DirectionalLight(0xfff4d8, 1.5); sun.position.set(-90, 95, -20); scene.add(sun);
  const cam = new THREE.OrthographicCamera(-MW / 2 / PPM - OX, MW / 2 / PPM - OX, MH / 2 / PPM, -MH / 2 / PPM, .1, 600); cam.position.set(0, Math.sin(EL) * 250, Math.cos(EL) * 250); cam.lookAt(0, 0, 0);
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
  // your land: open ground near the south-east coast with a gold flag
  const PL = [31, 32]; patch(PL[0], PL[1], 11, 8, 6, 0xa9b45c, .12);
  const flag = new THREE.Group(); flag.position.set(PL[0] - 5, 0, PL[1] - 5); occ.add(flag); { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 9, 5), M(0xd8c8a0)); pole.position.y = 4.5; flag.add(pole) }
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, .2), M(0xf2b62a)); cloth.position.set(2, 7.6, 0); flag.add(cloth);
  // residents: wander around home in slow loops
  const res = HOME.filter(h => SPEC[h[0]]).map((h, i) => { const m = theropod(h[0]); m.scale.setScalar(Math.max(1.25, 3 / SPEC[h[0]].len)); scene.add(m); return { h, m, a: R0() * 7, r: 3 + R0() * 4, sp: .05 + R0() * .05, dir: i % 2 ? 1 : -1, wk: 0, x: h[1], z: h[2], hd: 0, rest: 0 } });
  const mine = o.mine.map((d, i) => { const m = theropod(d.key, d.st); m.scale.setScalar(Math.max(1.25, 4.5 / SPEC[d.key].len) * [.6, .75, .88, 1][d.st]); scene.add(m); return { d, m, a: i * 2.1, wk: 0, x: PL[0], z: PL[1], r: 1 + i * .35 } }), me = {};
  const dinos = [...res.map(r => r.m), ...mine.map(q => q.m)], out = document.createElement('canvas'); out.width = MW; out.height = MH;
  const tmp = document.createElement('canvas'); tmp.width = MW; tmp.height = MH; const tx = tmp.getContext('2d', { willReadFrequently: true });
  let last = 0;
  function frame(t) { const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    res.forEach(r => { if (r.rest > 0) { r.rest -= dt; pose(r.m, t + r.a, 'idle'); } else { r.a += r.dir * r.sp * dt * 6; const nx = r.h[1] + Math.cos(r.a) * r.r, nz = r.h[2] + Math.sin(r.a) * r.r * .8, d = Math.hypot(nx - r.x, nz - r.z);
      r.hd = face(nx - r.x, nz - r.z); r.x = nx; r.z = nz; r.wk += d / 1.25; pose(r.m, t + r.a, 'walk', 0, dt > 0 ? d / dt / 1.25 : 0, r.wk); if (R0() < dt * .08) r.rest = 2 + R0() * 4 }
      r.m.position.set(r.x, .15, r.z); r.m.rotation.y = r.hd });
    mine.forEach(q => { q.a += dt * .4; const nx = PL[0] + Math.cos(q.a) * 3.4 * q.r, nz = PL[1] + Math.sin(q.a) * 2.4 * q.r, d = Math.hypot(nx - q.x, nz - q.z) / q.m.scale.x; q.m.rotation.y = face(nx - q.x, nz - q.z); q.x = nx; q.z = nz; q.wk += d; pose(q.m, t, 'walk', 0, dt > 0 ? d / dt : 0, q.wk); q.m.position.set(nx, .3, nz) });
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
  const proj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 } };
  return { frame, wide,
    labels: () => ({ mine: mine.map(q => ({ ...proj(q.x, SPEC[q.d.key].hip * q.m.scale.x * 1.9 + 1, q.z), key: q.d.key, t: q.d.name })),
      others: res.map(r => ({ ...proj(r.x, SPEC[r.h[0]].hip * r.m.scale.x * 1.7 + 1, r.z), key: r.h[0], t: r.h[3], by: r.h[5] })) }) };
}
