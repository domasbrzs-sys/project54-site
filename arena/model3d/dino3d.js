// Mesozoic Arena: jointed low-poly dinosaur models, rendered small and upscaled as pixel art.
// One parametric builder per body plan; species differ by proportions, head parts and paint.
import * as THREE from './three.module.min.js';

const GRAD = (() => { const d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const mat = (c) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD });
const OUT = new THREE.MeshBasicMaterial({ color: 0x0c100a, side: THREE.BackSide });

/* ellipsoid part with an inverted-hull outline; s = [x,y,z] radii in metres */
function blob(c, s, seg = [9, 6], out = 0) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const m = new THREE.Mesh(geo, typeof c === 'object' && c.isMaterial ? c : mat(c)); m.scale.set(...s); g.add(m);
  
  g.userData.m = m; return g;
}
/* tapered box from x=0 to x=len (snout, jaw, toes); w0/h0 at the base, w1/h1 at the tip, dy shifts the tip */
function taper(c, len, w0, h0, w1, h1, dy = 0, out = 0) {
  const geo = new THREE.BoxGeometry(1, 1, 1, 2, 1, 1); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, w = w0 + (w1 - w0) * u, h = h0 + (h1 - h0) * u;
    p.setXYZ(i, u * len, p.getY(i) * h + dy * u, p.getZ(i) * w) }
  geo.computeVertexNormals(); const g = new THREE.Group(), m = new THREE.Mesh(geo, mat(c)); g.add(m);
  
  g.userData.m = m; return g;
}
function cone(c, r, h, seg = 5) { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); const gr = new THREE.Group(); gr.add(new THREE.Mesh(g, mat(c))); return gr }
const at = (parent, child, x = 0, y = 0, z = 0) => { child.position.set(x, y, z); parent.add(child); return child };

