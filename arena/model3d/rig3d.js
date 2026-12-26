// Jurassic Arena v0.30 rigged theropods for reels: chunky toon parts on a real skeleton,
// legs with measured segments (thigh : shin : metatarsus ~ 1 : 1 : 0.65), digitigrade feet planted on the ground
// with analytic two-bone IK, hip bob from leg reach, tail heave and sway. See the "3D dinosaur animation brief" doc.
// Units: metres. Animal space: +x forward, +y up, +z to the animal's right. Origin = the sim body centre on the ground.
import * as THREE from './three.module.min.js';
import { sculpt, updateSculpt } from './sculpt.js';
import { sculptQ, updateQ } from './quad3d.js';
import { sculptAnk, updateAnk, ankLeg } from './ank3d.js';

const GRAD = (() => { const d = new Uint8Array([78, 78, 78, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
THREE.Object3D.prototype.put = function (o) { this.add(o); return o };
const mat = (c) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD, vertexColors: true });
const shadeY = (g, lo, hi, top = .78) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const u = Math.min(1, Math.max(0, (p.getY(i) - lo) / (hi - lo))), f = 1 - (1 - top) * u; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g };
const SPH = shadeY(new THREE.SphereGeometry(1, 18, 12), -1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
const white = g => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g };
function blob(m, sx, sy, sz) { const o = new THREE.Mesh(SPH, m); o.scale.set(sx, sy, sz); return o }
/* a tapered limb segment from a to b (local), radii r0 at a and r1 at b; rebuilt by transform only */
function seg(m) { const g = white(new THREE.CylinderGeometry(1, 1, 1, 12, 1)); g.translate(0, .5, 0); const o = new THREE.Mesh(g, m); o.userData.taper = g; return o }
const UP = new THREE.Vector3(0, 1, 0), XA = new THREE.Vector3(1, 0, 0), tv = new THREE.Vector3(), tq = new THREE.Quaternion();
const SCU = (() => { const g = new THREE.ConeGeometry(1, 1.6, 4); g.rotateY(Math.PI / 4); return g })();
/* a muscle blob between a and b: centred at t along the bone, long axis along it */
function muscle(o, a, b, t, lx, ry, rz) { tv.subVectors(b, a); const L = tv.length() || 1e-4; o.position.copy(a).addScaledVector(tv, t); tq.setFromUnitVectors(XA, tv.multiplyScalar(1 / L)); o.quaternion.copy(tq); o.scale.set(L * lx, ry, rz) }
/* v0.55 (Domas, ep19: "the hands do a lot of stretching"): every arm pose goes through here. A.wr keeps the wrist: the sculpted skin moves A.cl out to the fingertip,
   and reading the wrist back from A.cl made the forearm longer on every extra skin pass of a frame. Bones keep their length, the elbow never opens past ~130 deg, and the arm turns at most mx rad per call */
const dirTo = (o, d, mx) => { const an = o.angleTo(d); if (an < 1e-4 || an <= mx) return d.clone(); let ax = o.clone().cross(d); if (ax.lengthSq() < 1e-8) ax = new THREE.Vector3(0, 0, 1); return o.clone().applyAxisAngle(ax.normalize(), mx) };
function poseArm(A, R, eD, wD, mx = 9) { const L0 = R.arm[0] * .97, L1 = R.arm[1] * .84; let e = eD.clone().normalize(), f = wD.clone().normalize(); if (A.eD && mx < 9) { e = dirTo(A.eD, e, mx); f = dirTo(A.fD, f, mx * 1.3) }
  const MB = .87; { const b = e.angleTo(f); if (b < MB) { let ax = e.clone().cross(f); if (ax.z < .2) ax.set(0, 0, 1); f = e.clone().applyAxisAngle(ax.normalize(), MB) } } A.eD = e.clone(); A.fD = f.clone();
  const s0 = new THREE.Vector3(), e0 = e.clone().multiplyScalar(L0), w0 = e0.clone().addScaledVector(f, L1); place(A.up, s0, e0, Math.min(.14 * R.arm[0] / .5, R.trunk.w * .3), Math.min(.1 * R.arm[0] / .5, R.trunk.w * .22)); place(A.lo, e0, w0, .1 * (R.q ?? 1), .07 * (R.q ?? 1)); A.cl.position.copy(w0); A.wr = w0; wing(A, e0, w0, R) }
/* v0.34: feathered arm: a panel hanging from the forearm to past the hand */
function wing(A, e0, w0, R) { if (!A.wg) return; const d = w0.clone().sub(e0), L = d.length() || 1e-4, h = R.arm[1] * .55; A.wg.position.copy(e0).addScaledVector(d, .55).add(new THREE.Vector3(0, -h * .45, 0)); A.wg.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.multiplyScalar(1 / L)); A.wg.scale.set(L * 1.35, h * .6, Math.max(.01, R.arm[1] * .06)) }
function place(o, a, b, r0, r1) { tv.subVectors(b, a); const L = tv.length() || 1e-4; o.position.copy(a); tq.setFromUnitVectors(UP, tv.multiplyScalar(1 / L)); o.quaternion.copy(tq); o.scale.set(r0, L, r0);
  const g = o.userData.taper, p = g.attributes.position; if (o.userData.r !== r1 / r0) { o.userData.r = r1 / r0; if (!g.userData.y0) g.userData.y0 = Float32Array.from(p.array);
    const y0 = g.userData.y0; for (let i = 0; i < p.count; i++) { const y = y0[i * 3 + 1], k = 1 + (r1 / r0 - 1) * y; p.array[i * 3] = y0[i * 3] * k; p.array[i * 3 + 2] = y0[i * 3 + 2] * k } p.needsUpdate = true; g.computeVertexNormals() } }

/* species sheets (metres). hipX: hip joint along the body from the sim centre. Leg: thigh, shin, meta, toe lengths. */
export const RIG = {
  trex: { sculpt: 1, bulk: 1.15, len: 12.3, hipX: -.55, hipH: 3.1, hipW: .5, leg: [1.22, 1.27, .78, .62], legR: [.46, .32, .19], swing: .36, stepH: .38,
    trunk: { x: .35, y: 3.25, l: 2.05, h: 1.0, w: .82 }, chest: { x: 1.4, y: 2.85, l: 1.0, h: .9, w: .7 }, hipsBlob: { l: .9, h: .85, w: .7 },
    neck: [[1.85, 3.3], [2.5, 3.9], [3.05, 4.1]], neckR: [.86, .76, .68], skull: { l: 1.5, h: 1.0, w: .9, snoutH: .72, snoutW: .52, deep: 1 }, jawL: 1.35,
    tail: { n: 12, L: 6.1, r0: .72, r1: .06, lift: .12 }, arm: [.55, .45], armX: 1.75, armY: 2.75,
    col: { b: 0x7f9a3a, d: 0x4e6426, l: 0xb6c86c, belly: 0xcfc98e, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x3e4c1c, claw: 0x2a2418 }, marks: 'spots' },
  spino: { sculpt: 1, fingers: 3, thumb: 2.4, swim: 1, len: 14, hipX: -.3, hipH: 2.45, hipW: .42, leg: [.98, .98, .58, .55], legR: [.38, .26, .16], swing: .34, stepH: .32,
    trunk: { x: 1.35, y: 2.55, l: 2.25, h: .7, w: .62 }, chest: { x: 2.7, y: 2.3, l: .95, h: .62, w: .55 }, hipsBlob: { l: .8, h: .66, w: .56 },
    neck: [[3.3, 2.6], [4.3, 3.15], [5.3, 3.3]], neckR: [.5, .4, .32], skull: { l: 1.7, h: .42, w: .34, snoutH: .24, snoutW: .2, long: 1, spino: 1 }, jawL: 1.55,
    tail: { n: 9, L: 5.5, r0: .5, r1: .06, lift: .05, fin: [1.38, .97, .87] }, arm: [.75, .7], armX: 2.75, armY: 2.15,
    /* v0.51 sail outline [x, height over the back]: rises steeply behind the neck, highest over the middle of the trunk, falls over the hips into the tail
       paddle (Sereno et al. 2022: trunk sail 3.53 m long at the base, 1.93 m deep; tail 1.38 / .97 / .87 m deep) */
    sail: { x0: -.4, x1: 3.2, h: 1.9, peak: .45, pts: [[-1.15, .2], [-.85, .55], [-.45, .78], [.05, 1.08], [.6, 1.5], [1.15, 1.8], [1.65, 1.84], [2.1, 1.7], [2.5, 1.36], [2.82, .86], [3.02, .38], [3.14, 0]] }, hide: 'scale', keelSz: 0, lvl: 1,
    col: { b: 0x3f8088, d: 0x285a60, l: 0x6eaeb2, belly: 0xb8d0c0, eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, mark: 0x244c52, claw: 0x1e2420, sail: 0xc8603a, sail2: 0xf0a050 }, marks: 'bands' }
};

/* v0.34 (Domas 15 Dec: bring every model up to the ep11 lessons): the other two-legged predators are built from the T. rex rig,
   scaled to their length (k), hip height (fh), build (t, from mass / length^3) and their own skull, neck, arm and tail proportions */
function theropodRig(o) {
  const B = RIG.trex, k = o.len / B.len, q0 = k, fh = o.fh ?? 1, t = o.t ?? 1, nl = o.nl ?? 1, tl = o.tl ?? 1, hipH = B.hipH * k * fh;
  const Y = y => hipH + (y - B.hipH) * k * t, X = x => x * k + (o.ox ?? 0) /* v0.41: o.ox shifts the body so it sits on the sim hitboxes */, r = v => v * k * t;
  const sk = o.skull, L = o.len;
  const R = { len: L, hipX: X(B.hipX), hipH, hipW: r(B.hipW) * (o.hw ?? 1), leg: B.leg.map((v, i) => v * k * fh * (o.lr ? o.lr[i] ?? 1 : 1)) /* v0.51 o.lr: thigh / shin / metatarsus proportions */, legR: B.legR.map(v => v * k * t * (o.lt ?? 1)), swing: B.swing * Math.sqrt(k * fh) / Math.sqrt(1) * (o.sw ?? 1), stepH: B.stepH * k * fh,
    trunk: { x: X(B.trunk.x), y: Y(B.trunk.y), l: X(B.trunk.l) * (o.tlen ?? 1), h: r(B.trunk.h) * (o.th ?? 1), w: r(B.trunk.w) * (o.tw ?? 1) },
    chest: { x: X(B.chest.x), y: Y(B.chest.y), l: X(B.chest.l), h: r(B.chest.h) * (o.th ?? 1), w: r(B.chest.w) * (o.tw ?? 1) },
    hipsBlob: { l: X(B.hipsBlob.l), h: r(B.hipsBlob.h), w: r(B.hipsBlob.w) },
    neck: B.neck.map(([x, y]) => [X(B.chest.x) + (x - B.chest.x) * k * nl, Y(B.chest.y) + (y - B.chest.y) * k * nl * (o.nu ?? 1)]), neckR: B.neckR.map(v => r(v) * (o.nr ?? 1)),
    skull: { l: sk[0] * L, h: sk[1] * L, w: sk[2] * L, snoutH: sk[3] * L, snoutW: sk[4] * L, deep: o.deep ? 1 : 0, long: o.long ? 1 : 0, spino: o.spino ? 1 : 0, horn: o.horn && o.horn * L, brow: o.brow && o.brow * L, wedge: o.wedge ? 1 : 0, nasal: o.nasal, teeth: o.teeth ?? 1, nhorn: o.nhorn },
    jawL: sk[0] * L * (o.jaw ?? .9),
    tail: { n: o.tn ?? 11, L: B.tail.L * k * tl, r0: r(B.tail.r0) * (o.tr ?? 1), r1: Math.max(Math.min(.02, .07 * k), B.tail.r1 * k), lift: B.tail.lift * (o.tli ?? 1) },
    arm: [o.arm[0] * L, o.arm[1] * L], armX: X(B.armX) * (o.ax ?? 1), armY: Y(B.armY),
    col: o.col, sculpt: o.sculpt, fingers: o.fingers, thumb: o.thumb, tlc: o.tlc, ridge: o.ridge, hideL: o.hideL, marks: o.marks || 'spots', feath: o.feath, osteo: o.osteo, sickle: o.sickle, swim: o.swim, q: q0, scu: o.scu ?? .7,
    hide: o.hide ?? 'scale', keelSz: o.keelSz ?? 0, keelRow: o.keelRow, rdg: o.rdg, wings: o.wings, lvl: 1, lips: o.spino ? 0 : 1 } /* v0.51: small scales; no keeled plates along the back unless the fossils show them (Ceratosaurus) */;
  if (o.sail) R.sail = { x0: X(o.sail[0]), x1: X(o.sail[1]), h: o.sail[2] * L, peak: o.sail[3] ?? .45 };
  if (o.claw) R.handClaw = o.claw * L;
  return R }
/* v0.37: species markings painted into the skin's vertex colour (x = metres along the body, a = angle round it, cy = up) */
function skinPat(R, x, a, cy) { const m = R.marks, q = R.q ?? 1; if (!m || R.quad || cy < -.15) return 1; const X = x / q;
  if (m === 'bands') return Math.cos(X * 2.3) > .5 ? .66 : 1;
  if (m === 'stripes') return Math.cos(X * 4.2 + cy * 1.4) > .62 ? .68 : 1;
  const s = Math.sin(X * 2.1 + 1.7 * Math.sin(a * 3)) * Math.sin(a * 5 + X * .9); return s > .55 ? .64 : 1 }
const C0 = { eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, claw: 0x2a2418 };
Object.assign(RIG, {
  /* skull: [length, height, width, snout height, snout width] as fractions of body length */
  /* v0.51 (Domas 22 Dec: "review ALL 3D models, make them more scientifically accurate"): proportions checked against published measurements;
     sources per animal in docs/model-accuracy.md. lr [1.15, .94, .86] = allosauroid / ceratosaur / spinosaurid legs with a femur longer than the tibia */
  allo: theropodRig({ sculpt: 1, fingers: 3, ox: .3, hw: 1.5, len: 8.5, fh: 1.06, lr: [1.06, .87, .79], t: .74, th: .8, tw: .8, nl: 1.3, nu: .8, tlc: .6, tl: .82, skull: [.108, .05, .034, .038, .02], arm: [.05, .042], claw: .026, brow: .03, wedge: 1, nasal: 'crest', marks: 'bands',
    col: { ...C0, b: 0xb5583a, d: 0x7a3624, l: 0xe08a64, belly: 0xe8c29a, mark: 0x5a2016, horn: 0xf0c040 } }),
  anax: theropodRig({ sculpt: 1, fingers: 3, ox: .75, hw: 1.25, hideL: 1.2, len: 12, fh: 1.0, lr: [1.09, .89, .82], t: .8, th: .86, tw: .86, nl: 1.24, nu: .85, tl: .98, skull: [.108, .051, .035, .038, .021], arm: [.047, .04], claw: .022, brow: .026, wedge: 1, nasal: 'crest', marks: 'spots',
    col: { ...C0, b: 0x7a6248, d: 0x4e3c2a, l: 0xa88a68, belly: 0xd8c4a0, mark: 0x5a2a1a, horn: 0xd86a2a } }),
  giga: theropodRig({ sculpt: 1, fingers: 3, ox: 1.05, len: 12.5, fh: .92, lr: [1.17, .93, .84], t: .96, th: .98, tw: 1.0, tr: 1.0, nl: 1.05, nu: .95, nr: .84, tl: .92, hideL: 1.15, skull: [.13, .056, .03, .047, .021], arm: [.029, .02], brow: .01, wedge: 1, nasal: 'rug', teeth: 1.3, marks: 'spots',
    col: { ...C0, b: 0x8a7a62, d: 0x5a4c3a, l: 0xb8a88a, belly: 0xd8ccb0, mark: 0x46382a, horn: 0xa85a3a } }),
  carcha: theropodRig({ sculpt: 1, fingers: 3, ox: .75, hw: 1.15, hideL: 1.05, len: 12, fh: 1.03, lr: [1.17, .93, .84], t: .86, th: .92, tw: .92, nl: 1.12, nu: .9, nr: .88, tl: .96, skull: [.132, .06, .029, .048, .017], arm: [.029, .02], brow: .018, wedge: 1, nasal: 'rug', teeth: 1.7, marks: 'stripes',
    col: { ...C0, b: 0xc8a060, d: 0x8a6a3a, l: 0xe6c48a, belly: 0xf0dcb0, mark: 0x5a3a1a, horn: 0xb84a2a } }),
  tyranno: theropodRig({ sculpt: 1, fingers: 3, hideL: 1.22, ox: .55, len: 11.6, fh: 1.0, lr: [1.17, .93, .84], t: .92, th: .82, tw: .82, nl: 1.2, nu: .85, nr: .86, tr: 1.0, skull: [.138, .058, .031, .05, .021], arm: [.03, .021], brow: .014, wedge: 1, nasal: 'rug', teeth: 1.4, lt: .9, marks: 'spots', rdg: { neck: .004, chest: .008, mid: .01, trunk: .012, hip: .016, tail: .018, end: .5 },
    col: { ...C0, b: 0x8a4a4a, d: 0x5a2e2e, l: 0xb87070, belly: 0xdcc0a8, mark: 0x3e1c1c, horn: 0x5a3020 } }),
  acro: theropodRig({ sculpt: 1, fingers: 3, ox: .65, hw: 1.1, hideL: 1.15, len: 11.3, fh: .98, lr: [1.17, .93, .84], t: .94, th: .84, tw: .9, nl: 1.22, nu: .95, nr: .8, skull: [.112, .049, .031, .038, .019], wedge: 1, nasal: 'rug', arm: [.036, .025], claw: .02, brow: .012, marks: 'spots', rdg: { neck: .024, chest: .045, mid: .05, trunk: .054, hip: .05, tail: .044, end: .75, w: .26 },
    col: { ...C0, b: 0x6a8a4a, d: 0x44602e, l: 0x98b870, belly: 0xd8d8a8, mark: 0x2e4420, horn: 0x8a5a30 } }),
  /* v0.43 Baryonyx walkeri (NHMUK R9951; Charig & Milner 1997): 8.5 m, ~1.7 t est.; 91-95 cm long low croc-like skull with a terminal rosette, notch
     and small nasal crest; long fairly straight neck; low ridge over the back (no sail); strong arms with a ~31 cm thumb claw. v0.51: forearm half the humerus */
  bary: theropodRig({ sculpt: 1, fingers: 3, thumb: 3, ox: .35, hw: 1.6, tlen: 1.25, len: 8.5, fh: .98, lr: [1.15, .94, .86], t: .74, th: .82, tw: .78, nl: 1.6, nu: .5, nr: .78, tl: .8, skull: [.11, .03, .024, .022, .017], jaw: .97, long: 1, spino: 1, arm: [.057, .036], claw: .036, marks: 'bands', hideL: 1.12, rdg: { neck: 0, chest: .006, mid: .012, trunk: .016, hip: .018, tail: .012, end: .5 },
    col: { ...C0, b: 0x7a7448, d: 0x4e4a2c, l: 0xa8a070, belly: 0xd8d0a8, mark: 0x3a3420, horn: 0xd8c890 } }),
  sucho: theropodRig({ sculpt: 1, fingers: 3, thumb: 2, ox: .75, hw: 1.4, tlen: 1.15, len: 10, fh: .93, lr: [1.15, .94, .86], t: .8, th: .84, tw: .8, nl: 1.5, nu: .5, nr: .78, tl: .9, skull: [.118, .031, .024, .022, .016], jaw: .97, long: 1, spino: 1, arm: [.058, .038], claw: .035, marks: 'bands', hideL: 1.12, rdg: { neck: .002, chest: .012, mid: .02, trunk: .03, hip: .042, tail: .038, end: .6, w: .38 },
    col: { ...C0, b: 0x6a8a5a, d: 0x44603a, l: 0x9ab888, belly: 0xd0d8b0, mark: 0x2a3a20, horn: 0xc8a040 } }),
  cerato: theropodRig({ sculpt: 1, fingers: 3, ox: .5, hw: 1.5, osteo: 1, hide: 'scale', keelSz: .34, keelRow: 'mid', len: 6.5, fh: 1.02, lr: [1.15, .94, .8], t: .74, th: .86, tw: .82, nl: 1.12, nu: .85, tl: 1.0, tr: 1.2, skull: [.112, .056, .031, .044, .021], arm: [.036, .02], nhorn: [.25, .23, .065], teeth: 2.2, marks: 'stripes',
    col: { ...C0, b: 0xa87e34, d: 0x6e5020, l: 0xd4ac56, belly: 0xe6d29a, mark: 0x2e2010, horn: 0xb8743a } }),
  utah: theropodRig({ sculpt: 1, fingers: 3, hide: 'feather', wings: 1, hideL: 1.35, ox: .35, tlen: 1.2, hw: 1.6, len: 6, fh: 1.0, lr: [1.05, 1.02, .88], t: .7, nl: 1.2, tl: .74, skull: [.1, .046, .03, .032, .021], arm: [.07, .06], claw: .03, feath: 1, sickle: .26, marks: 'bands',
    col: { ...C0, b: 0x8a6a4a, d: 0x5a4030, l: 0xb89a70, belly: 0xe0d0b0, mark: 0x3a2a1a, horn: 0xc84a2a, f: 0x6a4a34, f2: 0xd8c8a8 } }),
  compy: theropodRig({ sculpt: 1, fingers: 3, hide: 'feather', hideL: 1.25, ox: .08, hw: 1.2, len: 1.2, fh: 1.1, lr: [.88, 1.06, 1.1], t: .66, th: .84, tw: .84, nl: 1.35, tl: 1.1, skull: [.088, .036, .024, .024, .014], arm: [.048, .036], claw: .012, feath: 1, marks: 'stripes',
    col: { ...C0, b: 0xb08050, d: 0x7a5434, l: 0xd8b080, belly: 0xf0e0c0, mark: 0x4a3018, horn: 0x5a3a20, f: 0x8a5a30, f2: 0xe8d8b8 } })
});

