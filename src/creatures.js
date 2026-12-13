import * as THREE from 'three';

// Hatchlings: built from primitives so they stay cute, light and retro.
// Each faces +Z, stands on y = 0 and is roughly 0.8 tall.

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.65, flatShading: !!opts.flat, metalness: opts.metal ?? 0, emissive: opts.emissive ?? 0x000000 }));
  return mats.get(key);
}
function sph(g, r, color, [x, y, z], [sx, sy, sz] = [1, 1, 1], o) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, o));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m;
}
function cone(g, r, h, color, [x, y, z], rot = [0, 0, 0], o, seg = 8) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color, o));
  m.position.set(x, y, z); m.rotation.set(...rot); m.castShadow = true; g.add(m); return m;
}
function box(g, [w, h, d], color, [x, y, z], rot = [0, 0, 0], o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o));
  m.position.set(x, y, z); m.rotation.set(...rot); m.castShadow = true; g.add(m); return m;
}
function eyes(g, y, z, spread = 0.12, r = 0.055, color = 0x1d1208) {
  for (const s of [-1, 1]) {
    sph(g, r, color, [s * spread, y, z]);
    sph(g, r * 0.35, 0xffffff, [s * spread + 0.015, y + 0.02, z + r * 0.8]);
  }
}
function cheeks(g, y, z, spread = 0.2) {
  for (const s of [-1, 1]) sph(g, 0.04, 0xff8fa3, [s * spread, y, z], [1, 0.6, 0.4]);
}
function feet(g, color, spread = 0.12) {
  for (const s of [-1, 1]) sph(g, 0.07, color, [s * spread, 0.03, 0.06], [1, 0.4, 1.5]);
}
function wings(g, color, y = 0.32, spread = 0.3, size = 0.13) {
  for (const s of [-1, 1]) sph(g, size, color, [s * spread, y, -0.02], [0.45, 1, 0.9]).rotation.z = s * 0.4;
}

// A round "bird-ish" body every creature starts from.
function body(g, color, belly) {
  sph(g, 0.3, color, [0, 0.3, 0], [1, 0.95, 0.95]);
  sph(g, 0.24, color, [0, 0.62, 0.02]);
  if (belly) sph(g, 0.22, belly, [0, 0.27, 0.12], [1, 1, 0.75]);
}

