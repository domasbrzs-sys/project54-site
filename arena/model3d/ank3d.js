// Jurassic Arena v0.50 sculpted Ankylosaurus (Domas 22 Dec: "ankylosaurus is way less detailed from the trex. make him as detailed").
// Same method as the theropods in sculpt.js: one continuous scaled skin from the tail to the beak, a separate lower jaw, lofted legs,
// built on the rig's existing joints, so the animation, the sim boxes and the checks are unchanged. Armour after Arbour & Mallon 2017
// (FACETS, doi 10.1139/facets-2017-0063): two cervical half rings with six keeled osteoderms each, spaced transverse rows of big oval
// osteoderms on the back, squarer ones on the flank, small round ones over the hips, triangular ones along the sides of the hips and
// tail, pyramidal squamosal and quadratojugal horns, hexagonal tiles on the skull, nostrils on the sides, a wide low club.
import * as THREE from './three.module.min.js';
import { Loft, section, CX, CY } from './sculpt.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HIDE = 5, RS = 28, SUB = 4, UP = V(0, 1, 0);
const sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const col3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };

/* hide: a pavement of irregular pebble scales between the osteoderms (bigger on the back), wrinkled cross folds on the belly.
   Greyscale colour + bump, CX by CY scale cells like carapaceTex, v .5 = spine */
let HT = null; function hideTex() { if (HT) return HT;
  const W = 512, H = 2048, col = new Uint8ClampedArray(W * H * 4), bmp = new Uint8ClampedArray(W * H * 4);
  /* nearest and second nearest of a jittered grid of nx cells across (wraps) and rows of height sy */
  const vor = (X, Y, nx, sd) => { const s = CX / nx, gx = X / s, gy = Y / s, ix = Math.floor(gx), iy = Math.floor(gy); let a = 9, b = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ((ix + i) % nx + nx) % nx, cy = iy + j, px = ix + i + .5 + (hash(cx, cy, sd) - .5) * .7, py = cy + .5 + (hash(cx, cy, sd + 1) - .5) * .7, d = Math.hypot(gx - px, gy - py); if (d < a) { b = a; a = d; id = hash(cx, cy, sd + 2) } else if (d < b) b = d } return [a, b, id] };
  for (let y = 0; y < H; y++) { const Y = (y + .5) / H * CY, d = Math.abs(Y - CY / 2);
    for (let x = 0; x < W; x++) { const X = (x + .5) / W * CX, o = (y * W + x) * 4, n = hash(x, y, 9) * .05; let h, c;
      if (d < CY / 2 - 7) { const [a, b, id] = vor(X, Y, d < 9 ? 10 : 13, d < 9 ? 1 : 5), e = sm((b - a) / .3), big = id > .86 ? 1.35 : 1;
        h = e * (.45 + .5 * (1 - a * a) * big) + n; c = e * (.8 + .2 * id) * (.9 + .14 * (1 - a)) * (big > 1 ? 1.12 : 1) + (1 - e) * .52 - n }
      else { const w = Math.sin((X + .35 * Math.sin(Y * .9)) * Math.PI * 2), [a, b, id] = vor(X, Y, 10, 9), e = sm((b - a) / .25); h = .4 + .22 * w + .2 * e + n; c = .86 + .08 * w * .5 + .1 * e * id - (1 - e) * .14 - n }
      col[o] = col[o + 1] = col[o + 2] = Math.round(255 * Math.min(1, Math.max(0, c))); bmp[o] = bmp[o + 1] = bmp[o + 2] = Math.round(255 * Math.min(1, Math.max(0, h))); col[o + 3] = bmp[o + 3] = 255 } }
  const mk = a => { const t = new THREE.DataTexture(a, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t };
  return HT = { map: mk(col), bump: mk(bmp) } }