export function build(key) {
  if ((RIG[key] || {}).quad) return buildQ(key);
  const R = RIG[key] || RIG.trex, q = R.q ?? 1, C = R.col, M = { b: mat(C.b), d: mat(C.d), l: mat(C.l), belly: mat(C.belly), mark: mat(C.mark), claw: mat(C.claw), eye: mat(C.eye), mouth: mat(C.mouth), teeth: mat(C.teeth) };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const j = { root, body, M, R };
  // pelvis pivot at the hip: the trunk pitches about it
  const pelvis = new THREE.Group(); pelvis.position.set(R.hipX, R.hipH, 0); body.add(pelvis); j.pelvis = pelvis;
  const T = R.trunk, add = (p, o, x, y, z = 0) => { o.position.set(x, y, z); p.add(o); return o };
  add(pelvis, blob(M.b, T.l, T.h, T.w), T.x - R.hipX, T.y - R.hipH).visible = false;
  add(pelvis, blob(M.b, T.l * .8, T.h * .38, T.w * .66), T.x - R.hipX + .1, T.y - R.hipH - T.h * .34);
  add(pelvis, blob(M.b, R.chest.l, R.chest.h, R.chest.w), R.chest.x - R.hipX, R.chest.y - R.hipH).visible = false;
  add(pelvis, blob(M.b, R.hipsBlob.l, R.hipsBlob.h, R.hipsBlob.w), 0, .05).visible = false;
  // thigh muscle masses over each hip joint
  for (const s of [-1, 1]) add(pelvis, blob(M.b, .55 * R.leg[0], .45 * R.leg[0], .3 * R.leg[0]), .05, -.12 * R.leg[0], s * R.hipW * .9);
  // back marks
  /* v0.37 (Domas: parts float): markings are painted on the body skin (skinPat), no separate blobs */
  if (R.sail && !R.sail.pts) { // tall sail on the back: a thin extruded profile, striped
    const S = R.sail, sh = new THREE.Shape(), n = 14; sh.moveTo(S.x0, 0);
    for (let i = 0; i <= n; i++) { const u = i / n, x = S.x0 + (S.x1 - S.x0) * u, h = S.h * Math.pow(Math.sin(Math.PI * Math.min(1, u / (2 * S.peak) * (u < S.peak ? 1 : 0) + (u >= S.peak ? .5 + .5 * (u - S.peak) / (1 - S.peak) : 0))), .8); sh.lineTo(x, Math.max(.05, h)) }
    sh.lineTo(S.x1, 0); sh.lineTo(S.x0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false }); g.translate(0, 0, -.05);
    const sail = new THREE.Mesh(g, mat(C.sail)); sail.position.set(-R.hipX, T.y - R.hipH + T.h * .7, 0); pelvis.add(sail); j.sail = sail;
    for (let i = 0; i < 9; i++) { const x = S.x0 + (S.x1 - S.x0) * (i + .5) / 9; const u = (x - S.x0) / (S.x1 - S.x0), hh = S.h * .92 * Math.pow(Math.sin(Math.PI * Math.min(1, u < S.peak ? u / (2 * S.peak) : .5 + .5 * (u - S.peak) / (1 - S.peak))), .8);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(.06, Math.max(.05, hh), .13), mat(C.sail2)); sp.position.set(x - R.hipX, T.y - R.hipH + T.h * .7 + hh / 2, 0); pelvis.add(sp) } }
  // neck chain -> head
  const nk = R.neck; let prev = pelvis, px = R.hipX, py = R.hipH; j.neck = [];
  for (let i = 0; i < nk.length; i++) { const g = new THREE.Group(); g.position.set(nk[i][0] - px, nk[i][1] - py, 0); prev.add(g); j.neck.push(g);
    g.put(blob(M.b, R.neckR[i] * 1.05, R.neckR[i] * .95, R.neckR[i] * .85)).visible = false; if (i === 0) g.put(blob(M.b, R.neckR[i] * .9, R.neckR[i] * .6, R.neckR[i] * .7)).position.set(.1, -R.neckR[i] * .4, 0);
    prev = g; px = nk[i][0]; py = nk[i][1] }
  { // fill blobs between neck nodes
    for (let i = 1; i < nk.length; i++) { const a = j.neck[i - 1], b = j.neck[i], r = (R.neckR[i - 1] + R.neckR[i]) / 2; const m = blob(M.b, .5 * Math.hypot(nk[i][0] - nk[i - 1][0], nk[i][1] - nk[i - 1][1]) + r * .3, r * .9, r * .8);
      m.position.copy(b.position).multiplyScalar(.5); m.rotation.z = Math.atan2(b.position.y, b.position.x); a.add(m); m.visible = false } }
  const K = R.skull, head = new THREE.Group(); prev.add(head); j.head = head;
  const skull = new THREE.Group(); head.add(skull); j.skull = skull;
  skull.put(K.wedge ? blob(M.b, K.l * .42, K.h * .42, K.w * .48) : blob(M.b, K.l * .32, K.h * .5, K.w * .5)).position.set(K.l * .2, K.h * .1, 0);              // braincase / cheeks
  skull.put(blob(M.b, K.l * .42, K.snoutH * .5, K.snoutW * .5)).position.set(K.l * .62, K.h * .02, 0);   // snout
  skull.put(blob(M.l, K.l * .3, K.snoutH * .28, K.snoutW * .4)).position.set(K.l * .7, K.h * .2, 0);
  for (const s of [-1, 1]) { skull.put(blob(M.eye, .07 * q, .07 * q, .05 * q)).position.set(K.l * .3, K.h * .32, s * K.w * .42); skull.put(blob(M.d, .14 * q, .05 * q, .1 * q)).position.set(K.l * .3, K.h * .42, s * K.w * .38) }
  if (K.long) skull.put(blob(M.d, .22, .1, .08)).position.set(K.l * .42, K.h * .45, 0); // small crest
  if (K.deep) { // T. rex: tall boxy rear skull, flared cheeks, brow bosses, squared muzzle
    skull.put(blob(M.b, K.l * .3, K.h * .52, K.w * .55)).position.set(K.l * .12, K.h * .02, 0);
    for (const s of [-1, 1]) { skull.put(blob(M.b, K.l * .2, K.h * .26, K.w * .14)).position.set(K.l * .16, -K.h * .12, s * K.w * .46);
      skull.put(blob(M.d, .18, .1, .12)).position.set(K.l * .34, K.h * .46, s * K.w * .3) }
    skull.put(blob(M.b, K.l * .2, K.snoutH * .46, K.snoutW * .52)).position.set(K.l * .86, -K.h * .02, 0) }
  /* v0.34: horns and brow crests (Ceratosaurus nasal horn, allosaur and carcharodontosaur brow bosses) */
  if (K.horn) { const h = new THREE.Mesh(new THREE.ConeGeometry(K.horn * .32, K.horn, 5), mat(C.horn || C.d)); h.position.set(K.l * .74, K.snoutH * .4 + K.horn * .38, 0); h.rotation.z = -.15; skull.add(h) }
  if (K.brow) for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(K.brow * .45, K.brow, 4), mat(C.horn || C.d)); h.position.set(K.l * .3, K.h * .5 + K.brow * .3, s * K.w * .3); h.rotation.set(s * .25, 0, -.45); skull.add(h) }
  /* v0.35 own head shapes: allosauroids get a long wedge (straight sloping snout top, deep cheek), allosaur nasal crests, carcharodontosaur rugose bumps */
  if (K.wedge) { skull.put(blob(M.b, K.l * .52, (K.snoutH + K.h) * .29, K.snoutW * .5)).position.set(K.l * .4, K.h * .12, 0);
    skull.put(blob(M.b, K.l * .32, K.h * .3, K.w * .44)).position.set(K.l * .3, -K.h * .14, 0);
    skull.put(blob(M.l, K.l * .5, K.snoutH * .12, K.snoutW * .4)).position.set(K.l * .55, -K.snoutH * .3, 0) }
  if (K.nasal === 'crest') for (const s of [-1, 1]) for (let i = 0; i < 5; i++) skull.put(blob(M.d, K.l * .07, K.snoutH * (.16 - i * .018), K.snoutW * .07)).position.set(K.l * (.36 + i * .1), K.h * (.4 - i * .055), s * K.snoutW * .2);
  if (K.nasal === 'rug') for (let i = 0; i < 6; i++) skull.put(blob(M.d, K.l * .045, K.snoutH * .08, K.snoutW * .18)).position.set(K.l * (.36 + i * .09), K.h * (.36 - i * .05), 0);
  // upper teeth row (shows when the jaw opens)
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.035 * q * (K.teeth ?? 1) ** .5, .12 * q * (K.teeth ?? 1), 4), M.teeth); t.rotation.x = Math.PI; t.position.set(K.l * (.32 + i * .1), -K.snoutH * .35, s * K.snoutW * .38); skull.add(t) }
  const jaw = new THREE.Group(); jaw.position.set(K.l * .1, -K.h * .12, 0); head.add(jaw); j.jaw = jaw;
  jaw.put(blob(M.b, R.jawL * .5, K.snoutH * .22, K.snoutW * .45)).position.set(R.jawL * .5, -K.snoutH * .07, 0);/* v0.37: offsets scale with the skull (a Compsognathus jaw floated below its head) */
  jaw.put(blob(M.mouth, R.jawL * .42, K.snoutH * .1, K.snoutW * .32)).position.set(R.jawL * .5, K.snoutH * .04, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.03 * q, .1 * q, 4), M.teeth); t.position.set(R.jawL * (.3 + i * .13), K.snoutH * .08, s * K.snoutW * .3); jaw.add(t) }
  // arms
  j.arms = []; for (const s of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(R.armX - R.hipX, R.armY - R.hipH, s * R.chest.w * .8); pelvis.add(sh);
    const up = seg(M.b), lo = seg(M.b), cl = new THREE.Mesh(new THREE.ConeGeometry(.05 * q * (R.handClaw ? 2 : 1), R.handClaw || .18 * q, 4), M.claw); sh.add(up); sh.add(lo); sh.add(cl); const A = { sh, up, lo, cl, s }; if (R.feath) { A.wg = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 6), mat(C.f)); sh.add(A.wg) } j.arms.push(A) }
  // tail chain
  const TL = R.tail, tl = []; let tp = pelvis, tx = -.45 * q, rr = TL.r0; j.tail = tl;
  for (let i = 0; i < TL.n; i++) { const g = new THREE.Group(), sl = TL.L / TL.n; g.position.set(i ? -sl : tx, i ? 0 : .15 * q, 0); tp.add(g); tl.push(g);
    const r = TL.r0 + (TL.r1 - TL.r0) * (i / (TL.n - 1)), r2 = TL.r0 + (TL.r1 - TL.r0) * ((i + 1) / (TL.n - 1));
    g.userData.r = r; g.userData.r2 = r2;
    if (TL.fin) { const kk = i / (TL.n - 1), fh = (TL.fin[0] + (TL.fin[2] - TL.fin[0]) * kk) * (1 - .75 * kk * kk); const f = new THREE.Mesh(new THREE.BoxGeometry(sl * 1.05, fh * .62, .08), M.d); const fs = new THREE.Mesh(new THREE.BoxGeometry(sl * .3, fh * .5, .1), mat(C.sail)); fs.position.set(-sl * .5, fh * .38, 0); g.add(fs); f.position.set(-sl * .5, fh * .32, 0); g.add(f);
      const fb = new THREE.Mesh(new THREE.BoxGeometry(sl * 1.05, fh * .22, .07), M.d); fb.position.set(-sl * .5, -fh * .15, 0); g.add(fb) }
    tp = g; rr = r2 }
  // legs: segments placed each frame by IK (in body space, not under the pelvis, so feet stay on the ground)
  j.legs = []; for (const s of [-1, 1]) { const L = { s, thigh: seg(M.b), shin: seg(M.b), meta: seg(M.d), toes: [], claw: [] };
    body.add(L.thigh); body.add(L.shin); body.add(L.meta);
    L.knee = blob(M.b, R.legR[1] * 1.45, R.legR[1] * 1.45, R.legR[1] * 1.35); body.add(L.knee);
    L.ank = blob(M.d, R.legR[2] * 1.2, R.legR[2] * 1.2, R.legR[2] * 1.2); body.add(L.ank);
    for (let t = 0; t < 3; t++) { const toe = seg(M.d), c = new THREE.Mesh(new THREE.ConeGeometry(.06 * q, .2 * q, 4), M.claw); body.add(toe); body.add(c); L.toes.push(toe); L.claw.push(c) }
    if (R.sickle) { { const n = 8, g = new THREE.CylinderGeometry(.02, 1, 1, 8, n), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const t = P.getY(i) + .5, w = Math.max(.04, (1 - t) ** .8); P.setXYZ(i, P.getX(i) / (1 - t * .98) * w * R.sickle * .13 + .5 * R.sickle * (t * t - .33), (t - .5) * R.sickle * .85, P.getZ(i) / (1 - t * .98) * w * R.sickle * .075) } g.computeVertexNormals(); L.sk = new THREE.Mesh(g, M.claw) }/* v0.51: a thin hook curling down to its point */ body.add(L.sk) }
    j.legs.push(L) }
  if (R.feath) { /* v0.34: feathered dromaeosaurs and compsognathids: a fringe down the neck and back, a tail fan */
    const F = mat(C.f), F2 = mat(C.f2), sl = R.tail.L / R.tail.n;
    for (let i = 0; i < 10; i++) { const u = i / 9; add(pelvis, blob(F, R.trunk.l * .14, R.trunk.h * .1, R.trunk.w * .42), R.trunk.x - R.trunk.l * .85 + u * R.trunk.l * 1.6 - R.hipX, R.trunk.y - R.hipH + R.trunk.h * .74) }
    j.tail.forEach((g, i) => { const kk = i / (j.tail.length - 1); if (kk < .5) return; const r0 = g.userData.r || .1; for (const s2 of [-1, 1]) { const f = blob(F, sl * .75, r0 * .28, r0 * (.9 + 1.1 * kk)); f.position.set(-sl * .5, 0, s2 * r0 * .7); g.add(f) } return; const f = null; }) }
  // --- muscle and detail pass ---
  { const TL0 = j.tail, sl = R.tail.L / R.tail.n;
    // caudofemoralis: the big tail-base muscle that pulls the thigh back
    for (let i = 0; i < 3; i++) { const r = R.tail.r0 * (1 - .18 * i); if (i < 2) TL0[i].put(blob(M.b, sl * 1.0, r * .98, r * 1.05)).position.set(-sl * .4, -r * .12, 0) }
    // neck muscle sling from the back of the skull to the shoulders
    { const ns = R.skull.deep ? 1 : .82, ny = R.skull.deep ? 1 : 0; j.neck[2].put(blob(M.b, R.neckR[2] * 1.15 * ns, R.neckR[2] * 1.05 * ns, R.neckR[2] * .95 * ns)).position.set(-.15 * q, .08 * q * ny, 0);
    j.neck[0].put(blob(M.b, R.neckR[0] * 1.2 * ns, R.neckR[0] * 1.0 * ns, R.neckR[0] * 1.0 * ns)).position.set(-.2 * q, .1 * q * ny, 0) }/* v0.37: on long-skulled predators the neck muscle stays inside the neck line (it read as a hump) */
    // chest / pectoral mass under the shoulders
    pelvis.put(blob(M.b, R.chest.l * .7 * (q < .3 ? .6 : 1), R.chest.h * .7 * (q < .3 ? .6 : 1), R.chest.w * 1.05 * (q < .3 ? .6 : 1))).position.set(R.armX - R.hipX - .1 * q, R.armY - R.hipH + .05 * q, 0);
    // jaw-closing muscles bulging behind the eyes
    const K = R.skull; for (const s of [-1, 1]) { j.skull.put(blob(M.b, K.l * .26, K.h * .3, K.w * .24)).position.set(K.l * .02, K.h * .24, s * K.w * .34); j.skull.put(blob(M.d, K.l * .16, K.h * .08, K.w * .12)).position.set(K.l * .3, K.h * .44, s * K.w * .32) }
    // v0.35: separate belly blob removed (review: read as a floating pale disc); the body skin's countershading carries the belly
    // dorsal scale ridge along the back, neck and front half of the tail
    const sc = (p, x, y, r) => { if (!R.osteo) return; const k = r * q * (R.scu ?? 1), b = new THREE.Mesh(SCU, M.d); b.position.set(x, y - k * .7, 0); b.scale.set(k, k * .8, k); p.add(b) };/* v0.37 (Domas: parts float): no stud row except real osteoderms (Ceratosaurus), sunk half into the skin */
    if (!R.sail) for (let i = 0; i < 9; i++) { const u = i / 8; sc(pelvis, R.trunk.x - R.trunk.l * .9 + u * R.trunk.l * 1.7 - R.hipX, R.trunk.y - R.hipH + R.trunk.h * .86 - Math.abs(u - .45) * .12, .13) }
    for (let i = 0; i < Math.min(6, TL0.length); i++) { const r = R.tail.r0 * (1 - i / R.tail.n); sc(TL0[i], -sl * .3, r * .98, .1 * (1 - i / 8)); sc(TL0[i], -sl * .8, r * .95, .09 * (1 - i / 8)) }
    for (let i = 0; i < j.neck.length; i++) sc(j.neck[i], 0, R.neckR[i] * .95, .11);
  }
  { // lofted tail skin: one smooth tapering tube through the tail joints, rebuilt each frame
    const n = j.tail.length + 1, rs = 14, pos = new Float32Array(n * rs * 3), col = new Float32Array(n * rs * 3), idx = [];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < rs; k++) { const a = i * rs + k, b = i * rs + (k + 1) % rs, c = a + rs, d = b + rs; idx.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, M.b); root.add(m); j.tailSkin = { m, n, rs } }
  { // lofted body skin: hips -> trunk -> chest -> neck -> back of the skull, one continuous surface
    const T = R.trunk, C = R.chest, mk = (x, y, ry, rz) => { const g = new THREE.Group(); g.position.set(x - R.hipX, y - R.hipH, 0); pelvis.add(g); return { g, ry, rz } };
    const L = [mk(R.hipX - .5 * q, R.hipH + .12 * q, R.tail.r0 * 1.05, R.tail.r0 * .98), mk(R.hipX + .05 * q, R.hipH + .1 * q, Math.max(R.hipsBlob.h, T.h * .82), R.hipsBlob.w * 1.08),
      mk(T.x - T.l * .25, T.y - T.h * .08, T.h * .98, T.w * .98), mk(T.x + T.l * .35, T.y - T.h * .12, T.h * .95, T.w * .95), mk(C.x, C.y, C.h * .98, C.w * 1.02)];
    j.neck.forEach((g, i) => L.push({ g, ry: R.neckR[i] * .92, rz: R.neckR[i] * .82 }));
    const hb = new THREE.Group(); hb.position.set(R.skull.l * .05, R.skull.h * .05, 0); j.head.add(hb); L.push({ g: hb, ry: R.skull.h * (R.skull.wedge ? .38 : .46), rz: R.skull.w * .46 });
    const n = L.length, rs = 16, sub = 4, N = (n - 1) * sub + 1, pos = new Float32Array(N * rs * 3), col = new Float32Array(N * rs * 3), idx = [];
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < rs; k++) { const a = i * rs + k, b = i * rs + (k + 1) % rs, c = a + rs, d = b + rs; idx.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, M.b); root.add(m); j.bodySkin = { m, L, rs, sub, N } }
  // per-frame leg muscles: thigh drumstick and calf, oriented along the bones
  for (const L of j.legs) { L.thighM = blob(M.b, 1, 1, 1); L.calfM = blob(M.b, 1, 1, 1); body.add(L.thighM); body.add(L.calfM) }
  root.traverse(o => { if (o.isMesh && !o.geometry.attributes.color) white(o.geometry) });
  root.userData.j = j; root.traverse(o => { o.frustumCulled = false });
  if (R.sculpt) sculpt(j);
  return root;
}

