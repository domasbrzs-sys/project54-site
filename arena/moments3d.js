// Mesozoic Arena: hatch and stage-up scenes in 3D, filling the whole window, and the small 3D pictures of the cards.
// Each scene returns frame(t, shift) -> canvas; shift {x, y} (0..1) moves the subject aside when a card covers part of the window.
// Text, sound and cards are in app.js. Models: model3d/rigged.js (the reel engine's rigs with their own young).
import * as THREE from './model3d/three.module.min.js';
import { theropod, pose, SPEC } from './model3d/rigged.js';

let W = 180, H = 320; // scene size in pixels, set from the window by fit()
const GRAD = (() => { const d = new Uint8Array([80, 80, 80, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const M = (c, o) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: GRAD }, o || {}));
let R = null;
function renderer(w = W, h = H) { if (!R) { R = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1) } const c = R.domElement; if (c.width !== w || c.height !== h) R.setSize(w, h, false); return R }
// about 480 pixels on the short side, never more than the window has: chunky pixels as in the fights
function fit() { const k = Math.min(1, 480 / Math.min(innerWidth, innerHeight)); W = Math.round(innerWidth * k); H = Math.round(innerHeight * k); for (const c of [tmp, wh]) { c.width = W; c.height = H } }
export function available() { try { renderer(); return !!R.getContext() } catch (e) { return false } }
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const blob = (c, s, seg = [10, 7], mo) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg[0], seg[1]), M(c, mo)); m.scale.set(...s); return m };

function model(key, st, lenM) { const m = theropod(key, st), s = lenM / SPEC[key].len; m.scale.setScalar(s); m.userData.s = s; return m }

// draw the dinosaur layer with a dark 1 px outline over the environment layer
const tmp = document.createElement('canvas'), tx = tmp.getContext('2d', { willReadFrequently: true });
const wh = document.createElement('canvas'), wx = wh.getContext('2d');
function outlined(white) {
  tx.clearRect(0, 0, W, H); tx.drawImage(R.domElement, 0, 0); const im = tx.getImageData(0, 0, W, H), d = im.data, m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, o = i * 4;
    if (m[i]) d[o + 3] = 255; else if ((x > 0 && m[i - 1]) || (x < W - 1 && m[i + 1]) || (y > 0 && m[i - W]) || (y < H - 1 && m[i + W])) { d[o] = 14; d[o + 1] = 16; d[o + 2] = 10; d[o + 3] = 255 } else d[o + 3] = 0 }
  tx.putImageData(im, 0, 0);
  if (white > 0) { wx.clearRect(0, 0, W, H); wx.globalCompositeOperation = 'source-over'; wx.drawImage(tmp, 0, 0); wx.globalCompositeOperation = 'source-atop'; wx.fillStyle = 'rgba(255,248,222,' + Math.min(1, white) + ')'; wx.fillRect(0, 0, W, H); return wh }
  return tmp
}
// two passes: everything but the dinosaur, then the dinosaur alone (occluders write depth only)
function render2(scene, cam, dinos, occ, out, white) {
  const r = renderer(), g = out.getContext('2d');
  dinos.forEach(d => d.visible = false); r.setClearColor(scene.userData.bg, 1); r.render(scene, cam); g.drawImage(r.domElement, 0, 0);
  const env = scene.userData.env; env.visible = false; occ.forEach(o => { o.visible = true; o.traverse(q => { if (q.material) q.material.colorWrite = false }) });
  dinos.forEach(d => d.visible = d.userData.show !== false); const bg = scene.background; scene.background = null; r.setClearColor(0, 0); r.render(scene, cam); scene.background = bg;
  g.drawImage(outlined(white), 0, 0); env.visible = true; occ.forEach(o => o.traverse(q => { if (q.material) q.material.colorWrite = true }));
}
function ferns(env, R0, n, r0, r1, cols) { // fronds: flattened leaf blobs fanning from a base
  for (let i = 0; i < n; i++) { const a = R0() * Math.PI * 2, r = r0 + R0() * (r1 - r0), f = new THREE.Group(); f.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    const k = 5 + (R0() * 3 | 0); for (let q = 0; q < k; q++) { const fr = new THREE.Group(), L = .5 + R0() * .5; fr.rotation.y = q / k * Math.PI * 2 + R0() * .4; fr.rotation.z = .5 + R0() * .4;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.008, .014, L, 4), M(cols[0])); stem.position.y = L / 2; fr.add(stem); for (let s = 0; s < 11; s++) { const k = 1 - s / 12, lf = blob(cols[s % 2], [.035 * k + .01, .012, .17 * k], [5, 3]); lf.position.set(0, .06 + s * (L - .06) / 11, 0); fr.add(lf) } f.add(fr) }
    f.scale.setScalar(.8 + R0() * .7); env.add(f) } }