/* species sheet: metres, colours. len = nose to tail tip */
export const SPEC = {
  trex: { name: 'T. REX', len: 12.3, hip: 3.0, body: [2.1, 1.45, 1.15], neck: 1.2, skull: [1.7, .8, .62], snout: [.85, .55, .42], jaw: 1.6, tail: 5.4, tailR: .72, arm: .45, thigh: [.75, .55, .42],
    col: { b: 0x7f9a3a, d: 0x4e6426, l: 0xb4c86a, belly: 0xc9c98a, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x3e4c1c, brow: 0x5a4428 }, marks: 'spots' },
  allo: { name: 'ALLOSAURUS', len: 8.5, hip: 2.3, body: [1.45, .85, .7], neck: 1.0, skull: [.95, .42, .3], snout: [.55, .3, .2], jaw: .95, tail: 4.1, tailR: .42, arm: .7, thigh: [.55, .38, .3],
    col: { b: 0xb5583a, d: 0x7a3624, l: 0xe08a64, belly: 0xe8c29a, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x5a2016, brow: 0xf0c040 }, marks: 'bands', crest: 'brow' },
  cerato: { name: 'CERATOSAURUS', len: 6.5, hip: 1.8, body: [1.1, .65, .55], neck: .8, skull: [.75, .36, .25], snout: [.45, .26, .17], jaw: .75, tail: 3.2, tailR: .34, arm: .5, thigh: [.42, .3, .24],
    col: { b: 0xa87e34, d: 0x6e5020, l: 0xd4ac56, belly: 0xe6d29a, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x2e2010, brow: 0xe0402a }, marks: 'stripes', crest: 'nose' },
  spino: { name: 'SPINOSAURUS', len: 14, hip: 2.4, body: [2.2, 1.05, .9], neck: 1.6, skull: [1.0, .42, .34], snout: [1.25, .26, .2], jaw: 1.9, tail: 6.2, tailR: .6, arm: 1.0, thigh: [.65, .45, .36],
    col: { b: 0x3f8088, d: 0x2a5a60, l: 0x6cb2b8, belly: 0xb8d6c8, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x1f4248, brow: 0xd8703c, sail: 0xc8603a, sail2: 0xf2a85a }, marks: 'spots', sail: true },
  giga: { name: 'GIGANOTOSAURUS', len: 12.5, hip: 3.0, body: [2.1, 1.3, 1.0], neck: 1.15, skull: [1.7, .75, .5], snout: [1.05, .5, .32], jaw: 1.8, tail: 5.6, tailR: .7, arm: .6, thigh: [.72, .52, .4],
    col: { b: 0x8a7a62, d: 0x5a4c3a, l: 0xb8a88a, belly: 0xd8ccb0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x46382a, brow: 0xa85a3a }, marks: 'bands', crest: 'brow' },
  carcharo: { name: 'CARCHARODONTOSAURUS', len: 12, hip: 2.9, body: [2.0, 1.25, .95], neck: 1.1, skull: [1.7, .7, .46], snout: [1.1, .48, .3], jaw: 1.85, tail: 5.4, tailR: .68, arm: .55, thigh: [.7, .5, .4],
    col: { b: 0xc8a060, d: 0x8a6a3a, l: 0xe6c48a, belly: 0xf0dcb0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x5a3a1a, brow: 0xb84a2a }, marks: 'stripes', crest: 'brow' },
  tarbo: { name: 'TARBOSAURUS', len: 10, hip: 2.6, body: [1.8, 1.2, .95], neck: 1.0, skull: [1.4, .68, .46], snout: [.75, .47, .33], jaw: 1.4, tail: 4.5, tailR: .6, arm: .35, thigh: [.62, .46, .36],
    col: { b: 0x8a5a3a, d: 0x5a3a24, l: 0xc08a5a, belly: 0xdcc09a, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x3a2414, brow: 0x5a4428 }, marks: 'spots' },
  sucho: { name: 'SUCHOMIMUS', len: 10, hip: 2.3, body: [1.8, .9, .75], neck: 1.4, skull: [.9, .38, .3], snout: [1.1, .24, .18], jaw: 1.7, tail: 4.6, tailR: .5, arm: .9, thigh: [.55, .4, .32], claws: .35,
    col: { b: 0x6a8a5a, d: 0x44603a, l: 0x9ab888, belly: 0xd0d8b0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x2a3a20, brow: 0xc8a040, sail: 0x8a6a3a, sail2: 0xc8a060 }, marks: 'bands', sail: true, sailH: .28, sailL: .9 },
  utah: { name: 'UTAHRAPTOR', len: 6, hip: 1.5, body: [1.0, .55, .42], neck: .7, skull: [.55, .3, .2], snout: [.38, .2, .13], jaw: .65, tail: 3.0, tailR: .28, arm: .9, thigh: [.38, .28, .22], claws: .16, sickle: .24, feathers: true,
    col: { b: 0x8a6a4a, d: 0x5a4030, l: 0xb89a70, belly: 0xe0d0b0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x3a2a1a, brow: 0xc84a2a, f: 0x6a4a34, f2: 0xd8c8a8 }, marks: 'bands' },
  velo: { name: 'VELOCIRAPTOR', len: 2.0, hip: .5, body: [.33, .18, .14], neck: .26, skull: [.2, .1, .065], snout: [.14, .065, .04], jaw: .22, tail: 1.0, tailR: .09, arm: .32, thigh: [.13, .09, .07], claws: .06, sickle: .08, feathers: true,
    col: { b: 0xb08050, d: 0x7a5434, l: 0xd8b080, belly: 0xf0e0c0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x4a3018, brow: 0x5a3a20, f: 0x8a5a30, f2: 0xe8d8b8 }, marks: 'stripes' },
  theriz: { name: 'THERIZINOSAURUS', len: 9, hip: 2.6, body: [1.4, 1.2, .95], neck: 1.5, skull: [.45, .3, .2], snout: [.35, .2, .12], jaw: .55, tail: 2.6, tailR: .45, arm: 2.0, armW: 1.4, thigh: [.62, .46, .36], claws: .9, feathers: true, toothless: true, beakTip: true, tilt: .45, nz0: .35, armA: -1.95,
    col: { b: 0x9a8a6a, d: 0x6a5a40, l: 0xc8b890, belly: 0xe0d8c0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x4a3a2a, brow: 0x6a4428, f: 0x7a6a50, f2: 0xd8d0b8, beak: 0x3a3020, claw: 0x2a2418 }, marks: 'spots' },
  deino: { name: 'DEINOCHEIRUS', len: 11, hip: 3.0, body: [1.9, 1.2, .9], neck: 1.7, skull: [.6, .32, .25], snout: [.95, .22, .22], jaw: .95, tail: 3.6, tailR: .5, arm: 2.2, armW: 1.3, thigh: [.65, .5, .4], claws: .3, feathers: true, toothless: true, beakTip: true, bill: true, tilt: .12, nz0: .15,
    col: { b: 0x8a6a5a, d: 0x5a4038, l: 0xb89a88, belly: 0xd8c8b8, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x3a2820, brow: 0xc87040, sail: 0xa86a50, sail2: 0xd89a70, f: 0x6a5244, f2: 0xc8b0a0, beak: 0x3a2a20, claw: 0x2a2418 }, marks: 'spots', sail: true, sailH: .45, sailL: .55 },
  trike: { name: 'TRICERATOPS', quad: true, role: 'horn', len: 8.5, hip: 2.2, body: [2.0, 1.15, 1.05], neck: .6, skull: [.9, .7, .55], beak: [.6, .5, .3], tail: 2.8, tailR: .55, leg: .5,
    col: { b: 0xc9793a, d: 0x96522a, l: 0xe6a35c, belly: 0xedc58e, eye: 0xffe14a, mouth: 0x9c2a24, mark: 0x8a4a22, frill: 0xe0a04c, frillM: 0xa8402c, frillR: 0xf4cf7c, horn: 0xf6eed8, beak: 0x5e4a2a } },
  anky: { name: 'ANKYLOSAURUS', quad: true, role: 'club', len: 7, hip: 1.5, body: [1.75, .75, 1.2], neck: .4, skull: [.5, .38, .45], beak: [.3, .26, .3], tail: 3.0, tailR: .45, leg: .38,
    col: { b: 0x5f7a8c, d: 0x3f5566, l: 0x8eaabb, belly: 0xb4c2bc, eye: 0xffe14a, mouth: 0x9c2a24, mark: 0x4a6272, plate: 0xebe4cc, plate2: 0x8a9eae, beak: 0x24303a } },
  stego: { name: 'STEGOSAURUS', quad: true, role: 'plates', len: 9, hip: 2.8, front: .62, body: [2.0, 1.2, .9], neck: .8, skull: [.5, .28, .22], beak: [.4, .2, .14], tail: 3.6, tailR: .5, leg: .45, plateH: 1.1, spike: .8, tailUp: .12, nz0: -.15,
    col: { b: 0x7a8a4a, d: 0x4e5a2e, l: 0xa8b874, belly: 0xd0d0a0, eye: 0xffe14a, mouth: 0x9c2a24, mark: 0x3e4a22, plate: 0xc8603a, plate2: 0xe08a4a, beak: 0x3a3020 } },
  proto: { name: 'PROTOCERATOPS', quad: true, role: 'frill', len: 2.0, hip: .62, front: .85, body: [.48, .28, .24], neck: .14, skull: [.3, .22, .15], beak: [.18, .16, .09], tail: .8, tailR: .13, leg: .1,
    col: { b: 0xc8a070, d: 0x8a6a44, l: 0xe8c898, belly: 0xf0e0c0, eye: 0xffe14a, mouth: 0x9c2a24, mark: 0x7a5434, frill: 0xd8a868, frillM: 0x9a5434, beak: 0x4a3a22 } },
  iguano: { name: 'IGUANODON', quad: true, role: 'beak', len: 10, hip: 2.6, front: .8, body: [2.0, 1.05, .85], neck: 1.0, skull: [.6, .38, .26], beak: [.55, .3, .18], tail: 4.4, tailR: .55, leg: .45, thumb: .3, nz0: .35,
    col: { b: 0x6a7a8a, d: 0x44505e, l: 0x9aaab8, belly: 0xd0d4d0, eye: 0xffe14a, mouth: 0x9c2a24, mark: 0x3a4450, horn: 0xeee8d0, beak: 0x2a2a24 } },
  deinosuchus: { name: 'DEINOSUCHUS', quad: true, role: 'croc', len: 10.5, hip: .95, front: .9, body: [2.0, .5, .85], neck: .4, skull: [.7, .32, .42], beak: [1.3, .26, .3], tail: 4.6, tailR: .45, leg: .3, jawA: 1.0, nz0: .05,
    col: { b: 0x4a5a3a, d: 0x2e3a24, l: 0x7a8a5a, belly: 0xc8c8a0, eye: 0xffe14a, mouth: 0xb8584a, mark: 0x2a3420, plate: 0x3a4a2c, beak: 0x3a4a2c } },
  mosa: { name: 'MOSASAURUS', swim: 'lizard', len: 13, hip: .7, prof: [.55, .75, .85, .85, .78, .65, .5, .38, .28, .2], head: [1.6, .55, .5], tooth: true,
    col: { b: 0x3e6a7a, d: 0x284a58, l: 0x6a98a8, belly: 0xd8e0d8, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, fin: 0x2e5462, mark: 0x1e3a46 } },
  megalodon: { name: 'MEGALODON', swim: 'shark', len: 15, hip: .9, prof: [.9, 1.45, 1.6, 1.55, 1.35, 1.05, .7, .45, .3, .22], head: [2.4, 1.1, .95], tooth: true,
    col: { b: 0x5a6a78, d: 0x3a4652, l: 0x8a98a6, belly: 0xe6eae6, eye: 0x101010, mouth: 0x9c2a24, teeth: 0xf4efe0, fin: 0x46525e, mark: 0x2e3842 } },
};

