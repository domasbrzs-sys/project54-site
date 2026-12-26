// Mesozoic Arena: PANGAEA, the island where every dinosaur lives, as its own full-window screen.
// mapScene({ mine: [{ key, st, name }] }) -> { frame(t, focus) -> canvas, labels(), wide }; label positions are shares of the window (0..1).
// focus: null = the whole island, i = visit resident i, -1 - i = visit your own animal i. The camera glides there and follows it.
// Nothing here runs down or costs anything: it is a place to look at your animals between hunts.
// Land: one height field (coast, beaches, river, lake, hills, red mesas, volcano) coloured by what grows there, in the reels' colours.
// Plants and rocks: the same low-poly trees, bushes, palms, ferns and stones as the reels' world (recipe of buildProps in reelworld.js).
import * as THREE from './model3d/three.module.min.js';
import { theropod, pose, act, SPEC } from './model3d/rigged.js';

const GRAD = (() => { const d = new Uint8Array([110, 110, 110, 255, 185, 185, 185, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const toon = (c, o) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: GRAD }, o || {}));
let R = null;
function renderer(w, h) { if (!R) { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1) } const v = R.getSize(new THREE.Vector2()); if (v.x !== w || v.y !== h) R.setSize(w, h, false); return R }
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k;
const face = (dx, dz) => Math.atan2(-dz, dx); // model forward is +x
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// value noise, and three layers of it, -1..1
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g) * 2 - 1 };
const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 9, y * 2.1 - 4) * .3 + vn(x * 4.3 - 7, y * 4.3 + 3) * .15;

// ---------- who lives where: key, x, z, name, requested by (from the reels), where its fossils are found ----------
const HOME = [
  ['trex', -33, 12, 'T. rex', '', 'North America'], ['trike', -5, 14, 'Triceratops', '', 'North America'], ['allo', -34, -9, 'Allosaurus', '@nechmebytsvabe', 'North America'], ['anky', -9, -5, 'Ankylosaurus', '@nechmebytsvabe', 'North America'],
  ['spino', -23, -32, 'Spinosaurus', '@mohamad_rizki01', 'North Africa'], ['cerato', -3, -41, 'Ceratosaurus', '@mohamad_rizki01', 'North America'], ['giga', 19, -24, 'Giganotosaurus', '@gomezmiltonn', 'South America'],
  ['carcharo', 33, -9, 'Carcharodontosaurus', '@gomezmiltonn', 'North Africa'], ['deinosuchus', -3, 34, 'Deinosuchus', '@cody_homerunner', 'North America'], ['sucho', 12, 32, 'Suchomimus', '@faxhecux750x', 'West Africa'],
  ['stego', 21, 15, 'Stegosaurus', '@joaquinfernandez6311', 'North America'], ['tyranno', 3, -16, 'Tyrannotitan', '@gomezmiltonn', 'South America'], ['acro', 35, 7, 'Acrocanthosaurus', '@gomezmiltonn', 'North America'],
  ['anax', -15, 44, 'Allosaurus anax', '@joaquinfernandez6311', 'North America'], ['utah', -30, 28, 'Utahraptor', '@cody_homerunner', 'North America'], ['compy', 9, 22, 'Compsognathus', '@defa_554', 'Europe'], ['bary', -4, -25, 'Baryonyx', '@skxlly4k', 'Europe']];
const SWIM = { deinosuchus: 1, spino: 1 }, PLANT = { trike: 1, anky: 1, stego: 1 };
const PL = [31, 31], VOL = [14, -4], LAKE = [-22, -32];
const RIVER = [[-13, -48, .1], [-15.5, -45, .5], [-18, -40, 1.1], [-20, -34, 2], [-22, -22, 1.9], [-19.5, -13, 1.7], [-23, -3, 1.8], [-18.5, 6, 2.2], [-20, 16, 1.8], [-13, 26, 2.4], [-3, 34, 4], [10, 39, 3.4], [21, 43, 3], [29, 52, 3.6], [36, 66, 5]];

// ---------- the land ----------
const toRiver = (() => { const S = []; for (let i = 0; i < RIVER.length - 1; i++) { const a = RIVER[Math.max(0, i - 1)], b = RIVER[i], c = RIVER[i + 1], d = RIVER[Math.min(RIVER.length - 1, i + 2)];
    for (let k = 0; k < 5; k++) { const u = k / 5, cr = q => .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u); S.push([cr(0), cr(1), cr(2)]) } } S.push(RIVER[RIVER.length - 1]);
  // distance to the nearest bank, below 0 in the water
  return (x, z) => { let m = 1e9; for (let i = 0; i < S.length - 1; i++) { const [ax, az, aw] = S[i], [bx, bz, bw] = S[i + 1], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * u, z - az - dz * u) - mix(aw, bw, u); if (d < m) m = d } return m } })();