// ---------- small 3D pictures for the menu and the cards ----------
const SC = new Map(), pic = (id, make) => { if (!SC.has(id)) SC.set(id, make()); return SC.get(id) };
function stage3(L, w = 180, h = 320) { const s = new THREE.Scene(); s.add(new THREE.AmbientLight(0xffffff, .75)); const k = new THREE.DirectionalLight(0xfff0d0, 1.7); k.position.set(-3, 6, 5); s.add(k); const c = new THREE.OrthographicCamera(-L / 2, L / 2, L * h / w / 2, -L * h / w / 2, .01, 60); return { s, c } }
// a speckled egg in a small twig nest, drawn into g (w x h); rot = rocking, glow = warm light from inside
export function drawEgg(g, w, h, key, cols, rot, glow) {
  const e = pic('egg' + key, () => { const { s, c } = stage3(1), R0 = rng(key.length * 17 + 5), egg = new THREE.Group(), body = blob(new THREE.Color(cols[0]), [.29, .38, .29], [20, 16]); body.position.y = .38; egg.add(body); s.add(egg);
    for (let i = 0; i < 46; i++) { const a = R0() * 6.28, b = Math.acos(1 - 2 * R0()), q = blob(new THREE.Color(cols[i % 3 ? 2 : 1]), [.02 + R0() * .022, .02 + R0() * .015, .008], [6, 4]); q.position.set(Math.sin(b) * Math.cos(a) * .287, .38 + Math.cos(b) * .377, Math.sin(b) * Math.sin(a) * .287); q.lookAt(q.position.x * 2, q.position.y + (q.position.y - .38) * .6, q.position.z * 2); egg.add(q) }
    for (let i = 0; i < 80; i++) { const a = R0() * 6.28, d = .3 + R0() * .13, t = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .2 + R0() * .16, 4), M([0x7a5a34, 0x9a7448, 0x5e4426, 0x4a361e][i % 4])); t.position.set(Math.cos(a) * d, .02 + R0() * .12, Math.sin(a) * d); t.rotation.set(R0() * .6 - .3, -a + R0() - .5, 1.57 + R0() * .5 - .25, 'YXZ'); t.rotation.y = -a + Math.PI / 2 + R0() * .7 - .35; s.add(t) }
    c.position.set(0, 2.4, 4); c.lookAt(0, .33, 0); return { s, c, egg, body } });
  e.egg.rotation.z = rot; e.body.material.emissive.setHex(0xffb040).multiplyScalar(glow * .28); const r = renderer(180, 320); r.setClearColor(0, 0); r.render(e.s, e.c); const v = 180 * h / w; g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.drawImage(r.domElement, 0, (320 - v) / 2, 180, v, 0, 0, w, h) }