/* ---------- motion: feet planted in world space; everything else follows ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = u => u * u * (3 - 2 * u);
export class Animator {
  constructor(root) { if (new.target === Animator && root.userData.j.R.quad) return new QAnimator(root); this.root = root; this.j = root.userData.j; this.R = this.j.R; this.t = null; this.feet = null; this.tailV = 0; this.tailY = 0; this.lean = 0; this.yawPrev = null; this.turnV = 0; this.bob = 0 }
  // world frame of the sim: x east, z south (sim y). Animal heading h: forward = (cos h, sin h) in (x,z).
  neutral(a, s, ahead = 0) { const R = this.R, hh = this.hh ?? a.h, c = Math.cos(hh), sn = Math.sin(hh), fx = R.hipX + ahead, lz = s * R.hipW * 1.05; return [a.x + c * fx - sn * lz, a.y + sn * fx + c * lz] }
  reset(a) { this.hh = a.h; this.feet = [-1, 1].map(s => { const p = this.neutral(a, s); return { s, p, from: p.slice(), to: p.slice(), sw: -1, planted: true } }); this.lastSwitch = 0; this.rp = null; this.wkm = 0 }
  /* advance foot planting by dt (sim seconds) and pose the rig. st: idle|walk|wind|bite|grip, u: 0..1 in the state, depthAt(x,z) water depth */
  update(a, dt, st, u, depthAt, tp) {
    const R = this.R, j = this.j; if (!this.feet || dt < 0 || dt > .5) { this.reset(a); dt = 0 }
    /* turns: the hips follow the heading with a lag; chest, neck and head lead, the tail swings out */
    { let d = a.h - this.hh; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.hh += d * Math.min(1, Math.max(0, dt) * 3.2); d = a.h - this.hh; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) > .8) { this.hh = a.h - Math.sign(d) * .8; d = Math.sign(d) * .8 } this.dh = a.down ? 0 : d }
    const v = a.down ? 0 : (a.v || 0), sp = Math.abs(v), run = Math.min(1, Math.max(0, (sp - 2.5) / 4));
    const Q = R.q ?? 1, stepLen = Math.max(.55 * Q, Math.min(R.hipH * .95, .55 * Q + sp * (R.swing + .25))), swT = R.swing * (1 - .25 * run) / (1 + (R.cad ?? .05) * Math.max(sp, Math.abs(this.dh || 0) * 4));
    // feet
    if (!a.down) for (const f of this.feet) {
      const other = this.feet.find(q => q !== f), aheadK = Math.sign(v) * Math.min(stepLen * .5, sp * swT * 1.1);
      const want = this.neutral(a, f.s, aheadK);
      if (f.sw >= 0) { f.sw += dt / swT; f.to = want; if (f.sw >= 1) { f.sw = -1; f.p = want.slice(); f.planted = true; (this.prints || (this.prints = [])).push({ x: f.p[0], y: f.p[1], h: a.h, t: this.simT || 0 }); if (this.prints.length > 60) this.prints.shift() } else { const k = ease(Math.min(1, f.sw)); f.p = [f.from[0] + (f.to[0] - f.from[0]) * k, f.from[1] + (f.to[1] - f.from[1]) * k] } }
      else { const d = Math.hypot(want[0] - f.p[0], want[1] - f.p[1]), idleFix = sp < .2 && d > .22 * R.hipH;
        const n0 = this.neutral(a, f.s, 0), far = Math.hypot(n0[0] - f.p[0], n0[1] - f.p[1]) > (R.leg[0] + R.leg[1]) * (R.farK ?? .5);/* v0.35: a foot near the end of its reach steps now */
        if ((d > stepLen * .55 || idleFix || d > stepLen * 1.4 || far) && (other.sw < 0 || ((d > stepLen * 1.4 || far) && other.sw > .55) || d > stepLen * 2.6)) {/* v0.43d: a late foot waits until the other is past mid-swing (no two-footed hop at speed) */ if (!idleFix || (this.idleT = (this.idleT || 0) + dt) > .35) { f.sw = 0; f.from = f.p.slice(); f.to = want; f.planted = false; this.idleT = 0 } } } }
    // pose root at the sim position; body sinks to the riverbed
    /* render-only smoothing of sim lunges: a jump of more than .35 m in one frame is spread over a few frames */
    if (!this.rp || dt < 0 || a.down) this.rp = [a.x, a.y]; else { const ex = a.x - this.rp[0], ez = a.y - this.rp[1], el = Math.hypot(ex, ez); if (el > 6) this.rp = [a.x, a.y]; else if (el > .35) { this.rp[0] += ex * .45; this.rp[1] += ez * .45 } else this.rp = [a.x, a.y] }
    const RX = this.rp[0], RZ = this.rp[1], dep = depthAt(a.x, a.y); this.root.position.set(RX, -dep, RZ); if (!a.down) this.dhS = null; else if (this.dhS == null) { const d = (this.hh ?? a.h) - a.h; this.dhS = Math.atan2(Math.sin(d), Math.cos(d)) }/* v0.55: the drawn heading lags the sim's; the fall starts from the drawn one and eases over, or the body snaps round on the first frame of the fall */
    this.root.rotation.set(0, -(a.down ? a.h + this.dhS * (this.downT != null ? 1 - ease(Math.min(1, Math.max(0, ((this.simT || 0) - this.downT) / 1.1))) : 1) + (this.dYaw || 0) * (this.downE || 0) : this.hh), 0);
    if (a.down) { if (this.downT == null) this.downT = this.simT || 0; return this.poseDown(a, Math.min(1, Math.max(0, ((this.simT || 0) - this.downT) / 1.6))) } this.downT = null;
    // hip height from leg reach (gives the natural bob) and from the stride
    const c = Math.cos(this.hh), sn = Math.sin(this.hh), toLocal = (p) => { const dx = p[0] - RX, dz = p[1] - RZ; return [dx * c + dz * sn, -dx * sn + dz * c] };
    const Lr = R.leg[0] + R.leg[1], meta = R.leg[2];
    let hipY = R.hipH; const loc = this.feet.map(f => { const l = toLocal(f.p), fy = (f.sw >= 0 ? R.stepH * Math.sin(Math.PI * Math.min(1, f.sw)) * (.6 + .4 * Math.min(1, sp / 2)) : 0) + (dep - depthAt(f.p[0], f.p[1])); return { f, x: l[0], z: l[1], y: fy } });
    for (const q of loc) if (q.f.sw < 0) { const ax = q.x - meta * .42 - R.hipX, reach = Lr * .985, ay = meta * .9; const dy = Math.sqrt(Math.max(0, reach * reach - ax * ax)); hipY = Math.min(hipY, ay + dy) }
    hipY = Math.max(hipY, R.hipH * .78);
    /* v0.40 (Domas: walking and attacking feel robotic): weight drops onto each foot as it lands and rises as the other leg passes under the body */
    const skT = st === 'wind' || st === 'bite' || st === 'grip' ? 1 : 0; this.skS = (this.skS ?? 0) + (skT - (this.skS ?? 0)) * Math.min(1, Math.max(0, dt) * 5);/* walking flourishes fade out while it strikes */
    const mv = this.mvS = ((this.mvS ?? 0) + (Math.min(1, sp / 1.2) - (this.mvS ?? 0)) * Math.min(1, Math.max(0, dt) * 3)) * (1 - this.skS) + 0 * this.skS, ph0 = this.ph0 ??= ((this.root.id * 2.399) % 6.283), sfw = this.feet.find(f => f.sw >= 0), lv = R.live ?? 2.2, lame = a.brk && (a.brk.rleg || a.brk.lleg) ? .35 : 1;/* v0.40b: review said the first pass was invisible at phone size; a lame animal keeps its limp */
    hipY -= R.hipH * .065 * lv * lame * mv * (1 - (sfw ? Math.sin(Math.PI * Math.min(1, sfw.sw)) : 0));
    /* swimming (v0.32, Spinosaurus): past ~1 m of water the body floats with the back at the surface, legs paddle, the tail sculls side to side */
    const swTg = R.swim && !a.down ? Math.max(0, Math.min(1, (dep - 1.0) / .7)) : 0; this.swS = (this.swS || 0) + (swTg - (this.swS || 0)) * Math.min(1, Math.max(0, dt) * (swTg < (this.swS || 0) ? 7 : 2.5));/* v0.33: stands up quickly once the water gets shallow, so it never wades ashore in the swim pose */ const SW = this.swS;
    this.swP = (this.swP || 0) + Math.max(0, dt) * (1.7 + sp * .5);
    if (SW > .001) hipY = hipY * (1 - SW) + (dep - .3 + .07 * Math.sin(this.swP * 2)) * SW;
    // attack poses: rear back on wind, lunge low on bite, shake on grip
    let pitch = 0, nz = 0, hz = 0, jawO = (R.sculpt ? .01 : .05) + .03 * Math.max(0, Math.sin(this.t0 = (this.t0 || 0) + dt * 1.7)), shake = 0, lunge = 0;
    let hroll = 0, hcrouch = 0, tug = 0; const sideS = (this.aimZ || 0) >= 0 ? 1 : -1;
    if (st === 'wind') { const e = ease(u); pitch = -.12 * e; nz = .35 * e; hz = -.15 * e; jawO = .05 + .95 * e; hcrouch = .1 * Math.sin(Math.PI * Math.min(1, u * 1.15));/* dips, then springs up into the strike */ hroll = -.08 * e * sideS * Math.min(lv, 1.5);/* v0.40: crouch and cock the head away, like loading a spring */ }
    else if (st === 'bite') { const k = Math.min(1, u * 3), e = Math.sin(Math.PI * Math.min(1, u * 1.2)); pitch = -.12 + .32 * k; nz = .35 - .75 * k; hz = -.15 + .25 * k; jawO = 1 * (1 - Math.min(1, u / .4) ** 2); { const sn2 = Math.sin(Math.PI * Math.min(1, u * 1.6)); hroll = (-.08 + .25 * Math.min(1, u * 3)) * sideS * (1 - .5 * Math.max(0, u * 1.6 - 1)); hcrouch = -.03 * sn2; }/* v0.40: the head twists into the bite (theropods bit with a sideways roll) */
      /* reach: lunge the whole body so the 3D jaw tip arrives at the point the sim bites (tp, world) */
      let need = .5 * Q; if (tp) { const c0 = Math.cos(a.h), s0 = Math.sin(a.h), lx = (tp[0] - a.x) * c0 + (tp[1] - a.y) * s0, lz = -(tp[0] - a.x) * s0 + (tp[1] - a.y) * c0; need = Math.max(.5 * Q, Math.min(3 * Q, lx - (R.neck[2][0] + R.skull.l * .95))); this.aimZ = Math.atan2(lz, Math.max(1, lx)) } this.need = need; lunge = need * (u < .55 ? Math.sin(Math.PI / 2 * Math.min(1, u / .55)) : 1) }
    /* v0.43 claw swipe (Baryonyx): 'cwind' rears back with the head up out of the way; 'claw' lunges the chest forward and down as the arms rake, then recovers */
    if (st === 'cwind') { const e = ease(u); pitch = -.16 * e; nz = .3 * e; hz = -.12 * e; jawO = .05 + .3 * e; hcrouch = .06 * Math.sin(Math.PI * Math.min(1, u * 1.15)) }
    else if (st === 'claw') { const s1 = ease(Math.min(1, u / .35)), r1 = u < .35 ? 1 : 1 - ease((u - .35) / .65); pitch = (-.16 - .08 * s1) * r1; nz = (.3 - .2 * s1) * r1; hz = (-.12 + .1 * s1) * r1; jawO = .35 * r1; lunge = .7 * Q * Math.sin(Math.PI * Math.min(1, u * 1.25)); hroll = .1 * s1 * r1 * sideS }
    if ((st === 'bite' || st === 'wind' && (R.q ?? 1) < .6) && tp && tp[2] != null) { const hh = R.neck[2][1] - .2, d0 = Math.max(0, Math.min(1, (hh - tp[2]) / hh)), dip = st === 'wind' ? (this.wd = d0 * .65 * ease(u)) : d0 * Math.min(1, (this.wd || 0) / Math.max(.01, d0) + u * 2.5); this.dip = dip;/* v0.35: small animals start the low dip in the wind-up, so the head doesn't plunge in two frames */ nz -= dip * 1.4; pitch += dip * .38; hz -= dip * .35 }
    else if (st === 'grip') { const dp = (this.dip || 0) * (1 - ease(u)); nz -= dp * 1.4; pitch += dp * .38; hz -= dp * .35; lunge = (this.need || .5) * (1 - ease(u)); pitch = .15 * (1 - u); nz = -.3 * (1 - u); jawO = .12; shake = (Math.sin(u * 15 + ph0) * .62 + Math.sin(u * 8.7 + 1.3 * ph0) * .38) * .5 * (1 - u * .7) * Math.min(1, u * 3.5); tug = Math.sin(u * Math.PI * 5 + ph0 * .3) * Math.min(1, u * 4) * (1 - u * .5);/* v0.40d: 2-3 whole-body thrash cycles per grip */ hroll = 0 }/* v0.40: irregular thrashing (two frequencies), the body tugs with it */
    if (SW > .001 && st !== 'bite' && st !== 'wind') { nz -= .3 * SW; pitch += .04 * SW }
    /* v0.35: after a bite the strike pose eases back over ~0.3 s instead of snapping to rest in one frame (popchk on small raptors) */
    this.bn = st === 'bite' ? (this.pst === 'bite' ? (this.bn || 0) + 1 : 1) : this.bn; if (st === 'grip' && (this.pst === 'wind' || this.pst === 'bite' && this.bn < 6)) this.gw = 1; else if (st !== 'grip') this.gw = 0;/* a fast strike can go wind -> grip with no bite frame: ease into the grip pose too */
    { const wt0 = this.simT || 0; if ((this.pst === 'grip' || this.pst === 'bite') && st !== 'grip' && st !== 'bite' && st !== 'wind') this.rcT = wt0; if (st === 'wind' || st === 'bite') this.rcT = null;
      const rt = this.rcT != null ? (wt0 - this.rcT) / .8 : 1; const rcT2 = rt < 1 ? Math.sin(Math.PI * rt) * (1 - rt * .3) * Math.min(lv, 1.4) : 0; this.rc = (this.rc || 0) + (rcT2 - (this.rc || 0)) * Math.min(1, Math.max(0, dt) * 9) }/* v0.40: after a bite the head jerks up and back with a snarl, then settles */
