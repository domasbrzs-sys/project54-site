// Jurassic Arena v0.38 sculpted theropod skin (Domas 17 Dec: "the models are very sloppy ... it looks like just the mouth is
// turning but the head is looking the same way"). One continuous surface from the tail tip through the hips, belly, chest and
// neck to the snout tip, so the whole skull (braincase, cheeks, eyes, snout) is one piece that turns with the neck; a separate
// lofted lower jaw; lofted legs (thigh drumstick, knee, calf, ankle, foot) and arms. Built on the rig's existing joints, so the
// animation code, hit boxes and checks are unchanged; the old blob parts are kept for the sim/separation code but not drawn.
import * as THREE from './three.module.min.js';
import { hideTex } from './hides.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HIDE = 5; // three.js layer the old parts move to: updated but never drawn

/* v0.39 carapace hide (Domas 17 Dec: "make the dinosaurs more detailed, use carapace style"). One procedural tile in "scale cells":
   CX cells along the body (u 0..1) by CY cells round it (v 0..1; v .5 = spine, v 0/1 = belly seam). The lofts set u from the local girth
   (Loft.update), so a cell is square on the skin everywhere and scales get smaller where the body is thin (tail tip, legs, snout).
   Spine: two staggered rows of big keeled plates; flanks: staggered rows of rounded scales with raised feature scales; belly: transverse
   scutes. Greyscale colour map (multiplied with the vertex colours) + bump map, shared by every animal. */
export const CX = 8, CY = 42; let CARA = null;
export function carapaceTex() { if (CARA) return CARA;
  const W = 512, H = 2048, col = new Uint8ClampedArray(W * H * 4), bmp = new Uint8ClampedArray(W * H * 4);
  const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
  const rr = (px, py, bx, by, r) => { const qx = Math.abs(px) - bx + r, qy = Math.abs(py) - by + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r };
  const DH = 3.4, DR = 2, BH = 7.5, DW = 4, BW = 1, BRH = 2.5;
  for (let y = 0; y < H; y++) { const Y = (y + .5) / H * CY, d = Math.abs(Y - CY / 2);
    for (let x = 0; x < W; x++) { const X = (x + .5) / W * CX; let sd, id, keel = 0, dome = 1, base, sz, DPL = d < DH * DR;
      if (d < DH * DR) { // dorsal armour: DR rows of big plates each side of the spine, staggered; keels on the inner two rows
        const sg = Y > CY / 2 ? 1 : 0, r = Math.floor(d / DH), fv = d / DH - r, cu = X / DW + (r + sg) * .5, ci = Math.floor(cu), fu = cu - ci; sz = DH;
        sd = rr((fu - .5) * DW, (fv - .5) * DH, DW * .45, DH * .43, .5); id = hash(ci, sg * 8 + r, 1);
        keel = (r < 2 ? 1 - r * .4 : 0) * Math.exp(-(((fv - .5) / .17) ** 2)) * Math.max(0, 1 - Math.abs(fu - .5) * 1.5); base = .9 + .03 * r; dome = 1.3 }
      else if (d > CY / 2 - BH) { // belly: transverse scutes in a grid, symmetric about the seam
        const b = CY / 2 - d, rj = Math.floor(b / BRH), fv = b / BRH - rj, cu = X / BW, ci = Math.floor(cu), fu = cu - ci; sz = BW;
        sd = rr((fu - .5) * BW, (fv - .5) * BRH, BW * .45, BRH * .46, .3); id = hash(ci, rj, 3); dome = .5; base = 1.02 }
      else { // flank scales: staggered rows of rounded scales; ~1 in 9 is a bigger raised feature scale
        const t = d - DH * DR, rj = Math.floor(t), fv = t - rj, sg = Y > CY / 2 ? 1 : 0, cu = X + (rj % 2) * .5, ci = Math.floor(cu), fu = cu - ci; id = hash(ci, rj * 2 + sg, 2); sz = 1;
        const sh = .86 + .1 * hash(ci, rj * 2 + sg, 7); sd = rr(fu - .5, fv - .5, .5 * sh, .47 * sh, .3);
        if (id > .89 && t < 12) { dome = 1.7; keel = .6 * Math.exp(-(((fu - .5) / .22) ** 2 + ((fv - .5) / .26) ** 2)) } base = .97 - .06 * Math.min(1, t / 16) }
      const g = .07, inside = Math.max(0, Math.min(1, -sd / g)), r01 = Math.min(1, Math.max(0, 1 + sd / (sz * .5))), n = hash(x, y, 9) * .05;
      const h = inside * (.5 + .5 * dome * (1 - r01 * r01)) * .75 + keel * .3 + n * .3;
      const c = inside * (base * (.84 + id * .16) * (.88 + .12 * (1 - r01)) + keel * .16 + (DPL ? .1 * Math.max(0, r01 - .75) * 4 : 0)) + (1 - inside) * .66 - n * .5, o = (y * W + x) * 4;
      col[o] = col[o + 1] = col[o + 2] = Math.round(255 * Math.max(0, Math.min(1, c))); col[o + 3] = 255;
      bmp[o] = bmp[o + 1] = bmp[o + 2] = Math.round(255 * Math.max(0, Math.min(1, h))); bmp[o + 3] = 255 } }
  const mk = a => { const t = new THREE.DataTexture(a, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t };
  CARA = { map: mk(col), bump: mk(bmp) }; return CARA }

/* a cross-section: rs points [z, y] round the centre, superellipse with separate top / bottom / half width, plus radial bumps */
export function section(rs, { top, bot, w, p = .85, pb, bumps = [] }) {
  const out = []; for (let k = 0; k < rs; k++) { const a = k / rs * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), pe = c >= 0 ? p : (pb ?? p);
    let z = w * Math.sign(s) * Math.abs(s) ** pe, y = (c >= 0 ? top : bot) * Math.sign(c) * Math.abs(c) ** pe;
    let d = 0; for (const b of bumps) { let da = Math.abs(a - b.a); da = Math.min(da, Math.PI * 2 - da); d += b.h * Math.exp(-((da / b.w) ** 2)) }
    if (d) { const r = Math.hypot(z, y) || 1; z += z / r * d; y += y / r * d } out.push([z, y]) } return out }