// a side view of the animal at one growth stage, w x h, body length filling the width; col = flat silhouette colour for stages still to come
const PICS = new Map();
export function sidePic(key, st, w, h, col) { const id = [key, st, w, h, col].join(); if (PICS.has(id)) return PICS.get(id);
  const { s, c } = stage3(1.08, w, h), m = model(key, st, 1); m.rotation.y = -.35; s.add(m); pose(m, .3, 'idle', 0, 0); m.updateMatrixWorld(true);
  // the lofted skins are rebuilt every pose, so measure their points, not cached boxes
  const b = new THREE.Box3(), v = new THREE.Vector3(); m.traverse(q => { if (!q.isMesh || q.isInstancedMesh || !(q.layers.mask & 1) || !q.visible) return; const p = q.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld)) });
  const y = (b.min.y + b.max.y) / 2, x = (b.min.x + b.max.x) / 2, k = Math.max((b.max.x - b.min.x) / 1.0, (b.max.y - b.min.y) * w / h * 1.12); c.zoom = 1 / k; c.updateProjectionMatrix(); c.position.set(x, y + .4, 3); c.lookAt(x, y, 0);
  const r = renderer(w, h); r.setClearColor(0, 0); r.render(s, c); const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'); g.drawImage(r.domElement, 0, 0); if (col) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, w, h) } PICS.set(id, o); return o }

// push the subject away from a card: x to the left, y up, as a share of the window
function shift(cam, s) { if (s && (s.x || s.y)) cam.setViewOffset(W, H, W * s.x, H * s.y, W, H); else cam.clearViewOffset() }