this.pst = st; if (st !== 'wind' && st !== 'bite') this.wd = 0;
    if ((st !== 'bite' && st !== 'wind' && (st !== 'grip' || this.gw)) && this.pP && !a.down) { const k = Math.min(1, Math.max(0, dt) * 8); pitch = this.pP.p + (pitch - this.pP.p) * k; nz = this.pP.n + (nz - this.pP.n) * k; hz = this.pP.h + (hz - this.pP.h) * k; lunge = this.pP.l + (lunge - this.pP.l) * k }
    /* v0.37: body pitch turns at most ~3.5 rad/s, so a strike doesn't flip the tail up 0.4 m in one frame (popchk ep14) */
    if (this.pP && !a.down) { const mx = Math.max(0, dt) * (R.pV ?? 3.5); pitch = this.pP.p + Math.max(-mx, Math.min(mx, pitch - this.pP.p)) }
    this.pP = { p: pitch, n: nz, h: hz, l: lunge };
    { const wt1 = this.simT || 0, iw = (1 - mv) * (st === 'wind' || st === 'bite' || st === 'grip' ? 0 : 1), br = Math.sin(wt1 * 1.5 + ph0), sp2 = this.strideP || 0, rc = this.rc || 0;
      pitch += (.012 * br * iw + .022 * mv * Math.sin(2 * sp2)) * lv; nz += (.05 * br * iw - .14 * mv * Math.sin(2 * sp2 - .9)) * lv + .5 * rc; hz -= .18 * rc; jawO = Math.max(jawO, .45 * rc);
      this.hrS = (this.hrS || 0) + (hroll + .06 * rc * Math.sin(wt1 * 9) - (this.hrS || 0)) * Math.min(1, Math.max(0, dt) * 7); this.hcS = (this.hcS || 0) + (hcrouch - (this.hcS || 0)) * Math.min(1, Math.max(0, dt) * (hcrouch > (this.hcS || 0) ? 8 : 3));
      this.tgS = (this.tgS || 0) + (tug - (this.tgS || 0)) * Math.min(1, Math.max(0, dt) * 12); this.iL = .14 * iw * Math.sin(wt1 * .37 + ph0) * Math.sin(wt1 * .23 + 2 * ph0) * lv; hipY -= R.hipH * this.hcS; if (this.pF != null) { const mx2 = Math.max(0, dt) * 3; pitch = this.pF + Math.max(-mx2, Math.min(mx2, pitch - this.pF)) } this.pF = pitch }/* v0.40b: the final body pitch (with the lively terms) also turns at most 3 rad/s */
    if (!a.down && this.hYs != null && Math.abs(hipY - this.hYs) > .08) { const k = Math.min(1, Math.max(0, dt) * 10); hipY = this.hYs + (hipY - this.hYs) * k } this.hYs = hipY;
    /* bleeding out: below ~45% blood the animal weakens step by step: head and neck sag, body pitches forward, hips sink, it sways and stumbles, mouth hangs open */
    const wk = this.wkm = Math.max(this.wkm || 0, a.blood != null ? Math.max(0, Math.min(1, (45 - a.blood) / 45)) : 0), wt = this.simT || 0; this.wk = wk;
    /* stumbles when blood crosses 18% and 6%: knees give for ~0.9 s, head drops, then it recovers */
    if (this.pb != null) for (const th of [18, 6]) if (this.pb > th && a.blood <= th) this.stbT = wt; this.pb = a.blood;
    const sb = this.stbT != null && wt - this.stbT < .9 ? Math.sin(Math.PI * (wt - this.stbT) / .9) : 0; this.sb = sb;
    this.wkA = (this.wkA ?? 1) + (((st === 'bite' || st === 'wind') ? .35 : 1) - (this.wkA ?? 1)) * Math.min(1, Math.max(0, dt) * 5);/* v0.33: the weak sag eases out for a strike instead of snapping off in one frame */
    if (wk > 0) { const w2 = wk * this.wkA;
      nz -= w2 * .5 + sb * .4; hz -= w2 * .2 + sb * .2; pitch += w2 * .03 - sb * .04; hipY = Math.min(hipY, R.hipH * (1 - .02 * Math.min(1, sp))) - R.hipH * (w2 * .14 + sb * .12);/* v0.33: shallower sag so the chest never reaches the ground */ jawO = Math.max(jawO, w2 * (.22 + .12 * Math.sin(wt * 3.1))) }
    /* v0.33 limp: with a broken leg the hips drop and roll toward it while it carries weight, and the head bobs */
    { const inj = a.brk ? (a.brk.rleg ? 1 : a.brk.lleg ? -1 : 0) : 0, fi = inj ? this.feet.find(f => f.s === inj) : null, on = fi && fi.sw < 0 && sp > .25 ? 1 : 0;
      this.lmp = (this.lmp || 0) + (on - (this.lmp || 0)) * Math.min(1, Math.max(0, dt) * 10); hipY -= R.hipH * .11 * this.lmp; nz -= .18 * this.lmp; this.lroll = inj * .13 * this.lmp }
    // body: lean into turns, slight pitch with speed, bob
    const yaw = a.h; if (this.yawPrev == null) this.yawPrev = yaw; let dy = yaw - this.yawPrev; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; this.yawPrev = yaw;
    this.turnV += ((dt > 0 ? dy / dt : 0) - this.turnV) * Math.min(1, dt * 6);
    const pl = loc.find(q => q.f.sw < 0), sway = pl ? pl.z * (.08 + .14 * (this.mvS || 0) * (R.live ?? 2.2) / 2.2) : 0;/* v0.40c: the weight shifts over the standing foot; the camera looks down, so side-to-side motion is what reads */
    this.lg = (this.lg || 0) + (lunge - (this.lg || 0)) * Math.min(1, Math.max(0, dt) * 12); j.body.position.set(this.lg, 0, sway + (this.tgS || 0) * .22 * Q + (wk * wk * .7 * Math.sin(wt * 1.9) + (this.sb || 0) * .35) * Q); j.pelvis.position.set(R.hipX, hipY, 0);
    const DH = this.dh || 0; /* v0.33 (Domas: bodies went into the ground): the body follows the slope of the bank: pitch from the ground height ahead of and behind the hips */
    { const Ls = (a.s && a.s.len || 10) * .36, ch = Math.cos(this.hh), shh = Math.sin(this.hh), gF = -depthAt(a.x + ch * Ls, a.y + shh * Ls), gB = -depthAt(a.x - ch * Ls, a.y - shh * Ls), sw0 = this.swS || 0;
      /* a swimmer floats level unless its head or tail reaches the bank, so only rises toward land count then */
      let tg = Math.atan2(gF - gB, 2 * Ls); if (sw0 > .3) tg = Math.atan2(Math.max(0, gF + dep - .9) - Math.max(0, gB + dep - .9), 2 * Ls);
      tg = Math.max(-.42, Math.min(.42, tg)); this.tpS = (this.tpS ?? tg) + (tg - (this.tpS ?? tg)) * Math.min(1, Math.max(0, dt) * 4) }
    this.rlS = (this.rlS || 0) + (((pl ? -pl.f.s : 0) * .05 * mv * lv * lame) - (this.rlS || 0)) * Math.min(1, Math.max(0, dt) * 7);
    j.pelvis.rotation.set(this.rlS + (this.lroll || 0) - this.turnV * .06 + wk * wk * .28 * Math.sin(wt * 1.9 - .6) + (this.sb || 0) * .15+ (this.tgS || 0) * .1, -DH * .35 + (this.tgS || 0) * .2 + .07 * (this.mvS || 0) * Math.sin(this.strideP || 0) * (R.live ?? 2.2) / 2.2, pitch - .04 * run + this.tpS);
    // neck and head
    /* v0.38 (Domas: only the mouth seemed to turn): the head turns as one piece, a quarter of the turn at the skull joint, and in a strike it turns toward the bite point (aimZ) */
    const aw = (st === 'wind' || st === 'bite') && tp ? 1 : 0; this.awS = (this.awS || 0) + (aw - (this.awS || 0)) * Math.min(1, Math.max(0, dt) * 8);
    const look0 = -(a.look || 0) * .85, look = R.sculpt ? look0 + (Math.max(-.9, Math.min(.9, -(this.aimZ || 0))) - look0) * this.awS * .6 : look0, hk = R.sculpt ? [.25, .3, .2, .25] : [.4, .35, .25, 0];
    const nsw = (-.06 * mv * Math.sin(this.strideP || 0) * lv + (this.iL || 0)) * (1 - this.awS) - (this.tgS || 0) * .15;/* v0.40: the neck swings against the hips and looks around when idle */
    j.neck[0].rotation.set(-DH * .1 + (this.hrS || 0) * .3, look * hk[0] - DH * .32 + nsw, -.05 + nz * .45); j.neck[1].rotation.set(0, look * hk[1] - DH * .3, nz * .35); j.neck[2].rotation.set(0, look * hk[2] + shake * .5 - DH * .18, nz * .2);
    j.head.rotation.set(shake * .2 + (this.hrS || 0) * .7, shake * .3 + look * hk[3] + nsw * .5, -.15 + hz - nz * .25 + (hipY - R.hipH) * .15); j.jaw.rotation.z = -Math.min(1.05, jawO) * (R.skull.long ? .75 : R.sculpt ? .68 : .9);/* v0.38: sculpted jaws gape at most ~40 degrees */ this.graze(a, dt, depthAt);/* v0.42 feeding stance */
    // tail: heave with steps, sway after the hips, bend with sim tail angle
    const stepPh = this.feet[0].sw >= 0 ? this.feet[0].sw : this.feet[1].sw >= 0 ? this.feet[1].sw : 0;
    this.tailY += ((hipY - R.hipH) * 1.6 - this.tailY) * Math.min(1, dt * 5);
    const n = j.tail.length, tb = -(a.tb || 0);
    /* v0.37: the wind-up tail raise eases in and out instead of snapping on the bite frame (popchk ep14: 0.6 m tail flick) */ this.tWs = (this.tWs || 0) + ((st === 'wind' ? .03 : 0) - (this.tWs || 0)) * Math.min(1, Math.max(0, dt) * 6);
    this.strideP = (this.strideP || 0) + Math.max(0, dt) * (sp > .2 ? Math.PI * 2 / (2 * (swT + .3)) : .6); if (!this.tl || this.tl.length !== n) this.tl = new Array(n).fill(0);
    j.tail.forEach((g, i) => { const k = i / (n - 1), tgt = tb * 1.1 / n + DH * 1.6 / n * (1 + 1.5 * k) - this.turnV * 1.0 / n * (1 + 2 * k) + Math.sin(this.strideP - i * .45) * (.02 + .06 * k) * Math.min(1, .3 + sp / 2) * (1 + .5 * lv) - (this.tgS || 0) * .05 * (.5 + k) + (1 - mv) * .03 * k * Math.sin((this.simT || 0) * .8 + ph0 - i * .5) * lv, rate = 6 - 4.5 * k;/* v0.40: livelier sway, counter-swing to the thrash, slow idle swish */ this.tl[i] += (tgt - this.tl[i]) * Math.min(1, Math.max(0, dt) * rate); { const cm = (R.tlc ?? 1.1) / n * (1 + k); this.tl[i] = Math.max(-cm, Math.min(cm, this.tl[i])) }/* v0.36: a tail bends at most ~95 degrees in all, never into a loop */ g.rotation.set(0, this.tl[i] + (this.swS || 0) * .14 * (.25 + k) * Math.sin(this.swP * 2.3 - i * .55), (i ? .012 + .012 * (this.wk || 0) + .015 * mv * lv * Math.sin(2 * (this.strideP || 0) - i * .5) : -.05 - R.tail.lift - this.tailY * .12 + .14 * (this.wk || 0) - .4 * (this.hcS || 0)) + this.tWs) });/* v0.40: tail heaves with each step and lifts as a counterweight in the crouch */
    this.tailSkin();
    // arms hang forward, claws down
    /* v0.43d arm life (Domas, ep16: "arms are not moving the entire video"): counter-swing with the stride, tucked up when running, reach and grasp in the strike and grip, flail when hit or staggering, limp when weak */
    { const tN = this.simT || 0, cd = a.cond ?? 100; if (this.pcd != null && cd < this.pcd - 1.5) this.flT = tN; this.pcd = cd;
      const fa = this.flT != null && tN - this.flT < .7 ? 1 - (tN - this.flT) / .7 : 0; this.armF = Math.max(fa, (this.sb || 0) * .8);
      const rk = st === 'wind' ? ease(u) : st === 'bite' ? 1 - .3 * Math.max(0, u - .6) / .4 : st === 'grip' ? 1 - .5 * u : 0; this.armR = (this.armR ?? 0) + (rk - (this.armR ?? 0)) * Math.min(1, Math.max(0, dt) * 10);
      this.armRun = (this.armRun ?? 0) + (run - (this.armRun ?? 0)) * Math.min(1, Math.max(0, dt) * 4) }
    for (const A of j.arms) { A.up.visible = A.lo.visible = A.cl.visible = true; const s0 = V(0, 0, 0); let e0 = V(R.arm[0] * .55, -R.arm[0] * .8, A.s * .05 * Math.min(1, (R.q ?? 1) * 2)), w0 = V(e0.x + R.arm[1] * .8, e0.y - R.arm[1] * .25 + (st === 'wind' ? .15 : 0), A.s * .08 * Math.min(1, (R.q ?? 1) * 2));
      { const a0 = R.arm[0], a1 = R.arm[1], ph = (this.strideP || 0) + (A.s > 0 ? 0 : Math.PI), sw = Math.sin(ph) * (1 - this.armRun * .6) * Math.min(1, sp / 1.5), tk = this.armRun, rr = this.armR, F = this.armF || 0, W = this.wk || 0, tN = this.simT || 0, fl = F * Math.sin(tN * 23 + A.s * 1.7), fl2 = F * Math.sin(tN * 17 + A.s * .9 + 1);
        e0.x += a0 * (.22 * sw - .15 * tk + .3 * rr - .1 * W); e0.y += a0 * (.08 * Math.abs(sw) + .45 * tk + .25 * rr + .35 * fl - .15 * W); e0.z += A.s * a0 * (.12 * rr + .25 * F);
        w0.copy(e0).add(V(a1 * (.8 + .25 * sw - .35 * tk + .45 * rr + .2 * fl2 - .45 * W), a1 * (-.25 + .75 * tk + .55 * rr * (st === 'bite' && u > .25 ? -.6 : 1) + .5 * fl2 - .55 * W), A.s * (.08 * Math.min(1, (R.q ?? 1) * 2) + a1 * (.2 * rr + .4 * F))));
        if (st === 'wind') w0.y += .15 * Math.min(1, (R.q ?? 1) * 2) }
      if (st === 'cwind' || st === 'claw') { /* v0.43 claw swipe: 'cwind' (u 0..1) raises the forearms with the claws high; 'claw' (u 0..1) rakes them down and forward (first 35%), then back to rest; the far arm trails a little */
        const a0 = R.arm[0], a1 = R.arm[1], E = [V(.55 * a0, -.8 * a0, .05), V(.45 * a0, -.3 * a0, .12), V(1.0 * a0, -.25 * a0, .4)], Wd = [V(.8 * a1, -.25 * a1, .03), V(.65 * a1, .6 * a1, .1), V(.75 * a1, -.8 * a1, .3)];
        const uu = Math.max(0, Math.min(1, u - (A.s > 0 ? .06 : 0))), mix3 = (P, k0, k1, t) => P[k0].clone().lerp(P[k1], t), sm = x => x * x * (3 - 2 * x);
        let k0 = 0, k1 = 1, t = sm(uu); if (st === 'claw') { if (uu < .35) { k0 = 1; k1 = 2; t = sm(uu / .35) } else { k0 = 2; k1 = 0; t = sm((uu - .35) / .65) } }
        const ee = mix3(E, k0, k1, t), dw = mix3(Wd, k0, k1, t); e0 = V(ee.x, ee.y, A.s * ee.z * a0 / .4 + A.s * .05); w0 = e0.clone().add(V(dw.x, dw.y, A.s * dw.z)) }
      /* bones do not stretch: the poses above only choose directions, upper arm and forearm keep their resting length (the reach of a bite made the forearm 70% longer). The claw swipe keeps its own drawn path */
      A.fold = Math.max(0, (A.fold || 0) - Math.max(0, dt) * 2.5); const eT = e0.clone().normalize(), fT = w0.clone().sub(e0).normalize(); if (A.fold > 0) { const k = A.fold * A.fold * (3 - 2 * A.fold); eT.lerp(V(-.8, -.55, A.s * .25).normalize(), k); fT.lerp(V(.86, .5, A.s * .1).normalize(), k) }
      poseArm(A, R, eT, fT, Math.max(0, dt) * 14); A.cl.rotation.set(0, 0, -2.2) }
    // legs: hip joint in body space -> two-bone IK to the ankle above the foot
    const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), V(1, 1, 1));
    this._lqs = []; for (let i = 0; i < 2; i++) { let q = loc.find(q => q.f.s === j.legs[i].s);
      if (SW > .001) { const ph = this.swP * 1.15 + (j.legs[i].s > 0 ? 0 : Math.PI), Lr2 = R.leg[0] + R.leg[1], px = R.hipX + .15 + Lr2 * .45 * Math.sin(ph), py = hipY - Lr2 * .85 + Lr2 * .25 * Math.cos(ph);
        const bed = q.y + .25; q = { f: { sw: SW > .5 ? .35 + .3 * Math.cos(ph) : -1 }, x: q.x + (px - q.x) * SW, y: Math.max(bed, q.y + (py - q.y) * SW), z: q.z } }
      this.leg(j.legs[i], q, pelM, sp); this._lqs[i] = q }
    this._lq = { loc, sp }; if (j.sculpt) updateSculpt(this); const c3 = o => o.clone(); this.snap = { nk: j.neck.map(g => c3(g.rotation)), hd: c3(j.head.rotation), pp: c3(j.pelvis.position), pr: c3(j.pelvis.rotation), tl: j.tail.map(g => c3(g.rotation)), bp: c3(j.body.position) };
  }
  /* v0.33 ground: tail and neck bend over the ground (bank or riverbed) instead of going through it */
  ground(depthAt) { const j = this.j, R = this.R, sl = R.tail.L / R.tail.n, n = j.tail.length; let ch = false;
    for (let it = 0; it < (this.downT == null ? 2 : 0); it++) /* v0.39b: a dead body's tail is laid out in poseDown */ for (let i = 0; i < n; i++) { this.root.updateMatrixWorld(true); const g = j.tail[i];
      const tip = i < n - 1 ? j.tail[i + 1].getWorldPosition(V(0, 0, 0)) : V(-sl, 0, 0).applyMatrix4(g.matrixWorld), r = (i < n - 1 ? j.tail[i + 1].userData.r : R.tail.r1) || .15;
      const gy = -depthAt(tip.x, tip.z) + r * .9 + .04 + (R.tail.fin ? .15 : 0);/* v0.51: the lower edge of the paddle */ if (tip.y < gy) { const ang = Math.min(.6, Math.atan((gy - tip.y) / sl) * 1.05);
        if (this.downT == null) g.rotation.z -= ang; else { /* v0.39b: a rolled (dead) body's local z is no longer the pitch axis; lift the segment about the world axis (segment x up), or the tail curls under the body (ep14: dead T. rex had no visible tail) */
          const o = g.getWorldPosition(V(0, 0, 0)), d = tip.clone().sub(o), ax = d.clone().cross(V(0, 1, 0)); if (ax.lengthSq() > 1e-8) { ax.normalize().applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()).invert()); g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax, ang)) } } ch = true } }
    { this.root.updateMatrixWorld(true); const K = R.skull, hp = V(K.l * .6, -K.h * .55, 0).applyMatrix4(j.head.matrixWorld), n0 = j.neck[0].getWorldPosition(V(0, 0, 0)), gy = -depthAt(hp.x, hp.z) + .05;
      if (hp.y < gy) { const L = Math.max(1, Math.hypot(hp.x - n0.x, hp.z - n0.z)), d = Math.min(.7, Math.atan((gy - hp.y) / L) * 1.1); j.neck[0].rotation.z += d * .6; j.neck[1].rotation.z += d * .4; ch = true } }
    /* arms: if a hand would touch the ground (a sagging, dying animal), fold it up against the chest */
    for (const A of j.arms) { if (!A.cl.visible) continue; this.root.updateMatrixWorld(true); const c = A.cl.getWorldPosition(V(0, 0, 0)), el = A.lo.getWorldPosition(V(0, 0, 0)); if (Math.min(c.y + depthAt(c.x, c.z), el.y + depthAt(el.x, el.z)) < .25) {
      A.fold = Math.min(1, (A.fold || 0) + .12); poseArm(A, R, V(-.8, -.55, A.s * .25), V(.86, .5, A.s * .1), .16); A.cl.rotation.set(0, 0, -1.2); ch = true/* v0.42: refresh the sculpted fingers after a fold */ } }
    if (ch) this.tailSkin() }
  /* v0.33 tilt: extra body pitch (+ nose up) used by the ground pass; feet stay planted */
  tilt(dp) { if (!this._lq || !dp) return; const j = this.j; j.pelvis.rotation.z += dp;
    const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), V(1, 1, 1)), { loc, sp } = this._lq;
    for (let i = 0; i < 2; i++) this.leg(j.legs[i], (this._lqs && this._lqs[i]) || loc.find(q => q.f.s === j.legs[i].s), pelM, sp); this.tailSkin() }
  /* v0.34: tail weapons: swing the tail so its end (club or spikes) arrives at world point T */
  aimTail(T, w, ji) { const j = this.j, R = this.R, n = j.tail.length, sl = R.tail.L / R.tail.n, tip = () => { this.root.updateMatrixWorld(true); return ji != null && ji < n ? j.tail[ji].getWorldPosition(VQ()) : VQ(-sl * .6, 0, 0).applyMatrix4(j.tail[n - 1].matrixWorld) };
    const wy = [.45, .3, .25], wz = [.6, .4];
    for (let it = 0; it < 4; it++) { const b = j.tail[0].getWorldPosition(VQ()), p = tip(), lp = this.root.worldToLocal(p.clone()), lt = this.root.worldToLocal(T.clone()), lb = this.root.worldToLocal(b.clone());
      let d = Math.atan2(lt.z - lb.z, -(lt.x - lb.x)) - Math.atan2(lp.z - lb.z, -(lp.x - lb.x)); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const hz = Math.hypot(lt.x - lb.x, lt.z - lb.z) || 1, dz = Math.atan2(lt.y - lb.y, hz) - Math.atan2(lp.y - lb.y, Math.hypot(lp.x - lb.x, lp.z - lb.z) || 1);
      wy.forEach((k, i) => j.tail[i].rotation.y += d * k * w); wz.forEach((k, i) => j.tail[i].rotation.z -= dz * k * w) }
    this.tailSkin(); return tip() }
  /* aim: bend the neck down and slide the body (feet stay planted) so the jaw tip lands on world point T; w = 0..1 blend */
  aim(T, w) {
    const j = this.j, R = this.R, K = R.skull; if (!this._lq || !(w > 0)) { this.bxS = 0; return null }
    const jawP = () => { this.root.updateMatrixWorld(true); return V(K.l * .95, -K.h * .15, 0).applyMatrix4(j.head.matrixWorld) };
    const bn = j.neck.map(g => g.rotation.z), bh = j.head.rotation.z, bp = j.pelvis.rotation.z, by = j.pelvis.position.y, kk = [.3, .25, .15];
    const setX = x => { j.neck.forEach((g, i) => g.rotation.z = bn[i] - x * (kk[i] ?? .15)); j.head.rotation.z = bh + x * .05; j.pelvis.rotation.z = bp - x * .32; j.pelvis.position.y = by - Math.min(1, x / 1.5) * R.hipH * .2 };
    let x0 = 0, y0 = jawP().y - T.y, xt = 0;
    if (Math.abs(y0) > .05) { let x1 = y0 > 0 ? .7 : -.2; setX(x1); let y1 = jawP().y - T.y;
      for (let it = 0; it < 5 && Math.abs(y1) > .04; it++) { const d = y1 - y0, x2 = Math.max(-.3, Math.min(2.4, Math.abs(d) > 1e-4 ? x1 - y1 * (x1 - x0) / d : x1 + .3)); x0 = x1; y0 = y1; x1 = x2; setX(x1); y1 = jawP().y - T.y }
      xt = x1 * w }
    /* v0.37b (ep14 popchk: a held bite flipped the head 0.35 m between two neck solutions every frame): the neck bend moves at most aimV rad a frame */
    this.bxS = this.bxS == null ? xt : this.bxS + Math.max(-(R.aimV ?? .08), Math.min(R.aimV ?? .08, xt - this.bxS)); setX(this.bxS);
    const J = jawP(), lt = this.root.worldToLocal(T.clone()), lj = this.root.worldToLocal(J.clone());
    let dx = (lt.x - lj.x) * w, dz = (lt.z - lj.z) * w; const L = Math.hypot(dx, dz), mx = 3.2; if (L > mx) { dx *= mx / L; dz *= mx / L }
    /* the body slides up to .9 m over planted feet; any more and the whole animal steps in, so the legs never stretch */
    const Lb = Math.hypot(dx, dz), kb = Lb > .9 * Math.max(.25, R.q ?? 1) ? .9 * Math.max(.25, R.q ?? 1) / Lb : 1; j.body.position.x += dx * kb; j.body.position.z += dz * kb;
    if (kb < 1) { const rv = V(dx * (1 - kb), 0, dz * (1 - kb)).applyQuaternion(this.root.quaternion); this.root.position.x += rv.x; this.root.position.z += rv.z }
    const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), V(1, 1, 1)), { loc, sp } = this._lq;
    for (let i = 0; i < 2; i++) this.leg(j.legs[i], loc.find(q => q.f.s === j.legs[i].s), pelM, sp);
    this.tailSkin(); return jawP();
  }
  /* lay the tail chain along the ground behind the hips (w 0..1) */
  layTail(e) { const R = this.R, j = this.j; const Q = THREE.Quaternion, sl = R.tail.L / R.tail.n, n = j.tail.length, gy0 = this.root.getWorldPosition(V(0, 0, 0)).y, w = e;
        for (let i = 0; i < n; i++) { this.root.updateMatrixWorld(true); const g = j.tail[i], o = g.getWorldPosition(V(0, 0, 0)), tip = i < n - 1 ? j.tail[i + 1].getWorldPosition(V(0, 0, 0)) : V(-sl, 0, 0).applyMatrix4(g.matrixWorld);
          const d = tip.clone().sub(o), L = d.length(); if (L < 1e-4) continue; const hz = V(d.x, 0, d.z); if (hz.lengthSq() < 1e-6) continue; hz.normalize();
          const r = (i < n - 1 ? j.tail[i + 1].userData.r : R.tail.r1) || .15, ty = Math.max(gy0 + r * .9, o.y - L * .6), dy = Math.max(-L * .95, Math.min(L * .3, ty - o.y));
          const want = hz.multiplyScalar(Math.sqrt(L * L - dy * dy)).add(V(0, dy, 0)).normalize(), qw = new Q().setFromUnitVectors(d.normalize(), want), gq = g.getWorldQuaternion(new Q());
          const ql = gq.clone().invert().multiply(qw).multiply(gq); g.quaternion.multiply(new Q().slerp(ql, w)) } }
  leg(L, q, pelM, sp) {
    const R = this.R, [l1, l2, l3, l4] = R.leg, [r1, r2, r3] = R.legR;
    const H = V(.12 * (R.q ?? 1), -.25 * l1, L.s * R.hipW).applyMatrix4(pelM), bp = this.j.body.position; q = { f: q.f, x: q.x - bp.x, y: q.y, z: q.z - bp.z };
    const lift = q.f.sw >= 0 ? Math.sin(Math.PI * Math.min(1, q.f.sw)) : 0;
    // metatarsus angle: ~62 deg below horizontal pointing forward in stance; steeper at push-off; folds back in swing
    const push = q.f.sw < 0 ? Math.max(0, (H.x - q.x) / (l1 * 1.3)) : 0, mAng = (62 + 18 * Math.min(1, push) + 35 * lift) * Math.PI / 180;
    const toeBase = V(q.x, q.y + .08 * (R.q ?? 1), q.z); const A = V(toeBase.x - Math.cos(mAng) * l3, toeBase.y + Math.sin(mAng) * l3, q.z);
    // two-bone IK in the leg plane (x forward, y up), knee bends forward
    let dx = A.x - H.x, dy = A.y - H.y; let dz = A.z - H.z; let d = Math.hypot(dx, dy); const maxd = (l1 + l2) * .995, d3 = Math.hypot(dx, dy, dz); if (d3 > maxd) { const k = maxd / d3, ox = A.x, oy = A.y, oz = A.z; dx *= k; dy *= k; dz *= k; d = Math.hypot(dx, dy); A.set(H.x + dx, H.y + dy, H.z + dz); toeBase.x += A.x - ox; toeBase.y += A.y - oy; toeBase.z += A.z - oz; this.strM = Math.max(this.strM || 0, Math.hypot(A.x - ox, A.y - oy, A.z - oz)) }/* v0.35 (Domas: legs stretch): out of reach, the whole foot comes off the ground toward the hip; no bone is ever longer than it is */
    const a0 = Math.atan2(dy, dx), ca = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), ang = a0 + Math.acos(ca);
    const Kp = V(H.x + Math.cos(ang) * l1, H.y + Math.sin(ang) * l1, H.z + dz * .5);
    place(L.thigh, H, Kp, r1, r1 * .72); place(L.shin, Kp, A, r2, r2 * .7); place(L.meta, A, toeBase, r3, r3 * .8);
    L.knee.position.copy(Kp); L.ank.position.copy(A);
    muscle(L.thighM, H, Kp, .4, .62, r1 * 1.55, r1 * 1.35); muscle(L.calfM, Kp, A, .3, .42, r2 * 1.35, r2 * 1.2);
    // toes: spread flat in stance, curl together in swing
    const curl = lift * .45; for (let t = 0; t < 3; t++) { const spread = (t - 1) * (.42 - .3 * curl), tl = l4 * (t === 1 ? 1 : .8), dir = V(Math.cos(spread) * Math.cos(curl * 1.1), -Math.sin(curl * 1.1), Math.sin(spread) * L.s * 0 + Math.sin(spread));
      const sk = L.sk && (t - 1) === -L.s; if (sk) dir.set(.62, .7, -L.s * .3).normalize();/* v0.51: the inner toe is held off the ground and carries the sickle claw */ const tip = toeBase.clone().addScaledVector(dir, sk ? tl * .55 : tl); if (!lift && !sk) tip.y = Math.max(tip.y, q.y + .02); place(L.toes[t], toeBase, tip, r3 * .55, r3 * .3); L.claw[t].position.copy(tip); L.claw[t].quaternion.setFromUnitVectors(UP, dir) }
    if (L.sk) { const it = L.s > 0 ? 0 : 2, p = L.claw[it].position; L.claw[it].visible = false; const d = V(.82, -.5, 0).normalize(); L.sk.quaternion.setFromUnitVectors(UP, d); L.sk.position.copy(p).addScaledVector(d, R.sickle * .38) }
  }
  bodySkin() { const S = this.j.bodySkin; if (!S) return; this.root.updateMatrixWorld(true); const SL = S.LL || S.L, inv = this.root.matrixWorld.clone().invert(), P = SL.map(q => V().setFromMatrixPosition(q.g.matrixWorld).applyMatrix4(inv));
    const curve = new THREE.CatmullRomCurve3(P, false, 'centripetal'), pos = S.m.geometry.attributes.position.array, col = S.m.geometry.attributes.color.array, n = SL.length;
    for (let i = 0; i < S.N; i++) { const u = i / (S.N - 1), f = u * (n - 1), i0 = Math.min(n - 2, Math.floor(f)), t = f - i0, e = t * t * (3 - 2 * t), ry = SL[i0].ry + (SL[i0 + 1].ry - SL[i0].ry) * e, rz = SL[i0].rz + (SL[i0 + 1].rz - SL[i0].rz) * e;
      const p = S.LL ? curve.getPoint(u) : curve.getPointAt(u), tg = S.LL ? curve.getTangent(u) : curve.getTangentAt(u)/* v0.41: radii are interpolated per node, so the oneSkin loft places rings per node too (arc-length rings shifted the radii ~0.5 m) */, side = V(0, 1, 0).cross(tg).normalize(), up = tg.clone().cross(side).normalize();
      for (let k = 0; k < S.rs; k++) { const a = k / S.rs * Math.PI * 2, cy = Math.cos(a), cz = Math.sin(a), yy = cy < 0 ? cy * (1 + .06 * -cy) : cy; const o = (i * S.rs + k) * 3;
        pos[o] = p.x + up.x * yy * ry + side.x * cz * rz; pos[o + 1] = p.y + up.y * yy * ry + side.y * cz * rz; pos[o + 2] = p.z + up.z * yy * ry + side.z * cz * rz; const fcol = (cy > 0 ? 1 - .24 * cy : 1) * skinPat(this.R, p.x, a, cy); col[o] = col[o + 1] = col[o + 2] = fcol } }
    const g = S.m.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); if (this.j.sculpt) updateSculpt(this); if (this.j.sq) updateQ(this); if (this.j.ank) updateAnk(this) }
  /* v0.42 a.graze (0..1, eased by the engine): feeding stance. The neck and head lower until the mouth reaches the plants, the jaw chews slowly,
     the head sways and tugs as it crops. Bipeds also tip the body forward over the hips. Blends out as graze -> 0. */
  graze(a, dt, depthAt) { const gT = Math.max(0, Math.min(1, a.graze || 0)); this.gzS = (this.gzS ?? 0) + (gT - (this.gzS ?? 0)) * Math.min(1, Math.max(0, dt) * 4); const gz = this.gzS; if (gz < .002 || a.down) return 0;
    const j = this.j, R = this.R, K = R.skull, t = this.simT || 0, ph = (this.root.id * 1.7) % 6.28, e = gz * gz * (3 - 2 * gz), n0 = j.neck[0], nn = j.neck.length;
    const Q = !!R.quad; if (!Q && j.pelvis) { j.pelvis.rotation.z -= .38 * e; j.pelvis.position.y -= R.hipH * .16 * e; j.pelvis.updateMatrixWorld(true) }
    const tug = Math.sin(t * 3.1 + ph) * .05 + Math.sin(t * 1.3 + ph * 2) * .03, sway = Math.sin(t * .7 + ph) * .22 + Math.sin(t * 1.9 + ph) * .05;
    for (let i = 0; i < nn; i++) { const g = j.neck[i]; g.rotation.z -= e * (Q ? (i ? .25 : .45) : .12); g.rotation.y += e * sway * (Q ? .5 : .5 / nn) }
    j.head.rotation.z -= e * ((Q ? .12 : .05) + tug); j.head.rotation.y += e * sway * .3;
    const mouth = () => { this.root.updateMatrixWorld(true); return V(K.l * .92, -K.h * .3, 0).applyMatrix4(j.head.matrixWorld) };
    for (let it = 0; it < 3; it++) { const m = mouth(), gy = (depthAt ? -depthAt(m.x, m.z) : 0) + .06 + (.04 + tug * .5) * gz, N = n0.getWorldPosition(V()), d = m.y - gy, Lh = Math.max(.3, Math.hypot(m.x - N.x, m.z - N.z, m.y - N.y));
      const da = Math.asin(Math.max(-.9, Math.min(.9, d / Lh))) * e; if (Math.abs(da) < .003) break; if (Q) { const nd = Math.max(-1.5, n0.rotation.z - da * .85); j.head.rotation.z -= da - (n0.rotation.z - nd) > 0 ? Math.min(.5, da - (n0.rotation.z - nd)) : 0; n0.rotation.z = nd } else { /* bipeds: spread the bend along the neck, each joint capped, the head takes the rest */ let left = da * .95; for (const g of j.neck) { const c = Math.max(-.5, Math.min(left, .42)); g.rotation.z -= c; left -= c } j.head.rotation.z -= Math.max(-.3, Math.min(.25, left + da * .05)) } }
    const chew = Math.max(0, Math.sin(t * 5.2 + ph)); j.jaw.rotation.z = Math.min(j.jaw.rotation.z, -e * (.06 + .16 * chew) * (R.quad ? 1 : .8));
    return gz }
  tailSkin() { this.bodySkin(); const j = this.j, S = j.tailSkin; if (!S) return; const R = this.R, TL = R.tail, sl = TL.L / TL.n; this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert();
    const P = [], Q = [], rad = []; const tmp = V(), q = new THREE.Quaternion(), sc = V();
    j.tail.forEach((g, i) => { const M4 = g.matrixWorld.clone().premultiply(inv); M4.decompose(tmp, q, sc); P.push(tmp.clone()); Q.push(q.clone()); rad.push(g.userData.r * (i === 0 ? 1.08 : 1)) });
    { const last = j.tail[j.tail.length - 1], M4 = last.matrixWorld.clone().premultiply(inv), e = V(-sl, 0, 0).applyMatrix4(M4); M4.decompose(tmp, q, sc); P.push(e); Q.push(q.clone()); rad.push(TL.r1 * .5) }
    // start ring sits inside the hips so the join is hidden
    const pos = S.m.geometry.attributes.position.array, col = S.m.geometry.attributes.color.array, deep = (TL.fin || TL.flat) ? .95 : 1, wide = (TL.fin || TL.flat) ? .7 : 1;
    for (let i = 0; i < S.n; i++) { const r = rad[i]; for (let k = 0; k < S.rs; k++) { const a = k / S.rs * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); const off = V(0, y * r * deep, z * r * wide).applyQuaternion(Q[i]); const o = (i * S.rs + k) * 3; pos[o] = P[i].x + off.x; pos[o + 1] = P[i].y + off.y; pos[o + 2] = P[i].z + off.z; const f = (y > 0 ? 1 - .22 * y : 1) * skinPat(R, P[i].x, a, y); col[o] = col[o + 1] = col[o + 2] = f } }
    S.m.geometry.attributes.position.needsUpdate = true; S.m.geometry.attributes.color.needsUpdate = true; S.m.geometry.computeVertexNormals(); S.m.geometry.computeBoundingSphere() }
  poseDown(a, k = 1) { // collapse: legs buckle and hips drop, then it rolls onto its side
    for (const A of this.j.arms) for (const o of [A.up, A.lo, A.cl]) o.visible = this.slowDie ? true : k < .5;
    const R = this.R, j = this.j, SL = this.slowDie;
    if (SL) { /* v0.33 (Domas: it sank into the ground): one continuous topple onto its side, back to the camera; the legs stay straight-ish and swing out, no sitting down on folded legs */
      const t = Math.min(1, k / .8), e = t < .25 ? .35 * ease(t / .25) * .4 : .14 + .86 * ease((t - .25) / .75), rs = this.rollS || 1, roll = (this.rollMax || 1.15) * e * rs, S = this.snap, b = 1 - ease(Math.min(1, k / .2));
      j.body.position.set(0, 0, 0); const hy = R.hipH * (1 - .08 * Math.min(1, t * 4)) * Math.cos(roll) + R.hipW * 1.25 * Math.sin(Math.abs(roll)); j.pelvis.position.set(R.hipX, hy, 0); j.pelvis.rotation.set(roll, 0, .04 - .1 * e);
      j.neck.forEach((g, i) => g.rotation.set(0, -.12 * e * rs, -.1 - .18 * e)); j.head.rotation.set(-(this.hdR ?? .75) * roll, 0, -.12 - .1 * e); j.neck[2].rotation.x = -(this.hdR ?? .75) * .47 * roll;/* the head turns its face up, so the jaw and eye stay visible */ j.jaw.rotation.z = -(this.jwO ?? .3) * e - .1;
      j.tail.forEach((g, i) => g.rotation.set(0, .04 * e, i ? -.01 * e : -.08 * e));
      if (b > 0 && S) { const mr = (o, q) => { o.x += (q.x - o.x) * b; o.y += (q.y - o.y) * b; o.z += (q.z - o.z) * b }; j.neck.forEach((g, i) => S.nk[i] && mr(g.rotation, S.nk[i])); mr(j.head.rotation, S.hd); j.tail.forEach((g, i) => S.tl[i] && mr(g.rotation, S.tl[i])); mr(j.pelvis.position, S.pp); mr(j.pelvis.rotation, S.pr); mr(j.body.position, S.bp) }
      this.downE = e;
      /* v0.39b (ep14: dead T. rex had no visible tail): once the body rolls, the tail chain rolls with it and points into the ground; lay each segment back out
         along the ground behind the hips (heading kept, sloping down to rest at tail height) */
      this.layTail(e);
      for (const A of j.arms) { poseArm(A, R, V(.5, -.75, A.s * .25), V(.75, -.3, A.s * .05), .08) }
    } else {
    const e1 = ease(Math.min(1, k / .55)), e2 = ease(Math.max(0, (k - .3) / .7)); j.body.position.set(0, 0, 0); j.pelvis.position.set(R.hipX, R.hipH * (1 - .45 * e1 - .25 * e2), 0); j.pelvis.rotation.set(1.35 * e2 * (this.rollS || 1), 0, .05 + .12 * e1 * (1 - e2));
    j.neck.forEach(g => g.rotation.set(0, -.15 * e2, -.1 - .25 * e1 * (1 - e2))); j.head.rotation.set(0, 0, -.1 - .2 * e1 * (1 - e2)); j.jaw.rotation.z = -.25 - .3 * (1 - e2) * e1; j.tail.forEach((g, i) => g.rotation.set(0, .05 * e2, i ? 0 : -.1 + .08 * e1 * (1 - e2))) }
    this.tailSkin();
    const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), V(1, 1, 1));
    
    for (const L of j.legs) { const H = V(.12 * (R.q ?? 1), -.25 * R.leg[0], L.s * R.hipW).applyMatrix4(pelM), pq = new THREE.Quaternion().setFromEuler(SL ? new THREE.Euler(Math.sign(j.pelvis.rotation.x) * Math.min(1.4, Math.abs(j.pelvis.rotation.x)), j.pelvis.rotation.y, j.pelvis.rotation.z) : j.pelvis.rotation), sp2 = SL ? (this.downE || 0) : 1;/* v0.44: a lying body's legs splay at most ~80 deg from vertical, so the top leg drapes instead of pointing at the sky */
      const K = H.clone().add(V(R.leg[0] * (.15 + .35 * sp2), -R.leg[0] * (.95 - .13 * sp2), L.s * (.08 + .3 * sp2) * (R.q ?? 1)).applyQuaternion(pq)), A = K.clone().add(V(-R.leg[1] * (.1 + .15 * sp2), -R.leg[1] * .95, L.s * .15 * sp2 * (R.q ?? 1)).applyQuaternion(pq)), T = A.clone().add(V(R.leg[2] * .55, -R.leg[2] * .8, 0).applyQuaternion(pq));
      /* v0.33: while it tips over, the feet stay on the ground and slide out to the lying pose; the knees bend (two-bone IK) instead of the legs shortening */
      if (SL && this._lq) { const pl = this._lq.loc.find(q => q.f.s === L.s); if (pl) { const w = ease(Math.min(1, sp2 * 1.15)); const rs2 = this.rollS || 1, up = L.s * rs2 > 0, LL = R.leg[0] + R.leg[1] + R.leg[2], gx = R.hipX + (up ? .4 : -.2) * LL, gz = -rs2 * (R.hipW * .6 + LL * (up ? .92 : .85));/* v0.44: legs further out so a body lying belly to the camera shows them stretched, not folded under */ /* stiff legs straight out from the belly, sprawled one forward and one back */ /* lying: both feet rest on the ground out from the belly, upper leg over the lower */
        const fq = { f: { sw: -1 }, x: pl.x + (gx - pl.x) * w, y: (up ? .35 : .12) * (R.q ?? 1) * w, z: pl.z + (gz - pl.z) * w }; this.leg(L, fq, pelM, 0);
        /* v0.44 (fresh review, giga vs spino: a bled-out body read as crouching on folded legs): once it has rolled, the legs relax straight out of the hips in the pelvis frame instead of keeping the standing IK's foot-under-ankle pose */
        const fl = ease(Math.max(0, Math.min(1, (sp2 - .35) / .5))); if (fl <= 0) continue;
        K.lerpVectors(L.knee.position, K, fl); A.lerpVectors(L.ank.position, A, fl); T.lerpVectors(V(fq.x, fq.y + .08 * (R.q ?? 1), fq.z), T, fl) } }
      place(L.thigh, H, K, R.legR[0], R.legR[0] * .72); place(L.shin, K, A, R.legR[1], R.legR[1] * .7); place(L.meta, A, T, R.legR[2], R.legR[2] * .8); L.knee.position.copy(K); L.ank.position.copy(A); muscle(L.thighM, H, K, .42, .58, R.legR[0] * 1.55, R.legR[0] * 1.35); muscle(L.calfM, K, A, .3, .42, R.legR[1] * 1.35, R.legR[1] * 1.2);
      if (L.sk) { const d = V(.82, -.5, 0).normalize().applyQuaternion(pq); L.sk.quaternion.setFromUnitVectors(V(0, 1, 0), d); L.sk.position.copy(T).add(V(R.leg[3] * .3, R.leg[3] * .3, -L.s * R.leg[3] * .15).applyQuaternion(pq)).addScaledVector(d, R.sickle * .38) }/* v0.51: the sickle claw stays on the foot of a dead animal */
      for (let t = 0; t < 3; t++) { const spr = (t - 1) * .42, dir = V(Math.cos(spr), -.25, Math.sin(spr)).normalize().applyQuaternion(pq), tip = T.clone().addScaledVector(dir, R.leg[3] * (t === 1 ? 1 : .8));/* v0.37: scaled; v0.44: toes fan like the standing foot and the claws point along them (no loose claws on a dead sculpted foot) */ place(L.toes[t], T, tip, R.legR[2] * .55, R.legR[2] * .3); L.claw[t].position.copy(tip); L.claw[t].quaternion.setFromUnitVectors(V(0, 1, 0), dir) } }
  }
}