/* armour pieces, all unit sized: x along the body (length 1), z across (width 1), y out of the skin (height 1), base sunk below y 0 */
function plateGeo(NA, NR, f, rim) { const p = [], c = [], ix = []; const add = (x, z) => { const r = Math.hypot(x, z) * 2, y = f(x, z, r); p.push(x, y, z); const k = rim(x, z, r, y); c.push(k, k, k) }; add(0, 0);
  for (let i = 1; i <= NR; i++) for (let k = 0; k < NA; k++) { const a = k / NA * Math.PI * 2, r = i / NR * .5; add(Math.cos(a) * r, Math.sin(a) * r) }
  for (let k = 0; k < NA; k++) ix.push(0, 1 + (k + 1) % NA, 1 + k); for (let i = 0; i < NR - 1; i++) for (let k = 0; k < NA; k++) { const a = 1 + i * NA + k, b = 1 + i * NA + (k + 1) % NA; ix.push(a, b, a + NA, b, b + NA, a + NA) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g }
const GEO = () => ({
  /* oval osteoderm with a long keel that rises to a peak behind the middle */
  keel: plateGeo(18, 6, (x, z, r) => { const e = Math.sqrt(Math.max(0, 1 - r * r)), pk = x < -.16 ? 1 - sm((-.16 - x) / .36) * .8 : 1 - sm((x + .16) / .62) * .75; return e * .42 + .58 * Math.exp(-((z / .085) ** 2)) * pk * sm((1 - r) * 4) - (r > .98 ? .3 : 0) }, (x, z, r, y) => .5 + .5 * Math.min(1, y * 1.25) - (r > .9 ? .2 : 0) + .06 * Math.sin(x * 40 + z * 23)),
  /* low round scute */
  scute: plateGeo(10, 3, (x, z, r) => Math.sqrt(Math.max(0, 1 - r * r)) * .8 + .2 * Math.exp(-((r / .3) ** 2)) - (r > .98 ? .3 : 0), (x, z, r, y) => .66 + .36 * Math.min(1, y) - (r > .9 ? .16 : 0)),
  /* flat hexagonal skull tile with a groove round it */
  tile: plateGeo(6, 3, (x, z, r) => r > .98 ? -.4 : r > .8 ? .55 : 1, (x, z, r) => r > .9 ? .55 : .95 + .05 * Math.sin(x * 31 + z * 17)),
  /* flat triangular spine: root chord along the body, sharp edge outward (+y), tip swept back */
  spine: (() => { const g = plateGeo(16, 7, (x, z, r) => { const w = Math.max(0, 1 - r); return Math.pow(w, .85) * 1.0 - (r > .98 ? .25 : 0) }, (x, z, r, y) => .66 + .44 * Math.min(1, Math.max(0, y))), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = Math.max(0, P.getY(i)); P.setX(i, P.getX(i) - .5 * y * y); P.setZ(i, P.getZ(i) * (1 - .3 * y)) } g.computeVertexNormals(); return g })() });

/* the club: two big fused osteoderms, half round from above, a keel along each, small ones closing the end, rough bone all over */
function clubGeo(S) { const g = new THREE.SphereGeometry(1, 40, 24), P = g.attributes.position, c = []; const v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = v.clone().normalize(), az = Math.abs(n.z); let L = .56 * S, W = .44 * S, Hh = .19 * S;/* v0.52: 60 x 49 x 19 cm, AMNH 5214 (Carpenter 2004) */
    let x = n.x * L * (n.x > 0 ? .8 : 1), z = n.z * W, y = n.y * Hh; const lobe = Math.exp(-(((az - .62) / .3) ** 2)), mid = Math.exp(-((n.z / .13) ** 2));
    y *= 1 + .22 * lobe - .3 * mid; x *= 1 + .06 * lobe - .12 * mid * (n.x < 0 ? 1 : 0); y += Math.sign(n.y) * .055 * S * Math.exp(-(((az - .6) / .09) ** 2)) * sm(Math.abs(n.y) * 2);
    const r = .5 * Math.sin(n.x * 9 + n.z * 13) * Math.sin(n.y * 11 + n.z * 7) + .5 * Math.sin(n.x * 21 - n.y * 17) * Math.sin(n.z * 23), q = 1 + .03 * r; P.setXYZ(i, x * q, y * q, z * q);
    const k = Math.min(1.08, (.8 + .16 * lobe - .3 * mid + .1 * r + .1 * Math.max(0, n.y)) * (n.x > .55 ? 1 - .35 * sm((n.x - .55) / .4) : 1)); c.push(k, k * .97, k * .9) }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g }

