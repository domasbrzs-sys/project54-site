// Mesozoic Arena: everything around the fight. The fight itself (rules, HUD) is in index.html, its 3D picture in fight3d.js.
// Flow: choose a first dinosaur -> it hatches -> home -> pick an opponent -> it walks into the arena -> fight -> result.
// Hunts grow the dinosaur and earn research; research hatches new species in the dinosaur tree. PANGAEA is its own screen.
(() => {
const VER = '0.8.0-beta';
const $ = id => document.getElementById(id), menu = $('menu'), HUD = $('c'), bite = $('bite'), run = $('run'), I = window.__inp;
const el = (tag, cls, html) => { const x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x };
const button = (text, fn, cls) => { const b = el('button', cls, text); b.onclick = fn; return b };
const LS = k => { try { return localStorage.getItem(k) } catch (e) { return null } }, LSset = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) {} };
const LSjson = (k, d) => { try { return JSON.parse(LS(k)) ?? d } catch (e) { return d } };
const today = () => new Date().toLocaleDateString('en-CA'), narrow = () => innerWidth <= innerHeight, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- the animals ---------- */
// len: shown body length in metres per growth stage (estimates; the hatchling values are the least certain)
const DINO = {
  trex: { name: 'T. rex', full: 'Tyrannosaurus rex', role: 'pred', cls: 'Heavy', mass: '8 t', era: 'Late Cretaceous, 68 to 66 million years ago', where: 'North America', line: 'Built to bite. A fast, long-legged juvenile that grows into a bone crusher.', fact: 'Its bite was strong enough to crush bone.',
    len: [1.1, 4.5, 8, 12.3], eggs: ['#c9a57a', '#9a7650', '#5a4028', '#e8cfa8'], names: ['Rusty', 'Scar', 'Bruno', 'Roxy', 'Titan'], grow: ['', 'Longer snout. Still long-legged and quick.', 'The skull deepens and the jaws get massive.', 'Full adult. Deep skull, heavy head.'] },
  trike: { name: 'Triceratops', full: 'Triceratops', role: 'horn', cls: 'Heavy', mass: '8 t', era: 'Late Cretaceous, 68 to 66 million years ago', where: 'North America', line: 'Built to hold its ground. Stub horns that grow long and turn forward.', fact: 'Its horns curved back when it was young and forward when it was grown.',
    len: [.8, 3, 5.5, 8.5], eggs: ['#a7b58f', '#77866a', '#46523a', '#d2dcc0'], names: ['Tank', 'Hornet', 'Dot', 'Brutus', 'Moss'], grow: ['', 'The horns lengthen, still curving back.', 'The frill widens and the horns start to turn forward.', 'Full adult. Forward horns and a broad frill.'] },
  anky: { name: 'Ankylosaurus', full: 'Ankylosaurus magniventris', role: 'club', cls: 'Heavy', mass: '6 t', era: 'Late Cretaceous, 68 to 66 million years ago', where: 'North America', line: 'Built like a fortress. The tail club only grows in over time.', fact: 'The club at the end of its tail was solid bone.',
    len: [.7, 2.5, 4.5, 7], eggs: ['#dccb9c', '#b09a66', '#6e5e38', '#f0e4c0'], names: ['Boulder', 'Pebble', 'Clubby', 'Knox', 'Rocky'], grow: ['', 'The armour plates thicken.', 'A tail club starts to form.', 'Full adult. A heavy club and full armour.'] },
  cerato: { name: 'Ceratosaurus', full: 'Ceratosaurus nasicornis', role: 'pred', cls: 'Light', mass: '0.8 t', era: 'Late Jurassic, about 153 to 148 million years ago', where: 'North America', line: 'Light and quick, with a horn on its nose. Bite, then get out.', fact: 'It shared its world with the larger Allosaurus.',
    len: [.6, 2.2, 4.3, 6.5], eggs: ['#d8a878', '#a87048', '#6a3a22', '#f0d0a8'], names: ['Ember', 'Blade', 'Ziggy', 'Flint', 'Nova'], grow: ['', 'The nose bump becomes a small horn.', 'The horn sharpens and the teeth get long.', 'Full adult. Tall nose horn, blade teeth.'] },
  allo: { name: 'Allosaurus', full: 'Allosaurus fragilis', role: 'pred', cls: 'Middle', mass: '1.7 t', era: 'Late Jurassic, about 155 to 145 million years ago', where: 'North America and Portugal', line: 'A fast slasher with strong arms. It wins by wearing others down.', fact: 'It is one of the best known big hunters: dozens were found in one quarry in Utah.',
    len: [.8, 3, 5.8, 8.5], eggs: ['#cfa08a', '#9c6a58', '#5e362c', '#ecc8b8'], names: ['Ripper', 'Ruby', 'Dash', 'Viper', 'Copper'], grow: ['', 'Longer legs and a longer reach.', 'Small crests rise over the eyes.', 'Full adult. Crested brow and hooked claws.'] },
  spino: { name: 'Spinosaurus', full: 'Spinosaurus aegyptiacus', role: 'pred', cls: 'Heavy', mass: '7.4 t', era: 'Late Cretaceous, about 99 to 94 million years ago', where: 'North Africa', line: 'A river giant with a sail on its back and a snout made for fish.', fact: 'It is the longest meat-eating dinosaur known.',
    len: [1.2, 5, 9.5, 14], eggs: ['#8fb3b0', '#5e8583', '#30504f', '#c4dedb'], names: ['Delta', 'River', 'Fin', 'Nile', 'Storm'], grow: ['', 'The snout stretches and the back ridge rises.', 'The ridge becomes a sail.', 'Full adult. Tall sail and long jaws.'] },
  utah: { name: 'Utahraptor', full: 'Utahraptor ostrommaysi', role: 'pred', cls: 'Light', mass: '0.3 t', era: 'Early Cretaceous, about 139 to 135 million years ago', where: 'North America', line: 'Feathered, light and very quick to turn. It bites often and never stands still.', fact: 'The hooked claw on its second toe was held off the ground when it walked.',
    len: [.5, 2, 4, 6], eggs: ['#8fa9a6', '#5f7f7c', '#2f4a48', '#c8dcd8'], names: ['Talon', 'Sky', 'Jinx', 'Hawk', 'Willow'], grow: ['', 'The down gives way to real feathers.', 'Arm feathers grow long and the toe claw curves.', 'Full adult. Full wings and a sickle claw.'] },
  bary: { name: 'Baryonyx', full: 'Baryonyx walkeri', role: 'pred', cls: 'Middle', mass: '1.7 t', era: 'Early Cretaceous, about 130 to 125 million years ago', where: 'Europe', line: 'A fish hunter with huge thumb claws. They rake while the jaws hold on.', fact: 'Its name means heavy claw. Fish scales were found where its stomach had been.',
    len: [.8, 3, 5.8, 8.5], eggs: ['#a9ac86', '#7c7f58', '#46492e', '#d4d6b4'], names: ['Hook', 'Reed', 'Otter', 'Marsh', 'Kai'], grow: ['', 'The snout stretches out for fishing.', 'The thumb claws get long and strong.', 'Full adult. Long narrow jaws and heavy claws.'] },
  stego: { name: 'Stegosaurus', full: 'Stegosaurus', role: 'club', cls: 'Middle', mass: '3.8 t', era: 'Late Jurassic, about 155 to 150 million years ago', where: 'North America', line: 'Slow in front, dangerous behind. Four tail spikes that leave deep wounds.', fact: 'An Allosaurus tail bone was found with a hole that fits a Stegosaurus spike.',
    len: [.7, 2.5, 4.5, 7], eggs: ['#b9bd7e', '#8b9050', '#545a2c', '#dde0b0'], names: ['Spike', 'Fern', 'Juno', 'Basil', 'Cliff'], grow: ['', 'The back plates start to rise.', 'Taller plates and longer tail spikes.', 'Full adult. Tall plates and four long spikes.'] },
};
const STARTERS = ['trex', 'trike', 'anky'], STAGES = ['Hatchling', 'Juvenile', 'Subadult', 'Adult'], STEND = [3, 7, 13, 1e9]; // hunt days that end each stage
const PITCH = [[900, 1700], [650, 1200], [380, 760], [150, 320]]; // roar pitch per stage
// the arenas are keyed by pair in this order; any two animals can meet
const PAIRS = ['spino-cerato', 'trex-trike', 'allo-anky', 'trex-anky', 'trike-anky', 'allo-cerato', 'trex-allo', 'trex-spino', 'trex-cerato', 'allo-spino', 'allo-trike', 'spino-trike', 'spino-anky', 'cerato-trike', 'cerato-anky',
  'utah-trex', 'utah-trike', 'utah-anky', 'utah-cerato', 'utah-allo', 'utah-spino', 'utah-bary', 'utah-stego', 'bary-trex', 'bary-trike', 'bary-anky', 'bary-cerato', 'bary-allo', 'spino-bary', 'bary-stego', 'trex-stego', 'trike-stego', 'stego-anky', 'cerato-stego', 'allo-stego', 'spino-stego'];
