// Jurassic Arena v0.51 sculpted four-legged animals (Domas 22 Dec: "review ALL 3D models, make them more scientifically accurate"):
// Triceratops, Stegosaurus and Deinosuchus. One lofted skin from tail tip to snout, lofted jaw and legs, and each animal's own head and armour, built
// from the outlines in R.bd (rig3d.js). Animation, hit boxes and checks are unchanged. Sources per animal: docs/model-accuracy.md.
import * as THREE from './three.module.min.js';
import { Loft, section, mkSkin } from './sculpt.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), HIDE = 5, PI = Math.PI;
const col3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), cl = t => Math.max(0, Math.min(1, t)), sm = t => { t = cl(t); return t * t * (3 - 2 * t) };
const mesh = (pos, col, idx, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return new THREE.Mesh(g, mat) };
/* a curved horn from a to b through c, radius r at the base; colour base -> tip */
function horn(a, c, b, r, cA, cB, mat, t0 = 0, t1 = 1) { const n = 12, rs = 10, cv = new THREE.QuadraticBezierCurve3(a, c, b), pos = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, p = cv.getPoint(t), tg = cv.getTangent(t), s = tg.clone().cross(UP).normalize(), u = s.clone().cross(tg), rr = r * Math.pow(Math.max(0, 1 - t), .72) * (1 + .03 * Math.sin(t * 60)) + .002, k = mix(cA, cB, sm(t * 1.3));
    for (let q = 0; q < rs; q++) { const an = q / rs * 2 * PI, v = p.clone().addScaledVector(s, Math.cos(an) * rr).addScaledVector(u, Math.sin(an) * rr * 1.12); pos.push(v.x, v.y, v.z); col.push(...k) } }
  for (let i = 0; i < n; i++) for (let q = 0; q < rs; q++) { const q1 = (q + 1) % rs, A = i * rs + q, B = i * rs + q1; idx.push(A, B, A + rs, B, B + rs, A + rs) }
  const c0 = pos.length / 3, e = cv.getPoint(t1); pos.push(e.x, e.y, e.z); col.push(...mix(cA, cB, 1)); for (let q = 0; q < rs; q++) idx.push(c0, n * rs + q, n * rs + (q + 1) % rs); return mesh(pos, col, idx, mat) }
const blobM = (mat, p, s, rot) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat); m.position.copy(p); m.scale.copy(s); if (rot) m.rotation.set(...rot); return m };

/* ---------- heads: stations {x, top, bot, w} in head space (origin at the end of the neck, +x to the snout), metres ---------- */
const HEADS = {
  trike: s => ({ /* deep narrow snout, flared cheeks, parrot beak hooking down */
    st: [[-.12, .42, -.4, .42], [.14, .46, -.44, .47], [.42, .47, -.36, .36, 1], [.7, .42, -.33, .26], [.98, .4, -.33, .185], [1.2, .31, -.34, .14], [1.38, .15, -.36, .085], [1.52, -.1, -.41, .03]],
    jaw: [[-.05, .02, .16, .2], [.12, .05, .26, .25], [.45, .03, .26, .19], [.8, .0, .21, .13], [1.02, -.02, .17, .085], [1.14, .01, .1, .03]], beakU: 1.3, beakJ: .92, eye: [.45, .2, .05], nos: [1.13, .06, .1], p: .9 }),
  stego: s => ({ /* long, low, narrow skull with a horny beak; no teeth at the front */
    st: [[-.05, .12, -.1, .095], [.08, .13, -.11, .105], [.18, .12, -.085, .085, 1], [.3, .085, -.075, .065], [.41, .06, -.075, .05], [.5, .01, -.085, .028]],
    jaw: [[-.03, .01, .04, .06], [.06, .02, .075, .075], [.2, .01, .06, .055], [.32, .0, .045, .042], [.39, 0, .02, .02]], beakU: .4, beakJ: .27, eye: [.17, .055, .022], nos: [.42, .015, .012], p: .9 }),
  deino: s => ({ /* broad alligator-like snout with a swollen tip round the nostrils (Schwimmer 2002; Cossette & Brochu 2020) */
    st: [[-.08, .27, -.2, .36], [.14, .3, -.2, .47], [.36, .27, -.15, .46], [.52, .23, -.12, .43], [.8, .18, -.1, .4], [1.1, .16, -.1, .37], [1.34, .19, -.11, .36], [1.5, .16, -.09, .29], [1.6, .07, -.06, .16]],
    jaw: [[-.2, .02, .14, .3], [.05, .03, .22, .42], [.35, .02, .18, .39], [.75, .02, .13, .36], [1.1, .02, .12, .33], [1.32, .02, .12, .29], [1.42, .01, .07, .15]], eye: [.4, .3, .06], nos: [1.42, .19, .035], p: .6, croc: 1 }) };