/* Skins: colourways that keep each species' shape and pattern. amber = Founders (day-one players), fossil = beta testers. */
export const SKINS = {
  amber: { b: 0xf2b62a, d: 0xb0660e, l: 0xffdc70, belly: 0xfff0c4, mark: 0x7a3606, brow: 0xfff0a8, eye: 0x9cff6a, sail: 0xf0a030, sail2: 0xffe08a, frill: 0xf0a030, frillM: 0x7a3a0a, frillR: 0xffe08a,
    plate: 0xffd27a, plate2: 0xb8681a, horn: 0xfff4c8, f: 0xb86a1a, f2: 0xffe0a0, fin: 0xa85e14, beak: 0x4a2408, claw: 0x3a1c06 },
  fossil: { b: 0xd6ccb2, d: 0x8e846c, l: 0xf0e8d2, belly: 0xe6dcc4, mark: 0x4e463a, brow: 0x6e6450, eye: 0xff5a3a, sail: 0xc8bc9e, sail2: 0x8e846c, frill: 0xd6ccb2, frillM: 0x6e6450, frillR: 0xf0e8d2,
    plate: 0xf0e8d2, plate2: 0x8e846c, horn: 0xf8f2e2, f: 0xb4aa90, f2: 0xeae2cc, fin: 0xa89e86, beak: 0x4e463a, claw: 0x3a342a },
};
const skinCol = (S, skin) => { const k = SKINS[skin]; if (!k) return S.col; const o = { ...S.col }; for (const q in k) if (q in o || q === 'claw') o[q] = k[q]; return o };

