// Mesozoic Arena: the fight as a real 3D scene. Perspective camera, terrain with a river, shore or dry wash,
// trees, sky, one sun with shadows, and the reel engine's rigged animals (model3d/rig3d.js, never edited here).
// Render only: it reads the fight sim and never writes to it. The sim stays flat: sim (x, y) metres = scene (x, z).
// initFight3(env) -> { draw(), yaw(), project(x, h, y), canvas, info() }; env gives live access to the game's state.
import * as THREE from './model3d/three.module.min.js';
import { build, Animator, RIG, RIGQ } from './model3d/rig3d.js';

const cl = (x, a, b) => Math.max(a, Math.min(b, x)), ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x) }, TAU = Math.PI * 2;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const rng = s => { let v = s | 0; return () => { v = v + 0x6D2B79F5 | 0; let t = Math.imul(v ^ v >>> 15, 1 | v); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
const h2 = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = ss(x - a), v = ss(y - b); return (h2(a, b) * (1 - u) + h2(a + 1, b) * u) * (1 - v) + (h2(a, b + 1) * (1 - u) + h2(a + 1, b + 1) * u) * v };

// looks per arena: river (Hell Creek), dry (Morrison-like plain), shore (estuary)
const LOOK = {
  river: { sky: ['#3f86b8', '#a9d3dc', '#e8e4c4'], fog: '#bcd6cc', sun: '#fff1cf', g: ['#4c6e2c', '#67893a', '#86a04a'], d: ['#6f5c38', '#8a7548'], bank: '#75603c', bed: '#4a5a48', water: '#3d8d9e', far: '#7fa39a', trees: 'conifer', leaf: ['#2c5a2a', '#3d7234', '#578a3e'], tuft: '#8fae4c', rock: '#8d8b7c' },
  dry: { sky: ['#4c8fc0', '#bcd8dc', '#f3dfb4'], fog: '#e2d3ae', sun: '#fff0c4', g: ['#8a8242', '#a3954e', '#b8a45c'], d: ['#a8834e', '#c09a62'], bank: '#8d6b40', bed: '#cdb07a', water: null, far: '#c08a62', trees: 'umbrella', leaf: ['#4a6a34', '#5f7d3c', '#7d9148'], tuft: '#c2b264', rock: '#a08a6a' },
  shore: { sky: ['#3c8cc4', '#a4dbe2', '#f0ecc8'], fog: '#c4e0dc', sun: '#fff4d6', g: ['#4f7a34', '#6a9440', '#8caa50'], d: ['#8f7a4a', '#a8925c'], bank: '#dcca96', bed: '#b8ab7c', water: '#2f93aa', far: '#7faaa4', trees: 'palm', leaf: ['#357036', '#4a8a3e', '#6aa248'], tuft: '#9aba54', rock: '#a39c86' }
};

// small geometry helper: join parts into one vertex-coloured mesh
function join(parts) { let n = 0; const L = parts.map(([g, c, m]) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); g.computeVertexNormals(); n += g.attributes.position.count; return [g, C(c)] });
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), k = new Float32Array(n * 3); let o = 0;
  for (const [g, c] of L) { p.set(g.attributes.position.array, o * 3); q.set(g.attributes.normal.array, o * 3); for (let i = 0; i < g.attributes.position.count; i++) { k[(o + i) * 3] = c.r; k[(o + i) * 3 + 1] = c.g; k[(o + i) * 3 + 2] = c.b } o += g.attributes.position.count }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(q, 3)); r.setAttribute('color', new THREE.BufferAttribute(k, 3)); return r }
const at = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), V(sx, sy, sz));

function treeGeo(kind, leaf, v) { const P = [], tk = '#6b4c30', tk2 = '#7d5c3c', cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n), ico = r => new THREE.IcosahedronGeometry(r, 1);
  if (kind === 'conifer') { P.push([cyl(.16, .34, 4.4), tk, at(0, 2.2, 0)]); const n = v ? 5 : 4; for (let i = 0; i < n; i++) { const u = i / (n - 1); P.push([cone(2.1 - 1.45 * u, 2.5 - .5 * u, 8), leaf[Math.min(2, i >> (v ? 1 : 0))], at(0, 2.8 + i * 1.45, 0, 1, 1, 1, i * .7)]) } }
  else if (kind === 'umbrella') { P.push([cyl(.2, .42, 6.4), tk2, at(0, 3.2, 0)]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + v, r = 1.5; P.push([cyl(.07, .12, 1.9, 5), tk2, at(Math.cos(a) * .7, 6.1, Math.sin(a) * .7, 1, 1, 1, -a, -.85)]); P.push([ico(1), leaf[i % 3], at(Math.cos(a) * r, 6.9 + (i % 2) * .3, Math.sin(a) * r, 1.5, .55, 1.5)]) } P.push([ico(1), leaf[2], at(0, 7.5, 0, 1.6, .6, 1.6)]) }
  else { let x = 0, y = 0; for (let i = 0; i < 5; i++) { P.push([cyl(.2 - i * .02, .25 - i * .02, 1.35), i % 2 ? tk : tk2, at(x, y + .62, 0, 1, 1, 1, 0, -.05 * i)]); x += .06 * i; y += 1.2 }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, up = i % 2 ? .25 : -.05; P.push([new THREE.IcosahedronGeometry(1, 0), leaf[i % 3], at(x + Math.cos(a) * 1.25, y + .35 + up, Math.sin(a) * 1.25, 1.3, .1, .34, -a, .25 + up)]); P.push([new THREE.IcosahedronGeometry(1, 0), leaf[(i + 1) % 3], at(x + Math.cos(a) * 2.6, y + up * 1.4 - .1, Math.sin(a) * 2.6, .8, .09, .24, -a, -.5)]) } }
  return join(P) }