export function sculptQ(j) { const R = j.R, C = R.col, key = R.sculptQ, SC = R.qs ?? 1, H = HEADS[key](), rs = 24, M = {}; const cB = col3(C.b), cD = col3(C.d), cL = col3(C.belly), cM = col3(C.mouth), cK = col3(C.beak || C.d), hs = v => v * SC;
  j.root.traverse(o => { if (o.isMesh) { o.layers.set(HIDE); o.visible = false } });
  const skin = mkSkin(R), plain = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), dbl = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), LM = c => new THREE.MeshLambertMaterial({ color: c }), PL = c => (c.plain = 1, c);
  const pat = (x, a, cy) => { if (cy < -.25) return 1; const X = x / SC; if (key === 'deino') { const s = Math.cos(X * 2.6 + Math.sin(a * 2) * .5); return s > .5 ? .74 : 1 } const s = Math.sin(X * 2.3 + 1.6 * Math.sin(a * 3)) * Math.sin(a * 4 + X * 1.1); return s > .5 ? .8 : 1 };
  const shade = (cy, x, a) => { const c = cy > .35 ? mix(cB, cD, sm((cy - .35) / .6) * .6) : cy < -.45 ? mix(cB, cL, .8 * sm((-.45 - cy) / .45)) : cB.slice(), f = pat(x, a, cy); return c.map(v => v * f) };
  const S = j.sq = { rs, H }, st = [], tl = j.tail, sl = R.tail.L / R.tail.n, n = tl.length, sect = (t, b, w, p = .88, pb) => section(rs, { top: t, bot: b, w, p, pb });
  /* tail: R.tl = [height, width] multipliers of the joint radius; Deinosuchus a deep flat paddle */
  const [th, tw] = R.tw || [1.05, .9]; { const g = new THREE.Group(); g.position.set(-sl * .97, 0, 0); tl[n - 1].add(g); const r = R.tail.r1 * .55; st.push({ g, sh: sect(r * th, r * th, r * tw, 1), part: 'tail' }) }
  for (let i = n - 1; i >= 1; i--) { const r = tl[i].userData.r; st.push({ g: tl[i], sh: sect(r * th, r * th * 1.05, r * tw, .95), part: 'tail' }) }
  /* body outline: [x, top, bottom, half width] in animal space */
  const pk = (x, y) => { const g = new THREE.Group(); g.position.set(x - R.hipX, y - R.hipH, 0); j.pelvis.add(g); return g };
  for (const [x, t, b, w, p] of R.bd) { const c = b + (t - b) * .52; st.push({ g: pk(x, c), sh: sect(t - c, c - b, w, p ?? .86), part: 'body' }) }
  j.neck.forEach((g, i) => { if (i === j.neck.length - 1) return; const [t, b, w] = R.nk[i]; st.push({ g, sh: sect(t, b, w), part: 'neck' }) });
  const nH = st.length; for (const [x, t, b, w, e] of H.st) { const c = (t + b) / 2, g = new THREE.Group(); g.position.set(hs(x), hs(c), 0); j.head.add(g); st.push({ g, sh: section(rs, { top: hs(t - c), bot: hs(c - b), w: hs(w), p: H.p, pb: .6, bumps: e ? [{ a: PI * .3, h: hs(w * .1), w: .4 }, { a: PI * 1.7, h: hs(w * .1), w: .4 }] : [] }), part: 'head' }) }
  S.st = st; S.main = new Loft(j.root, skin, st.length, rs, 5, [1, 1], 1); S.main.plainMat = plain;
  const beakS = H.beakU != null ? H.st.findIndex(s => s[0] >= H.beakU) : 99;
  S.mainCol = (u, k, z, y, ext, arc) => { const a = k / rs * PI * 2, si = u * (st.length - 1) - nH; if (si > beakS - .5) return PL(mix(cB, cK, sm((si - beakS + .5) / .5)));
    if (si > 1.4 && si < H.st.length - 1.4 && Math.cos(a) < -.84) return PL(cM.slice()); return shade(y / ext, arc, a) };
  /* lower jaw */
  { const jst = H.jaw.map(([x, t, d, w]) => { const g = new THREE.Group(); g.position.set(hs(x), hs((t - d) / 2), 0); j.jaw.add(g); return { g, sh: section(rs, { top: hs((t + d) / 2), bot: hs((t + d) / 2), w: hs(w), p: .9, pb: .75 }) } });
    S.jst = jst; S.jaw = new Loft(j.root, skin, jst.length, rs, 3, [1, 1], 1); S.jaw.plainMat = plain; const J = H.jaw, xl = J[J.length - 1][0], bs = H.beakJ;
    S.jawCol = (u, k, z, y, ext) => { const a = k / rs * PI * 2, si = u * (J.length - 1), i = Math.min(J.length - 2, Math.floor(si)), x = J[i][0] + (J[i + 1][0] - J[i][0]) * (si - i); if (bs != null && x > bs - .06) return PL(mix(cB, cK, sm((x - bs + .06) / .12))); if (Math.cos(a) > .8 && u > .1 && u < .8) return PL(mix(cM, [1, .75, .7], .3)); return shade(y / ext * .5 - .1, 0, a) } }
  /* eyes, nostrils */
  const eM = LM(0x14100a), iM = LM(C.eye), prof = x => { const s = H.st; let i = 0; while (i < s.length - 2 && s[i + 1][0] < x) i++; const t = cl((x - s[i][0]) / (s[i + 1][0] - s[i][0])), L = q => s[i][q] + (s[i + 1][q] - s[i][q]) * t; return { t: L(1), b: L(2), w: L(3) } }, side = (x, y) => { const p = prof(x), c = (p.t + p.b) / 2, h = (p.t - p.b) / 2, d = Math.min(.97, Math.abs(y - c) / h); return p.w * Math.pow(1 - Math.pow(d, 2 / H.p), H.p / 2) };
  { const [x, y, r] = H.eye, z = H.croc ? .2 : side(x, y); for (const s of [-1, 1]) { if (H.croc) j.head.add(blobM(LM(C.d), V(hs(x), hs(y - .05), s * hs(z)), V(hs(.16), hs(.1), hs(.1))));
      j.head.add(blobM(eM, V(hs(x), hs(y), s * hs(H.croc ? z + .06 : z - r * .35)), V(hs(r * 1.2), hs(r), hs(r * .8)))); j.head.add(blobM(iM, V(hs(x + r * .1), hs(y + r * .05), s * hs(H.croc ? z + .095 : z + r * .18)), V(hs(r * .6), hs(r * .6), hs(r * .4))));
      const [nx, ny, nr] = H.nos; j.head.add(blobM(key === 'trike' ? LM(new THREE.Color().setRGB(...cD.map(v => v * .3))) : eM, V(hs(nx), hs(ny), s * hs(H.croc ? .1 : side(nx, ny) * .93)), V(hs(nr * (key === 'trike' ? 1.05 : 1.2)), hs(nr * (key === 'trike' ? .85 : .6)), hs(nr * (H.croc ? 1 : key === 'trike' ? .22 : .35))))) } }
  if (key === 'trike') trikeHead(j, S, { hs, cB, cD, C, dbl, plain, skin, side });
  if (key === 'deino') { /* thick blunt teeth, larger toward the front and round the 4th place; armour of domed scutes */
    const tM = LM(C.teeth), TG = new THREE.ConeGeometry(1, 1, 7); const T = (p, x, y, z, h, r, up) => { const m = new THREE.Mesh(TG, tM); m.position.set(hs(x), hs(y), hs(z)); m.scale.set(hs(r), hs(h), hs(r)); if (!up) m.rotation.x = PI; p.add(m) };
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const x = .42 + i * .078, big = i === 13 || i === 4 || i === 5 ? 1.5 : 1, h = .085 * big; T(j.head, x, -.11 - h * .3, s * prof(x).w * .93, h, .026 * big, 0) }
    const JW = x => { const s = H.jaw; let i = 0; while (i < s.length - 2 && s[i + 1][0] < x) i++; const t = cl((x - s[i][0]) / (s[i + 1][0] - s[i][0])); return s[i][3] + (s[i + 1][3] - s[i][3]) * t };
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const x = .28 + i * .078, big = i === 11 ? 1.7 : 1, h = .075 * big; T(j.jaw, x, .04, s * JW(x) * .84, h, .024 * big, 1) }
    deinoScutes(j, R, { LM, C, cB, cD }) }
  if (key === 'stego') stegoArmour(j, R, { plain, dbl, cB, cD, C, LM });
  /* legs */
  S.legs = j.legs.map(() => new Loft(j.body, skin, 9, 18, 4, [0, 1], 1)); for (const l of S.legs) l.capB = [.45, .02]; /* flat soles */ const el = (a, b, p = 1) => section(18, { top: a, bot: a, w: b, p });
  const mkL = (r, k) => R.sprawl ? [el(r[0] * 1.1, r[0]), el(r[0] * 1.35, r[0] * 1.05), el(r[0] * 1.2, r[0]), el(r[1] * 1.25, r[1] * 1.1), el(r[1] * 1.25, r[1] * 1.1), el(r[1], r[1] * .9), el(r[2] * 1.1, r[2]), el(r[2] * 1.1, r[2] * 1.2), el(r[2] * 1.0, r[2] * 1.2)]
    : [el(r[0] * 1.5 * k, r[0] * .8), el(r[0] * 1.55 * k, r[0] * .95), el(r[0] * 1.25 * (k * .5 + .5), r[0] * .9), el(r[1] * 1.3, r[1] * 1.12), el(r[1] * 1.12, r[1] * 1.02), el(r[1] * .98, r[1] * .92), el(r[2] * 1.12, r[2] * 1.08), el(r[2] * 1.25, r[2] * 1.22), el(r[2] * 1.3, r[2] * 1.28)];
  S.legSh = [mkL(R.hr, R.thK ?? 1.25), mkL(R.fr, 1.1)]; S.legCol = (u, k, z, y, ext) => { const a = k / 18 * PI * 2; return u < .45 ? shade(.1, 0, a) : mix(cB, cD, sm((u - .45) / .5) * .5) };
  if (!R.sprawl) { const hg = new THREE.SphereGeometry(1, 12, 8), P = hg.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) P.setY(i, P.getY(i) * .25); hg.computeVertexNormals(); S.hoof = j.legs.map(L => L.claw.map(() => { const m = new THREE.Mesh(hg, LM(C.nail || 0x6a5f4a)); m.frustumCulled = false; j.body.add(m); return m })) }
  else for (const L of j.legs) { for (const t of L.toes) { t.layers.set(0); t.visible = true } for (const c of L.claw) { c.layers.set(0); c.visible = true } }
  j.root.traverse(o => { o.frustumCulled = false }) }

