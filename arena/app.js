// Mesozoic Arena: everything around the fight. The fight itself (rules, HUD) is in index.html, its 3D picture in fight3d.js.
// Flow: choose a first dinosaur -> it hatches -> home -> pick an opponent -> it walks into the arena -> fight -> result.
// Hunts grow the dinosaur and earn research; research hatches new species in the dinosaur tree. PANGAEA is its own screen.
(() => {
const VER = '0.6.0-beta';
const $ = id => document.getElementById(id), menu = $('menu'), HUD = $('c'), bite = $('bite'), run = $('run'), I = window.__inp;
const el = (tag, cls, html) => { const x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x };
const button = (text, fn, cls) => { const b = el('button', cls, text); b.onclick = fn; return b };
const LS = k => { try { return localStorage.getItem(k) } catch (e) { return null } }, LSset = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) {} };
const LSjson = (k, d) => { try { return JSON.parse(LS(k)) ?? d } catch (e) { return d } };
const today = () => new Date().toLocaleDateString('en-CA'), narrow = () => innerWidth <= innerHeight, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- the animals ---------- */
// len: shown body length in metres per growth stage (estimates; the hatchling values are the least certain)
const DINO = {
  trex: { name: 'T. REX', full: 'Tyrannosaurus rex', role: 'pred', cls: 'HEAVY', mass: '8 t', era: 'Late Cretaceous, 68 to 66 million years ago', where: 'North America', line: 'Built to bite. A fast, long-legged juvenile that grows into a bone crusher.', fact: 'Its bite was strong enough to crush bone.',
    len: [1.1, 4.5, 8, 12.3], eggs: ['#c9a57a', '#9a7650', '#5a4028', '#e8cfa8'], names: ['RUSTY', 'SCAR', 'BRUNO', 'ROXY', 'TITAN'], grow: ['', 'Longer snout. Still long-legged and quick.', 'The skull deepens and the jaws get massive.', 'Full adult. Deep skull, heavy head.'] },
  trike: { name: 'TRICERATOPS', full: 'Triceratops', role: 'horn', cls: 'HEAVY', mass: '8 t', era: 'Late Cretaceous, 68 to 66 million years ago', where: 'North America', line: 'Built to hold its ground. Stub horns that grow long and turn forward.', fact: 'Its horns curved back when it was young and forward when it was grown.',
    len: [.8, 3, 5.5, 8.5], eggs: ['#a7b58f', '#77866a', '#46523a', '#d2dcc0'], names: ['TANK', 'HORNET', 'DOT', 'BRUTUS', 'MOSS'], grow: ['', 'The horns lengthen, still curving back.', 'The frill widens and the horns start to turn forward.', 'Full adult. Forward horns and a broad frill.'] },
  anky: { name: 'ANKYLOSAURUS', full: 'Ankylosaurus magniventris', role: 'club', cls: 'HEAVY', mass: '6 t', era: 'Late Cretaceous, 68 to 66 million years ago', where: 'North America', line: 'Built like a fortress. The tail club only grows in over time.', fact: 'The club at the end of its tail was solid bone.',
    len: [.7, 2.5, 4.5, 7], eggs: ['#dccb9c', '#b09a66', '#6e5e38', '#f0e4c0'], names: ['BOULDER', 'PEBBLE', 'CLUBBY', 'KNOX', 'ROCKY'], grow: ['', 'The armour plates thicken.', 'A tail club starts to form.', 'Full adult. A heavy club and full armour.'] },
  cerato: { name: 'CERATOSAURUS', full: 'Ceratosaurus nasicornis', role: 'pred', cls: 'LIGHT', mass: '0.8 t', era: 'Late Jurassic, about 153 to 148 million years ago', where: 'North America', line: 'Light and quick, with a horn on its nose. Bite, then get out.', fact: 'It shared its world with the larger Allosaurus.',
    len: [.6, 2.2, 4.3, 6.5], eggs: ['#d8a878', '#a87048', '#6a3a22', '#f0d0a8'], names: ['EMBER', 'BLADE', 'ZIGGY', 'FLINT', 'NOVA'], grow: ['', 'The nose bump becomes a small horn.', 'The horn sharpens and the teeth get long.', 'Full adult. Tall nose horn, blade teeth.'] },
  allo: { name: 'ALLOSAURUS', full: 'Allosaurus fragilis', role: 'pred', cls: 'MIDDLE', mass: '1.7 t', era: 'Late Jurassic, about 155 to 145 million years ago', where: 'North America and Portugal', line: 'A fast slasher with strong arms. It wins by wearing others down.', fact: 'It is one of the best known big hunters: dozens were found in one quarry in Utah.',
    len: [.8, 3, 5.8, 8.5], eggs: ['#cfa08a', '#9c6a58', '#5e362c', '#ecc8b8'], names: ['RIPPER', 'RUBY', 'DASH', 'VIPER', 'COPPER'], grow: ['', 'Longer legs and a longer reach.', 'Small crests rise over the eyes.', 'Full adult. Crested brow and hooked claws.'] },
  spino: { name: 'SPINOSAURUS', full: 'Spinosaurus aegyptiacus', role: 'pred', cls: 'HEAVY', mass: '7.4 t', era: 'Late Cretaceous, about 99 to 94 million years ago', where: 'North Africa', line: 'A river giant with a sail on its back and a snout made for fish.', fact: 'It is the longest meat-eating dinosaur known.',
    len: [1.2, 5, 9.5, 14], eggs: ['#8fb3b0', '#5e8583', '#30504f', '#c4dedb'], names: ['DELTA', 'RIVER', 'FIN', 'NILE', 'STORM'], grow: ['', 'The snout stretches and the back ridge rises.', 'The ridge becomes a sail.', 'Full adult. Tall sail and long jaws.'] },
};
const STARTERS = ['trex', 'trike', 'anky'], STAGES = ['HATCHLING', 'JUVENILE', 'SUBADULT', 'ADULT'], STEND = [3, 7, 13, 1e9]; // hunt days that end each stage
const PITCH = [[900, 1700], [650, 1200], [380, 760], [150, 320]]; // roar pitch per stage
// the arenas are keyed by pair in this order; any two animals can meet
const PAIRS = ['spino-cerato', 'trex-trike', 'allo-anky', 'trex-anky', 'trike-anky', 'allo-cerato', 'trex-allo', 'trex-spino', 'trex-cerato', 'allo-spino', 'allo-trike', 'spino-trike', 'spino-anky', 'cerato-trike', 'cerato-anky'];
const matchup = (me, foe) => { const p = PAIRS.find(p => p === me + '-' + foe); return p ? [p, 0] : [foe + '-' + me, 1] };
// how hard each opponent is for a scripted player (easy level): 0 easier, 1 even, 2 hard. Measured with `node game/test/bots.mjs 24 matrix`.
const HARD = { trex: { trike: 0, anky: 0, cerato: 0, allo: 0, spino: 0 }, trike: { trex: 0, anky: 1, cerato: 2, allo: 2, spino: 0 }, anky: { trex: 0, trike: 2, cerato: 1, allo: 0, spino: 0 },
  cerato: { trex: 0, trike: 2, anky: 0, allo: 0, spino: 1 }, allo: { trex: 0, trike: 2, anky: 0, cerato: 0, spino: 1 }, spino: { trex: 0, trike: 0, anky: 0, cerato: 0, allo: 0 } }; window.__dino = DINO; window.__matchup = matchup; // test hooks

