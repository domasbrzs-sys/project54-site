// Mesozoic Arena: the fight display. One solid band across the top like a scoreboard: you on the left in orange, the opponent on the
// right in bone white, bars draining toward the clock. Drawn as vectors at any size, so the same code serves the window and the 9:16 share clip.
// drawHud(g, w, h, k, s, film): g 2D context, w x h in CSS pixels, k device pixels per CSS pixel, s state (see hudState in index.html)
(() => {
const PINE = '#14201a', TRACK = '#33483c', TEXT = '#f3f5f0', DIM = '#b4c1b7', GO = '#ff6a13', BONE = '#efe8d2', RED = '#ff8a73', LOST = '#c93a26';
const F = (w, px) => w + ' ' + px + 'px "National Park", system-ui, sans-serif';
let g;
function text(t, x, y, f, c, al = 'left', max = 0) { g.font = f; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = c; if (max && g.measureText(t).width > max) { const px = parseFloat(f.split(' ')[1]); g.font = f.replace(px + 'px', Math.max(10, px * max / g.measureText(t).width) + 'px') } g.fillText(t, x, y) }
function box(x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
// one animal's half of the band; x0 = outer edge, d = +1 for the left half, -1 for the right half
function half(p, x0, d, top, W, S, tall) { const col = p.you ? GO : BONE, al = d > 0 ? 'left' : 'right', la = d > 0 ? 'right' : 'left', X = v => x0 + d * v, bar = (a, b, y, h, c) => { if (b - a > .5) { g.fillStyle = c; g.fillRect(Math.min(X(a), X(b)), y, b - a, h) } };
  let a = 14 * S; if (!tall && p.pic) { const ph = 58 * S, pw = ph * p.pic.width / p.pic.height; g.save(); g.imageSmoothingQuality = 'high'; g.globalAlpha = p.down ? .4 : 1; g.translate(X(a), top + 5 * S); if (d < 0) g.scale(-1, 1); g.drawImage(p.pic, 0, 0, pw, ph); g.restore(); a += pw + 12 * S }
  const b = W - (tall ? 32 : 58) * S, L = b - a, yb = top + (tall ? 29 : 36) * S, hb = (tall ? 11 : 15) * S, bad = p.bad ? RED : DIM;
  text(p.name, X(a), top + (tall ? 22 : 27) * S, F(800, (tall ? 17 : 23) * S), TEXT, al, L * (tall ? 1 : .55));
  text(p.st, X(tall ? a : b), top + (tall ? 60 : 27) * S, F(550, (tall ? 14 : 16.5) * S), bad, tall ? al : la, L * (tall ? 1 : .42));
  // life: fills from the clock outward, what was just lost stays red for a moment
  bar(a, b, yb, hb, TRACK); bar(b - L * p.lag / 100, b, yb, hb, LOST); bar(b - L * p.hp / 100, b, yb, hb, p.hot ? '#ffffff' : col); bar(b - L * p.en, b, yb + hb + 2.5 * S, 3.5 * S, '#8fc3d6') }
window.__hud = (ctx, w, h, k, s, film) => { g = ctx; g.save(); g.setTransform(k, 0, 0, k, 0, 0); const tall = w < h * .8, S = tall ? w / 390 : Math.min(1.5, Math.max(.72, Math.min(w / 1280, h / 720))), top = film ? 0 : s.safe || 0, H = top + (tall ? 70 : 68) * S;
  g.fillStyle = PINE; g.fillRect(0, 0, w, H); half(s.p[0], 0, 1, top, w / 2, S, tall); half(s.p[1], w, -1, top, w / 2, S, tall);
  text(s.clk, w / 2, top + (tall ? 41 : 50) * S, F(750, (tall ? 22 : 34) * S), TEXT, 'center');
  if (s.msg) { const f = F(700, (tall ? 17 : 21) * S); g.font = f; const m = g.measureText(s.msg).width + 34 * S, mh = (tall ? 32 : 38) * S; box(w / 2 - m / 2, H, m, mh, [0, 0, 6 * S, 6 * S], s.by === 0 ? GO : s.by === 1 ? BONE : PINE); text(s.msg, w / 2, H + mh * .68, f, s.by >= 0 ? PINE : TEXT, 'center') }
  const at = q => film ? [q.fx * w, q.fy * h] : [q.x * w, q.y * h];
  if (s.tag) { const [x, y0] = at(s.tag), y = Math.max(H + 60 * S, y0), f = F(750, 18 * S); g.globalAlpha = s.tag.a; g.font = f; const m = g.measureText(s.tag.t).width + 20 * S, bx = Math.min(w - m - 6 * S, Math.max(6 * S, x - m / 2)); box(bx, y - 30 * S, m, 28 * S, 4 * S, GO); g.beginPath(); g.moveTo(x - 7 * S, y - 3 * S); g.lineTo(x + 7 * S, y - 3 * S); g.lineTo(x, y + 6 * S); g.fill(); text(s.tag.t, bx + m / 2, y - 10 * S, f, PINE, 'center'); g.globalAlpha = 1 }
  // the opponent is out of view: a marker at the edge points to it
  if (s.off) { const [x, y] = at(s.off), m = 34 * S, ex = Math.min(w - m, Math.max(m, x)), ey = Math.min(h * .74, Math.max(H + m + 10 * S, y)), r = Math.atan2(y - ey, x - ex); g.save(); g.translate(ex, ey); g.rotate(r); g.fillStyle = BONE; g.beginPath(); g.arc(0, 0, 18 * S, .6, -.6); g.lineTo(30 * S, 0); g.closePath(); g.fill(); g.restore() }
  if (s.big) { g.globalAlpha = s.bigA; const px = (tall ? 58 : 104) * S; g.shadowColor = 'rgba(12,20,16,.75)'; g.shadowBlur = 22 * S * k; text(s.big, w / 2, h * (tall ? .3 : .36), F(850, px), TEXT, 'center', w * .9); if (s.sub) text(s.sub, w / 2, h * (tall ? .3 : .36) + px * .5, F(650, px * .36), TEXT, 'center', w * .9); g.shadowBlur = 0; g.globalAlpha = 1 }
  g.restore() };
})();