/* Triceratops: solid frill (no holes) of parietal + squamosals with low epoccipitals round the rim, ~1 m brow horns, short nose horn, cheek horns */
function trikeHead(j, S, { hs, cB, cD, C, dbl, plain, side }) { const nA = 36, nR = 9, pos = [], col = [], idx = [], cF = col3(C.frill), cFm = col3(C.frillM), cR = col3(C.frillR);
  const L = 1.12, th = .2, D = V(-Math.cos(th), Math.sin(th), 0), N = V(Math.sin(th), Math.cos(th), 0), base = V(.16, .26, 0); // rises back over the neck; N = its front/upper face
  const pt = (a, r, off) => { const f = (a / nA * 2 - 1) * 1.95, sc = 1 + .035 * Math.abs(Math.sin(f * 4.6)) * (r > .98 ? 1 : 0), x = Math.cos(f) * (Math.cos(f) > 0 ? L : .34) * r * sc, z = Math.sin(f) * .82 * r * sc; const sag = -.3 * (z / .82) ** 2 + .07 * r * r; return base.clone().addScaledVector(D, x + .04).addScaledVector(N, sag + off).add(V(0, 0, z)) };
  for (const sd of [1, -1]) for (let r = 0; r <= nR; r++) for (let a = 0; a <= nA; a++) { const q = r / nR, t = .035 + .05 * (1 - q) + (q > .88 ? .02 : 0), p = pt(a, q, sd * t * (r === nR ? .55 : 1)); pos.push(hs(p.x), hs(p.y), hs(p.z)); const f = (a / nA * 2 - 1) * 1.95, spot = sm((Math.sin(f * 3.1 + 1.57) * Math.sin(q * 5.2) - .25) * 3) * .75; col.push(...(q > .93 ? mix(cF, cR, .5) : sd > 0 ? mix(mix(cB, cF, sm(q * 1.6)), cFm, spot * .6) : mix(cB, cD, .4))) }
  const W = nA + 1, F = (nR + 1) * W; for (let r = 0; r < nR; r++) for (let a = 0; a < nA; a++) { const p = r * W + a; idx.push(p, p + 1, p + W, p + 1, p + W + 1, p + W); idx.push(F + p, F + p + W, F + p + 1, F + p + 1, F + p + W, F + p + W + 1) }
  for (let a = 0; a < nA; a++) { const p = nR * W + a; idx.push(p, p + 1, F + p, p + 1, F + p + 1, F + p) }
  const fr = mesh(pos, col, idx, dbl); j.head.add(fr); j.frill = fr;
  /* epoccipitals: 5 on each squamosal, 2 on each side of the parietal, 1 in the middle; low triangles in an adult */
  const kM = new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(...mix(cF, cR, .7)) }); for (let i = -7; i <= 7; i++) { const a = nA / 2 + i * nA / 15.5, p = pt(a, 1, 0), o = p.clone().sub(pt(a, .85, 0)).normalize(), m = new THREE.Mesh(new THREE.ConeGeometry(.088, .085, 8), kM); m.position.set(hs(p.x + o.x * .02), hs(p.y + o.y * .02), hs(p.z + o.z * .02)); m.quaternion.setFromUnitVectors(UP, o); m.scale.set(hs(1), hs(1), hs(.6)); j.head.add(m) }
  /* horns: bony core plus sheath, ~1 m; each in two parts so a snapped horn leaves a stump */
  const h0 = mix(col3(C.horn), cB, .35), h1 = col3(C.horn); S.horns = {}; for (const s of [-1, 1]) { const a = V(.4, .36, s * .2), b = V(1.32, .82, s * .36), c = V(.86, .84, s * .36), q = [a, c, b].map(v => v.multiplyScalar(hs(1))); const r = hs(.115);
    j.head.add(horn(...q, r, h0, h1, plain, 0, .4)); const tip = horn(...q, r, h0, h1, plain, .4, 1); j.head.add(tip); S.horns[s > 0 ? 'rhorn' : 'lhorn'] = tip;
    const e = horn(V(.2, -.14, s * .4).multiplyScalar(hs(1)), V(.17, -.22, s * .56).multiplyScalar(hs(1)), V(.08, -.32, s * .62).multiplyScalar(hs(1)), hs(.11), cB, h1, plain); j.head.add(e) }
  j.head.add(horn(V(1.06, .3, 0).multiplyScalar(hs(1)), V(1.14, .5, 0).multiplyScalar(hs(1)), V(1.26, .6, 0).multiplyScalar(hs(1)), hs(.1), h0, h1, plain)) }

