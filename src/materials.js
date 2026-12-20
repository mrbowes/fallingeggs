import * as THREE from 'three';

// Surface definitions. `hard` scales how much an impact on this surface hurts the egg.
// friction/restitution feed the physics; combine rules let ice be slippery and jelly bouncy.
export const SURFACES = {
  grass:  { friction: 0.85, restitution: 0.08, hard: 0.55, color: 0x6fd36a, tex: 'grass' },
  hay:    { friction: 1.0,  restitution: 0.02, hard: 0.22, color: 0xf3cf5b, tex: 'hay' },
  stone:  { friction: 0.75, restitution: 0.15, hard: 1.0,  color: 0xb4b0c8, tex: 'stone' },
  wood:   { friction: 0.75, restitution: 0.12, hard: 0.72, color: 0xc98b55, tex: 'wood' },
  ice:    { friction: 0.02, restitution: 0.1,  hard: 0.9,  color: 0xbfeaff, tex: 'ice', frictionRule: 'min' },
  jelly:  { friction: 0.6,  restitution: 0.6,  hard: 0.12, color: 0xff7fc0, tex: 'jelly', restitutionRule: 'max' },
  cushion:{ friction: 0.95, restitution: 0.0,  hard: 0.1,  color: 0xff6b6b, tex: 'cushion' },
  metal:  { friction: 0.45, restitution: 0.2,  hard: 1.15, color: 0x9aa7b8, tex: 'metal' },
  rubber: { friction: 0.9,  restitution: 0.55, hard: 0.3,  color: 0x4aa3ff, tex: 'rubber' },
  tile:   { friction: 0.7,  restitution: 0.15, hard: 1.0,  color: 0xffffff, tex: 'tile' },
  // seasonal ground
  meadow: { friction: 0.85, restitution: 0.08, hard: 0.55, color: 0x4fbf4a, tex: 'meadow' },
  autumn: { friction: 0.85, restitution: 0.08, hard: 0.55, color: 0xc9a24a, tex: 'autumn' },
  // soft landings
  sand:   { friction: 0.95, restitution: 0.02, hard: 0.26, color: 0xf2d79b, tex: 'sand' },
  leaves: { friction: 0.95, restitution: 0.02, hard: 0.18, color: 0xe0782f, tex: 'leaves' },
  snow:   { friction: 0.6,  restitution: 0.02, hard: 0.26, color: 0xf4f8ff, tex: 'snow' },
  iron:   { friction: 0.6,  restitution: 0.12, hard: 1.1,  color: 0x34343c, tex: 'iron' },
  mitt:   { friction: 0.95, restitution: 0.0,  hard: 0.1,  color: 0xd8443a, tex: 'mitt' },
  // soft walls for the early courses
  hedge:  { friction: 0.8,  restitution: 0.3,  hard: 0.3,  color: 0x3f9f45, tex: 'hedge' },
  picket1:{ friction: 0.75, restitution: 0.12, hard: 0.72, color: 0xc98b55, tex: 'wood' },
  haybale:{ friction: 0.9,  restitution: 0.15, hard: 0.3,  color: 0xe8c04f, tex: 'hay' },
};

const texCache = {};

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Small seeded RNG so textures look the same every load.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function speckle(g, n, size, colors, r, rand, w = 1, h = 1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(rand() * colors.length) | 0];
    g.fillRect((rand() * size) | 0, (rand() * size) | 0, w, h);
  }
}