/* Build a theropod. Returns {root, pose(t, state)} with joints the fight renderer drives. Origin = ground under the hips, +x = facing. */
export function theropod(key, skin) {
  if (SPEC[key].quad) return quadruped(key, skin);
  if (SPEC[key].swim) return swimmer(key, skin);
  const S = SPEC[key], C = skinCol(S, skin), root = new THREE.Group(), j = {};
  const K = Math.min(1.2, S.hip / 2.3), TK = Math.min(1.3, S.skull[1] / .45);
  j.hips = at(root, new THREE.Group(), 0, S.hip, 0);
  // torso: barrel tilted slightly nose-down, chest forward of the hips
  j.torso = at(j.hips, new THREE.Group(), 0, 0, 0); j.torso.userData.z0 = S.tilt || 0;
  const tor = at(j.torso, blob(C.b, S.body, [10, 7]), S.body[0] * .45, .05, 0); tor.rotation.z = -.08;
  at(j.torso, blob(C.belly, [S.body[0] * .8, S.body[1] * .55, S.body[2] * .82], [9, 6], 0), S.body[0] * .5, -S.body[1] * .42, 0);
  // back marks
  for (let i = 0; i < 5; i++) { const x = -S.body[0] * .3 + i * S.body[0] * .38;
    if (S.marks === 'spots') for (const z of [-1, 1]) at(j.torso, blob(C.mark, [S.body[0] * .09, .06, S.body[2] * .12], [6, 4], 0), x, S.body[1] * .86, z * S.body[2] * .42);
    else { const m = at(j.torso, blob(C.mark, [S.body[0] * .07, .05, S.body[2] * (S.marks === 'stripes' ? .95 : .7)], [6, 4], 0), x, S.body[1] * .9, 0) } }
  if (S.sail) { const sh = new THREE.Shape(), L0 = S.body[0] * 2.3 * (S.sailL || 1), H = S.hip * 1.05 * (S.sailH || 1); sh.moveTo(-L0 * .45, 0);
    for (let i = 0; i <= 12; i++) { const u = i / 12; sh.lineTo(-L0 * .45 + u * L0, Math.pow(Math.sin(Math.PI * u), .8) * H * (1 - .2 * u)) } sh.lineTo(L0 * .55, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .08, bevelEnabled: false }); geo.translate(0, 0, -.04);
    const sail = at(j.torso, new THREE.Group(), S.body[0] * .3, S.body[1] * .75, 0); sail.add(new THREE.Mesh(geo, mat(C.sail)));
    
    for (let i = 1; i < 11; i++) { const u = i / 12, r = at(sail, blob(C.sail2, [.05, Math.pow(Math.sin(Math.PI * u), .8) * H * (1 - .2 * u) * .48, .06], [4, 3], 0), -L0 * .45 + u * L0, Math.pow(Math.sin(Math.PI * u), .8) * H * (1 - .2 * u) * .5, 0) } }
  // neck and head
  j.neck = at(j.torso, new THREE.Group(), S.body[0] * 1.25, S.body[1] * .35, 0); j.neck.rotation.z = .55; j.neck.userData.x0 = S.body[0] * 1.25;
  at(j.neck, blob(C.b, [S.neck * .6, S.skull[1] * .85, S.skull[2] * .85], [8, 6]), S.neck * .45, 0, 0);
  at(j.neck, blob(C.belly, [S.neck * .5, S.skull[1] * .5, S.skull[2] * .6], [7, 5], 0), S.neck * .45, -S.skull[1] * .4, 0);
  j.head = at(j.neck, new THREE.Group(), S.neck * .95, 0, 0); j.head.rotation.z = -.55;
  const sk = at(j.head, blob(C.b, [S.skull[0] * .55, S.skull[1] * .55, S.skull[2]], [9, 6]), S.skull[0] * .35, S.skull[1] * .15, 0);
  j.upper = at(j.head, new THREE.Group(), S.skull[0] * .55, S.skull[1] * .05, 0);
  at(j.upper, taper(C.b, S.snout[0], S.snout[2] * 2, S.snout[1], S.snout[2] * 1.2, S.snout[1] * .55, -.04), 0, 0, 0);
  for (const z of [-1, 1]) { // upper teeth row and eyes
    for (let i = 0; i < 6; i++) at(j.upper, (S.toothless ? new THREE.Group() : blob(C.teeth, [.035 * TK, .07 * TK, .03 * TK], [4, 3], 0)), .08 + i * S.snout[0] * .15, -S.snout[1] * .45 - .02, z * S.snout[2] * (.95 - i * .06));
    at(j.head, blob(C.eye, [.07 * TK, .06 * TK, .04 * TK], [5, 4], .03), S.skull[0] * .55, S.skull[1] * .38, z * S.skull[2] * .78);
    at(j.head, blob(C.brow, [.16 * TK, .06 * TK, .07 * TK], [5, 3], .03), S.skull[0] * .55, S.skull[1] * .52, z * S.skull[2] * .7) }
  if (S.bill) at(j.upper, blob(C.b, [S.snout[0] * .45, S.snout[1] * .35, S.snout[2] * 1.5], [8, 5]), S.snout[0] * .6, -S.snout[1] * .05, 0);
  if (S.crest === 'nose') at(j.upper, blob(C.brow, [.14, .14, .04], [5, 4], .03), S.snout[0] * .55, S.snout[1] * .45, 0);
  if (S.crest === 'brow') for (const z of [-1, 1]) at(j.head, blob(C.brow, [.18, .1, .05], [5, 3], .03), S.skull[0] * .75, S.skull[1] * .58, z * S.skull[2] * .45);
  // lower jaw: hinged at the back of the skull, opens downward
  j.jaw = at(j.head, new THREE.Group(), S.skull[0] * .05, -S.skull[1] * .2, 0);
  at(j.jaw, taper(C.d, S.jaw, S.snout[2] * 1.9, S.skull[1] * .4, S.snout[2] * 1.1, S.skull[1] * .2, 0), 0, -S.skull[1] * .12, 0);
  at(j.jaw, taper(C.mouth, S.jaw * .85, S.snout[2] * 1.3, .04, S.snout[2] * .7, .03, 0, 0), .08, S.skull[1] * .08, 0);
  for (const z of [-1, 1]) for (let i = 0; i < 6; i++) at(j.jaw, (S.toothless ? new THREE.Group() : blob(C.teeth, [.035 * TK, .07 * TK, .03 * TK], [4, 3], 0)), S.jaw * (.35 + i * .1), S.skull[1] * .1, z * S.snout[2] * (.85 - i * .05));
  // tail chain
  j.tail = []; let p = j.hips, r = S.tailR, n = 7, seg = S.tail / n;
  for (let i = 0; i < n; i++) { const t = at(p, new THREE.Group(), i ? -seg : -S.body[0] * .35, i ? 0 : .1, 0);
    at(t, blob(i % 2 && S.marks !== 'spots' ? C.d : C.b, [seg * .62, r, r * .9], [7, 5], .05), -seg * .5, 0, 0);
    if (i < 5 && S.marks !== 'spots') at(t, blob(C.mark, [seg * .1, r * .3, r * .95], [5, 3], 0), -seg * .5, r * .75, 0);
    j.tail.push(t); p = t; r *= .74 }
  // legs: thigh, shin, foot (metatarsus) and three toes; arms
  j.legs = [];
  for (const z of [-1, 1]) { const L = {}; L.hip = at(j.hips, new THREE.Group(), .1, -.05, z * S.body[2] * .72);
    at(L.hip, blob(C.b, S.thigh, [8, 6]), 0, -S.thigh[1] * .55, 0).rotation.z = .15;
    L.knee = at(L.hip, new THREE.Group(), .15, -S.hip * .45, 0);
    at(L.knee, taper(C.d, S.hip * .42, S.thigh[2] * .9, S.thigh[2] * .8, S.thigh[2] * .5, S.thigh[2] * .45), 0, 0, 0).rotation.z = -Math.PI / 2 - .25;
    L.ankle = at(L.knee, new THREE.Group(), -S.hip * .1, -S.hip * .38, 0);
    at(L.ankle, taper(C.d, S.hip * .22, S.thigh[2] * .45, S.thigh[2] * .4, S.thigh[2] * .35, S.thigh[2] * .3), 0, 0, 0).rotation.z = -Math.PI / 2 + .35;
    L.foot = at(L.ankle, new THREE.Group(), S.hip * .08, -S.hip * .2, 0);
    for (const a of [-.35, 0, .35]) { const t = at(L.foot, taper(C.d, S.hip * .17, .14 * K, .08 * K, .05 * K, .04 * K, -.02 * K, .04), 0, 0, 0); t.rotation.y = a }
    if (S.sickle) { const c = at(L.foot, new THREE.Group(), S.hip * .03, S.sickle * .35, 0); c.add(cone(C.claw || 0x2a2418, S.sickle * .18, S.sickle, 4)); c.rotation.z = -.5 }
    j.legs.push(L) }
  j.arms = [];
  for (const z of [-1, 1]) { const A = at(j.torso, new THREE.Group(), S.body[0] * 1.15, -S.body[1] * .2, z * S.body[2] * .6);
    const aw = K * (S.armW || 1); const AA = S.armA || -1.1; at(A, taper(C.d, S.arm, .14 * aw, .12 * aw, .08 * aw, .07 * aw), 0, 0, 0).rotation.z = AA;
    const tip = at(A, new THREE.Group(), Math.cos(AA) * S.arm, Math.sin(AA) * S.arm, 0);
    if (S.claws) for (const dz of [-1, 0, 1]) { const c = at(tip, new THREE.Group(), 0, 0, dz * .05 * aw); c.add(cone(C.claw || 0x2a2418, S.claws * .12, S.claws, 4)); c.rotation.z = -2.2 - dz * .1 }
    if (S.feathers) { const f = at(A, blob(C.f2 || C.f, [S.arm * .45, S.arm * .08, .03 * aw], [7, 4]), Math.cos(AA) * S.arm * .5 - S.arm * .08, Math.sin(AA) * S.arm * .5 - S.arm * .12, z * .04); f.rotation.z = AA }
    j.arms.push(A) }
  if (S.feathers) { // fluffy neck ruff, back fuzz and a tail plume
    at(j.neck, blob(C.f, [S.neck * .45, S.skull[1] * 1.05, S.skull[2] * 1.15], [8, 6]), S.neck * .15, S.skull[1] * .1, 0);
    at(j.torso, blob(C.f, [S.body[0] * .9, S.body[1] * .35, S.body[2] * .75], [9, 6]), S.body[0] * .4, S.body[1] * .72, 0);
    const lt = j.tail[j.tail.length - 1], st0 = S.tail / 7; at(lt, blob(C.f, [st0 * 1.4, S.tailR * .35, S.tailR * .9], [8, 5]), -st0 * .9, 0, 0);
    at(j.tail[j.tail.length - 3], blob(C.f, [st0 * 1.2, S.tailR * .5, S.tailR * .8], [7, 5]), -st0 * .5, S.tailR * .3, 0) }
  if (S.beakTip) at(j.upper, taper(C.beak, S.snout[0] * .3, S.snout[2] * 1.4, S.snout[1] * .7, S.snout[2] * (S.bill ? 1.5 : .5), S.snout[1] * .35, -.04), S.snout[0] * .75, -.02, 0);
  root.userData = { j, S };
  return root;
}