/* ---------- save: your dinosaurs, research, discoveries ---------- */
// ma_dino = the active dinosaur (as in earlier versions), ma_dinos = all of them by species, ma_rp = research, ma_seen = species you have met
let DN = LSjson('ma_dino', null), ALL = LSjson('ma_dinos', {}), RP = +LS('ma_rp') || 0, SEEN = LSjson('ma_seen', []);
if (DN && !DINO[DN.key]) DN = null;
if (DN) ALL[DN.key] = DN;
const stageOf = d => { const n = d.days.length; return n <= 3 ? 0 : n <= 7 ? 1 : n <= 13 ? 2 : 3 };
const nameOf = d => d.name || 'YOUR ' + DINO[d.key].name;
function save() { if (DN) { ALL[DN.key] = DN; LSset('ma_dino', JSON.stringify(DN)) } LSset('ma_dinos', JSON.stringify(ALL)); LSset('ma_rp', String(RP)); LSset('ma_seen', JSON.stringify(SEEN)) }
function hatchNew(key) { DN = { key, born: today(), days: [], hunts: 0, wins: 0, scars: [] }; save(); track('hatch', { key }); audio(); hatchMoment() }

/* ---------- pictures: the 3D world behind the menus, and scenes of their own ---------- */
let M3 = null, PG = null; const stage = el('canvas'); stage.id = 'stage'; stage.style.display = 'none'; $('ui').before(stage);
const ready = Promise.all([import('./moments3d.js'), import('./pangaea.js')]).then(([m, p]) => { if (!m.available()) throw Error('no WebGL'); M3 = m; PG = p }).catch(e => console.warn('3D scenes off:', e)); window.__m3 = () => !!M3;
let VIEW = null, vT = 0, vLast = 0; // VIEW(t) draws the picture of the current screen; without WebGL the menus stand on a plain ground
const look = fn => { VIEW = fn; vT = 0; vLast = 0; stage.style.display = 'none' };
const paint = c => { if (stage.width !== c.width || stage.height !== c.height) { stage.width = c.width; stage.height = c.height } stage.getContext('2d').drawImage(c, 0, 0); stage.style.display = 'block' };
(function tick(ts) { requestAnimationFrame(tick); if (!VIEW || go || ts - vLast < 32) return; if (vLast) vT += Math.min(.15, (ts - vLast) / 1000); /* a frame that takes long, such as building an arena, must not skip a scene */ vLast = ts; try { VIEW(vT) } catch (x) { console.warn(x); VIEW = null } })(0);
// ground positions: r metres to the screen's right and d metres toward the viewer from the middle of the arena
const YAW = 38 * Math.PI / 180, SPOT = [20, 13], at = (r, d) => ({ x: SPOT[0] + r * Math.cos(YAW) + d * Math.sin(YAW), z: SPOT[1] - r * Math.sin(YAW) + d * Math.cos(YAW) });
const show = (t, o) => window.__f3 && window.__f3.show(t, { x: SPOT[0], z: SPOT[1], yaw: YAW, ...o });
function world(pair = 'trex-trike') { window.__stage = null; window.__game(pair, 7, 0, 'easy') } // which arena stands behind the menu
// your dinosaur alone in the world, beside the card; now and then it looks around, sniffs the ground or calls
let CALL = -9;
function alone(o = {}) { const k = DN.key, st = stageOf(DN), L = DINO[k].len[3] * [.5, .65, .82, 1][st]; /* not to scale: a real hatchling would vanish between the ferns */ world(); let t1 = 0; CALL = -9; look(t => { t1 = t; const v = window.__f3 && window.__f3.view(); if (!v) return; const w = narrow() ? v.w * .74 : v.w * .5, c = (t + 3) % 17, u = (t - CALL) / 1.4, roar = u >= 0 && u < 1 || o.roar && t > .4 && t < 1.8;
    show(t, { s: Math.min(w / L, v.h * .5 / (L * (k === 'trex' || k === 'spino' ? .5 : .42))), cx: narrow() ? .5 : .31, cy: narrow() ? .25 : .66, actors: [{ key: k, st, len: L, ...at(0, 0), h: -YAW * .55, state: roar ? 'wind' : 'idle', u: roar ? Math.min(1, (u >= 0 && u < 1 ? u : (t - .4) / 1.4) * 2.2) : 0, look: Math.sin(t * .7) * .6, graze: !roar && c > 11 && c < 14 ? 1 : 0 }] }) });
  menu.onclick = e => { if (e.target !== menu && !e.target.classList.contains('home')) return; audio(); CALL = t1; roarSound(st) } }
const roarSound = st => sfx(() => { tn(PITCH[st][0], PITCH[st][1], .45, .12, 'sawtooth'); tn(PITCH[st][0] * .5, PITCH[st][1] * .4, .65, .08, 'triangle') });

/* ---------- screens ---------- */
function screen(name, node) { menu.dataset.s = name; menu.onclick = null; menu.replaceChildren(node); menu.style.display = 'block'; menu.scrollTop = 0; HUD.getContext('2d').clearRect(0, 0, HUD.width, HUD.height); return node }
const pic = (key, st, w, h, col) => { const c = el('canvas'); c.width = w; c.height = h; const put = () => { if (M3) c.getContext('2d').drawImage(M3.sidePic(key, st, w, h, col), 0, 0) }; M3 ? put() : ready.then(put); return c };