/* a lofted surface through stations; each frame: centres (Vector3), reference axes and shapes are given per station */
export class Loft {
  /* v0.39: each ring has rs+1 vertices (a duplicate seam column under the belly) so the scale texture can wrap; uv u = metres along, v = round */
  constructor(parent, mat, nSt, rs, sub, caps = [1, 1], tile = 4) { this.rs = rs; this.sub = sub; this.cmin = .03; this.nSt = nSt; this.tile = tile; const N = (nSt - 1) * sub + 1, R1 = rs + 1; this.N = N; this.R1 = R1; this.caps = caps;
    const nv = N * R1 + 2, pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), tf = new Float32Array(nv), idx = [];
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < rs; k++) { const a = i * R1 + k, b = a + 1, c = a + R1, d = b + R1; idx.push(a, b, c, b, d, c) }
    const c0 = N * R1, c1 = c0 + 1; if (caps[0]) for (let k = 0; k < rs; k++) idx.push(c0, k + 1, k); if (caps[1]) for (let k = 0; k < rs; k++) { const o = (N - 1) * R1; idx.push(c1, o + k, o + k + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('tf', new THREE.BufferAttribute(tf, 1)); g.setIndex(idx);
    this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; parent.add(this.m) }
  /* P: centres, A: reference axes, S: shapes (arrays of [z,y], index 0 = top), sideRef: A is the side axis (legs) instead of the up axis (body);
     colFn(u, shape index, z, y, shape extent, arc length) -> [r,g,b] called once */
  update(P, A, S, sideRef, colFn, NR) { const n = P.length, rs = this.rs, R1 = this.R1, sub = this.sub, G = this.m.geometry, tfa = G.attributes.tf.array, pos = G.attributes.position.array, col = G.attributes.color.array, uv = G.attributes.uv.array;
    const cr = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3) };
    const C = [], R = [], SH = [], NN = [];
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < (i === n - 2 ? sub + 1 : sub); s++) { const t = s / sub, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)];
      C.push(V(cr(a.x, b.x, c.x, d.x, t), cr(a.y, b.y, c.y, d.y, t), cr(a.z, b.z, c.z, d.z, t))); R.push(A[i].clone().lerp(A[i + 1], t).normalize()); NN.push(NR && (NR[i] || NR[i + 1]) ? [NR[i], NR[i + 1], t] : null);
      const sa = S[Math.max(0, i - 1)], s0 = S[i], s1 = S[i + 1], sd = S[Math.min(n - 1, i + 2)]; SH.push(s0.map((q, k) => [Math.max(.2 * Math.abs(q[0]), Math.abs(cr(sa[k][0], q[0], s1[k][0], sd[k][0], t))) * Math.sign(q[0] || s1[k][0]), cr(sa[k][1], q[1], s1[k][1], sd[k][1], t)])) }
    const N = C.length, first = !this.colDone, doUV = !this.uvDone; let arc = 0; this.C = C;
    for (let i = 0; i < N; i++) { const tg = C[Math.min(N - 1, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize(); let side, up;
      if (NN[i]) { const [n0, n1, t] = NN[i], a0 = n0 || tg, a1 = n1 || tg; tg.copy(a0).lerp(a1, t).normalize() }/* v0.38b: skull rings stay square to the skull, so a skull that is taller at the back doesn't fold */
      if (sideRef) { const rr = R[i].clone(), dd = Math.abs(tg.dot(rr)); if (dd > .6) { const w2 = sm((dd - .6) / .3), fb = V(1, 0, 0).addScaledVector(tg, -tg.dot(V(1, 0, 0))).normalize().cross(tg); if (fb.dot(rr) < 0) fb.negate(); rr.lerp(fb, w2) }/* v0.40b: a thigh swung sideways (along the side axis) no longer flattens its skin */ side = rr.addScaledVector(tg, -tg.dot(rr)).normalize(); up = side.clone().cross(tg).normalize() } else { side = tg.clone().cross(R[i]).normalize(); up = side.clone().cross(tg).normalize() }
      if (i) arc += C[i].distanceTo(C[i - 1]);
      if (doUV) { let per = 0; const sh = SH[i]; for (let k = 0; k < rs; k++) { const p0 = sh[k], p1 = sh[(k + 1) % rs]; per += Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) } per = Math.max(per, .05);
        if (i) this.uu += C[i].distanceTo(C[i - 1]) * CY / (CX * (per + this.per0) / 2) / this.tile; else this.uu = 0; this.per0 = per; this.tfi = sm((per / CY / this.cmin - 1) / 1.5) }
      let ext = 0; if (first) for (const q of SH[i]) ext = Math.max(ext, Math.abs(q[1]));
      for (let k = 0; k <= rs; k++) { const sk = (k + rs / 2) % rs, [z, y] = SH[i][sk], o = (i * R1 + k) * 3; pos[o] = C[i].x + side.x * z + up.x * y; pos[o + 1] = C[i].y + side.y * z + up.y * y; pos[o + 2] = C[i].z + side.z * z + up.z * y;
        if (first) { const c = colFn(i / (N - 1), sk, z, y, ext || 1, arc); if (c.plain) (this.pl ||= new Uint8Array(N * R1))[i * R1 + k] = 1; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2] } if (doUV) { uv[(i * R1 + k) * 2] = this.uu; uv[(i * R1 + k) * 2 + 1] = k / rs; tfa[i * R1 + k] = this.tfi } } }
    // end caps: a centre point pushed out a little along the axis
    for (const [ci, ri, dir] of [[N * R1, 0, -1], [N * R1 + 1, N - 1, 1]]) { const tg = C[Math.min(N - 1, ri + 1)].clone().sub(C[Math.max(0, ri - 1)]).normalize(), c = V(), vp = k => V(pos[(ri * R1 + k) * 3], pos[(ri * R1 + k) * 3 + 1], pos[(ri * R1 + k) * 3 + 2]); for (let k = 0; k < rs; k++) c.add(vp(k)); c.multiplyScalar(1 / rs);
      let r = 0; for (let k = 0; k < rs; k++) r = Math.max(r, c.distanceTo(vp(k))); c.addScaledVector(tg, dir * r * (this.capB?.[ri ? 1 : 0] ?? .45));
      pos[ci * 3] = c.x; pos[ci * 3 + 1] = c.y; pos[ci * 3 + 2] = c.z; if (first) { col[ci * 3] = col[ri * R1 * 3]; col[ci * 3 + 1] = col[ri * R1 * 3 + 1]; col[ci * 3 + 2] = col[ri * R1 * 3 + 2]; } if (doUV) { uv[ci * 2] = uv[ri * R1 * 2]; uv[ci * 2 + 1] = .5; tfa[ci] = 0 } }
    if (first && this.pl && this.plainMat) { /* v0.39: faces whose four corners are mouth/tongue go to a second group drawn without the hide texture */
      const A2 = [], B2 = []; for (let i = 0; i < N - 1; i++) for (let k = 0; k < rs; k++) { const a = i * R1 + k, b = a + 1, c = a + R1, d = b + R1, P = this.pl; (P[a] && P[b] && P[c] && P[d] ? B2 : A2).push(a, b, c, b, d, c) }
      const old = G.index.array, capI = Array.from(old.slice((N - 1) * rs * 6)); G.setIndex(A2.concat(capI, B2)); G.clearGroups(); G.addGroup(0, A2.length + capI.length, 0); G.addGroup(A2.length + capI.length, B2.length, 1); this.m.material = [this.m.material, this.plainMat] }
    G.attributes.position.needsUpdate = true; if (first) { G.attributes.color.needsUpdate = true; this.colDone = 1 } if (doUV) { G.attributes.uv.needsUpdate = true; G.attributes.tf.needsUpdate = true; if (arc > .01 && (this.nUp = (this.nUp || 0) + 1) > 2) this.uvDone = 1 } G.computeVertexNormals();
    { const nm = G.attributes.normal.array; for (let i = 0; i < N; i++) { const a = i * R1 * 3, b = (i * R1 + rs) * 3; for (let c = 0; c < 3; c++) { const v = (nm[a + c] + nm[b + c]) / 2; nm[a + c] = nm[b + c] = v } } }/* seam: one shared normal */
    G.computeBoundingSphere() }
  /* world-free helper: vertex k of ring i (k = shape index; 0 = top) */
  vtx(i, sk) { const k = (sk + this.rs / 2) % this.rs, o = (i * this.R1 + k) * 3, p = this.m.geometry.attributes.position.array; return V(p[o], p[o + 1], p[o + 2]) }
  nrm(i, sk) { const k = (sk + this.rs / 2) % this.rs, o = (i * this.R1 + k) * 3, p = this.m.geometry.attributes.normal.array; return V(p[o], p[o + 1], p[o + 2]) }
}

const col3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) };

/* skull profile in head space (origin at the end of the neck, +x along the snout). Returns stations {x, top, bot, w, bumps} where
   top/bot are absolute heights. deep (T. rex): tall, very wide behind the eyes, short broad snout. wedge (allosauroids,
   carcharodontosaurs): long, narrow, deep, straight sloping top. */