const DRAW = {
  grass(g, s) {
    const r = rng(7);
    g.fillStyle = '#6fd36a'; g.fillRect(0, 0, s, s);
    speckle(g, 260, s, ['#5bbf57', '#86e07a', '#4fae4e', '#9be88a'], 1, r, 1, 2);
    speckle(g, 6, s, ['#fff36b', '#ffffff', '#ff9ccf'], 1, r, 2, 2);
  },
  hay(g, s) {
    const r = rng(3);
    g.fillStyle = '#f3cf5b'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      g.strokeStyle = ['#e0b43e', '#ffe28a', '#d9a536', '#fff0b5'][(r() * 4) | 0];
      g.beginPath();
      const x = r() * s, y = r() * s, a = r() * Math.PI;
      g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke();
    }
  },
  stone(g, s) {
    const r = rng(11);
    g.fillStyle = '#a9a5bd'; g.fillRect(0, 0, s, s);
    const n = 4, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const off = (y % 2) * c / 2;
      g.fillStyle = ['#b4b0c8', '#bdb9d0', '#aca8c0'][(r() * 3) | 0];
      g.fillRect(x * c + off + 1, y * c + 1, c - 2, c - 2);
      if (off) g.fillRect(off - c + 1, y * c + 1, c - 2, c - 2);
    }
    speckle(g, 70, s, ['#9894ad', '#c9c6db'], 1, r);
  },
  wood(g, s) {
    const r = rng(5);
    g.fillStyle = '#c98b55'; g.fillRect(0, 0, s, s);
    const n = 4, c = s / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = ['#c98b55', '#bf8049', '#d39662'][i % 3];
      g.fillRect(i * c, 0, c - 1, s);
      g.fillStyle = '#9a6234'; g.fillRect(i * c + c - 1, 0, 1, s);
      g.fillRect(i * c + c * 0.5, (r() * s) | 0, 2, 2);
    }
    speckle(g, 60, s, ['#b77643', '#d9a06c'], 1, r, 1, 3);
  },
  ice(g, s) {
    const r = rng(9);
    g.fillStyle = '#bfeaff'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#ffffff';
    for (let i = 0; i < 8; i++) { g.beginPath(); const x = r() * s, y = r() * s; g.moveTo(x, y); g.lineTo(x + 8, y - 8); g.stroke(); }
    speckle(g, 40, s, ['#a5dcf7', '#e5f7ff'], 1, r, 2, 1);
  },
  jelly(g, s) {
    const r = rng(2);
    g.fillStyle = '#ff7fc0'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; const x = r() * s, y = r() * s; g.fillRect(x, y, 3, 3); }
    g.fillStyle = '#ff9fd0'; g.fillRect(0, 0, s, 2); g.fillRect(0, 0, 2, s);
  },
  cushion(g, s) {
    g.fillStyle = '#ff6b6b'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#fff1e0';
    for (let i = 0; i < s; i += 16) g.fillRect(i, 0, 6, s);
    g.fillStyle = 'rgba(0,0,0,.08)';
    for (let i = 0; i < s; i += 16) g.fillRect(0, i, s, 6);
  },
  metal(g, s) {
    const r = rng(4);
    g.fillStyle = '#9aa7b8'; g.fillRect(0, 0, s, s);
    speckle(g, 90, s, ['#8a96a8', '#b3bfce'], 1, r, 3, 1);
    g.fillStyle = '#717d8f';
    for (const [x, y] of [[4, 4], [s - 7, 4], [4, s - 7], [s - 7, s - 7]]) g.fillRect(x, y, 3, 3);
  },
  rubber(g, s) {
    g.fillStyle = '#4aa3ff'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#ffd23c';
    for (let i = -s; i < s; i += 16) { g.beginPath(); g.moveTo(i, s); g.lineTo(i + 8, s); g.lineTo(i + 8 + s, 0); g.lineTo(i + s, 0); g.fill(); }
  },
  tile(g, s) {
    const n = 4, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#ff6b6b' : '#fff6e0';
      g.fillRect(x * c, y * c, c, c);
    }
  },
  meadow(g, s) {
    const r = rng(17);
    g.fillStyle = '#4fbf4a'; g.fillRect(0, 0, s, s);
    speckle(g, 260, s, ['#43ad40', '#62cc55', '#3c9e3a', '#7fd96a'], 1, r, 1, 2);
    speckle(g, 5, s, ['#ffd84a', '#ffffff'], 1, r, 2, 2);
  },
  autumn(g, s) {
    const r = rng(19);
    g.fillStyle = '#c9a24a'; g.fillRect(0, 0, s, s);
    speckle(g, 220, s, ['#b88f3c', '#d8b45c', '#a8823a', '#9fae4a'], 1, r, 1, 2);
    speckle(g, 26, s, ['#e0602a', '#f0a030', '#c03a28', '#8a4a20'], 1, r, 2, 2);
  },
  sand(g, s) {
    const r = rng(23);
    g.fillStyle = '#f2d79b'; g.fillRect(0, 0, s, s);
    speckle(g, 300, s, ['#e6c885', '#fbe6b5', '#d9b878', '#ffffff'], 1, r);
    g.strokeStyle = 'rgba(200,160,90,.35)';
    for (let y = 6; y < s; y += 12) { g.beginPath(); for (let x = 0; x <= s; x += 4) g.lineTo(x, y + Math.sin(x / 6) * 2); g.stroke(); }
  },
  leaves(g, s) {
    const r = rng(29);
    g.fillStyle = '#c8602a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = ['#e0782f', '#f2a23a', '#b8402a', '#d9902a', '#8a4a20', '#f5c04a'][(r() * 6) | 0];
      g.beginPath(); g.ellipse(r() * s, r() * s, 2 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); g.fill();
    }
  },
  snow(g, s) {
    const r = rng(31);
    g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, s, s);
    speckle(g, 140, s, ['#e2ecfa', '#ffffff', '#d6e3f5'], 1, r, 2, 1);
    speckle(g, 12, s, ['#cfe0f7'], 1, r, 3, 2);
  },
  hedge(g, s) {
    const r = rng(37);
    g.fillStyle = '#3f9f45'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = ['#358a3b', '#4db352', '#2f7d35', '#5cc25f'][(r() * 4) | 0];
      g.beginPath(); g.arc(r() * s, r() * s, 2 + r() * 3, 0, 7); g.fill();
    }
    speckle(g, 6, s, ['#ff9ccf', '#ffffff'], 1, r, 2, 2);
  },
  iron(g, s) {
    const r = rng(41);
    g.fillStyle = '#3a3a42'; g.fillRect(0, 0, s, s);
    speckle(g, 160, s, ['#32323a', '#46464f', '#2c2c33', '#55555f'], 1, r, 2, 1);
  },
  mitt(g, s) {
    g.fillStyle = '#d8443a'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#b8332b'; g.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); g.beginPath(); g.moveTo(i + s, 0); g.lineTo(i, s); g.stroke(); }
  },
  checker(g, s) {
    const n = 4, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#222' : '#fff';
      g.fillRect(x * c, y * c, c, c);
    }
  },
};

export function getTexture(name) {
  if (!texCache[name]) texCache[name] = canvasTex(64, DRAW[name]);
  return texCache[name];
}

const matCache = {};
// World-space-ish UVs are faked by scaling the texture repeat per box (see level.js).
export function surfaceMaterial(name, repeatX = 1, repeatY = 1) {
  const key = `${name}:${repeatX.toFixed(2)}:${repeatY.toFixed(2)}`;
  if (matCache[key]) return matCache[key];
  const s = SURFACES[name];
  const map = getTexture(s.tex).clone();
  map.needsUpdate = true;
  map.repeat.set(repeatX, repeatY);
  const opts = { map, flatShading: true };
  if (name === 'jelly') { opts.transparent = true; opts.opacity = 0.85; opts.emissive = new THREE.Color(0x401030); }
  if (name === 'ice') { opts.emissive = new THREE.Color(0x103040); }
  const m = new THREE.MeshLambertMaterial(opts);
  m.userData.surf = name; // lets New school swap in a photo texture
  matCache[key] = m;
  return m;
}