// 1. the front screen of a new player: three dinosaurs in the arena, pick one. Nothing else.
function startScreen() { const s = screen('start', el('div', 'start', '<h1>CHOOSE YOUR FIRST DINOSAUR</h1><p>It hatches from an egg. You raise it.</p>')); world();
  const P = STARTERS.map(key => { const b = button('<b>' + DINO[key].name + '</b><small>' + DINO[key].line + '</small>', () => hatchNew(key), 'pick'); s.append(b); return { key, b } });
  look(t => { const v = window.__f3 && window.__f3.view(); if (!v) return; const n = narrow(), R = n ? [[0, -15], [0, 0], [0, 14]] : [[-14.5, 0], [1.5, 0], [14.5, 0]], sc = n ? Math.min(v.w / 15, v.h / 32) : Math.min(v.w / 44, v.h / 20);
    show(t, { s: sc, cx: .5, cy: n ? .5 : .56, actors: P.map((p, i) => ({ key: p.key, st: 3, len: DINO[p.key].len[3], ...at(...R[i]), h: -YAW * .55, look: Math.sin(t * .6 + i * 2) * .6 })) });
    P.forEach((p, i) => { const g = at(R[i][0], R[i][1] + (n ? 1.6 : 4)), q = window.__f3.place(g.x, 0, g.z); p.b.style.left = (n ? 50 : q.x * 100) + '%'; p.b.style.top = Math.min(q.y * innerHeight, innerHeight - p.b.offsetHeight - 10) + 'px' }) });
  if (!window.__f3) P.forEach((p, i) => { p.b.style.left = narrow() ? '50%' : 20 + i * 30 + '%'; p.b.style.top = narrow() ? 26 + i * 24 + '%' : '50%' }) }

// 2. home: your dinosaur and the three places to go
function growthPath(cur) { const box = el('div', 'path'), D = DINO[DN.key]; for (let s = 0; s < 4; s++) { const w = Math.round(34 + 74 * D.len[s] / D.len[3]), c = pic(DN.key, s, w * 2, Math.round(w * 1.3), s > cur ? '#3a4650' : ''); c.style.width = w + 'px'; const d = el('div', s === cur ? 'now' : ''); d.append(c, el('span', '', STAGES[s])); box.append(d) } return box }
function home() { if (!DN) return startScreen(); const D = DINO[DN.key], st = stageOf(DN), n = DN.days.length, done = DN.days.includes(today()), s = screen('home', el('div', 'home')); s.style.cssText = 'min-height:100%'; alone();
  s.append(el('h2', 'corner', 'MESOZOIC ARENA <span class="tag">BETA</span>')); const c = el('div', 'side'); s.append(c);
  c.append(el('h1', '', nameOf(DN)), el('p', '', D.name + ', ' + STAGES[st] + '<br>ABOUT ' + D.len[st] + ' M LONG'), growthPath(st),
    el('p', '', (st < 3 ? 'NEXT STAGE IN ' + (STEND[st] + 1 - n) + (STEND[st] + 1 - n === 1 ? ' HUNT DAY' : ' HUNT DAYS') : 'FULLY GROWN') + '<br>HUNTS ' + DN.hunts + ' &middot; WINS ' + DN.wins + ' &middot; SCARS ' + DN.scars.length),
    button((done ? 'HUNT AGAIN' : "TODAY'S HUNT") + '<br><small>' + (done ? 'It already grew today. Practice for a little research.' : 'Pick an opponent. Counts toward growing up.') + '</small>', pickFoe, 'main'));
  const can = TREE.flatMap(b => b.nodes.flat()).some(k => canHatch(k)), row = el('div', 'row'); row.append(button('DINOSAUR TREE' + (can ? ' <span class="tag">NEW</span>' : ''), tree), button('PANGAEA', pangaea)); c.append(row, el('small', '', 'RESEARCH ' + RP), button('SETTINGS', settings, 'link'));
  if (LS('ma_last')) askConsent() }

// 3. pick your opponent
let DIF = LS('ma_dif') || '';
const level = () => DIF || (DN && stageOf(DN) >= 2 ? 'normal' : 'easy');
function pickFoe() { const s = screen('pick', el('div', 'page')), top = el('div', 'top'), g = el('div', 'foes'); alone(); menu.onclick = null;
  const lv = el('div', 'row'); ['easy', 'normal', 'hard'].forEach(d => { const b = button(d.toUpperCase(), () => { DIF = d; LSset('ma_dif', d); [...lv.children].forEach(x => x.classList.toggle('on', x === b)) }, level() === d ? 'on' : ''); lv.append(b) });
  top.append(button('BACK', home), el('h2', '', 'WHO WILL ' + nameOf(DN) + ' FACE?'), lv); s.append(top, g);
  for (const k in DINO) if (k !== DN.key) { const D = DINO[k], h = (HARD[DN.key] || {})[k], b = button('', () => meet(k, () => begin(k)), 'foe'); b.append(pic(k, 3, 260, 150), el('b', '', D.name), el('small', '', D.cls + ' &middot; ' + D.mass)); if (h != null) b.append(el('em', 'e' + h, ['EASIER', 'EVEN FIGHT', 'HARD'][h])); if (!SEEN.includes(k)) b.append(el('span', 'tag', 'NEW')); g.append(b) }
  s.append(el('small', '', 'Your opponent is the same age as your dinosaur. Weights are for adults and estimated.')) }

// 4. the dinosaur tree: three branches, light to heavy. Research from hunts hatches new species; it can never be bought.
const COST = { cerato: 150, allo: 300, trex: 500, spino: 500, anky: 400, trike: 400 };
// Four or five species in every box (Domas, 23 Dec); the names of the later ones are a proposal, easy to change here:
// 'key' = playable, '?key' = planned, shown as that model's outline, '?' = planned, no model yet.
const TREE = [
  { t: 'HUNTERS', nodes: [['cerato', '?utah', '?', '?'], ['allo', '?', '?', '?'], ['trex', '?giga', '?carcha', '?acro', '?tyranno']] }, // light: Nanotyrannus, Cryolophosaurus; middle: Carnotaurus, Yutyrannus, Maip
  { t: 'RIVER', nodes: [['?', '?', '?', '?'], ['?bary', '?sucho', '?', '?'], ['spino', '?deino', '?', '?']] }, // light: Dilophosaurus, Koolasuchus, Kaprosuchus, Irritator; middle: Sarcosuchus, Ouranosaurus; heavy: Deinocheirus, Lurdusaurus
  { t: 'HORNS AND ARMOUR', nodes: [['?', '?', '?', '?'], ['?stego', '?', '?', '?', '?'], ['anky', 'trike', '?', '?']] }]; // light: Pachycephalosaurus, Zuniceratops, Scelidosaurus, Huayangosaurus; middle: Styracosaurus, Pachyrhinosaurus, Iguanodon, Euoplocephalus; heavy: Therizinosaurus, Edmontosaurus
