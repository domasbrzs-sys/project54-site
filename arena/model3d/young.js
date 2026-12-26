// Mesozoic Arena: every dinosaur has its own young. A growth stage is its own body plan (proportions, coat, horns, armour), not a
// shrunken adult: rigYoung() registers a changed copy of the species sheet in rig3d.js and finish() shapes the head gear.
// rig3d.js, sculpt.js, quad3d.js, ank3d.js and hides.js are copies of the reel engine's models; never edit them here.
// What is known and what is guessed is listed per animal below and in game/README.md ("Young dinosaurs").
import * as THREE from './three.module.min.js';
import { build, RIG } from './rig3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), copy = o => structuredClone(o);

/* two-legged hunters. fh leg length, tk body thickness, nl neck length, tl tail length, tr tail thickness, sk [length, height, width, snout height, snout width] of the skull */
function biped(B, o) { const R = copy(B), H0 = B.hipH, H = H0 * o.fh, X = x => B.hipX + (x - B.hipX) * (o.bl ?? 1), Y = y => H + (y - H0) * o.tk, k = o.tk;
  R.hipH = H; R.hipW *= k; R.leg = B.leg.map((v, i) => v * o.fh * (o.lr ? o.lr[i] : 1)); R.legR = B.legR.map(v => v * (o.lt ?? k)); R.stepH *= o.fh;
  for (const q of ['trunk', 'chest']) { const b = R[q]; b.x = X(b.x); b.y = Y(b.y); b.l *= o.bl ?? 1; b.h *= k; b.w *= k } R.hipsBlob.h *= k; R.hipsBlob.w *= k;
  const [cx, cy] = [B.neck[0][0], B.neck[0][1]]; R.neck = B.neck.map(([x, y]) => [X(cx) + (x - cx) * o.nl, Y(cy) + (y - cy) * o.nl * (o.nu ?? 1)]); R.neckR = B.neckR.map(v => v * (o.nr ?? k));
  const S = R.skull; S.l *= o.sk[0]; S.h *= o.sk[1]; S.w *= o.sk[2]; S.snoutH *= o.sk[3]; S.snoutW *= o.sk[4]; if (o.deep === 0) S.deep = 0; if (o.teeth) S.teeth = o.teeth; R.jawL *= o.sk[0];
  R.tail.L *= o.tl ?? 1; R.tail.r0 *= o.tr ?? k; R.arm = R.arm.map(v => v * (o.arm ?? 1)); R.armX = X(B.armX); R.armY = Y(B.armY);
  if (o.sail != null && R.sail) { R.sail.h *= o.sail; R.sail.pts = R.sail.pts.map(([x, h]) => [x, h * o.sail]) } if (o.fin && R.tail.fin) R.tail.fin = R.tail.fin.map(v => v * o.fin);
  if (o.nhorn && S.nhorn) S.nhorn = S.nhorn.map(v => v * o.nhorn); if (o.sickle) R.sickle *= o.sickle; if (o.claw && R.claw) R.claw *= o.claw; if (o.bulk) R.bulk = o.bulk; if (o.coat) { R.hide = 'feather'; R.hideL = o.coat }
  return R }