function skullProfile(R) { const K = R.skull, L = K.l, H = K.h, W = K.w, ym = -H * .12, sH = K.snoutH, sW = K.snoutW, q = R.q ?? 1;
  if (K.deep) return { ym, st: [/* v0.38b T. rex: broad deep rear skull, keyhole narrowing in front of forward-facing eyes, short deep snout */
    { x: -.04 * L, top: H * .5, bot: -H * .36, w: W * .5 },
    { x: .14 * L, top: H * .7, bot: -H * .34, w: W * .72, bumps: [{ a: Math.PI * .5, h: W * .04, w: .35 }, { a: Math.PI * 1.5, h: W * .04, w: .35 }] },
    { x: .3 * L, top: H * .68, bot: ym - H * .07, w: W * .46, brow: 1 },
    { x: .5 * L, top: ym + sH * 1.02, bot: ym - H * .08, w: sW * .6 },
    { x: .72 * L, top: ym + sH * .94, bot: ym - H * .08, w: sW * .58 },
    { x: .9 * L, top: ym + sH * .8, bot: ym - H * .07, w: sW * .54 },
    { x: 1.0 * L, top: ym + sH * .5, bot: ym - H * .03, w: sW * .4 }], jaw: [.46, .32], eyeX: .3, nostX: .9, eyeF: 1 };
  if (K.spino) return { ym, st: [/* v0.43 spinosaurid (Baryonyx): short braincase, eyes far back, long low narrow snout with a small nasal crest,
       a notch behind the expanded terminal rosette, nostrils set back */
    { x: -.02 * L, top: H * .5, bot: -H * .55, w: W * .5 },
    { x: .1 * L, top: H * .66, bot: -H * .6, w: W * .52, bumps: [{ a: Math.PI * .5, h: W * .03, w: .35 }, { a: Math.PI * 1.5, h: W * .03, w: .35 }] },
    { x: .22 * L, top: H * .6, bot: ym - H * .08, w: W * .42, brow: 1 },
    { x: .36 * L, top: ym + sH * 1.1, bot: ym - H * .07, w: sW * .62, bumps: [{ a: 0, h: sH * .26, w: .2 }] },/* v0.51: the small crest sits just in front of the eyes, the snout falls evenly from there to the notch */
    { x: .5 * L, top: ym + sH * .97, bot: ym - H * .06, w: sW * .52, bumps: [{ a: 0, h: sH * .1, w: .2 }] },
    { x: .64 * L, top: ym + sH * .84, bot: ym - H * .05, w: sW * .45 },
    { x: .78 * L, top: ym + sH * .7, bot: ym - H * .03, w: sW * .36 },
    { x: .9 * L, top: ym + sH * .74, bot: ym - H * .07, w: sW * .56 },
    { x: 1.0 * L, top: ym + sH * .42, bot: ym - H * .04, w: sW * .42 }], jaw: [.42, .3], eyeX: .2, nostX: .66 };
  return { ym, st: [
    { x: -.02 * L, top: H * .42, bot: -H * .5, w: W * .46 },
    { x: .12 * L, top: H * .66, bot: -H * .6, w: W * .5, bumps: [{ a: Math.PI * .5, h: W * .03, w: .35 }, { a: Math.PI * 1.5, h: W * .03, w: .35 }] },
    { x: .27 * L, top: H * .64, bot: ym - H * .05, w: W * .44, brow: 1 },
    { x: .45 * L, top: ym + sH * 1.02, bot: ym - H * .05, w: sW * .56 },
    { x: .66 * L, top: ym + sH * .88, bot: ym - H * .05, w: sW * .5 },
    { x: .86 * L, top: ym + sH * .62, bot: ym - H * .04, w: sW * .44 },
    { x: 1.0 * L, top: ym + sH * .36, bot: ym - H * .03, w: sW * .3 }], jaw: [.5, .36], eyeX: .27, nostX: .9 } }