// open: the lightest playable one of its branch, or next to one you have raised
function isOpen(k) { const rows = TREE.find(b => b.nodes.flat().includes(k)).nodes.map(r => r.filter(x => DINO[x])).filter(r => r.length), i = rows.findIndex(r => r.includes(k)); return i === 0 || [i - 1, i, i + 1].some(j => rows[j] && rows[j].some(x => ALL[x])) }
const canHatch = k => DINO[k] && !ALL[k] && isOpen(k) && RP >= COST[k];
function tree() { const s = screen('tree', el('div', 'page')), top = el('div', 'top'), g = el('div', 'tree'); alone(); menu.onclick = null; top.append(button('BACK', home), el('h2', '', 'DINOSAUR TREE'), el('b', 'tag', 'RESEARCH ' + RP)); s.append(top, el('small', '', 'Hunts earn research. Research hatches a new species. New dinosaurs are different, not stronger, and research is never sold. LATER means it is not in the beta yet.'), g);
  g.append(el('span', 'corner0')); TREE.forEach(b => g.append(el('div', 'hd', b.t)));
  [['LIGHT', 'under 1 t'], ['MIDDLE', '1 to 5 t'], ['HEAVY', 'over 5 t']].forEach(([w, kg], r) => { g.append(el('div', 'wt', w + '<br>' + kg)); TREE.forEach(b => { const cell = el('div', 'cell' + (r === 2 ? ' last' : '') + (b.nodes[r].length > 4 ? ' five' : '')); g.append(cell); b.nodes[r].forEach(k => cell.append(node(k))) }) }) }
function node(k) { if (!DINO[k]) { const b = button('', () => {}, 'node soon'); b.disabled = true; if (k.length > 1) b.append(pic(k.slice(1), 3, 240, 130, '#3d4954')); b.append(el('b', k.length > 1 ? 'q' : 'q0', '?'), el('span', '', 'LATER')); return b }
  const D = DINO[k], own = ALL[k], seen = own || SEEN.includes(k), can = canHatch(k), b = button('', null, 'node ' + (own ? '' : can ? 'can' : 'lock'));
  b.append(pic(k, own ? stageOf(own) : 3, 240, 130, own ? '' : can ? '#8d7a3a' : '#5a6874'), el('b', seen ? '' : 'q', seen ? D.name : '?'));
  if (own) { b.append(el('span', '', nameOf(own) + '<br>' + STAGES[stageOf(own)])); if (own === DN) b.append(el('span', 'tag', 'ACTIVE')); b.onclick = () => { DN = own; save(); home() } }
  else { b.append(el('span', '', can ? 'HATCH FOR ' + COST[k] : isOpen(k) ? RP + ' OF ' + COST[k] + ' RESEARCH' : 'RAISE THE ONE ABOVE FIRST')); b.disabled = !can; b.onclick = () => { RP -= COST[k]; hatchNew(k) } }
  return b }

// 5. Pangaea: the whole island on its own screen
function pangaea() { const s = screen('pangaea', el('div')), t = el('div', 'isl'), lay = el('div'); s.style.cssText = 'position:relative;height:100%;overflow:hidden'; menu.style.background = '#24607c';
  t.append(el('h1', '', 'PANGAEA'), el('p', '', 'The island where every dinosaur lives between hunts. The gold flag marks your land. Tap an animal to see who it is.'), button('BACK', () => { menu.style.background = ''; home() })); s.append(lay, t);
  look(null); let M = null, sel = null, tSel = 0; ready.then(() => { if (!PG || menu.dataset.s !== 'pangaea') return; M = PG.mapScene({ mine: Object.values(ALL).map(d => ({ key: d.key, st: stageOf(d), name: nameOf(d) })) }); menu.style.background = 'none'; const hits = M.labels().others.map((q, i) => { const b = button('', () => { sel = i; tSel = 0 }, 'hit'); b.setAttribute('aria-label', q.t); lay.append(b); return b }), mine = M.labels().mine.map(q => { const l = el('div', 'lab mine', q.t); lay.append(l); return l }), tip = el('div', 'lab'); lay.append(tip);
    const put = (e, q) => { e.style.left = clamp(q.x * 100, 8, 92) + '%'; e.style.top = q.y * 100 + '%' };
    look(t => { paint(M.frame(t)); const L = M.labels(); L.others.forEach((q, i) => put(hits[i], q)); L.mine.forEach((q, i) => put(mine[i], { x: q.x, y: q.y - i * .045 })); if (sel != null && !tSel) tSel = t; const i = sel != null && t - tSel < 5 ? sel : Math.floor(t / 3.2) * 5 % L.others.length, q = L.others[i]; if (sel != null && t - tSel >= 5) sel = null; const h = q.t + (q.by ? '<br>requested by ' + q.by : ''); if (tip.innerHTML !== h) tip.innerHTML = h; put(tip, q) }) }) }

// 6. settings: codes, save code, stats, links
function settings() { const s = screen('settings', el('div', 'page')), top = el('div', 'top'), c = el('div'); alone(); menu.onclick = null; c.style.cssText = 'display:flex;flex-direction:column;gap:14px;max-width:460px;width:100%;margin:0 auto'; top.append(button('BACK', home), el('h2', '', 'SETTINGS')); s.append(top, c); drawCodes(c); drawSave(c); drawFoot(c);
  let sure = 0; const b = button('START OVER', () => { if (!sure++) { b.textContent = 'ERASE ALL DINOSAURS AND RESEARCH? TAP AGAIN'; return } for (const k of ['ma_dino', 'ma_dinos', 'ma_rp', 'ma_seen']) LSset(k, null); location.reload() }, 'link'); c.append(b) }

/* ---------- cards over a picture ---------- */
// first meeting: the discovery card, with the animal next to a person at the same scale
const PERSON = 1.7;
function sizeCard(key, W = 460, H = 190) { const c = el('canvas'); c.width = W * 2; c.height = H * 2; c.style.cssText = 'width:' + W + 'px;background:#1b2630;border-radius:8px'; const g = c.getContext('2d'), L = DINO[key].len[3];
  const draw = () => { const px = Math.min((W * 2 - 150) / L, H * 1.7 / (L * .42 + .6)), w = Math.round(L * px / .926), h = Math.round(w * .62), base = H * 2 - 24, x0 = 110 + (W * 2 - 130 - w) / 2; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#33424e'; g.fillRect(0, base, c.width, 24);
    if (M3) { const p = M3.sidePic(key, 3, w, h), d = p.getContext('2d').getImageData(0, 0, w, h).data; let low = h - 1; for (; low > 0; low--) { let hit = false; for (let x = 0; x < w && !hit; x += 2) hit = d[(low * w + x) * 4 + 3] > 90; if (hit) break } g.drawImage(p, x0, base - low) }
    const m = PERSON * px, x = Math.max(30, x0 - 20 - m * .2); g.fillStyle = '#f2e6c8'; g.beginPath(); g.arc(x, base - m * .92, m * .075, 0, 7); g.fill(); g.fillRect(x - m * .11, base - m * .83, m * .22, m * .37); g.fillRect(x - m * .1, base - m * .47, m * .085, m * .47); g.fillRect(x + m * .015, base - m * .47, m * .085, m * .47); g.fillRect(x - m * .17, base - m * .82, m * .05, m * .36); g.fillRect(x + m * .12, base - m * .82, m * .05, m * .36) };
  draw(); ready.then(draw); return c }