const SHEET = {
  /* T. rex: slim, long-legged, shallow-snouted young (Carr 2020); the downy coat of the hatchling is inferred from relatives (Dilong, Yutyrannus) */
  trex: [{ fh: 1.26, tk: .68, nl: 1.1, sk: [1.12, 1, .98, .8, .9], deep: 0, teeth: .5, tl: .74, tr: .6, arm: 1.7, lt: .5, coat: 1.25, eye: 1.9, bulk: 1, col: { b: 0xb08a52, d: 0x5c4326, l: 0xd8bb82, belly: 0xefe2c0 } },
    { fh: 1.24, tk: .7, nl: 1.12, sk: [.95, .68, .66, .58, .6], deep: 0, teeth: .7, tl: 1, tr: .66, arm: 1.35, lt: .6, eye: 1.4, bulk: 1, col: { b: 0x98903f, d: 0x57502a } }, { fh: 1.1, tk: .86, nl: 1.05, sk: [.98, .86, .82, .82, .8], tl: 1, tr: .82, arm: 1.1, lt: .8, eye: 1.15, bulk: 1.05 }],
  allo: [{ fh: 1.12, tk: .8, nl: 1.1, nu: 1.15, sk: [1.12, 1.4, 1.5, 1.1, 1.3], teeth: .5, tl: .8, arm: 1.35, lt: .75, eye: 2 }, { fh: 1.12, tk: .84, nl: 1, sk: [1, .95, 1, .9, 1], tl: .95, lt: .8, eye: 1.4 }, { fh: 1.05, tk: .92, nl: 1, sk: [1, .97, 1, .95, 1], lt: .9, eye: 1.1 }],
  /* Ceratosaurus: the nose blade starts as a bump */
  cerato: [{ fh: .94, tk: .98, nl: .8, sk: [1.05, 1.45, 1.6, 1.3, 1.5], teeth: .5, tl: .72, tr: 1.15, arm: .8, lt: .9, nhorn: .5, eye: 2 }, { fh: 1.1, tk: .88, nl: .95, sk: [.95, 1, 1.05, .95, 1], lt: .85, nhorn: .55, eye: 1.4 }, { fh: 1.05, tk: .94, nl: 1, sk: [1, 1, 1, 1, 1], nhorn: .8, eye: 1.1 }],
  /* Spinosaurus: a low ridge instead of a sail (no hatchling is known; guessed from other tall-spined animals) */
  spino: [{ fh: 1.08, tk: 1, nl: .66, bl: .82, sk: [.86, 1.7, 1.8, 1.5, 1.6], tl: .74, lt: .85, sail: .2, fin: .55, eye: 2 }, { fh: 1.08, tk: .95, nl: .85, sk: [.85, 1.1, 1.1, 1, 1.05], sail: .42, fin: .75, eye: 1.4 }, { fh: 1.03, tk: .98, nl: .95, sk: [.95, 1, 1, 1, 1], sail: .72, fin: .9, eye: 1.1 }],
  /* Utahraptor: a downy hatchling with stub wings and a small toe claw (feathering inferred from smaller dromaeosaurs) */
  utah: [{ fh: 1.04, tk: 1.02, nl: .82, sk: [.98, 1.4, 1.45, 1.15, 1.3], teeth: .5, tl: .62, arm: .62, lt: .85, eye: 2, sickle: .5, coat: 1.6, col: { b: 0xb8a68c, d: 0x7c6a54, l: 0xd8c8b0, belly: 0xece2d0, mark: 0x8a785e, f: 0x9a886e, f2: 0xd8ccb8 } }, { fh: 1.1, tk: .9, nl: .95, sk: [.95, 1.05, 1.1, 1, 1.05], tl: .85, arm: .8, lt: .85, eye: 1.4, sickle: .7 }, { fh: 1.05, tk: .94, nl: 1, sk: [1, 1, 1, 1, 1], tl: .95, arm: .93, eye: 1.1, sickle: .88 }],
  /* Baryonyx: a short-snouted young whose jaws stretch and thumb claws grow (no hatchling is known; guessed from crocodile-like snout growth) */
  bary: [{ fh: 1.06, tk: .98, nl: .66, sk: [.74, 1.75, 1.7, 1.6, 1.5], tl: .72, arm: .8, lt: .85, eye: 2.1, claw: .5 }, { fh: 1.1, tk: .88, nl: .85, sk: [.85, 1.15, 1.15, 1.1, 1.1], tl: .9, arm: .9, lt: .85, eye: 1.45, claw: .7 }, { fh: 1.04, tk: .94, nl: .95, sk: [.95, 1, 1, 1, 1], tl: .97, eye: 1.15, claw: .88 }],
  /* Stegosaurus: low plates and stub spikes that rise with age (the plate growth is a guess) */
  stego: [{ qs: 1.5, bodyH: .92, bodyW: 1.02, legs: .94, tail: .72, tailR: .9, plate: .3, spike: .3, eye: 1.8 }, { qs: 1.22, bodyH: .94, bodyW: .94, legs: 1, tail: .88, tailR: .9, plate: .55, spike: .55, eye: 1.4 }, { qs: 1.07, bodyH: .97, bodyW: .96, legs: 1, tail: .97, tailR: .96, plate: .8, spike: .8, eye: 1.15 }],
  /* Triceratops: big-eyed short face, stub horns, short frill with a scalloped rim; the horns lengthen curving back, then turn forward (Horner & Goodwin 2006) */
  trike: [{ qs: 1.24, bodyH: 1.02, bodyW: .92, legs: 1.08, tail: .7, frill: .66, horn: .26, back: .6, nose: .2, cheek: .4, scal: 1.9, snout: .74, eye: 2 }, { qs: 1.1, bodyH: .98, bodyW: .9, legs: 1.05, tail: .85, frill: .68, horn: .5, back: .95, nose: .5, cheek: .7, scal: 1.6, snout: .88, eye: 1.4 }, { qs: 1.03, bodyH: .97, bodyW: .94, legs: 1.02, tail: 1, frill: .86, horn: .8, back: .35, nose: .8, cheek: .9, scal: 1.25, snout: .96, eye: 1.15 }],
  /* Ankylosaurus: low and round with small loose studs and no club; club bones only fuse late (Arbour & Currie 2013; Pinacosaurus young have no clubs) */
  anky: [{ sk: [1.3, 1.6, 1.12], bodyH: 1.12, bodyW: .84, legs: 1.05, tail: .8, tailR: .72, arm: [.42, .3], club: 0, eye: 1.9 }, { sk: [1.12, 1.25, 1.04], bodyH: 1.05, bodyW: .9, legs: 1.03, tail: .95, tailR: .85, arm: [.68, .6], club: 0, eye: 1.4 }, { sk: [1.04, 1.08, 1], bodyH: 1, bodyW: .96, legs: 1, tail: 1, tailR: .95, arm: [.88, .85], club: .5, eye: 1.15 }] };