const BUILD = {
  // Mother Hen lives in the coop (not a hatchling).
  hen(g) {
    sph(g, 0.34, 0xfbf6ec, [0, 0.36, -0.04], [1, 0.95, 1.15]);
    sph(g, 0.2, 0xfbf6ec, [0, 0.72, 0.16]);
    eyes(g, 0.77, 0.3, 0.1, 0.04);
    cone(g, 0.05, 0.12, 0xffa21e, [0, 0.72, 0.37], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) sph(g, 0.06, 0xe8302f, [0, 0.92 + (i === 1 ? 0.03 : 0), 0.08 + i * 0.07]);
    sph(g, 0.05, 0xe8302f, [0, 0.63, 0.33], [1, 1.4, 0.8]);
    for (let i = 0; i < 3; i++) cone(g, 0.08, 0.3, 0xefe6d6, [0, 0.55 + i * 0.06, -0.42], [-0.9 - i * 0.25, 0, 0], {}, 6);
    wings(g, 0xefe6d6, 0.38, 0.33, 0.18);
    feet(g, 0xffa21e, 0.13);
  },
  chick(g, c) {
    body(g, c.main ?? 0xffd93b);
    eyes(g, 0.67, 0.2); cheeks(g, 0.6, 0.19);
    cone(g, 0.06, 0.12, 0xff8a1e, [0, 0.6, 0.27], [Math.PI / 2, 0, 0]);
    wings(g, c.main ?? 0xffd93b); feet(g, 0xff8a1e);
    cone(g, 0.04, 0.12, c.main ?? 0xffd93b, [0.02, 0.9, 0], [0, 0, -0.3]);
    cone(g, 0.04, 0.1, c.main ?? 0xffd93b, [-0.04, 0.89, 0.02], [0, 0, 0.4]);
  },
  duckling(g, c) {
    body(g, c.main ?? 0xfff07a, 0xfff8c0);
    eyes(g, 0.68, 0.2); cheeks(g, 0.6, 0.19);
    sph(g, 0.1, 0xff9a2e, [0, 0.6, 0.27], [1.3, 0.4, 1.1]);
    wings(g, c.main ?? 0xfff07a); feet(g, 0xff9a2e, 0.14);
  },
  gosling(g, c) {
    body(g, c.main ?? 0xa8b3a0, 0xd8dccf);
    eyes(g, 0.67, 0.2, 0.11);
    cone(g, 0.06, 0.13, 0x3a3a3a, [0, 0.6, 0.27], [Math.PI / 2, 0, 0]);
    wings(g, c.main ?? 0x98a390); feet(g, 0x3a3a3a);
  },
  quail(g, c) {
    body(g, c.main ?? 0xc9925a, 0xf0d3a8);
    for (const s of [-1, 0, 1]) sph(g, 0.12, 0x5b3a1d, [s * 0.085, 0.8, -0.03], [0.22, 0.45, 1.25]);
    eyes(g, 0.67, 0.2); cheeks(g, 0.6, 0.19);
    cone(g, 0.05, 0.1, 0x4a3020, [0, 0.6, 0.26], [Math.PI / 2, 0, 0]);
    sph(g, 0.04, 0x3a2a1a, [0, 0.9, 0.1]);
    wings(g, 0xa8743e); feet(g, 0xe9b27a);
  },
  penguin(g, c) {
    body(g, c.main ?? 0x2b3245, 0xf7f7f2);
    sph(g, 0.17, 0xf7f7f2, [0, 0.62, 0.1], [1.05, 0.8, 0.8]);
    eyes(g, 0.66, 0.24, 0.09); cheeks(g, 0.58, 0.22, 0.16);
    cone(g, 0.05, 0.1, 0xffa21e, [0, 0.58, 0.31], [Math.PI / 2, 0, 0]);
    wings(g, c.main ?? 0x2b3245, 0.3, 0.31, 0.15); feet(g, 0xffa21e);
  },
  owlet(g, c) {
    body(g, c.main ?? 0x9b7653, 0xe8d4b4);
    for (const s of [-1, 1]) {
      sph(g, 0.1, 0xf6efe2, [s * 0.1, 0.66, 0.17]);
      cone(g, 0.06, 0.16, c.main ?? 0x9b7653, [s * 0.15, 0.88, 0], [0, 0, -s * 0.35]);
    }
    eyes(g, 0.66, 0.25, 0.1, 0.06);
    cone(g, 0.04, 0.08, 0xffb43c, [0, 0.58, 0.25], [Math.PI / 1.6, 0, 0]);
    wings(g, 0x7c5c3f); feet(g, 0xffb43c);
  },
  bunny(g, c) {
    const col = c.main ?? 0x7a4a2c;
    body(g, col, 0x9c6a46);
    for (const s of [-1, 1]) {
      const e = sph(g, 0.06, col, [s * 0.09, 0.95, -0.02], [1, 3, 0.6]);
      e.rotation.z = -s * 0.15;
    }
    eyes(g, 0.67, 0.2); cheeks(g, 0.6, 0.19);
    sph(g, 0.035, 0xff8fa3, [0, 0.61, 0.25]);
    sph(g, 0.08, 0xfff0e0, [0, 0.3, -0.29]);
    feet(g, col, 0.13);
    // foil wrapper hint
    box(g, [0.5, 0.06, 0.5], 0xffd34d, [0, 0.03, 0], [0, 0.3, 0], { metal: 0.6 });
  },
  dino(g, c) {
    const col = c.main ?? 0x6ccf5f;
    body(g, col, 0xc9f0a0);
    sph(g, 0.14, col, [0, 0.58, 0.18], [1, 0.8, 1]);
    eyes(g, 0.73, 0.18, 0.12);
    for (const s of [-1, 1]) sph(g, 0.018, 0x1d3a18, [s * 0.05, 0.6, 0.31]);
    for (let i = 0; i < 4; i++) cone(g, 0.06, 0.13, 0xff8a3d, [0, 0.86 - i * 0.16, -0.12 - i * 0.07], [-0.4 - i * 0.25, 0, 0]);
    cone(g, 0.1, 0.35, col, [0, 0.15, -0.32], [-1.9, 0, 0]);
    feet(g, col, 0.13);
  },
  turtle(g, c) {
    const col = c.main ?? 0x8fd47a;
    sph(g, 0.34, 0x5e8f3a, [0, 0.25, -0.03], [1, 0.75, 1.05], { flat: true });
    sph(g, 0.3, 0xe7d48a, [0, 0.14, -0.03], [1.05, 0.35, 1.05]);
    sph(g, 0.15, col, [0, 0.38, 0.33]);
    eyes(g, 0.43, 0.45, 0.07, 0.04); cheeks(g, 0.36, 0.44, 0.11);
    for (const [x, z] of [[0.24, 0.2], [-0.24, 0.2], [0.24, -0.25], [-0.24, -0.25]]) sph(g, 0.07, col, [x, 0.06, z], [1, 0.7, 1]);
  },
  robo(g, c) {
    const col = c.main ?? 0xb9c3cf;
    const o = { metal: 0.7 };
    box(g, [0.5, 0.42, 0.42], col, [0, 0.27, 0], [0, 0, 0], o);
    box(g, [0.38, 0.3, 0.34], col, [0, 0.64, 0.02], [0, 0, 0], o);
    box(g, [0.3, 0.09, 0.02], 0x1b2433, [0, 0.67, 0.2]);
    for (const s of [-1, 1]) box(g, [0.06, 0.05, 0.01], 0x55ffcc, [s * 0.07, 0.67, 0.215], [0, 0, 0], { emissive: 0x22aa88 });
    box(g, [0.03, 0.14, 0.03], 0x5d6875, [0, 0.86, 0]);
    sph(g, 0.05, 0xff4b4b, [0, 0.95, 0], [1, 1, 1], { emissive: 0x991111 });
    cone(g, 0.05, 0.1, 0xffb000, [0, 0.58, 0.24], [Math.PI / 2, 0, 0], o, 4);
    for (const s of [-1, 1]) box(g, [0.06, 0.22, 0.18], 0x8893a2, [s * 0.29, 0.3, 0], [0, 0, s * 0.2], o);
    feet(g, 0x5d6875);
  },
  dragon(g, c) {
    const col = c.main ?? 0xe8493f;
    body(g, col, 0xffc56b);
    sph(g, 0.14, col, [0, 0.6, 0.18], [1, 0.8, 1]);
    eyes(g, 0.74, 0.18, 0.12);
    for (const s of [-1, 1]) {
      cone(g, 0.045, 0.18, 0xfff0d0, [s * 0.11, 0.9, -0.02], [-0.3, 0, -s * 0.3]);
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 3), mat(0xb3262a, { flat: true }));
      w.scale.set(1, 1, 0.15); w.position.set(s * 0.33, 0.52, -0.1); w.rotation.set(0, 0, -s * 1.1);
      w.castShadow = true; g.add(w);
    }
    cone(g, 0.1, 0.38, col, [0, 0.15, -0.33], [-1.9, 0, 0]);
    cone(g, 0.06, 0.1, 0xffc56b, [0, 0.12, -0.53], [-1.9, 0, 0], {}, 3);
    feet(g, col, 0.13);
  },
  goose(g, c) {
    const col = c.main ?? 0xffcf33;
    const o = { metal: 0.75, emissive: 0x3a2500 };
    sph(g, 0.3, col, [0, 0.3, 0], [1, 0.9, 1.1], o);
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.35, 10), mat(col, o));
    n.position.set(0, 0.6, 0.14); n.rotation.x = 0.25; n.castShadow = true; g.add(n);
    sph(g, 0.14, col, [0, 0.82, 0.2], [1, 1, 1], o);
    eyes(g, 0.86, 0.32, 0.08, 0.04);
    cone(g, 0.05, 0.14, 0xff7a1e, [0, 0.8, 0.38], [Math.PI / 2, 0, 0]);
    wings(g, col, 0.33, 0.3, 0.16);
    for (let i = 0; i < 5; i++) cone(g, 0.025, 0.08, 0xfff1a0, [Math.cos(i * 1.256) * 0.09, 0.98, 0.2 + Math.sin(i * 1.256) * 0.09], [0, 0, 0], o, 4);
    feet(g, 0xff7a1e);
  },
  alien(g, c) {
    const col = c.main ?? 0x9cff6b;
    sph(g, 0.28, col, [0, 0.28, 0], [1, 1.05, 0.95]);
    sph(g, 0.27, col, [0, 0.66, 0], [1.2, 0.9, 1]);
    for (const x of [-0.13, 0, 0.13]) {
      sph(g, x ? 0.05 : 0.07, 0x111111, [x, x ? 0.68 : 0.75, 0.24]);
      sph(g, 0.018, 0xffffff, [x + 0.015, (x ? 0.69 : 0.77), 0.29]);
    }
    for (const s of [-1, 1]) {
      box(g, [0.02, 0.22, 0.02], col, [s * 0.12, 0.95, 0], [0, 0, -s * 0.35]);
      sph(g, 0.04, 0xff5ccf, [s * 0.17, 1.06, 0], [1, 1, 1], { emissive: 0x88115a });
    }
    sph(g, 0.06, 0x2a7a1a, [0, 0.58, 0.25], [1.4, 0.4, 0.5]);
    feet(g, col);
  },
};