const matchup = (me, foe) => { const p = PAIRS.find(p => p === me + '-' + foe); return p ? [p, 0] : [foe + '-' + me, 1] };
// how hard each opponent is for a scripted player (easy level): 0 easier, 1 even, 2 hard. Measured with `node game/test/bots.mjs 24 matrix`.
const HARD = {
  trex: { trike: 0, anky: 0, cerato: 0, allo: 0, spino: 0, utah: 0, bary: 0, stego: 0 },
  trike: { trex: 0, anky: 1, cerato: 2, allo: 2, spino: 0, utah: 2, bary: 2, stego: 0 },
  anky: { trex: 0, trike: 2, cerato: 1, allo: 0, spino: 0, utah: 2, bary: 0, stego: 2 },
  cerato: { trex: 0, trike: 2, anky: 0, allo: 0, spino: 1, utah: 0, bary: 0, stego: 0 },
  allo: { trex: 0, trike: 2, anky: 0, cerato: 0, spino: 1, utah: 0, bary: 0, stego: 0 },
  spino: { trex: 0, trike: 0, anky: 0, cerato: 0, allo: 0, utah: 0, bary: 0, stego: 0 },
  utah: { trex: 0, trike: 2, anky: 0, cerato: 0, allo: 0, spino: 0, bary: 1, stego: 2 },
  bary: { trex: 1, trike: 2, anky: 0, cerato: 0, allo: 0, spino: 2, utah: 0, stego: 0 },
  stego: { trex: 0, trike: 2, anky: 2, cerato: 1, allo: 0, spino: 1, utah: 2, bary: 0 } }; window.__dino = DINO; window.__matchup = matchup; // test hooks