function cycadGeo(leaf) { const P = [[new THREE.CylinderGeometry(.3, .38, .7, 7), '#7a5c3a', at(0, .35, 0)]]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; P.push([new THREE.IcosahedronGeometry(1, 0), leaf[i % 3], at(Math.cos(a) * .75, .95 + (i % 2) * .22, Math.sin(a) * .75, .85, .07, .2, -a, .35)]) } return join(P) }
function tuftGeo(c) { const P = []; for (let i = 0; i < 5; i++) { const a = i * 1.26; P.push([new THREE.ConeGeometry(.05, .5 + (i % 3) * .14, 3), i % 2 ? c : C(c).multiplyScalar(.8), at(Math.cos(a) * .1, .25, Math.sin(a) * .1, 1, 1, 1, -a, -.3)]) } return join(P) }
function ribGeo() { const P = [[new THREE.CylinderGeometry(.07, .05, 3.2, 5), '#e8e0c6', at(0, .75, 0, 1, 1, 1, 0, Math.PI / 2)]]; for (let i = 0; i < 6; i++) for (const s of [0, Math.PI]) P.push([new THREE.TorusGeometry(.62 - Math.abs(i - 2) * .06, .045, 4, 7, 1.9), '#ece4cc', new THREE.Matrix4().makeTranslation(-1.1 + i * .42, .12, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 + s))]); return join(P) }