export const RARITY = {
  common: { label: 'Common', weight: 60, color: '#e8e2d2' },
  uncommon: { label: 'Uncommon', weight: 27, color: '#9be89b' },
  rare: { label: 'Rare', weight: 10, color: '#8fc8ff' },
  legendary: { label: 'Legendary', weight: 3, color: '#ffd23c' },
};

export const CREATURES = [
  { id: 'chick', name: 'Chick', rarity: 'common', flavor: 'Peep. The classic.' },
  { id: 'duckling', name: 'Duckling', rarity: 'common', flavor: 'Already looking for a puddle.' },
  { id: 'gosling', name: 'Gosling', rarity: 'common', flavor: 'Small, grey, plotting something.' },
  { id: 'quail', name: 'Quail Chick', rarity: 'common', flavor: 'Tiny stripes, big attitude.' },
  { id: 'penguin', name: 'Penguin', rarity: 'uncommon', flavor: 'Dressed for a party nobody invited it to.' },
  { id: 'owlet', name: 'Owlet', rarity: 'uncommon', flavor: 'Has seen things. Mostly you, rolling.' },
  { id: 'bunny', name: 'Chocolate Bunny', rarity: 'uncommon', flavor: 'Wait, that\'s not how eggs work.' },
  { id: 'dino', name: 'Baby Dino', rarity: 'rare', flavor: 'Sixty-six million years overdue.' },
  { id: 'turtle', name: 'Sea Turtle', rarity: 'rare', flavor: 'Heading for the ocean. Very slowly.' },
  { id: 'robo', name: 'Robo-Chick', rarity: 'rare', flavor: 'BEEP. (That means peep.)' },
  { id: 'dragon', name: 'Baby Dragon', rarity: 'legendary', flavor: 'Warm to the touch. Very warm.' },
  { id: 'goose', name: 'Golden Goose', rarity: 'legendary', flavor: 'Lays golden eggs. Obviously.' },
  { id: 'alien', name: 'Space Chick', rarity: 'legendary', flavor: 'Not from this coop.' },
];