function meet(key, done) { if (SEEN.includes(key)) return done(); SEEN.push(key); save(); audio(); const D = DINO[key], ov = el('div', 'over'), b = el('div', 'box'); ov.id = 'discover'; sfx(() => { tn(500, 1000, .25, .1, 'triangle'); setTimeout(() => sfx(() => tn(750, 1500, .3, .1, 'triangle')), 150) });
  b.append(el('span', 'tag', 'NEW DINOSAUR DISCOVERED'), el('h2', '', D.name), sizeCard(key), el('div', 'facts', '<span>NAME</span><span>' + D.full + '</span><span>LIVED</span><span>' + D.era + '</span><span>WHERE</span><span>' + D.where + '</span><span>SIZE</span><span>about ' + D.len[3] + ' m long, about ' + D.mass + ' (estimates)</span>'), el('p', '', D.fact), button('CONTINUE', () => { ov.remove(); done() }, 'main')); ov.append(b); document.body.append(ov) }

// full-window scenes: hatching and growing. The picture fills the window; the card slides in beside the animal.
function moment(o) { look(null); menu.style.display = 'none'; const ov = el('div', 'over'), cap = el('div', 'cap'), fade = el('div', 'fade'); ov.id = 'moment'; ov.append(cap, fade); document.body.append(ov); window.__moment = o.kind; let F = null, skip = false, shown = 0, t0 = null;
  ov.onclick = e => { if (!e.target.closest('.side')) skip = true };
  const close = () => { ov.remove(); window.__moment = null; menu.style.display = 'block'; o.done() }, ev = {}, once = (k, f) => { if (!ev[k]) { ev[k] = 1; sfx(f) } };
  ready.then(() => { try { if (M3) F = o.scene() } catch (x) { console.warn(x) }
    look(t => { if (t0 == null) t0 = t; t -= t0; if (skip && t < o.len) { t0 -= o.len - t; t = o.len } const k = shown ? clamp((t - shown) / .5, 0, 1) : 0, e = k * k * (3 - 2 * k); if (F) paint(F(t, narrow() ? { x: 0, y: .27 * e } : { x: .17 * e, y: 0 })); o.at(t, once); cap.textContent = o.cap(t); fade.style.opacity = Math.max(0, 1 - t / .5); fade.style.background = '#070a0d'; const f = o.flash && t >= o.flash && t < o.flash + .18; if (f) { fade.style.background = '#fff6dc'; fade.style.opacity = 1 - (t - o.flash) / .18 }
      if (t >= o.len && !shown) { shown = t; const c = el('div', 'side center'); o.card(c, close); ov.append(c) } }) }) }