/* ================= v0.34 four-legged rig (Domas 15 Dec: bring every model up to the ep11 lessons) =================
   Stegosaurus, Ankylosaurus, Triceratops, Deinosuchus. Same rules as the theropods: lofted muscular body, every foot
   planted on the ground with two-bone IK (hind knee forward, front elbow back, crocodile limbs sprawled out), the trunk
   pitches with the ground under the hind and front feet, tail weapons follow the sim's tail angle, a slow topple onto
   the side when it dies. Units metres, +x forward, +y up, +z right. */
const QC = { eye: 0xffe14a, mouth: 0x9c2a24, teeth: 0xf4efe0, claw: 0x2a2418 };
export const RIGQ = {
  /* v0.51 Stegosaurus ungulatus, 7 m: hind legs far longer than the front, head carried ~1 m up, tail well off the ground. bd = body outline [x, top, bottom,
     half width], nk = neck sections [up, down, half width], pl = plates [x, height, width], spk = tail spike length. Sources: docs/model-accuracy.md */
  stego: { quad: 1, sculptQ: 'stego', hide: 'mosaic', hideL: 1.12, atk: 'tail', len: 7, hipX: -.5, hipH: 2.05, hipW: .42, shX: 1.35, shH: 1.2, shW: .36,
    hl: [1.02, .64, .24, .2], hr: [.27, .17, .15], fl: [.5, .45, .2, .14], fr: [.19, .14, .125], toes: [3, 2], thK: 1.35, swing: .42, stepH: .18,
    body: [[-.9, 2.05, .58, .5], [-.2, 2.2, .7, .6], [.5, 1.98, .64, .56], [1.2, 1.5, .5, .46], [1.6, 1.22, .38, .34]],
    bd: [[-1.05, 2.42, 1.72, .27], [-.6, 2.62, 1.4, .46], [-.05, 2.66, 1.05, .62], [.5, 2.46, .86, .67], [1.0, 2.08, .76, .57], [1.42, 1.72, .78, .4]], nk: [[.25, .27, .18], [.15, .16, .115]],
    neck: [[1.78, 1.24], [2.2, 1.2], [2.6, 1.16]], neckR: [.3, .22, .15], skull: { l: .5, h: .22, w: .2, snoutH: .14, snoutW: .12, beak: 1 }, jawL: .36,
    tail: { n: 10, L: 2.9, r0: .4, r1: .07, lift: .08, spikes: .6 }, tw: [1.0, .72], plates: { n: 17, h: .62 }, spk: .78,
    pl: [[2.3, .15, .16], [2.02, .2, .22], [1.74, .27, .29], [1.45, .35, .36], [1.13, .44, .43], [.8, .54, .5], [.45, .63, .56], [.08, .71, .6], [-.3, .77, .63], [-.68, .8, .64], [-1.06, .74, .6], [-1.42, .63, .53], [-1.76, .51, .45], [-2.08, .4, .37], [-2.38, .3, .29], [-2.66, .22, .22], [-2.9, .16, .17]],
    col: { ...QC, b: 0x7a8a4a, d: 0x4e5a2e, l: 0xa8b874, belly: 0xd0d0a0, mark: 0x3e4a22, plate: 0x8a5230, plate2: 0xd08a4e, beak: 0x3a3020, horn: 0xeee8d0 } },
  anky: { quad: 1, skin: 'ank', atk: 'tail', oneSkin: 1, capLeg: 1, len: 7, hipX: -.2, hipH: 1.15, hipW: .62, shX: 1.5, shH: 1.0, shW: .55,/* v0.41: body moved .2 m forward and tail 2.75 m so head and club sit on the sim boxes */
    hl: [.48, .42, .2, .16], hr: [.26, .2, .15], fl: [.4, .36, .16, .13], fr: [.2, .16, .13], swing: .45, stepH: .14,
    body: [[-.7, 1.25, .45, .85], [0, 1.36, .52, 1.12], [.8, 1.34, .52, 1.1], [1.45, 1.15, .45, .85], [1.8, 1.0, .36, .58]],
    neck: [[2.05, .95], [2.3, .9]], neckR: [.36, .32], skull: { l: .6, h: .33, w: .69, snoutH: .22, snoutW: .36, beak: 1, ank: 1 }, jawL: .41,/* v0.52: skull wider than long (largest known 64.5 x 74.5 cm, Carpenter 2004) */
    tail: { n: 10, L: 2.75, r0: .42, r1: .1, lift: .04, club: .6, stiff: 1 }, osteo: 1,
    col: { ...QC, b: 0x5f7a8c, d: 0x3f5566, l: 0x8eaabb, belly: 0xb4c2bc, mark: 0x4a6272, plate: 0xebe4cc, plate2: 0x8a9eae, beak: 0x24303a, horn: 0xebe4cc } },
  /* v0.51 Triceratops horridus, 8.5 m: skull with frill ~2.3 m, over a quarter of the animal; head held nose-down; three hooves in front, four behind */
  trike: { quad: 1, sculptQ: 'trike', hide: 'mosaic', hideL: 1.1, atk: 'gore', len: 8.5, hipX: -.6, hipH: 1.75, hipW: .52, shX: 1.4, shH: 1.5, shW: .52, hdP: -.38,
    hl: [.76, .56, .3, .2], hr: [.36, .25, .21], fl: [.57, .51, .25, .16], fr: [.27, .2, .18], toes: [4, 3], thK: 1.3, gsl: 1.6, swing: .42, stepH: .2,
    body: [[-1.1, 1.82, .68, .6], [-.3, 1.9, .8, .78], [.6, 1.84, .8, .8], [1.4, 1.62, .68, .62], [1.85, 1.45, .55, .5]],
    bd: [[-1.35, 2.2, 1.3, .36], [-.85, 2.5, 1.05, .66], [-.25, 2.66, .8, .9], [.45, 2.64, .7, .98], [1.1, 2.48, .74, .86], [1.6, 2.26, .84, .64]], nk: [[.56, .55, .46], [.5, .46, .42]],
    neck: [[1.95, 1.62], [2.25, 1.6], [2.5, 1.6]], neckR: [.5, .46, .44], skull: { l: 1.6, h: .7, w: .55, snoutH: .48, snoutW: .34, beak: 1, trike: 1 }, jawL: .9,
    tail: { n: 10, L: 2.5, r0: .46, r1: .07, lift: -.12 }, tw: [1.02, .8],
    col: { ...QC, b: 0xa8743e, d: 0x6e4826, l: 0xcf9c5c, belly: 0xdcc095, mark: 0x8a4a22, frill: 0xb98646, frillM: 0x7a3a24, frillR: 0xe6cf94, horn: 0xe9dfc4, beak: 0x4a3c26 } },
  /* v0.51 Deinosuchus riograndensis, 10 m: broad snout with a swollen tip, belly near the ground, heavy domed scutes, deep flat tail about half the length */
  deino: { quad: 1, sculptQ: 'deino', hideL: 1.15, atk: 'bite', sprawl: 1, swim: 1, len: 10, hipX: -.35, hipH: .74, hipW: .46, shX: 1.7, shH: .68, shW: .46,
    hl: [.55, .5, .22, .22], hr: [.2, .15, .1], fl: [.42, .38, .16, .16], fr: [.16, .12, .085], toes: [4, 5], swing: .45, stepH: .14,
    body: [[-.75, .8, .4, .5], [0, .8, .5, .74], [.7, .8, .5, .78], [1.4, .78, .44, .7], [2.0, .76, .36, .5]],
    bd: [[-.85, 1.18, .42, .38], [-.35, 1.24, .3, .6], [.25, 1.28, .22, .78], [.95, 1.27, .2, .8], [1.55, 1.2, .24, .66], [2.0, 1.12, .34, .5]], nk: [[.32, .36, .42], [.28, .28, .38]],
    neck: [[2.35, .76], [2.62, .74], [2.82, .72]], neckR: [.34, .32, .3], skull: { l: 1.6, h: .4, w: .92, snoutH: .26, snoutW: .6, croc: 1 }, jawL: 1.45,
    tail: { n: 12, L: 4.7, r0: .42, r1: .1, lift: -.03, flat: 1, scutes: 1 }, tw: [.92, .74], scutes: 1,
    col: { ...QC, b: 0x5a6446, d: 0x343c26, l: 0x7a8a5a, belly: 0xc8c8a0, mark: 0x2a3420, plate: 0x3a4a2c, mouth: 0xb8584a, horn: 0xd8d0b0 } }
};
const VQ = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* two-bone IK: hip H to end A with bone lengths l1, l2; the knee bends toward pole (world/body vector) */
function ik2(H, A, l1, l2, pole) {
  const d = A.clone().sub(H); let L = d.length(); const mx = (l1 + l2) * .995;
  if (L > mx) { d.multiplyScalar(mx / L); A.copy(H).add(d); L = mx } if (L < 1e-4) L = 1e-4;
  const dir = d.clone().multiplyScalar(1 / L), a = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))); if (p.lengthSq() < 1e-8) p.set(1, 0, 0); p.normalize();
  return H.clone().addScaledVector(dir, a).addScaledVector(p, h) }