const HILL = [[-46, 6, 9, 6], [-42, -22, 9, 8], [8, -51, 11, 8], [-12, -52, 10, 9], [-43, 34, 8, 5], [44, 20, 7, 4.5], [-25, 47, 8, 3.5]], MESA = [[37, -27, 8.5, 9.5], [28, -36, 7, 7.5], [44, -15, 6, 6.5]], ISLET = [[-72, -20, 5, 2.4], [-79, -14, 3, 1.4], [-66, 38, 4.5, 2], [58, -44, 4, 2.6], [57, 40, 3.5, 1.8], [-60, -52, 3.4, 2]];
// distance to the sea along the ground, in units, below 0 out at sea
function coast(x, z) { const a = Math.atan2(z / 58, x / 50), r = 1 + .12 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5 + 2); return (1 - Math.hypot(x / 50, z / 58) / r) * 52 + fbm(x * .09, z * .09) * 5 + vn(x * .4, z * .4) * .8 }
const red = (x, z) => ss(-.25, .3, 1 - Math.hypot((x - 31) / 19, (z + 13) / 23) + fbm(x * .1 + 5, z * .1) * .35), dry = (x, z) => ss(-.2, .35, 1 - Math.hypot((x + 9) / 15, (z - 6) / 15) + fbm(x * .12, z * .12 + 8) * .5);
function rawH(x, z) { const s = coast(x, z), n = fbm(x * .07 + 3, z * .07); let h = s < 0 ? s * .3 : .75 * ss(0, 5, s) + .75 * ss(4, 11, s) + ss(6, 16, s) * (n + .35) * 1.3;
  for (const [a, b, r, k] of HILL) { const d = Math.hypot(x - a, z - b) / r; if (d < 1.3) h += k * Math.pow(1 - ss(0, 1.3, d), 1.3) * (1 + .5 * fbm(x * .22, z * .22)) * ss(0, 6, s) }
  for (const [a, b, r, k] of MESA) { const d = Math.hypot(x - a, z - b) / r + fbm(x * .25, z * .25) * .35; if (d < 1.5) h += k * (.42 * (1 - ss(.95, 1.18, d)) + .33 * (1 - ss(.66, .84, d)) + .25 * (1 - ss(.36, .5, d))) * ss(0, 4, s) }
  { const X = x - VOL[0], Z = z - VOL[1], d = Math.hypot(X, Z), an = Math.atan2(Z, X), rib = 1 + .1 * Math.sin(an * 9 + d * .3) + .06 * Math.sin(an * 17); if (d < 14) { const c = 15.5 * Math.pow(Math.max(0, 1 - d / 13.5), 1.55) * mix(1, rib, ss(1, 4, d)); h += d < 2.4 ? 10.6 - 2.6 * (1 - ss(.6, 2.4, d)) : Math.min(c, 11) } }
  for (const [a, b, r, k] of ISLET) { const d = Math.hypot(x - a, (z - b) * 1.2) / r + fbm(x * .3, z * .3) * .3; if (d < 1.4) h = Math.max(h, mix(-1.2, k, 1 - ss(.35, 1.15, d))) }
  return h }
const water = (x, z) => Math.min(toRiver(x, z) + fbm(x * .28, z * .28) * 1.7, (Math.hypot((x - LAKE[0]) / 12.5, (z - LAKE[1]) / 8) - 1) * 8 + fbm(x * .2, z * .2) * 2.5);
const BASE = new Map();
function hgt(x, z) { let h = rawH(x, z); const w = water(x, z);
  // homes are level ground, so nobody walks through a slope
  for (const [k, a, b] of [...HOME, ['plot', ...PL]]) { if (SWIM[k]) continue; const d = Math.hypot((x - a) * .8, (z - b) * 1.25), r = k === 'plot' ? 9 : 6; if (d < r + 5) { if (!BASE.has(k)) BASE.set(k, Math.min(2, Math.max(1.1, rawH(a, b)))); h = mix(BASE.get(k), h, ss(r, r + 5, d)) } }
  if (w < 6) h = w < 0 ? Math.min(h, -.15 + Math.max(-2.3, w * .55)) : Math.min(h, mix(.12 + w * .3, h, ss(2.2, 6, w)));
  return h }