// ---------- hatch ----------
export function hatchScene(key, eggCols) { fit();
  const [c0, c1, c2] = eggCols.map(c => new THREE.Color(c)), R0 = rng(7);
  const scene = new THREE.Scene(), env = new THREE.Group(); scene.add(env); scene.userData = { env, bg: 0x1a140c }; scene.background = new THREE.Color(0x1a140c); scene.fog = new THREE.Fog(0x1a140c, 3.5, 9);
  scene.add(new THREE.AmbientLight(0xffe2b8, .7)); const sun = new THREE.DirectionalLight(0xffd8a0, 1.7); sun.position.set(2.5, 4, 3); scene.add(sun);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(12, 24), M(0x4a3a24)); gnd.rotation.x = -Math.PI / 2; env.add(gnd);
  for (let i = 0; i < 70; i++) { const a = R0() * 7, r = .9 + R0() * 4, s = .03 + R0() * .07, st = blob([0x6e5a40, 0x5a4a34, 0x857058][i % 3], [s * 1.3, s * .6, s], [6, 4]); st.position.set(Math.cos(a) * r, s * .3, Math.sin(a) * r); env.add(st) }
  ferns(env, R0, 14, 1.3, 3.5, [0x3f6a2a, 0x5d8c38]);
  // nest: a low mound of twigs around a hollow
  const mound = new THREE.Mesh(new THREE.TorusGeometry(.5, .16, 6, 20), M(0x5a4228)); mound.rotation.x = -Math.PI / 2; mound.scale.set(1, 1, .55); mound.position.y = .05; env.add(mound);
  for (let i = 0; i < 90; i++) { const a = R0() * 7, r = .32 + R0() * .36, L = .2 + R0() * .25, tw = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, L, 4), M([0x7a5a34, 0x9a7448, 0x5e4426, 0x4a361e][i % 4]));
    tw.position.set(Math.cos(a) * r, .06 + R0() * .14, Math.sin(a) * r); tw.rotation.set(R0() * 3, R0() * 3, Math.PI / 2 + (R0() - .5) * .8); env.add(tw) }
  const hollow = new THREE.Mesh(new THREE.CircleGeometry(.34, 16), M(0x2a1e12)); hollow.rotation.x = -Math.PI / 2; hollow.position.y = .02; env.add(hollow);
  // egg with speckles, cracks and light leaking through them
  const EH = .3, egg = new THREE.Group(); egg.position.y = EH; env.add(egg);
  const shellM = M(c0, { side: THREE.DoubleSide }); const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), shellM); body.scale.set(.23, EH, .23); egg.add(body);
  for (let i = 0; i < 34; i++) { const th = R0() * Math.PI * 2, ph = .3 + R0() * 2.5, sp = blob(c2, [.018, .012, .018], [5, 3]); sp.position.set(Math.sin(ph) * Math.cos(th) * .228, Math.cos(ph) * EH * .99, Math.sin(ph) * Math.sin(th) * .228); sp.lookAt(sp.position.clone().multiplyScalar(2)); egg.add(sp) }
  const cracks = [], glowM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0 });
  for (let i = 0; i < 18; i++) { const th = i / 18 * Math.PI * 2, y = (i % 2 ? .03 : -.03) + (R0() - .5) * .02, rr = .232 * Math.sqrt(1 - (y / EH) ** 2), c = new THREE.Mesh(new THREE.BoxGeometry(.09, .014, .02), new THREE.MeshBasicMaterial({ color: 0x1a120a }));
    c.position.set(Math.cos(th) * rr, y, Math.sin(th) * rr); c.rotation.y = -th + Math.PI / 2; c.rotation.z = (i % 2 ? .5 : -.5); c.visible = false; egg.add(c); const gl = new THREE.Mesh(new THREE.BoxGeometry(.07, .006, .024), glowM); c.add(gl); gl.position.z = .002; cracks.push(c) }
  // after the burst: bottom half-shell with a jagged rim, top pieces fly off
  const bot = new THREE.Group(); bot.position.y = EH; bot.visible = false; scene.add(bot);
  const bm = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, Math.PI / 2 + .1, Math.PI / 2 - .1), shellM); bm.scale.set(.23, EH, .23); bot.add(bm);
  for (let i = 0; i < 12; i++) { const th = i / 12 * Math.PI * 2, t = new THREE.Mesh(new THREE.ConeGeometry(.03, .07, 3), shellM); t.position.set(Math.cos(th) * .225, -.04 + .03, Math.sin(th) * .225); bot.add(t) }
  const pieces = []; for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5, i / 6 * Math.PI * 2, Math.PI / 3, 0, Math.PI / 2), shellM); p.scale.set(.23, EH, .23); p.visible = false; scene.add(p);
    const a = Math.PI + (i / 5) * Math.PI; pieces.push({ p, vx: Math.cos(a) * (.7 + R0() * .5), vz: Math.sin(a) * (.5 + R0() * .4) - .2, vy: 1.6 + R0(), sx: (R0() - .5) * 9, sz: (R0() - .5) * 9 }) }
  const chips = []; for (let i = 0; i < 16; i++) { const c = blob(i % 2 ? c0 : c1, [.025, .01, .02], [4, 3]); c.visible = false; scene.add(c); chips.push({ c, a: R0() * 7, v: .5 + R0() * .9, vy: .8 + R0() * 1.2 }) }
  const dustM = new THREE.MeshBasicMaterial({ color: 0xc8b490, transparent: true, opacity: 0 }); const dust = []; for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), dustM); d.visible = false; scene.add(d); dust.push({ d, a: R0() * 7, v: .3 + R0() * .5 }) }
  const leak = new THREE.PointLight(0xffc860, 0, 1.5); leak.position.set(0, EH, 0); scene.add(leak);
  // the hatchling: 1.1 m-ish model crouched in the shell, then out
  const dino = model(key, 0, 1.05); dino.rotation.y = -Math.PI / 2 + .5; scene.add(dino); dino.visible = false; dino.userData.show = false;
  const cam = new THREE.PerspectiveCamera(34, W / H, .05, 30), out = document.createElement('canvas'); out.width = W; out.height = H;
  const camAt = (t) => { const k = Math.min(1, t / 2.6), e = k * k * (3 - 2 * k); let p = new THREE.Vector3(.35 - .35 * e, 1.9 - .65 * e, 3.6 - 1.4 * e), l = new THREE.Vector3(0, .3, 0);
    if (t > 2.7) { const q = Math.min(1, (t - 2.7) / 2), f = q * q * (3 - 2 * q); p = p.lerp(new THREE.Vector3(.8, 1.3, 2.9), f); l.set(0, .28, .2 * f) } cam.position.copy(p); cam.lookAt(l) };
  const WOB = [.9, 1.5, 2.05, 2.4];
  const fov = cam.aspect < 1 ? 34 : 27; cam.fov = fov; return function frame(t, sh) {
    shift(cam, sh); camAt(t); let white = 0;
    if (t < 2.7) { let w = 0; for (const c of WOB) { const d = t - c; if (d > 0 && d < .32) w = Math.max(w, 1 - d / .32) } egg.rotation.z = Math.sin(t * 38) * .2 * w; egg.rotation.x = Math.cos(t * 31) * .08 * w; egg.visible = true; bot.visible = false;
      const n = Math.floor(Math.max(0, (t - .85) / 1.6) * cracks.length); cracks.forEach((c, i) => c.visible = i < n); const gl = t > 2 ? Math.min(1, (t - 2) / .5) : 0; glowM.opacity = gl; leak.intensity = gl * .45;
      chips.forEach((c, i) => { const t0 = WOB[i % 4], u = t - t0; c.c.visible = u > 0 && u < .7 && i < 8; if (c.c.visible) c.c.position.set(Math.cos(c.a) * c.v * u * .4, EH + .1 + c.vy * u * .5 - 2 * u * u, Math.sin(c.a) * c.v * u * .4) }) }
    else { const u = t - 2.7; egg.visible = false; bot.visible = u < 1.6; leak.intensity = Math.max(0, .45 - u);
      pieces.forEach(q => { const k = Math.min(u, .55); q.p.visible = true; q.p.position.set(q.vx * k, Math.max(.02, EH + .05 + q.vy * k - 4.9 * k * k), q.vz * k); q.p.rotation.set(q.sx * k, 0, q.sz * k) });
      chips.forEach(c => { const k = Math.min(u, .6); c.c.visible = true; c.c.position.set(Math.cos(c.a) * c.v * k, Math.max(.01, EH + c.vy * k - 4.9 * k * k), Math.sin(c.a) * c.v * k) });
      dust.forEach(d => { d.d.visible = u < 1.2; const r = .03 + u * .1; d.d.scale.set(r * 1.4, r * .7, r * 1.4); d.d.position.set(Math.cos(d.a) * (.25 + d.v * u * .6), .04 + u * .1, Math.sin(d.a) * (.25 + d.v * u * .6) - .1) }); dustM.opacity = Math.max(0, .35 - u * .3);
      dino.visible = true; dino.userData.show = true; const s0 = dino.userData.s;
      if (u < .8) { const k = Math.min(1, u / .35); dino.scale.setScalar(s0 * (.65 + .35 * k)); dino.position.set(0, -.12 + .1 * k, 0); dino.rotation.y = -Math.PI / 2 + .5 + Math.sin(u * 30) * .25 * (1 - u); pose(dino, u, 'idle', 0, 0) }
      else if (u < 1.5) { dino.scale.setScalar(s0); dino.position.set(0, -.02, 0); const k = (u - .8) / .7; pose(dino, u, 'wind', Math.min(1, k * 2.2), 0); dino.rotation.y = -Math.PI / 2 + .5 }
      else { const k = Math.min(1, (u - 1.5) / 1.2); dino.position.set(.05 * k, 0, .45 * k); dino.rotation.y = -Math.PI / 2 + .5 - .3 * k; if (k < 1) pose(dino, u, 'walk', 0, dino.userData.rig ? .375 / s0 : 1.2, (u - 1.5) * 1.2 * 1.6); else { pose(dino, u, 'idle', 0, 0); dino.rotation.y = -Math.PI / 2 + .2 + Math.sin(u * 1.3) * .25 } }
      if (u < .2) white = 0 }
    render2(scene, cam, [dino], [bot], out, white); return out };
}