/* v0.51: the hide material, shared with the four-legged sculpt (quad3d.js). R.hide: undefined = v0.39 carapace, 'scale' | 'mosaic' | 'feather' (hides.js) */
export function mkSkin(R) { const CT = globalThis.NOCARA ? null : R.hide ? hideTex(R.hide) : carapaceTex(), skin = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, ...(CT ? { map: CT.map, bumpMap: CT.bump, bumpScale: R.bumpS ?? 2.2 } : {}) });
  if (CT) { skin.color.setScalar(1.12 * (R.hideL ?? 1)); /* v0.39b: per-vertex fade (attribute tf) of the hide where scales would be tinier than ~3 cm: tail tip, snout tip, fingers */
    skin.onBeforeCompile = sh => { sh.uniforms.bumpScale0 = sh.uniforms.bumpScale;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tf;\nvarying float vTf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTf = tf;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTf;').replace('uniform float bumpScale;', 'uniform float bumpScale0;\n#define bumpScale (bumpScale0 * vTf)')
        .replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor *= mix(vec4(1.0), texture2D(map, vMapUv), vTf);\n#endif') }; skin.customProgramCacheKey = () => 'cara1' } return skin }

export function sculpt(j) {
  const R = j.R, C = R.col, q = R.q ?? 1, K = R.skull, rs = 20, M = j.M, BK = R.bulk ?? 1;
  // hide the old blob parts from the camera (kept: toes, claws, the sail and tail fins)
  const keep = new Set(); for (const L of j.legs) { L.toes.forEach(o => keep.add(o)); L.claw.forEach(o => keep.add(o)); if (L.sk) keep.add(L.sk) } for (const A of j.arms) keep.add(A.cl);
  if (j.sail) keep.add(j.sail);
  j.root.traverse(o => { if (o.isMesh && !keep.has(o) && !(R.sail && !R.sail.pts && o.parent === j.pelvis && o.geometry.type === 'BoxGeometry')) o.layers.set(HIDE) });
  const skin = mkSkin(R), plain = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), TL = 1; const PL = c => (c.plain = 1, c), LM = c => new THREE.MeshLambertMaterial({ color: c });
  const cB = col3(C.b), cD = col3(C.d), cL = col3(C.belly), cMo = col3(C.mouth), cTo = mix(col3(C.mouth), [1, .75, .7], .35);
  const PAT = (x, a, cy) => { const m = R.marks, X = x / q; if (cy < -.2) return 1; if (m === 'bands') return Math.cos(X * 2.3) > .55 ? .72 : 1;
    if (m === 'stripes') return Math.cos(X * 4.2 + cy * 1.4) > .66 ? .74 : 1; const s = Math.sin(X * 2.1 + 1.7 * Math.sin(a * 3)) * Math.sin(a * 5 + X * .9); return s > .6 ? .74 : 1 };
  const shadeCol = (cy, x, a) => { let c = cy > .55 ? mix(cB, cD, sm((cy - .55) / .45) * .55) : cy < -.3 ? mix(cB, cL, .85 * sm((-.3 - cy) / .5)) : cB.slice(); const f = PAT(x, a, cy); return c.map(v => v * f) };
  const S = { rs };
  /* v0.51 neural-spine ridge (Acrocanthosaurus, Suchomimus, Baryonyx): part of the skin, thick and muscular, not a separate sail. R.rdg heights in
     fractions of body length at neck / chest / mid-trunk / trunk / hips / tail base; it fades out at R.rdg.end of the tail. R.tail.fin (Spinosaurus):
     total depth of the tail at its base, middle and end, as a tall thin paddle in the same skin */
  const RG = R.rdg, rb = h => RG && h ? [{ a: 0, h: h * R.len, w: RG.w ?? .42 }] : [], FN = R.tail.fin;
  const tailB = (i, r) => { const n = R.tail.n, k = i / (n - 1), o = []; if (RG && RG.tail) o.push(...rb(RG.tail * Math.max(0, 1 - k / (RG.end ?? .5))));
    if (FN) { const d = k < .5 ? FN[0] + (FN[1] - FN[0]) * k * 2 : FN[1] + (FN[2] - FN[1]) * (k * 2 - 1), ex = Math.max(0, d - r * 2.1) * (k < .1 ? .75 : k > .99 ? .72 : 1); o.push({ a: 0, h: ex * .72, w: .36 }, { a: Math.PI, h: ex * .28, w: .36 }) } return o };
  /* ---- main loft: tail tip -> tail joints -> hips -> trunk -> chest -> neck -> skull -> snout tip ---- */
  const T = R.trunk, Ch = R.chest, st = [], sl = R.tail.L / R.tail.n, tl = j.tail;
  { const last = tl[tl.length - 1], g = new THREE.Group(); g.position.set(-sl * .98, 0, 0); last.add(g); st.push({ g, sh: section(rs, { top: R.tail.r1 * (R.lvl ? .4 : .9), bot: R.tail.r1 * (R.lvl ? .4 : .9), w: R.tail.r1 * (R.lvl ? .35 : .7), p: 1, bumps: FN ? [{ a: 0, h: FN[2] * .1, w: .36 }, { a: Math.PI, h: FN[2] * .04, w: .36 }] : [] }), part: 'tail' }) }
  for (let i = tl.length - 1; i >= 0; i--) { const r = tl[i].userData.r; const tb = 1 + (BK - 1) * .7 * (1 - i / tl.length); st.push({ g: tl[i], sh: section(rs, { top: r * (R.lvl ? 1.04 : i ? 1.08 : .92) * tb, bot: r * (1.12 + .1 * (1 - i / tl.length)) * tb, w: r * .82 * tb * (FN ? .8 : 1), p: .95, bumps: tailB(i, r) }), part: 'tail' }) }
  const pk = (x, y) => { const g = new THREE.Group(); g.position.set(x - R.hipX, y - R.hipH, 0); j.pelvis.add(g); return g };
  /* v0.51 R.lvl: the back runs in one gentle arch from the tail base to the neck (theropod dorsal columns are close to level); it used to sag between them */
  const tb0 = [R.hipX - .45 * q, R.hipH + .15 * q + tl[0].userData.r * 1.04 * BK], nb0 = [R.neck[0][0], R.neck[0][1] + R.neckR[0] * (R.lvl ? 1.02 : .78)], lv = (x, cy, top) => { if (!R.lvl) return top; const u = Math.max(0, Math.min(1, (x - tb0[0]) / (nb0[0] - tb0[0]))); return Math.max(top, tb0[1] + (nb0[1] - tb0[1]) * u * (.8 + .2 * u) + Math.sin(Math.PI * u) * T.h * .12 - cy) };
  const node = (x, cy, top, bot, w, h) => st.push({ g: pk(x, cy), sh: section(rs, { top: lv(x, cy, top), bot, w, p: .85, bumps: rb(h) }), part: 'body' });
  node(R.hipX, R.hipH + .1 * q, T.h * .64, T.h * 1.06, T.w * .8 * (R.lvl ? 1.08 : 1), RG?.hip);
  node(T.x, T.y - T.h * .06, T.h * .68, T.h * 1.14, T.w * .98 * BK, RG?.trunk);
  node((T.x + Ch.x) / 2, (T.y + Ch.y) / 2 - T.h * .06, T.h * .72, T.h * 1.12, T.w * 1.0 * BK, RG?.mid);
  node(Ch.x, Ch.y, Ch.h * .95, Ch.h * (R.lvl ? 1.02 : 1.15), Ch.w * 1.02, RG?.chest);
  j.neck.forEach((g, i) => { const r = R.neckR[i]; if (i === j.neck.length - 1) return; st.push({ g, sh: section(rs, { top: r * (.78 - i * .12 + (R.lvl && !i ? .24 : 0)), bot: r * (.95 - i * .16 + (R.lvl && !i ? .12 : 0)), w: r * (.74 - i * .14), p: .85, bumps: rb(RG && RG.neck * (i ? .55 : 1)) }), part: 'neck' }) });
  const SP = skullProfile(R), hst = [];
  for (const s of SP.st) { const g = new THREE.Group(), cy = (s.top + s.bot) / 2; g.position.set(s.x, cy, 0); j.head.add(g);
    const bumps = (s.bumps || []).slice(); if (s.brow && !globalThis.NOBROW) for (const sg of [1, -1]) bumps.push({ a: Math.PI * (sg > 0 ? .3 : 1.7), h: K.w * .05, w: .4 });
    const e = { g, sh: section(rs, { top: s.top - cy, bot: cy - s.bot, w: s.w, p: .78, pb: .5, bumps }), part: 'head', x: s.x }; st.push(e); hst.push({ ...s, cy }) }
  S.main = new Loft(j.root, skin, st.length, rs, 5, [1, 1], TL); S.main.plainMat = plain; S.st = st;
  const mouthX = SP.st[1].x + K.l * .06, nH = st.length - SP.st.length;
  S.mainCol = (u, k, z, y, ext, arc) => { const a = k / rs * Math.PI * 2, cy = y / ext, si = u * (st.length - 1);
    if (si > nH + 2.3 && si < st.length - 1.6 && Math.cos(a) < -.86) return PL(cMo.slice()); return shadeCol(cy, arc, a) };
  /* ---- lower jaw (jaw space: hinge at the origin, +x to the chin, top edge at y = 0) ---- */
  { const J = R.jawL, H = K.h, [dR, dC] = SP.jaw, jst = [], w0 = SP.st[1].w * .86, wS = K.snoutW * .44;
    const js = [[-.06, .02, dR * .55, w0 * .7], [.06, .03, dR, w0], [.32, .02, (dR * .7 + dC * .3), (w0 * .55 + wS * .45)], [.62, .02, dC * 1.05, wS * .95], [.86, .02, dC, wS * .85], [.99, .015, dC * .7, wS * .6]];
    for (const [x, top, d, w] of js) { const g = new THREE.Group(), h = d * H; g.position.set(x * J, (top * H - h) / 2, 0); j.jaw.add(g); jst.push({ g, sh: section(rs, { top: (top * H + h) / 2, bot: (top * H + h) / 2, w: w * .9, p: 1, pb: .7 }) }) }
    S.jaw = new Loft(j.root, skin, jst.length, rs, 3, [1, 1], TL); S.jaw.plainMat = plain; S.jst = jst;
    S.jawW = x => { const u = x / J; let i = 0; while (i < js.length - 2 && js[i + 1][0] < u) i++; const t = Math.max(0, Math.min(1, (u - js[i][0]) / (js[i + 1][0] - js[i][0]))); return (js[i][3] + (js[i + 1][3] - js[i][3]) * t) * .9 };
    S.jawCol = (u, k, z, y, ext) => { const a = k / rs * Math.PI * 2, cy = y / ext; if (Math.cos(a) > .8 && u > .08 && u < .86) return PL(cTo.slice()); return shadeCol(cy * .6 + .05, 0, a) } }
  /* ---- head details: eyes in the skin, teeth along both jaws, nostrils ---- */
  { const prof = x => { const s = SP.st; let i = 0; while (i < s.length - 2 && s[i + 1].x < x) i++; const t = Math.max(0, Math.min(1, (x - s[i].x) / (s[i + 1].x - s[i].x))); return { w: s[i].w + (s[i + 1].w - s[i].w) * t, top: s[i].top + (s[i + 1].top - s[i].top) * t, bot: s[i].bot + (s[i + 1].bot - s[i].bot) * t } };
    const ex = SP.eyeX * K.l, pe = prof(ex), ey = SP.ym + (pe.top - SP.ym) * (SP.eyeF ? .68 : .62), er = Math.max(q < .3 ? .0095 : .025, .095 * q * (K.deep ? 1.1 : .9)), cyE = (pe.top + pe.bot) / 2, hT = (pe.top - pe.bot) / 2, dyE = Math.min(.95, Math.max(0, (ey - cyE) / hT)), ez = pe.w * Math.pow(1 - Math.pow(dyE, 2 / .78), .78 / 2) - er * .35;
    const eyeM = LM(0x14100a), irisM = LM(C.eye);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(er, 14, 10), eyeM); e.position.set(ex, ey, s * ez); e.scale.set(1.25, .8, .7); j.head.add(e);
      const ir = new THREE.Mesh(new THREE.SphereGeometry(er * .5, 10, 8), irisM); ir.scale.set(1, 1, .5); ir.position.set(ex + er * (SP.eyeF ? .55 : .15), ey + er * .05, s * (ez + er * (SP.eyeF ? .35 : .55))); j.head.add(ir);
      const no = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), eyeM); const pn = prof(SP.nostX * K.l); no.position.set(SP.nostX * K.l, SP.ym + (pn.top - SP.ym) * .72, s * pn.w * .62); no.scale.set(.06 * q, .025 * q, .03 * q); j.head.add(no) }
    S.lipT = R.lips ? [] : null; const tM = LM(0xe6dcc0), tk = (K.teeth ?? 1) * .55, nT = K.deep ? 9 : 12, TG = new THREE.ConeGeometry(1, 1, 5);
    S.teeth = [[], []];/* upper teeth by side (0 = left), back to front, so a reel can break one (engine opt teeth) */
    for (const s of [-1, 1]) for (let i = 0; i < nT; i++) { const u = i / (nT - 1), x = K.l * (.3 + .66 * u), p = prof(x), h = .13 * q * Math.sqrt(tk) * (1 - .35 * Math.abs(u - .3)) * (K.deep ? 1.25 : 1) * (K.nhorn && u > .45 ? 1.7 : 1), t = new THREE.Mesh(TG, tM);
      t.scale.set(h * (K.deep ? .3 : .22), h, h * (K.deep ? .3 : .18)); t.rotation.x = Math.PI; t.position.set(x, SP.ym - K.h * .07 - h * .12, s * p.w * .82); j.head.add(t); S.teeth[s > 0 ? 1 : 0].push(t); if (S.lipT) S.lipT.push([t, h, t.position.y, -1]) }
    for (const s of [-1, 1]) for (let i = 0; i < nT - 1; i++) { const u = i / (nT - 2), x = R.jawL * (.2 + .74 * u), w = S.jawW(x) * .62, h = .11 * q * Math.sqrt(tk) * (K.deep ? 1.2 : 1), t = new THREE.Mesh(TG, tM);
      t.scale.set(h * .25, h, h * .2); t.position.set(x, K.h * .02 - h * .35, s * w); j.jaw.add(t); if (S.lipT) S.lipT.push([t, h, t.position.y, 1]) } }
  /* ---- cheeks: skin from the upper lip to the lower jaw behind the corner of the mouth, so an open jaw stays joined to the skull ---- */
  { const NC = 6, cg = new THREE.BufferGeometry(), pos = new Float32Array(2 * NC * 2 * 3), col = new Float32Array(2 * NC * 2 * 3), idx = [];
    for (let sd = 0; sd < 2; sd++) for (let c = 0; c < NC - 1; c++) { const b = sd * NC * 2, a0 = b + c, a1 = b + c + 1, b0 = b + NC + c, b1 = b + NC + c + 1; idx.push(a0, b0, a1, a1, b0, b1) }
    const cc = mix(cB, cL, .35); for (let i = 0; i < pos.length / 3; i++) { col[i * 3] = cc[0]; col[i * 3 + 1] = cc[1]; col[i * 3 + 2] = cc[2] }
    cg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cg.setAttribute('color', new THREE.BufferAttribute(col, 3)); cg.setIndex(idx);
    const cm = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide })); cm.frustumCulled = false; j.root.add(cm);
    const hx = j.jaw.position.x, span = K.l * .26, prof2 = x => { const s = SP.st; let i = 0; while (i < s.length - 2 && s[i + 1].x < x) i++; const t = Math.max(0, Math.min(1, (x - s[i].x) / (s[i + 1].x - s[i].x))); return { w: s[i].w + (s[i + 1].w - s[i].w) * t, bot: s[i].bot + (s[i + 1].bot - s[i].bot) * t } };
    S.cheek = { m: cm, NC, up: [], lo: [] };
    for (const sd of [-1, 1]) for (let c = 0; c < NC; c++) { const u = c / (NC - 1), xh = hx + span * u, p = prof2(xh); S.cheek.up.push(V(xh, Math.max(p.bot, SP.ym - K.h * .07) + K.h * .02, sd * p.w * .9)); S.cheek.lo.push(V(span * u, K.h * .0, sd * S.jawW(span * u) * .95)) } }
  /* ---- legs: one loft per leg, hip (inside the body) -> thigh -> knee -> calf -> ankle -> foot ---- */
  S.legs = j.legs.map(L => new Loft(j.body, skin, 10, 20, 4, [0, 1], TL));
  const [r1, r2, r3] = R.legR.map((v, i) => v * (i ? 1 : BK)), el = (a, b) => section(20, { top: a, bot: a, w: b, p: 1 });
  S.legSh = [R.lvl ? el(r1 * 1.2, r1 * .3) : el(r1 * 1.05, r1 * .62), R.lvl ? el(r1 * 1.6, r1 * .72) : el(r1 * 1.5, r1 * .88), el(r1 * 1.25, r1 * .82), el(r1 * .86, r1 * .66), el(r2 * 1.22, r2 * 1.02), el(r2 * 1.12, r2 * .85), el(r3 * 1.25, r3 * 1.0), el(r3 * 1.15, r3 * 1.05), el(r3 * .82, r3 * .78), el(r3 * .85, r3 * 1.05)];
  S.legCol = (u, k, z, y, ext) => { const a = k / 20 * Math.PI * 2; return u < .35 ? shadeCol(.1 - .4 * Math.cos(a) * 0, 0, a) : mix(cB, cD, sm((u - .35) / .5) * .7) };
  /* ---- arms: shoulder (inside the chest) -> elbow -> wrist ---- */
  S.arms = j.arms.map(A => new Loft(A.sh, skin, 5, 12, 3, [1, 1], TL)); const ru = Math.min(.14 * R.arm[0] / .5, R.trunk.w * .3), rl = .1 * q;
  S.armSh = [section(12, { top: ru * 1.5, bot: ru * 1.5, w: ru * 1.2, p: 1 }), section(12, { top: ru * 1.1, bot: ru * 1.1, w: ru, p: 1 }), section(12, { top: ru * .8, bot: ru * .8, w: ru * .75, p: 1 }), section(12, { top: rl * .9, bot: rl * .9, w: rl * .8, p: 1 }), section(12, { top: rl * .6, bot: rl * .6, w: rl * .55, p: 1 })];
  S.armCol = () => cB;
  for (const A of j.arms) { A.cl2 = A.cl.clone(); A.sh.add(A.cl2); if (R.fingers === 3) { A.cl3 = A.cl.clone(); A.sh.add(A.cl3) }
    /* v0.38b: real fingers (T. rex two, carcharodontosaurs three), each a tapered digit with its claw at the tip */
    const fg = new THREE.CylinderGeometry(.55, 1, 1, 8, 1); fg.translate(0, .5, 0); const FC = new Float32Array(fg.attributes.position.count * 3); for (let i = 0; i < FC.length; i++) FC[i] = cB[i % 3]; fg.setAttribute('color', new THREE.BufferAttribute(FC, 3));
    if (R.thumb) { /* v0.43: a curved, tapering thumb claw (Baryonyx), curling toward local +x; placed with its curl facing down */
      const N = 10, pts = []; for (let i = 0; i <= N; i++) { const t = i / N, an = t * 1.25; pts.push(new THREE.Vector3((1 - Math.cos(an)) * .8, Math.sin(an) * .8 - .5, 0)) }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, .1, 6, false), P = tg.attributes.position; for (let v = 0; v < P.count; v++) { const seg = Math.floor(v / 7), t = seg / N, c = pts[Math.min(N, seg)]; P.setXYZ(v, c.x + (P.getX(v) - c.x) * (1 - .92 * t), c.y + (P.getY(v) - c.y) * (1 - .92 * t), P.getZ(v) * (1 - .92 * t)) } tg.computeVertexNormals();
      A.cl.geometry = tg; A.cl.userData.curl = 1 }
    A.fing = [A.cl, A.cl2, A.cl3].filter(Boolean).map(() => { const f = new THREE.Mesh(fg, skin); f.frustumCulled = false; A.sh.add(f); return f }) }
  /* ---- v0.39 carapace: two staggered rows of keeled scutes along the spine (placed on the skin every frame, sunk 40% into it) ---- */
  if (!globalThis.NOCARA && (R.keelSz ?? 1) > 0) { const kg = new THREE.ConeGeometry(.5, 1, 4, 1); kg.rotateY(Math.PI / 4); kg.translate(0, .5, 0); kg.computeVertexNormals();
    const km = new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(...mix(cB, [.85, .8, .62], .22)) }), NK = 64;
    S.keel = new THREE.InstancedMesh(kg, km, NK); S.keel.count = 0; S.keel.frustumCulled = false; j.root.add(S.keel);
    S.keelFrom = (R.tail.n * (R.keelRow === 'mid' ? .3 : .45)) / (st.length - 1); S.keelTo = (st.length - SP.st.length - 1.2) / (st.length - 1); S.keelSp = .42 * q * (R.keelSp ?? 1); S.keelSz = .42 * q * (R.keelSz ?? 1) }
  /* ---- v0.39 rugose skull: bony bosses on the skull roof (nasal rugosities along the snout; T. rex postorbital boss, carcharodontosaur brow ridge) ---- */
  if (!globalThis.NOCARA) { const bm = new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(...mix(cB, [.8, .74, .58], .15)) }), BG = new THREE.SphereGeometry(1, 12, 8);
    const prof = x => { const s = SP.st; let i = 0; while (i < s.length - 2 && s[i + 1].x < x) i++; const t = Math.max(0, Math.min(1, (x - s[i].x) / (s[i + 1].x - s[i].x))); return { w: s[i].w + (s[i + 1].w - s[i].w) * t, top: s[i].top + (s[i + 1].top - s[i].top) * t, bot: s[i].bot + (s[i + 1].bot - s[i].bot) * t } };
    const surfZ = (x, y) => { const p = prof(x), cy = (p.top + p.bot) / 2, h = (p.top - p.bot) / 2, dy = Math.min(.97, Math.max(0, (y - cy) / h)); return p.w * Math.pow(1 - Math.pow(dy, 2 / .78), .78 / 2) };
    const boss = (x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(BG, bm); m.position.set(x, y, z); m.scale.set(sx, sy, sz); j.head.add(m) };
    const L = K.l, nb = K.deep ? 7 : 0, low = K.deep ? 0 : 1; for (let i = 0; i < nb; i++) { const x = L * ((K.deep ? .5 : .46) + .4 * i / (nb - 1)), t = prof(x).top, r = .07 * q * (1 - .35 * i / nb);
      for (const sg of [-1, 1]) boss(x, t - r * (low ? .28 : .3), sg * r * .85, r * (low ? 2.6 : 1.4), r * (low ? .5 : .75), r * (low ? .6 : .8)) }
    if (K.nasal) for (const sg of [-1, 1]) { const pts = []; for (let i = 0; i <= 8; i++) { const x = L * (.4 + .5 * i / 8), t = prof(x).top, r = .05 * q, e = Math.sin(Math.PI * i / 8) ** .5; pts.push(V(x, t - r * 1.1 + r * (K.nasal === 'crest' ? 1.0 : .7) * e, sg * r * (1.35 - .5 * i / 8))) }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .045 * q, 8, false), bm); m.frustumCulled = false; j.head.add(m) }/* v0.51: one low smooth ridge along each nasal bone */
    const ex = SP.eyeX * L; for (const sg of [-1, 1]) { const y = prof(ex).top * .86, z = surfZ(ex - .04 * L, y); if (K.deep) boss(ex - .04 * L, y, sg * z * .9, .15 * q, .11 * q, .09 * q); else if (K.nasal || K.spino) { boss(ex + .02 * L, prof(ex + .02 * L).top * .93, sg * surfZ(ex + .02 * L, prof(ex + .02 * L).top * .93) * .9, .17 * q, .065 * q, .07 * q); if (K.nasal === 'crest') { const hx = ex + .07 * L, ht = prof(hx).top; const hg = new THREE.ConeGeometry(1, 1, 10, 1); hg.translate(0, .5, 0); const m = new THREE.Mesh(hg, bm); m.position.set(hx, ht - .05 * q, sg * surfZ(hx, ht * .9) * .6); m.scale.set(.17 * q, .17 * q, .045 * q); m.rotation.set(sg * .35, 0, .12); j.head.add(m) }/* v0.43 Allosaurus lacrimal horns in front of the eyes */ } } }
  if (K.nhorn) { /* v0.51 Ceratosaurus: a thin blade along the midline (bony core 13 cm long, 7 cm tall, 2 cm thick; Gilmore 1920) under a taller keratin sheath, and a low half-round ridge before each eye */
    const [hl, hh, hw] = K.nhorn.map(v => v * K.l), g = new THREE.SphereGeometry(1, 14, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = Math.max(-.2, P.getY(i)), t = Math.max(0, y); P.setXYZ(i, (P.getX(i) * (1 - .45 * t) - .3 * t) * hl * .5, y * hh, P.getZ(i) * (1 - .55 * t) * hw * .5) } g.computeVertexNormals();
    const hm = new THREE.MeshLambertMaterial({ color: C.horn || C.d }), prof = x => { const s = SP.st; let i = 0; while (i < s.length - 2 && s[i + 1].x < x) i++; const t = Math.max(0, Math.min(1, (x - s[i].x) / (s[i + 1].x - s[i].x))); return { w: s[i].w + (s[i + 1].w - s[i].w) * t, top: s[i].top + (s[i + 1].top - s[i].top) * t } };
    const h = new THREE.Mesh(g, hm), hx = K.l * .76; h.position.set(hx, prof(hx).top - hh * .12, 0); h.rotation.z = -.1; j.head.add(h);
    for (const sg of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hm), x = K.l * (SP.eyeX + .07), p = prof(x); e.scale.set(K.l * .06, K.l * .05, K.l * .012); e.position.set(x, p.top * .96, sg * p.w * .62); e.rotation.x = sg * .25; j.head.add(e) } }
  if (R.sail?.pts) { /* v0.51 Spinosaurus: one skin-covered sail, thick at the base and thin at the rim, the neural spines showing faintly through it */
    const Q = R.sail.pts, nx = 60, ny = 8, pos = [], col = [], idx = [], c1 = col3(C.sail), c2 = col3(C.sail2), hAt = x => { let i = 0; while (i < Q.length - 2 && Q[i + 1][0] < x) i++; const t = Math.max(0, Math.min(1, (x - Q[i][0]) / (Q[i + 1][0] - Q[i][0]))), a = Q[Math.max(0, i - 1)][1], b = Q[i][1], c = Q[i + 1][1], d = Q[Math.min(Q.length - 1, i + 2)][1]; return Math.max(0, .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)) };
    const x0 = Q[0][0], x1 = Q[Q.length - 1][0], yb = x => lv(x, 0, R.hipH + T.h * .5) - R.hipH - .14;
    for (const sd of [1, -1]) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, h = hAt(x) + .14, rib = Math.cos(x * 2 * Math.PI / .24); for (let k = 0; k <= ny; k++) { const v = k / ny, tk = (.15 * (1 - v) ** 1.6 + .028) * (1 + .22 * rib * (1 - v * .6)) * (k === ny ? .3 : 1); pos.push(x - R.hipX - .05 * v * h, yb(x) + v * h, sd * tk);
      const band = sm((Math.sin(x * 2.1 + .6) - .35) * 2.4), c = mix(mix(cB, c1, sm(v * 2.2)), c2, sm((v - .45) * 2.2) * .75), f = (.93 + .07 * rib) * (1 - .22 * band * sm(v * 1.6)); col.push(c[0] * f, c[1] * f, c[2] * f) } }
    const W = ny + 1, F = (nx + 1) * W; for (let i = 0; i < nx; i++) { for (let k = 0; k < ny; k++) { const p = i * W + k; idx.push(p, p + W, p + 1, p + 1, p + W, p + W + 1, F + p, F + p + 1, F + p + W, F + p + 1, F + p + W + 1, F + p + W) } const p = i * W + ny; idx.push(p, p + W, F + p, p + W, F + p + W, F + p) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; j.pelvis.add(m) }
  if (R.wings) { /* v0.51 Utahraptor: pennaceous arm feathers and a feathered tail end. No feathers are preserved with Utahraptor; inferred from close relatives
       with quill knobs or preserved plumage (Turner et al. 2007, Velociraptor) */
    const vane = (L, w) => { const n = 6, pos = [], col = [], idx = [], c1 = col3(C.f), c2 = col3(C.f2); for (let i = 0; i <= n; i++) { const t = i / n, h = w * Math.sin(Math.PI * Math.min(1, .16 + t * .8)) ** .6 * .5, c = t > .62 && t < .8 ? c2 : mix(c1, c2, .12 * (1 - t)); for (const s of [-1, 0, 1]) { pos.push(t * L, s ? 0 : w * .07, s * h); const f = s ? 1 : .8; col.push(c[0] * f, c[1] * f, c[2] * f) } if (i < n) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g };
    const fm = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), NV = 13, vg = vane(1, .24);
    S.wing = j.arms.map(A => { const l = []; for (let i = 0; i < NV; i++) { const m = new THREE.Mesh(vg, fm); m.frustumCulled = false; A.sh.add(m); l.push(m) } return l });
    const sl0 = R.tail.L / R.tail.n; tl.forEach((g, i) => { const k = i / (tl.length - 1); if (k < .08) return; const L2 = R.len * (.02 + .085 * Math.min(1, k * 1.25)); for (const sg of [-1, 1]) for (const o of [.15, .65]) { const m = new THREE.Mesh(vg, fm); m.scale.set(L2, L2 * .8, L2 * .8); m.position.set(-sl0 * o, 0, sg * g.userData.r * .35); m.rotation.set(0, Math.PI + sg * (.75 - .45 * k), 0); g.add(m) } });
    { const m0 = tl[tl.length - 1]; for (const a of [-.22, 0, .22]) { const m = new THREE.Mesh(vg, fm); m.scale.set(R.len * .11, R.len * .1, R.len * .1); m.position.set(-sl0 * .7, 0, 0); m.rotation.set(0, Math.PI + a, 0); m0.add(m) } } }
  if (R.hide === 'feather') { /* v0.51 a shaggy coat: short plumes lying back along the neck, body, tail base and thighs, coloured like the skin under them */
    const n = 4, pos = [], idx = [], nm = []; for (let i = 0; i <= n; i++) { const t = i / n, h = .5 * Math.sin(Math.PI * (.2 + .78 * t)) ** .8; for (const s of [-1, 0, 1]) { pos.push(t, s ? 0 : .09 * (1 - t) + .02, s * h); nm.push(0, 1, 0) } if (i < n) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setIndex(idx);
    const NT = 1500, tm = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), NT); tm.count = 0; tm.frustumCulled = false; j.root.add(tm); S.tuft = tm; S.nBody = st.length - SP.st.length; S.nTail = tl.length + 1 }
  j.sculpt = S }