export function mapScene(o) {
  const kf = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (innerWidth * innerHeight))), MW = Math.round(innerWidth * kf), MH = Math.round(innerHeight * kf), wide = MW > MH * 1.1;
  // the island is about 108 x 80 units on the screen; on a wide window it sits right of the text, on a phone under it
  const PPM = wide ? Math.min(MW * .62 / 112, MH * .97 / 88) : MW * .98 / 112, OX = wide ? MW * .165 / PPM : 0, EL = 36 * Math.PI / 180, SE = Math.sin(EL), CE = Math.cos(EL), R0 = rng(5);
  const scene = new THREE.Scene(), T = { value: 0 }, tmp = new THREE.Color();
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x8a7a50, 1.25)); const sun = new THREE.DirectionalLight(0xfff0d0, 2.3); sun.position.set(-85, 105, 38); scene.add(sun);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 700), HW = MW / 2 / PPM, HH = MH / 2 / PPM; cam.position.set(0, SE * 250, CE * 250); cam.lookAt(0, 0, 0);

  // height field with the colour of what grows on it
  const X0 = -88, X1 = 66, Z0 = -72, Z1 = 72, ST = .55, NX = Math.round((X1 - X0) / ST), NZ = Math.round((Z1 - Z0) / ST), H = new Float32Array((NX + 1) * (NZ + 1));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) H[j * (NX + 1) + i] = hgt(X0 + i * ST, Z0 + j * ST);
  const gy = (x, z) => { const u = Math.max(0, Math.min(NX - .001, (x - X0) / ST)), v = Math.max(0, Math.min(NZ - .001, (z - Z0) / ST)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * (NX + 1) + i; return mix(mix(H[q], H[q + 1], f), mix(H[q + NX + 1], H[q + NX + 2], f), g) };
  const slope = (x, z) => Math.hypot(gy(x + .6, z) - gy(x - .6, z), gy(x, z + .6) - gy(x, z - .6)) / 1.2;
  const C = Object.fromEntries(Object.entries({ g0: 0x3a6226, g1: 0x4d8030, g2: 0x6a9c3c, d0: 0x77673e, d1: 0x9a8650, s0: 0xb39c68, s1: 0xe2d09a, r0: 0x8a4a30, r1: 0xb4683e, r2: 0xd08a58, k0: 0x5c574c, k1: 0x8c8676, v0: 0x352c2a, v1: 0x5a4a42, b0: 0x4a6a58 }).map(([k, c]) => [k, new THREE.Color(c)]));
  { const N = (NX + 1) * (NZ + 1), P = new Float32Array(N * 3), K = new Float32Array(N * 3), B = new Float32Array(N), I = new Uint32Array(NX * NZ * 6), c = new THREE.Color(); let q = 0;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const n = j * (NX + 1) + i, x = X0 + i * ST, z = Z0 + j * ST, h = H[n], s = coast(x, z), w = h > 3 ? 9 : water(x, z), a = fbm(x * .13, z * .13), b = vn(x * .45 + 3, z * .45), sl = Math.hypot(H[Math.min(N - 1, n + 1)] - h, H[Math.min(N - 1, n + NX + 1)] - h) / ST, rd = red(x, z), dv = Math.hypot(x - VOL[0], z - VOL[1]);
      P.set([x, h, z], n * 3);
      c.copy(C.g0).lerp(C.g1, ss(-.5, .15, a + b * .3)).lerp(C.g2, ss(.1, .6, a + b * .35)).lerp(C.d0, ss(.3, .75, -a + b * .3) * .7);
      c.lerp(tmp.copy(C.d0).lerp(C.d1, ss(-.4, .4, b + a)), dry(x, z) * .85);
      c.lerp(tmp.copy(C.r0).lerp(C.r1, ss(-.6, .3, b + a)).lerp(C.r2, ss(.1, .8, a - b * .4) * .7), rd);
      // trodden ground around every home
      for (const [k, X, Z] of HOME) if (!SWIM[k]) { const d = Math.hypot((x - X) * .8, (z - Z) * 1.4); if (d < 7) c.lerp(rd > .5 ? C.r2 : C.d1, (1 - ss(2.5, 7, d + b * 1.6)) * .55) }
      c.lerp(tmp.copy(rd > .4 ? C.r0 : C.k0).lerp(rd > .4 ? C.r1 : C.k1, ss(-.4, .5, b)), ss(.75, 1.25, sl));
      if (dv < 15) c.lerp(tmp.copy(C.v0).lerp(C.v1, ss(-.5, .5, b + a)), ss(14, 8.5, dv + a * 5));
      if (h < 1.3) { const e = Math.min(s, w < 6 ? w * 1.7 : 99); c.lerp(tmp.copy(C.s0).lerp(C.s1, ss(-.4, 1.2, h * 1.2 + b * .25)), 1 - ss(2.6, 4.6, e + a * 2 + b * 1.1)); if (h < 0) c.lerp(C.b0, ss(0, -1.3, h)) }
      K.set([c.r, c.g, c.b], n * 3); B[n] = rd * ss(.5, 1, sl);
      if (i < NX && j < NZ) { const e = n + NX + 1; I.set([n, e, n + 1, n + 1, e, e + 1], q); q += 6 } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setAttribute('band', new THREE.BufferAttribute(B, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    // fine grain, rock layers on the red cliffs and slow cloud shadows
    m.onBeforeCompile = sh => { sh.uniforms.uT = T; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float band;varying float vB;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=band;vW=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;varying float vB;varying vec3 vW;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nfloat n1=N(vW.xz*2.3),n2=N(vW.xz*7.+vW.y*5.);diffuseColor.rgb*=.8+.24*n1+.16*n2;diffuseColor.rgb*=1.-vB*.32*smoothstep(.35,.65,fract(vW.y*.85+.12*n1));float cl=N(vW.xz*.045+vec2(uT*.035,uT*.012))*.65+N(vW.xz*.11+vec2(uT*.05,0.))*.35;diffuseColor.rgb*=1.-.26*smoothstep(.56,.74,cl);') };
    const land = new THREE.Mesh(g, m); land.receiveShadow = land.castShadow = true; scene.add(land) }

  // one sheet of water for sea, river and lake: clear and pale over shallow ground, foam where it meets the land
  { const N = 512, D = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) D[j * N + i] = Math.max(0, Math.min(255, 60 - 60 * gy(X0 + (i + .5) / N * (X1 - X0), Z0 + (j + .5) / N * (Z1 - Z0))));
    const t = new THREE.DataTexture(D, N, N, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { d: { value: t }, uT: T, e: { value: new THREE.Vector4(X0, Z0, X1 - X0, Z1 - Z0) } }, vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform sampler2D d;uniform float uT;uniform vec4 e;varying vec2 p;' + NOISE + `void main(){vec2 q=(p-e.xy)/e.zw;float h=(texture2D(d,q).r*255.-60.)/60.;vec2 o=max(vec2(0.),max(-q,q-1.));h=max(h,smoothstep(0.,.05,o.x+o.y)*3.);
        float w=N(p*vec2(.35,.8)+vec2(uT*.22,uT*.3)),v=N(p*vec2(.9,2.1)-vec2(uT*.3,uT*.12)),far=N(p*.03+uT*.02);
        vec3 c=mix(vec3(.14,.42,.45),vec3(.05,.22,.31),smoothstep(.1,1.5,h));c=mix(c,vec3(.022,.115,.185),smoothstep(1.2,3.2,h+far*.8));c*=.93+.13*w;
        c+=vec3(.05,.08,.09)*smoothstep(.68,.9,w*.55+v*.45)*(.35+far);
        float s=h*5.+(w-.5)*1.1,ring=smoothstep(.16,0.,abs(fract(s*.55-uT*.16)-.5)-.04)*smoothstep(2.6,.5,s)*smoothstep(.35,.6,v+.15);float f=max(smoothstep(.55,.12,s+v*.35),ring*.75);c=mix(c,vec3(.9,.96,.94),f*.85);
        gl_FragColor=vec4(c,clamp(mix(.5,.97,smoothstep(0.,1.1,h))+f*.4,0.,1.));
        #include <colorspace_fragment>
        }` });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), m); sea.rotation.x = -Math.PI / 2; sea.position.y = 0; sea.renderOrder = 2; scene.add(sea) }

  // plants and stones, by what the ground is
  const parts = { trunk: [], blob: [], frond: [], rock: [], tuft: [], cone: [] }, Q = new THREE.Quaternion(), E = new THREE.Euler();
  const add = (k, x, y, z, ry, rz, sx, sy, sz, c) => parts[k].push([new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(0, ry, rz)).clone(), new THREE.Vector3(sx, sy, sz)), c]);
  const col = (...a) => new THREE.Color(a[R0() * a.length | 0]).multiplyScalar(.88 + R0() * .24), LEAF = [0x245a26, 0x35802f, 0x4a9438], FERN = [0x76b848, 0x86c94e], BARK = new THREE.Color(0x5a4030);
  function tree(x, z, r, kind) { const y = gy(x, z) - .1;
    if (kind === 'broad') { const h = r * 1.5 + 1.4 + R0() * 1.4, nb = 3 + (R0() * 3 | 0); add('trunk', x, y, z, R0() * 6, 0, r * .08 + .14, h, r * .08 + .14, BARK); for (let b = 0; b < nb; b++) { const a = b / nb * 6.28 + R0(), d = b ? r * .42 : 0; add('blob', x + Math.cos(a) * d, y + h - (b ? r * .12 : -r * .1) + R0() * .4, z + Math.sin(a) * d, R0() * 6, 0, r * .55, r * .3, r * .55, col(...LEAF)) } }
    else if (kind === 'bush') { const nb = 3 + (R0() * 3 | 0); for (let b = 0; b < nb; b++) { const a = R0() * 6.28, d = R0() * r * .5, s = r * (.4 + R0() * .2); add('blob', x + Math.cos(a) * d, y + s * .5, z + Math.sin(a) * d, R0() * 6, 0, s, s * .8, s, col(...LEAF)) } }
    else if (kind === 'conifer') { const h = r * 3.4 + 1.5; add('trunk', x, y, z, 0, 0, .2, h * .5, .2, BARK); const c = col(0x1f4a2a, 0x2a5c30, 0x336b34); for (let b = 0; b < 4; b++) add('cone', x, y + h * (.2 + b * .19), z, R0() * 6, 0, r * (.62 - b * .13), h * .34, r * (.62 - b * .13), c.clone().multiplyScalar(.9 + b * .08)) }
    else { const h = kind === 'palm' ? r * 1.6 + 1 + R0() * 1.6 : .4 + R0() * .7, n = 10 + (R0() * 4 | 0), lean = (R0() - .5) * .24; add('trunk', x, y, z, 0, lean, r * .1 + .06, h, r * .1 + .06, BARK.clone().multiplyScalar(1.25)); for (let f = 0; f < n; f++) add('frond', x - Math.sin(lean) * h, y + Math.cos(lean) * h, z, -(f / n * 6.28 + R0() * .3), .3 + R0() * .4, r * .95, 1, r * .3 + .08, col(...FERN).multiplyScalar(.82)) } }
  function fern(x, z, s) { const n = 5 + (R0() * 3 | 0), y = gy(x, z); for (let f = 0; f < n; f++) add('frond', x, y, z, -(f / n * 6.28 + R0() * .5), .5 + R0() * .35, s, 1, s * .35, col(...FERN)) }
  // homes, your land and the crater rim stay open
  const near = (x, z, k = 1) => { let m = Math.hypot((x - PL[0]) * .8, z - PL[1]) - 7.5 * k; for (const [q, a, b] of HOME) m = Math.min(m, Math.hypot((x - a) * .75, (z - b) * 1.35) - (q === 'compy' ? 2.5 : 5.6) * k); return m };
  // nothing tall right in front of an animal: a tree of height h hides what stands h / tan(camera) behind it
  const hides = (x, z, h) => HOME.some(([q, a, b]) => Math.abs(x - a) < 8 && z > b && z - b < h * 1.4 + 2) || (Math.abs(x - PL[0]) < 9 && z > PL[1] && z - PL[1] < h * 1.4 + 4);
  for (let n = 0; n < 5200; n++) { const x = X0 + R0() * (X1 - X0), z = Z0 + R0() * (Z1 - Z0), h = gy(x, z); if (h < .45 || (Math.hypot(x - VOL[0], z - VOL[1]) < 9.5)) continue;
    const sl = slope(x, z), rd = red(x, z), dr = dry(x, z), w = water(x, z), s = coast(x, z), a = fbm(x * .1 + 20, z * .1), nr = near(x, z), u = R0(); if (sl > .85) { if (u < .1) add('rock', x, h, z, R0() * 6, 0, .5 + R0() * .6, .4 + R0() * .5, .5 + R0() * .5, rd > .4 ? col(0xb4683e, 0x8a4a30) : col(0x8c8676, 0x6c675a)); continue }
    const shore = (s < 6 || s > 90) && s > 1.6 || w < 4.5 && w > 1, r = 1.7 + R0() * 1.5;
    if (nr < 0) { if (u < .2 && nr > -3) fern(x, z, .5 + R0() * .3); continue }
    if (rd > .45) { if (u < .03) fern(x, z, .7); else if (u < .055) add('rock', x, h, z, R0() * 6, 0, .5 + R0(), .5 + R0() * .7, .5 + R0() * .8, col(0xb4683e, 0x9a5434)); else if (u < .066 && !hides(x, z, 4)) tree(x, z, 1.4, 'cycad'); continue }
    if (shore) { if (u < .1 && !hides(x, z, 6)) tree(x, z, r * .85, 'palm'); else if (u < .3) fern(x, z, .55 + R0() * .4); else if (u < .33) add('rock', x, h, z, R0() * 6, 0, .4 + R0() * .7, .3 + R0() * .4, .4 + R0() * .6, col(0xb8b29e, 0x8c8676)); continue }
    const wood = a * 1.4 + .24 - dr * .5 + (h > 2.6 ? .14 : 0); // woods grow in patches
    if (u < wood * .62) { const big = h > 2.4 && R0() < .7 ? 'conifer' : R0() < .72 ? 'broad' : 'bush'; if (!hides(x, z, big === 'bush' ? 2 : 6)) tree(x, z, big === 'bush' ? r * .8 : r, big); else fern(x, z, .7) }
    else if (u < .34) fern(x, z, .5 + R0() * .4); else if (u < .355 && !hides(x, z, 3)) tree(x, z, 1.5, 'cycad'); else if (u < .37) add('rock', x, h, z, R0() * 6, 0, .4 + R0() * .6, .3 + R0() * .4, .4 + R0() * .6, col(0xb8b29e, 0x8c8676)) }
  for (let n = 0; n < 9000; n++) { const x = X0 + R0() * (X1 - X0), z = Z0 + R0() * (Z1 - Z0), h = gy(x, z); if (h < .7 || red(x, z) > .5 || slope(x, z) > .8 || Math.hypot(x - VOL[0], z - VOL[1]) < 11 || fbm(x * .13, z * .13) < -.12 + R0() * .15) continue; const k = .28 + R0() * .3; add('tuft', x, h, z, R0() * 6, 0, k, k * 1.3, k, col(0x4d8030, 0x6a9c3c, 0x7fae48)) }
  for (let n = 0; n < 40; n++) { const a = R0() * 6.28, d = 9 + R0() * 5, x = VOL[0] + Math.cos(a) * d, z = VOL[1] + Math.sin(a) * d; if (near(x, z) > -1.5) add('rock', x, gy(x, z), z, R0() * 6, 0, .4 + R0() * .7, .4 + R0() * .5, .4 + R0() * .6, col(0x453a36, 0x5a4a42)) }
  { const jit = (g, amt, sd) => { const p = g.attributes.position, r = rng(sd), mp = new Map(); for (let k = 0; k < p.count; k++) { const id = [p.getX(k), p.getY(k), p.getZ(k)].map(v => v.toFixed(3)).join(); let f = mp.get(id); if (f == null) mp.set(id, f = 1 + (r() * 2 - 1) * amt); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f) } g.computeVertexNormals(); return g };
    const tri = a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a), 3)); g.computeVertexNormals(); return g };
    const GEO = { trunk: new THREE.CylinderGeometry(.6, 1, 1, 6).translate(0, .5, 0), blob: jit(new THREE.IcosahedronGeometry(1, 1), .16, 7), cone: new THREE.ConeGeometry(1, 1, 7).toNonIndexed().translate(0, .5, 0), rock: jit(new THREE.DodecahedronGeometry(1, 0), .2, 11).translate(0, .35, 0),
      frond: tri([0, 0, 0, .3, .05, .5, 1, -.18, 0, 0, 0, 0, 1, -.18, 0, .3, .05, -.5, .3, .05, .5, .55, .08, 0, 1, -.18, 0]), tuft: tri([-.35, 0, 0, -.12, 0, .05, -.5, .8, .1, -.12, 0, 0, .14, 0, 0, .05, 1.15, 0, .14, 0, 0, .36, 0, -.05, .55, .75, -.1]) };
    GEO.cone.computeVertexNormals();
    const leafy = side => { const m = toon(0xffffff, { side }); m.onBeforeCompile = sh => { sh.uniforms.uT = T; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <project_vertex>', 'float sw=sin(uT*1.1+instanceMatrix[3].x*.35+instanceMatrix[3].z*.2);transformed.x+=sw*.05*(.4+position.y);\n#include <project_vertex>') }; return m };
    const MA = toon(0xffffff), ML = leafy(THREE.FrontSide), MD = leafy(THREE.DoubleSide);
    for (const k in parts) { const L = parts[k]; if (!L.length) continue; const im = new THREE.InstancedMesh(GEO[k], k === 'frond' || k === 'tuft' ? MD : k === 'blob' || k === 'cone' ? ML : MA, L.length); L.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c) }); im.frustumCulled = false; im.castShadow = k !== 'tuft'; im.receiveShadow = true; scene.add(im) } }

  // the volcano: lava in the crater, a thin stream down the front, slow smoke
  const lavaM = new THREE.ShaderMaterial({ uniforms: { uT: T }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uT;varying vec3 p;' + NOISE + 'void main(){float n=N(vec2(p.x*2.5,p.z*2.5-uT*.35))*.6+N(vec2(p.x*6.,p.z*6.-uT*.6))*.4;vec3 c=mix(vec3(.55,.07,.02),vec3(1.,.36,.05),smoothstep(.3,.6,n));c=mix(c,vec3(1.,.8,.3),smoothstep(.62,.8,n));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
  { const g = new THREE.CircleGeometry(1.9, 24); g.rotateX(-Math.PI / 2); g.translate(VOL[0], gy(...VOL) + .5, VOL[1]); scene.add(new THREE.Mesh(g, lavaM));
    const P = [], I = [], n = 34; for (let i = 0; i <= n; i++) { const u = i / n, d = 1.4 + u * 9, a = 1.25 + Math.sin(u * 7) * .16 + u * .15, w = (.42 + .3 * Math.sin(u * 9 + 1) * u) * (1 - u * .55), x = VOL[0] + Math.cos(a) * d, z = VOL[1] + Math.sin(a) * d; for (const s of [-1, 1]) { const X = x - Math.sin(a) * w * s, Z = z + Math.cos(a) * w * s; P.push(X, Math.max(gy(X, Z), gy(x, z)) + .1, Z) } if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setIndex(I); lavaM.side = THREE.DoubleSide; scene.add(new THREE.Mesh(s, lavaM)) }
  const smoke = [], puff = new THREE.IcosahedronGeometry(1, 2); for (let i = 0; i < 11; i++) { const b = new THREE.Mesh(puff, new THREE.MeshLambertMaterial({ color: 0xe6e0d8, transparent: true, depthWrite: false, emissive: 0x4a4440 })); b.renderOrder = 4; scene.add(b); smoke.push(b) }

  // pterosaurs circling over the coast and the volcano
  const wing = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.45, 0, 0, .1, 0, s * 1.1, -.35, 0, 0, .1, 0, s * 1.1, -.25, .02, s * 2.4, -.35, 0, 0], 3)); g.computeVertexNormals(); return g };
  const flyers = [[-44, -30, 11, 15, .16], [-40, -27, 9, 13, .19], [16, -6, 13, 17, -.13], [30, 44, 12, 11, .17], [-52, 20, 10, 12, -.15]].map(([x, z, r, y, w], i) => { const g = new THREE.Group(), m = toon(i % 2 ? 0x8a5a44 : 0x6a5a50, { side: THREE.DoubleSide }), b = new THREE.Mesh(new THREE.ConeGeometry(.2, 1.3, 6).rotateZ(-Math.PI / 2), m), hd = new THREE.Mesh(new THREE.ConeGeometry(.13, 1, 5).rotateZ(-Math.PI / 2), toon(0xd8a050)), cr = new THREE.Mesh(new THREE.ConeGeometry(.1, .7, 4).rotateZ(Math.PI / 2), toon(0xc85a2c)); hd.position.set(1, .06, 0); cr.position.set(.35, .2, 0); const L = new THREE.Mesh(wing(-1), m), W = new THREE.Mesh(wing(1), m); g.add(b, hd, cr, L, W); g.scale.setScalar(1.15); g.traverse(q => { q.castShadow = q.isMesh }); scene.add(g); return { g, L, W, x, z, r, y, w, p: i * 1.9 } });

  // your land: a nest with eggs and the orange flag
  const land = new THREE.Group(), fy = gy(PL[0] - 7, PL[1] - 5); scene.add(land); { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.13, .18, 8, 8), toon(0xd8c8a0)); pole.position.set(PL[0] - 7, fy + 4, PL[1] - 5); land.add(pole);
    const nx = PL[0] + 7, nz = PL[1] - 4, ny = gy(nx, nz), tw = [0x7a5a34, 0x9a7448, 0x5e4426].map(c => toon(c)), tg = new THREE.CylinderGeometry(.07, .07, 1.5, 5); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28 * 3, r = 1.35 + (i % 3) * .16, t = new THREE.Mesh(tg, tw[i % 3]); t.position.set(nx + Math.cos(a) * r, ny + .12 + (i % 4) * .11, nz + Math.sin(a) * r); t.rotation.set(Math.PI / 2, 0, -a + (R0() - .5) * .9, 'YXZ'); t.rotation.set((R0() - .5) * .5, -a + (R0() - .5) * .8, 0); t.rotateX(Math.PI / 2); land.add(t) }
    for (const [a, b] of [[-.4, .1], [.35, -.25], [.2, .45]]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), toon(0xeee2c4)); e.scale.y = 1.3; e.position.set(nx + a, ny + .42, nz + b); land.add(e) } land.traverse(q => { q.castShadow = q.receiveShadow = !!q.isMesh }) }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.2, 14, 4).translate(1.9, 0, 0), new THREE.MeshLambertMaterial({ color: 0xff6a13, side: THREE.DoubleSide, emissive: 0x802800 })); cloth.position.set(PL[0] - 7, fy + 6.7, PL[1] - 5); cloth.castShadow = true; scene.add(cloth); const cp = cloth.geometry.attributes.position, c0 = cp.array.slice();

  // residents walk slow, long loops around home and stop to look about, feed or lie down
  const place = m => { m.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true } }); scene.add(m); return m };
  const res = HOME.filter(h => SPEC[h[0]]).map((h, i) => { const m = place(theropod(h[0])), sc = Math.max(1.25, 3 / SPEC[h[0]].len), a = Math.PI * (i % 2 ? .5 : 1.5) + (R0() - .5) * 1.6, rx = h[0] === 'compy' ? 1.6 : 3.4 + R0() * 1.6; m.scale.setScalar(sc); return { h, m, sc, a, rx, rz: rx * .34, dir: i % 2 ? 1 : -1, wk: 0, x: h[1] + Math.cos(a) * rx, z: h[2] + Math.sin(a) * rx * .34, hd: null, rest: i % 3 === 0 ? 3 + R0() * 6 : 0, way: 'look', n: i } });
  const mine = o.mine.map((d, i) => { const m = place(theropod(d.key, d.st)), sc = Math.max(1.25, 4.5 / SPEC[d.key].len) * [.55, .7, .85, 1][d.st], a = i * 6.28 / Math.max(1, o.mine.length); m.scale.setScalar(sc); return { d, m, sc, a, rx: 5.2, rz: 2.2, dir: 1, wk: 0, h: [d.key, PL[0], PL[1] + .8], x: PL[0] + Math.cos(a) * 5.2, z: PL[1] + .8 + Math.sin(a) * 2.2, hd: null, rest: 0, way: 'look', n: i } });
  function live(r, t, dt) { const k = r.h[0], L = SPEC[k].len * r.sc, sp = Math.min(1.5, .5 + L * .07);
    if (r.rest > 0) { r.rest -= dt; const on = r.rest > 1.4; act(r.m, r.way === 'graze' ? { graze: on ? .9 : 0 } : r.way === 'lie' ? { lie: on ? 1 : 0, look: Math.sin(t * .3 + r.n) * .5 } : { look: Math.sin(t * .55 + r.n * 2) * .8 }); pose(r.m, t, 'idle') }
    else { // steady walking speed all the way round the loop
      const e = Math.hypot(Math.sin(r.a) * r.rx, Math.cos(r.a) * r.rz) || 1; r.a += r.dir * sp * dt / e; const nx = r.h[1] + Math.cos(r.a) * r.rx, nz = r.h[2] + Math.sin(r.a) * r.rz, d = Math.hypot(nx - r.x, nz - r.z);
      if (d > 1e-5) { const to = face(nx - r.x, nz - r.z); r.hd = r.hd == null ? to : turn(r.hd, to, Math.min(1, dt * 1.6)) } r.x = nx; r.z = nz; r.wk += d / r.sc; pose(r.m, t, 'walk', 0, dt > 0 ? d / dt / r.sc : 0);
      if (dt > 0 && Math.abs(Math.sin(r.a)) > .8 && Math.random() < dt * .22) { r.rest = 5 + Math.random() * 8; const u = Math.random(); r.way = SWIM[k] ? 'look' : PLANT[k] && u < .65 ? 'graze' : u > .72 ? 'lie' : 'look' } }
    const y = gy(r.x, r.z), hip = SPEC[k].hip * r.sc; r.y = y < 0 ? Math.max(y, k === 'deinosuchus' ? -hip * .72 : -hip * .74) : y; if (k === 'deinosuchus' && y < -.3) r.y = -hip * .72; r.m.position.set(r.x, r.y, r.z); r.m.rotation.y = r.hd ?? 0 }

  const out = document.createElement('canvas'); out.width = MW; out.height = MH;
  // view: u, v = point of the picture plane at the middle of the window, k = zoom
  const home = { u: -OX, v: wide ? 3.2 : 7, k: 1 }, view = { ...home }, plane = (x, y, z) => ({ u: x, v: y * CE - z * SE });
  function look(focus, dt) { let g = home; const r = focus == null ? null : focus < 0 ? mine[-1 - focus] : res[focus];
    if (r) { const L = SPEC[r.h[0]].len * r.sc, k = Math.max(1.6, Math.min(5.5, HW * 2 * (wide ? .36 : .62) / (L + 1))), p = plane(r.x, r.y + SPEC[r.h[0]].hip * r.sc * .8, r.z); g = { k, u: p.u - (wide ? HW * .28 / k : 0), v: p.v + (wide ? 0 : HH * .16 / k) } }
    const e = 1 - Math.exp(-dt * 3.2); view.k *= Math.pow(g.k / view.k, e); view.u += (g.u - view.u) * e; view.v += (g.v - view.v) * e;
    cam.left = view.u - HW / view.k; cam.right = view.u + HW / view.k; cam.top = view.v + HH / view.k; cam.bottom = view.v - HH / view.k; cam.updateProjectionMatrix() }
  let last = null, n = 0;
  function frame(t, focus = null) { const dt = last == null ? 0 : Math.min(.1, Math.max(0, t - last)); last = t; T.value = t; n++;
    // the whole island: every other animal moves each frame, which nobody can see at that size; up close all of them do
    res.forEach((r, i) => { r.due = (r.due || 0) + dt; if (n > 2 && focus == null && (i + n) % 2) return; live(r, t, Math.min(.2, r.due)); r.due = 0 }); mine.forEach(r => live(r, t, dt));
    for (let i = 0; i < cp.count; i++) { const x = c0[i * 3], a = x / 3.8; cp.setZ(i, Math.sin(x * 1.9 - t * 4.2) * .34 * a); cp.setY(i, c0[i * 3 + 1] - a * a * .35) } cp.needsUpdate = true; cloth.geometry.computeVertexNormals();
    smoke.forEach((b, i) => { const u = (t * .05 + i / 11) % 1, k = .7 + 3.4 * u; b.position.set(VOL[0] + u * 9 + Math.sin(i * 5) * .5, gy(...VOL) + 2 + u * 13, VOL[1] - u * 2); b.scale.set(k, k * .85, k); b.rotation.y = i + t * .1; b.material.opacity = .8 * Math.min(1, u * 9) * (1 - u) ** 1.2 });
    flyers.forEach(f => { const a = t * f.w + f.p, s = Math.sign(f.w), q = Math.sin(t * 2.6 + f.p * 3), glide = Math.max(0, Math.sin(t * .5 + f.p)), fl = q * .55 * (1 - glide * .85) + .12; f.g.position.set(f.x + Math.cos(a) * f.r, f.y + Math.sin(a * 2) * 1.2, f.z + Math.sin(a) * f.r * .8); f.g.rotation.set(0, face(-Math.sin(a) * s, Math.cos(a) * .8 * s), 0); f.g.rotateX(.3 * s); f.L.rotation.x = fl; f.W.rotation.x = -fl });
    look(focus, dt || 1);
    const r = renderer(MW, MH); if (n === 1) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; const c = sun.shadow.camera; sun.shadow.mapSize.set(2048, 2048); c.left = c.bottom = -74; c.right = c.top = 74; c.near = 10; c.far = 320; sun.shadow.bias = -.0012; sun.shadow.normalBias = .12 }
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = n % 3 === 1; r.setClearColor(0x13455e, 1); r.render(scene, cam); out.getContext('2d').drawImage(r.domElement, 0, 0); return out }
  const V = new THREE.Vector3(), proj = (x, y, z) => { V.set(x, y, z).project(cam); return { x: (V.x + 1) / 2, y: (1 - V.y) / 2 } }, at = r => proj(r.x, r.y + SPEC[r.h[0]].hip * r.sc * 1.75 + .8, r.z);
  look(null, 9);
  return { frame, wide, info: () => ({ tris: R.info.render.triangles, calls: R.info.render.calls, px: MW * MH }),
    labels: () => ({ mine: mine.map(r => ({ ...at(r), key: r.d.key, t: r.d.name })), others: res.map(r => ({ ...at(r), key: r.h[0], t: r.h[3], by: r.h[4], from: r.h[5], len: SPEC[r.h[0]].len })) }) };
}
// value noise for the shaders above
const NOISE = 'float H2(vec2 i){return fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453);}float N(vec2 w){vec2 i=floor(w),f=fract(w);f=f*f*(3.-2.*f);return mix(mix(H2(i),H2(i+vec2(1.,0.)),f.x),mix(H2(i+vec2(0.,1.)),H2(i+vec2(1.,1.)),f.x),f.y);}\n';