// ---------- stage-up ----------
export function stageScene(key, a, b, lenA, lenB) { fit();
  const R0 = rng(3), scene = new THREE.Scene(), env = new THREE.Group(); scene.add(env); scene.userData = { env, bg: 0x1c2a14 }; scene.background = new THREE.Color(0x1c2a14); scene.fog = new THREE.Fog(0x1c2a14, lenB * 1.6 + 3, lenB * 3.5 + 9);
  scene.add(new THREE.AmbientLight(0xe8f0d0, .75)); const sun = new THREE.DirectionalLight(0xfff0c8, 1.6); sun.position.set(3, 6, 4); scene.add(sun);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(40, 28), M(0x4a682c)); gnd.rotation.x = -Math.PI / 2; env.add(gnd);
  const sc = Math.max(1, lenB / 3);
  for (let i = 0; i < 160; i++) { const a2 = R0() * 7, r = (1 + R0() * 9) * sc, g = new THREE.Mesh(new THREE.ConeGeometry(.04 * sc, .25 * sc, 3), M([0x6b8a3c, 0x7e9c48, 0x56762f][i % 3])); g.position.set(Math.cos(a2) * r, .1 * sc, Math.sin(a2) * r); g.rotation.z = (R0() - .5) * .4; env.add(g) }
  ferns(env, R0, 10, 2.2 * sc, 7 * sc, [0x3f6a2a, 0x5d8c38]); env.children.slice(-10).forEach(f => f.scale.multiplyScalar(sc));
  const A = model(key, a, lenA), B = model(key, b, lenB); scene.add(A, B); A.rotation.y = B.rotation.y = -Math.PI / 2 + .6;
  const colM = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(lenB * .35, lenB * .45, 30, 20, 1, true), colM); col.position.y = 15; env.add(col);
  const spM = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), sparks = [];
  for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.04 * sc, .04 * sc, .04 * sc), spM); env.add(s); sparks.push({ s, a: R0() * 7, r: R0() * lenB * .4, d: R0() * 1.4 }) }
  const cam = new THREE.PerspectiveCamera(34, W / H, .05, 200), out = document.createElement('canvas'); out.width = W; out.height = H;
  return function frame(t, sh) { shift(cam, sh);
    const fit = L => L * 2.3 + 1.1, z = Math.min(1, Math.max(0, (t - .8) / 1.4)), ze = z * z * (3 - 2 * z), L = lenA + (lenB - lenA) * ze, D = fit(L), an = .5 + t * .18;
    cam.position.set(Math.sin(an) * D, L * .45 + .4, Math.cos(an) * D); cam.lookAt(0, L * .2, 0);
    const beam = t > .7 && t < 2.6 ? Math.min(1, (t - .7) / .4) * (t > 2.2 ? Math.max(0, (2.6 - t) / .4) : 1) : 0; colM.opacity = .22 * beam; spM.opacity = beam;
    sparks.forEach(p => { const v = ((t - .7 + p.d) % 1.4) / 1.4; p.s.position.set(Math.cos(p.a) * p.r, v * lenB * .9, Math.sin(p.a) * p.r) });
    let white = 0, showB = false;
    if (t < .8) { pose(A, t, 'idle', 0, 0) }
    else if (t < 2) { const u = t - .8, per = Math.max(.06, .32 - u * .22); showB = Math.floor(u / per) % 2 === 1; white = .55; pose(A, t, 'idle'); pose(B, t, 'idle') }
    else { const u = t - 2; showB = true; white = Math.max(0, 1 - u / .5); if (u < .9) pose(B, t, 'wind', Math.min(1, u * 2.5), 0); else pose(B, t, 'idle', 0, 0) }
    A.visible = A.userData.show = !showB; B.visible = B.userData.show = showB;
    render2(scene, cam, [A, B], [], out, white); return out };
}