/* ---------- save: your dinosaurs, research, discoveries ---------- */
// ma_dino = the active dinosaur (as in earlier versions), ma_dinos = all of them by species, ma_rp = research, ma_seen = species you have met
let DN = LSjson('ma_dino', null), ALL = LSjson('ma_dinos', {}), RP = +LS('ma_rp') || 0, SEEN = LSjson('ma_seen', []);
if (DN && !DINO[DN.key]) DN = null;
if (DN) ALL[DN.key] = DN;
const stageOf = d => { const n = d.days.length; return n <= 3 ? 0 : n <= 7 ? 1 : n <= 13 ? 2 : 3 };
// names saved by versions before 0.7 are in capitals
const aOr = t => (/^[aeiou]/i.test(t) ? 'an ' : 'a ') + t;
const nameOf = d => !d.name ? 'Your ' + DINO[d.key].name : d.name === d.name.toUpperCase() ? d.name.toLowerCase().replace(/(^|[ '-])[a-z]/g, m => m.toUpperCase()) : d.name;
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
function startScreen() { const s = screen('start', el('div', 'start', '<div><h1>Choose your first dinosaur</h1><p>It hatches from an egg. You raise it.</p></div>')); world();
  const P = STARTERS.map(key => { const b = button('<b>' + DINO[key].name + '</b><small>' + DINO[key].line + '</small>', () => hatchNew(key), 'pick'); s.append(b); return { key, b } });
  look(t => { const v = window.__f3 && window.__f3.view(); if (!v) return; const n = narrow(), R = n ? [[0, -12], [0, 2], [0, 16]] : [[-14.5, 0], [1.5, 0], [14.5, 0]], sc = n ? Math.min(v.w / 15, v.h / 32) : Math.min(v.w / 44, v.h / 20);
    show(t, { s: sc, cx: .5, cy: n ? .5 : .56, actors: P.map((p, i) => ({ key: p.key, st: 3, len: DINO[p.key].len[3], ...at(...R[i]), h: -YAW * .55, look: Math.sin(t * .6 + i * 2) * .6 })) });
    P.forEach((p, i) => { const g = at(R[i][0], R[i][1] + (n ? 1.6 : 4)), q = window.__f3.place(g.x, 0, g.z); p.b.style.left = (n ? 50 : q.x * 100) + '%'; p.b.style.top = Math.min(q.y * innerHeight, innerHeight - p.b.offsetHeight - 10) + 'px' }) });
  if (!window.__f3) P.forEach((p, i) => { p.b.style.left = narrow() ? '50%' : 20 + i * 30 + '%'; p.b.style.top = narrow() ? 26 + i * 24 + '%' : '50%' }) }

// 2. home: your dinosaur and the three places to go
function growthPath(cur) { const box = el('div', 'path'), D = DINO[DN.key]; for (let s = 0; s < 4; s++) { const w = Math.round(34 + 74 * D.len[s] / D.len[3]), c = pic(DN.key, s, w * 2, Math.round(w * 1.3), s > cur ? '#4a6356' : ''); c.style.width = w + 'px'; const d = el('div', s === cur ? 'now' : ''); d.append(c, el('span', '', STAGES[s])); box.append(d) } return box }
function home() { if (!DN) return startScreen(); const D = DINO[DN.key], st = stageOf(DN), n = DN.days.length, done = DN.days.includes(today()), s = screen('home', el('div', 'home')); s.style.cssText = 'min-height:100%'; alone();
  s.append(el('div', 'corner', 'Mesozoic Arena <small>beta ' + VER.replace('-beta', '') + '</small>')); const c = el('div', 'side'); s.append(c);
  const left = STEND[st] + 1 - n, tit = el('div'); tit.append(el('h1', '', nameOf(DN)), el('p', 'lead', D.name + ', ' + STAGES[st].toLowerCase() + ', about ' + D.len[st] + ' m long')); tit.lastChild.style.marginTop = '8px';
  c.append(tit, growthPath(st), el('div', 'nums', [[DN.hunts, DN.hunts === 1 ? 'hunt' : 'hunts'], [DN.wins, DN.wins === 1 ? 'win' : 'wins'], [DN.scars.length, DN.scars.length === 1 ? 'scar' : 'scars'], [RP, 'research']].map(([v, t]) => '<span><b>' + v + '</b>' + t + '</span>').join('')),
    el('p', '', st < 3 ? 'Becomes a ' + STAGES[st + 1].toLowerCase().replace('adult', st === 2 ? 'full adult' : 'adult') + ' in ' + left + (left === 1 ? ' hunt day.' : ' hunt days.') : 'Fully grown.'),
    button((done ? 'Hunt again' : "Today's hunt") + '<small>' + (done ? 'It already grew today. Practice earns a little research.' : 'Pick an opponent. Counts toward growing up.') + '</small>', pickFoe, 'main'));
  const can = TREE.flatMap(b => b.nodes.flat()).some(k => canHatch(k)), row = el('div', 'row'); row.append(button('Dinosaur tree' + (can ? ' <span class="tag">New</span>' : ''), tree), button('Pangaea', pangaea)); c.append(row, button('Settings', settings, 'link'));
  if (LS('ma_last')) askConsent() }

// 3. pick your opponent
let DIF = LS('ma_dif') || '';
const level = () => DIF || (DN && stageOf(DN) >= 2 ? 'normal' : 'easy');
function pickFoe() { const s = screen('pick', el('div', 'page')), top = el('div', 'top'), g = el('div', 'foes'); look(null);
  const lv = el('div', 'seg'); ['easy', 'normal', 'hard'].forEach(d => { const b = button(d[0].toUpperCase() + d.slice(1), () => { DIF = d; LSset('ma_dif', d); [...lv.children].forEach(x => x.classList.toggle('on', x === b)) }, level() === d ? 'on' : ''); lv.append(b) });
  top.append(button('Back', home), el('h2', '', 'Who will ' + nameOf(DN) + ' face?'), lv); s.append(top, g);
  for (const k in DINO) if (k !== DN.key) { const D = DINO[k], h = (HARD[DN.key] || {})[k], b = button('', () => meet(k, () => begin(k)), 'foe'); b.append(pic(k, 3, 520, 300), el('b', '', D.name), el('small', '', D.cls + ' &middot; ' + D.mass)); if (h != null) b.append(el('em', 'e' + h, ['Easier for you', 'Even fight', 'Hard for you'][h])); if (!SEEN.includes(k)) b.append(el('span', 'tag', 'New')); g.append(b) }
  s.append(el('small', '', 'Your opponent is the same age as your dinosaur. Weights are for adults and estimated.')) }

// 4. the dinosaur tree: three branches, light to heavy. Research from hunts hatches new species; it can never be bought.
const COST = { cerato: 150, utah: 150, bary: 300, stego: 300, allo: 300, trex: 500, spino: 500, anky: 400, trike: 400 };
// Four or five species in every box (Domas, 23 Dec); the names of the later ones were agreed with Domas the same day:
// 'key' = playable, '?key' = planned, shown as that model's outline, '?' = planned, no model yet.
const TREE = [
  { t: 'Hunters', nodes: [['cerato', 'utah', '?', '?'], ['allo', '?', '?', '?'], ['trex', '?giga', '?carcha', '?acro', '?tyranno']] }, // light: Nanotyrannus, Cryolophosaurus; middle: Carnotaurus, Yutyrannus, Maip
  { t: 'River', nodes: [['?', '?', '?', '?'], ['bary', '?sucho', '?', '?'], ['spino', '?deino', '?', '?']] }, // light: Dilophosaurus, Koolasuchus, Kaprosuchus, Irritator; middle: Sarcosuchus, Ouranosaurus; heavy: Deinocheirus, Lurdusaurus
  { t: 'Horns and armour', nodes: [['?', '?', '?', '?'], ['stego', '?', '?', '?', '?'], ['anky', 'trike', '?', '?']] }]; // light: Pachycephalosaurus, Zuniceratops, Scelidosaurus, Huayangosaurus; middle: Styracosaurus, Pachyrhinosaurus, Iguanodon, Euoplocephalus; heavy: Therizinosaurus, Edmontosaurus
// open: the lightest playable one of its branch, or next to one you have raised
function isOpen(k) { const rows = TREE.find(b => b.nodes.flat().includes(k)).nodes.map(r => r.filter(x => DINO[x])).filter(r => r.length), i = rows.findIndex(r => r.includes(k)); return i === 0 || [i - 1, i, i + 1].some(j => rows[j] && rows[j].some(x => ALL[x])) }
const canHatch = k => DINO[k] && !ALL[k] && isOpen(k) && RP >= COST[k];
function tree() { const s = screen('tree', el('div', 'page')), top = el('div', 'top'), g = el('div', 'tree'); look(null); top.append(button('Back', home), el('h2', '', 'Dinosaur tree'), el('div', 'pts', '<b>' + RP + '</b>research')); s.append(top, el('small', '', 'Hunts earn research, and research hatches a new species. New dinosaurs are different, not stronger. Research is never sold. A plain question mark is a species that comes later.'), g);
  g.append(el('span', 'corner0')); TREE.forEach(b => g.append(el('div', 'hd', b.t)));
  [['Light', 'under 1 t'], ['Middle', '1 to 5 t'], ['Heavy', 'over 5 t']].forEach(([w, kg], r) => { g.append(el('div', 'wt', w + '<span>' + kg + '</span>')); TREE.forEach(b => { const cell = el('div', 'cell' + (r === 2 ? ' last' : '') + (b.nodes[r].length > 4 ? ' five' : '')); g.append(cell); b.nodes[r].forEach(k => cell.append(node(k))) }) }) }
function node(k) { if (!DINO[k]) { const b = button('', () => {}, 'node soon'); b.disabled = true; b.title = 'Comes later'; if (k.length > 1) b.append(pic(k.slice(1), 3, 300, 160, '#3f584b')); b.append(el('b', k.length > 1 ? 'q' : 'q0', '?')); return b }
  const D = DINO[k], own = ALL[k], seen = own || SEEN.includes(k), can = canHatch(k), b = button('', null, 'node ' + (own ? 'own' : can ? 'can' : 'lock'));
  b.append(pic(k, own ? stageOf(own) : 3, 300, 160, own ? '' : can ? '#14201a' : '#8ba596'), el('b', seen ? '' : 'q', seen ? D.name : '?'));
  if (own) { b.append(el('span', '', nameOf(own) + '<br>' + STAGES[stageOf(own)].toLowerCase())); if (own === DN) b.append(el('span', 'tag', 'Active')); b.onclick = () => { DN = own; save(); home() } }
  else { b.append(el('span', '', can ? 'Hatch for ' + COST[k] : isOpen(k) ? RP + ' of ' + COST[k] + ' research' : 'Raise the one above first')); b.disabled = !can; b.onclick = () => { RP -= COST[k]; hatchNew(k) } }
  return b }

// 5. Pangaea: the whole island on its own screen
function pangaea() { const s = screen('pangaea', el('div')), t = el('div', 'isl'), lay = el('div'), info = el('div', 'who'); s.style.cssText = 'position:relative;height:100%;overflow:hidden'; menu.style.background = '#13455e';
  let M = null, sel = null; const whole = () => { sel = null; tell() }, back = button('Back', () => { menu.style.background = ''; home() }), all = button('Whole island', whole), next = button('Next animal', () => { const n = M.labels().others.length; visit(sel == null || sel < 0 ? 0 : (sel + 1) % n) }), row = el('div', 'row');
  row.append(next, all, back); t.append(info, row); s.append(lay, t);
  // sel: null = whole island, i = resident i, -1 - i = your own animal i (as in pangaea.js)
  function visit(i) { sel = i; tell() }
  function tell() { all.style.display = sel == null ? 'none' : ''; back.style.display = sel == null ? '' : 'none'; const L = M && sel != null && M.labels(), q = L && (sel < 0 ? L.mine[-1 - sel] : L.others[sel]);
    info.innerHTML = !q ? '<h1>Pangaea</h1><p>The island where every dinosaur lives between hunts. The orange flag marks your land. Tap an animal to visit it.</p>'
      : sel < 0 ? '<h1>' + q.t + '</h1><p>' + DINO[q.key].name + ', ' + STAGES[stageOf(ALL[q.key])].toLowerCase() + '. Lives on your land, next to the nest.</p>'
      : '<h1>' + q.t + '</h1><p>About ' + (q.len < 2 ? q.len.toFixed(1) : Math.round(q.len)) + ' m long as an adult. Its fossils are found in ' + q.from + '.</p>' + (q.by ? '<p>Asked for by ' + q.by + '.</p>' : '') }
  tell(); next.style.display = 'none';
  look(null); ready.then(() => { if (!PG || menu.dataset.s !== 'pangaea') return; M = PG.mapScene({ mine: Object.values(ALL).map(d => ({ key: d.key, st: stageOf(d), name: nameOf(d) })) }); menu.style.background = 'none'; next.style.display = '';
    lay.className = 'sea'; lay.onclick = e => { if (e.target === lay) whole() };
    const spot = (q, i) => { const b = button('', () => visit(i), 'hit'); b.setAttribute('aria-label', q.t); lay.append(b); return b }, L0 = M.labels(), hits = L0.others.map((q, i) => spot(q, i)), own = L0.mine.map((q, i) => spot(q, -1 - i)), mine = L0.mine.map(q => { const l = el('div', 'lab mine', q.t); lay.append(l); return l }), tip = el('div', 'lab'); lay.append(tip);
    const put = (e, q) => { const on = q.x > -.05 && q.x < 1.05 && q.y > -.05 && q.y < 1.1; e.style.display = on ? '' : 'none'; if (on) { e.style.left = clamp(q.x * 100, 8, 92) + '%'; e.style.top = q.y * 100 + '%' } };
    look(t => { paint(M.frame(t, sel)); const L = M.labels(); L.others.forEach((q, i) => put(hits[i], q)); L.mine.forEach((q, i) => { put(own[i], q); put(mine[i], { x: q.x, y: sel == null ? q.y - i * .045 : q.y }) });
      // on the whole island one name at a time; up close the panel says who it is
      tip.style.display = sel == null ? '' : 'none'; if (sel != null) return; const q = L.others[Math.floor(t / 3.2) * 5 % L.others.length]; if (tip.innerHTML !== q.t) tip.innerHTML = q.t; put(tip, q) }) }) }

// 6. settings: codes, save code, stats, links
function settings() { const s = screen('settings', el('div', 'page')), top = el('div', 'top'), c = el('div', 'form'); look(null); top.append(button('Back', home), el('h2', '', 'Settings')); s.append(top, c); drawCodes(c); drawSave(c); drawFoot(c); c.append(button('Test the speed on this device', speed, 'link'));
  let sure = 0; const b = button('Start over', () => { if (!sure++) { b.textContent = 'Erase all dinosaurs and research? Tap again'; return } for (const k of ['ma_dino', 'ma_dinos', 'ma_rp', 'ma_seen']) LSset(k, null); location.reload() }, 'link'); c.append(b) }

// speed test: a fight nobody plays and a flight over Pangaea, drawn as fast as the device can. Nothing is saved or counted.
function speed() { if (go || !window.__f3 || !PG) return; look(null); const [pair, side] = matchup('trex', 'trike'), keep = [window.__stage, window.__foeStage, window.__myName], res = []; window.__stage = window.__foeStage = 3; window.__myName = 'Speed test'; menu.style.display = 'none';
  const run = (name, s, draw, then) => { const d = []; let t0 = 0, tl = 0; requestAnimationFrame(function f(t) { if (!t0) t0 = tl = t; else if (t - t0 > 1500) d.push(t - tl); /* the first moments load skins and shadows */ tl = t; draw((t - t0) / 1000); if (t - t0 < s * 1000) return requestAnimationFrame(f); d.sort((a, b) => a - b); const at = q => d[Math.min(d.length - 1, d.length * q | 0)] || 0; res.push({ name, fps: 1000 / (at(.5) || 1e3), slow: at(.95), n: d.length }); then() }) };
  window.__game(pair, 7, side, 'easy'); run('Fight', 9, () => { if (window.__dbg().over) window.__game(pair, 8, side, 'easy'); window.__frame() }, () => { const fi = window.__f3.info(), size = window.__f3.canvas.width + ' x ' + window.__f3.canvas.height, M = PG.mapScene({ mine: [] }); [window.__stage, window.__foeStage, window.__myName] = keep; stage.style.display = 'none';
    run('Pangaea', 8, t => paint(M.frame(t, t < 4 ? null : 0)), () => { const s = screen('speed', el('div', 'page')), top = el('div', 'top'); let gpu = ''; try { const gl = window.__f3.canvas.getContext('webgl2'); gpu = gl.getParameter(gl.RENDERER) } catch (e) {} top.append(button('Back', home), el('h2', '', 'Speed on this device')); s.append(top, el('p', '', 'The game needs 30 pictures a second to look smooth.'));
      for (const r of res) s.append(el('p', '', '<b>' + r.name + ': ' + Math.round(r.fps) + ' pictures a second</b>, the slowest ones took ' + Math.round(r.slow) + ' ms.')); window.__speed = { res, tier: fi.tier, tris: fi.tris, size, gpu, pan: M.info(), dpr: devicePixelRatio, win: [innerWidth, innerHeight] }; s.append(el('small', '', 'Picture ' + size + ', quality step ' + (fi.tier + 1) + ' of 3, ' + Math.round(fi.tris / 1000) + 'k triangles (Pangaea ' + Math.round(M.info().tris / 1000) + 'k). ' + gpu)) }) }) }

/* ---------- cards over a picture ---------- */
// first meeting: the discovery card, with the animal next to a person at the same scale
const PERSON = 1.7;
function sizeCard(key, W = 600, H = 230) { const c = el('canvas'); c.width = W * 2; c.height = H * 2; c.style.background = '#bfd0c6'; const g = c.getContext('2d'), L = DINO[key].len[3];
  const draw = () => { const px = Math.min((W * 2 - 150) / L, H * 1.7 / (L * .42 + .6)), w = Math.round(L * px / .926), h = Math.round(w * .62), base = H * 2 - 24, x0 = 110 + (W * 2 - 130 - w) / 2; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#8fa684'; g.fillRect(0, base, c.width, 24);
    if (M3) { const p = M3.sidePic(key, 3, w, h), d = p.getContext('2d').getImageData(0, 0, w, h).data; let low = h - 1; for (; low > 0; low--) { let hit = false; for (let x = 0; x < w && !hit; x += 2) hit = d[(low * w + x) * 4 + 3] > 90; if (hit) break } g.drawImage(p, x0, base - low) }
    const m = PERSON * px, x = Math.max(30, x0 - 20 - m * .2); person(g, x, base, m) };
  draw(); ready.then(draw); return c }
// a person standing, m pixels tall, feet at (x, y): one smooth outline
function person(g, x, y, m) { g.save(); g.translate(x, y); g.scale(m, m); g.fillStyle = g.strokeStyle = '#14201a'; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.ellipse(0, -.93, .058, .072, 0, 0, 7); g.fill();
  const limb = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke() }; limb(.05, 0, -.88, 0, -.8); limb(.085, -.045, -.45, -.055, -.24, -.06, -.045); limb(.085, .045, -.45, .06, -.24, .07, -.045); limb(.05, -.06, -.025, -.02, -.025); limb(.05, .07, -.025, .115, -.025); limb(.055, -.1, -.77, -.135, -.6, -.12, -.45); limb(.055, .1, -.77, .14, -.61, .125, -.45);
  g.beginPath(); g.moveTo(-.075, -.83); g.lineTo(.075, -.83); g.quadraticCurveTo(.125, -.81, .115, -.74); g.lineTo(.085, -.6); g.lineTo(.09, -.42); g.lineTo(-.09, -.42); g.lineTo(-.085, -.6); g.lineTo(-.115, -.74); g.quadraticCurveTo(-.125, -.81, -.075, -.83); g.fill(); g.restore() }
function meet(key, done) { if (SEEN.includes(key)) return done(); SEEN.push(key); save(); audio(); const D = DINO[key], ov = el('div', 'over'), b = el('div', 'box'); ov.id = 'discover'; sfx(() => { tn(500, 1000, .25, .1, 'triangle'); setTimeout(() => sfx(() => tn(750, 1500, .3, .1, 'triangle')), 150) });
  b.append(sizeCard(key), el('span', 'tag', 'New dinosaur'), el('h2', '', D.name), el('div', 'facts', '<span>Name</span><span>' + D.full + '</span><span>Lived</span><span>' + D.era + '</span><span>Where</span><span>' + D.where + '</span><span>Size</span><span>about ' + D.len[3] + ' m long, about ' + D.mass + ' (estimates)</span>'), el('p', '', D.fact), button('Continue', () => { ov.remove(); done() }, 'main')); ov.append(b); document.body.append(ov) }

// full-window scenes: hatching and growing. The picture fills the window; the card slides in beside the animal.
function moment(o) { look(null); menu.style.display = 'none'; const ov = el('div', 'over'), cap = el('div', 'cap'), fade = el('div', 'fade'); ov.id = 'moment'; ov.append(cap, fade); document.body.append(ov); window.__moment = o.kind; let F = null, skip = false, shown = 0, t0 = null;
  ov.onclick = e => { if (!e.target.closest('.side')) skip = true };
  const close = () => { ov.remove(); window.__moment = null; menu.style.display = 'block'; o.done() }, ev = {}, once = (k, f) => { if (!ev[k]) { ev[k] = 1; sfx(f) } };
  ready.then(() => { try { if (M3) F = o.scene() } catch (x) { console.warn(x) }
    look(t => { if (t0 == null) t0 = t; t -= t0; if (skip && t < o.len) { t0 -= o.len - t; t = o.len } const k = shown ? clamp((t - shown) / .5, 0, 1) : 0, e = k * k * (3 - 2 * k); if (F) paint(F(t, narrow() ? { x: 0, y: .27 * e } : { x: .17 * e, y: 0 })); o.at(t, once); cap.textContent = o.cap(t); fade.style.opacity = Math.max(0, 1 - t / .5); fade.style.background = '#0c1410'; const f = o.flash && t >= o.flash && t < o.flash + .18; if (f) { fade.style.background = '#fff6dc'; fade.style.opacity = 1 - (t - o.flash) / .18 }
      if (t >= o.len && !shown) { shown = t; const c = el('div', 'side'); o.card(c, close); ov.append(c) } }) }) }
function hatchMoment() { const k = DN.key, D = DINO[k];
  moment({ kind: 'hatch', len: 5.2, flash: 2.7, scene: () => M3.hatchScene(k, D.eggs), done: () => { home(); meet(k, () => {}) }, cap: t => t > .3 && t < 1.7 ? 'Something is moving' : t >= 1.7 && t < 2.6 ? "It's hatching" : '',
    at(t, once) { [.9, 1.5, 2.05, 2.4].forEach((c, i) => { if (t > c) once('w' + i, () => { tn(90, 50, .16, .35, 'sine'); tn(1200, 600, .05, .06, 'square') }) }); if (t > 2.7) once('burst', () => { nz(.35, 600, 3200, .6); tn(300, 900, .2, .12, 'triangle') }); if (t > 3.55) once('roar', () => { tn(700, 1500, .12, .14, 'sawtooth'); setTimeout(() => sfx(() => tn(900, 1700, .14, .12, 'sawtooth')), 140) }) },
    card(c, close) { const N = D.names, inp = el('input'), row = el('div', 'row'); inp.maxLength = 12; inp.value = N[Math.floor(Math.random() * N.length)]; inp.style.flex = '3'; inp.setAttribute('aria-label', 'Name'); row.append(inp, button('Other name', () => { inp.value = N[(N.indexOf(inp.value) + 1) % N.length] }));
      c.append(el('h1', '', 'It hatched'), el('p', 'lead', aOr(D.name).replace('a', 'A') + ' hatchling, about ' + D.len[0] + ' m long. Give it a name.'), row, growthPath(0), el('small', '', 'One hunt a day grows it, about two weeks to adult. It never dies, and nothing runs down while you are away.'),
        button('Start raising it', () => { DN.name = (inp.value || N[0]).replace(/[^A-Za-z0-9 .'-]/g, '').trim().slice(0, 12) || N[0]; save(); close() }, 'main')) } }) }
function stageMoment(a, b) { const k = DN.key, D = DINO[k];
  moment({ kind: 'stage', len: 3.6, flash: 2, scene: () => M3.stageScene(k, a, b, D.len[a], D.len[b]), done: home, cap: t => t > .3 && t < 2 ? nameOf(DN) + ' is growing' : t >= 2 && t < 3.6 ? STAGES[b] : '',
    at(t, once) { if (t > .8 && t < 2) { const u = t - .8, n = Math.floor(u / Math.max(.06, .32 - u * .22)); once('b' + n, () => tn(n % 2 ? 660 : 440, n % 2 ? 700 : 470, .06, .05, 'square')) } if (t >= 2) once('done', () => { nz(.3, 300, 1600, .4); tn(220, 110, .4, .25, 'sawtooth'); setTimeout(() => sfx(() => tn(500, 1000, .3, .12, 'triangle')), 200) }) },
    card(c, close) { c.append(el('h1', '', STAGES[b]), el('p', 'lead', nameOf(DN) + ' grew from about ' + D.len[a] + ' m to ' + D.len[b] + ' m.'), growthPath(b), el('p', '', D.grow[b]), el('small', '', b < 3 ? STAGES[b + 1] + ' in ' + (STEND[b] + 1 - DN.days.length) + ' more hunt days.' : 'Fully grown. Its scars tell the story now.'), button('Continue', close, 'main')) } }) }

/* ---------- the hunt ---------- */
let go = false, CS = null, last = 0; const WALK = { d: 11, s: 3.4 };
const showControls = role => { bite.innerHTML = (role === 'pred' ? 'Bite' : role === 'horn' ? 'Gore' : DN.key === 'stego' ? 'Spikes' : 'Club') + '<small>Space</small>'; run.innerHTML = (role === 'horn' ? 'Charge' : 'Run') + '<small>Shift</small>' };
function huntSeed(foe) { let h = 0; for (const c of today() + DN.key + foe) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 1 + h % 120 }
// the walk-out happens in the arena itself: the camera follows your dinosaur in, then opens up on the opponent
function begin(foe) { const st = stageOf(DN), [pair, side] = matchup(DN.key, foe), first = !DN.days.includes(today()), d = level(); audio(); look(null); CS = { key: DN.key, foe, pair, side, d }; showControls(DINO[DN.key].role);
  window.__stage = window.__foeStage = st; window.__myName = nameOf(DN); menu.style.display = 'none'; window.__game(pair, first ? huntSeed(foe) : 1 + Math.floor(Math.random() * 120), side, d);
  HUD.getContext('2d').clearRect(0, 0, HUD.width, HUD.height); track('fight_start', { pair, side, dif: d, hunt: 1, stage: st, rematch: Date.now() - (+LS('ma_last') || 0) < 60000 });
  const fight = () => { document.body.classList.add('play'); I.bite = I.dash = I.dashTap = 0; recStart(); go = true }; if (!window.__f3) return fight();
  const ov = el('div', 'over', '<div><h2>' + nameOf(DN) + ' goes hunting</h2><p>Against ' + aOr((st < 3 ? 'young ' : '') + DINO[foe].name) + (matchMedia('(hover:hover) and (pointer:fine)').matches ? '. Move with WASD or the arrow keys.' : '') + '</p></div>'); ov.id = 'trip'; document.body.append(ov); let end = false; const fin = () => { if (end) return; end = true; look(null); ov.remove(); fight() }; ov.onclick = fin;
  look(t => { const u = Math.min(1, t / WALK.s); window.__f3.draw({ walk: { d: WALK.d, u, v: WALK.d / WALK.s }, still: true }); if (u >= 1) fin() }) }
const endText = (how, won, foe) => how === 'RETREAT' || how === 'PREY ESCAPED' ? (won ? foe + ' retreated' : 'You retreated') : how === 'ON CONDITION' ? (won ? 'You were in better shape' : foe + ' was in better shape') : ({ KNOCKOUT: 'Knockout', 'BLOOD LOSS': 'Blood loss' })[how] || how; // how the fight ended, in words
function finish() { go = false; document.body.classList.remove('play'); const G = window.__dbg(), esc = G.how === 'ESCAPED', so = G.how === 'STAND-OFF', won = !esc && !so && G.winner === CS.side, f = v => DINO[v].name; const r = afterHunt(G, won, esc);
  track('fight_end', { how: G.how, won, pair: CS.pair, side: CS.side, dif: CS.d, hunt: 1, t: +G.t.toFixed(1) }); LSset('ma_last', String(Date.now())); recStop('My ' + f(CS.key) + ' ' + (esc ? 'got away from' : so ? 'had a stand-off with' : won ? 'beat' : 'lost to') + ' ' + f(CS.foe) + ' in ' + G.t.toFixed(0) + ' s.');
  window.__stage = null; const s = screen('result', el('div', 'home')); s.style.cssText = 'min-height:100%'; alone({ roar: won }); if (won) setTimeout(() => roarSound(stageOf(DN)), 400);
  const c = el('div', 'side'), next = () => r.grew ? stageMoment(...r.grew) : home(); s.append(c); c.append(el('span', 'res', esc ? 'You got away' : so ? 'Stand-off' : won ? 'You win' : 'You lose')); c.firstChild.style.color = won || esc ? '#ff6a13' : '#f3f5f0';
  c.append(el('p', 'lead', (esc || so ? 'Against ' + f(CS.foe) : endText(G.how, won, f(CS.foe))) + ' after ' + G.t.toFixed(0) + ' seconds.'));
  if (!r.counted) c.append(el('p', '', 'You never attacked, so this hunt does not count.')); else { c.append(el('p', '', (r.first ? 'Hunt day ' + DN.days.length + ' counted.' : 'Practice hunt.') + (r.scar ? '<br>New scar on the ' + r.scar + '.' : '') + (won || esc || so ? '' : '<br>It will heal. Nothing is lost.')), el('div', 'gain', '+' + r.rp + ' research')); const k = Object.keys(COST).filter(k => canHatch(k)); if (k.length) c.append(el('p', '', 'You can hatch a new dinosaur in the tree.')) }
  const row = el('div', 'row'); if (r.grew) c.append(button(nameOf(DN) + ' is growing', next, 'main')); else { c.append(button('Continue', next, 'main')); row.append(button('Rematch', () => begin(CS.foe)), button('Other opponent', pickFoe)); c.append(row) } c.append(shr) }
function afterHunt(G, won, esc) { const a = G.an[CS.side], st0 = stageOf(DN), first = !DN.days.includes(today()); if (!esc && !G.atk.some(k => k.by === CS.side)) return { counted: false };
  DN.hunts++; if (won) DN.wins++; if (first) DN.days.push(today()); const rp = (first ? 100 : 20) + (won ? first ? 50 : 20 : 0); RP += rp;
  let scar = ''; for (const k in (a.ph || {})) if (a.brk && a.brk[k] || a.ph[k] < 35) { scar = /head|jaw|horn|frill/.test(k) ? 'head' : /leg/.test(k) ? 'leg' : /tail|club/.test(k) ? 'tail' : 'flank'; break } if (scar && DN.scars.length < 8) DN.scars.push(scar); else scar = '';
  save(); const st = stageOf(DN); if (st > st0) track('stage_up', { key: DN.key, stage: st }); return { counted: true, first, rp, scar, grew: st > st0 ? [st0, st] : null } }

/* ---------- founders codes, save code, stats ---------- */
// each code has its own end date: one for day-one followers, others for beta testers who join later
const CODES = { '25u80pwsur6': { g: ['amber'], until: '2027-01-05', last: '4 January 2027' }, '1dfhmr53zsz': { g: ['amber'], until: '2027-03-01', last: '28 February 2027' }, '2agjxmv67pz': { g: ['amber', 'fossil'], until: '2027-03-01', last: '28 February 2027' } };
const SKINS = { '': 'normal', amber: 'amber (founders)', fossil: 'fossil (beta)' }; const unl = LSjson('ma_unlock', []);
const hash = (str, seed = 54) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677) } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) };
function drawCodes(c) { if (unl.length) { const cyc = ['', ...unl]; let k = LS('ma_skin') || ''; if (!cyc.includes(k)) k = ''; const b = button('Fight skin: ' + SKINS[k], () => { k = cyc[(cyc.indexOf(k) + 1) % cyc.length]; window.__setSkin(k); b.textContent = 'Fight skin: ' + SKINS[k] }); c.append(b) }
  const w = el('div', 'row'), inp = el('input'), msg = el('small'); inp.placeholder = 'Founders code'; inp.style.flex = '2'; w.append(inp, button('Unlock', () => { const cd = CODES[hash('ma1:' + inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))]; if (!cd) { msg.textContent = 'That code did not work. Check the spelling.'; return } if (Date.now() >= Date.parse(cd.until + 'T00:00:00Z')) { msg.textContent = 'This code expired on ' + cd.last + '.'; return }
    for (const x of cd.g) if (!unl.includes(x)) unl.push(x); LSset('ma_unlock', JSON.stringify(unl)); window.__setSkin(cd.g[cd.g.length - 1]); msg.textContent = 'Unlocked: ' + cd.g.map(x => SKINS[x]).join(' + ') + '. Thanks for being here from day one.' })); c.append(w, msg) }
// save code: copies every ma_* setting into one text code, because iOS Safari can wipe site storage after 7 days without a visit
function saveKeys() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ma_') && k !== 'ma_stats' && k !== 'ma_last') o[k] = localStorage.getItem(k) } return o }
function mkCode() { return 'MA1-' + btoa(unescape(encodeURIComponent(JSON.stringify(saveKeys())))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
function readCode(c) { c = c.trim().replace(/^MA1-/i, '').replace(/-/g, '+').replace(/_/g, '/'); while (c.length % 4) c += '='; const o = JSON.parse(decodeURIComponent(escape(atob(c)))); if (typeof o !== 'object' || !o) throw 0; for (const k in o) if (k.startsWith('ma_') && typeof o[k] === 'string') localStorage.setItem(k, o[k]); return Object.keys(o).length }
window.__save = { mk: mkCode, read: readCode }; // test hook (game/test/smoke.mjs)
function drawSave(c) { const box = el('div'); box.style.cssText = 'display:flex;flex-direction:column;gap:8px'; c.append(box); box.append(button('Get a save code', () => { const p = el('small', '', 'Keep this code. Paste it here on any phone or computer to get your progress back.'), t = el('textarea'), row = el('div', 'row'); t.readOnly = true; t.value = mkCode(); 
  const cp = button('Copy', () => { t.select(); try { navigator.clipboard.writeText(t.value); cp.textContent = 'Copied' } catch (e) { document.execCommand && document.execCommand('copy') } }), ld = button('Load a code', () => { t.readOnly = false; t.value = ''; t.placeholder = 'Paste your code'; t.focus(); ld.textContent = 'Load'; ld.onclick = () => { try { const n = readCode(t.value); p.textContent = 'Progress loaded (' + n + ' items). Reloading...'; setTimeout(() => location.reload(), 600) } catch (e) { p.textContent = 'That code did not work. Check you copied all of it.' } } }); row.append(cp, ld); box.replaceChildren(p, t, row); t.focus(); t.select() })) }
// fight counting. Counts always stay on the device (ma_stats). They are sent only if the player said YES on the
// ask-once stats prompt; then each event carries a random install id (ma_iid) so D1 return can be measured. No names, no account.
const TRACK_URL = 'https://zlftmhkbaqpatrqkjrck.supabase.co/rest/v1/fight_events', TRACK_KEY = 'sb_publishable_GJstrVVR0S4orVMb7qZbvw_ozXxX-Mn'; // Supabase project mesozoic-arena: insert-only, nobody can read rows with this key
function setConsent(yes) { LSset('ma_consent', yes ? 'yes' : 'no'); if (yes && !LS('ma_iid')) LSset('ma_iid', crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)); if (!yes) LSset('ma_iid', null) }
function track(ev, props) { const s = LSjson('ma_stats', {}); s[ev] = (s[ev] || 0) + 1; if (props && props.how) { s.ends = s.ends || {}; s.ends[props.how] = (s.ends[props.how] || 0) + 1 } if (props && props.rematch) s.rematch = (s.rematch || 0) + 1; LSset('ma_stats', JSON.stringify(s));
  if (TRACK_URL && LS('ma_consent') === 'yes' && !window.__shotMode) { const iid = LS('ma_iid'); try { fetch(TRACK_URL, { method: 'POST', keepalive: true, headers: { apikey: TRACK_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ ev, v: VER, props: Object.assign({}, props || {}, iid ? { iid } : {}) }) }).catch(() => {}) } catch (e) {} } }
window.__stats = () => LSjson('ma_stats', {});
// asked once, after the first hunt (the front screen is only the choice of dinosaur); changeable in the settings
function askConsent() { if (LS('ma_consent') || $('consent')) return; const ov = el('div', 'over'), b = el('div', 'box', '<h2>Help balance the game</h2><p>Send anonymous stats? Who won, how fights end, which dinosaur. No names, no account. Your device gets one random number so we can see if players come back.</p><a href="privacy.html" target="_blank">What is sent?</a>'), row = el('div', 'row'); ov.id = 'consent'; b.style.maxWidth = '420px';
  for (const [t, y] of [['Yes', 1], ['No', 0]]) row.append(button(t, () => { setConsent(!!y); ov.remove() })); b.append(row); ov.append(b); document.body.append(ov) } // same style for YES and NO (no nudge)
function drawFoot(c) { const box = el('div', 'row'); c.append(box); const draw = () => { const on = LS('ma_consent') === 'yes', iid = LS('ma_iid'), a = (t, h) => { const x = el('a', '', t); x.href = h; x.target = '_blank'; x.rel = 'noopener'; return x }; box.replaceChildren(button('Stats: ' + (on ? 'on' : 'off'), () => { setConsent(!on); draw() }), a('Privacy', 'privacy.html'), a('Feedback on Instagram', 'https://ig.me/m/jurassic.arena'), el('small', '', 'v' + VER + (on && iid ? ' &middot; stats code ' + iid.slice(0, 8).toUpperCase() : '') + '<br>Prototype. AI-assisted. Project 54.')) }; box.style.cssText = 'align-items:center;gap:14px'; draw() }

/* ---------- share this fight: the middle 9:16 of the window, field and HUD, recorded while you play ---------- */
const shr = el('div'), film = el('canvas'); film.width = 540; film.height = 960; let REC = null, CH = [], CLIP = null;
const MIME = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));
function recStart() { CLIP = null; CH = []; shr.replaceChildren(); if (!MIME) return; try { film.getContext('2d'); REC = new MediaRecorder(film.captureStream(30), { mimeType: MIME, videoBitsPerSecond: 2.5e6 }); REC.ondataavailable = e => { if (e.data && e.data.size) CH.push(e.data) }; REC.start(1000) } catch (e) { REC = null } }
function recStop(label) { if (!REC) return; const r = REC; REC = null; r.onstop = () => { CLIP = new File(CH, 'mesozoic-arena-fight.' + (MIME.includes('mp4') ? 'mp4' : 'webm'), { type: MIME.split(';')[0] });
    const b = button('Share this fight', async () => { try { if (navigator.canShare && navigator.canShare({ files: [CLIP] })) { await navigator.share({ files: [CLIP], title: 'Mesozoic Arena', text: label + ' Mesozoic Arena' }); return } } catch (e) { if (e && e.name === 'AbortError') return }
      let dl = null; try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null } catch (e) {} if (dl) { try { await dl.save({ filename: CLIP.name, data: CLIP }); b.textContent = 'Clip saved' } catch (e) { b.textContent = e && e.code === 'declined' ? 'Share this fight' : 'Could not save the clip here' } return }
      const a = el('a'); a.href = URL.createObjectURL(CLIP); a.download = CLIP.name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 4000); b.textContent = 'Clip saved' }); shr.replaceChildren(b) }; try { r.stop() } catch (e) {} }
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