function buildQ(key) {
  const R = RIG[key], C = R.col, M = { b: mat(C.b), d: mat(C.d), l: mat(C.l), belly: mat(C.belly), mark: mat(C.mark), claw: mat(C.claw), eye: mat(C.eye), mouth: mat(C.mouth), teeth: mat(C.teeth), horn: mat(C.horn || C.l), plate: mat(C.plate || C.d), plate2: mat(C.plate2 || C.l), beak: mat(C.beak || C.d) };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const j = { root, body, M, R, arms: [] };
  const pelvis = new THREE.Group(); pelvis.position.set(R.hipX, R.hipH, 0); body.add(pelvis); j.pelvis = pelvis;
  const loc = (x, y) => [x - R.hipX, y - R.hipH];
  /* body loft nodes in pelvis space */
  const BL = R.body.map(([x, y, ry, rz]) => { const g = new THREE.Group(); const [lx, ly] = loc(x, y); g.position.set(lx, ly, 0); pelvis.add(g); return { g, ry, rz } });
  /* belly and flank muscle masses under the loft (they show where the skin is thin) */
  for (const s of [-1, 1]) { const [hx, hy] = loc(R.hipX, R.hipH); pelvis.put(blob(M.b, R.hl[0] * .55, R.hl[0] * .5, R.hipW * .55)).position.set(hx + .05, hy - R.hl[0] * .1, s * R.hipW * .85);
    const [sx, sy] = loc(R.shX, R.shH); pelvis.put(blob(M.b, R.fl[0] * .5, R.fl[0] * .45, R.shW * .5)).position.set(sx, sy - R.fl[0] * .05, s * R.shW * .85) }
  { const b = R.body[2]; const [x, y] = loc(b[0], b[1]); pelvis.put(blob(M.b, b[2] * 1.1, b[2] * .3, b[3] * .62)).position.set(x - .2, y - b[2] * .6, 0) }
  /* neck chain from the shoulders, then head */
  j.neck = []; let prev = pelvis, px = R.hipX, py = R.hipH;
  for (let i = 0; i < R.neck.length; i++) { const g = new THREE.Group(); g.position.set(R.neck[i][0] - px, R.neck[i][1] - py, 0); prev.add(g); j.neck.push(g); prev = g; px = R.neck[i][0]; py = R.neck[i][1] }
  const K = R.skull, head = new THREE.Group(); prev.add(head); j.head = head; const skull = new THREE.Group(); head.add(skull); j.skull = skull;
  skull.put(blob(M.b, K.l * .32, K.h * .5, K.w * .5)).position.set(K.l * .22, K.h * .05, 0);
  skull.put(blob(M.b, K.l * .4, K.snoutH * .5, K.snoutW * .5)).position.set(K.l * .62, -K.h * .04, 0);
  for (const s of [-1, 1]) { const es = K.croc ? .06 : Math.min(.07, .035 * K.l / .5); skull.put(blob(M.eye, es, es, es * .8)).position.set(K.l * (K.croc ? .3 : .26), K.h * (K.croc ? .45 : .22), s * K.w * (K.croc ? .25 : .42)) }
  if (K.beak) skull.put(new THREE.Mesh(new THREE.ConeGeometry(K.snoutH * .42, K.l * .2, 6), M.beak)).position.set(K.l * .92, -K.h * .08, 0), skull.children[skull.children.length - 1].rotation.z = -Math.PI / 2;
  if (K.croc) { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.03, .1, 4), M.teeth); t.rotation.x = Math.PI; t.position.set(K.l * (.3 + i * .075), -K.snoutH * .4, s * K.snoutW * .4); skull.add(t) }
    for (const s of [-1, 1]) skull.put(blob(M.d, .1, .07, .08)).position.set(K.l * .3, K.h * .52, s * K.w * .24) }
  if (K.trike) { // brow horns, nose horn, frill with a rim of knobs
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.09, 1.0, 6), M.horn); h.position.set(K.l * .35 + .35, K.h * .55 + .2, s * K.w * .32); h.rotation.set(s * .12, 0, -1.15); skull.add(h) }
    { const h = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 5), M.horn); h.position.set(K.l * .74, K.snoutH * .55, 0); h.rotation.z = -.35; skull.add(h) }
    const fr = new THREE.Group(); fr.position.set(K.l * .02, K.h * .3, 0); fr.rotation.z = 1.0; skull.add(fr); j.frill = fr; const FW = .68, FH = .85; skull.put(blob(M.b, K.l * .2, K.h * .32, K.w * .5)).position.set(K.l * .02, K.h * .28, 0);/* v0.37: frill leans back over the neck (reads as a shield from the reel camera), joined to the skull by a skin base */
    const half = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w, 0); for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; sh.lineTo(-Math.cos(a) * w, Math.sin(a) * h) } sh.lineTo(-w, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }); g.translate(0, 0, -.07); g.rotateY(Math.PI / 2); return g };
    fr.add(new THREE.Mesh(half(FW, FH), mat(C.frill))); const inn = new THREE.Mesh(half(FW * .62, FH * .62), mat(C.frillM)); inn.position.x = .03; fr.add(inn);
    for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10, kn = new THREE.Mesh(new THREE.ConeGeometry(.055, .15, 4), mat(C.frillR)); kn.position.set(0, Math.sin(a) * FH, -Math.cos(a) * FW); kn.quaternion.setFromUnitVectors(UP, VQ(0, Math.sin(a) / FH, -Math.cos(a) / FW).normalize()); fr.add(kn) } }
  if (K.ank) for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.08, .22, 4), M.horn); h.position.set(K.l * .08, K.h * .3, s * K.w * .48); h.rotation.set(s * 1.2, 0, .6); skull.add(h); const h2 = h.clone(); h2.position.set(K.l * .3, K.h * .45, s * K.w * .4); h2.scale.setScalar(.6); skull.add(h2) }
  const jaw = new THREE.Group(); jaw.position.set(K.l * .12, -K.h * .18, 0); head.add(jaw); j.jaw = jaw;
  jaw.put(blob(M.b, R.jawL * .5, K.snoutH * .22, K.snoutW * .45)).position.set(R.jawL * .5, -.03, 0); jaw.put(blob(M.mouth, R.jawL * .42, K.snoutH * .1, K.snoutW * .32)).position.set(R.jawL * .5, .03, 0);
  if (K.croc) for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.03, .1, 4), M.teeth); t.position.set(R.jawL * (.25 + i * .085), .06, s * K.snoutW * .34); jaw.add(t) }
  /* tail chain */
  const TL = R.tail, sl = TL.L / TL.n; j.tail = []; let tp = pelvis; const t0 = R.body[0];
  for (let i = 0; i < TL.n; i++) { const g = new THREE.Group(); const [bx, by] = loc(t0[0], t0[1]); g.position.set(i ? -sl : bx - .1, i ? 0 : by - t0[2] * .15, 0); tp.add(g); j.tail.push(g);
    g.userData.r = TL.r0 + (TL.r1 - TL.r0) * (i / (TL.n - 1)); tp = g }
  if (TL.club) { const last = j.tail[TL.n - 1]; for (const s of [-1, 1]) last.put(blob(M.plate, TL.club * .4, TL.club * .22, TL.club * .32)).position.set(-sl * .6, 0, s * TL.club * .2); last.put(blob(M.plate2, TL.club * .3, TL.club * .2, TL.club * .2)).position.set(-sl * 1.05, 0, 0) }
  if (TL.spikes) { const last = j.tail[TL.n - 2]; for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.06, TL.spikes, 5), M.horn); c.position.set(-sl * (.2 + .9 * k), TL.spikes * .3, s * TL.spikes * .38); c.quaternion.setFromUnitVectors(UP, VQ(-.45, .55, s * .75).normalize()); last.add(c) } }
  /* back armour: stegosaur plates in two alternating rows, ankylosaur osteoderms, crocodile scutes */
  const backY = x => { let best = R.body[0]; for (const b of R.body) if (Math.abs(b[0] - x) < Math.abs(best[0] - x)) best = b; return best };
  if (R.plates) { const P = R.plates; for (let i = 0; i < P.n; i++) { const u = i / (P.n - 1), x = 1.9 - u * 4.6, s = i % 2 ? 1 : -1, h = P.h * Math.sin(Math.PI * Math.min(1, .15 + u * .95)) + .12;
      const sh = new THREE.Shape(); sh.moveTo(-h * .45, 0); sh.lineTo(0, h); sh.lineTo(h * .4, h * .25); sh.lineTo(h * .2, 0); sh.lineTo(-h * .45, 0);
      const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }), i % 3 ? M.plate : M.plate2);
      if (x > R.body[0][0] - .2) { const b = backY(x), [lx, ly] = loc(x, b[1] + b[2] * .92); pm.position.set(lx, ly - .05, s * .08 - .025); pm.rotation.x = s * .1; pelvis.add(pm) }
      else { const ti = Math.min(TL.n - 3, Math.floor((R.body[0][0] - .2 - x) / sl)), g = j.tail[ti]; pm.scale.setScalar(.8); pm.position.set(-sl * .5, g.userData.r * .85, s * .06); g.add(pm) } } }
  /* v0.41: body section at x by linear interpolation between loft nodes (nearest-node radii put osteoderms off the skin near the neck) */
  const bodyAt = x => { const B = R.body; if (x <= B[0][0]) return B[0]; for (let i = 0; i < B.length - 1; i++) if (x <= B[i + 1][0]) { const t = (x - B[i][0]) / (B[i + 1][0] - B[i][0]); return B[i].map((v, k) => v + (B[i + 1][k] - v) * t) } return B[B.length - 1] };
  if (R.osteo) { const x0 = R.body[0][0]; for (let r = -3; r <= 3; r++) for (let i = 0; i < 7; i++) { const x = x0 + i * .38, b = bodyAt(x), a = r / 3.3 * 1.25, [lx, ly] = loc(x, b[1]);
      const ny = Math.cos(a) / b[2], nz = Math.sin(a) / b[3], c = new THREE.Mesh(new THREE.ConeGeometry(.1, .16, 5), i % 2 ? M.plate : M.plate2); c.position.set(lx, ly + Math.cos(a) * b[2] * 1.0, Math.sin(a) * b[3] * 1.0); c.quaternion.setFromUnitVectors(UP, VQ(0, ny, nz).normalize()); pelvis.add(c) }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = x0 + .2 + i * .45, b = bodyAt(x), [lx, ly] = loc(x, b[1]); const c = new THREE.Mesh(new THREE.ConeGeometry(.07, .22, 4), M.plate); c.position.set(lx, ly - b[2] * .1, s * b[3] * .97); c.quaternion.setFromUnitVectors(UP, VQ(0, -.2, s).normalize()); pelvis.add(c) }
    j.tail.forEach((g, i) => { if (i > TL.n - 3) return; for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 4), M.plate2); c.position.set(-sl * .5, 0, s * g.userData.r * (R.oneSkin ? 1.08 : 1.0)); c.quaternion.setFromUnitVectors(UP, VQ(-.3, 0, s).normalize()); g.add(c) } }) }
  if (R.scutes) { for (let i = 0; i < 9; i++) { const x = -1.1 + i * .33, b = backY(x), [lx, ly] = loc(x, b[1]); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.18, .07, .1), M.d); c.position.set(lx, ly + b[2] * .93, s * .1); pelvis.add(c) } }
    j.tail.forEach((g, i) => { const c = new THREE.Mesh(new THREE.BoxGeometry(sl * .5, g.userData.r * .5, .06), M.d); c.position.set(-sl * .5, g.userData.r * (TL.flat ? .95 : .8), 0); g.add(c) }) }
  /* legs: [hind -1, hind +1, front -1, front +1]; segments placed every frame by IK in body space */
  j.legs = []; for (const fr of [0, 1]) for (const s of [-1, 1]) { const l = fr ? R.fl : R.hl, r = fr ? R.fr : R.hr, L = { s, fr, thigh: seg(M.b), shin: seg(M.b), meta: seg(M.d), toes: [], claw: [] };
    body.add(L.thigh); body.add(L.shin); body.add(L.meta); L.knee = blob(M.b, r[1] * 1.05, r[1] * 1.05, r[1] * 1.0); body.add(L.knee); L.ank = blob(M.d, r[2] * 1.15, r[2] * 1.1, r[2] * 1.15); body.add(L.ank);
    const nt = R.toes ? R.toes[fr] : R.sprawl ? 4 : 3; for (let t = 0; t < nt; t++) { const toe = seg(M.d), c = new THREE.Mesh(new THREE.ConeGeometry(r[2] * .35, l[3] * .5, 4), M.claw); body.add(toe); body.add(c); L.toes.push(toe); L.claw.push(c) }
    L.thighM = blob(M.b, 1, 1, 1); L.calfM = blob(M.b, 1, 1, 1); body.add(L.thighM); body.add(L.calfM); if (R.capLeg) { L.thighM.visible = L.calfM.visible = false; L.thighM.layers.set(5); L.calfM.layers.set(5) }/* v0.41: muscle blobs stacked into lumps on the short ankylosaur legs */ j.legs.push(L) }
  if (!R.oneSkin) { // lofted tail and body skins (same mesh code as the theropods)
    const n = j.tail.length + 1, rs = 14, pos = new Float32Array(n * rs * 3), col = new Float32Array(n * rs * 3), idx = [];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < rs; k++) { const a = i * rs + k, b = i * rs + (k + 1) % rs, c = a + rs, d = b + rs; idx.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, M.b); root.add(m); j.tailSkin = { m, n, rs } }
  { const FY = R.oneSkin ? .72 : 1.02, FZ = R.oneSkin ? 1.15 : .98, L = [{ g: j.tail[0], ry: TL.r0 * (R.oneSkin ? .95 : FY), rz: TL.r0 * (R.oneSkin ? 1.6 : FZ) }, ...BL]; j.neck.forEach((g, i) => L.push({ g, ry: R.neckR[i] * .95, rz: R.neckR[i] * .9 }));
    const hb = new THREE.Group(); hb.position.set(K.l * .12, K.h * .05, 0); head.add(hb); L.push({ g: hb, ry: K.h * .48, rz: K.w * .46 });
    /* v0.41 oneSkin: tail and body are one loft (the separate tail tube showed a seam and a cut edge at the hips); the tail is wide and low */
    let LL = L; if (R.oneSkin) { const tip = new THREE.Group(); tip.position.set(-sl * .85, 0, 0); j.tail[TL.n - 1].add(tip); LL = [{ g: tip, ry: TL.r1 * .6, rz: TL.r1 * .8 }]; for (let i = TL.n - 1; i >= 1; i--) { const r = j.tail[i].userData.r; LL.push({ g: j.tail[i], ry: r * FY, rz: r * FZ }) } LL = LL.concat(L) }
    const n = LL.length, rs = 18, sub = 4, N = (n - 1) * sub + 1, pos = new Float32Array(N * rs * 3), col = new Float32Array(N * rs * 3), idx = [];
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < rs; k++) { const a = i * rs + k, b = i * rs + (k + 1) % rs, c = a + rs, d = b + rs; idx.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, M.b); root.add(m); j.bodySkin = { m, L, LL, rs, sub, N } }
  root.traverse(o => { if (o.isMesh && !o.geometry.attributes.color) white(o.geometry) });
  if (R.skin === 'ank' && !globalThis.NOANK) sculptAnk(j);/* v0.50 */
  root.userData.j = j; root.traverse(o => { o.frustumCulled = false }); if (R.sculptQ) sculptQ(j); return root }