/* pose: t seconds, st = 'idle'|'walk'|'wind'|'bite'|'grip', u = 0..1 progress inside the state, v = speed m/s */
export function pose(root, t, st, u = 0, v = 0, wk) {
  if (root.userData.S.quad) return poseQ(root, t, st, u, v, wk);
  if (root.userData.S.swim) return poseS(root, t, st, u, v);
  const { j, S } = root.userData, step = S.hip * 1.1, ph = ((wk ?? t * v) / step) * Math.PI * 2, mv = Math.min(1, v / 2);
  const br = Math.sin(t * 2.2) * .02;
  // body bob and tail sway
  j.hips.position.y = S.hip * (1 - .03 * mv * Math.abs(Math.cos(ph))) + br * .5;
  j.tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 2.1 - i * .7 + ph * .5) * (.05 + .05 * mv); s.rotation.z = i ? .03 : -.08 });
  j.legs.forEach((L, k) => { const p = ph + k * Math.PI, sw = Math.sin(p) * mv;
    L.hip.rotation.z = sw * .55; L.knee.rotation.z = -Math.max(0, Math.cos(p)) * .6 * mv - .1; L.ankle.rotation.z = Math.max(0, Math.cos(p)) * .35 * mv });
  j.arms.forEach((A, k) => { A.rotation.z = Math.sin(t * 2 + k) * .06 });
  // head: neutral, then wind (rear back, open wide), bite (lunge low, snap shut), grip (shake)
  let nz = .55, hz = -.55, jaw = .04 + Math.max(0, Math.sin(t * 1.7)) * .03, hy = 0, lean = 0, nx = 0;
  if (st === 'wind') { const e = u * u * (3 - 2 * u); nz = .55 + .75 * e; hz = -.55 - .05 * e; jaw = .05 + 1.1 * e; lean = .22 * e; nx = -.15 * e }
  if (st === 'bite') { const c = Math.min(1, u / .4), k = Math.min(1, u * 3), e = Math.sin(Math.PI * Math.min(1, u * 1.2)); nz = 1.3 - 1.45 * k; hz = -.6 + .1 * k; jaw = 1.15 * (1 - c * c); lean = .22 - .45 * k + .1 * (1 - e); nx = .35 * e }
  if (st === 'grip') { nz = -.12; hz = -.45; jaw = .15; hy = Math.sin(u * 38) * .45 * (1 - u * .7); lean = -.18 * (1 - u); nx = .25 * (1 - u) }
j.neck.rotation.z = nz + (S.nz0 || 0); j.neck.position.x = j.neck.userData.x0 + nx * S.neck; j.neck.rotation.y = hy; j.head.rotation.z = hz; j.jaw.rotation.z = -jaw; j.torso.rotation.z = lean + (S.tilt || 0);
}

