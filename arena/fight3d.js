// Mesozoic Arena: the fight in the reels' own 3D world. Same painted ground and 3D trees, rocks, logs and ferns
// (reelworld.js, copied from the reel engine), same camera (orthographic, pitched 34 degrees, turning slowly so both
// animals stay side-on), same light, dark outline and underwater look, with the reel engine's rigged animals.
// Render only: it reads the fight sim and never writes to it. The sim stays flat: sim (x, y) metres = scene (x, z).
// initFight3(env) -> { draw(), yaw(), project(x, h, y), canvas, info() }; env gives live access to the game's state.
import * as THREE from './model3d/three.module.min.js';
import { Animator, RIG, RIGQ } from './model3d/rig3d.js';
import { buildYoung } from './model3d/young.js';
import * as LIFE from './model3d/rigged.js';
import { reelWorld } from './reelworld.js';

const cl = (x, a, b) => Math.max(a, Math.min(b, x)), ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x) }, TAU = Math.PI * 2;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
const h2 = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };

const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = ss(x - a), v = ss(y - b); return (h2(a, b) * (1 - u) + h2(a + 1, b) * u) * (1 - v) + (h2(a, b + 1) * (1 - u) + h2(a + 1, b + 1) * u) * v };
// camera settings of the 3D reels (ep11, ep16, ep17): pitch, start yaw, yaw range, turning speed per frame
const RAD = Math.PI / 180, PIT = 34 * RAD, VK = Math.sin(PIT), KC = Math.cos(PIT), YAW0 = 38 * RAD, YLO = 0, YHI = 85 * RAD, YF = .05, YMAX = .006;
const LW = 270, LH = 480, SMAX = 14, SMIN = 4.6, FQT = 2; // logical screen of the reels, px per metre, ground detail
const TIERS = [[4, 2.6e6, 4], [3, 1.4e6, 4], [2, .7e6, 0]]; // most render pixels per logical pixel, most pixels in all, samples per pixel (smooth edges); slow devices step down