function quad(B, o) { const R = copy(B), H0 = B.hipH, dy = B.hipH * (o.legs - 1), Y = y => y + dy, mid = 1.0 * H0;
  R.hipH += dy; R.shH += dy; R.hl = B.hl.map(v => v * o.legs); R.fl = B.fl.map(v => v * o.legs); R.hipW *= o.bodyW; R.shW *= o.bodyW;
  R.body = B.body.map(([x, y, h, w]) => [x, Y(y), h * o.bodyH, w * o.bodyW]); if (B.bd) R.bd = B.bd.map(([x, t, b, w, p]) => { const c = (t + b) / 2, h = (t - b) / 2 * o.bodyH; return p == null ? [x, Y(c + h), Y(c - h), w * o.bodyW] : [x, Y(c + h), Y(c - h), w * o.bodyW, p] });
  R.neck = B.neck.map(([x, y]) => [x, Y(y)]); R.tail.L *= o.tail; R.tail.r0 *= o.tailR ?? .85;
  if (o.plate) { R.pl = B.pl.map(([x, h, w]) => [x, h * o.plate, w * (.35 + .65 * o.plate)]); R.spk *= o.spike }
  if (o.qs) R.qs = o.qs; if (o.sk) { R.skull.l *= o.sk[0]; R.skull.h *= o.sk[1]; R.skull.w *= o.sk[2]; R.jawL *= o.sk[0] } return R }

