// Mesozoic Arena: the fight in the reels' own 3D world. Same painted ground and 3D trees, rocks, logs and ferns
// (reelworld.js, copied from the reel engine), same camera (orthographic, pitched 34 degrees, turning slowly so both
// animals stay side-on), same light, pixel size, dark outline and underwater look, with the reel engine's rigged animals.
// Render only: it reads the fight sim and never writes to it. The sim stays flat: sim (x, y) metres = scene (x, z).
// initFight3(env) -> { draw(), yaw(), project(x, h, y), canvas, info() }; env gives live access to the game's state.
import * as THREE from './model3d/three.module.min.js';
import { build, Animator, RIG, RIGQ } from './model3d/rig3d.js';
import { reelWorld } from './reelworld.js';

const cl = (x, a, b) => Math.max(a, Math.min(b, x)), ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x) }, TAU = Math.PI * 2;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
const h2 = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };

// camera settings of the 3D reels (ep11, ep16, ep17): pitch, start yaw, yaw range, turning speed per frame
const RAD = Math.PI / 180, PIT = 34 * RAD, VK = Math.sin(PIT), KC = Math.cos(PIT), YAW0 = 38 * RAD, YLO = 0, YHI = 85 * RAD, YF = .05, YMAX = .006;
const LW = 270, LH = 480, SMAX = 14, SMIN = 4.6, FQT = 2; // logical screen of the reels, px per metre, ground detail
const TIERS = [[810, 1440], [540, 960], [405, 720]]; // the reels are 810 x 1440 pixels scaled up; slow phones step down

