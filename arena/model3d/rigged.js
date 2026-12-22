// Mesozoic Arena: the reel engine's rigged models (rig3d.js + sculpt.js, copied unchanged from the reel engine)
// behind the same small API the game's scenes used with the chunky models (dino3d.js):
//   theropod(key) -> Object3D, pose(root, t, state, u, v), SPEC[key].{len, hip, quad}
// plus calm-life controls the fight rig doesn't have: act(root, {look, graze, lie}).
// The scene moves and turns the returned group; inside it the rig walks on the spot with planted feet.
// rig3d.js / sculpt.js are owned by the models thread: re-copy them from engine/model3d/, never edit them here.
import * as THREE from './three.module.min.js';
import { build, Animator, RIG, RIGQ } from './rig3d.js';

// game keys -> rig keys (the chunky set named two animals differently)
export const KEYMAP = { carcharo: 'carcha', deinosuchus: 'deino', tyrannotitan: 'tyranno', acro: 'acro' };
const rk = k => KEYMAP[k] || k;
const sheet = k => RIG[rk(k)] || RIGQ[rk(k)];
export const has = k => !!sheet(k);
export const SPEC = new Proxy({}, { get: (_, k) => { const R = sheet(k); return R && { len: R.len, hip: R.quad ? Math.max(R.hipH, R.shH || 0) : R.hipH, quad: !!R.quad } } });

const flat = () => 0;
export function theropod(key) {
  const inner = build(rk(key)), outer = new THREE.Group(); outer.add(inner);
  const an = new Animator(inner);
  outer.userData = { rig: 1, key, an, j: inner.userData.j, S: SPEC[key], a: { x: 0, y: 0, h: 0, v: 0, look: 0, tb: 0, down: false }, t: null, ctl: { look: 0, graze: 0, lie: 0 }, sm: { look: 0, graze: 0, lie: 0 } };
  outer.traverse(o => { o.frustumCulled = false });
  return outer;
}
// set the calm-life controls before pose(): look -1..1 (head turn), graze 0..1 (head to the ground), lie 0..1 (lie down)
export function act(root, c) { Object.assign(root.userData.ctl, c) }
// growth: young animals get bigger heads (same rule as the chunky models), frills grow in
const GF = [.45, .65, .85, 1];
export function grow(root, key, st) { const j = root.userData.j, g = GF[st] ?? 1; if (j.head) j.head.scale.setScalar(1 + (1 - g) * .6); if (j.frill) j.frill.scale.setScalar(.55 + .45 * g) }

// st: idle | walk | wind | bite | grip (u = 0..1 inside it), v = walking speed in metres a second
export function pose(root, t, st = 'idle', u = 0, v = 0) {
  const D = root.userData, an = D.an, a = D.a, c = D.ctl, s = D.sm; D.ctl = { look: 0, graze: 0, lie: 0 };/* controls set after a pose() call hold for the next one */
  let dt = D.t == null ? 0 : t - D.t; D.t = t; if (dt < 0 || dt > .5) { dt = 0; an.feet = null }
  const e = Math.min(1, dt * 2.2); for (const k of ['look', 'graze', 'lie']) s[k] += ((c[k] || 0) - s[k]) * (dt ? e : 1);
  // walk on the spot: move the rig's own position, then pull it and its planted feet back to the origin
  a.v = st === 'walk' ? v : 0; a.x = a.v * dt; a.y = 0; a.h = 0; a.look = s.look;
  an.simT = t; const R = an.R, Q = !!R.quad, L = Q && s.lie > .02; a.down = L;
  if (L) { an.rollS = .001; an.downT = t - Math.min(.48, s.lie * .48) * 1.6 }
  // two-legged animals lie down by bending their knees: the ground under the body is "lowered", the feet stay on it
  const d = Q ? 0 : Math.min(R.swim ? .95 : 9, s.lie * R.hipH * .5), dep = d > .01 ? (x, z) => (x * x + z * z < 4e-4 ? d : 0) : flat;
  an.update(a, dt, st === 'walk' ? 'idle' : st, u, dep);
  if (!L && s.graze > .01) { // head down to a point on the ground in front of the snout
    const K = R.skull, nx = (R.neck ? R.neck[R.neck.length - 1][0] : R.shX) + K.l * 1.1;
    const T = new THREE.Vector3(nx, .15, 0); an.root.updateMatrixWorld(true); an.root.localToWorld(T); an.aim(T, s.graze) }
  const dx = an.root.position.x; if (dx && an.feet) { for (const f of an.feet) { f.p[0] -= dx; if (f.from) f.from[0] -= dx; if (f.to) f.to[0] -= dx } if (an.rp) an.rp[0] -= dx; if (an.prints) an.prints.length = 0 }
  an.root.position.set(0, 0, 0); a.x = 0;
}