export class QAnimator extends Animator {
  neutralQ(a, L, ahead = 0) { const R = this.R, hh = this.hh ?? a.h, c = Math.cos(hh), sn = Math.sin(hh), fx = (L.fr ? R.shX : R.hipX) + ahead, lz = L.s * (L.fr ? R.shW : R.hipW) * (R.sprawl ? 2.1 : 1.05); return [a.x + c * fx - sn * lz, a.y + sn * fx + c * lz] }
  reset(a) { this.hh = a.h; this.feet = this.j.legs.map(L => { const p = this.neutralQ(a, L); return { s: L.s, fr: L.fr, L, p, from: p.slice(), to: p.slice(), sw: -1 } }); this.rp = null; this.wkm = 0 }
  update(a, dt, st, u, depthAt, tp) {
    const R = this.R, j = this.j; if (!this.feet || dt < 0 || dt > .5) { this.reset(a); dt = Math.max(0, dt) > .5 ? 0 : 0 }
    { let d = a.h - this.hh; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.hh += d * Math.min(1, Math.max(0, dt) * 3.2); d = a.h - this.hh; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.dh = d }
    const v = a.down ? 0 : (a.v || 0), sp = Math.abs(v), swT = R.swing / (1 + (R.cad ?? .16) * Math.max(sp, Math.abs(this.dh || 0) * 4)), stepLen = Math.max(.35 * R.hl[0] * 2, Math.min((R.hl[0] + R.hl[1]) * 1.25, .3 + sp * (swT + .2)));/* v0.35: faster cadence and longer strides at speed so the feet keep up (legs used to over-reach) */
    if (!a.down) for (const f of this.feet) { const want = this.neutralQ(a, f.L, Math.sign(v) * Math.min(stepLen * .5, sp * swT));
      if (f.sw >= 0) { f.sw += Math.max(0, dt) / swT; f.to = want; if (f.sw >= 1) { f.sw = -1; f.p = want.slice() } else { const e = ease(f.sw); f.p = [f.from[0] + (f.to[0] - f.from[0]) * e, f.from[1] + (f.to[1] - f.from[1]) * e] } }
      else { const d = Math.hypot(want[0] - f.p[0], want[1] - f.p[1]), idle = sp < .2 && d > .2 * R.hipH;
        /* walking sequence: a foot lifts only while the other foot of its girdle and the foot ahead/behind on its side are down */
        const busy = this.feet.some(g => g !== f && g.sw >= 0 && (g.fr === f.fr || g.s === f.s && sp < 2.2));/* trot at speed: diagonal pairs swing together */
        const n0 = this.neutralQ(a, f.L, 0), l = f.fr ? R.fl : R.hl, far = Math.hypot(n0[0] - f.p[0], n0[1] - f.p[1]) > (l[0] + l[1]) * (R.farK ?? .35);/* v0.35: a foot near the end of its reach steps now, even out of sequence */
        if (d > stepLen * 2.6) f.p = want.slice(); else if ((d > stepLen * .55 || idle || d > stepLen * 1.5 || far) && (!busy || d > stepLen * 1.6 || far)) { f.sw = 0; f.from = f.p.slice(); f.to = want } } }
    if (!this.rp || dt < 0 || a.down) this.rp = [a.x, a.y]; else { const ex = a.x - this.rp[0], ez = a.y - this.rp[1], el = Math.hypot(ex, ez); if (el > 6) this.rp = [a.x, a.y]; else if (el > .3) { this.rp[0] += ex * .45; this.rp[1] += ez * .45 } else this.rp = [a.x, a.y] }
    const RX = this.rp[0], RZ = this.rp[1], dep = depthAt(a.x, a.y); this.root.position.set(RX, -dep, RZ); if (!a.down) this.dhS = null; else if (this.dhS == null) { const d = (this.hh ?? a.h) - a.h; this.dhS = Math.atan2(Math.sin(d), Math.cos(d)) }/* v0.55: the drawn heading lags the sim's; the fall starts from the drawn one and eases over, or the body snaps round on the first frame of the fall */
    this.root.rotation.set(0, -(a.down ? a.h + this.dhS * (this.downT != null ? 1 - ease(Math.min(1, Math.max(0, ((this.simT || 0) - this.downT) / 1.1))) : 1) + (this.dYaw || 0) * (this.downE || 0) : this.hh), 0);
    if (a.down) { if (this.downT == null) this.downT = this.simT || 0; return this.poseDown(a, Math.min(1, Math.max(0, ((this.simT || 0) - this.downT) / 1.6))) } this.downT = null;
    const c = Math.cos(this.hh), sn = Math.sin(this.hh), toLocal = p => { const dx = p[0] - RX, dz = p[1] - RZ; return [dx * c + dz * sn, -dx * sn + dz * c] };
    const loc = this.feet.map(f => { const l = toLocal(f.p), lift = f.sw >= 0 ? R.stepH * Math.sin(Math.PI * Math.min(1, f.sw)) : 0; return { f, L: f.L, x: l[0], z: l[1], gy: dep - depthAt(f.p[0], f.p[1]), y: lift + (dep - depthAt(f.p[0], f.p[1])) } });
    const gH = (fr) => { const q = loc.filter(q => q.L.fr === fr); return q.reduce((s, q) => s + q.gy, 0) / q.length };
    /* girdle heights from the ground under each pair of feet: the trunk pitches with the bank */
    const bob = loc.some(q => q.f.sw >= 0) ? -.025 * R.hipH * Math.min(1, sp / 2) : 0;
    let hipY = R.hipH + gH(0) + bob, shY = R.shH + gH(1) + bob;
    /* swimming (Deinosuchus): past ~0.9 m of water it floats with the back awash, legs fold back, the tail sculls */
    const swTg = R.swim ? Math.max(0, Math.min(1, (dep - .9) / .6)) : 0; this.swS = (this.swS || 0) + (swTg - (this.swS || 0)) * Math.min(1, Math.max(0, dt) * (swTg < (this.swS || 0) ? 6 : 2.5)); const SW = this.swS;
    this.swP = (this.swP || 0) + Math.max(0, dt) * (1.6 + sp * .6);
    if (SW > .001) { const fy = dep - R.body[1][2] * .85; hipY = hipY * (1 - SW) + fy * SW; shY = shY * (1 - SW) + fy * SW }
    /* weakness from blood loss: the head and neck sag, the body settles, it sways */
    const wk = this.wkm = Math.max(this.wkm || 0, a.blood != null ? Math.max(0, Math.min(1, (45 - a.blood) / 45)) : 0), wt = this.simT || 0; this.wk = wk;
    if (this.pb != null) for (const th of [18, 6]) if (this.pb > th && a.blood <= th) this.stbT = wt; this.pb = a.blood;
    const sb = this.stbT != null && wt - this.stbT < .9 ? Math.sin(Math.PI * (wt - this.stbT) / .9) : 0; this.sb = sb;
    hipY -= R.hipH * (wk * .08 + sb * .08); shY -= R.shH * (wk * .12 + sb * .12);
    /* limp: a broken leg carries less weight, that corner drops while it is planted */
    const inj = a.brk ? (a.brk.rleg ? 1 : a.brk.lleg ? -1 : 0) : 0, fi = inj ? this.feet.find(f => f.s === inj && !f.fr) : null, on = fi && fi.sw < 0 && sp > .25 ? 1 : 0;
    this.lmp = (this.lmp || 0) + (on - (this.lmp || 0)) * Math.min(1, Math.max(0, dt) * 10); hipY -= R.hipH * .08 * this.lmp;
    { const g = this.gzS || 0; shY -= R.shH * .22 * g * g * (3 - 2 * g) }/* v0.42: grazing lowers the forequarters (elbows flex) */
    const pitch = Math.atan2(shY - hipY, R.shX - R.hipX) - Math.atan2(R.shH - R.hipH, R.shX - R.hipX);
    /* attacks: tail weapons follow the sim's tail angle; horns lower for a gore or charge; jaws open for a bite */
    let nz = 0, hz = 0, jawO = .04, lunge = 0; const as = a.st;
    if (R.atk === 'gore') { if (st === 'wind') { nz = -.35 * ease(u); hz = -.25 * ease(u) } else if (st === 'bite') { const k = ease(Math.min(1, u * 1.6)); nz = -.35 + (R.gTs ?? .55) * k; hz = -.25 + .45 * k;/* v0.35: smoother toss (popchk); gTs = how high the toss ends */ lunge = .5 * Math.sin(Math.PI * Math.min(1, u * 1.3)); this.gyw = (R.gyS ?? 0) * (a.gsd || 0) * Math.sin(Math.PI * Math.min(1, u * 1.1)) }/* v0.35: pack gores swing the horns sideways like the sim's tips */ else if (st === 'grip') { nz = .2 * (1 - u); hz = .2 * (1 - u) } }
    else if (R.atk === 'bite') { if (st === 'wind') { const e = ease(u); hz = .25 * e; jawO = .9 * e } else if (st === 'bite') { const k = Math.min(1, u * 3); hz = .25 - .35 * k; jawO = .9 * (1 - k * k); lunge = .6 * Math.sin(Math.PI * Math.min(1, u * 1.2)) } else if (st === 'grip') { jawO = .08; hz = -.1 * (1 - u) } }
    if (st !== 'wind' && st !== 'bite' && this.qP && !a.down) { const k = Math.min(1, Math.max(0, dt) * 9); nz = this.qP.n + (nz - this.qP.n) * k; hz = this.qP.h + (hz - this.qP.h) * k; lunge = this.qP.l + (lunge - this.qP.l) * k }/* v0.35: the strike pose eases back instead of snapping (popchk) */
    this.qP = { n: nz, h: hz, l: lunge };
    nz -= wk * .3 + sb * .2; hz -= wk * .25;
    if (SW > .001) { nz += .1 * SW }
    this.lg = (this.lg || 0) + (lunge - (this.lg || 0)) * Math.min(1, Math.max(0, dt) * 10);
    const pl = loc.filter(q => q.f.sw < 0), sway = pl.length ? pl.reduce((s, q) => s + q.z, 0) / pl.length * .05 : 0;
    j.body.position.set(this.lg, 0, sway + wk * wk * .25 * Math.sin(wt * 1.9) * (R.hipW / .5));
    j.pelvis.position.set(R.hipX, hipY, 0);
    const roll = as === 'roll' && !a.down ? (a.rang || 0) : 0; if (as === 'roll' && !a.down) this.rollHold = .6; else this.rollHold = Math.max(0, (this.rollHold || 0) - Math.max(0, dt)); this.rolling = this.rollHold > 0 && !a.down; /* v0.36: the grip holds 0.6 s after the roll ends, so the jaws stay on the tail when the hit scores */ /* Deinosuchus death roll: the whole body spins about its long axis */
    j.pelvis.rotation.set(inj * .06 * this.lmp + roll + wk * wk * .15 * Math.sin(wt * 1.9 - .6), -(this.dh || 0) * .2, pitch);
    const look = -(a.look || 0) * .7, DH = this.dh || 0;
    if (st !== 'bite') this.gyw = (this.gyw || 0) * .8;
    j.neck.forEach((g, i) => g.rotation.set(0, look * .4 - DH * .3 + (this.gyw || 0) * (i ? .35 : .5), nz * (i ? .35 : .5) - (i ? 0 : pitch * .6)));
    j.head.rotation.set(0, look * .2, hz + (R.hdP || 0)); this.brk = a.brk; j.jaw.rotation.z = -Math.min(1, jawO) * (R.skull.croc ? .55 : .5);
    this.graze(a, dt, depthAt);
    /* tail: the sim's tail angle sweeps it from the base (club or spikes swing), plus sway with the stride and a lag in turns */
    const n = j.tail.length, tb = -(a.tb || 0); this.strideP = (this.strideP || 0) + Math.max(0, dt) * (sp > .2 ? Math.PI * 2 / (2 * (swT + .25)) : .5); if (!this.tl || this.tl.length !== n) this.tl = new Array(n).fill(0);
    const wpn = R.atk === 'tail', scull = SW > .001 ? SW * .18 : 0;
    const STF = R.tail.stiff ? [.38, .28, .2, .1, .04] : null;/* v0.41: ankylosaur tail: ossified tendons stiffen the distal half, so the swing bends only the base and the handle stays straight */
    j.tail.forEach((g, i) => { const k = i / (n - 1), sf = STF && i >= STF.length ? .15 : 1, base = STF ? (STF[i] ?? 0) : wpn ? (i === 0 ? .35 : i === 1 ? .2 : .45 / (n - 2)) : 1.1 / n, tgt = tb * base + (STF ? DH * 1.2 * (STF[i] ?? 0) * 1.5 : DH * 1.2 / n * (1 + k)) + (Math.sin(this.strideP - i * .45) * (.015 + .05 * k) * Math.min(1, .3 + sp / 2) + Math.sin(this.swP * 2 - i * .6) * scull * (.3 + k)) * sf, rate = wpn && (as === 'swing' || as === 'wind') ? 30 : 7 - 4 * k;
      this.tl[i] += (tgt - this.tl[i]) * Math.min(1, Math.max(0, dt) * rate); g.rotation.set(0, this.tl[i], i ? (R.tail.droop ?? .03) - R.tail.lift * .2 + wk * .01 : -(R.tail.lift + pitch * .5)) });
    const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), VQ(1, 1, 1));
    this._lqs = []; j.legs.forEach((L, i) => { let q = loc.find(q => q.L === L);
      if (SW > .001) { const ph = this.swP * 1.1 + (L.s > 0 ? 0 : Math.PI) + (L.fr ? Math.PI / 2 : 0), lx = (L.fr ? R.shX - R.fl[0] * .8 : R.hipX - R.hl[0] * 1.1) + Math.sin(ph) * .1, ly = hipY - (L.fr ? R.fl[0] : R.hl[0]) * .5;
        q = { f: { sw: -1 }, L, x: q.x + (lx - q.x) * SW, y: Math.max(q.gy + .15, q.y + (ly - q.y) * SW), z: q.z * (1 - SW * .35), gy: q.gy } }
      this.legQ(L, q, pelM); this._lqs[i] = q });
    this._lq = { loc, sp }; this.tailSkin();
    const c3 = o => o.clone(); this.snap = { nk: j.neck.map(g => c3(g.rotation)), hd: c3(j.head.rotation), pp: c3(j.pelvis.position), pr: c3(j.pelvis.rotation), tl: j.tail.map(g => c3(g.rotation)), bp: c3(j.body.position) } }
  /* one leg: girdle joint (pelvis space) to the foot target (body space) */
  legQ(L, q, pelM, lying) {
    const R = this.R, l = L.fr ? R.fl : R.hl, r = L.fr ? R.fr : R.hr, bp = this.j.body.position, gx = L.fr ? R.shX - R.hipX : 0, gy = (L.fr ? R.shH - R.hipH : 0) - (L.fr ? .15 : .25) * l[0] - (L.fr ? (R.shDrop ?? .12) * (l[0] + l[1]) : 0),/* v0.35: the front legs stood at 95-98% of full reach, so any lean pulled them past it */ W = (L.fr ? R.shW : R.hipW);
    const H = VQ(gx, gy, L.s * W).applyMatrix4(pelM); const lift = q.f.sw >= 0 ? Math.sin(Math.PI * Math.min(1, q.f.sw)) : 0;
    const foot = VQ(q.x - bp.x, q.y + .04, q.z - bp.z), A = R.sprawl ? foot.clone().add(VQ(0, l[2] * .85, -L.s * l[2] * .3)) : foot.clone().add(VQ((L.fr ? .02 : -.12) * l[2] - lift * .1 * l[2], l[2] * .97, 0));
    const pole = lying ? VQ(L.fr ? -1 : 1, 0, 0) : R.sprawl ? VQ(L.fr ? -.3 : .3, .7, L.s * .9) : VQ(L.fr ? -1 : 1, 0, L.s * .08);
    const A0 = A.clone(); if (globalThis.__LD) globalThis.__LD.push([L.fr ? 'F' : 'H', L.s, +(A0.distanceTo(H) / (l[0] + l[1])).toFixed(2), +(H.y - A0.y).toFixed(2), +Math.hypot(H.x - A0.x, H.z - A0.z).toFixed(2), q.f.sw]); const Kp = ik2(H, A, l[0], l[1], pole); if (A.distanceToSquared(A0) > 1e-8) { foot.add(A.clone().sub(A0)); this.strM = Math.max(this.strM || 0, A.distanceTo(A0)) }/* v0.35: out of reach, the foot follows the ankle instead of the foot bone stretching */
    place(L.thigh, H, Kp, r[0], r[0] * .75); place(L.shin, Kp, A, r[1], r[1] * .78); place(L.meta, A, foot, r[2], r[2] * 1.05); L.knee.position.copy(Kp); L.ank.position.copy(A);
    muscle(L.thighM, H, Kp, .4, .55, r[0] * 1.25, r[0] * 1.1); muscle(L.calfM, Kp, A, .3, .45, r[1] * 1.1, r[1] * 1.0);
    const nt = L.toes.length; for (let t = 0; t < nt; t++) { const spread = (t - (nt - 1) / 2) * (R.sprawl ? .45 : .35), dir = VQ(Math.cos(spread), 0, Math.sin(spread) + (R.sprawl ? L.s * .3 : 0)).normalize(), tip = foot.clone().addScaledVector(dir, l[3]); tip.y = lying ? tip.y : Math.max(tip.y, q.y + .02);
      place(L.toes[t], foot, tip, r[2] * .4, r[2] * .3); L.claw[t].position.copy(tip); L.claw[t].quaternion.setFromUnitVectors(UP, dir) } if (this.j.ank) { L.meta.userData.end = foot; ankLeg(this.j, L) } }
  tilt(dp) { if (!this._lq || !dp) return; const j = this.j; j.pelvis.rotation.z += dp; const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), VQ(1, 1, 1));
    j.legs.forEach((L, i) => this.legQ(L, this._lqs[i], pelM)); this.tailSkin() }
  ground(depthAt) { const j = this.j, R = this.R, sl = R.tail.L / R.tail.n, n = j.tail.length; let ch = false;
    for (let it = 0; it < (R.sculptQ && this.downE > .3 ? 0 : 2); it++) /* v0.51: a dead body's tail is laid out in poseDown */ for (let i = 0; i < n; i++) { this.root.updateMatrixWorld(true); const g = j.tail[i], tip = i < n - 1 ? j.tail[i + 1].getWorldPosition(VQ()) : VQ(-sl, 0, 0).applyMatrix4(g.matrixWorld), r = (i < n - 1 ? j.tail[i + 1].userData.r : R.tail.r1) || .1;
      const gy = -depthAt(tip.x, tip.z) + r * .9 + .03; if (tip.y < gy) { g.rotation.z -= Math.min(.6, Math.atan((gy - tip.y) / sl) * 1.05); ch = true } }
    { this.root.updateMatrixWorld(true); const K = R.skull, hp = VQ(K.l * .7, -K.h * .45, 0).applyMatrix4(j.head.matrixWorld), gy = -depthAt(hp.x, hp.z) + .05;
      if (hp.y < gy) { const d = Math.min(.6, Math.atan((gy - hp.y) / Math.max(.6, K.l)) * 1.2); j.neck[0].rotation.z += d * .6; (j.neck[1] || j.neck[0]).rotation.z += d * .4; ch = true } }
    if (ch) this.tailSkin() }
  /* v0.36 (Domas: "the trike is charging sideways"): a quadruped turns its body about the hips to bring the horns round, instead of sliding sideways */
  yawP(ang) { const R = this.R; if (!R.quad || R.atk !== 'gore' || this.rolling) return; this.ayS = this.ayS == null ? ang : this.ayS + Math.max(-(R.ayV ?? .05), Math.min(R.ayV ?? .05, ang - this.ayS)); if (Math.abs(this.ayS) < 1e-4) return; this.root.updateMatrixWorld(true); const pv = VQ(R.hipX, 0, 0).applyMatrix4(this.root.matrixWorld); this.root.rotateY(-this.ayS); this.root.updateMatrixWorld(true); const p2 = VQ(R.hipX, 0, 0).applyMatrix4(this.root.matrixWorld); this.root.position.x += pv.x - p2.x; this.root.position.z += pv.z - p2.z; this.root.updateMatrixWorld(true) }
  aim(T, w) { const j = this.j, R = this.R, K = R.skull; if (!this._lq || !(w > 0)) { this.axS = 0; if (this.rfS && this.R.quad) { this.rfS -= Math.sign(this.rfS) * Math.min(Math.abs(this.rfS), this.R.rfV ?? .1); this.root.updateMatrixWorld(true); const rv = VQ(this.rfS, 0, 0).applyQuaternion(this.root.quaternion); this.root.position.x += rv.x; this.root.position.z += rv.z; this.ayS = this.ayS || 1e-9; this._rfm = 1 } else this._rfm = 0; if (this.ayS) { this.yawP(0); if (this._lq && (Math.abs(this.ayS) > 1e-3 || this._rfm)) { const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), VQ(1, 1, 1)); j.legs.forEach((L, i) => this.legQ(L, this._lqs[i], pelM)) } } return null } if (R.atk === 'tail') { if (this.clw) w = 1 - Math.pow(1 - Math.min(1, w) ** 2, .125); /* aimTail closes w of the gap in each of its 4 passes, twice over: with opt clw the club arrives when w reaches 1, not frames before */ const P0 = this.aimTail(T, w); /* v0.36: a club or spike that can't reach by swinging alone: the body steps up to 1 m toward the target, feet stay planted */
      const lt = this.root.worldToLocal(T.clone()), lp = this.root.worldToLocal(P0.clone()); let dx = (lt.x - lp.x) * w, dz = (lt.z - lp.z) * w; const Lb = Math.hypot(dx, dz), mx = Math.min(1, .5 * R.hipH + .2); if (Lb < .15) return P0; if (Lb > mx) { dx *= mx / Lb; dz *= mx / Lb }
      j.body.position.x += dx; j.body.position.z += dz; const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), VQ(1, 1, 1)); j.legs.forEach((L, i) => this.legQ(L, this._lqs[i], pelM)); return this.aimTail(T, this.clw ? w : w * .5) }
    const jawP = () => { this.root.updateMatrixWorld(true); return R.atk === 'gore' ? VQ(K.l * .35 + .8, K.h * .55 + .4, 0).applyMatrix4(j.skull.matrixWorld) : VQ(K.l * .9, -K.h * .2, 0).applyMatrix4(j.head.matrixWorld) };
    const bn = j.neck.map(g => g.rotation.z), bh = j.head.rotation.z, bp = j.pelvis.rotation.z, G = R.atk === 'gore', setX = x => { j.neck.forEach((g, i) => g.rotation.z = bn[i] - x * (i ? .3 : .45)); j.head.rotation.z = bh + (G && x < 0 && R.hdP ? -x * .3 : x * .1); if (G) j.pelvis.rotation.z = bp - Math.min(0, x) * .3 /* a high target: the front rears up */ };
    let x0 = 0, y0 = jawP().y - T.y; if (Math.abs(y0) > .05) { let x1 = y0 > 0 ? .5 : -.3; setX(x1); let y1 = jawP().y - T.y;
      for (let it = 0; it < 5 && Math.abs(y1) > .04; it++) { const d = y1 - y0, x2 = Math.max(G ? -(R.rmx ?? 1.3) : -.6, Math.min(1.4, Math.abs(d) > 1e-4 ? x1 - y1 * (x1 - x0) / d : x1 + .2)); x0 = x1; y0 = y1; x1 = x2; setX(x1); y1 = jawP().y - T.y } const xt = x1 * w; this.axS = this.axS == null ? xt : this.axS + Math.max(-(R.aimV ?? .09), Math.min(R.aimV ?? .09, xt - this.axS)); setX(this.axS) }/* v0.35: the neck and the rear-up move at most aimV rad a frame */
    if (R.quad && G && !this.rolling) { const t0 = this.root.worldToLocal(T.clone()), j0 = this.root.worldToLocal(jawP()), px = R.hipX; this.yawP(Math.max(-(R.yMax ?? .75), Math.min(R.yMax ?? .75, (Math.atan2(t0.z, t0.x - px) - Math.atan2(j0.z, j0.x - px)) * w))) }
    const J = jawP(), lt = this.root.worldToLocal(T.clone()), lj = this.root.worldToLocal(J.clone()); let dx = (lt.x - lj.x) * w, dz = (lt.z - lj.z) * w; const Lb = Math.hypot(dx, dz), mx = this.rolling ? 3.8 : (R.atk === 'gore' ? (R.gsl ?? 1.1) : .5) * R.hipH; if (Lb > mx) { dx *= mx / Lb; dz *= mx / Lb }
    { const L2 = Math.hypot(dx, dz), bs = (R.bsl ?? .25) * R.hipH, kb = L2 > bs ? bs / L2 : 1; j.body.position.x += dx * kb; j.body.position.z += dz * kb; if (R.quad) { const f = kb < 1 ? dx * (1 - kb) : 0; this.rfS = (this.rfS || 0) + Math.max(-(R.rfV ?? .1), Math.min(R.rfV ?? .1, f - (this.rfS || 0))); const rv = VQ(this.rfS, 0, 0).applyQuaternion(this.root.quaternion); this.root.position.x += rv.x; this.root.position.z += rv.z }/* v0.36: the forward lunge eases in and out (no one-frame jumps) */ else if (kb < 1) { const rv = VQ(dx * (1 - kb), 0, dz * (1 - kb)).applyQuaternion(this.root.quaternion);/* v0.36: a quadruped never slides sideways; only a forward lunge moves the whole animal */ this.root.position.x += rv.x; this.root.position.z += rv.z } }/* v0.35: the body leans at most bsl x hip height over planted feet; the rest moves the whole animal, so the legs never over-reach */ const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), VQ(1, 1, 1));
    j.legs.forEach((L, i) => this.legQ(L, this._lqs[i], pelM)); this.tailSkin(); return jawP() }
  /* death: one continuous topple onto the side, legs go stiff and rest on the ground out from the belly, head down */
  poseDown(a, k = 1) { const R = this.R, j = this.j, t = Math.min(1, k / .8), e = t < .25 ? .14 * ease(t / .25) : .14 + .86 * ease((t - .25) / .75), rs = this.rollS || 1, roll = (this.rollMax || 1.4) * e * rs, S = this.snap, b = 1 - ease(Math.min(1, k / .2));
    const half = Math.max(...R.body.map(q => q[3])), up = Math.max(...R.body.map(q => q[2]));
    j.body.position.set(0, 0, 0); const hy = R.hipH * (1 - e) + (half * Math.sin(Math.abs(roll)) + up * .5 * Math.cos(roll)) * e; j.pelvis.position.set(R.hipX, hy, rs * -.15 * e * R.hipH);
    const p0 = Math.atan2(R.shH - R.hipH, R.shX - R.hipX); j.pelvis.rotation.set(roll, 0, -p0 * e * .8);
    j.neck.forEach((g, i) => g.rotation.set(0, -.1 * e * rs, -(i ? .1 : .2) * e)); j.head.rotation.set(-(this.hdR ?? .3) * roll, 0, -.15 * e); j.jaw.rotation.z = -(this.jwO ?? .3) * e * .5 - .05;
    j.tail.forEach((g, i) => g.rotation.set(0, .04 * e, i ? -.01 * e : 0));
    if (b > 0 && S) { const mr = (o, q) => { o.x += (q.x - o.x) * b; o.y += (q.y - o.y) * b; o.z += (q.z - o.z) * b }; j.neck.forEach((g, i) => S.nk[i] && mr(g.rotation, S.nk[i])); mr(j.head.rotation, S.hd); j.tail.forEach((g, i) => S.tl[i] && mr(g.rotation, S.tl[i])); mr(j.pelvis.position, S.pp); mr(j.pelvis.rotation, S.pr); mr(j.body.position, S.bp) }
    this.downE = e; if (R.sculptQ) this.layTail(e);/* v0.51: a rolled Deinosuchus curled its tail into a ring */ this.tailSkin();
    const pelM = new THREE.Matrix4().compose(j.pelvis.position, new THREE.Quaternion().setFromEuler(j.pelvis.rotation), VQ(1, 1, 1));
    j.legs.forEach((L, i) => { const l = L.fr ? R.fl : R.hl, pl = (this._lqs && this._lqs[i]) || { x: L.fr ? R.shX : R.hipX, y: 0, z: L.s * R.hipW }, w = ease(Math.min(1, e * 1.15)), LL = l[0] + l[1] + l[2], gx = (L.fr ? R.shX + .25 * LL : R.hipX + (L.s * rs > 0 ? .2 : -.15) * LL), gz = -rs * (half * .6 + LL * (L.s * rs > 0 ? .8 : .65));
      this.legQ(L, { f: { sw: -1 }, x: pl.x + (gx - pl.x) * w, y: (L.s * rs > 0 ? .3 : .1) * LL * w, z: pl.z + (gz - pl.z) * w }, pelM, w > .5) }) }
}

/* v0.35 (ep13): subadult Triceratops = the adult rig scaled isometrically (skull 1.65 m vs 2.1 m adult, Horner & Goodwin 2006) */
const SKQ = new Set(["quad", "atk", "n", "col", "beak", "trike", "swing", "sprawl", "swim", "flat", "scutes", "osteo", "ank", "croc", "sculptQ", "hide", "hideL", "hdP", "toes", "thK", "tw", "lift"]);
function scaleQ(o, s) { if (typeof o === "number") return o * s; if (Array.isArray(o)) return o.map(v => scaleQ(v, s)); if (o && typeof o === "object") { const r = {}; for (const k in o) r[k] = SKQ.has(k) ? o[k] : scaleQ(o[k], s); return r } return o }
RIGQ.ttrike = scaleQ(RIGQ.trike, 6.5 / 8.5); RIGQ.ttrike.qs = 6.5 / 8.5; RIGQ.ttrike.gsl = 2.3; RIGQ.ttrike.gyS = .6; RIGQ.ttrike.gTs = .3;/* v0.35: pack gores swing wide */
Object.assign(RIG, RIGQ);