function hatchMoment() { const k = DN.key, D = DINO[k];
  moment({ kind: 'hatch', len: 5.2, flash: 2.7, scene: () => M3.hatchScene(k, D.eggs), done: () => { home(); meet(k, () => {}) }, cap: t => t > .3 && t < 1.7 ? 'SOMETHING IS MOVING...' : t >= 1.7 && t < 2.6 ? "IT'S HATCHING!" : '',
    at(t, once) { [.9, 1.5, 2.05, 2.4].forEach((c, i) => { if (t > c) once('w' + i, () => { tn(90, 50, .16, .35, 'sine'); tn(1200, 600, .05, .06, 'square') }) }); if (t > 2.7) once('burst', () => { nz(.35, 600, 3200, .6); tn(300, 900, .2, .12, 'triangle') }); if (t > 3.55) once('roar', () => { tn(700, 1500, .12, .14, 'sawtooth'); setTimeout(() => sfx(() => tn(900, 1700, .14, .12, 'sawtooth')), 140) }) },
    card(c, close) { const N = D.names, inp = el('input'), row = el('div', 'row'); inp.maxLength = 12; inp.value = N[Math.floor(Math.random() * N.length)]; inp.style.flex = '3'; inp.setAttribute('aria-label', 'Name'); row.append(inp, button('OTHER', () => { inp.value = N[(N.indexOf(inp.value) + 1) % N.length] }));
      c.append(el('h1', '', 'IT HATCHED!'), el('p', '', D.name + ' HATCHLING<br>ABOUT ' + D.len[0] + ' M LONG'), el('small', '', 'GIVE IT A NAME'), row, el('small', '', 'HOW IT WILL GROW'), growthPath(0), el('small', '', 'One hunt a day grows it, about two weeks to adult. It never dies, and nothing runs down while you are away.'),
        button('START RAISING IT', () => { DN.name = (inp.value || N[0]).toUpperCase().replace(/[^A-Z0-9 .'-]/g, '').trim().slice(0, 12) || N[0]; save(); close() }, 'main')) } }) }
function stageMoment(a, b) { const k = DN.key, D = DINO[k];
  moment({ kind: 'stage', len: 3.6, flash: 2, scene: () => M3.stageScene(k, a, b, D.len[a], D.len[b]), done: home, cap: t => t > .3 && t < 2 ? nameOf(DN) + ' IS GROWING...' : t >= 2 && t < 3.6 ? STAGES[b] + '!' : '',
    at(t, once) { if (t > .8 && t < 2) { const u = t - .8, n = Math.floor(u / Math.max(.06, .32 - u * .22)); once('b' + n, () => tn(n % 2 ? 660 : 440, n % 2 ? 700 : 470, .06, .05, 'square')) } if (t >= 2) once('done', () => { nz(.3, 300, 1600, .4); tn(220, 110, .4, .25, 'sawtooth'); setTimeout(() => sfx(() => tn(500, 1000, .3, .12, 'triangle')), 200) }) },
    card(c, close) { c.append(el('h1', '', STAGES[b]), el('p', '', nameOf(DN) + ' GREW FROM ABOUT ' + D.len[a] + ' M TO ' + D.len[b] + ' M'), growthPath(b), el('p', '', D.grow[b]), el('small', '', b < 3 ? 'NEXT: ' + STAGES[b + 1] + ' IN ' + (STEND[b] + 1 - DN.days.length) + ' HUNT DAYS' : 'FULLY GROWN. Its scars tell the story now.'), button('CONTINUE', close, 'main')) } }) }

/* ---------- the hunt ---------- */
let go = false, CS = null, last = 0; const WALK = { d: 11, s: 3.4 };
const showControls = role => { bite.textContent = role === 'pred' ? 'BITE' : role === 'horn' ? 'GORE' : 'CLUB'; run.textContent = role === 'horn' ? 'CHARGE' : 'RUN' };
function huntSeed(foe) { let h = 0; for (const c of today() + DN.key + foe) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 1 + h % 120 }
// the walk-out happens in the arena itself: the camera follows your dinosaur in, then opens up on the opponent
function begin(foe) { const st = stageOf(DN), [pair, side] = matchup(DN.key, foe), first = !DN.days.includes(today()), d = level(); audio(); look(null); CS = { key: DN.key, foe, pair, side, d }; showControls(DINO[DN.key].role);
  window.__stage = window.__foeStage = st; window.__myName = nameOf(DN); menu.style.display = 'none'; window.__game(pair, first ? huntSeed(foe) : 1 + Math.floor(Math.random() * 120), side, d);
  HUD.getContext('2d').clearRect(0, 0, HUD.width, HUD.height); track('fight_start', { pair, side, dif: d, hunt: 1, stage: st, rematch: Date.now() - (+LS('ma_last') || 0) < 60000 });
  const fight = () => { document.body.classList.add('play'); I.bite = I.dash = I.dashTap = 0; recStart(); go = true }; if (!window.__f3) return fight();
  const ov = el('div', 'over', '<div><h2>' + nameOf(DN) + ' GOES HUNTING</h2><p>AGAINST ' + (st < 3 ? 'A YOUNG ' : '') + DINO[foe].name + '</p></div>'); ov.id = 'trip'; document.body.append(ov); let end = false; const fin = () => { if (end) return; end = true; look(null); ov.remove(); fight() }; ov.onclick = fin;
  look(t => { const u = Math.min(1, t / WALK.s); window.__f3.draw({ walk: { d: WALK.d, u, v: WALK.d / WALK.s }, still: true }); if (u >= 1) fin() }) }
const endText = (how, won, foe) => how === 'RETREAT' || how === 'PREY ESCAPED' ? (won ? foe + ' RETREATED' : 'YOU RETREATED') : how === 'ON CONDITION' ? (won ? 'IN BETTER SHAPE' : foe + ' WAS IN BETTER SHAPE') : how; // how the fight ended, in words
function finish() { go = false; document.body.classList.remove('play'); const G = window.__dbg(), esc = G.how === 'ESCAPED', so = G.how === 'STAND-OFF', won = !esc && !so && G.winner === CS.side, f = v => DINO[v].name; const r = afterHunt(G, won, esc);
  track('fight_end', { how: G.how, won, pair: CS.pair, side: CS.side, dif: CS.d, hunt: 1, t: +G.t.toFixed(1) }); LSset('ma_last', String(Date.now())); recStop('My ' + f(CS.key) + ' ' + (esc ? 'got away from' : so ? 'had a stand-off with' : won ? 'beat' : 'lost to') + ' ' + f(CS.foe) + ' in ' + G.t.toFixed(0) + ' s.');
  window.__stage = null; const s = screen('result', el('div', 'home')); s.style.cssText = 'min-height:100%'; alone({ roar: won }); if (won) setTimeout(() => roarSound(stageOf(DN)), 400);
  const c = el('div', 'side center'), next = () => r.grew ? stageMoment(...r.grew) : home(); s.append(c); c.append(el('span', 'res', esc ? 'YOU GOT AWAY' : so ? 'STAND-OFF' : won ? 'YOU WIN' : 'YOU LOSE')); c.firstChild.style.color = won || esc ? '#e8c440' : '#ef8a63';
  c.append(el('p', '', (esc || so ? 'AGAINST ' + f(CS.foe) : endText(G.how, won, f(CS.foe))) + ' AFTER ' + G.t.toFixed(0) + ' SECONDS'));
  if (!r.counted) c.append(el('p', '', 'You never attacked, so this hunt does not count.')); else { c.append(el('p', '', (r.first ? 'HUNT DAY ' + DN.days.length + ' COUNTED' : 'PRACTICE HUNT') + (r.scar ? '<br>NEW SCAR: ' + r.scar.toUpperCase() : '') + (won || esc || so ? '' : '<br>It will heal. Nothing is lost.')), el('h2', '', '+' + r.rp + ' RESEARCH')); const k = Object.keys(COST).filter(k => canHatch(k)); if (k.length) c.append(el('p', '', 'You can hatch a new dinosaur in the tree.')) }
  const row = el('div', 'row'); if (r.grew) c.append(button(nameOf(DN) + ' IS GROWING', next, 'main')); else { c.append(button('CONTINUE', next, 'main')); row.append(button('REMATCH', () => begin(CS.foe)), button('OTHER OPPONENT', pickFoe)); c.append(row) } c.append(shr) }
function afterHunt(G, won, esc) { const a = G.an[CS.side], st0 = stageOf(DN), first = !DN.days.includes(today()); if (!esc && !G.atk.some(k => k.by === CS.side)) return { counted: false };
  DN.hunts++; if (won) DN.wins++; if (first) DN.days.push(today()); const rp = (first ? 100 : 20) + (won ? first ? 50 : 20 : 0); RP += rp;
  let scar = ''; for (const k in (a.ph || {})) if (a.brk && a.brk[k] || a.ph[k] < 35) { scar = /head|jaw|horn|frill/.test(k) ? 'head' : /leg/.test(k) ? 'leg' : /tail|club/.test(k) ? 'tail' : 'flank'; break } if (scar && DN.scars.length < 8) DN.scars.push(scar); else scar = '';
  save(); const st = stageOf(DN); if (st > st0) track('stage_up', { key: DN.key, stage: st }); return { counted: true, first, rp, scar, grew: st > st0 ? [st0, st] : null } }

/* ---------- founders codes, save code, stats ---------- */
// each code has its own end date: one for day-one followers, others for beta testers who join later
const CODES = { '25u80pwsur6': { g: ['amber'], until: '2027-01-05', last: '4 January 2027' }, '1dfhmr53zsz': { g: ['amber'], until: '2027-03-01', last: '28 February 2027' }, '2agjxmv67pz': { g: ['amber', 'fossil'], until: '2027-03-01', last: '28 February 2027' } };
const SKINS = { '': 'NORMAL', amber: 'AMBER (FOUNDERS)', fossil: 'FOSSIL (BETA)' }; const unl = LSjson('ma_unlock', []);
const hash = (str, seed = 54) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677) } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) };
function drawCodes(c) { if (unl.length) { const cyc = ['', ...unl]; let k = LS('ma_skin') || ''; if (!cyc.includes(k)) k = ''; const b = button('FIGHT SKIN: ' + SKINS[k], () => { k = cyc[(cyc.indexOf(k) + 1) % cyc.length]; window.__setSkin(k); b.textContent = 'FIGHT SKIN: ' + SKINS[k] }); c.append(b) }
  const w = el('div', 'row'), inp = el('input'), msg = el('small'); inp.placeholder = 'FOUNDERS CODE'; inp.style.flex = '2'; w.append(inp, button('UNLOCK', () => { const cd = CODES[hash('ma1:' + inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))]; if (!cd) { msg.textContent = 'That code did not work. Check the spelling.'; return } if (Date.now() >= Date.parse(cd.until + 'T00:00:00Z')) { msg.textContent = 'This code expired on ' + cd.last + '.'; return }
    for (const x of cd.g) if (!unl.includes(x)) unl.push(x); LSset('ma_unlock', JSON.stringify(unl)); window.__setSkin(cd.g[cd.g.length - 1]); msg.textContent = 'UNLOCKED: ' + cd.g.map(x => SKINS[x]).join(' + ') + '. Thanks for being here from day one.' })); c.append(w, msg) }
// save code: copies every ma_* setting into one text code, because iOS Safari can wipe site storage after 7 days without a visit
function saveKeys() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ma_') && k !== 'ma_stats' && k !== 'ma_last') o[k] = localStorage.getItem(k) } return o }
function mkCode() { return 'MA1-' + btoa(unescape(encodeURIComponent(JSON.stringify(saveKeys())))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
function readCode(c) { c = c.trim().replace(/^MA1-/i, '').replace(/-/g, '+').replace(/_/g, '/'); while (c.length % 4) c += '='; const o = JSON.parse(decodeURIComponent(escape(atob(c)))); if (typeof o !== 'object' || !o) throw 0; for (const k in o) if (k.startsWith('ma_') && typeof o[k] === 'string') localStorage.setItem(k, o[k]); return Object.keys(o).length }
window.__save = { mk: mkCode, read: readCode }; // test hook (game/test/smoke.mjs)
function drawSave(c) { const box = el('div'); box.style.cssText = 'display:flex;flex-direction:column;gap:8px'; c.append(box); box.append(button('SAVE CODE', () => { const p = el('small', '', 'Keep this code. Paste it here on any phone or computer to get your progress back.'), t = el('textarea'), row = el('div', 'row'); t.readOnly = true; t.value = mkCode(); t.style.cssText = 'height:80px;font-size:10px;text-transform:none;text-align:left';
  const cp = button('COPY', () => { t.select(); try { navigator.clipboard.writeText(t.value); cp.textContent = 'COPIED' } catch (e) { document.execCommand && document.execCommand('copy') } }), ld = button('LOAD A CODE', () => { t.readOnly = false; t.value = ''; t.placeholder = 'PASTE YOUR CODE'; t.focus(); ld.textContent = 'LOAD'; ld.onclick = () => { try { const n = readCode(t.value); p.textContent = 'Progress loaded (' + n + ' items). Reloading...'; setTimeout(() => location.reload(), 600) } catch (e) { p.textContent = 'That code did not work. Check you copied all of it.' } } }); row.append(cp, ld); box.replaceChildren(p, t, row); t.focus(); t.select() })) }
// fight counting. Counts always stay on the device (ma_stats). They are sent only if the player said YES on the
// ask-once stats prompt; then each event carries a random install id (ma_iid) so D1 return can be measured. No names, no account.
const TRACK_URL = 'https://zlftmhkbaqpatrqkjrck.supabase.co/rest/v1/fight_events', TRACK_KEY = 'sb_publishable_GJstrVVR0S4orVMb7qZbvw_ozXxX-Mn'; // Supabase project mesozoic-arena: insert-only, nobody can read rows with this key
function setConsent(yes) { LSset('ma_consent', yes ? 'yes' : 'no'); if (yes && !LS('ma_iid')) LSset('ma_iid', crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)); if (!yes) LSset('ma_iid', null) }
function track(ev, props) { const s = LSjson('ma_stats', {}); s[ev] = (s[ev] || 0) + 1; if (props && props.how) { s.ends = s.ends || {}; s.ends[props.how] = (s.ends[props.how] || 0) + 1 } if (props && props.rematch) s.rematch = (s.rematch || 0) + 1; LSset('ma_stats', JSON.stringify(s));
  if (TRACK_URL && LS('ma_consent') === 'yes' && !window.__shotMode) { const iid = LS('ma_iid'); try { fetch(TRACK_URL, { method: 'POST', keepalive: true, headers: { apikey: TRACK_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ ev, v: VER, props: Object.assign({}, props || {}, iid ? { iid } : {}) }) }).catch(() => {}) } catch (e) {} } }
window.__stats = () => LSjson('ma_stats', {});
// asked once, after the first hunt (the front screen is only the choice of dinosaur); changeable in the settings
function askConsent() { if (LS('ma_consent') || $('consent')) return; const ov = el('div', 'over'), b = el('div', 'box', '<h2>HELP BALANCE THE GAME</h2><p>Send anonymous stats? Who won, how fights end, which dinosaur. No names, no account. Your device gets one random number so we can see if players come back.</p><a href="privacy.html" target="_blank">WHAT\'S SENT?</a>'), row = el('div', 'row'); ov.id = 'consent'; b.style.maxWidth = '420px';
  for (const [t, y] of [['YES', 1], ['NO', 0]]) row.append(button(t, () => { setConsent(!!y); ov.remove() })); b.append(row); ov.append(b); document.body.append(ov) } // same style for YES and NO (no nudge)
function drawFoot(c) { const box = el('div', 'row'); c.append(box); const draw = () => { const on = LS('ma_consent') === 'yes', iid = LS('ma_iid'), a = (t, h) => { const x = el('a', '', t); x.href = h; x.target = '_blank'; x.rel = 'noopener'; return x }; box.replaceChildren(button('STATS: ' + (on ? 'ON' : 'OFF'), () => { setConsent(!on); draw() }), a('PRIVACY', 'privacy.html'), a('FEEDBACK (INSTAGRAM)', 'https://ig.me/m/jurassic.arena'), el('small', '', 'v' + VER + (on && iid ? ' &middot; STATS CODE ' + iid.slice(0, 8).toUpperCase() : '') + '<br>Prototype. AI-assisted. Project 54.')) }; box.style.cssText = 'align-items:center;gap:14px'; draw() }

/* ---------- share this fight: the middle 9:16 of the window, field and HUD, recorded while you play ---------- */
const shr = el('div'), film = el('canvas'); film.width = 540; film.height = 960; let REC = null, CH = [], CLIP = null;
const MIME = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));
function recStart() { CLIP = null; CH = []; shr.replaceChildren(); if (!MIME) return; try { film.getContext('2d'); REC = new MediaRecorder(film.captureStream(30), { mimeType: MIME, videoBitsPerSecond: 2.5e6 }); REC.ondataavailable = e => { if (e.data && e.data.size) CH.push(e.data) }; REC.start(1000) } catch (e) { REC = null } }
function recStop(label) { if (!REC) return; const r = REC; REC = null; r.onstop = () => { CLIP = new File(CH, 'mesozoic-arena-fight.' + (MIME.includes('mp4') ? 'mp4' : 'webm'), { type: MIME.split(';')[0] });
    const b = button('SHARE THIS FIGHT', async () => { try { if (navigator.canShare && navigator.canShare({ files: [CLIP] })) { await navigator.share({ files: [CLIP], title: 'Mesozoic Arena', text: label + ' Mesozoic Arena' }); return } } catch (e) { if (e && e.name === 'AbortError') return }
      let dl = null; try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null } catch (e) {} if (dl) { try { await dl.save({ filename: CLIP.name, data: CLIP }); b.textContent = 'CLIP SAVED' } catch (e) { b.textContent = e && e.code === 'declined' ? 'SHARE THIS FIGHT' : 'COULD NOT SAVE THE CLIP HERE' } return }
      const a = el('a'); a.href = URL.createObjectURL(CLIP); a.download = CLIP.name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 4000); b.textContent = 'CLIP SAVED' }); shr.replaceChildren(b) }; try { r.stop() } catch (e) {} }