/* a dermal plate: broad base sunk in the skin, thick in the middle, thin at the rim, fine grooves up the faces */
function plate(h, w, tk, lean, c0, c1, mat) { const nu = 10, nv = 10, pos = [], col = [], idx = [];
  const prof = v => { const b = v < .28 ? .72 + .28 * sm(v / .28) : 1 - Math.pow((v - .28) / .72, 1.35); return Math.max(.02, b) }; // widest a third of the way up, then to a point
  for (const sd of [1, -1]) for (let i = 0; i <= nv; i++) for (let k = 0; k <= nu; k++) { const v = i / nv, u = k / nu * 2 - 1, hw = w * .5 * prof(v), t = tk * (1 - u * u * .9) * (1 - .85 * v) * .5 + .006; pos.push(u * hw - lean * h * v * v, v * h - h * .1, sd * t); const gr = 1 - .1 * Math.max(0, Math.sin(u * 9 + v * 2 * Math.sign(u))), c = mix(c0, c1, sm(v * 1.15)); col.push(...c.map(q => q * gr * (.88 + .12 * (1 - u * u)))) }
  const W = nu + 1, F = (nv + 1) * W; for (let i = 0; i < nv; i++) for (let k = 0; k < nu; k++) { const p = i * W + k; idx.push(p, p + 1, p + W, p + 1, p + W + 1, p + W, F + p, F + p + W, F + p + 1, F + p + 1, F + p + W, F + p + W + 1) }
  for (let i = 0; i < nv; i++) for (const k of [0, nu]) { const p = i * W + k; idx.push(p, p + W, F + p, p + W, F + p + W, F + p) } return mesh(pos, col, idx, mat) }