export function sculptAnk(j) {
  const R = j.R, C = R.col, K = R.skull, S = { osteo: [], broken: null }, TL = R.tail, sl = TL.L / TL.n;
  const keep = new Set(); for (const L of j.legs) { L.toes.forEach(o => keep.add(o)); L.claw.forEach(o => keep.add(o)) }
  j.root.traverse(o => { if (o.isMesh && !keep.has(o)) o.layers.set(HIDE) });
  const T = hideTex(), skin = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: T.map, bumpMap: T.bump, bumpScale: 2.6 }); skin.color.setScalar(1.18);
  const bone = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), LM = c => new THREE.MeshLambertMaterial({ color: c });
  const cB = col3(C.b), cD = col3(C.d), cL = col3(C.belly), cK = col3(C.beak), cP = col3(C.plate);
  const grp = (par, x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); par.add(g); return g };
  /* ---- skin: tail tip, tail, hips, trunk, shoulders, neck, skull, beak ---- */
  const st = [], sec = (t, b, w, o = {}) => section(RS, { top: t, bot: b, w, p: .9, ...o }), nX = x => { const B = R.body.map(q => q[0]); B.unshift(B[0] - .1); let i = 0; while (i < B.length - 2 && B[i + 1] < x) i++; return n + i + (x - B[i]) / (B[i + 1] - B[i]) }/* station index at body length x (metres) */, n = TL.n;
  st.push({ g: grp(j.tail[n - 1], -sl * .85, 0), sh: sec(.075, .075, .1), part: 'tail' });
  for (let i = n - 1; i >= 1; i--) { const r = j.tail[i].userData.r, u = 1 - i / n; st.push({ g: j.tail[i], sh: sec(r * .72, r * .78, r * (1.15 + .1 * (1 - u)), { p: .95 }), part: 'tail' }) }
  st.push({ g: j.tail[0], sh: sec(TL.r0 * .95, TL.r0 * 1.0, TL.r0 * 1.6), part: 'body' });
  for (const [i, q] of j.bodySkin.L.slice(1, 1 + R.body.length).entries()) st.push({ g: q.g, sh: sec(q.ry * .96, q.ry * 1.06, q.rz, { p: .8, pb: .75 }), part: 'body', b: i });
  j.neck.forEach((g, i) => st.push({ g, sh: sec(R.neckR[i] * .92, R.neckR[i] * .98, R.neckR[i] * (1.12 - .04 * i)), part: 'neck' }));
  const L = K.l, H = K.h, W = K.w, HS = [[.0, .4, -.36, .42], [.14, .5, -.4, .53], [.32, .48, -.32, .5], [.52, .37, -.27, .4], [.72, .27, -.25, .33], [.9, .15, -.27, .29], [1.02, -.02, -.25, .2]];/* x, top, bottom, half width: widest behind the eyes, triangular from above, broad beak */
  const nH = st.length; for (const [x, t, b, w] of HS) { const cy = (t + b) / 2 * H; st.push({ g: grp(j.head, x * L, cy), sh: sec((t - b) / 2 * H, (t - b) / 2 * H, w * W, { p: .8, pb: .6 }), part: 'head' }) }
  const nS = st.length, bodyT = i => st[Math.max(0, Math.min(nS - 1, Math.round(i)))];
  const shade = (cy, u, a) => { let c = cy > .1 ? mix(cB, cD, sm((cy - .1) / .7) * .75) : cy < -.25 ? mix(cB, cL, .9 * sm((-.25 - cy) / .45)) : cB.slice();
    const X = u * (nS - 1), m = Math.sin(X * 2.9 + 1.4 * Math.sin(a * 3)) * Math.sin(a * 5 + X * 1.7), f = cy > -.2 ? 1 - .2 * sm((m - .25) / .4) + .1 * sm((-m - .3) / .4) : 1; return c.map(v => v * f) };
  S.main = new Loft(j.root, skin, nS, RS, SUB, [1, 1], 1); S.st = st;
  S.col = (u, k, z, y, ext) => { const a = k / RS * Math.PI * 2, X = u * (nS - 1), cy = y / ext * (X > nS - 8 ? .8 : 1); let c = shade(cy, u, a); const bk = sm((X - (nS - 2.75)) / .5); if (bk > 0) c = mix(c, cK, bk); if (X < 5) c = c.map(v => v * (.86 + .14 * Math.sin(X * 12 + Math.abs(Math.sin(a)) * 3))); return c };
  /* ---- lower jaw with a beak tip ---- */
  { const J = R.jawL, js = [[-.08, .14, .4], [.12, .2, .42], [.4, .18, .34], [.72, .15, .28], [.95, .12, .25], [1.1, .06, .16]]; S.jst = js.map(([x, h, w]) => ({ g: grp(j.jaw, x * J, -h * H * .62), sh: section(16, { top: h * H * .62, bot: h * H, w: w * W, p: .9, pb: .75 }) }));
    S.jaw = new Loft(j.root, skin, js.length, 16, 3, [1, 1], 1); S.jawCol = (u, k, z, y, e) => { const c = mix(cB, cL, .55); return u > .8 ? mix(c, cK, sm((u - .8) / .1)) : c } }
  /* ---- eyes under a brow ridge, side-facing nostrils, horns ---- */
  const G = GEO(), eyeM = LM(0x120e0a), irisM = LM(C.eye), hornM = bone, tint = (g, c) => { const q = g.clone(), A = q.attributes.color; for (let i = 0; i < A.count; i++) A.setXYZ(i, A.getX(i) * c[0], A.getY(i) * c[1], A.getZ(i) * c[2]); return q };
  for (const s of [-1, 1]) { const ex = .43 * L, ez = .425 * W, ey = .16 * H, e = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 10), eyeM); e.position.set(ex, ey, s * ez); e.scale.set(1.15, .9, .7); j.head.add(e);
    const ir = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), irisM); ir.position.set(ex + .01, ey + .005, s * (ez + .022)); ir.scale.set(1, 1, .6); j.head.add(ir); const pu = new THREE.Mesh(new THREE.SphereGeometry(.014, 8, 6), eyeM); pu.position.set(ex + .014, ey + .006, s * (ez + .037)); j.head.add(pu);
    const br = new THREE.Mesh(tint(G.keel, mix(cB, cP, .55)), hornM); br.position.set(ex - .02, ey + .055, s * (ez - .035)); br.rotation.set(s * .75, 0, 0); br.scale.set(.24, .075, .12); j.head.add(br);
    const no = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), eyeM); no.position.set(.8 * L, -.02 * H, s * .3 * W); no.scale.set(.045, .03, .02); j.head.add(no);
    const nb = new THREE.Mesh(tint(G.scute, mix(cB, cP, .4)), hornM); nb.position.set(.79 * L, .07 * H, s * .265 * W); nb.rotation.x = s * .9; nb.scale.set(.15, .05, .1); j.head.add(nb);/* bulbous loreal tile roofing the nostril */
    const horn = (p, d, l, w) => { const g = new THREE.CylinderGeometry(.04, 1, 1, 4, 5, false); g.rotateY(Math.PI / 4); g.translate(0, .5, 0); const P = g.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) - .35 * y * y); const k = .7 + .42 * y; c.push(...mix(cB, cP, .35 + .65 * y).map(v => v * k)) } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const f = g.toNonIndexed(); f.computeVertexNormals();
      const m = new THREE.Mesh(f, hornM), dy = V(...d).normalize(), dx = V(1, 0, 0).addScaledVector(dy, -dy.x).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dx, dy, dx.clone().cross(dy))); m.position.set(...p); m.scale.set(w * 1.35, l, w); j.head.add(m) };
    horn([.1 * L, .26 * H, s * .4 * W], [-.75, .55, s * .8], .27, .1); horn([.17 * L, -.22 * H, s * .43 * W], [-.5, -.5, s * .85], .22, .09) }
  /* ---- armour layout: r = ring (station index), k = place round the body (0 spine .. 7 side), sizes in metres ---- */
  const O = S.osteo, B0 = st.findIndex(q => q.part === 'body'), N0 = st.findIndex(q => q.part === 'neck'), put = (t, r, k, l, w, h, m = .75, sweep = 0) => { for (const s of k ? [-1, 1] : [1]) O.push({ t, r, k: k * s, l, w, h, m, sweep, id: O.length }) };
  // two half rings over the neck and shoulders, six keeled osteoderms on each
  S.bands = [[nX(1.76), .3], [N0 + .55, .26]].map(([r, w]) => ({ r, w })); for (const [i, b] of S.bands.entries()) { const z = i ? .82 : 1; put('keel', b.r, 1.25, .36 * z, .27 * z, .13, .95); put('keel', b.r, 3.7, .38 * z, .29 * z, .15, .95); put('spine', b.r, 6.2, .36 * z, .2 * z, .27 * z, 1) }
  // five transverse rows over the back: big ovals beside the spine, squarer ones outward, blades along the flank
  const X0 = -.12, DX = .37, rows = 5; for (let i = 0; i < rows; i++) { const xx = X0 + DX * i, r = nX(xx), big = i > 0 ? 1 : .85; put('keel', r, 1.2, .44 * big, .31 * big, .15 * big, .9); put('keel', nX(xx + .03), 3.15, .42 * big, .32 * big, .16 * big, .85); put('keel', r, 4.95, .36 * big, .28 * big, .15 * big, .8); put('spine', nX(xx - .02), 6.75, .4 * big, .17, .3 * big, 1);
    if (i < rows - 1) { for (const k of [0, .95, 2.1, 3.2, 4.2, 5.2, 6.1]) put('scute', nX(xx + DX * (.5 + .16 * (hash(i, k * 10) - .5))), k, .15 + .06 * hash(i, k * 7, 3), .14 + .05 * hash(i, k * 9, 4), .06, .55) } }
  // small round ones over the hips, blades along their edge
  for (let i = 0; i < 4; i++) for (const k of i % 2 ? [.75, 2.2, 3.7, 5.1] : [0, 1.5, 3, 4.4]) put('scute', nX(-.86 + i * .17), k, .2, .19, .08, .72); for (let i = 0; i < 2; i++) put('spine', nX(-.78 + i * .34), 6.6, .36, .16, .28, 1);
  // tail: two rows of keels on top, blades on the sides, down to the stiff handle
  for (let i = 0; i < 6; i++) { const r = B0 - .55 - i * .78, z = 1 - i * .1; put('keel', r, 2.1, .27 * z, .19 * z, .1 * z, .85); put('spine', r - .1, 6.8, .28 * z, .13 * z, .21 * z, 1); if (i < 5) put('scute', r - .4, 0, .15 * z, .13 * z, .05, .6) }
  // skull roof: hexagonal tiles
  for (const [r, ks, l] of [[.55, [0, 2.1], .13], [1.25, [1.1, 3.2], .13], [1.95, [0, 2.2], .13], [2.65, [1.2, 3.3], .125], [3.35, [0, 2.4], .12], [4.05, [1.2], .11], [4.6, [0, 2.8], .095]]) for (const k of ks) put('tile', nH + r, k, l, l * .95, .028, .5);
  // a few on the outside of the upper arm and thigh
  S.limb = j.legs.map(Lg => [[.3, .2], [.62, .16]].map(([t, z], q) => { const m = new THREE.Mesh(tint(G.keel, mix(cB, cP, .7)), bone); m.scale.set(z * 1.2, .08, z); m.userData.t = t; j.body.add(m); return m }));
  S.im = {}; for (const t of ['keel', 'scute', 'tile', 'spine']) { const L2 = O.filter(o => o.t === t), im = new THREE.InstancedMesh(G[t], bone, L2.length); im.frustumCulled = false; j.root.add(im); L2.forEach((o, i) => { o.i = i; const v = .92 + .16 * hash(o.id, 3); o.c = new THREE.Color().setRGB(...mix(cD, cP, o.m * .9).map(x => x * v)); im.setColorAt(i, o.c) }); S.im[t] = im }
  /* the bony yokes under the half rings */
  for (const b of S.bands) { const NA = 19, g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < 4; i++) for (let k = 0; k < NA - 1; k++) { const a = i * NA + k; ix.push(a, a + 1, a + NA, a + 1, a + NA + 1, a + NA) } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * NA * 3), 3)); const c = []; for (let i = 0; i < 5; i++) for (let k = 0; k < NA; k++) c.push(...mix(cD, cP, .5).map(v => v * (i === 0 || i === 4 ? .6 : .92 + .1 * hash(i, k)))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); b.NA = NA; b.m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide })); b.m.frustumCulled = false; j.root.add(b.m) }
  /* ---- club on the last tail joint ---- */
  { const m = new THREE.Mesh(tint(clubGeo(TL.club), mix(cP, [1, 1, 1], .1)), bone); m.position.set(-sl * .75, 0, 0); j.tail[n - 1].add(m); S.club = m }
  /* ---- legs: columns with a swollen upper arm and thigh, hoof-like toes ---- */
  const hoof = new THREE.SphereGeometry(1, 12, 8); hoof.scale(.8, 1.05, .62); S.legs = j.legs.map(Lg => { const r = Lg.fr ? R.fr : R.hr, el = (a, b) => section(18, { top: a, bot: a, w: b, p: 1 }); for (const c of Lg.claw) { c.geometry = hoof; c.material = LM(C.claw); c.scale.setScalar(r[2] * .5) } for (const t of Lg.toes) t.material = LM(new THREE.Color().setRGB(...mix(cB, cD, .55)));
    const lo = new Loft(j.body, skin, 9, 18, 3, [0, 1], 1), k = Lg.fr ? 1.08 : 1.15; return { lo, sh: [el(r[0] * 1.35 * k, r[0] * .8), el(r[0] * 1.5 * k, r[0] * 1.0), el(r[0] * 1.3 * k, r[0] * 1.0), el(r[1] * 1.22, r[1] * 1.1), el(r[1] * 1.2, r[1] * 1.08), el(r[1] * 1.0, r[1] * .95), el(r[2] * 1.12, r[2] * 1.05), el(r[2] * 1.22, r[2] * 1.18), el(r[2] * 1.38, r[2] * 1.32)] } });
  S.legCol = u => mix(cB, cD, .15 + .6 * sm((u - .25) / .6)); j.ank = S }