export function initFight3(env) {
  const { GFX } = env; let tier = 0, RW = 810, RH = 1440, VW = LW, VH = LH; // VW x VH: the logical screen, 270 x 480 in the middle plus whatever the window shows beside or above it
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(RW, RH, false); R.autoClear = false; R.info.autoReset = false;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 700), M = new Map();
  const RT = new THREE.WebGLRenderTarget(RW, RH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, samples: TIERS[0][2] }); RT.texture.colorSpace = THREE.SRGBColorSpace;
  let W = null, wKey = '', cs = null, fr = 0, lost = false;
  R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); R.domElement.addEventListener('webglcontextrestored', () => { lost = false });

  // give GPU memory back between fights (shared geometry is simply uploaded again when used)
  const free = g => g.traverse(o => { if (!o.geometry) return; o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map) m.map.dispose(); if (m.gradientMap) m.gradientMap.dispose(); if (m.uniforms && m.uniforms.tex) m.uniforms.tex.value.dispose(); m.dispose() } });

  // under water, as in the reels: squashed toward the surface like refraction, fading with depth, a foam line where the body meets the water
  const DRYLAND = [], WATER = [new THREE.Plane(V(0, 1, 0), 0)], UW = new THREE.ShaderMaterial({ transparent: true, uniforms: { rf: { value: .62 }, fd: { value: 2.2 }, wl: { value: 0 } },
    vertexShader: 'uniform float rf,wl;varying float vy;varying vec3 vn;void main(){vec4 w=modelMatrix*vec4(position,1.);vy=w.y-wl;if(vy<0.)w.y=wl+vy*rf;vn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float fd;varying float vy;varying vec3 vn;void main(){if(vy>.06)discard;if(vy>-.07){gl_FragColor=vec4(.82,.93,.93,.38);return;}float sh=clamp(dot(vn,normalize(vec3(-.4,1.,-.5)))*.5+.5,0.,1.);float a=clamp(1.+vy/fd,0.,1.);gl_FragColor=vec4(mix(vec3(.10,.27,.32),vec3(.27,.52,.55),sh),a*a*.8);}' });
  // a thin dark line around everything that stands on the ground, with smooth edges
  const OL = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: RT.texture }, o: { value: new THREE.Vector2() }, k: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;uniform vec2 o;uniform float k;varying vec2 u;float A(float x,float y){return texture2D(t,u+o*vec2(x,y)).a;}void main(){vec4 c=texture2D(t,u);float n=max(max(max(A(1.,0.),A(-1.,0.)),max(A(0.,1.),A(0.,-1.))),max(max(A(.7,.7),A(-.7,.7)),max(A(.7,-.7),A(-.7,-.7)))),e=n*(1.-c.a)*.8,a=c.a+e;if(a<.004)discard;gl_FragColor=vec4((c.rgb+vec3(.0040,.0103,.0060)*e)/a,a*k);\n#include <colorspace_fragment>\n}' })); OL.frustumCulled = false; const olS = new THREE.Scene(); olS.add(OL);
  // real shadows: everything that stands is projected along the sun onto the uneven ground, then laid over it in one even tone
  const SUN = [.4, .5], SH = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { hm: { value: null }, e: { value: new THREE.Vector4() }, l: { value: new THREE.Vector2(...SUN) } },
    vertexShader: 'uniform sampler2D hm;uniform vec4 e;uniform vec2 l;float H(vec2 p){return texture2D(hm,(p-e.xy)/e.zw).r;}void main(){vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nw=modelMatrix*w;vec2 q=w.xz+l*max(w.y-H(w.xz),0.);gl_Position=projectionMatrix*viewMatrix*vec4(q.x,H(q),q.y,1.);}',
    fragmentShader: 'void main(){gl_FragColor=vec4(0.,0.,0.,1.);}' });
  const shQ = new THREE.Mesh(OL.geometry, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: RT.texture } }, vertexShader: OL.material.vertexShader, fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=vec4(.012,.02,.012,.46*texture2D(t,u).a);}' })); shQ.frustumCulled = false; const shS = new THREE.Scene(); shS.add(shQ);
  function size() { const [K, PX, N] = TIERS[tier], k = Math.min(K, Math.sqrt(PX / (VW * VH))); RW = Math.round(VW * k); RH = Math.round(VH * k); R.setSize(RW, RH, false); if (RT.samples !== N) { RT.dispose(); RT.samples = N } RT.setSize(RW, RH); const o = Math.max(1, RW / VW * .55); OL.material.uniforms.o.value.set(o / RW, o / RH) }
  // fill the whole window: the same scale as the 9:16 picture in the middle, more world around it
  function fit(w = innerWidth, h = innerHeight) { const a = w / h; VW = Math.max(LW, Math.round(LH * a)); VH = Math.max(LH, Math.round(LW / a)); size() } fit(); addEventListener('resize', () => fit());

  // the fight opens on a coarse ground at once; the fine one (same layout) is painted a few milliseconds per frame and swapped in
  function refine() { if (!W.fine) return; const t = performance.now(); let q; do q = W.fine.next(); while (!q.done && performance.now() - t < 6); if (q.done) { W.fine = null; const u = W.gm.uniforms.tex, o = u.value; u.value = ground2D(q.value); o.dispose() } }
  const ground2D = c => { const tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.MirroredRepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx };

  /* ---------- the reels' world for one arena ---------- */
  const flat = (geo, o) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...o }));
  function world() { const TH = env.TH, kind = TH.arena === 'dry' ? 'dry' : TH.arena === 'shore' ? 'shore' : 'river', key = kind + env.WM + ':' + env.SEED; if (W && key === wKey) return W;
    if (W) { W.hm.dispose(); free(W.low); free(W.main); free(W.top) } M.clear(); wKey = key;
    let gm; const WM = env.WM, HM = env.HM, sy = env.sy, low = new THREE.Scene(), main = new THREE.Scene(), top = new THREE.Scene(), t0 = performance.now();
    const EXT = { x: -56, y: -88, w: WM + 112, h: HM + 152 }, rw = reelWorld(THREE, { TH, WM, HM, sy, seed: env.SEED, EXT, FQ: 1 }), ms = performance.now() - t0; // the reels' ground size (extX 30, extTop 40, extBot 20)
    // height: the river and the dry wash lie below their banks, the shore rises to the plain, the plain rolls a little and climbs outside the arena
    const mid = kind === 'dry' ? rw.wash : sy, WL = kind === 'river' ? -.45 : 0, off = (x, z) => z - mid(x), out = (x, z) => Math.max(-x, x - WM, -z, z - HM, 0);
    const gy = (x, z) => { const d = off(x, z), a = Math.abs(d); let h, k; if (kind === 'shore') { h = .55 * ss((-.2 - d) / 3); k = ss((-d - 2) / 6) } else { h = -.45 * ss((2.6 - a) / .7); k = ss((a - 2.6) / 5) } return k ? h + k * (.85 * vn(x / 5.5, z / 5.5) + ss((out(x, z) - 3) / 14) * (3.2 * vn(x / 10 + 7, z / 10))) : h };
    const depth = (x, z) => { const d = off(x, z); if (kind === 'shore') return d > -.2 ? cl(d * .55, 0, 2) : -gy(x, z); return -gy(x, z) + (kind === 'river' ? .4 * ss(1.9 - Math.abs(d)) : 0) }; // where feet stand: the river has a bed under its surface
    const wet = (x, z) => kind === 'shore' ? off(x, z) > -.2 : kind === 'river' && Math.abs(off(x, z)) < 1.9;
    // the painted ground laid over that height; past its edge it repeats mirrored, and beyond the shore it is all water
    let hm; { const N = 256, a = new Uint16Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; a[o] = THREE.DataUtils.toHalfFloat(gy(EXT.x + (i + .5) / N * EXT.w, EXT.y + (j + .5) / N * EXT.h)) } hm = new THREE.DataTexture(a, N, N, THREE.RGBAFormat, THREE.HalfFloatType); hm.minFilter = hm.magFilter = THREE.LinearFilter; hm.needsUpdate = true; SH.uniforms.hm.value = hm; SH.uniforms.e.value.set(EXT.x, EXT.y, EXT.w, EXT.h); UW.uniforms.wl.value = WL; WATER[0].constant = -WL }
    { const tx = ground2D(rw.canvas), q = rw.canvas.getContext('2d').getImageData(2, rw.canvas.height - 3, 1, 1).data, sea = new THREE.Color().setRGB(q[0] / 255, q[1] / 255, q[2] / 255, THREE.SRGBColorSpace);
      const xs = [EXT.x - 250], zs = [0, .7, 1.3, 1.7, 1.9, 2.05, 2.2, 2.35, 2.5, 2.8, 3.4]; for (let x = EXT.x; x <= EXT.x + EXT.w; x += 1.3) xs.push(x); xs.push(EXT.x + EXT.w + 250); for (let z = 4.4; z < 118; z += z < 40 ? 1.3 : 2.2) zs.push(z); zs.push(420); const row = [...zs.slice(1).reverse().map(z => -z), ...zs], nx = xs.length, nz = row.length, ps = new Float32Array(nx * nz * 3), sd = new Float32Array(nx * nz), ix = [];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = xs[i], z = mid(x) + row[j], k = i * nz + j, y = gy(x, z), e = .25, hx = (gy(x + e, z) - gy(x - e, z)) / e / 2, hz = (gy(x, z + e) - gy(x, z - e)) / e / 2; ps.set([x, y, z], k * 3); sd[k] = cl(1 + ((4 * hx + 10 + 5 * hz) / Math.hypot(hx, 1, hz) / 10 - 1) * 1.9, .45, 1.5); if (i && j) ix.push(k, k - 1, k - nz, k - 1, k - nz - 1, k - nz) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(ps, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 1)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tex: { value: tx }, e: { value: new THREE.Vector4(EXT.x, EXT.y, EXT.w, EXT.h) }, sea: { value: sea }, wet: { value: kind === 'shore' ? 1 : 0 }, t: { value: 0 }, flow: { value: kind === 'dry' ? 0 : 1 } },
        vertexShader: 'attribute float sd;varying float s;varying vec2 p;void main(){p=position.xz;s=sd;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform sampler2D tex;uniform vec4 e;uniform vec3 sea;uniform float wet,t,flow;varying float s;varying vec2 p;vec3 G(vec2 w){vec2 q=(w-e.xy)/e.zw;if(q.y<0.||(q.y>1.&&wet<.5)){float k=.25,v=q.y<0.?-q.y:q.y-1.;v=abs(mod(v+k,2.*k)-k);q.y=q.y<0.?v:1.-v;}return q.y>1.?sea:texture2D(tex,vec2(q.x,1.-q.y)).rgb;}/* the painting is made of small dots: nine soft samples blend them, fine grain keeps the ground from looking washed out */vec3 S(vec2 w){return G(w)*.2+(G(w+vec2(.13,.03))+G(w+vec2(-.13,-.03))+G(w+vec2(-.03,.13))+G(w+vec2(.03,-.13)))*.12+(G(w+vec2(.16,.2))+G(w+vec2(-.2,.16))+G(w+vec2(-.16,-.2))+G(w+vec2(.2,-.16)))*.08;}float H(vec2 i){return fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453);}float N(vec2 w){vec2 i=floor(w),f=fract(w);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1.,0.)),f.x),mix(H(i+vec2(0.,1.)),H(i+vec2(1.,1.)),f.x),f.y);}void main(){vec3 c=S(p);if(c.b<c.r*1.3)c*=.86+.18*N(p*3.1)+.12*N(p*11.);if(flow>.5&&c.b>c.r*1.5){vec3 d=S(p+vec2(sin(p.y*1.9+t*1.3)*.35+sin(t*.5)*.3,sin(p.x*1.4+t)*.16));if(d.b>d.r*1.5)c=d;}gl_FragColor=vec4(c*s,1.);\n#include <colorspace_fragment>\n}' })); m.renderOrder = -9; m.frustumCulled = false; low.add(m); gm = m.material }
    // short grass blades in the colour of the ground they grow from
    { const W0 = rw.canvas.width, px = rw.canvas.getContext('2d').getImageData(0, 0, W0, rw.canvas.height).data, bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-.07, 0, 0, .07, 0, 0, .1, .42, .05, -.16, 0, .05, -.05, 0, .05, -.2, .3, .02, .06, 0, .06, .16, 0, .06, .27, .27, .1], 3)); const N = 3200, im = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false }), N), O = new THREE.Object3D(), c = C(0); let n = 0; O.rotation.y = YAW0;
      for (let i = 0; i < N * 4 && n < N; i++) { const x = -14 + h2(i, 11) * (WM + 28), z = -20 + h2(i, 23) * (HM + 34), o = (Math.floor((z - EXT.y) * 6) * W0 + Math.floor((x - EXT.x) * 6)) * 4; if (wet(x, z) || px[o + 1] < px[o] * (kind === 'dry' ? 1 : 1.08) || vn(x / 4 + 9, z / 4) < .36) continue; const f = 1.12 + .3 * h2(i, 3), sc = .7 + .7 * h2(i, 5); O.position.set(x, gy(x, z), z); O.scale.set(sc, sc, sc); O.updateMatrix(); im.setMatrixAt(n, O.matrix); im.setColorAt(n++, c.setRGB(Math.min(1, px[o] / 255 * f), Math.min(1, px[o + 1] / 255 * f), px[o + 2] / 255 * f, THREE.SRGBColorSpace)) } im.count = n; im.frustumCulled = false; im.renderOrder = 0; low.add(im) }
    // the props stand on that height too; the skeletons lying about are built here (the reels paint them)
    const TM = new THREE.Matrix4(); rw.props.traverse(o => { if (!o.isInstancedMesh) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, TM); TM.elements[13] += gy(TM.elements[12], TM.elements[14]); o.setMatrixAt(i, TM) } });
    { const L = rw.list.filter(q => q.k === 'bones' && !wet(q.x + .8, q.y)), sp = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .07, 2, 5), rw.mat, L.length), rb = new THREE.InstancedMesh(new THREE.TorusGeometry(.36, .04, 4, 7, 2.1), rw.mat, L.length * 10), sk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.2, 0), rw.mat, L.length), O = new THREE.Object3D(), c = C('#ece6d0'); O.rotation.order = 'YXZ';
      L.forEach((q, n) => { const a = h2(n, 5) * 6.3, x = q.x + .8, y = gy(x, q.y), cs = Math.cos(a), sn = Math.sin(a), put = (im, i, f, h, rx, ry, rz, s = 1) => { O.position.set(x + cs * f, y + h, q.y - sn * f); O.rotation.set(rx, a + ry, rz); O.scale.set(s, s, s); O.updateMatrix(); im.setMatrixAt(i, O.matrix); im.setColorAt(i, c) }; put(sp, n, 0, .42, 0, 0, Math.PI / 2); put(sk, n, 1.2, .2, .3, 0, 0); for (let i = 0; i < 5; i++) for (const b of [0, 1]) put(rb, n * 10 + i * 2 + b, -.65 + i * .3, .06, 0, Math.PI / 2 + b * Math.PI, 0, 1 - Math.abs(i - 2) * .12) });
      for (const im of [sp, rb, sk]) { im.frustumCulled = false; rw.props.add(im) } }
    main.add(new THREE.AmbientLight(0xffffff, .6)); { const s = new THREE.DirectionalLight(0xffffff, 1.55); s.position.set(-4, 10, -5); main.add(s) } main.add(rw.props);
    const disc = new THREE.CircleGeometry(1, 9); disc.rotateX(-Math.PI / 2); const quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
    const inst = (sc, g, n, o, ord) => { const im = new THREE.InstancedMesh(g.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, ...o }), n); im.count = 0; im.frustumCulled = false; im.setColorAt(0, C(0)); im.renderOrder = ord; sc.add(im); return im };
    const glint = inst(low, disc, 70, {}, 1), prints = inst(low, quad, 400, { opacity: .6 }, 1), blood = inst(low, disc, 520, { opacity: .9 }, 2), splash = inst(low, disc, 80, { opacity: .45 }, 2), bits = inst(top, new THREE.BoxGeometry(.8, .8, .8), 420, { opacity: .7 }, 1), spark = inst(top, new THREE.BoxGeometry(1, 1, 1), 90, {}, 2);
    top.add(new THREE.AmbientLight(0xffffff, 1.1)); { const s = new THREE.DirectionalLight(0xffffff, 2.2); s.position.set(-4, 10, -5); top.add(s) }
    W = { low, main, top, kind, gy, depth, wet, hm, sy, EXT, props: rw.props, glint, prints, blood, splash, bits, spark, horns: [], ms, gm, fine: reelWorld(THREE, { TH, WM, HM, sy, seed: env.SEED, EXT, FQ: FQT, ground: true }) }; return W }

  /* ---------- animals ---------- */
  const TINT = { amber: 0xf2b62a, fossil: 0xefe6cc }, ST = { wind: 'wind', gwind: 'wind', cwind: 'wind', bite: 'bite', gore: 'bite', swing: 'bite' };
  function get(a) { let e = M.get(a); if (e) return e; const G = env.G, k = RIG[a.key] || RIGQ[a.key] ? a.key : 'trex', m = buildYoung(k, (a.side === G.pl ? env.STAGE : env.FOESTAGE) ?? 3), mats = new Set();
    m.traverse(q => { q.frustumCulled = false; if (q.isMesh) { for (const x of Array.isArray(q.material) ? q.material : [q.material]) mats.add(x) } });
    const sk = G.pl != null && a.side === G.pl && env.SKIN ? TINT[env.SKIN] : 0; if (sk) for (const x of mats) if (x.color) x.color = x.color.clone().lerp(C(sk), .55);
    W.main.add(m); e = { m, mats: [...mats].filter(x => x.emissive), an: new Animator(m), st0: 1, atkEnd: -9, prev: null, lt: null, downT: null }; M.set(a, e); return e }
  const wp = o => o.getWorldPosition(V(0, 0, 0));
  function target(e, v) { const j = v.m.userData.j, P = []; if (j.head) P.push(wp(j.head)); (j.neck || []).forEach(g => P.push(wp(g))); if (j.pelvis) P.push(wp(j.pelvis)); for (const L of j.legs || []) if (L.knee) P.push(wp(L.knee));
    const r = e.m.userData.j, K = e.an.R.skull, jaw = V(K.l * .95, -K.h * .15, 0).applyMatrix4(r.head.matrixWorld); let b = null, d = 1e9; for (const q of P) { const x = q.distanceTo(jaw); if (x < d) { d = x; b = q } } return b }
  function animals(walk) { const G = env.G; for (const [a, e] of M) if (!G.an.includes(a)) { W.main.remove(e.m); free(e.m); M.delete(a) }
    for (const a0 of G.an) { const e = get(a0), Q = GFX.pose(a0, 1, 0, 0); let a = a0.down ? a0 : Q.a;
      // before the fight: your dinosaur walks in from behind its starting place, the rival waits
      if (walk) { const d = a0.side === G.pl ? walk.d * (1 - walk.u) : 0; a = Object.assign(Object.create(a0), { x: a0.x - Math.cos(a0.h) * d, y: a0.y - Math.sin(a0.h) * d, v: d > .05 ? walk.v : 0, st: 'stalk', look: a0.side === G.pl ? 0 : .15 * Math.sin(fr * .05) }) }
      if (a.st !== e.prev) { if (ST[e.prev] === 'bite') e.atkEnd = G.t; e.st0 = Math.max(.05, a.stT || .3); e.prev = a.st }
      let st = 'idle', u = 0; const m = ST[a.st]; if (a0.down) st = 'idle'; else if (m) { st = m; u = cl(1 - (a.stT || 0) / e.st0, 0, 1) } else if (a.st === 'charge') { st = 'wind'; u = 1 } else if (G.t - e.atkEnd < .35) { st = 'grip'; u = (G.t - e.atkEnd) / .35 }
      // after the final blow the sim clock stops: keep the picture moving on the frame clock
      e.t = G.over || walk ? (e.t ?? G.t) + 1 / 30 : G.t; const dt = e.lt == null ? -1 : e.t - e.lt; e.lt = e.t;
      if (a0.down) { if (e.downT == null) { e.downT = e.t; e.an.slowDie = true; e.an.rollMax = 1.9; e.an.hdR = 0; e.an.jwO = .5; /* the reels' fall */ const f = V(0, 0, 0).subVectors(cam.position, V(a0.x, 0, a0.y)); e.an.rollS = -Math.sin(a0.h) * f.x + Math.cos(a0.h) * f.z >= 0 ? 1 : -1 } e.an.downT = e.downT } else e.downT = null; e.an.simT = e.t;
      e.an.update(a, dt, st, u, W.depth);
      if (!a0.down && !e.an.R.quad && (st === 'bite' || st === 'grip' || (st === 'wind' && u > .35))) { const o = GFX.opp(a0); if (o && !o.down) { const v = get(o); if (v.lt != null) { e.m.updateMatrixWorld(true); v.m.updateMatrixWorld(true); const T0 = target(e, v); if (T0 && Math.hypot(T0.x - a0.x, T0.z - a0.y) < a0.s.len * 1.3) e.an.aim(T0, st === 'wind' ? (u - .35) / .65 * .5 : st === 'bite' ? .9 : .9 * (1 - u * .6)) } } }
      // flinch: it sees the blow coming and pulls away a moment before the hit lands (picture only)
      { const o = GFX.opp(a0), s = o && ST[o.st], d = o ? Math.hypot(o.x - a0.x, o.y - a0.y) : 99, on = !a0.down && !walk && !G.over && o && d < (a0.s.len + o.s.len) * .55 && (s === 'bite' || s === 'wind' && (o.stT || 0) < .12) || !a0.down && o && o.st === 'charge' && d < o.s.len * 1.3 ? 1 : 0; e.fc = (e.fc || 0) + (on - (e.fc || 0)) * (on ? .45 : .15); if (e.fc > .02 && !a0.hk) { const k = e.fc * Math.min(.45, a0.s.len * .04) / (d || 1); e.m.position.x += (a0.x - o.x) * k; e.m.position.z += (a0.y - o.y) * k; e.m.position.y -= e.fc * a0.s.len * .008; e.m.rotation.x += e.fc * .05 } }
      if (a0.hk) { e.m.position.x += a0.hdx * a0.hk * .55; e.m.position.z += a0.hdy * a0.hk * .55 }
      const fl = (a0.fl || 0) > 0 ? .06 : 0; if (fl !== e.fl) { e.fl = fl; for (const x of e.mats) x.emissive.setRGB(fl, fl, fl) } } }

  // the 3D body part nearest to a hit point of the flat sim, so sparks sit on the animal and not beside it
  function near(x, z) { let b = V(x, 1.4, z), d = 3.2; for (const e of M.values()) { const j = e.m.userData.j; for (const o of [j.head, ...(j.neck || []), j.pelvis, ...(j.tail || []), ...(j.legs || []).map(L => L.knee)]) { if (!o) continue; const q = wp(o), k = Math.hypot(q.x - x, q.z - z); if (k < d) { d = k; b = q } } } return b }

  /* ---------- marks, dust, sparks ---------- */
  const D = new THREE.Object3D(), tc = C(0), seen = new WeakMap();
  function put(im, i, x, y, z, sx, sy, sz, ry, col) { D.position.set(x, y, z); D.rotation.set(0, ry || 0, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); im.setMatrixAt(i, D.matrix); im.setColorAt(i, tc.set(col)) }
  const done = (im, n) => { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true };
  function marks() { const G = env.G, FR = fr; let n = 0, s = 0;
    for (const q of G.prints) { const age = G.t - q.t; if (age > 18 || n > 396) continue; const c = Math.cos(q.h), k = Math.sin(q.h); if (q.w) { if (age < 1.1 && s < 78) { const r = .4 + age * 2.2; put(W.splash, s++, q.x, W.gy(q.x, q.y), q.y, r, 1, r, 0, '#e8f8f4') } continue } }
    for (const e of M.values()) for (const q of e.an.prints || []) { const age = G.t - q.t; if (age < 0 || age > 14 || n > 396 || W.wet(q.x, q.y)) continue; const f = age < 10 ? 1 : 1 - (age - 10) / 4; put(W.prints, n++, q.x, W.gy(q.x, q.y), q.y, .17 * f, 1, .13 * f, -q.h, '#2e2a18') } // where the feet really stood
    done(W.prints, n); n = 0;
    for (const q of G.drops) { if (n > 515) break; const age = G.t - q.t; if (q.w) { if (age > 5) continue; const r = (.16 + age * .1) * (1 - ss((age - 3) / 2)); put(W.blood, n++, q.x, W.gy(q.x, q.y), q.y, r, 1, r * .8, q.x, '#7c3a42'); continue } const r = (q.s > 3 ? .42 : .07 + q.s * .05) * Math.min(1, .5 + age * 2); put(W.blood, n++, q.x, W.gy(q.x, q.y) + .05, q.y, r, 1, r * (.6 + .4 * h2(q.x * 9 | 0, 3)), q.y, age < 5 ? '#7e1c16' : '#54160e') }
    done(W.blood, n); n = 0;
    for (const q of GFX.P) { if (n > 415) break; let o = seen.get(q); if (!o) { o = { x0: q.x, y0: q.y, h: q.slow ? .08 : 1.2 + Math.random() * 1.6, v: q.slow ? .35 : 2 + Math.random() * 3.5 }; seen.set(q, o) } const k = 1 - q.age / q.life, y = q.slow ? o.h + o.v * q.age : Math.max(.08, o.h + o.v * q.age - 7 * q.age * q.age), r = q.slow ? (.12 + .2 * (1 - k)) * Math.min(1, k * 2.4) : (.06 + q.z * .045) * (.4 + .6 * k); const g = q.slow ? 1 : 2.3; put(W.bits, n++, o.x0 + (q.x - o.x0) * g, y + W.gy(q.x, q.y), o.y0 + (q.y - o.y0) * g, r, r * (q.slow ? .7 : 1), r, q.age * 5, q.slow ? '#a08a60' : q.c) }
    for (const f of G.fx) if (f.k === 'dust') for (let i = 0; i < 10 && n < 418; i++) { const u = f.age / .7, an = i * .63 + f.x, r = .5 + u * (1.4 + i % 3 * .4), z = .26 * Math.sin(Math.PI * cl(u + .12, 0, 1)); if (z > .02) put(W.bits, n++, f.x + Math.cos(an) * r, .12 + u * .35, f.y + Math.sin(an) * r, z, z * .7, z, an, '#a08a60') }
    for (const p of G.prints) { const age = G.t - p.t; if (p.v > 4 && !p.w && age < .7 && n < 418) { const r = .28 * Math.sin(Math.PI * cl(age / .7 + .1, 0, 1)); put(W.bits, n++, p.x, .25 + age * .8, p.y, r, r * .7, r, p.t, '#a08a60') } }
    done(W.bits, n); n = 0;
    for (const f of G.fx) { if (f.k !== 'hit' || f.age > .3) continue; let S = seen.get(f); if (!S) { S = near(f.x, f.y); seen.set(f, S) } const u = f.age / .3, h = S.y; for (let i = 0; i < 9 && n < 88; i++) { const a = i * 2.4 + f.x * 9, e = -.4 + h2(i, f.y * 50 | 0) * 1.6, r = .3 + u * (1.3 + h2(i, 7) * 1.4), z = (.17 - .12 * u) * (.6 + h2(i, 3)); put(W.spark, n++, S.x + Math.cos(a) * r, h + e * r * .7, S.z + Math.sin(a) * r, z, z * 1.6, z, a, u < .35 ? '#ffffff' : i % 3 ? '#ffe14a' : '#e0402a') } }
    done(W.spark, n);
    while (W.horns.length < G.debris.length) { const h = new THREE.Mesh(new THREE.ConeGeometry(.13, .95, 6), new THREE.MeshLambertMaterial({ color: 0xf2ead0 })); W.main.add(h); W.horns.push(h) } W.horns.forEach((h, i) => { const q = G.debris[i]; h.visible = !!q; if (q) { h.position.set(q.x, W.gy(q.x, q.y) + .13, q.y); h.rotation.set(0, -q.a, -Math.PI / 2, 'YXZ') } }); }
  const topOf = (a, e) => { const R = e.an.R; return (R.quad ? Math.max(R.hipH, R.shH || 0) * 1.45 : R.hipH * 1.55) + (R.sail ? R.sail.h * .8 : 0) - W.depth(a.x, a.y) };

  // moving glints on the water
  function ground() { const G = env.G; let n = 0; if (W.kind !== 'dry') for (let k = 0; k < 70; k++) { const x = W.EXT.x + h2(k, 91) * W.EXT.w, z = W.sy(x) + (h2(k, 17) - .5) * 3.2; if ((Math.floor(fr / 7) + k) % 6 || (W.kind === 'shore' && z < W.sy(x))) continue; put(W.glint, n++, x, W.gy(x, z), z, .11, 1, .1, cs.yaw, '#d8f4f4') } done(W.glint, n); }

  /* ---------- camera: the reels' (see the settings above) ---------- */
  const PV = V(0, 0, 0);
  function pts(a, e) { const c = Math.cos(a.h), s = Math.sin(a.h), L = a.s.len, t = topOf(a, e); return [[a.x + c * L * .5, t * .7, a.y + s * L * .5], [a.x - c * L * .5, t * .5, a.y - s * L * .5], [a.x, t, a.y], [a.x, 0, a.y]] }
  function camera(phase) { const G0 = env.G; if (phase.walk) { const w = phase.walk, me = G0.an.find(a => a.side === G0.pl), d = w.d * (1 - w.u), L = me.s.len, k = ss((w.u - .1) / .9); if (!cs || cs.G !== G0) cs = { G: G0, yaw: YAW0, vo: 0 }; cs.x = me.x - Math.cos(me.h) * d; cs.z = me.y - Math.sin(me.h) * d; cs.s = Math.min(VW * .62, 300) / L * (1 - .25 * k); return aim(cs.x, cs.z, cs.yaw, cs.s, VW / 2, VH * .56) }
    const G = env.G, act = G.an, me = act.find(a => a.side === G.pl) || act[0], op = GFX.opp(me) || act[1] || me, fresh = !cs || cs.G !== G; if (fresh) cs = { G, yaw: YAW0, vo: 0 };
    { const th = Math.atan2(op.y - me.y, op.x - me.x); let best = cs.yaw, bv = -9; for (let k = 0; k <= 26; k++) { const y = YLO + (YHI - YLO) * k / 26, v = .8 * Math.abs(Math.cos(me.h + y)) + .8 * Math.abs(Math.cos(op.h + y)) + .6 * Math.abs(Math.cos(th + y)) - .2 * Math.abs(y - cs.yaw); if (v > bv) { bv = v; best = y } } if (!fresh) cs.yaw += cl((best - cs.yaw) * YF, -YMAX, YMAX) }
    // frame both animals inside the part of the screen the HUD and the buttons leave free (logical pixels)
    W.gm.uniforms.t.value = fr / 30; const c = Math.cos(cs.yaw), n = Math.sin(cs.yaw), F = [...pts(me, get(me)), ...(op !== me ? pts(op, get(op)) : [])]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of F) { const x = p[0] * c - p[2] * n, y = (p[0] * n + p[2] * c) * VK - p[1] * KC; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    let s = Math.min(VW > VH ? 20 : SMAX, VW * .84 / (x1 - x0), (phase.cards ? 130 : VW > VH ? 230 : 200) / (y1 - y0)), X = (x0 + x1) / 2, Y = (y0 + y1) / 2; if (s < SMIN) { const mx = me.x * c - me.y * n, my = (me.x * n + me.y * c) * VK, k = cl((SMIN - s) / SMIN * 2, 0, 1) * .6; X += (mx - X) * k; Y += (my - Y) * k; s = SMIN }
    const wx = X * c + Y / VK * n, wz = -X * n + Y / VK * c; if (fresh) { cs.x = wx; cs.z = wz; cs.s = s } cs.x += (wx - cs.x) * .14; cs.z += (wz - cs.z) * .14; cs.s += (s - cs.s) * (s < cs.s ? .16 : .05); cs.vo += ((phase.cards ? 92 : 0) - cs.vo) * .12;
    const z = cs.s, sk = GFX.shk > .05 ? GFX.shk : 0, cx = VW / 2 + Math.sin(fr * 2.1) * sk * .4, cy = 250 + (VH - LH) / 2 + cs.vo + Math.cos(fr * 1.7) * sk * .5; aim(cs.x, cs.z, cs.yaw, z, cx, cy) }
  // look at ground point (x, z) from yaw, s logical pixels per metre, that point at (cx, cy) on the logical screen
  function aim(x, z, yaw, s, cx, cy) { const c = Math.cos(yaw), n = Math.sin(yaw); cam.left = -cx / s; cam.right = (VW - cx) / s; cam.top = cy / s; cam.bottom = -(VH - cy) / s; cam.updateProjectionMatrix(); cam.position.set(x + n * KC * 300, VK * 300, z + c * KC * 300); cam.lookAt(x, 0, z); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert() }

  /* ---------- one frame ---------- */
  let slow = 0, lastT = 0;
  function pace() { const now = performance.now(), dt = now - lastT; lastT = now; if (dt > 20) slow = slow * .95 + Math.min(dt, 300) * .05; if (slow > 52 && tier < 2 && fr % 30 === 0) { tier++; size(); slow = 40 } }
  function draw(phase = {}) { if (lost) return false; endShow(); world(); fr++; refine(); if (!phase.still) pace(); animals(phase.walk); camera(phase); marks(); ground(); GFX.tick(); if (window.__f3skip) return true; paint(W.kind !== 'dry' && [...M.keys()].some(a => [-.4, 0, .4].some(f => W.wet(a.x + Math.cos(a.h) * a.s.len * f, a.y + Math.sin(a.h) * a.s.len * f)))); return true }
  function paint(swim, ghost = true) { R.info.reset(); R.setRenderTarget(null); R.setClearColor(0x1c2a16, 1); R.clear(); R.clippingPlanes = DRYLAND; R.render(W.low, cam);
    R.setRenderTarget(RT); R.setClearColor(0, 0); R.clear(); W.main.overrideMaterial = SH; W.props.visible = tier < 2; R.render(W.main, cam); W.props.visible = true; W.main.overrideMaterial = null; R.setRenderTarget(null); R.render(shS, cam);
    if (swim) { W.props.visible = false; W.main.overrideMaterial = UW; R.render(W.main, cam); W.main.overrideMaterial = null; W.props.visible = true }
    R.setRenderTarget(RT); R.setClearColor(0, 0); R.clear(); R.clippingPlanes = W.kind === 'dry' ? DRYLAND : WATER; R.render(W.main, cam); R.clippingPlanes = DRYLAND; R.setRenderTarget(null); R.render(olS, cam);
    // a tree or rock in front of an animal turns half see-through: the animals alone are laid over the picture once more
    if (ghost) { W.props.visible = false; R.setRenderTarget(RT); R.setClearColor(0, 0); R.clear(); R.clippingPlanes = W.kind === 'dry' ? DRYLAND : WATER; R.render(W.main, cam); R.clippingPlanes = DRYLAND; W.props.visible = true; R.setRenderTarget(null); OL.material.uniforms.k.value = .55; R.render(olS, cam); OL.material.uniforms.k.value = 1 }
    R.render(W.top, cam) }

  /* ---------- the same world without a fight: the menu screens stand your dinosaurs in it ---------- */
  // o: { actors: [{ key, st, len, x, z, h, state, u, v, look, graze, lie }], x, z (ground point looked at), s (logical px per metre), cx, cy (where it sits, 0..1 of the window), yaw }
  const CAST = new Map(); let shown = false;
  function endShow() { if (!shown) return; shown = false; for (const m of CAST.values()) { W.main.remove(m); free(m) } CAST.clear() }
  function show(t, o) { if (lost) return false; const W0 = W; world(); if (W0 !== W) CAST.clear(); if (!shown) { shown = true; for (const [a, e] of M) { W.main.remove(e.m); free(e.m); M.delete(a) } cs = null } fr++; refine(); pace();
    const use = new Set(); o.actors.forEach((a, i) => { const id = i + a.key + a.st; use.add(id); let m = CAST.get(id); if (!m) { m = LIFE.theropod(a.key, a.st); W.main.add(m); CAST.set(id, m) } m.scale.setScalar(a.len / LIFE.SPEC[a.key].len); m.position.set(a.x, W.gy(a.x, a.z), a.z); m.rotation.y = -a.h; LIFE.act(m, { look: a.look || 0, graze: a.graze || 0, lie: a.lie || 0 }); LIFE.pose(m, t + i * 1.7, a.state || 'idle', a.u || 0, (a.v || 0) * LIFE.SPEC[a.key].len / a.len) });
    for (const [id, m] of CAST) if (!use.has(id)) { W.main.remove(m); free(m); CAST.delete(id) }
    W.gm.uniforms.t.value = fr / 30; aim(o.x, o.z, o.yaw, o.s, (o.cx ?? .5) * VW, (o.cy ?? .5) * VH); cs = null; for (const k of ['prints', 'blood', 'splash', 'bits', 'spark']) done(W[k], 0); if (!window.__f3skip) paint(false, false); return true }
  // where a ground point (and a height over it) lands in the window, 0..1
  const place = (x, h, z) => { PV.set(x, h + W.gy(x, z), z).project(cam); return { x: (PV.x + 1) / 2, y: (1 - PV.y) / 2 } };
  // small side views of a walking animal for the menu buttons: a list of canvases, one per step
  const IC = new Map(); function icons(key, n = 4, w = 132, h = 84, st = 3) { const id = [key, n, w, h, st].join(); if (IC.has(id)) return IC.get(id); const m = buildYoung(RIG[key] || RIGQ[key] ? key : 'trex', st), an = new Animator(m), s = new THREE.Scene(), K = an.R, L = K.len, a = { x: 0, y: 0, h: 0, v: 1.6, look: 0, tb: 0, s: { len: L } }, sun = new THREE.DirectionalLight(0xffffff, 2.2), o = []; m.traverse(q => { q.frustumCulled = false }); sun.position.set(-3, 8, 6); s.add(m, new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1.5), sun);
    const oc = new THREE.OrthographicCamera(-L * .54, L * .54, L * .54 * h / w, -L * .54 * h / w, .1, 200); for (let i = 0; i <= 80; i++) { a.x += a.v / 30; an.simT = i / 30; an.update(a, i ? 1 / 30 : -1, 'idle', 0, () => 0); if (i > 40 && (i - 41) % 8 === 0 && o.length < n) { const T = V(a.x + L * .01, L * (K.sail ? .2 : .17), 0); oc.position.set(T.x + L * .5, T.y + L * .35, T.z + L * 2); oc.lookAt(T); R.setViewport(0, 0, w, h); R.setClearColor(0, 0); R.clear(); R.render(s, oc); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - h, w, h, 0, 0, w, h); o.push(c) } }
    R.setViewport(0, 0, RW, RH); m.traverse(q => { if (q.geometry && q.userData.taper) q.geometry.dispose() }); IC.set(id, o); return o }
  // a world point on the 9:16 picture in the middle (0..1), and whether the window shows it
  const project = (x, h, y) => { PV.set(x, h, y).project(cam); const u = (PV.x + 1) / 2, v = (1 - PV.y) / 2; return { x: (u * VW - (VW - LW) / 2) / LW, y: (v * VH - (VH - LH) / 2) / LH, seen: u > 0 && u < 1 && v > 0 && v < 1, behind: false } };
  const crop = () => { const k = RW / VW; return [(RW - LW * k) / 2, (RH - LH * k) / 2, LW * k, LH * k] };
  return { draw, show, place, fit, crop, view: () => ({ w: VW, h: VH }), world, icons, canvas: R.domElement, project, yaw: () => { const y = cs ? cs.yaw : 0; return Math.atan2(-Math.cos(y), -Math.sin(y)) }, mem: () => R.info.memory.geometries + 'g ' + R.info.memory.textures + 't', info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, tier, slow, px: cs && cs.s, yaw: cs && cs.yaw / RAD, kind: W && W.kind, fine: !!W && !W.fine, worldMs: W && Math.round(W.ms) }), M, get cam() { return cam }, get W() { return W } } }