export const hasYoung = key => !!SHEET[key];
const YK = (key, st) => key + '~' + st;
/** rig key of an animal at a growth stage (0 hatchling, 1 juvenile, 2 subadult, 3 adult) */
export function rigYoung(key, st) { const o = SHEET[key] && SHEET[key][st]; if (!o) return key; const k = YK(key, st); if (!RIG[k]) { const B = RIG[key]; RIG[k] = B.quad ? quad(B, o) : biped(B, o); if (o.col) Object.assign(RIG[k].col, o.col) } return k }

/* the young's own model, unscaled (metres of the adult sheet) */
export function buildYoung(key, st) { const o = SHEET[key] && SHEET[key][st], m = build(rigYoung(key, st)); if (!o) return m; const j = m.userData.j, head = j.head;
  // eyes grow slower than the skull, so young animals have big ones
  if (o.eye) for (const e of head.children) { const g = e.geometry; if (g && g.type === 'SphereGeometry' && e.material.color && isEye(e, j.R)) { e.scale.multiplyScalar(1 + (o.eye - 1) * .62); e.position.z *= 1.03 } }
  if (key === 'trike') trikeHead(j, o); if (key === 'anky') ankyArmour(j, o); return m }
function isEye(e, R) { const c = e.material.color.getHex(); return c === new THREE.Color(R.col.eye).getHex() || ((c === 0x14100a || c === 0x120e0a) && e.position.x < R.skull.l * .55 * (R.qs ?? 1)) }

function trikeHead(j, o) { const S = j.sq, h = j.head, s = j.R.qs ?? 1, ch = h.children, base = V(.16, .26, 0).multiplyScalar(s), i0 = ch.indexOf(j.frill);
  j.frill.scale.set(o.frill, o.frill, .5 + .5 * o.frill); j.frill.position.set(base.x * (1 - o.frill), base.y * (1 - o.frill), 0);
  for (let i = i0 + 1; i < ch.length && ch[i].geometry.type === 'ConeGeometry'; i++) { const c = ch[i], z = .5 + .5 * o.frill; c.position.set(base.x + (c.position.x - base.x) * o.frill, base.y + (c.position.y - base.y) * o.frill, c.position.z * z); c.scale.multiplyScalar(o.scal * (.45 + .55 * o.frill)) }
  // horns shrink towards their base and lean back
  const grow = (m, p, k, rz) => { m.scale.set(k, k, k); m.rotation.z = rz; m.updateMatrix(); const q = p.clone().multiplyScalar(k).applyEuler(m.rotation); m.position.copy(p).sub(q) };
  for (const [n, sd] of [['lhorn', -1], ['rhorn', 1]]) { const t = S.horns[n], i = ch.indexOf(t), a = V(.4, .36, sd * .2).multiplyScalar(s); grow(ch[i - 1], a, o.horn, o.back); grow(t, a, o.horn, o.back); grow(ch[i + 1], V(.2, -.14, sd * .4).multiplyScalar(s), o.cheek, 0) }
  grow(ch[ch.length - 1], V(1.06, .3, 0).multiplyScalar(s), o.nose, 0);
  // short face: the snout stations move back towards the eyes
  const X0 = .42 * s, sq = x => x > X0 ? X0 + (x - X0) * o.snout : x; for (const q of S.st) if (q.part === 'head') q.g.position.x = sq(q.g.position.x); for (const q of S.jst) q.g.position.x = q.g.position.x > .2 * s ? .2 * s + (q.g.position.x - .2 * s) * o.snout : q.g.position.x;
  for (const c of ch) if (c.geometry && c.geometry.type === 'SphereGeometry') c.position.x = sq(c.position.x); ch[ch.length - 1].position.x += sq(1.06 * s) - 1.06 * s }

function ankyArmour(j, o) { const A = j.ank, [size, h] = o.arm; for (const q of A.osteo) { if (q.t === 'tile') continue; const sp = q.t === 'spine'; q.l *= size * (sp ? .8 : 1); q.w *= size; q.h *= h * (sp ? .8 : 1) }
  for (const b of A.bands) b.m.visible = o.club > 0; if (o.club) A.club.scale.setScalar(o.club); else A.club.visible = false }