export function buildCreature(id, { shiny = false, silhouette = false } = {}) {
  const g = new THREE.Group();
  const c = {};
  if (shiny) {
    const base = { chick: 0x9fe4ff, duckling: 0xffa3d8, gosling: 0xf4e6ff, quail: 0x8fd6c0, penguin: 0x5a2b7a, owlet: 0xf5f5f5,
      bunny: 0xf7f0e8, dino: 0x6f8cff, turtle: 0xffb3d1, robo: 0xffd34d, dragon: 0x3b3b5e, goose: 0xe8f4ff, alien: 0xc58bff };
    c.main = base[id];
  }
  BUILD[id](g, c);
  if (silhouette) g.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: 0x2b2340 }); });
  return g;
}

// Hatch odds depend on how well the egg was treated.
// condition: 0..100 shell left. timeRatio: time / par (lower is better).
export function rollHatch(condition, timeRatio, bonus = 0, rand = Math.random) {
  let luck = 1 + bonus;
  if (condition >= 99.5) luck += 1.0; // pristine bonus
  else if (condition >= 85) luck += 0.5;
  else if (condition < 40) luck -= 0.35;
  if (timeRatio <= 1) luck += 0.5;
  else if (timeRatio <= 1.3) luck += 0.2;
  const w = {
    common: RARITY.common.weight,
    uncommon: RARITY.uncommon.weight * Math.max(0.6, luck),
    rare: RARITY.rare.weight * Math.max(0.5, luck) ** 1.4,
    legendary: RARITY.legendary.weight * Math.max(0.4, luck) ** 1.8,
  };
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = rand() * total, tier = 'common';
  for (const k of Object.keys(w)) { if ((r -= w[k]) <= 0) { tier = k; break; } }
  const pool = CREATURES.filter((x) => x.rarity === tier);
  const creature = pool[(rand() * pool.length) | 0];
  const shiny = rand() < (condition >= 99.5 ? 1 / 8 : 1 / 20);
  return { creature, shiny, luck: Math.max(0.4, luck) };
}