export function initFight3(env) {
  const { GFX, inp } = env; let RW = 720, RH = 1280;
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(RW, RH, false);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const cam = new THREE.PerspectiveCamera(50, RW / RH, .3, 420), M = new Map();
  let W = null, wKey = '', cs = null, fr = 0, lost = false;
  R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); R.domElement.addEventListener('webglcontextrestored', () => { lost = false });

  // give GPU memory back between fights (shared geometry is simply uploaded again when used)
  const free = g => g.traverse(o => { if (!o.geometry) return; o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map) m.map.dispose(); m.dispose() } });

  /* ---------- the world for one arena ---------- */
  function world() { const G = env.G, TH = env.TH, kind = TH.arena === 'dry' ? 'dry' : TH.arena === 'shore' ? 'shore' : 'river', key = kind + env.WM + ':' + env.SEED; if (W && key === wKey) return W;
    if (W) { free(W.sc); W.sun.shadow.map && W.sun.shadow.map.dispose() } M.clear(); wKey = key;
    const L = LOOK[kind], rd = rng(env.SEED * 40503 + 977), WM = env.WM, HM = env.HM, cx = WM / 2, cz = HM / 2, sc = new THREE.Scene(), own = o => { o.userData.own = 1; return o };
    const sy = env.sy, wash = x => HM * .62 + 2.4 * Math.sin(x * .13 + 1.3);
    // depth of the ground below the plain, inside and around the arena (metres); animals' feet use it too
    const depth = (x, z) => { if (kind === 'shore') return cl((z - sy(x)) * .34, 0, 2.1); if (kind === 'dry') return .3 * ss(1 - Math.abs(z - wash(x)) / 2.6); return .75 * ss(1.35 - Math.abs(z - sy(x)) / 1.9) };
    const out = (x, z) => Math.max(-x, x - WM, -z, z - HM, 0);
    const hill = (x, z) => { const o = out(x, z); if (o < 5) return 0; const k = ss((o - 5) / 45); let h = k * (1.5 + 9 * vn(x / 26 + 5, z / 26) * vn(x / 60, z / 60 + 3) + k * 4 * vn(x / 11, z / 11)); if (kind === 'shore') h *= ss((sy(x) + 1 - z) / 14); if (kind === 'river') h *= ss((Math.abs(z - sy(x)) - 3) / 12); return h };
    const gy = (x, z) => hill(x, z) - depth(x, z);
    sc.background = C(L.sky[1]); sc.fog = new THREE.Fog(C(L.fog), 55, 190);
    // sky dome
    { const g = new THREE.SphereGeometry(300, 24, 16), p = g.attributes.position, c = new Float32Array(p.count * 3), a = L.sky.map(C), t = C(0); for (let i = 0; i < p.count; i++) { const u = p.getY(i) / 300; if (u > .22) t.lerpColors(a[1], a[0], ss((u - .22) / .6)); else t.lerpColors(a[2], a[1], ss(u / .22)); c.set([t.r, t.g, t.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = own(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))); m.position.set(cx, -6, cz); m.renderOrder = -9; sc.add(m);
      const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, fog: false }), cg = new THREE.IcosahedronGeometry(1, 1), im = own(new THREE.InstancedMesh(cg, cm, 42)), o = new THREE.Object3D(); for (let i = 0; i < 14; i++) { const an = rd() * TAU, r = 215, y = 34 + rd() * 60, s = 7 + rd() * 9; for (let j = 0; j < 3; j++) { o.position.set(cx + Math.cos(an + (j - 1) * .05 * s / 9) * r, y - (j !== 1) * 1.4, cz + Math.sin(an + (j - 1) * .05 * s / 9) * r); o.scale.set(s, s * .28 * (j === 1 ? 1.3 : 1), s); o.updateMatrix(); im.setMatrixAt(i * 3 + j, o.matrix) } } im.frustumCulled = false; sc.add(im) }
    sc.add(new THREE.HemisphereLight(C(L.sky[1]), C(L.d[0]), 1.25)); const sun = new THREE.DirectionalLight(C(L.sun), 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); const sh = sun.shadow.camera; sh.left = -24; sh.right = 24; sh.top = 24; sh.bottom = -24; sh.near = 5; sh.far = 110; sun.shadow.bias = -.0008; sun.shadow.normalBias = .06; sc.add(sun, sun.target);
    // terrain: one grid, fine inside the arena and coarse far away
    { const N = 210, g = new THREE.PlaneGeometry(1, 1, N, N), p = g.attributes.position, c = new Float32Array(p.count * 3), uv = g.attributes.uv, t = C(0), gc = L.g.map(C), dc = L.d.map(C), bk = C(L.bank), bd = C(L.bed), f = u => 62 * u + 118 * u * u * u * u * u;
      for (let i = 0; i < p.count; i++) { const x = cx + f(p.getX(i) * 2), z = cz - f(p.getY(i) * 2), d = depth(x, z); p.setXYZ(i, x, gy(x, z), z); uv.setXY(i, x / 5, z / 5);
        const n = vn(x / 7, z / 7) * .6 + vn(x / 2.4 + 9, z / 2.4) * .4, q = vn(x / 3.1 + 40, z / 3.1); t.lerpColors(gc[0], gc[2], q); t.lerp(dc[0].clone().lerp(dc[1], q), ss((.52 - n) * 7)); 
        const e = kind === 'shore' ? ss((z - sy(x) + 5) / 3.4) : ss(kind === 'dry' ? d / .16 : (d - .01) / .2); t.lerp(bk, e); if (d > .02) t.lerp(bd, ss(d / (kind === 'shore' ? 1.6 : .5))); c.set([t.r, t.g, t.b], i * 3) }
      g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const s = 1 + rd() * 3, v = 200 + rd() * 55 | 0; x.fillStyle = `rgba(${v},${v},${v - 8},.7)`; x.fillRect(rd() * 256, rd() * 256, s, s * (.5 + rd())) }
      const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 4; tx.colorSpace = THREE.SRGBColorSpace; const m = own(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: tx }))); m.receiveShadow = true; m.frustumCulled = false; sc.add(m) }
    // water: a ribbon along the river, or the sea beyond the shore line, with drifting glints and a foam edge
    let water = null, foam = []; if (L.water) { const WY = kind === 'shore' ? -.1 : -.2, cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#d9d9d9'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 46; i++) { x.fillStyle = i % 3 ? 'rgba(255,255,255,.85)' : 'rgba(170,190,200,.6)'; const w = 6 + rd() * 20; x.beginPath(); x.ellipse(rd() * 128, rd() * 128, w / 2, 1 + rd() * 1.2, 0, 0, 7); x.fill() }
      const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; const n = 150, x0 = cx - 175, dx = 350 / n, ps = [], us = [], ix = [], hw = kind === 'shore' ? 0 : 3.1;
      const strip = (a, b, i, xx) => { ps.push(xx, WY, a, xx, WY, b); us.push(xx / 9, a / 9, xx / 9, b / 9); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1) } };
      for (let i = 0; i <= n; i++) { const xx = x0 + i * dx, s = sy(xx); strip(s - hw, kind === 'shore' ? cz + 260 : s + hw, i, xx) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(us, 2)); g.setIndex(ix); g.computeVertexNormals(); water = own(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: L.water, map: tx, transparent: true, opacity: .74, side: THREE.DoubleSide }))); water.receiveShadow = true; water.frustumCulled = false; sc.add(water);
      for (const s0 of kind === 'shore' ? [.3, 1.5] : [-1.75, 1.75]) { const q = [], id = []; for (let i = 0; i <= n * 2; i++) { const xx = x0 + i * dx / 2, s = sy(xx) + s0 + .16 * Math.sin(xx * 1.7) + .1 * Math.sin(xx * 3.9), w = .1 + .08 * Math.sin(xx * 2.3); q.push(xx, WY + .02, s - w, xx, WY + .02, s + w); if (i) { const k = i * 2; id.push(k - 2, k - 1, k, k, k - 1, k + 1) } } const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); fg.setIndex(id); const fm = own(new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xf2fbf4, transparent: true, opacity: .55, side: THREE.DoubleSide }))); fm.frustumCulled = false; foam.push(fm); sc.add(fm) } }
    // far range: mesas on the dry plain, soft peaks elsewhere
    { const P = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rd() * .12, r = 150 + rd() * 25, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = 12 + rd() * 20, w = 14 + rd() * 18; if (kind === 'shore' && z > cz + 20) continue; const c = C(L.far).lerp(C(L.fog), .25 + rd() * .3); P.push([kind === 'dry' ? new THREE.CylinderGeometry(.62, 1, 1, 7) : new THREE.ConeGeometry(1, 1, 6), c, at(x, h / 2 - 1, z, w, h, w, rd() * 6)]) } if (P.length) sc.add(own(new THREE.Mesh(join(P), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true })))) }
    // scattered things (instanced)
    const LM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), D = new THREE.Object3D();
    const scatter = (g, list, cast) => { const im = own(new THREE.InstancedMesh(g, LM.clone(), Math.max(1, list.length))); im.count = list.length; list.forEach((q, i) => { D.position.set(q.x, gy(q.x, q.z) + (q.dy || 0), q.z); D.rotation.set(q.rx || 0, q.r, q.rz || 0); D.scale.set(q.s, q.s * (q.sy || 1), q.s); D.updateMatrix(); im.setMatrixAt(i, D.matrix) }); im.castShadow = !!cast; im.frustumCulled = false; sc.add(im); return im };
    const wet = (x, z, m) => L.water && (kind === 'shore' ? z > sy(x) - m : Math.abs(z - sy(x)) < 1.9 + m);
    const trees = []; { const A = [[], []], NT = kind === 'dry' ? 70 : 170; let n = 0, g = 0; while (n < NT && g++ < 4000) { const a = rd() * TAU, r = Math.pow(rd(), 1.5) * 62, ex = Math.cos(a), ez = Math.sin(a), k = Math.min((WM / 2 + 4) / Math.abs(ex), (HM / 2 + 4) / Math.abs(ez)), x = cx + ex * (k + r), z = cz + ez * (k + r); if (wet(x, z, 2.5) || trees.some(t => Math.hypot(t.x - x, t.z - z) < 3.4)) continue; const q = { x, z, r: rd() * 6, s: (kind === 'dry' ? 1.1 : 1.25) + rd() * .8, k: 1, v: n % 2 }; A[q.v].push(q); trees.push(q); n++ }
      A.forEach((l, v) => { const im = scatter(treeGeo(L.trees, L.leaf, v), l, true); l.forEach((q, i) => { q.im = im; q.i = i }) }) }
    const cl0 = (n, inside, m) => { const l = []; let g = 0; while (l.length < n && g++ < n * 9) { const o = inside ? 0 : 14, x = -o + rd() * (WM + 2 * o), z = -o + rd() * (HM + 2 * o); if (wet(x, z, m)) continue; l.push({ x, z, r: rd() * 6, s: .7 + rd() * .7 }) } return l };
    const edge = l => l.filter(q => Math.min(q.x, WM - q.x, q.z, HM - q.z) < 3.2); // logs and bones lie along the edge, not where the animals walk
    const patch = (n) => cl0(n * 3, false, .4).filter(q => vn(q.x / 7, q.z / 7) * .6 + vn(q.x / 2.4 + 9, q.z / 2.4) * .4 > .47).slice(0, n);
    scatter(tuftGeo(L.tuft), patch(kind === 'dry' ? 700 : 1100));
    scatter(cycadGeo(L.leaf), cl0(80, false, 1).filter(q => out(q.x, q.z) > 1.5).map(q => ({ ...q, s: q.s * 1.5 })), true);
    scatter(join([[new THREE.IcosahedronGeometry(1, 1), L.rock, at(0, .25, 0, 1, .62, .8)]]), [...cl0(46, true, .2).map(q => ({ ...q, s: .12 + rd() * .22 })), ...cl0(40, false, .5).filter(q => out(q.x, q.z) > 1).map(q => ({ ...q, s: .5 + rd() * (kind === 'dry' ? 1.8 : 1.1) }))], true);
    scatter(join([[new THREE.CylinderGeometry(.22, .3, 4.2, 8), '#6f5033', at(0, .24, 0, 1, 1, 1, 0, Math.PI / 2)], [new THREE.CylinderGeometry(.18, .18, .06, 8), '#cfa873', at(-2.12, .24, 0, 1, 1, 1, 0, Math.PI / 2)]]), edge(cl0(40, true, 1.5)).slice(0, 4), true);
    scatter(ribGeo(), edge(cl0(30, true, 2)).slice(-1).map(q => ({ ...q, s: 1 })), true);
    // moving bits: pterosaurs, ground marks, particles, the player's ring
    const pt = []; { const bm = new THREE.MeshLambertMaterial({ color: 0x5e4638, side: THREE.DoubleSide }); for (let i = 0; i < 4; i++) { const g = new THREE.Group(), w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([.7, 0, 0, -.5, 0, 0, -.2, 0, 2.6, .2, 0, 1.4], 3)); w.setIndex([0, 1, 2, 0, 2, 3]); w.computeVertexNormals(); const a = new THREE.Mesh(w, bm), b = new THREE.Mesh(w, bm), hd = new THREE.Mesh(new THREE.ConeGeometry(.16, 1.5, 4), bm); b.scale.z = -1; hd.rotation.z = -Math.PI / 2; hd.position.x = 1; g.add(a, b, hd); sc.add(g); pt.push({ g, a, b, r: 26 + i * 9, h: 17 + i * 3, p: i * 1.9, s: .14 + i * .02 }) } }
    const flatDisc = new THREE.CircleGeometry(1, 9); flatDisc.rotateX(-Math.PI / 2); const decal = (n, op) => { const im = own(new THREE.InstancedMesh(flatDisc.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, depthWrite: false }), n)); im.count = 0; im.frustumCulled = false; im.setColorAt(0, C(0)); im.renderOrder = 1; sc.add(im); return im };
    const prints = decal(400, .32), blood = decal(520, .9), splash = decal(80, .55);
    const bits = own(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), 420)); bits.count = 0; bits.frustumCulled = false; bits.setColorAt(0, C(0)); sc.add(bits);
    const spark = own(new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 90)); spark.count = 0; spark.frustumCulled = false; spark.setColorAt(0, C(0)); sc.add(spark);
    const ringG = new THREE.RingGeometry(.955, 1, 64); ringG.rotateX(-Math.PI / 2); const ring = own(new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: .55, depthWrite: false }))); ring.renderOrder = 2; const ptr = own(new THREE.Mesh(new THREE.ConeGeometry(.42, .8, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false }))); ptr.rotation.x = Math.PI;
    const arG = new THREE.BufferGeometry(); arG.setAttribute('position', new THREE.Float32BufferAttribute([.9, 0, 0, 0, 0, -.55, .25, 0, 0, .9, 0, 0, .25, 0, 0, 0, 0, .55], 3)); const arr = own(new THREE.Mesh(arG, new THREE.MeshBasicMaterial({ color: 0xffe14a, side: THREE.DoubleSide }))); sc.add(ring, ptr, arr);
    const horns = []; W = { sc, L, kind, sun, gy, depth, water, foam, trees, pt, prints, blood, splash, bits, spark, ring, ptr, arr, horns, wet, out }; return W }

  /* ---------- animals ---------- */
  const TINT = { amber: 0xf2b62a, fossil: 0xefe6cc }, ST = { wind: 'wind', gwind: 'wind', cwind: 'wind', bite: 'bite', gore: 'bite', swing: 'bite' };
  function get(a) { let e = M.get(a); if (e) return e; const G = env.G, k = RIG[a.key] || RIGQ[a.key] ? a.key : 'trex', m = build(k), mats = new Set();
    m.traverse(q => { q.frustumCulled = false; if (q.isMesh) { q.castShadow = true; for (const x of Array.isArray(q.material) ? q.material : [q.material]) mats.add(x) } });
    const sk = G.pl != null && a.side === G.pl && env.SKIN ? TINT[env.SKIN] : 0; if (sk) for (const x of mats) if (x.color) x.color = x.color.clone().lerp(C(sk), .55);
    W.sc.add(m); e = { m, mats: [...mats].filter(x => x.emissive), an: new Animator(m), st0: 1, atkEnd: -9, prev: null, lt: null, downT: null }; M.set(a, e); return e }
  const wp = o => o.getWorldPosition(V(0, 0, 0));
  function target(e, v) { const j = v.m.userData.j, P = []; if (j.head) P.push(wp(j.head)); (j.neck || []).forEach(g => P.push(wp(g))); if (j.pelvis) P.push(wp(j.pelvis)); for (const L of j.legs || []) if (L.knee) P.push(wp(L.knee));
    const r = e.m.userData.j, K = e.an.R.skull, jaw = V(K.l * .95, -K.h * .15, 0).applyMatrix4(r.head.matrixWorld); let b = null, d = 1e9; for (const q of P) { const x = q.distanceTo(jaw); if (x < d) { d = x; b = q } } return b }
  function animals() { const G = env.G; for (const [a, e] of M) if (!G.an.includes(a)) { W.sc.remove(e.m); free(e.m); M.delete(a) }
    for (const a0 of G.an) { const e = get(a0), Q = GFX.pose(a0, 1, 0, 0), a = a0.down ? a0 : Q.a;
      if (a.st !== e.prev) { if (ST[e.prev] === 'bite') e.atkEnd = G.t; e.st0 = Math.max(.05, a.stT || .3); e.prev = a.st }
      let st = 'idle', u = 0; const m = ST[a.st]; if (a0.down) st = 'idle'; else if (m) { st = m; u = cl(1 - (a.stT || 0) / e.st0, 0, 1) } else if (a.st === 'charge') { st = 'wind'; u = 1 } else if (G.t - e.atkEnd < .35) { st = 'grip'; u = (G.t - e.atkEnd) / .35 }
      // after the final blow the sim clock stops: keep the picture moving on the frame clock
      e.t = G.over ? (e.t ?? G.t) + 1 / 30 : G.t; const dt = e.lt == null ? -1 : e.t - e.lt; e.lt = e.t;
      if (a0.down) { if (e.downT == null) { e.downT = e.t; e.an.slowDie = true; const f = V(0, 0, 0).subVectors(cam.position, V(a0.x, 0, a0.y)); e.an.rollS = -Math.sin(a0.h) * f.x + Math.cos(a0.h) * f.z >= 0 ? 1 : -1 } e.an.downT = e.downT } else e.downT = null; e.an.simT = e.t;
      e.an.update(a, dt, st, u, W.depth);
      if (!a0.down && !e.an.R.quad && (st === 'bite' || st === 'grip' || (st === 'wind' && u > .35))) { const o = GFX.opp(a0); if (o && !o.down) { const v = get(o); if (v.lt != null) { e.m.updateMatrixWorld(true); v.m.updateMatrixWorld(true); const T0 = target(e, v); if (T0 && Math.hypot(T0.x - a0.x, T0.z - a0.y) < a0.s.len * 1.3) e.an.aim(T0, st === 'wind' ? (u - .35) / .65 * .5 : st === 'bite' ? .9 : .9 * (1 - u * .6)) } } }
      if (a0.hk) { e.m.position.x += a0.hdx * a0.hk * .55; e.m.position.z += a0.hdy * a0.hk * .55 }
      const fl = (a0.fl || 0) > 0 ? .06 : 0; if (fl !== e.fl) { e.fl = fl; for (const x of e.mats) x.emissive.setRGB(fl, fl, fl) } } }

  // the 3D body part nearest to a hit point of the flat sim, so sparks sit on the animal and not beside it
  function near(x, z) { let b = V(x, 1.4, z), d = 3.2; for (const e of M.values()) { const j = e.m.userData.j; for (const o of [j.head, ...(j.neck || []), j.pelvis, ...(j.tail || []), ...(j.legs || []).map(L => L.knee)]) { if (!o) continue; const q = wp(o), k = Math.hypot(q.x - x, q.z - z); if (k < d) { d = k; b = q } } } return b }

  /* ---------- marks, dust, sparks ---------- */
  const D = new THREE.Object3D(), tc = C(0), seen = new WeakMap();
  function put(im, i, x, y, z, sx, sy, sz, ry, col) { D.position.set(x, y, z); D.rotation.set(0, ry || 0, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); im.setMatrixAt(i, D.matrix); im.setColorAt(i, tc.set(col)) }
  const done = (im, n) => { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true };
  function marks() { const G = env.G, FR = fr; let n = 0, s = 0;
    for (const q of G.prints) { const age = G.t - q.t; if (age > 18 || n > 396) continue; const c = Math.cos(q.h), k = Math.sin(q.h); if (q.w) { if (age < 1.1 && s < 78) { const r = .4 + age * 2.2; put(W.splash, s++, q.x, -.07, q.y, r, 1, r, 0, '#e8f8f4') } continue } for (const sg of [-1, 1]) { const w = q.r === 'pred' ? .55 : .75, x = q.x - k * w * sg, z = q.y + c * w * sg, f = 1 - ss((age - 12) / 6); put(W.prints, n++, x, W.gy(x, z) + .04, z, .42 * f, 1, .24 * f, -q.h, '#241d10') } }
    done(W.prints, n); n = 0;
    for (const q of G.drops) { if (n > 515) break; const age = G.t - q.t; if (q.w) { if (age > 5) continue; const r = (.16 + age * .1) * (1 - ss((age - 3) / 2)); put(W.blood, n++, q.x, -.06, q.y, r, 1, r * .8, q.x, '#7c3a42'); continue } const r = (q.s > 3 ? .42 : .07 + q.s * .05) * Math.min(1, .5 + age * 2); put(W.blood, n++, q.x, W.gy(q.x, q.y) + .05, q.y, r, 1, r * (.6 + .4 * h2(q.x * 9 | 0, 3)), q.y, age < 5 ? '#7e1c16' : '#54160e') }
    done(W.blood, n); n = 0;
    for (const q of GFX.P) { if (n > 415) break; let o = seen.get(q); if (!o) { o = { x0: q.x, y0: q.y, h: q.slow ? .25 : 1.2 + Math.random() * 1.6, v: q.slow ? .7 : 2 + Math.random() * 3.5 }; seen.set(q, o) } const k = 1 - q.age / q.life, y = q.slow ? o.h + o.v * q.age : Math.max(.08, o.h + o.v * q.age - 7 * q.age * q.age), r = q.slow ? (.25 + .5 * (1 - k)) * Math.min(1, k * 2.4) : (.06 + q.z * .045) * (.4 + .6 * k); const g = q.slow ? 1 : 2.3; put(W.bits, n++, o.x0 + (q.x - o.x0) * g, y + W.gy(q.x, q.y), o.y0 + (q.y - o.y0) * g, r, r * (q.slow ? .7 : 1), r, q.age * 5, q.c) }
    for (const f of G.fx) if (f.k === 'dust') for (let i = 0; i < 6 && n < 418; i++) { const u = f.age / .7, an = i * 1.05 + f.x, r = .5 + u * 1.8, z = .55 * Math.sin(Math.PI * cl(u + .12, 0, 1)); if (z > .02) put(W.bits, n++, f.x + Math.cos(an) * r, .3 + u * .7, f.y + Math.sin(an) * r, z, z * .7, z, an, '#d6c698') }
    for (const p of G.prints) { const age = G.t - p.t; if (p.v > 4 && !p.w && age < .7 && n < 418) { const r = .5 * Math.sin(Math.PI * cl(age / .7 + .1, 0, 1)); put(W.bits, n++, p.x, .25 + age * .8, p.y, r, r * .7, r, p.t, '#cdbb8e') } }
    done(W.bits, n); n = 0;
    for (const f of G.fx) { if (f.k !== 'hit' || f.age > .3) continue; let S = seen.get(f); if (!S) { S = near(f.x, f.y); seen.set(f, S) } const u = f.age / .3, h = S.y; for (let i = 0; i < 9 && n < 88; i++) { const a = i * 2.4 + f.x * 9, e = -.4 + h2(i, f.y * 50 | 0) * 1.6, r = .3 + u * (1.3 + h2(i, 7) * 1.4), z = (.24 - .2 * u) * (.6 + h2(i, 3)); put(W.spark, n++, S.x + Math.cos(a) * r, h + e * r * .7, S.z + Math.sin(a) * r, z, z * 1.6, z, a, u < .35 ? '#ffffff' : i % 3 ? '#ffe14a' : '#e0402a') } }
    done(W.spark, n);
    while (W.horns.length < G.debris.length) { const h = new THREE.Mesh(new THREE.ConeGeometry(.13, .95, 6), new THREE.MeshLambertMaterial({ color: 0xf2ead0 })); h.castShadow = true; W.sc.add(h); W.horns.push(h) } W.horns.forEach((h, i) => { const q = G.debris[i]; h.visible = !!q; if (q) { h.position.set(q.x, W.gy(q.x, q.y) + .13, q.y); h.rotation.set(0, -q.a, -Math.PI / 2, 'YXZ') } });
    const me = G.pl != null && !G.over && G.an.find(a => a.side === G.pl && !a.down); W.ring.visible = W.ptr.visible = !!me; W.arr.visible = false; if (me) { const r = me.s.len * .36, y = .06, bob = Math.sin(FR * .16) * .18, top = M.get(me), hy = top ? topOf(me, top) : 4; W.ring.position.set(me.x, y, me.y); W.ring.scale.set(r, 1, r); W.ptr.position.set(me.x, hy + 1 + bob, me.y); W.ptr.rotation.y = FR * .06; W.ptr.material.color.set(env.SKIN === 'fossil' ? 0xefe6cc : env.SKIN ? 0xf2b62a : 0xffe14a);
      const m = Math.hypot(inp.x, inp.y); if (m > .15) { const h = Math.atan2(inp.y, inp.x); W.arr.visible = true; W.arr.position.set(me.x + Math.cos(h) * (r + .35), y + .05, me.y + Math.sin(h) * (r + .35)); W.arr.rotation.y = -h; W.arr.scale.setScalar(1 + .6 * m) } } }
  const topOf = (a, e) => { const R = e.an.R; return (R.quad ? Math.max(R.hipH, R.shH || 0) * 1.45 : R.hipH * 1.55) + (R.sail ? R.sail.h * .8 : 0) - W.depth(a.x, a.y) };

  /* ---------- camera: behind your animal and to one side, always turned to the rival ---------- */
  const PV = V(0, 0, 0);
  function pts(a, e) { const c = Math.cos(a.h), s = Math.sin(a.h), L = a.s.len, t = topOf(a, e); return [[a.x + c * L * .5, t * .7, a.y + s * L * .5], [a.x - c * L * .5, t * .5, a.y - s * L * .5], [a.x, t, a.y], [a.x, 0, a.y]] }
  function aimCam(T, yaw, pit, D) { const c = Math.cos(pit); cam.position.set(T.x - Math.cos(yaw) * c * D, T.y + Math.sin(pit) * D, T.z - Math.sin(yaw) * c * D); const g = W.gy(cam.position.x, cam.position.z) + 1.4; if (cam.position.y < g) cam.position.y = g; cam.lookAt(T); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert() }
  function camera(phase) { const G = env.G, act = G.an, me = act.find(a => a.side === G.pl) || act[0], op = GFX.opp(me) || act[1] || me, d = Math.hypot(op.x - me.x, op.y - me.y), base = Math.atan2(op.y - me.y, op.x - me.x), close = 1 - ss((d - 5) / 11), off = .4 + .72 * close;
    const fresh = !cs || cs.G !== G; if (fresh) cs = { G, yaw: base + off, D: 30, T: V((me.x + op.x) / 2, 1.5, (me.y + op.y) / 2), pit: .5, sd: 1, vo: 0 };
    let want; if (G.over) want = cs.yaw + .012; else { const a = wrap(base + off - cs.yaw), b = wrap(base - off - cs.yaw), keep = cs.sd > 0 ? a : b, other = cs.sd > 0 ? b : a; if (Math.abs(other) + .5 < Math.abs(keep)) cs.sd *= -1; want = cs.yaw + (cs.sd > 0 ? wrap(base + off - cs.yaw) : wrap(base - off - cs.yaw)) }
    const dy = wrap(want - cs.yaw), dead = Math.abs(dy) < .06 && !G.over ? 0 : dy, lim = G.over ? .02 : .05; cs.yaw = wrap(cs.yaw + (fresh ? dy : cl(dead * .09, -lim, lim)));
    const intro = cl(1 - env.FR / env.HOLD, 0, 1), it = ss(intro), yaw = cs.yaw + it * .9, pit = .36 + .05 * (1 - close) + it * .12;
    // frame both animals inside the part of the screen the HUD and the buttons leave free
    const F = [...pts(me, get(me)), ...(op !== me ? pts(op, get(op)) : [])], box = G.over ? [-.92, .92, -.6, .45] : [-.88, .88, -.5, .4], T = V((me.x + op.x) / 2, 1.4, (me.y + op.y) / 2);
    { const rx = -Math.sin(yaw), rz = Math.cos(yaw), q = F.map(p => (p[0] - T.x) * rx + (p[2] - T.z) * rz), m = (Math.min(...q) + Math.max(...q)) / 2; T.x += rx * m; T.z += rz * m }
    let lo, hi; const fits = D => { aimCam(T, yaw, pit, D); for (const p of F) { PV.set(...p).applyMatrix4(cam.matrixWorldInverse); if (PV.z > -1) return false; PV.applyMatrix4(cam.projectionMatrix); if (PV.x < box[0] || PV.x > box[1] || PV.y < box[2] || PV.y > box[3]) return false } return true }; for (let n = 0; n < 2; n++) { lo = 11; hi = 46; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m }
      if (!n) { let a = 9, b = -9; aimCam(T, yaw, pit, hi); for (const p of F) { PV.set(...p).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); a = Math.min(a, PV.x); b = Math.max(b, PV.x) } const m = cl((a + b) / 2, -.6, .6) * hi * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; T.x += -Math.sin(yaw) * m; T.z += Math.cos(yaw) * m } }
    let WD = Math.min(hi, 40); if (hi > 34 && !G.over) { const k = cl((hi - 34) / 12, 0, 1) * .55; T.x += (me.x - T.x) * k; T.z += (me.y - T.z) * k; WD = 34 }
    const k = fresh ? 1 : .11; cs.T.lerp(T, fresh ? 1 : .14); cs.D += (WD - cs.D) * (WD > cs.D ? k * 1.5 : k * .6); cs.pit += (pit - cs.pit) * (fresh ? 1 : .1);
    cam.clearViewOffset(); aimCam(cs.T, yaw, cs.pit, cs.D * (1 + it * .5)); const sk = GFX.shk; if (sk > .05) { cam.position.x += Math.sin(fr * 2.1) * sk * .05; cam.position.y += Math.cos(fr * 1.7) * sk * .06; cam.updateMatrixWorld(true) }
    cs.vo += ((phase.cards ? -.24 : 0) - cs.vo) * .12; if (Math.abs(cs.vo) > .002) cam.setViewOffset(RW, RH, 0, cs.vo * RH, RW, RH); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cs.y1 = yaw }

  // trees between the camera and the fight shrink out of the way
  const TM = new THREE.Matrix4(), TQ = new THREE.Quaternion(), YA = V(0, 1, 0);
  function clear() { const G = env.G, P = cam.position; let ch = new Set(); for (const t of W.trees) { let hide = 0; for (const a of G.an) { const dx = a.x - P.x, dz = a.y - P.z, L2 = dx * dx + dz * dz, u = cl(((t.x - P.x) * dx + (t.z - P.z) * dz) / L2, 0, 1), d = Math.hypot(P.x + dx * u - t.x, P.z + dz * u - t.z); if (u < .97 && d < 3 * t.s + a.s.len * .3 * u) hide = 1 } { const tx = t.x - P.x, tz = t.z - P.z, td = Math.hypot(tx, tz), fd = Math.hypot(cs.T.x - P.x, cs.T.z - P.z); if (td < 6 || (td < fd * .8 && Math.abs(wrap(Math.atan2(tz, tx) - cs.y1)) < .5 + Math.atan(2.4 * t.s / td))) hide = 1 }
      const w = hide ? 0 : 1; if (t.k === w) continue; t.k = Math.abs(w - t.k) < .06 ? w : t.k + (w - t.k) * .45; const s = Math.max(.001, t.s * t.k); TM.compose(PV.set(t.x, W.gy(t.x, t.z), t.z), TQ.setFromAxisAngle(YA, t.r), V(s, s, s)); t.im.setMatrixAt(t.i, TM); ch.add(t.im) } for (const im of ch) im.instanceMatrix.needsUpdate = true }

  /* ---------- one frame ---------- */
  let slow = 0, lastT = 0, tier = 0;
  function pace() { const now = performance.now(), dt = now - lastT; lastT = now; if (dt > 20 && dt < 400) slow = slow * .95 + dt * .05; if (slow > 52 && tier < 2 && fr > 60 && fr % 45 === 0) { tier++; if (tier === 1) { RW = 540; RH = 960; R.setSize(RW, RH, false) } else { W.sun.shadow.mapSize.set(768, 768); if (W.sun.shadow.map) { W.sun.shadow.map.dispose(); W.sun.shadow.map = null } for (const t of W.trees) t.im.castShadow = false } slow = 40 } }
  function draw(phase = {}) { if (lost) return false; world(); fr++; if (!phase.still) pace(); animals(); camera(phase); clear(); marks(); GFX.tick();
    const t = fr / 30, c = cs.T; W.sun.position.set(c.x - 26, 44, c.z - 20); W.sun.target.position.set(c.x, 0, c.z); W.sun.target.updateMatrixWorld();
    if (W.water) { W.water.material.map.offset.set(t * .022, Math.sin(t * .4) * .03); W.foam.forEach((f, i) => { f.position.z = W.kind === 'shore' ? Math.sin(t * .9 + i * 1.7) * .3 : 0; f.material.opacity = .42 + .16 * Math.sin(t * 1.1 + i * 2) }) }
    for (const p of W.pt) { const a = p.p + t * p.s; p.g.position.set(env.WM / 2 + Math.cos(a) * p.r, p.h, env.HM / 2 + Math.sin(a) * p.r); p.g.rotation.y = -(a + Math.PI / 2); const f = Math.sin(t * 5 + p.p) * .4 * (Math.sin(t * .7 + p.p) > 0 ? 1 : .15) + .12; p.a.rotation.x = -f; p.b.rotation.x = f }
    if (!window.__f3skip) R.render(W.sc, cam); return true }
  // small side views of a walking animal for the menu buttons: a list of canvases, one per step
  function icons(key, n = 4, w = 132, h = 84) { const m = build(RIG[key] || RIGQ[key] ? key : 'trex'), an = new Animator(m), s = new THREE.Scene(), K = an.R, L = K.len, a = { x: 0, y: 0, h: 0, v: 1.6, look: 0, tb: 0, s: { len: L } }, sun = new THREE.DirectionalLight(0xffffff, 2.2), o = []; m.traverse(q => { q.frustumCulled = false }); sun.position.set(-3, 8, 6); s.add(m, new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1.5), sun);
    const oc = new THREE.OrthographicCamera(-L * .54, L * .54, L * .54 * h / w, -L * .54 * h / w, .1, 200); for (let i = 0; i <= 80; i++) { a.x += a.v / 30; an.simT = i / 30; an.update(a, i ? 1 / 30 : -1, 'idle', 0, () => 0); if (i > 40 && (i - 41) % 8 === 0 && o.length < n) { const T = V(a.x + L * .01, L * (K.sail ? .2 : .17), 0); oc.position.set(T.x + L * .5, T.y + L * .35, T.z + L * 2); oc.lookAt(T); R.setViewport(0, 0, w, h); R.setClearColor(0, 0); R.clear(); R.render(s, oc); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - h, w, h, 0, 0, w, h); o.push(c) } }
    R.setViewport(0, 0, RW, RH); m.traverse(q => { if (q.geometry && q.userData.taper) q.geometry.dispose() }); return o }
  const project = (x, h, y) => { PV.set(x, h, y).applyMatrix4(cam.matrixWorldInverse); const b = PV.z > 0; PV.applyMatrix4(cam.projectionMatrix); return { x: (PV.x + 1) / 2, y: (1 - PV.y) / 2, behind: b } };
  return { draw, icons, canvas: R.domElement, project, yaw: () => cs ? cs.y1 : -Math.PI / 2, mem: () => R.info.memory.geometries + "g " + R.info.memory.textures + "t", info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, tier, slow, D: cs && cs.D, yaw: cs && cs.yaw, kind: W && W.kind }), M, get cam() { return cam }, get W() { return W } } }