window.__clip = () => CLIP;

/* ---------- controls ---------- */
// thumb direction -> arena direction. The camera turns, so "up" on the stick is always away from the camera.
const SI = { x: 0, y: 0 }, keys = {}; let SIw = 0, id = null, ox = 0, oy = 0; const stick = $('stick'), base = $('base'), knob = $('knob'), RAD = 55;
function steer() { const m = SI.x || SI.y; if (!m && !SIw) return; SIw = m; const f = window.__f3 ? window.__f3.yaw() : -Math.PI / 2, c = Math.cos(f), n = Math.sin(f); I.x = -n * SI.x - c * SI.y; I.y = c * SI.x - n * SI.y } window.__steer = (x, y) => { SI.x = x; SI.y = y; steer() };
stick.addEventListener('pointerdown', e => { audio(); id = e.pointerId; ox = e.clientX; oy = e.clientY; base.style.left = knob.style.left = ox + 'px'; base.style.top = knob.style.top = oy + 'px'; base.style.display = knob.style.display = 'block'; stick.setPointerCapture(id); e.preventDefault() });
stick.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy); if (d > RAD) { dx *= RAD / d; dy *= RAD / d } knob.style.left = ox + dx + 'px'; knob.style.top = oy + dy + 'px'; SI.x = dx / RAD; SI.y = dy / RAD });
const up = e => { if (e.pointerId !== id) return; id = null; SI.x = SI.y = 0; base.style.display = knob.style.display = 'none' }; stick.addEventListener('pointerup', up); stick.addEventListener('pointercancel', up);
bite.addEventListener('pointerdown', e => { I.bite = 1; bite.classList.add('on'); if (navigator.vibrate) navigator.vibrate(15); e.preventDefault() }); bite.addEventListener('pointerup', () => bite.classList.remove('on'));
run.addEventListener('pointerdown', e => { I.dash = 1; I.dashTap = 1; run.classList.add('on'); run.setPointerCapture(e.pointerId); e.preventDefault() }); const ru = () => { I.dash = 0; run.classList.remove('on') }; run.addEventListener('pointerup', ru); run.addEventListener('pointercancel', ru);
addEventListener('keydown', e => { if (!go) return; const k = e.key.toLowerCase(); if (!keys[k] && k === 'shift') I.dashTap = 1; keys[k] = 1; if (e.key === ' ') { I.bite = 1; e.preventDefault() } }); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0 });
function kb() { if (id !== null) return; const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); if (x || y || keys.__k) { const d = Math.hypot(x, y) || 1; SI.x = x / d; SI.y = y / d; keys.__k = x || y ? 1 : 0 } if (keys.shift !== undefined && !run.classList.contains('on')) I.dash = keys.shift ? 1 : 0 }
document.addEventListener('gesturestart', e => e.preventDefault());
requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); if (!go || t - last < 32) return; last = t; kb(); steer(); const over = window.__frame(); if (REC) window.__film(film.getContext('2d')); if (over) finish() });