/* Stegosaurus ungulatus: two alternating rows of pointed plates, largest over the hips and tail base, four tail spikes held out sideways */
function stegoArmour(j, R, { dbl, plain, C, LM }) { const c0 = col3(C.plate), c1 = col3(C.plate2), P = R.pl, sl = R.tail.L / R.tail.n, B = R.bd, tl = j.tail, topAt = x => { let i = 0; while (i < B.length - 2 && B[i + 1][0] < x) i++; const t = cl((x - B[i][0]) / (B[i + 1][0] - B[i][0])); return [B[i][1] + (B[i + 1][1] - B[i][1]) * t, (B[i + 1][1] - B[i][1]) / (B[i + 1][0] - B[i][0])] };
  P.forEach(([x, h, w], i) => { const s = i % 2 ? 1 : -1, m = plate(h, w, .1 + .06 * h, .22, c0, c1, dbl); let par, y, sl2 = 0, X = x; const zt = Math.min(.1, .14 * h + .02);
    if (x > R.neck[0][0] - .12) { const k = x > R.neck[1][0] - .1 ? 1 : 0; par = j.neck[k]; X = x - R.neck[k][0]; y = R.nk[k][0] * (k ? .55 : .74) } else if (x > B[0][0] - .05) { par = j.pelvis; const [ty, d] = topAt(x); y = ty - R.hipH; X = x - R.hipX; sl2 = Math.atan(d) } else { const d = B[0][0] - .1 - x, k = Math.min(tl.length - 1, Math.floor(d / sl)); par = tl[k]; X = -(d - k * sl); y = tl[k].userData.r * 1.0 }
    m.position.set(X, y, s * zt); m.rotation.set(s * .16, 0, sl2); par.add(m) });
  /* thagomizer: two pairs of ~0.75 m spikes near the tail end pointing out, back and slightly up (Carpenter 1998), in a skin base */
  const hM = plain, a0 = col3(C.horn).map(v => v * .72), a1 = col3(C.horn), Lk = R.spk; for (const [k, off, f] of [[tl.length - 2, -.05, 1], [tl.length - 1, -.02, .92]]) for (const s of [-1, 1]) { const r = tl[k].userData.r, a = V(off, r * .25, s * r * .35), b = V(off - Lk * f * .55, r * .25 + Lk * f * .28, s * (r * .35 + Lk * f * .78)), c = V(off - Lk * f * .2, r * .25 + Lk * f * .2, s * (r * .35 + Lk * f * .45)); tl[k].add(horn(a, c, b, .068, a0, a1, hM)) }
  /* throat: a patch of small bony studs under the neck (gular ossicles) */
  const gM = LM(C.l); for (let i = 0; i < 26; i++) { const k = i < 13 ? 0 : 1, a = ((i * 7919) % 97) / 97 - .5, b = ((i * 104729) % 89) / 89 - .5, [t, bt, w] = R.nk[k]; const g = blobM(gM, V(b * .32, -bt * Math.cos(a * 1.3) * .9, Math.sin(a * 1.3) * w * .9), V(.022, .012, .022)); j.neck[k].add(g) } }