/* one leg, from the placed rig segments (body space); called by legQ so every later nudge keeps skin and bones together */
export function ankLeg(j, L) { const S = j.ank; if (!S) return; const i = j.legs.indexOf(L), Q = S.legs[i], H = L.thigh.position, Kp = L.knee.position, A = L.ank.position, R = j.R, F = L.meta.userData.end || A, lr = (a, b, t) => a.clone().lerp(b, t), up = V(L.fr ? .04 : -.04, .24, -L.s * .12);
  const P = [H.clone().add(up), H.clone().add(V(0, .04, L.s * .02)), lr(H, Kp, .5), lr(H, Kp, .92), lr(Kp, A, .3), lr(Kp, A, .75), A.clone(), lr(A, F, .55), lr(A, F, .98)], nb = Kp.clone().sub(H).cross(A.clone().sub(Kp)), side = nb.length() > .004 ? nb.normalize() : (Q.sd || V(0, 0, 1)); if (side.dot(Q.sd || V(0, 0, 1)) < 0) side.negate(); Q.sd = side.clone();/* across the bend of the leg, so a lying animal's legs keep their thickness */
  Q.lo.update(P, P.map(() => side), Q.sh, true, S.legCol);
  const r = L.fr ? R.fr : R.hr; for (const m of S.limb[i]) { const t = m.userData.t, d = Kp.clone().sub(H).normalize(), nz = V(L.fr ? .45 : -.1, .1, L.s).addScaledVector(d, -V(L.fr ? .45 : -.1, .1, L.s).dot(d)).normalize(); m.position.copy(lr(H, Kp, t)).addScaledVector(nz, r[0] * (1.0 - .1 * t)); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().negate(), nz, d.clone().negate().cross(nz))) } }