/* ---------- sound: small WebAudio synth driven by sim events ---------- */
let AC = null, MS = null; const sfx = f => { if (AC) try { f() } catch (x) {} };
function audio() { try { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); MS = AC.createGain(); MS.gain.value = .5; MS.connect(AC.destination) } AC.resume() } catch (e) {} }
function nz(d, f1, f2, g) { const n = AC.createBufferSource(), b = AC.createBuffer(1, Math.max(1, AC.sampleRate * d | 0), AC.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length); n.buffer = b; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (f1 + f2) / 2; bp.Q.value = .8; const v = AC.createGain(); v.gain.value = g; n.connect(bp).connect(v).connect(MS); n.start() }
function tn(f0, f1, d, g, type) { const o = AC.createOscillator(), v = AC.createGain(), t = AC.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v).connect(MS); o.start(); o.stop(t + d) }
window.__onEV = (k, e) => { if (!AC || !go) return;
  if (k === 'crunch') { tn(150, 45, .25, .9); nz(.1, 1500, 7000, .6) } else if (k === 'bite') nz(.05, 2500, 9000, .35); else if (k === 'windup') nz(.25, 300, 2200, .12); else if (k === 'lunge') nz(.1, 800, 5000, .2);
  else if (k === 'roar') tn(140, 60, .9, .25, 'sawtooth'); else if (k === 'impact') { tn(120, 40, .35, 1); nz(.12, 400, 3000, .5) } else if (k === 'swing') tn(260, 90, .28, .15); else if (k === 'thrust') nz(.1, 600, 4000, .25);
  else if (k === 'charge') nz(.35, 300, 2500, .25); else if (k === 'break') { nz(.15, 1000, 8000, .6); tn(900, 300, .12, .2, 'square') } else if (k === 'crack') { nz(.06, 2500, 9000, .9); tn(180, 50, .25, .7); nz(.2, 200, 1200, .4) } else if (k === 'fall') tn(90, 30, .6, .8); else if (k === 'slam') tn(150, 60, .15, .6); else if (k === 'ui') tn(1200, 1600, .1, .12, 'square') };
menu.addEventListener('pointerdown', e => { if (e.target.closest('button')) { audio(); sfx(() => tn(900, 1300, .05, .05, 'square')) } });

/* ---------- go ---------- */
// ?shot=N: store and press screenshots. Starts one of six adult fights straight away: no menu, no prompt, nothing sent.
const SHOT = (location.search.match(/[?&]shot=(\d)/) || [])[1]; window.__shotMode = SHOT != null;
if (SHOT != null) setTimeout(() => { const [me, foe] = [['cerato', 'spino'], ['trike', 'trex'], ['anky', 'allo'], ['trex', 'trike'], ['allo', 'anky'], ['spino', 'cerato']][Math.min(+SHOT, 5)], [pair, side] = matchup(me, foe); CS = { key: me, foe, pair, side, d: 'normal' }; DN = DN || { key: me, born: today(), days: [], hunts: 0, wins: 0, scars: [] }; showControls(DINO[me].role); menu.style.display = 'none'; document.body.classList.add('play'); window.__game(pair, 7, side, 'normal'); go = true }, 50); else home();
})();
