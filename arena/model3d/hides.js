// Jurassic Arena v0.51 hide textures (Domas 22 Dec: "make them more scientifically accurate"). Same layout as the carapace tile in sculpt.js:
// u runs along the body, v round it (v .5 = spine, v 0/1 = belly seam). Greyscale colour (multiplied with the vertex colours) + bump.
//   scale    theropods: small non-overlapping pebbly scales with scattered larger feature scales, transverse belly scales. Skin impressions of
//            tyrannosaurids and Allosaurus show scales of millimetres to ~2 cm (Bell et al. 2017; Hendrickx et al. 2022); drawn bigger to be visible.
//   mosaic   ceratopsians, stegosaurs: polygonal basement scales with large low conical feature scales (Triceratops "Lane", Bell et al. 2022)
//   feather  dromaeosaurs, compsognathids: overlapping shaggy filaments pointing to the tail tip
import * as THREE from './three.module.min.js';
const CACHE = {}, W = 512, H = 2048;
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
const mod = (a, n) => ((a % n) + n) % n, cl = v => Math.max(0, Math.min(1, v));
function cells(nx, ny, feat, dome) { // Worley cells on a jittered, staggered grid, tiling in x
  return (u, v) => { const X = u * nx, Y = v * ny, ci = Math.floor(X), cj = Math.floor(Y); let d1 = 9, d2 = 9, id = 0, fr = 0, fd = 9;
    for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) { const a = ci + i, b = cj + j, m = mod(a, nx), px = a + .5 + (mod(b, 2) ? .5 : 0) + (hash(m, b, 1) - .5) * .5, py = b + .5 + (hash(m, b, 2) - .5) * .5, d = Math.hypot(X - px, Y - py);
      if (d < d1) { d2 = d1; d1 = d; id = hash(m, b, 3) } else if (d < d2) d2 = d }
    // feature scales on a coarser grid
    const gx = Math.max(2, Math.round(nx / feat)), gy = Math.round(ny / feat), U = u * gx, V = v * gy, fi = Math.floor(U), fj = Math.floor(V);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = fi + i, b = fj + j, m = mod(a, gx); if (hash(m, b, 5) > .62) continue; const px = a + .5 + (mod(b, 2) ? .5 : 0) + (hash(m, b, 6) - .5) * .4, py = b + .5 + (hash(m, b, 7) - .5) * .4;
      const d = Math.hypot((U - px), (V - py)) * feat / (.9 + .5 * hash(m, b, 8)); if (d < fd) { fd = d; fr = 1 } }
    const edge = cl((d2 - d1) / .22); let h = edge * (.45 + .3 * (1 - cl(d1 / .7) ** 2)), c = (.7 + .3 * edge) * (.86 + .14 * id);
    if (fr && fd < 1) { const e = cl((1 - fd) / .18); h = h * (1 - e) + e * (.62 + dome * (1 - fd)); c = c * (1 - e) + e * (.82 + .16 * (1 - fd)) }
    return [c, h] } }
export function hideTex(kind) { if (CACHE[kind]) return CACHE[kind];
  const col = new Uint8Array(W * H * 4), bmp = new Uint8Array(W * H * 4);
  const f1 = kind === 'mosaic' ? cells(8, 56, 3.2, .38) : cells(14, 96, 4.2, .25);
  for (let y = 0; y < H; y++) { const v = (y + .5) / H, dSpine = Math.abs(v - .5) * 2; // 0 spine .. 1 belly
    for (let x = 0; x < W; x++) { const u = (x + .5) / W; let c, h;
      if (kind === 'feather') { // rows of filament tufts, tips toward -u, each row overlapping the next
        const n = 7, rows = 64, best = [0, .6]; for (let k = 0; k < 2; k++) { const R0 = v * rows + k * .5, r = Math.floor(R0), fv = R0 - r - .5, off = hash(r, k, 1), U = u * n + off, i = Math.floor(U), t = U - i, w = .5 * Math.sqrt(t) * (1.02 - .25 * t); // t: 0 tip, 1 root
          const inside = cl((w - Math.abs(fv)) / .1); if (inside > .2) { const barb = .5 + .5 * Math.sin((fv * 34 + t * 16 * Math.sign(fv)) + hash(r, mod(i, n), 2) * 6), sh = (.35 + .65 * (1 - t)); if (sh * inside > best[0]) { best[0] = sh * inside; best[1] = (.7 + .3 * sh) * (.9 + .1 * barb) * (.9 + .1 * hash(r, mod(i, n), 3)) * (Math.abs(fv) < .05 ? .93 : 1) } } }
        c = best[1]; h = best[0] * .7 }
      else { [c, h] = f1(u, v); const b = cl((dSpine - .8) / .04); if (b > 0) { // belly: broad low transverse scales
          const bx = u * 16, fx = bx - Math.floor(bx), by = (1 - dSpine) * 26, fy = by - Math.floor(by), e = cl(Math.min(fx, 1 - fx, Math.min(fy, 1 - fy) * 1.6) / .1), hb = .3 + .25 * e, cb = .82 + .16 * e; c = c * (1 - b) + cb * b; h = h * (1 - b) + hb * b } }
      const n = (hash(x, y, 9) - .5) * .04, o = (y * W + x) * 4; col[o] = col[o + 1] = col[o + 2] = 255 * cl(c + n); col[o + 3] = 255; bmp[o] = bmp[o + 1] = bmp[o + 2] = 255 * cl(h + n); bmp[o + 3] = 255 } }
  const mk = a => { const t = new THREE.DataTexture(a, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t };
  return CACHE[kind] = { map: mk(col), bump: mk(bmp) } }