/* ---------- quadrupeds in the same chunky style: Triceratops, Ankylosaurus ---------- */
const cone_ = (c, r, h, seg = 5) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); const gr = new THREE.Group(); gr.add(new THREE.Mesh(g, mat(c))); return gr };
export function quadruped(key, skin) {
  const S = SPEC[key], C = skinCol(S, skin), root = new THREE.Group(), j = {}, B = S.body, horn = S.role === 'horn', RO = S.role, K = Math.min(1.2, S.hip / 1.8);
  j.hips = at(root, new THREE.Group(), 0, S.hip, 0);
  j.torso = at(j.hips, new THREE.Group());
  // barrel body: back hump over the hips, belly underneath, marks / armour on top
  const tor = at(j.torso, blob(C.b, B, [11, 8]), B[0] * .35, 0, 0); tor.rotation.z = horn ? -.12 : -.03;
  at(j.torso, blob(C.belly, [B[0] * .8, B[1] * .5, B[2] * .85], [9, 6]), B[0] * .4, -B[1] * .45, 0);
  at(j.torso, blob(C.d, [B[0] * .75, B[1] * .35, B[2] * .7], [9, 6]), B[0] * .15, B[1] * .72, 0);
  if (RO !== 'club') for (let i = 0; i < 5; i++) at(j.torso, blob(C.mark, [B[0] * .07, .06, B[2] * .8], [6, 4]), -B[0] * .4 + i * B[0] * .36, B[1] * .82 - Math.abs(i - 1.5) * .06, 0);
  if (RO === 'club') { // osteoderm rows and side spikes
    for (let i = 0; i < 6; i++) for (const z of [-.75, -.4, 0, .4, .75]) { const x = -B[0] * .5 + i * B[0] * .38, y = B[1] * Math.sqrt(Math.max(.05, 1 - z * z)) * .92;
      const k = at(j.torso, cone(i % 2 ? C.plate : C.plate2, .16, .2, 5), x, y, z * B[2]); k.rotation.x = -z * .9 }
    for (let i = 0; i < 6; i++) for (const z of [-1, 1]) { const k = at(j.torso, cone(C.plate, .11, .45, 4), -B[0] * .55 + i * B[0] * .38, -.05, z * B[2] * .95); k.rotation.x = -z * Math.PI / 2 } }
  if (RO === 'plates') for (let i = 0; i < 9; i++) { const u = i / 8, x = -B[0] * .8 + u * B[0] * 1.9, h = (.35 + .65 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * S.plateH;
    const pl = at(j.torso, blob(i % 2 ? C.plate : C.plate2, [h * .55, h * .5, .06], [6, 4]), x, B[1] * .85 + h * .4 - Math.abs(u - .45) * .4, (i % 2 ? 1 : -1) * .12); pl.rotation.z = .25 }
  if (RO === 'croc') for (let i = 0; i < 8; i++) for (const z of [-.5, -.2, .2, .5]) at(j.torso, blob(C.plate, [.14, .07, .1], [5, 3]), -B[0] * .7 + i * B[0] * .3, B[1] * .9 - Math.abs(z) * .15, z * B[2]);
  // neck and head
  j.neck = at(j.torso, new THREE.Group(), B[0] * 1.25, horn ? -B[1] * .15 : 0, 0); j.neck.userData.x0 = B[0] * 1.25;
  at(j.neck, blob(C.b, [S.neck * .7, S.skull[1] * .75, S.skull[2] * .9], [8, 6]), S.neck * .35, 0, 0);
  j.head = at(j.neck, new THREE.Group(), S.neck * .85, 0, 0);
  at(j.head, blob(C.b, [S.skull[0] * .6, S.skull[1] * .6, S.skull[2]], [9, 6]), S.skull[0] * .35, S.skull[1] * .05, 0);
  j.upper = at(j.head, new THREE.Group(), S.skull[0] * .75, 0, 0);
  at(j.upper, taper(horn ? C.b : C.d, S.beak[0], S.beak[2] * 1.8, S.beak[1], S.beak[2] * .7, S.beak[1] * .5, -.08), 0, 0, 0);
  at(j.upper, taper(C.beak, S.beak[0] * .35, S.beak[2] * .9, S.beak[1] * .55, S.beak[2] * .3, S.beak[1] * .25, -.1), S.beak[0] * .8, -.05, 0);
  j.jaw = at(j.head, new THREE.Group(), S.skull[0] * .3, -S.skull[1] * .35, 0);
  at(j.jaw, taper(C.d, S.skull[0] * .6 + S.beak[0] * .9, S.beak[2] * 1.5, S.skull[1] * .3, S.beak[2] * .5, S.skull[1] * .15, -.04), 0, 0, 0);
  at(j.jaw, taper(C.mouth, S.skull[0] * .5 + S.beak[0] * .6, S.beak[2] * 1.0, .04, S.beak[2] * .4, .03), .06, S.skull[1] * .14, 0);
  for (const z of [-1, 1]) at(j.head, blob(C.eye, [.08, .07, .05], [5, 4]), S.skull[0] * .45, S.skull[1] * .3, z * S.skull[2] * .82);
  if (horn) {
    j.frill = at(j.head, new THREE.Group(), S.skull[0] * .05, S.skull[1] * .35, 0); j.frill.rotation.z = .6;
    at(j.frill, blob(C.frill, [.12, 1.0, 1.25], [12, 8]), 0, .25, 0);
    at(j.frill, blob(C.frillM, [.06, .55, .75], [10, 6]), -.08, .3, 0);
    for (const z of [-1, 1]) at(j.frill, blob(C.frillR, [.05, .2, .2], [6, 4]), -.11, .45, z * .45);
    for (let i = 0; i < 13; i++) { const a = -.15 + i / 12 * (Math.PI + .3), k = at(j.frill, cone(C.frillR, .1, .22, 4), 0, .25 + Math.sin(a) * .98, Math.cos(a) * 1.22); k.rotation.x = -(a - Math.PI / 2) }
    for (const z of [-1, 1]) { const h = at(j.head, cone(C.horn, .11, 1.1, 6), S.skull[0] * .45, S.skull[1] * .45, z * S.skull[2] * .45); h.rotation.set(-z * .15, 0, -1.0); (j.horns = j.horns || []).push(h) }
    const nh = at(j.upper, cone(C.horn, .09, .35, 5), S.beak[0] * .45, S.beak[1] * .35, 0); nh.rotation.z = -.45; (j.horns = j.horns || []).push(nh);
  } else if (RO === 'club') {
    for (const z of [-1, 1]) { const h = at(j.head, cone(C.plate, .12, .35, 4), S.skull[0] * .0, S.skull[1] * .3, z * S.skull[2] * .9); h.rotation.set(-z * 1.0, 0, 1.4);
      const h2 = at(j.head, cone(C.plate, .09, .25, 4), S.skull[0] * .35, -S.skull[1] * .2, z * S.skull[2] * .95); h2.rotation.set(-z * 1.5, 0, .5) }
    for (const z of [-.5, 0, .5]) at(j.head, blob(C.plate2, [.12, .06, .1], [5, 3]), S.skull[0] * .4, S.skull[1] * .6, z * S.skull[2]);
  } else if (RO === 'frill') {
    j.frill = at(j.head, new THREE.Group(), S.skull[0] * .05, S.skull[1] * .35, 0); j.frill.rotation.z = .9;
    at(j.frill, blob(C.frill, [.05, S.skull[1] * 1.1, S.skull[2] * 1.3], [10, 6]), 0, S.skull[1] * .4, 0);
    at(j.frill, blob(C.frillM, [.03, S.skull[1] * .5, S.skull[2] * .6], [8, 5]), -.03, S.skull[1] * .5, 0);
  } else if (RO === 'croc') {
    for (const z of [-1, 1]) for (let i = 0; i < 9; i++) at(j.upper, blob(0xf4efe0, [.04, .08, .035], [4, 3]), .1 + i * S.beak[0] * .1, -S.beak[1] * .45, z * S.beak[2] * (.95 - i * .04));
    for (const z of [-1, 1]) at(j.head, blob(C.d, [.12, .1, .1], [5, 4]), S.skull[0] * .45, S.skull[1] * .55, z * S.skull[2] * .5);
  }
  // tail chain (club on the end for Ankylosaurus)
  j.tail = []; let p = j.hips, r = S.tailR; const n = 6, seg = S.tail / n;
  for (let i = 0; i < n; i++) { const t = at(p, new THREE.Group(), i ? -seg : -B[0] * .55, i ? -.04 : 0, 0);
    at(t, blob(i % 2 ? C.d : C.b, [seg * .65, r, r * (RO === 'club' ? 1.2 : RO === 'croc' ? .55 : .9)], [7, 5]), -seg * .5, 0, 0);
    if (RO === 'croc' && i < 5) at(t, blob(C.plate, [seg * .2, r * .35, r * .3], [5, 3]), -seg * .5, r * .9, 0);
    if (RO === 'club' && i < 4) for (const z of [-1, 1]) { const k = at(t, cone(C.plate, .07, .25, 4), -seg * .5, 0, z * r * 1.1); k.rotation.x = -z * Math.PI / 2 }
    j.tail.push(t); p = t; r *= horn ? .72 : .74 }
  if (RO === 'plates') { j.club = at(p, new THREE.Group(), -seg * .4, 0, 0);
    for (const [a, z] of [[.5, 1], [.5, -1], [.9, 1], [.9, -1]]) { const k = at(j.club, cone(C.plate, .07, S.spike, 4), -a * seg * .6, .05, z * .08); k.rotation.set(-z * 1.0, 0, .8) } }
  if (RO === 'club') { j.club = at(p, new THREE.Group(), -seg, 0, 0);
    for (const z of [-1, 1]) at(j.club, blob(C.plate, [.4, .24, .28], [8, 5]), -.1, 0, z * .22);
    at(j.club, blob(C.plate2, [.32, .22, .22], [7, 5]), -.35, .02, 0) }
  // four legs: thick thigh blob, tapered shin, round foot with nails
  j.legs = []; const lr = S.leg;
  for (const [fx, z, ph] of [[0, -1, 0], [0, 1, Math.PI], [B[0] * 1.0, -1, Math.PI], [B[0] * 1.0, 1, 0]]) {
    const front = fx > 0, h = (front ? S.hip * (S.front || (horn ? .88 : .98)) : S.hip), L = { ph, front };
    L.hip = at(front ? j.torso : j.hips, new THREE.Group(), fx, front ? -S.hip * (1 - (S.front || (horn ? .88 : .98))) + (horn ? -B[1] * .1 : 0) : 0, z * B[2] * (RO === 'croc' ? .9 : .62));
    at(L.hip, blob(C.b, [lr * (front ? .9 : 1.15), h * .3, lr * (front ? .8 : .95)], [8, 6]), 0, -h * .22, 0);
    L.knee = at(L.hip, new THREE.Group(), 0, -h * .48, 0);
    at(L.knee, taper(C.d, h * .45, lr * .75, lr * .75, lr * .6, lr * .6), 0, 0, 0).rotation.z = -Math.PI / 2;
    L.foot = at(L.knee, new THREE.Group(), 0, -h * .46, 0);
    at(L.foot, blob(C.d, [lr * .7, .1, lr * .65], [7, 4]), lr * .15, 0, 0);
    if (front && S.thumb) { const th = at(L.foot, cone(C.horn || 0xeee8d0, .06 * K, S.thumb, 4), lr * .2, h * .12, z * lr * .5); th.rotation.x = -z * .4 }
    for (const a of [-.5, 0, .5]) at(L.foot, blob(C.beak, [.08, .06, .07], [4, 3]), lr * .15 + Math.cos(a) * lr * .65, 0, Math.sin(a) * lr * .5);
    j.legs.push(L) }
  root.userData = { j, S }; return root;
}
function poseQ(root, t, st, u = 0, v = 0, wk) {
  const { j, S } = root.userData, horn = !['club', 'plates'].includes(S.role), ph = ((wk ?? t * v) / (S.hip * 1.3)) * Math.PI * 2, mv = Math.min(1, v / 1.5);
  let nz = (horn ? -.1 : 0) + (S.nz0 || 0), hz = horn ? -.15 : -.1, jaw = .04, hy = 0, lean = 0, nx = 0, ty = 0, crouch = 0;
  if (horn) {
    if (st === 'wind') { const e = u * u * (3 - 2 * u); nz = -.1 - .35 * e; hz = -.15 - .25 * e; jaw = (S.jawA || 0) * e; lean = -.06 * e; nx = -.2 * e; crouch = .05 * e }
    if (st === 'bite') { const k = Math.min(1, u * 2.5), e = Math.sin(Math.PI * Math.min(1, u * 1.1)); nz = -.45 + .75 * k; hz = -.4 + .3 * k; nx = .5 * e; lean = -.06 + .1 * k; jaw = (S.jawA || .3) * e }
    if (st === 'grip') { nz = .2 * (1 - u); hy = Math.sin(u * 30) * .25 * (1 - u); nx = .2 * (1 - u) }
  } else {
    if (st === 'wind') { const e = u * u * (3 - 2 * u); ty = -1 * e; hy = .15 * e; crouch = .04 * e }
    if (st === 'bite') { const k = Math.min(1, u * 1.6), e = k * k * (3 - 2 * k); ty = -1 + 2.1 * e; hy = .15 - .3 * e; crouch = .04 }
    if (st === 'grip') { ty = 1.1 * (1 - u * u * (3 - 2 * u)); hy = -.15 * (1 - u) }
  }
  j.hips.position.y = S.hip * (1 - crouch) - .03 * mv * Math.abs(Math.sin(ph)) + Math.sin(t * 2) * .015;
  j.torso.rotation.z = lean;
  j.tail.forEach((s, i) => { const f = (i + 1) / j.tail.length; s.rotation.y = Math.sin(t * 1.8 - i * .6 + ph * .5) * (.04 + .04 * mv) + ty * (horn ? .08 : .22) * (.4 + f); s.rotation.z = i ? (S.tailUp ? .06 : -.04) : (S.tailUp || (horn ? -.12 : -.04)) });
  j.legs.forEach(L => { const p = ph + L.ph, sw = Math.sin(p) * mv, lift = Math.max(0, Math.cos(p)) * mv;
    L.hip.rotation.z = sw * .35 - (L.front ? lean : 0); L.knee.rotation.z = (L.front ? 1 : -1) * lift * .35; L.foot.rotation.z = -(L.hip.rotation.z + L.knee.rotation.z) });
  j.neck.rotation.z = nz; j.neck.rotation.y = hy; j.neck.position.x = j.neck.userData.x0 + nx * S.neck; j.head.rotation.z = hz; j.jaw.rotation.z = -jaw;
}


/* ---------- swimmers: Mosasaurus (sea lizard) and Megalodon (shark). Body is a chain of blobs that undulates ---------- */
export function swimmer(key, skin) {
  const S = SPEC[key], C = skinCol(S, skin), root = new THREE.Group(), j = {}, shark = S.swim === 'shark', N = S.prof.length, HL = S.head[0], seg = (S.len - HL) / N;
  j.hips = at(root, new THREE.Group(), 0, S.hip, 0);
  j.seg = []; let p = j.hips;
  for (let i = 0; i < N; i++) { const g = at(p, new THREE.Group(), i ? -seg : 0, 0, 0), r = S.prof[i];
    at(g, blob(C.b, [seg * .9, r * (shark ? .95 : .8), r], [9, 6]), -seg * .5, 0, 0);
    at(g, blob(C.belly, [seg * .62, r * .55, r * .82], [8, 5]), -seg * .5, -r * .38, 0);
    at(g, blob(C.d, [seg * .6, r * .35, r * .55], [7, 4]), -seg * .5, r * (shark ? .7 : .55), 0);
    j.seg.push(g); p = g }
  // tail fin
  const tf = at(p, new THREE.Group(), -seg * .9, 0, 0), fh = shark ? S.prof[2] * 2.2 : S.prof[2] * 2.4;
  { const sh = new THREE.Shape(); sh.moveTo(.2, 0); sh.quadraticCurveTo(-fh * .3, fh * .55, -fh * .55, fh * (shark ? 1.05 : .8)); sh.quadraticCurveTo(-fh * .2, 0, -fh * .45, -fh * (shark ? .8 : .45)); sh.quadraticCurveTo(-fh * .2, -fh * .3, .2, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }); geo.translate(0, 0, -.07); tf.add(new THREE.Mesh(geo, mat(C.fin))) }
  // fins / flippers
  const fin = (parent, x, y, z, len, wid, rx, rz, c = C.fin) => { const g = at(parent, new THREE.Group(), x, y, z); const b = blob(c, [len * .5, .06 * (shark ? 1.4 : 1), wid * .5], [7, 4]); b.position.x = -len * .3; g.add(b); g.rotation.set(rx, 0, rz); return g };
  j.fins = [];
  if (shark) { const d = at(j.seg[1], new THREE.Group(), -seg * .5, S.prof[1] * .9, 0);
      const sh = new THREE.Shape(); sh.moveTo(seg * .4, 0); sh.quadraticCurveTo(0, S.prof[1] * .8, -seg * .5, S.prof[1] * 1.0); sh.quadraticCurveTo(-seg * .35, S.prof[1] * .3, -seg * .6, 0); sh.lineTo(seg * .4, 0);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }); geo.translate(0, 0, -.07); d.add(new THREE.Mesh(geo, mat(C.fin)));
    for (const z of [-1, 1]) j.fins.push(fin(j.seg[0], -seg * .6, -S.prof[0] * .6, z * S.prof[1] * .8, S.prof[1] * 1.8, S.prof[1] * .8, z * .5, .2)) }
  else for (const [k, sz] of [[0, 1], [4, .8]]) for (const z of [-1, 1]) j.fins.push(fin(j.seg[k], -seg * .4, -S.prof[k] * .45, z * S.prof[k] * .85, S.prof[1] * 2.2 * sz, S.prof[1] * .9 * sz, z * .35, .35));
  // head with hinged jaw
  j.head = at(j.hips, new THREE.Group(), seg * .05, 0, 0); const [L, H, W] = S.head;
  at(j.head, blob(C.b, [L * .5, H * .5, W * .5], [10, 6]), L * .45, H * .08, 0);
  at(j.head, blob(C.d, [L * .42, H * .22, W * .32], [8, 4]), L * .45, H * .38, 0);
  if (shark) at(j.head, blob(C.l, [L * .2, H * .32, W * .34], [7, 4]), L * .85, H * .12, 0);
  j.jaw = at(j.head, new THREE.Group(), L * .15, -H * .22, 0);
  at(j.jaw, taper(C.belly, L * (shark ? .62 : .82), W * .85, H * .32, W * .35, H * .16, 0), 0, -H * .08, 0);
  at(j.jaw, taper(C.mouth, L * (shark ? .5 : .72), W * .6, .04, W * .25, .03), .05, H * .07, 0);
  const tk = H * .1;
  for (const z of [-1, 1]) for (let i = 0; i < 8; i++) { const u = .3 + i * .075;
    at(j.head, blob(C.teeth, [tk * .3, tk, tk * .25], [4, 3]), L * (shark ? u * .9 : u + .1), -H * .22, z * W * (.42 - i * .03));
    at(j.jaw, blob(C.teeth, [tk * .3, tk * .8, tk * .25], [4, 3]), L * (shark ? u * .75 : u), H * .08, z * W * (.36 - i * .025)) }
  for (const z of [-1, 1]) at(j.head, blob(C.eye, [H * .07, H * .07, H * .04], [5, 4]), L * (shark ? .62 : .5), H * .2, z * W * .44);
  if (shark) for (const z of [-1, 1]) for (let i = 0; i < 4; i++) at(j.seg[0], blob(C.d, [.04, S.prof[0] * .45, .03], [4, 3]), -seg * (.1 + i * .12), 0, z * S.prof[0] * .92);
  root.userData = { j, S }; return root;
}
function poseS(root, t, st, u = 0, v = 0) {
  const { j, S } = root.userData, sp = 2.2 + v * .6;
  let jaw = .04, curl = 0, nx = 0, hy = 0, lift = 0;
  if (st === 'wind') { const e = u * u * (3 - 2 * u); jaw = 1.0 * e; curl = .35 * e; nx = -.3 * e; lift = .15 * e }
  if (st === 'bite') { const c = Math.min(1, u / .35), e = Math.sin(Math.PI * Math.min(1, u * 1.2)); jaw = 1.05 * (1 - c * c); curl = .35 * (1 - Math.min(1, u * 3)); nx = .6 * e; lift = .15 * (1 - u) }
  if (st === 'grip') { jaw = .2; hy = Math.sin(u * 30) * .35 * (1 - u * .7); nx = .3 * (1 - u) }
  j.hips.position.set(nx + S.len * .45 - S.head[0], S.hip + Math.sin(t * 1.4) * .05, 0);
  j.seg.forEach((g, i) => { const f = i / (j.seg.length - 1); g.rotation.y = Math.sin(t * sp - i * .55) * (.03 + .1 * f) * (1 + v * .1) + (i === 1 ? curl : i === 2 ? -curl * .5 : 0) - (i === 0 ? hy * .5 : 0) });
  j.head.rotation.set(0, Math.sin(t * sp + .6) * .04 + hy, lift); j.jaw.rotation.z = -jaw;
  j.fins.forEach((f, k) => { f.rotation.y = Math.sin(t * 1.6 + k) * .12 });
}