/* rebuild every lofted surface from the posed joints (root space for the body and jaw, body space for the legs) */
export function updateSculpt(an) { const j = an.j, S = j.sculpt; if (!S) return; const root = an.root; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
  const P = [], A = [], SH = [], wp = g => V().setFromMatrixPosition(g.matrixWorld).applyMatrix4(inv), ax = g => V(0, 1, 0).transformDirection(g.matrixWorld).transformDirection(inv);
  const NRm = []; for (const s of S.st) { P.push(wp(s.g)); A.push(ax(s.g)); SH.push(s.sh); NRm.push(s.part === 'head' || s.part === 'body' && j.R.lvl ? V(1, 0, 0).transformDirection(s.g.matrixWorld).transformDirection(inv) : null) }
  if (j.R.lvl) { const i = S.st.findIndex(s => s.part === 'neck'); NRm[i] = P[i + 1].clone().sub(P[i]).normalize().multiplyScalar(j.R.rdg?.neck > .01 ? .12 : .7).add(NRm[i - 1]).normalize() }/* v0.51: chest rings stay square to the trunk and the neck base turns half-way, so the deep chest does not fold under the rising neck */ S.main.update(P, A, SH, false, S.mainCol, NRm);
  if (S.keel) { const M = S.main, N = M.N, C = M.C, m4 = new THREE.Matrix4(), X = V(), Y = V(), Z = V(), Pp = V(); let n = 0, acc = 0, row = 0; const i0 = Math.round(S.keelFrom * (N - 1)), i1 = Math.round(S.keelTo * (N - 1));
    const ext = i => { const t = M.vtx(i, 0), b = M.vtx(i, M.rs / 2); return t.distanceTo(b) / 2 };
    for (let i = i0; i < i1 && n < S.keel.instanceMatrix.count; i++) { acc += C[i + 1].distanceTo(C[i]); if (acc < S.keelSp * .5) continue; acc = 0; row ^= 1;
      const sk = j.R.keelRow === 'mid' ? 0 : row ? 1 : M.rs - 1, p = M.vtx(i, sk), nn = M.nrm(i, sk).normalize(); X.copy(C[i + 1]).sub(C[Math.max(0, i - 1)]).normalize(); Y.copy(nn).addScaledVector(X, -nn.dot(X)).normalize(); Z.copy(X).cross(Y);
      const sz = S.keelSz * Math.min(1, ext(i) / (S.keelSz * 4)) ** .7, h = sz * .55; Pp.copy(p).addScaledVector(Y, -h * .4);
      m4.makeBasis(X.clone().multiplyScalar(sz * 1.5), Y.clone().multiplyScalar(h), Z.clone().multiplyScalar(sz * .8)).setPosition(Pp); S.keel.setMatrixAt(n++, m4) }
    S.keel.count = n; S.keel.instanceMatrix.needsUpdate = true; S.keel.visible = S.main.m.visible }
  if (S.lipT) { const o = sm((-j.jaw.rotation.z - .05) / .22), k = .12 + .88 * o; for (const [t, h, y, d] of S.lipT) { t.scale.y = h * k; t.position.y = y - d * h * .5 * (1 - k); t.visible = o > .02 } } /* v0.51 lips: a closed mouth covers the teeth (Cullen et al. 2023); they show as the jaws part */
  S.jaw.update(S.jst.map(s => wp(s.g)), S.jst.map(s => ax(s.g)), S.jst.map(s => s.sh), false, S.jawCol, S.jst.map(s => V(1, 0, 0).transformDirection(s.g.matrixWorld).transformDirection(inv)));
  j.legs.forEach((L, i) => { const H = L.thigh.position.clone(), Kp = L.shin.position.clone(), An = L.meta.position.clone(), Tb = L.toes[1].position.clone(), lr = (a, b, t) => a.clone().lerp(b, t);
    const up = Kp.clone().sub(H); const top = H.clone().add(V(-.05 * R(j), j.R.leg[0] * .28, -L.s * j.R.hipW * .9));
    const P2 = [top, H, lr(H, Kp, .45), lr(H, Kp, .78), Kp, lr(Kp, An, .35), lr(Kp, An, .8), An, lr(An, Tb, .5), Tb];
    if (j.R.lvl) { const W = j.R.hipW, l = j.R.leg[0]; P2[0] = H.clone().add(V(-.02 * R(j), l * .3, -L.s * W * .78)); P2[1] = H.clone().add(V(0, l * .02, -L.s * W * .42)); P2[2].z -= L.s * W * .16; if (an.downE) for (const q of [P2[0], P2[1]]) q.sub(H).applyAxisAngle(V(1, 0, 0), j.pelvis.rotation.x).add(H) }/* v0.51: the thigh grows out of the hip instead of standing outside the flank */
    const side = V(0, 0, 1); if (j.R.lvl && an.downE) side.applyAxisAngle(V(1, 0, 0), j.pelvis.rotation.x);/* lying: the skin turns with the body, so a leg lying out sideways keeps its shape */ S.legs[i].update(P2, P2.map(() => side), S.legSh, true, S.legCol) });
  j.arms.forEach((Aa, i) => { const s0 = Aa.up.position.clone(), e0 = Aa.lo.position.clone(), w0 = (Aa.wr || Aa.cl.position).clone(), lr = (a, b, t) => a.clone().lerp(b, t);
    const P2 = [s0.clone().add(j.R.lvl ? V(-.12 * R(j), .1 * R(j), -Aa.s * .2 * R(j)) : V(-.06 * (j.R.q ?? 1), .02, -Aa.s * .06 * (j.R.q ?? 1))), lr(s0, e0, .35), e0, lr(e0, w0, .6), w0];
    S.arms[i].update(P2, P2.map(() => V(0, 0, 1)), S.armSh, true, S.armCol);
    { const qq = j.R.q ?? 1, d = w0.clone().sub(e0).normalize(), side = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), down = d.clone().cross(side).normalize(), cls = [Aa.cl, Aa.cl2, Aa.cl3].filter(Boolean), nf = cls.length, fl = j.R.lvl ? .62 * j.R.arm[1] : (nf === 3 ? .17 : .13) * qq * (j.R.arm[1] / (.45 * qq)) ** .5, fr = j.R.lvl ? Math.min(.034 * qq, .1 * j.R.arm[1]) : .035 * qq;
      cls.forEach((c, i) => { const sp = nf === 1 ? 0 : (i / (nf - 1) - .5) * .7, dir = d.clone().multiplyScalar(Math.cos(sp)).addScaledVector(side, Math.sin(sp)).addScaledVector(down, j.R.lvl ? .32 : .55).normalize(), L1 = fl * (i === 0 && nf === 3 ? .75 : 1), tip = w0.clone().addScaledVector(dir, L1), f = Aa.fing[i];
        f.position.copy(w0); f.quaternion.setFromUnitVectors(V(0, 1, 0), dir); f.scale.set(fr, L1, fr); f.visible = Aa.cl.visible; c.position.copy(tip).addScaledVector(dir, .03 * qq); c.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().addScaledVector(down, .6).normalize()); { const th = j.R.thumb && i === 0 && nf === 3, tk = th ? j.R.thumb : j.R.thumb ? .55 : 1; if (th && c.userData.curl) { const yv = dir.clone().addScaledVector(down, -.2).normalize(), xv = down.clone().addScaledVector(yv, -down.dot(yv)).normalize(); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xv, yv, xv.clone().cross(yv))); { const z = .42 * (j.R.thumb / 3) * (j.R.len / 8.5); c.scale.set(z, z, z * .7) } } else if (j.R.lvl) { const cl = j.R.handClaw || .18 * qq, L2 = Math.min(cl, .42 * j.R.arm[1]) * (i === 0 ? 1.1 : i === 2 ? .75 : 1) * (j.R.thumb ? .7 : 1); c.scale.set(Math.min(1, fr * .8 / (c.geometry.parameters?.radius || .05)), L2 / (c.geometry.parameters?.height || .18), Math.min(1, fr * .7 / (c.geometry.parameters?.radius || .05))) } else c.scale.set(.6 * tk, .45 * tk, .6 * tk) } c.visible = Aa.cl.visible })/* v0.43 R.thumb: enlarged thumb claw (Baryonyx) */ } });
  if (S.wing) j.arms.forEach((Aa, ai) => { const e0 = Aa.lo.position, w0 = Aa.wr || Aa.cl.position, d = w0.clone().sub(e0), Lf = d.length() || 1e-4, f = d.clone().multiplyScalar(1 / Lf), out = V(-.55, -.12, Aa.s * .8), l = S.wing[ai], M4 = new THREE.Matrix4();
    l.forEach((m, i) => { const u = i / (l.length - 1), hand = Math.max(0, (u - .6) / .4), p = e0.clone().addScaledVector(d, Math.min(1.12, u / .6 * .95)), dir = V(-.95, -.22, Aa.s * .3).multiplyScalar(1 - hand * .35).addScaledVector(f, .05 + hand * .42).normalize(), nrm = V(.12, .35, Aa.s).addScaledVector(dir, 0), z = dir.clone().cross(nrm).normalize(), y = z.clone().cross(dir).normalize();
      if (y.z * Aa.s < 0) { y.negate(); z.negate() } M4.makeBasis(dir, y, z); m.quaternion.setFromRotationMatrix(M4); const L2 = j.R.len * (.055 + .04 * Math.sin(Math.PI * Math.min(1, u * .8 + .1))); m.scale.set(L2, L2, L2 * .95); m.position.copy(p).addScaledVector(y, .012 * j.R.len / 6 * (1 + (i % 2))); m.visible = Aa.up.visible }) });
  for (const L of S.arms) L.m.visible = j.arms[0].up.visible;
  if (S.wing && an.downE > .3) j.arms.forEach((Aa, ai) => { if (Aa.sh.getWorldPosition(V()).y < j.pelvis.getWorldPosition(V()).y) S.wing[ai].forEach(m => { m.visible = false }) });/* the arm under a fallen body */
  if (S.tuft) tufts(j, S);
  { const C2 = S.cheek, pa = C2.m.geometry.attributes.position.array, hm = j.head.matrixWorld.clone().premultiply(inv), jm = j.jaw.matrixWorld.clone().premultiply(inv), NC = C2.NC;
    for (let sd = 0; sd < 2; sd++) for (let c = 0; c < NC; c++) { const u = C2.up[sd * NC + c].clone().applyMatrix4(hm), l = C2.lo[sd * NC + c].clone().applyMatrix4(jm), b = sd * NC * 2;
      pa.set([u.x, u.y, u.z], (b + c) * 3); pa.set([l.x, l.y, l.z], (b + NC + c) * 3) }
    C2.m.geometry.attributes.position.needsUpdate = true; C2.m.geometry.computeVertexNormals() } }