export function updateAnk(an) { const j = an.j, S = j.ank; if (!S) return; const root = an.root; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), M = S.main;
  const wp = g => V().setFromMatrixPosition(g.matrixWorld).applyMatrix4(inv), ax = (g, a) => a.clone().transformDirection(g.matrixWorld).transformDirection(inv), XA = V(1, 0, 0);
  M.update(S.st.map(s => wp(s.g)), S.st.map(s => ax(s.g, UP)), S.st.map(s => s.sh), false, S.col, S.st.map(s => s.part === 'head' ? ax(s.g, XA) : null));
  S.jaw.update(S.jst.map(s => wp(s.g)), S.jst.map(s => ax(s.g, UP)), S.jst.map(s => s.sh), false, S.jawCol, S.jst.map(s => ax(s.g, XA)));
  const pt = (r, k, nn) => { const f = Math.max(0, Math.min(M.N - 1.001, r * SUB)), i = Math.floor(f), t = f - i, kk = (k % RS + RS) % RS, k0 = Math.floor(kk), u = kk - k0, k1 = (k0 + 1) % RS, g = nn ? 'nrm' : 'vtx'; return M[g](i, k0).lerp(M[g](i, k1), u).lerp(M[g](i + 1, k0).lerp(M[g](i + 1, k1), u), t) }; S.pt = pt;
  const m4 = new THREE.Matrix4(), RED = new THREE.Color(.34, .07, .05), c = new THREE.Color();
  for (const o of S.osteo) { const p = pt(o.r, o.k), nn = pt(o.r, o.k, 1).normalize(), X = pt(o.r + .25, o.k).sub(pt(o.r - .25, o.k)).normalize(), Y = nn.addScaledVector(X, -nn.dot(X)).normalize(), Z = X.clone().cross(Y), bk = S.broken ? S.broken.get(o.id) || 0 : 0; o.p = p;
    m4.makeBasis(X.multiplyScalar(o.l * (1 - .2 * bk)), Y.clone().multiplyScalar(o.h * (1 - .72 * bk)), Z.multiplyScalar(o.w)).setPosition(p.addScaledVector(Y, -.012)); S.im[o.t].setMatrixAt(o.i, m4); if (o.bk !== bk) { o.bk = bk; S.im[o.t].setColorAt(o.i, c.copy(o.c).lerp(RED, .75 * bk)); S.im[o.t].instanceColor.needsUpdate = true } }
  for (const t in S.im) S.im[t].instanceMatrix.needsUpdate = true;
  for (const b of S.bands) { const A = b.m.geometry.attributes.position, off = [-.02, .035, .045, .035, -.02]; for (let i = 0; i < 5; i++) for (let k = 0; k < b.NA; k++) { const kk = (k / (b.NA - 1) - .5) * 15, r = b.r + (i / 4 - .5) * b.w * 2, p = pt(r, kk).addScaledVector(pt(r, kk, 1), off[i]); A.setXYZ(i * b.NA + k, p.x, p.y, p.z) } A.needsUpdate = true; b.m.geometry.computeVertexNormals() }
  if (S.stuck) for (const s of S.stuck) { const p = pt(s.r, s.k), nn = pt(s.r, s.k, 1).normalize(); s.m.position.copy(p).addScaledVector(nn, s.d || 0); s.m.quaternion.setFromUnitVectors(UP, nn.add(V(...s.tilt)).normalize()) } }

/* the place on the skin nearest to a world point: {r (ring), k (round), d (metres)} */
export function ankNear(an, W) { const j = an.j, S = j.ank, M = S.main, p = an.root.worldToLocal(W.clone()); let b = null; for (let i = 0; i < M.N; i++) for (let k = 0; k < RS; k++) { const d = M.vtx(i, k).distanceTo(p); if (!b || d < b.d) b = { r: i / SUB, k, d } } return b }
/* osteoderms within rad metres of a world point, with how badly each is broken (1 at the middle) */
export function ankCrack(an, W, rad) { const S = an.j.ank, p = an.root.worldToLocal(W.clone()), out = []; for (const o of S.osteo) if (o.p && o.t !== 'tile') { const d = o.p.distanceTo(p); if (d < rad) out.push([o.id, 1 - .5 * d / rad]) } return out }