export function initFight3(env) {
  const { GFX, inp } = env; let tier = 0, [RW, RH] = TIERS[0];
  const R = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(RW, RH, false); R.autoClear = false; R.info.autoReset = false;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 700), M = new Map();
  const RT = new THREE.WebGLRenderTarget(RW, RH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); RT.texture.colorSpace = THREE.SRGBColorSpace;
  let W = null, wKey = '', cs = null, fr = 0, lost = false;
  R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); R.domElement.addEventListener('webglcontextrestored', () => { lost = false });

  // give GPU memory back between fights (shared geometry is simply uploaded again when used)
  const free = g => g.traverse(o => { if (!o.geometry) return; o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map) m.map.dispose(); if (m.gradientMap) m.gradientMap.dispose(); if (m.uniforms && m.uniforms.tex) m.uniforms.tex.value.dispose(); m.dispose() } });

  // under water, as in the reels: squashed toward the surface like refraction, fading with depth, a foam line where the body meets the water
  const DRYLAND = [], WATER = [new THREE.Plane(V(0, 1, 0), 0)], UW = new THREE.ShaderMaterial({ transparent: true, uniforms: { rf: { value: .62 }, fd: { value: 2.2 } },
    vertexShader: 'uniform float rf;varying float vy;varying vec3 vn;void main(){vec4 w=modelMatrix*vec4(position,1.);vy=w.y;if(w.y<0.)w.y*=rf;vn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float fd;varying float vy;varying vec3 vn;void main(){if(vy>.06)discard;if(vy>-.07){gl_FragColor=vec4(.82,.93,.93,.38);return;}float sh=clamp(dot(vn,normalize(vec3(-.4,1.,-.5)))*.5+.5,0.,1.);float a=clamp(1.+vy/fd,0.,1.);gl_FragColor=vec4(mix(vec3(.10,.27,.32),vec3(.27,.52,.55),sh),a*a*.8);}' });
  // the dark pixel outline of the reels, drawn around everything that stands on the ground
  const OL = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: RT.texture }, o: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;uniform vec2 o;varying vec2 u;void main(){vec4 c=texture2D(t,u);if(c.a>.47){gl_FragColor=vec4(c.rgb,1.);}else{float a=max(max(texture2D(t,u+vec2(o.x,0.)).a,texture2D(t,u-vec2(o.x,0.)).a),max(texture2D(t,u+vec2(0.,o.y)).a,texture2D(t,u-vec2(0.,o.y)).a));if(a<.47)discard;gl_FragColor=vec4(.0040,.0103,.0060,.88);}\n#include <colorspace_fragment>\n}' })); OL.frustumCulled = false; const olS = new THREE.Scene(); olS.add(OL);
  function size() { [RW, RH] = TIERS[tier]; R.setSize(RW, RH, false); RT.setSize(RW, RH); const o = Math.max(1, Math.round(RW / LW * .67)); OL.material.uniforms.o.value.set(o / RW, o / RH) } size();

  // the fight opens on a coarse ground at once; the fine one (same layout) is painted a few milliseconds per frame and swapped in
  function refine() { if (!W.fine) return; const t = performance.now(); let q; do q = W.fine.next(); while (!q.done && performance.now() - t < 6); if (q.done) { W.fine = null; const u = W.gm.uniforms.tex, o = u.value; u.value = ground2D(q.value); o.dispose() } }
  const ground2D = c => { const tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.MirroredRepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx };

  /* ---------- the reels' world for one arena ---------- */
  const flat = (geo, o) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...o }));
  function world() { const TH = env.TH, kind = TH.arena === 'dry' ? 'dry' : TH.arena === 'shore' ? 'shore' : 'river', key = kind + env.WM + ':' + env.SEED; if (W && key === wKey) return W;
    if (W) { free(W.low); free(W.main); free(W.top) } M.clear(); wKey = key;
    let gm; const WM = env.WM, HM = env.HM, sy = env.sy, low = new THREE.Scene(), main = new THREE.Scene(), top = new THREE.Scene(), t0 = performance.now();
    const EXT = { x: -56, y: -88, w: WM + 112, h: HM + 152 }, rw = reelWorld(THREE, { TH, WM, HM, sy, seed: env.SEED, EXT, FQ: 1 }), ms = performance.now() - t0; // the reels' ground size (extX 30, extTop 40, extBot 20)
    const depth = (x, z) => kind === 'shore' ? cl((z - sy(x)) * .55, 0, 2) : 0, gy = (x, z) => -depth(x, z);
    // the painted ground; past its edge it repeats mirrored, and beyond the shore it is all water
    { const tx = ground2D(rw.canvas), q = rw.canvas.getContext('2d').getImageData(2, rw.canvas.height - 3, 1, 1).data, sea = new THREE.Color().setRGB(q[0] / 255, q[1] / 255, q[2] / 255, THREE.SRGBColorSpace);
      const g = new THREE.PlaneGeometry(700, 700); g.rotateX(-Math.PI / 2); g.translate(WM / 2, 0, HM / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tex: { value: tx }, e: { value: new THREE.Vector4(EXT.x, EXT.y, EXT.w, EXT.h) }, sea: { value: sea }, wet: { value: kind === 'shore' ? 1 : 0 } },
        vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform sampler2D tex;uniform vec4 e;uniform vec3 sea;uniform float wet;varying vec2 p;void main(){vec2 q=(p-e.xy)/e.zw;if(q.y<0.||(q.y>1.&&wet<.5)){float k=.25,v=q.y<0.?-q.y:q.y-1.;v=abs(mod(v+k,2.*k)-k);q.y=q.y<0.?v:1.-v;}vec3 c=q.y>1.?sea:texture2D(tex,vec2(q.x,1.-q.y)).rgb;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); m.renderOrder = -9; m.frustumCulled = false; low.add(m); gm = m.material }
    main.add(new THREE.AmbientLight(0xffffff, .6)); { const s = new THREE.DirectionalLight(0xffffff, 1.55); s.position.set(-4, 10, -5); main.add(s) } main.add(rw.props);
    const disc = new THREE.CircleGeometry(1, 9); disc.rotateX(-Math.PI / 2); const quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
    const inst = (sc, g, n, o, ord) => { const im = new THREE.InstancedMesh(g.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, ...o }), n); im.count = 0; im.frustumCulled = false; im.setColorAt(0, C(0)); im.renderOrder = ord; sc.add(im); return im };
    const glint = inst(low, quad, 70, {}, 1), prints = inst(low, quad, 400, { opacity: .6 }, 1), blood = inst(low, disc, 520, { opacity: .9 }, 2), splash = inst(low, disc, 80, { opacity: .45 }, 2), bits = inst(top, new THREE.BoxGeometry(.8, .8, .8), 420, { opacity: .7 }, 1), spark = inst(top, new THREE.BoxGeometry(1, 1, 1), 90, {}, 2);
    const shade = [0, 1].map(() => { const g = new THREE.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2); const m = flat(g, { color: 0x080c06, opacity: .3 }); m.renderOrder = 3; m.frustumCulled = false; low.add(m); return m });
    const ringG = new THREE.RingGeometry(.955, 1, 64); ringG.rotateX(-Math.PI / 2); const ring = flat(ringG, { color: 0xffe14a, opacity: .45 }), ptr = new THREE.Mesh(new THREE.ConeGeometry(.42, .8, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a })); ptr.rotation.x = Math.PI;
    const arG = new THREE.BufferGeometry(); arG.setAttribute('position', new THREE.Float32BufferAttribute([.9, 0, 0, 0, 0, -.55, .25, 0, 0, .9, 0, 0, .25, 0, 0, 0, 0, .55], 3)); const arr = flat(arG, { color: 0xffe14a }); ring.renderOrder = arr.renderOrder = 4; low.add(ring, arr); top.add(ptr);
    W = { low, main, top, kind, gy, depth, sy, EXT, props: rw.props, PU: rw.PU, glint, prints, blood, splash, bits, spark, shade, ring, ptr, arr, horns: [], ms, gm, fine: reelWorld(THREE, { TH, WM, HM, sy, seed: env.SEED, EXT, FQ: FQT, ground: true }) }; return W }

  /* ---------- animals ---------- */
  const TINT = { amber: 0xf2b62a, fossil: 0xefe6cc }, ST = { wind: 'wind', gwind: 'wind', cwind: 'wind', bite: 'bite', gore: 'bite', swing: 'bite' };
  function get(a) { let e = M.get(a); if (e) return e; const G = env.G, k = RIG[a.key] || RIGQ[a.key] ? a.key : 'trex', m = build(k), mats = new Set();
    m.traverse(q => { q.frustumCulled = false; if (q.isMesh) { for (const x of Array.isArray(q.material) ? q.material : [q.material]) mats.add(x) } });
    const sk = G.pl != null && a.side === G.pl && env.SKIN ? TINT[env.SKIN] : 0; if (sk) for (const x of mats) if (x.color) x.color = x.color.clone().lerp(C(sk), .55);
    W.main.add(m); e = { m, mats: [...mats].filter(x => x.emissive), an: new Animator(m), st0: 1, atkEnd: -9, prev: null, lt: null, downT: null }; M.set(a, e); return e }
  const wp = o => o.getWorldPosition(V(0, 0, 0));
  function target(e, v) { const j = v.m.userData.j, P = []; if (j.head) P.push(wp(j.head)); (j.neck || []).forEach(g => P.push(wp(g))); if (j.pelvis) P.push(wp(j.pelvis)); for (const L of j.legs || []) if (L.knee) P.push(wp(L.knee));
    const r = e.m.userData.j, K = e.an.R.skull, jaw = V(K.l * .95, -K.h * .15, 0).applyMatrix4(r.head.matrixWorld); let b = null, d = 1e9; for (const q of P) { const x = q.distanceTo(jaw); if (x < d) { d = x; b = q } } return b }
  function animals() { const G = env.G; for (const [a, e] of M) if (!G.an.includes(a)) { W.main.remove(e.m); free(e.m); M.delete(a) }
    for (const a0 of G.an) { const e = get(a0), Q = GFX.pose(a0, 1, 0, 0), a = a0.down ? a0 : Q.a;
      if (a.st !== e.prev) { if (ST[e.prev] === 'bite') e.atkEnd = G.t; e.st0 = Math.max(.05, a.stT || .3); e.prev = a.st }
      let st = 'idle', u = 0; const m = ST[a.st]; if (a0.down) st = 'idle'; else if (m) { st = m; u = cl(1 - (a.stT || 0) / e.st0, 0, 1) } else if (a.st === 'charge') { st = 'wind'; u = 1 } else if (G.t - e.atkEnd < .35) { st = 'grip'; u = (G.t - e.atkEnd) / .35 }
      // after the final blow the sim clock stops: keep the picture moving on the frame clock
      e.t = G.over ? (e.t ?? G.t) + 1 / 30 : G.t; const dt = e.lt == null ? -1 : e.t - e.lt; e.lt = e.t;
      if (a0.down) { if (e.downT == null) { e.downT = e.t; e.an.slowDie = true; e.an.rollMax = 1.9; e.an.hdR = 0; e.an.jwO = .5; /* the reels' fall */ const f = V(0, 0, 0).subVectors(cam.position, V(a0.x, 0, a0.y)); e.an.rollS = -Math.sin(a0.h) * f.x + Math.cos(a0.h) * f.z >= 0 ? 1 : -1 } e.an.downT = e.downT } else e.downT = null; e.an.simT = e.t;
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
    for (const q of G.prints) { const age = G.t - q.t; if (age > 18 || n > 396) continue; const c = Math.cos(q.h), k = Math.sin(q.h); if (q.w) { if (age < 1.1 && s < 78) { const r = .4 + age * 2.2; put(W.splash, s++, q.x, -.07, q.y, r, 1, r, 0, '#e8f8f4') } continue } }
    for (const e of M.values()) for (const q of e.an.prints || []) { const age = G.t - q.t; if (age < 0 || age > 14 || n > 396 || W.depth(q.x, q.y) > 0) continue; const f = age < 10 ? 1 : 1 - (age - 10) / 4; put(W.prints, n++, q.x, 0, q.y, .17 * f, 1, .13 * f, -q.h, '#2e2a18') } // where the feet really stood
    done(W.prints, n); n = 0;
    for (const q of G.drops) { if (n > 515) break; const age = G.t - q.t; if (q.w) { if (age > 5) continue; const r = (.16 + age * .1) * (1 - ss((age - 3) / 2)); put(W.blood, n++, q.x, -.06, q.y, r, 1, r * .8, q.x, '#7c3a42'); continue } const r = (q.s > 3 ? .42 : .07 + q.s * .05) * Math.min(1, .5 + age * 2); put(W.blood, n++, q.x, W.gy(q.x, q.y) + .05, q.y, r, 1, r * (.6 + .4 * h2(q.x * 9 | 0, 3)), q.y, age < 5 ? '#7e1c16' : '#54160e') }
    done(W.blood, n); n = 0;
    for (const q of GFX.P) { if (n > 415) break; let o = seen.get(q); if (!o) { o = { x0: q.x, y0: q.y, h: q.slow ? .25 : 1.2 + Math.random() * 1.6, v: q.slow ? .7 : 2 + Math.random() * 3.5 }; seen.set(q, o) } const k = 1 - q.age / q.life, y = q.slow ? o.h + o.v * q.age : Math.max(.08, o.h + o.v * q.age - 7 * q.age * q.age), r = q.slow ? (.25 + .5 * (1 - k)) * Math.min(1, k * 2.4) : (.06 + q.z * .045) * (.4 + .6 * k); const g = q.slow ? 1 : 2.3; put(W.bits, n++, o.x0 + (q.x - o.x0) * g, y + W.gy(q.x, q.y), o.y0 + (q.y - o.y0) * g, r, r * (q.slow ? .7 : 1), r, q.age * 5, q.c) }
    for (const f of G.fx) if (f.k === 'dust') for (let i = 0; i < 6 && n < 418; i++) { const u = f.age / .7, an = i * 1.05 + f.x, r = .5 + u * 1.8, z = .55 * Math.sin(Math.PI * cl(u + .12, 0, 1)); if (z > .02) put(W.bits, n++, f.x + Math.cos(an) * r, .3 + u * .7, f.y + Math.sin(an) * r, z, z * .7, z, an, '#d6c698') }
    for (const p of G.prints) { const age = G.t - p.t; if (p.v > 4 && !p.w && age < .7 && n < 418) { const r = .5 * Math.sin(Math.PI * cl(age / .7 + .1, 0, 1)); put(W.bits, n++, p.x, .25 + age * .8, p.y, r, r * .7, r, p.t, '#cdbb8e') } }
    done(W.bits, n); n = 0;
    for (const f of G.fx) { if (f.k !== 'hit' || f.age > .3) continue; let S = seen.get(f); if (!S) { S = near(f.x, f.y); seen.set(f, S) } const u = f.age / .3, h = S.y; for (let i = 0; i < 9 && n < 88; i++) { const a = i * 2.4 + f.x * 9, e = -.4 + h2(i, f.y * 50 | 0) * 1.6, r = .3 + u * (1.3 + h2(i, 7) * 1.4), z = (.17 - .12 * u) * (.6 + h2(i, 3)); put(W.spark, n++, S.x + Math.cos(a) * r, h + e * r * .7, S.z + Math.sin(a) * r, z, z * 1.6, z, a, u < .35 ? '#ffffff' : i % 3 ? '#ffe14a' : '#e0402a') } }
    done(W.spark, n);
    while (W.horns.length < G.debris.length) { const h = new THREE.Mesh(new THREE.ConeGeometry(.13, .95, 6), new THREE.MeshLambertMaterial({ color: 0xf2ead0 })); W.main.add(h); W.horns.push(h) } W.horns.forEach((h, i) => { const q = G.debris[i]; h.visible = !!q; if (q) { h.position.set(q.x, W.gy(q.x, q.y) + .13, q.y); h.rotation.set(0, -q.a, -Math.PI / 2, 'YXZ') } });
    const me = G.pl != null && !G.over && G.an.find(a => a.side === G.pl && !a.down); W.ring.visible = W.ptr.visible = !!me; W.arr.visible = false; if (me) { const r = me.s.len * .36, y = .06, bob = Math.sin(FR * .16) * .18, top = M.get(me), hy = top ? topOf(me, top) : 4; W.ring.position.set(me.x, y, me.y); W.ring.scale.set(r, 1, r); W.ptr.position.set(me.x, hy + 1 + bob, me.y); W.ptr.rotation.y = FR * .06; W.ptr.material.color.set(env.SKIN === 'fossil' ? 0xefe6cc : env.SKIN ? 0xf2b62a : 0xffe14a);
      const m = Math.hypot(inp.x, inp.y); if (m > .15) { const h = Math.atan2(inp.y, inp.x); W.arr.visible = true; W.arr.position.set(me.x + Math.cos(h) * (r + .35), y + .05, me.y + Math.sin(h) * (r + .35)); W.arr.rotation.y = -h; W.arr.scale.setScalar(1 + .6 * m) } } }
  const topOf = (a, e) => { const R = e.an.R; return (R.quad ? Math.max(R.hipH, R.shH || 0) * 1.45 : R.hipH * 1.55) + (R.sail ? R.sail.h * .8 : 0) - W.depth(a.x, a.y) };

  // moving glints on the water and the soft shadow under each animal
  function ground() { const G = env.G; let n = 0; if (W.kind !== 'dry') for (let k = 0; k < 70; k++) { const x = W.EXT.x + h2(k, 91) * W.EXT.w, z = W.sy(x) + (h2(k, 17) - .5) * 3.2; if ((Math.floor(fr / 7) + k) % 6 || (W.kind === 'shore' && z < W.sy(x))) continue; put(W.glint, n++, x, 0, z, .11, 1, .1, cs.yaw, '#d8f4f4') } done(W.glint, n);
    W.shade.forEach((m, i) => { const a = G.an[i]; m.visible = !!a && W.depth(a.x, a.y) <= .5; if (m.visible) { const L = a.s.len; m.position.set(a.x, 0, a.y); m.scale.set(.3 * L, 1, (a.down ? .12 : .09) * L); m.rotation.y = -a.h } }) }

  /* ---------- camera: the reels' (see the settings above) ---------- */
  const PV = V(0, 0, 0);
  function pts(a, e) { const c = Math.cos(a.h), s = Math.sin(a.h), L = a.s.len, t = topOf(a, e); return [[a.x + c * L * .5, t * .7, a.y + s * L * .5], [a.x - c * L * .5, t * .5, a.y - s * L * .5], [a.x, t, a.y], [a.x, 0, a.y]] }
  function camera(phase) { const G = env.G, act = G.an, me = act.find(a => a.side === G.pl) || act[0], op = GFX.opp(me) || act[1] || me, fresh = !cs || cs.G !== G; if (fresh) cs = { G, yaw: YAW0, vo: 0 };
    { const th = Math.atan2(op.y - me.y, op.x - me.x); let best = cs.yaw, bv = -9; for (let k = 0; k <= 26; k++) { const y = YLO + (YHI - YLO) * k / 26, v = .8 * Math.abs(Math.cos(me.h + y)) + .8 * Math.abs(Math.cos(op.h + y)) + .6 * Math.abs(Math.cos(th + y)) - .2 * Math.abs(y - cs.yaw); if (v > bv) { bv = v; best = y } } if (!fresh) cs.yaw += cl((best - cs.yaw) * YF, -YMAX, YMAX) }
    // frame both animals inside the part of the screen the HUD and the buttons leave free (logical pixels)
    const c = Math.cos(cs.yaw), n = Math.sin(cs.yaw), F = [...pts(me, get(me)), ...(op !== me ? pts(op, get(op)) : [])]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of F) { const x = p[0] * c - p[2] * n, y = (p[0] * n + p[2] * c) * VK - p[1] * KC; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    let s = Math.min(SMAX, 226 / (x1 - x0), (phase.cards ? 130 : 200) / (y1 - y0)), X = (x0 + x1) / 2, Y = (y0 + y1) / 2; if (s < SMIN) { const mx = me.x * c - me.y * n, my = (me.x * n + me.y * c) * VK, k = cl((SMIN - s) / SMIN * 2, 0, 1) * .6; X += (mx - X) * k; Y += (my - Y) * k; s = SMIN }
    const wx = X * c + Y / VK * n, wz = -X * n + Y / VK * c; if (fresh) { cs.x = wx; cs.z = wz; cs.s = s } cs.x += (wx - cs.x) * .14; cs.z += (wz - cs.z) * .14; cs.s += (s - cs.s) * (s < cs.s ? .16 : .05); cs.vo += ((phase.cards ? 92 : 0) - cs.vo) * .12;
    const z = cs.s, sk = GFX.shk > .05 ? GFX.shk : 0, cx = LW / 2 + Math.sin(fr * 2.1) * sk * .4, cy = 250 + cs.vo + Math.cos(fr * 1.7) * sk * .5; cam.left = -cx / z; cam.right = (LW - cx) / z; cam.top = cy / z; cam.bottom = -(LH - cy) / z; cam.updateProjectionMatrix(); cam.position.set(cs.x + n * KC * 300, VK * 300, cs.z + c * KC * 300); cam.lookAt(cs.x, 0, cs.z); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert() }

  // as in the reels: a tree or rock in front of an animal is drawn as a see-through checker over it
  function seeThrough() { const bx = W.PU.uBox.value, dp = W.PU.uDep.value, k = RW / LW; let q = 0; for (const a of env.G.an) { if (q >= 4) break; const e = M.get(a); if (!e) continue; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const c = Math.cos(a.h), n = Math.sin(a.h), L = a.s.len, t = topOf(a, e) * 1.1; for (const f of [-.55, .55]) for (const w of [-.14, .14]) for (const h of [0, t]) { PV.set(a.x + c * L * f - n * L * w, h, a.y + n * L * f + c * L * w).project(cam); const x = (PV.x + 1) / 2 * RW, y = (PV.y + 1) / 2 * RH; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } PV.set(a.x, t / 2, a.y).applyMatrix4(cam.matrixWorldInverse); bx[q].set(x0 - 3 * k, y0 - 3 * k, x1 + 3 * k, y1 + 3 * k); dp[q] = -PV.z; q++ } for (; q < 4; q++) bx[q].set(0, 0, -1, -1) }

  /* ---------- one frame ---------- */
  let slow = 0, lastT = 0;
  function pace() { const now = performance.now(), dt = now - lastT; lastT = now; if (dt > 20 && dt < 400) slow = slow * .95 + dt * .05; if (slow > 52 && tier < 2 && fr > 60 && fr % 45 === 0) { tier++; size(); slow = 40 } }
  function draw(phase = {}) { if (lost) return false; world(); fr++; refine(); if (!phase.still) pace(); animals(); camera(phase); marks(); ground(); GFX.tick(); if (window.__f3skip) return true;
    seeThrough(); R.info.reset(); R.setRenderTarget(null); R.setClearColor(0x1c2a16, 1); R.clear(); R.clippingPlanes = DRYLAND; R.render(W.low, cam);
    if (W.kind === 'shore' && [...M.keys()].some(a => W.depth(a.x, a.y) > 0 || W.depth(a.x, a.y + 3) > 0)) { W.props.visible = false; W.main.overrideMaterial = UW; R.render(W.main, cam); W.main.overrideMaterial = null; W.props.visible = true }
    R.setRenderTarget(RT); R.setClearColor(0, 0); R.clear(); R.clippingPlanes = WATER; R.render(W.main, cam); R.clippingPlanes = DRYLAND; R.setRenderTarget(null); R.render(olS, cam); R.render(W.top, cam); return true }
  // small side views of a walking animal for the menu buttons: a list of canvases, one per step
  function icons(key, n = 4, w = 132, h = 84) { const m = build(RIG[key] || RIGQ[key] ? key : 'trex'), an = new Animator(m), s = new THREE.Scene(), K = an.R, L = K.len, a = { x: 0, y: 0, h: 0, v: 1.6, look: 0, tb: 0, s: { len: L } }, sun = new THREE.DirectionalLight(0xffffff, 2.2), o = []; m.traverse(q => { q.frustumCulled = false }); sun.position.set(-3, 8, 6); s.add(m, new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1.5), sun);
    const oc = new THREE.OrthographicCamera(-L * .54, L * .54, L * .54 * h / w, -L * .54 * h / w, .1, 200); for (let i = 0; i <= 80; i++) { a.x += a.v / 30; an.simT = i / 30; an.update(a, i ? 1 / 30 : -1, 'idle', 0, () => 0); if (i > 40 && (i - 41) % 8 === 0 && o.length < n) { const T = V(a.x + L * .01, L * (K.sail ? .2 : .17), 0); oc.position.set(T.x + L * .5, T.y + L * .35, T.z + L * 2); oc.lookAt(T); R.setViewport(0, 0, w, h); R.setClearColor(0, 0); R.clear(); R.render(s, oc); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - h, w, h, 0, 0, w, h); o.push(c) } }
    R.setViewport(0, 0, RW, RH); m.traverse(q => { if (q.geometry && q.userData.taper) q.geometry.dispose() }); return o }
  const project = (x, h, y) => { PV.set(x, h, y).project(cam); return { x: (PV.x + 1) / 2, y: (1 - PV.y) / 2, behind: false } };
  return { draw, icons, canvas: R.domElement, project, yaw: () => { const y = cs ? cs.yaw : 0; return Math.atan2(-Math.cos(y), -Math.sin(y)) }, mem: () => R.info.memory.geometries + 'g ' + R.info.memory.textures + 't', info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, tier, slow, px: cs && cs.s, yaw: cs && cs.yaw / RAD, kind: W && W.kind, fine: !!W && !W.fine, worldMs: W && Math.round(W.ms) }), M, get cam() { return cam }, get W() { return W } } }