/* v0.51 lay the plumes on the skin: overlapping rows, each pointing back along the body and lifted a little at the tip */
function tufts(j, S) { const m = S.tuft, first = (S.tuftC = (S.tuftC || 0) + 1) < 4, X = V(), Y = V(), Z = V(), m4 = new THREE.Matrix4(), c = new THREE.Color(), len = j.R.len, inv = j.root.matrixWorld.clone().invert(); let n = 0;
  /* frame: matrix from the loft's space to the root (the arms are built in shoulder space). A plume always keeps its number, so its colour never jumps */
  const lay = (M, i0, i1, ks, L0, back, frame) => { const col = M.m.geometry.attributes.color.array; for (let i = i0; i <= i1; i++) for (const k0 of ks) { if (n >= m.instanceMatrix.count) return; const k = (k0 + ((i - i0) & 1) + M.rs) % M.rs, p = M.vtx(i, k), ii = Math.max(0, Math.min(M.N - 1, i + back)), nn = p.clone().sub(M.C[i]).normalize(), h = ((i * 73 + k * 37) % 17) / 17, L = L0(i / (M.N - 1)) * (.85 + .3 * h);
      X.copy(M.vtx(ii, k)).sub(p); if (X.lengthSq() < 1e-10) X.copy(M.C[ii]).sub(M.C[i]); X.normalize().addScaledVector(nn, .34).normalize(); Z.copy(X).cross(nn).normalize(); Y.copy(Z).cross(X).normalize();
      m4.makeBasis(X.clone().multiplyScalar(L), Y.clone().multiplyScalar(L), Z.clone().multiplyScalar(L * .62)).setPosition(p.addScaledVector(nn, -L * .02)); if (frame) m4.premultiply(frame); m.setMatrixAt(n, m4);
      if (first) { const kk = (k + M.rs / 2) % M.rs, o = (i * M.R1 + kk) * 3, f = .86 + .24 * h; c.setRGB(col[o] * f, col[o + 1] * f, col[o + 2] * f); m.setColorAt(n, c) } n++ } };
  const M = S.main, nS = S.st.length - 1, at = q => Math.round(q / nS * (M.N - 1)); lay(M, at(S.nTail * .35), at(S.nBody - .3), [-6, -4, -2, 0, 2, 4, 6], u => { const q = u * nS; return len * .034 * Math.min(1, .35 + .3 * (q - S.nTail * .35)) * Math.min(1, .45 + .5 * (S.nBody - .3 - q)) }, -1);
  for (const T of S.legs) lay(T, 3, Math.round(T.N * .42), [0, 3, 5, 7, 10, 13, 15, 17], () => len * .03, 1, inv.clone().multiply(j.body.matrixWorld));
  if (S.wing) S.arms.forEach((T, i) => lay(T, 2, T.N - 2, [0, 2, 4, 6, 8, 10], () => len * .02, 1, inv.clone().multiply(j.arms[i].sh.matrixWorld)));
  m.count = n; m.instanceMatrix.needsUpdate = true; if (first && m.instanceColor) m.instanceColor.needsUpdate = true }
const R = j => j.R.q ?? 1;