/* Deinosuchus: thick pitted, almost hemispherical scutes in rows along the back, a double then single crest on the tail */
function deinoScutes(j, R, { cB, cD, C }) { const g0 = new THREE.SphereGeometry(1, 10, 6, 0, PI * 2, 0, PI / 2), mt = new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(...mix(cD, cB, .55)) }), B = R.bd, tl = j.tail, sl = R.tail.L / R.tail.n;
  const at = x => { let i = 0; while (i < B.length - 2 && B[i + 1][0] < x) i++; const t = cl((x - B[i][0]) / (B[i + 1][0] - B[i][0])); return [1, 2, 3].map(q => B[i][q] + (B[i + 1][q] - B[i][q]) * t) };
  const x0 = B[0][0] + .05, x1 = B[B.length - 1][0], nx = 13; for (let i = 0; i < nx; i++) { const x = x0 + (x1 - x0) * i / (nx - 1), [t, b, w] = at(x), c = b + (t - b) * .52, h = t - c; for (let r = -2; r <= 2; r += 1) { const s = r + (r >= 0 ? .5 : .5), a = (r) * .3 + .0, k = 1 - .12 * Math.abs(r), m = new THREE.Mesh(g0, mt); const e = .86, sn = Math.sin(a), cs = Math.cos(a), z = w * Math.sign(sn) * Math.abs(sn) ** e, y = h * cs ** e; m.position.set(x - R.hipX + (r % 2 ? .08 : 0), c + y - R.hipH - .02, z); m.scale.set(.115 * k, .075 * k, .095 * k); m.rotation.x = Math.atan2(z / (w * w), y / (h * h)); j.pelvis.add(m) } }
  const cg = new THREE.ConeGeometry(1, 1, 4, 1); cg.rotateY(PI / 4); cg.translate(0, .5, 0); tl.forEach((g, i) => { if (!i) return; const r = g.userData.r, k = i / (tl.length - 1), two = k < .5; for (const f of [.15, .62]) for (const s of two ? [-1, 1] : [0]) { const m = new THREE.Mesh(cg, mt), h = .08 + .07 * Math.sin(PI * Math.min(1, .25 + k * .8)); m.position.set(-sl * f, r * R.tw[0] * (two ? .9 : .97) - .03, s * r * R.tw[1] * .5); m.scale.set(sl * .3, h, .045); m.rotation.x = s * .25; g.add(m) } });
  j.neck.forEach((g, i) => { if (i === j.neck.length - 1) return; for (const s of [-1.5, -.5, .5, 1.5]) for (const dx of [-.12, .12]) { const m = new THREE.Mesh(g0, mt), [t, b, w] = R.nk[i], a = s * .32; m.position.set(dx, t * Math.cos(a) ** .9 - .02, Math.sin(a) * w); m.scale.set(.11, .08, .09); m.rotation.x = a; g.add(m) } }) }

