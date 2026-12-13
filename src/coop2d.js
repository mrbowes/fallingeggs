import { CREATURES } from './creatures.js';

// The Coop, top-down pixel-art version. Everything (tiles, buildings, hatchling sprites) is
// painted in code at 16px-per-tile and drawn at an integer zoom so pixels stay crisp.
// Hatchlings run the same little lives as in the 3D coop: wander, peck, nap, hop, chase,
// swim and chat. The player only moves the camera.

const T = 16;                       // tile size in pixels
const MAP_W = 38, MAP_H = 28;       // tiles
const W = MAP_W * T, H = MAP_H * T;
const YARD = { x0: 4 * T + 6, x1: 33 * T - 6, y0: 6 * T + 4, y1: 24 * T - 4 };
const POND = { x: 25 * T, y: 15.5 * T, rx: 4.2 * T, ry: 3 * T };
const COOP = { x: 5 * T, y: 4 * T, w: 7 * T, h: 6 * T };       // building rect (roof + wall)
const BLOCKS = [
  { x0: COOP.x - 4, x1: COOP.x + COOP.w + 4, y0: COOP.y, y1: COOP.y + COOP.h + 2 },
  { x0: 14 * T, x1: 17 * T, y0: 6 * T, y1: 7.4 * T },            // trough
  { x0: 29 * T, x1: 32.5 * T, y0: 6 * T, y1: 8.2 * T },          // hay bales
];
const INK = '#3b2614';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
function seeded(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hex(n) { return '#' + n.toString(16).padStart(6, '0'); }
function shade(col, k) {
  const n = parseInt(col.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------------- sprites ----------------
// Pixel maps, facing right. Letters are palette keys; '.' is empty. Outlines are added automatically.
const MAPS = {
  chick: ['......BB......', '.....BBBB.....', '....BBBBBB....', '....BBBBEBK...', '....BBBBBBKK..', '....BBBBBB....', '..BBBBBBBBB...',
    '.BBBDDBBBBBB..', '.BBDDDBBBBBB..', '.BBBDDBBBBBB..', '..BBBBBBBBB...', '...BBBBBBB....', '....L...L.....', '...LL..LL.....'],
  duckling: ['..............', '.....BBBB.....', '....BBBBBB....', '....BBBBEB....', '....BBBBBBKKK.', '....BBBBBB....', '..BBBBBBBBB...',
    '.BBBDDBBBHHB..', '.BBDDDBBHHHB..', '.BBBDDBBHHHB..', '..BBBBBBBBB...', '...BBBBBBB....', '....L...L.....', '...LL..LL.....'],
  gosling: ['..............', '.....BBBB.....', '....BBBBBB....', '....BBBBEBK...', '....BBBBBBKK..', '....BBBBBB....', '..BBBBBBBBB...',
    '.BBBDDBBBHHB..', '.BBDDDBBHHHB..', '.BBBDDBBHHHB..', '..BBBBBBBBB...', '...BBBBBBB....', '....L...L.....', '...LL..LL.....'],
  quail: ['.......D......', '.....BDDB.....', '....BDBBDB....', '....BBBBEBK...', '....BBBBBBKK..', '....BBBBBB....', '..BBBBBBBBB...',
    '.BBBDDBBHHHB..', '.BBDDDBBHHHB..', '.BBBDDBBHHHB..', '..BBBBBBBBB...', '...BBBBBBB....', '....L...L.....', '...LL..LL.....'],
  penguin: ['..............', '.....DDDD.....', '....DDDDDD....', '....DDDWEDK...', '....DDWWWDKK..', '....DDWWWD....', '...DDDWWWDD...',
    '..DDDWWWWWDD..', '..DDDWWWWWDD..', '..DDDWWWWWDD..', '...DDWWWWWD...', '....DDDDDD....', '....L...L.....', '...LL..LL.....'],
  owlet: ['...D......D...', '...DD....DD...', '...BBBBBBBB...', '..BWWBBBWWBB..', '..BWEBKBWEBB..', '..BBBBKBBBBB..', '..BBHHHHHBBB..',
    '.BBDHHHHHDBB..', '.BBDHHHHHDBB..', '.BBDHHHHHDBB..', '..BBHHHHHBB...', '...BBBBBBB....', '....L...L.....', '...LL..LL.....'],
  bunny: ['......BD......', '......BD.BD...', '......BDBBD...', '.....BBBBBB...', '....BBBBBEB...', '....BBBBBBBP..', '....BBBBBBB...',
    '..BBBBBBBBB...', '.WBBBBBBBBBB..', '.WBBBBBBBBBB..', '..BBBBBBBBB...', '...BBBBBBBB...', '...BB...BBB...', '..............'],
  dino: ['........BBBB..', '.......BBBBBB.', '......SBBBEBBB', '......SBBBBBBB', '.....SBBBBBB..', '....SBBBBB....', '...SBBBBBBB...',
    '..SBBBHHHBB...', '.BBBBBHHHBB...', 'BBB.BBHHHBB...', 'BB...BBBBB....', '.....B...B....', '.....BB..BB...', '..............'],
  turtle: ['..............', '..............', '..............', '..............', '....SSSSS.....', '...SSDSDSS....', '..SSDSSSDSS...',
    '..SSSSDSSSSBB.', '.SSSSSSSSSSBEB', '.HHHHHHHHHHBBB', '..BB....BB....', '..BB....BB....', '..............', '..............'],
  robo: ['......R.......', '......A.......', '....BBBBBB....', '....BVVVVB....', '....BVGVGB....', '....BBBBBBK...', '....BBBBBB....',
    '...BBBBBBBB...', '..DBBBBBBBBD..', '..DBBBHHBBBD..', '...BBBBBBBB...', '...BBBBBBBB...', '....L....L....', '...LL...LL....'],
  dragon: ['....A....A....', '....AB..AB....', '.....BBBBB....', '....BBBBEBB...', '....BBBBBBBB..', '..D.BBBBBB....', '.DDDBBBBBBB...',
    'DDDBBBHHHBB...', '.DDBBBHHHBBB..', '..BBBBHHHBBB..', 'BBBBBBBBBBB...', 'B....BBBBB....', '.....L...L....', '....LL..LL....'],
  goose: ['........A.A...', '.......BBEBK..', '.......BBBBKK.', '........BB....', '........BB....', '........BB....', '...BBBBBBB....',
    '..BBBBBBBBB...', '.BBDDDBBBBBB..', '.BBDDDDBBBBB..', '..BBDDBBBBB...', '...BBBBBBB....', '....L...L.....', '...LL..LL.....'],
  alien: ['....A....A....', '.....A..A.....', '....BBBBBB....', '...BBBBBBBB...', '..BEBBEBBEBB..', '..BBBBBBBBBB..', '..BBBBDDBBBB..',
    '...BBBBBBBB...', '....BBBBBB....', '...BBBBBBBB...', '...BBBBBBBB...', '....BBBBBB....', '....L....L....', '..............'],
  hen: ['..........RR......', '.........RRRR.....', '........BBBBBB....', '.......BBBBBEBK...', '.......BBBBBBBKK..', '........BBBBBR....',
    '.DD.....BBBBBR....', 'DDDD...BBBBBB.....', '.DDDBBBBBBBBBB....', '..DBBBBBBBBBBBB...', '..BBBBBDDDDBBBB...', '..BBBBDDDDDBBBB...',
    '..BBBBBDDDBBBBB...', '...BBBBBBBBBBB....', '....BBBBBBBBB.....', '.......L...L......', '......LL..LL......'],
};
const PAL = {
  chick: { B: '#ffd93b', D: '#f0b820', K: '#ff8a1e', L: '#ff8a1e' },
  duckling: { B: '#fff07a', D: '#e8d45a', H: '#fff8c0', K: '#ff9a2e', L: '#ff9a2e' },
  gosling: { B: '#a8b3a0', D: '#8a9488', H: '#d8dccf', K: '#3a3a3a', L: '#3a3a3a' },
  quail: { B: '#c9925a', D: '#5b3a1d', H: '#f0d3a8', K: '#4a3020', L: '#e9b27a' },
  penguin: { D: '#2b3245', W: '#f7f7f2', K: '#ffa21e', L: '#ffa21e', main: 'D' },
  owlet: { B: '#9b7653', D: '#7c5c3f', W: '#f6efe2', H: '#e8d4b4', K: '#ffb43c', L: '#ffb43c' },
  bunny: { B: '#7a4a2c', D: '#5a3420', W: '#fff0e0', P: '#ff8fa3' },
  dino: { B: '#6ccf5f', H: '#c9f0a0', S: '#ff8a3d' },
  turtle: { S: '#5e8f3a', D: '#3f6f2a', H: '#e7d48a', B: '#8fd47a', main: 'S' },
  robo: { B: '#b9c3cf', D: '#8893a2', V: '#1b2433', G: '#55ffcc', R: '#ff4b4b', A: '#5d6875', H: '#dfe6ee', K: '#ffb000', L: '#5d6875' },
  dragon: { B: '#e8493f', D: '#b3262a', H: '#ffc56b', A: '#fff0d0', L: '#e8493f' },
  goose: { B: '#ffcf33', D: '#e8a800', K: '#ff7a1e', L: '#ff7a1e', A: '#fff1a0' },
  alien: { B: '#9cff6b', D: '#2a7a1a', A: '#ff5ccf', L: '#9cff6b' },
  hen: { B: '#fbf6ec', D: '#e3dccd', R: '#e8302f', K: '#ffa21e', L: '#ffa21e' },
};
const SHINY = { chick: 0x9fe4ff, duckling: 0xffa3d8, gosling: 0xf4e6ff, quail: 0x8fd6c0, penguin: 0x5a2b7a, owlet: 0xf5f5f5,
  bunny: 0xf7f0e8, dino: 0x6f8cff, turtle: 0xffb3d1, robo: 0xffd34d, dragon: 0x3b3b5e, goose: 0xe8f4ff, alien: 0xc58bff };

const spriteCache = new Map();
// pose: 'stand' | 'step' | 'peck' | 'nap'
function sprite(id, shiny, pose) {
  const key = `${id}:${shiny}:${pose}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  let rows = MAPS[id].slice();
  const pal = { E: '#1d1208', W: '#ffffff', ...PAL[id] };
  if (shiny) {
    const m = pal.main ?? 'B', c = hex(SHINY[id]);
    pal[m] = c; if (m === 'B') pal.D = shade(c, 0.82);
  }
  const h = rows.length, w = rows[0].length;
  if (pose === 'step') { // shuffle the feet
    rows = rows.map((r, i) => (i >= h - 2 ? r.slice(1) + '.' : r));
  }
  if (pose === 'nap') rows = rows.map((r) => r.replace(/E/g, 'C'));
  pal.C = shade(pal[pal.main ?? 'B'], 0.6);
  // paint with a 1px outline margin
  const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d');
  const filled = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] !== '.';
  let off = rows;
  if (pose === 'peck') { // head dips: shift the top half down 2 and right 1
    off = rows.map((r, y) => {
      if (y >= h - 2) return r;
      const src = y - 2;
      if (src < 0) return '.'.repeat(w);
      const sr = rows[src];
      return y < h * 0.55 + 2 ? ('.' + sr).slice(0, w) : r;
    });
  }
  const isF = (x, y) => y >= 0 && y < h && x >= 0 && x < w && off[y][x] !== '.';
  g.fillStyle = INK;
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (isF(x, y)) continue;
    if (isF(x - 1, y) || isF(x + 1, y) || isF(x, y - 1) || isF(x, y + 1)) g.fillRect(x + 1, y + 1, 1, 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = off[y][x];
    if (k === '.') continue;
    g.fillStyle = pal[k] ?? '#ff00ff';
    g.fillRect(x + 1, y + 1, 1, 1);
  }
  if (pose === 'nap') { g.fillStyle = INK; } // closed eyes already darkened
  void filled;
  // mirrored copy for facing left
  const m = document.createElement('canvas'); m.width = c.width; m.height = c.height;
  const mg = m.getContext('2d'); mg.translate(c.width, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0);
  const out = { R: c, L: m, w: c.width, h: c.height };
  spriteCache.set(key, out);
  return out;
}

// ---------------- the world art ----------------
function inPond(x, y, pad = 0) { const dx = (x - POND.x) / (POND.rx + pad), dy = (y - POND.y) / (POND.ry + pad); return dx * dx + dy * dy < 1; }
function inBlock(x, y, pad = 3) { return BLOCKS.some((b) => x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad); }

function paintGround() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const r = seeded(11);
  // grass
  g.fillStyle = '#6cbf4f'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 22; i++) {
    g.fillStyle = pick2(r, ['#5eb045', '#7acb5a', '#58a83f', '#86d362']);
    const x = (r() * W) | 0, y = (r() * H) | 0;
    g.fillRect(x, y, 1, 2);
  }
  for (let i = 0; i < 260; i++) { // grass tufts
    const x = (r() * W) | 0, y = (r() * H) | 0;
    g.fillStyle = '#4f9a38'; g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillRect(x + 1, y - 1, 1, 3);
  }
  // dirt path from the gate to the coop door
  const path = (x, y, w, h) => {
    g.fillStyle = '#c9a36a'; g.fillRect(x, y, w, h);
    for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = pick2(r, ['#b98f58', '#d8b47c', '#a8814c']); g.fillRect(x + ((r() * w) | 0), y + ((r() * h) | 0), 1, 1); }
    g.fillStyle = '#b08a55'; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1);
  };
  path(9.5 * T, 10 * T, 2 * T, 18 * T);
  path(9.5 * T, 21 * T, 8.5 * T, 2 * T);
  // crop patch
  const cx = 18 * T, cy = 18 * T, cw = 6 * T, ch = 5 * T;
  g.fillStyle = '#7a5230'; g.fillRect(cx, cy, cw, ch);
  for (let y = 0; y < ch; y += 8) { g.fillStyle = '#8c6038'; g.fillRect(cx, cy + y, cw, 4); g.fillStyle = '#5f3e22'; g.fillRect(cx, cy + y + 4, cw, 1); }
  for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
    const px = cx + x * T + 8, py = cy + y * T + 6;
    if ((x + y) % 3 === 0) { // pumpkin
      g.fillStyle = INK; g.fillRect(px - 4, py - 2, 9, 7);
      g.fillStyle = '#f08a24'; g.fillRect(px - 3, py - 1, 7, 5); g.fillStyle = '#d06a14'; g.fillRect(px, py - 1, 1, 5);
      g.fillStyle = '#4f9a38'; g.fillRect(px, py - 4, 1, 3);
    } else { // sprout
      g.fillStyle = '#4f9a38'; g.fillRect(px, py - 2, 1, 4); g.fillRect(px - 2, py - 2, 2, 1); g.fillRect(px + 1, py - 3, 2, 1);
      g.fillStyle = '#86d362'; g.fillRect(px - 2, py - 3, 1, 1); g.fillRect(px + 2, py - 4, 1, 1);
    }
  }
  // pond: sand ring, water, darker edge
  const ell = (rx, ry, col) => { g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const half = Math.round(rx * Math.sqrt(1 - (y / ry) ** 2)); g.fillRect(POND.x - half, POND.y + y, half * 2, 1); } };
  ell(POND.rx + 7, POND.ry + 6, '#e9d29a');
  ell(POND.rx + 2, POND.ry + 2, '#3a86c8');
  ell(POND.rx, POND.ry, '#4fa8e8');
  for (let i = 0; i < 16; i++) { // rocks round the edge
    const a = r() * Math.PI * 2, x = POND.x + Math.cos(a) * (POND.rx + 5), y = POND.y + Math.sin(a) * (POND.ry + 4);
    g.fillStyle = INK; g.fillRect(x - 3, y - 2, 7, 5); g.fillStyle = '#a4a0b8'; g.fillRect(x - 2, y - 1, 5, 3); g.fillStyle = '#c8c4da'; g.fillRect(x - 2, y - 1, 2, 1);
  }
  // flowers
  for (let i = 0; i < 220; i++) {
    const x = (r() * W) | 0, y = (r() * H) | 0;
    if (inPond(x, y, 10) || (x > 9.5 * T - 4 && x < 11.5 * T + 4 && y > 10 * T) || (x > cx - 4 && x < cx + cw + 4 && y > cy - 4 && y < cy + ch + 4)) continue;
    const col = pick2(r, ['#ff6b9d', '#ffd84a', '#ffffff', '#a98bff', '#ff9a3d']);
    g.fillStyle = col; g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y + 1, 1, 1); g.fillRect(x + 1, y + 1, 1, 1); g.fillRect(x, y + 2, 1, 1);
    g.fillStyle = '#ffe066'; g.fillRect(x, y + 1, 1, 1);
  }
  return c;
}
function pick2(r, a) { return a[(r() * a.length) | 0]; }

function waterFrames() {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const r = seeded(100 + f);
    for (let i = 0; i < 46; i++) {
      const x = POND.x + (r() - 0.5) * POND.rx * 1.8, y = POND.y + (r() - 0.5) * POND.ry * 1.8;
      if (!inPond(x, y, -4) || !inPond(x + 6, y, -4)) continue;
      g.fillStyle = r() < 0.5 ? '#8fd0ff' : '#bfe6ff';
      g.fillRect(x | 0, y | 0, 3 + ((r() * 4) | 0), 1);
    }
    // lily pads (stay put)
    const lr = seeded(77);
    for (let i = 0; i < 5; i++) {
      const x = POND.x + (lr() - 0.5) * POND.rx * 1.2, y = POND.y + (lr() - 0.5) * POND.ry * 1.1;
      g.fillStyle = INK; g.fillRect(x - 4, y - 3, 9, 7);
      g.fillStyle = '#3ea845'; g.fillRect(x - 3, y - 2, 7, 5); g.fillStyle = '#4fbf55'; g.fillRect(x - 3, y - 2, 3, 2);
      g.fillStyle = '#4fa8e8'; g.fillRect(x, y - 2, 1, 2);
      if (i % 2) { g.fillStyle = '#ff9ccf'; g.fillRect(x + 1, y, 2, 2); g.fillStyle = '#fff'; g.fillRect(x + 1, y, 1, 1); }
    }
    frames.push(c);
  }
  return frames;
}

// Tall things (drawn y-sorted with the animals): each has a base y and a draw function.
function makeProps() {
  const props = [];
  const r = seeded(5);
  // fence
  const fx0 = 4 * T, fx1 = 33 * T, fy0 = 6 * T, fy1 = 24 * T;
  const gate = [9.5 * T - 2, 11.5 * T + 2];
  const post = (g, x, y) => { g.fillStyle = INK; g.fillRect(x - 2, y - 12, 5, 13); g.fillStyle = '#c98b55'; g.fillRect(x - 1, y - 11, 3, 11); g.fillStyle = '#e0a874'; g.fillRect(x - 1, y - 11, 1, 10); };
  const railH = (g, x0, x1, y) => {
    for (const yy of [y - 9, y - 4]) { g.fillStyle = INK; g.fillRect(x0, yy - 1, x1 - x0, 4); g.fillStyle = '#a86e3e'; g.fillRect(x0, yy, x1 - x0, 2); g.fillStyle = '#c98b55'; g.fillRect(x0, yy, x1 - x0, 1); }
  };
  // top and bottom fences as one prop each (bottom split by the gate)
  props.push({ y: fy0, draw(g) { railH(g, fx0, fx1, fy0); for (let x = fx0; x <= fx1; x += T) post(g, x, fy0); } });
  props.push({ y: fy1, draw(g) {
    railH(g, fx0, gate[0], fy1); railH(g, gate[1], fx1, fy1);
    for (let x = fx0; x <= fx1; x += T) if (x < gate[0] || x > gate[1]) post(g, x, fy1);
    post(g, gate[0], fy1); post(g, gate[1], fy1);
  } });
  for (let y = fy0 + T; y < fy1; y += T) for (const x of [fx0, fx1]) {
    props.push({ y, draw(g) {
      g.fillStyle = INK; g.fillRect(x - 2, y - T - 4, 5, T + 1); g.fillStyle = '#a86e3e'; g.fillRect(x - 1, y - T - 3, 3, T);
      post(g, x, y);
    } });
  }
  // coop building: roof + front wall, 3/4 view
  props.push({ y: COOP.y + COOP.h, draw(g) {
    const { x, y, w, h } = COOP, wallH = 34, roofH = h - wallH;
    g.fillStyle = 'rgba(40,60,20,.28)'; g.fillRect(x + 4, y + h - 2, w, 6);
    // wall
    g.fillStyle = INK; g.fillRect(x - 1, y + roofH - 4, w + 2, wallH + 5);
    g.fillStyle = '#c8493f'; g.fillRect(x, y + roofH - 3, w, wallH + 3);
    for (let px = x + 5; px < x + w; px += 6) { g.fillStyle = '#b13c33'; g.fillRect(px, y + roofH - 3, 1, wallH + 3); }
    g.fillStyle = '#fff6e0'; g.fillRect(x, y + roofH - 3, 3, wallH + 3); g.fillRect(x + w - 3, y + roofH - 3, 3, wallH + 3); g.fillRect(x, y + h - 3, w, 3);
    // door + ramp
    const dx = x + w - 34, dy = y + roofH + 8;
    g.fillStyle = INK; g.fillRect(dx - 1, dy - 1, 18, wallH - 7); g.fillStyle = '#4a2c18'; g.fillRect(dx, dy, 16, wallH - 9);
    g.fillStyle = '#6b4124'; g.fillRect(dx + 2, dy + 2, 12, 2);
    g.fillStyle = INK; g.fillRect(dx - 1, y + h - 1, 18, 9); g.fillStyle = '#c98b55'; g.fillRect(dx, y + h, 16, 7);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#a86e3e'; g.fillRect(dx, y + h + 1 + i * 2, 16, 1); }
    // round window
    const wx = x + 22, wy = y + roofH + 12;
    g.fillStyle = INK; g.fillRect(wx - 6, wy - 5, 13, 11); g.fillStyle = '#fff6e0'; g.fillRect(wx - 5, wy - 4, 11, 9);
    g.fillStyle = '#ffe680'; g.fillRect(wx - 4, wy - 3, 9, 7); g.fillStyle = '#fff6e0'; g.fillRect(wx, wy - 3, 1, 7); g.fillRect(wx - 4, wy, 9, 1);
    // roof shingles
    g.fillStyle = INK; g.fillRect(x - 5, y - 1, w + 10, roofH + 1);
    for (let row = 0; row < roofH / 5; row++) {
      const yy = y + row * 5;
      g.fillStyle = row % 2 ? '#8a4a2a' : '#7a3f22'; g.fillRect(x - 4, yy, w + 8, 5);
      g.fillStyle = '#5f2f18';
      for (let px = x - 4 + (row % 2) * 4; px < x + w + 4; px += 8) g.fillRect(px, yy + 4, 6, 1);
    }
    g.fillStyle = '#a8603a'; g.fillRect(x - 4, y, w + 8, 2);
    // sign
    g.fillStyle = INK; g.fillRect(x + w / 2 - 22, y + roofH - 14, 44, 12);
    g.fillStyle = '#fff6e0'; g.fillRect(x + w / 2 - 21, y + roofH - 13, 42, 10);
    g.fillStyle = INK; g.font = '7px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('COOP', x + w / 2, y + roofH - 7);
  } });
  // trough
  props.push({ y: 7.4 * T, draw(g) {
    const x = 14 * T, y = 6 * T + 2;
    g.fillStyle = INK; g.fillRect(x - 1, y - 1, 3 * T + 2, 20);
    g.fillStyle = '#a86e3e'; g.fillRect(x, y, 3 * T, 18); g.fillStyle = '#c98b55'; g.fillRect(x, y, 3 * T, 4);
    g.fillStyle = '#e8c04f'; g.fillRect(x + 3, y + 4, 3 * T - 6, 6); g.fillStyle = '#f5d670'; g.fillRect(x + 6, y + 5, 8, 2); g.fillRect(x + 22, y + 6, 10, 2);
  } });
  // hay bales
  for (const [bx, by] of [[29.2 * T, 7 * T], [31 * T, 7 * T], [30.1 * T, 6.1 * T], [30.4 * T, 8.2 * T]]) {
    props.push({ y: by + 8, draw(g) {
      g.fillStyle = INK; g.fillRect(bx - 1, by - 1, 26, 18);
      g.fillStyle = '#e8c04f'; g.fillRect(bx, by, 24, 16); g.fillStyle = '#f5d670'; g.fillRect(bx, by, 24, 4);
      g.fillStyle = '#c99a2c'; g.fillRect(bx + 7, by, 2, 16); g.fillRect(bx + 16, by, 2, 16);
      g.fillStyle = '#d6aa3c'; for (let i = 0; i < 10; i++) g.fillRect(bx + ((i * 7) % 22), by + 6 + ((i * 5) % 9), 2, 1);
    } });
  }
  // trees round the outside
  const tree = (tx, ty, s, blossom) => ({ y: ty, draw(g) {
    const cr = 14 * s;
    g.fillStyle = 'rgba(30,60,20,.3)'; g.beginPath(); g.ellipse(tx + 3, ty + 1, cr * 0.9, cr * 0.35, 0, 0, 7); g.fill();
    g.fillStyle = INK; g.fillRect(tx - 4, ty - 14, 9, 15); g.fillStyle = '#7a4a2c'; g.fillRect(tx - 3, ty - 13, 7, 13); g.fillStyle = '#946038'; g.fillRect(tx - 3, ty - 13, 2, 13);
    const cy = ty - 14 - cr * 0.8;
    const blob = (x, y, rr, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); };
    const [dark, mid, lite] = blossom ? ['#d0668f', '#f29cc0', '#ffd0e4'] : ['#2f7d35', '#43a047', '#66c35a'];
    blob(tx, cy, cr + 1.5, INK);
    blob(tx - cr * 0.55, cy + cr * 0.15, cr * 0.62 + 1.5, INK); blob(tx + cr * 0.55, cy + cr * 0.15, cr * 0.62 + 1.5, INK);
    blob(tx, cy, cr, dark);
    blob(tx - cr * 0.55, cy + cr * 0.15, cr * 0.62, dark); blob(tx + cr * 0.55, cy + cr * 0.15, cr * 0.62, dark);
    blob(tx - 2, cy - 2, cr * 0.75, mid); blob(tx - cr * 0.35, cy - cr * 0.35, cr * 0.35, lite);
    if (!blossom) { g.fillStyle = '#e8302f'; g.fillRect(tx + 4, cy + 2, 2, 2); g.fillRect(tx - 6, cy + 6, 2, 2); }
  } });
  const spots = [];
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = 2 * T + r() * (H - 2 * T);
    if (x > fx0 - 20 && x < fx1 + 20 && y > fy0 - 30 && y < fy1 + 26) continue;
    if (spots.some(([a, b]) => Math.hypot(a - x, b - y) < 30)) continue;
    spots.push([x, y]); props.push(tree(x, y, 0.9 + r() * 0.5, r() < 0.3));
  }
  // a couple of trees inside the yard for shade
  props.push(tree(13 * T, 15 * T, 1.1, false));
  props.push(tree(30 * T, 21.5 * T, 1.0, true));
  BLOCKS.push({ x0: 13 * T - 7, x1: 13 * T + 7, y0: 15 * T - 6, y1: 15 * T + 2 }, { x0: 30 * T - 7, x1: 30 * T + 7, y0: 21.5 * T - 6, y1: 21.5 * T + 2 });
  return props;
}

// ---------------- speech ----------------
const SAYS = {
  hen: ['bawk', 'bok bok', 'cluck'], chick: ['peep!', 'peep peep', 'cheep?'], duckling: ['quack!', 'wak?'], gosling: ['honk?', 'hnk'],
  quail: ['pip!'], penguin: ['noot', 'noot!'], owlet: ['hoo?', 'hoo hoo'], bunny: ['...', 'boing'], dino: ['rawr!', 'RAWR'], turtle: ['...', 'hi'],
  robo: ['BEEP', 'BOOP'], dragon: ['fwoosh', '*puff*'], goose: ['HONK', 'HONK!!'], alien: ['bleep?', 'take me to your hen'],
};
const CHAT = ['!', '?!', '<3', 'hehe', 'wow', 'no way', 'same', 'lol'];

// ---------------- critters ----------------
const SPEED = { hen: 15, chick: 18, duckling: 16, gosling: 16, quail: 21, penguin: 12, owlet: 15, bunny: 23, dino: 21, turtle: 7, robo: 16, dragon: 19, goose: 16, alien: 18 };
const WATER = new Set(['duckling', 'gosling', 'penguin', 'goose', 'turtle']);

function yardPoint() {
  for (let i = 0; i < 50; i++) {
    const x = rand(YARD.x0, YARD.x1), y = rand(YARD.y0, YARD.y1);
    if (!inBlock(x, y, 6) && !inPond(x, y, 8)) return { x, y };
  }
  return { x: 15 * T, y: 18 * T };
}
function pondPoint() { const a = rand(0, Math.PI * 2), k = rand(0, 0.7); return { x: POND.x + Math.cos(a) * POND.rx * k, y: POND.y + Math.sin(a) * POND.ry * k }; }
function segHitsPond(ax, ay, bx, by) {
  for (let t = 0; t <= 1; t += 0.1) if (inPond(ax + (bx - ax) * t, ay + (by - ay) * t, 6)) return true;
  return false;
}

class Critter {
  constructor(coop, id, shiny) {
    Object.assign(this, { coop, id, shiny });
    const p = yardPoint(); this.x = p.x; this.y = p.y;
    this.face = Math.random() < 0.5 ? 'L' : 'R';
    this.speed = (SPEED[id] ?? 16) * rand(0.85, 1.15);
    this.state = 'idle'; this.t = rand(0.3, 2); this.phase = rand(0, 10);
    this.say = null; this.sayT = 0; this.hop = 0; this.other = null;
  }
  talk(text, time = 1.6) { this.say = text; this.sayT = time; this.coop.chirp(this); }
  set(s, t) { this.state = s; this.t = t; }
  next() {
    const others = this.coop.critters.filter((c) => c !== this && ['idle', 'wander', 'peck'].includes(c.state));
    const near = others.filter((c) => Math.hypot(c.x - this.x, c.y - this.y) < 6 * T);
    const opts = [['wander', 40], ['peck', 18], ['nap', 6], ['hop', 6], ['splash', WATER.has(this.id) ? 22 : 5], ['chase', others.length ? 9 : 0], ['chat', near.length ? 14 : 0]];
    let r = Math.random() * opts.reduce((a, b) => a + b[1], 0), choice = 'wander';
    for (const [k, v] of opts) if ((r -= v) <= 0) { choice = k; break; }
    if (choice === 'wander') { this.set('wander', 14); for (let i = 0; i < 10; i++) { this.target = yardPoint(); if (!segHitsPond(this.x, this.y, this.target.x, this.target.y)) break; } }
    else if (choice === 'peck') this.set('peck', rand(1.5, 3.5));
    else if (choice === 'nap') { this.set('nap', rand(4, 7)); this.talk('z z z', 3); }
    else if (choice === 'hop') { this.set('hop', rand(1, 2)); if (Math.random() < 0.6) this.talk(pick(SAYS[this.id] ?? CHAT)); }
    else if (choice === 'splash') { this.set('toPond', 16); this.target = pondPoint(); }
    else if (choice === 'chase') { const o = pick(others); this.set('chase', rand(3, 5)); this.other = o; o.set('flee', this.t); o.other = this; this.talk(pick(['tag!', 'wait up!', '!!']), 1.2); }
    else if (choice === 'chat') { const o = pick(near); this.set('toChat', 6); this.other = o; o.set('chatWait', 8); o.other = this; }
  }
  walk(dt, tx, ty, mul = 1, avoidPond = true) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d < 2) return true;
    const v = this.speed * mul;
    let nx = this.x + (dx / d) * v * dt, ny = this.y + (dy / d) * v * dt;
    if (inBlock(nx, ny) || (avoidPond && inPond(nx, ny, 2) && !inPond(this.x, this.y, 2))) {
      // slide along the obstacle
      if (!inBlock(nx, this.y) && !(avoidPond && inPond(nx, this.y, 2))) ny = this.y;
      else if (!inBlock(this.x, ny) && !(avoidPond && inPond(this.x, ny, 2))) nx = this.x;
      else { this.target = yardPoint(); return false; }
    }
    this.x = Math.max(YARD.x0, Math.min(YARD.x1, nx)); this.y = Math.max(YARD.y0, Math.min(YARD.y1, ny));
    if (Math.abs(dx) > 1) this.face = dx > 0 ? 'R' : 'L';
    this.phase += v * dt * 0.35; this.moving = true;
    return d < 4;
  }
  update(dt) {
    this.t -= dt; this.moving = false;
    if (this.say) { this.sayT -= dt; if (this.sayT <= 0) this.say = null; }
    const o = this.other;
    switch (this.state) {
      case 'idle': if (this.t <= 0) this.next(); break;
      case 'wander': if (this.walk(dt, this.target.x, this.target.y) || this.t <= 0) this.set('idle', rand(0.4, 2)); break;
      case 'peck': if (this.t <= 0) this.set('idle', rand(0.3, 1.5)); break;
      case 'nap': if (this.t <= 0) { this.set('idle', 0.6); this.talk(pick(['*yawn*', 'huh?']), 1.2); } break;
      case 'hop': this.hop = Math.abs(Math.sin(this.t * 9)) * 6; if (this.t <= 0) { this.hop = 0; this.set('idle', rand(0.5, 1.5)); } break;
      case 'toPond': if (this.walk(dt, this.target.x, this.target.y, 1, false) || this.t <= 0) { this.set('swim', rand(5, 8)); this.talk(pick(['splash!', 'wheee', pick(SAYS[this.id] ?? CHAT)]), 1.3); } break;
      case 'swim':
        if (!this.swimTo || Math.random() < dt * 0.5) this.swimTo = pondPoint();
        this.walk(dt, this.swimTo.x, this.swimTo.y, 0.5, false);
        if (Math.random() < dt * 1.5) this.coop.ripple(this.x, this.y + 2);
        if (this.t <= 0) { this.swimTo = null; this.set('wander', 12); this.target = yardPoint(); }
        break;
      case 'chase':
        if (!o || o.other !== this) { this.set('idle', 1); break; }
        this.walk(dt, o.x, o.y, 1.8);
        if (Math.hypot(o.x - this.x, o.y - this.y) < 9 || this.t <= 0) {
          this.set('hop', 1.2); o.set('hop', 1.2); this.talk(this.t > 0 ? pick(['tag!', 'got you!']) : '*pant*', 1.2); o.other = null; this.other = null;
        }
        break;
      case 'flee':
        if (!o || o.other !== this) { this.set('idle', 1); break; }
        { const ax = this.x - o.x, ay = this.y - o.y, d = Math.hypot(ax, ay) || 1;
          let tx = this.x + (ax / d) * 40, ty = this.y + (ay / d) * 40;
          if (tx < YARD.x0 + 10 || tx > YARD.x1 - 10 || ty < YARD.y0 + 10 || ty > YARD.y1 - 10) { tx = (YARD.x0 + YARD.x1) / 2; ty = (YARD.y0 + YARD.y1) / 2; }
          this.walk(dt, tx, ty, 1.55); }
        if (Math.random() < dt * 0.5) this.talk(pick(['eep!', 'nope!']), 0.9);
        break;
      case 'toChat':
        if (!o || o.other !== this) { this.set('idle', 1); break; }
        { const dx = o.x - this.x, dy = o.y - this.y, d = Math.hypot(dx, dy);
          if (d > 16) this.walk(dt, o.x - (dx / d) * 14, o.y - (dy / d) * 4);
          else { this.set('chat', rand(3, 5)); o.set('chat', this.t); this.face = dx > 0 ? 'R' : 'L'; o.face = dx > 0 ? 'L' : 'R'; this.turn = true; o.turn = false; this.talk(pick(SAYS[this.id] ?? CHAT), 1); this.line = 1; o.line = 1; }
          if (this.t <= 0) { this.set('idle', 1); o.set('idle', 1); } }
        break;
      case 'chatWait': if (!o || o.other !== this || this.t <= 0) this.set('idle', 1); break;
      case 'chat':
        if (!o) { this.set('idle', 1); break; }
        this.line -= dt;
        if (this.line <= 0 && !this.turn) { this.talk(Math.random() < 0.5 ? pick(SAYS[this.id] ?? CHAT) : pick(CHAT), 1); this.turn = true; o.turn = false; o.line = 1; }
        if (this.t <= 0) { this.other = null; this.set('idle', rand(0.5, 2)); }
        break;
    }
    for (const c of this.coop.critters) { // personal space
      if (c === this) continue;
      const dx = this.x - c.x, dy = this.y - c.y, d = Math.hypot(dx, dy), min = (c.id === 'hen' || this.id === 'hen') ? 14 : 10;
      if (d > 0 && d < min) { const k = (min - d) * 0.5; this.x += (dx / d) * k; this.y += (dy / d) * k * 0.6; }
    }
  }
}

// ---------------- the coop ----------------
export class Coop2D {
  constructor(canvas, audio, input) {
    this.canvas = canvas; this.audio = audio; this.input = input;
    this.g = canvas.getContext('2d');
    this.critters = []; this.ripples = []; this.t = 0;
    this.cam = { x: W / 2, y: H / 2, zoom: 3, idle: 0, focus: null, focusT: 0 };
    this.pointers = new Map();
    this.active = false;
    this._bind();
  }

  build() {
    this.ground = paintGround();
    this.water = waterFrames();
    this.props = makeProps();
    this.clouds = Array.from({ length: 5 }, () => ({ x: rand(-W, W), y: rand(0, H), r: rand(40, 80), v: rand(4, 8) }));
    this.flies = Array.from({ length: 4 }, (_, i) => ({ x: rand(0, W), y: rand(0, H), ph: rand(0, 6), col: ['#ffffff', '#ffd84a', '#ff9ccf', '#a98bff'][i] }));
    this.built = true;
  }

  open(save) {
    if (!this.built) this.build();
    this.critters = [new Critter(this, 'hen', false)];
    for (const cr of CREATURES) {
      const rec = save.nest[cr.id]; if (!rec) continue;
      const normal = rec.count - rec.shiny;
      for (let i = 0; i < Math.min(normal, 3); i++) this.critters.push(new Critter(this, cr.id, false));
      for (let i = 0; i < Math.min(rec.shiny, 2); i++) this.critters.push(new Critter(this, cr.id, true));
    }
    this.critters = this.critters.slice(0, 40);
    this.active = true;
    this.resize();
    this.cam.x = (YARD.x0 + YARD.x1) / 2; this.cam.y = (YARD.y0 + YARD.y1) / 2; this.cam.idle = 0;
    this.canvas.classList.remove('hidden');
    return this.critters.length - 1;
  }
  close() { this.active = false; this.pointers.clear(); this.canvas.classList.add('hidden'); }

  resize() {
    const cw = innerWidth, ch = innerHeight;
    const fitZoom = Math.max(2, Math.min(4, Math.floor(Math.min(cw / (31 * T), ch / (20 * T)) * 2) / 2 || 2));
    if (!this.zoomSet) this.cam.zoom = Math.max(2, Math.round(fitZoom));
    this.canvas.width = Math.ceil(cw / this.cam.zoom); this.canvas.height = Math.ceil(ch / this.cam.zoom);
    this.g.imageSmoothingEnabled = false;
  }
  setZoom(z) {
    z = Math.max(2, Math.min(6, Math.round(z)));
    if (z === this.cam.zoom) return;
    this.cam.zoom = z; this.zoomSet = true; this.resize();
  }

  chirp(c) {
    const d = Math.hypot(c.x - this.cam.x, c.y - this.cam.y);
    const vol = Math.max(0, 1 - d / 260);
    if (vol > 0.05) this.audio.peep(c.id, vol);
  }
  ripple(x, y) { this.ripples.push({ x, y, t: 0 }); if (Math.random() < 0.3) this.audio.splish?.(); }

  _bind() {
    const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => { this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture?.(e.pointerId); this.cam.idle = 0; this.cam.focus = null; });
    cv.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId); if (!p) return;
      if (this.pointers.size === 1) {
        this.cam.x -= (e.clientX - p.x) / this.cam.zoom; this.cam.y -= (e.clientY - p.y) / this.cam.zoom;
      } else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()]; const before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        const [a2, b2] = [...this.pointers.values()]; const after = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        this.pinch = (this.pinch ?? 0) + (after - before);
        if (Math.abs(this.pinch) > 60) { this.setZoom(this.cam.zoom + Math.sign(this.pinch)); this.pinch = 0; }
      }
      p.x = e.clientX; p.y = e.clientY; this.cam.idle = 0;
    });
    const up = (e) => { this.pointers.delete(e.pointerId); if (this.pointers.size < 2) this.pinch = 0; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.setZoom(this.cam.zoom - Math.sign(e.deltaY)); this.cam.idle = 0; }, { passive: false });
    addEventListener('resize', () => { if (this.active) this.resize(); });
  }

  update(dt) {
    this.t += dt;
    for (const c of this.critters) c.update(dt);
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 1.2);
    for (const c of this.clouds) { c.x += c.v * dt; if (c.x > W + 100) { c.x = -150; c.y = rand(0, H); } }
    for (const f of this.flies) { f.ph += dt; f.x += Math.cos(f.ph * 0.7) * 14 * dt; f.y += Math.sin(f.ph * 1.3) * 10 * dt; }
    // camera: keys pan; when idle, drift over to whoever is up to something
    const k = this.input.keys, cam = this.cam, sp = 160 / cam.zoom * 2;
    let mx = 0, my = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) my -= 1; if (k.has('KeyS') || k.has('ArrowDown')) my += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1; if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
    if (mx || my) { cam.idle = 0; cam.focus = null; }
    cam.x += mx * sp * dt; cam.y += my * sp * dt;
    cam.idle += dt;
    if (cam.idle > 5) {
      cam.focusT -= dt;
      if (!cam.focus || cam.focusT <= 0) {
        const busy = this.critters.filter((c) => ['chat', 'swim', 'chase', 'hop'].includes(c.state));
        cam.focus = pick(busy.length ? busy : this.critters); cam.focusT = 8;
      }
      cam.x += (cam.focus.x - cam.x) * Math.min(1, dt * 0.6); cam.y += (cam.focus.y - cam.y) * Math.min(1, dt * 0.6);
    }
    const vw = this.canvas.width, vh = this.canvas.height;
    cam.x = Math.max(vw / 2, Math.min(W - vw / 2, cam.x)); cam.y = Math.max(vh / 2, Math.min(H - vh / 2, cam.y));
    if (vw >= W) cam.x = W / 2; if (vh >= H) cam.y = H / 2;
  }

  render() {
    const g = this.g, vw = this.canvas.width, vh = this.canvas.height;
    const ox = Math.round(this.cam.x - vw / 2), oy = Math.round(this.cam.y - vh / 2);
    g.fillStyle = '#4f9a38'; g.fillRect(0, 0, vw, vh);
    g.save(); g.translate(-ox, -oy);
    g.drawImage(this.ground, 0, 0);
    g.drawImage(this.water[Math.floor(this.t * 2.5) % 4], 0, 0);
    for (const r of this.ripples) {
      g.strokeStyle = `rgba(255,255,255,${1 - r.t / 1.2})`; g.lineWidth = 1;
      g.beginPath(); g.ellipse(Math.round(r.x), Math.round(r.y), 3 + r.t * 9, 1.5 + r.t * 4, 0, 0, 7); g.stroke();
    }
    // y-sorted: props + critters
    const list = this.props.map((p) => ({ y: p.y, draw: p.draw }));
    for (const c of this.critters) list.push({ y: c.y, c });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.c) this.drawCritter(g, it.c); else it.draw(g);
    }
    // butterflies
    for (const f of this.flies) {
      const flap = Math.sin(this.t * 18 + f.ph) > 0;
      g.fillStyle = INK; g.fillRect(f.x | 0, f.y | 0, 1, 2);
      g.fillStyle = f.col; g.fillRect((f.x | 0) - (flap ? 2 : 1), (f.y | 0) - 1, flap ? 2 : 1, 2); g.fillRect((f.x | 0) + 1, (f.y | 0) - 1, flap ? 2 : 1, 2);
    }
    // drifting cloud shadows
    g.fillStyle = 'rgba(20,40,60,.10)';
    for (const c of this.clouds) { g.beginPath(); g.ellipse(c.x, c.y, c.r, c.r * 0.55, 0, 0, 7); g.ellipse(c.x + c.r * 0.6, c.y + 6, c.r * 0.6, c.r * 0.4, 0, 0, 7); g.fill(); }
    // speech bubbles on top
    for (const c of this.critters) if (c.say) this.drawBubble(g, c);
    g.restore();
  }

  drawCritter(g, c) {
    const swim = inPond(c.x, c.y, -3);
    const pose = c.state === 'nap' ? 'nap' : c.state === 'peck' && Math.sin(c.t * 9) > 0 ? 'peck' : c.moving && Math.sin(c.phase) > 0 ? 'step' : 'stand';
    const s = sprite(c.id, c.shiny, pose);
    const img = s[c.face];
    const bob = c.moving && Math.sin(c.phase * 2) > 0 ? 1 : 0;
    const float = c.id === 'alien' ? 4 + Math.round(Math.sin(this.t * 3 + c.phase) * 1.5) : 0;
    const x = Math.round(c.x - s.w / 2), y = Math.round(c.y - s.h + 1 - bob - c.hop - float);
    if (!swim) {
      g.fillStyle = 'rgba(30,50,20,.3)'; g.beginPath(); g.ellipse(Math.round(c.x), Math.round(c.y), s.w * 0.36, 2.5, 0, 0, 7); g.fill();
      g.drawImage(img, x, y);
    } else {
      // only the top half shows above the water, with a little ring
      const cut = Math.round(s.h * 0.58);
      const yy = Math.round(c.y - cut + 2 + Math.sin(this.t * 3 + c.phase));
      g.drawImage(img, 0, 0, s.w, cut, x, yy, s.w, cut);
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(Math.round(c.x), yy + cut, s.w * 0.45, 2, 0, 0, 7); g.stroke();
    }
    if (c.shiny && Math.sin(this.t * 4 + c.phase) > 0.6) { g.fillStyle = '#fff6a0'; g.fillRect(x + s.w - 2, y + 1, 1, 3); g.fillRect(x + s.w - 3, y + 2, 3, 1); }
  }

  drawBubble(g, c) {
    g.font = '8px "Press Start 2P", monospace';
    const text = c.say, tw = Math.ceil(g.measureText(text).width);
    const w = tw + 8, h = 13;
    const sh = MAPS[c.id].length;
    const bx = Math.round(c.x - w / 2), by = Math.round(c.y - sh - 18 - c.hop);
    g.fillStyle = INK; g.fillRect(bx - 1, by, w + 2, h); g.fillRect(bx, by - 1, w, h + 2);
    g.fillStyle = '#fff6e0'; g.fillRect(bx, by, w, h);
    g.fillStyle = INK; g.fillRect(Math.round(c.x) - 2, by + h + 1, 5, 1); g.fillRect(Math.round(c.x) - 1, by + h + 2, 3, 1); g.fillRect(Math.round(c.x), by + h + 3, 1, 1);
    g.fillStyle = '#fff6e0'; g.fillRect(Math.round(c.x) - 1, by + h, 3, 1); g.fillRect(Math.round(c.x), by + h + 1, 1, 1);
    g.fillStyle = INK; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(text, bx + 4, by + 3);
  }
}