export function updateQ(an) { const j = an.j, S = j.sq; if (!S) return; const root = an.root; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), wp = g => V().setFromMatrixPosition(g.matrixWorld).applyMatrix4(inv), dr = (g, x, y) => V(x, y, 0).transformDirection(g.matrixWorld).transformDirection(inv);
  const P = S.st.map(s => wp(s.g)), NR = S.st.map(s => s.part === 'head' || s.part === 'body' ? dr(s.g, 1, 0) : null); const n0 = S.st.findIndex(s => s.part === 'neck'); NR[n0] = P[n0 + 1].clone().sub(P[n0]).normalize().add(NR[n0 - 1]).normalize();
  S.main.update(P, S.st.map(s => dr(s.g, 0, 1)), S.st.map(s => s.sh), false, S.mainCol, NR);
  S.jaw.update(S.jst.map(s => wp(s.g)), S.jst.map(s => dr(s.g, 0, 1)), S.jst.map(s => s.sh), false, S.jawCol, S.jst.map(s => dr(s.g, 1, 0)));
  if (S.horns && an.brk) for (const k in S.horns) S.horns[k].visible = !an.brk[k];
  updateLegsQ(an) }
export function updateLegsQ(an) { const j = an.j, S = j.sq, R = j.R; if (!S) return; const lr = (a, b, t) => a.clone().lerp(b, t), side = V(0, 0, 1);
  j.legs.forEach((L, i) => { const H = L.thigh.position.clone(), K = L.shin.position.clone(), A = L.meta.position.clone(), F = L.toes[0].position.clone(), r = L.fr ? R.fr : R.hr, l = L.fr ? R.fl : R.hl, W = L.fr ? R.shW : R.hipW, top = H.clone().add(R.sprawl ? V(0, l[0] * .15, -L.s * W * .7) : V(L.fr ? .02 : -.04, l[0] * (L.fr ? .35 : .3), -L.s * W * .35)), down = F.clone().sub(A).normalize(), sole = F.clone().addScaledVector(down, .02); if (an.downE) top.sub(H).applyAxisAngle(V(1, 0, 0), j.pelvis.rotation.x * Math.min(1, an.downE)).add(H);
    let sv = side; if (R.sprawl) { sv = K.clone().sub(H).cross(A.clone().sub(H)); if (sv.x < 0) sv.negate(); sv.normalize().multiplyScalar(.7).add(V(.5, 0, 0)).normalize() } else if (an.downE) sv = V(0, 0, 1).applyAxisAngle(V(1, 0, 0), j.pelvis.rotation.x * Math.min(1, an.downE));/* v0.51: a sprawled or lying leg is not flattened */ const sd = [sv]; S.legs[i].update([top, H, lr(H, K, .5), K, lr(K, A, .3), lr(K, A, .72), A, lr(A, F, .6), sole], Array(9).fill(sd[0]), S.legSh[L.fr], true, S.legCol);
    if (S.hoof) L.claw.forEach((c, t) => { const h = S.hoof[i][t], o = c.position.clone().sub(F).setY(0), d = o.length() || 1, rr = r[2] * 1.3; o.multiplyScalar(1 / d); h.position.copy(F).addScaledVector(o, rr * .86); h.position.y = F.y - .035; R.pl ? h.scale.set(r[2] * .46, r[2] * .62, r[2] * .4) : h.scale.set(r[2] * .36, r[2] * .5, r[2] * .36); h.quaternion.copy(L.claw[t].quaternion).identity() }) }) }
