import * as THREE from 'three';

// Look and feel of each season: sky, fog, scenery and weather.
export const SEASONS = {
  spring: {
    label: 'Spring', sky: ['#7ec8ff', '#e3f6ff'], fog: 0xd6f0ff,
    hemi: [0xe6f6ff, 0xc7a27a, 1.4], sun: [0xfff1d6, 2.2],
    island: 0x7ad66f, dirt: 0xb5835a, leaves: [0xffb3d9, 0xffffff, 0x63d36a, 0xff9ccf], tree: 'round', flowers: true,
    weather: { kind: 'petals', count: 90, colors: [0xffc0dd, 0xffffff, 0xff9ccf] },
  },
  summer: {
    label: 'Summer', sky: ['#3fa9ff', '#fff0c2'], fog: 0xfff0d0,
    hemi: [0xfff7e0, 0xd8b070, 1.5], sun: [0xffe9b8, 2.6],
    island: 0x4fbf4a, dirt: 0xd9b878, leaves: [0x3ea845, 0x52c452, 0x2f8f3a], tree: 'palm', flowers: true,
    weather: { kind: 'fluff', count: 45, colors: [0xffffff, 0xfff6c8] },
  },
  fall: {
    label: 'Fall', sky: ['#ff9e6b', '#ffe4bd'], fog: 0xffdcb5,
    hemi: [0xffe8d0, 0xa8703a, 1.35], sun: [0xffc890, 2.3],
    island: 0xc9a24a, dirt: 0x9a6234, leaves: [0xe0602a, 0xf0a030, 0xc03a28, 0xf5c04a], tree: 'round', flowers: false,
    weather: { kind: 'leaves', count: 110, colors: [0xe0602a, 0xf0a030, 0xc03a28, 0xd9902a] },
  },
  winter: {
    label: 'Winter', sky: ['#9fb9e0', '#f2f7ff'], fog: 0xe6eef9,
    hemi: [0xeef4ff, 0xa9b8cc, 1.55], sun: [0xf2f6ff, 2.0],
    island: 0xf4f8ff, dirt: 0x8a96a8, leaves: [0x2f6f4a, 0x3a7f55], tree: 'pine', flowers: false,
    weather: { kind: 'snow', count: 260, colors: [0xffffff] },
  },
};

export const SEASON_ORDER = ['spring', 'summer', 'fall', 'winter'];

function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export function makeTree(style, r, S) {
  const t = new THREE.Group();
  const trunk = lam(style === 'pine' ? 0x6b4a2a : 0x8a5a2a);
  if (style === 'pine') {
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.8, 6), trunk); tk.position.y = 0.4; t.add(tk);
    const green = lam(S.leaves[(r() * S.leaves.length) | 0]);
    const snow = lam(0xffffff);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(1.1 - i * 0.3, 1.1, 7), green); c.position.y = 1.1 + i * 0.65; t.add(c);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55 - i * 0.15, 0.45, 7), snow); cap.position.y = 1.5 + i * 0.65; t.add(cap);
    }
  } else if (style === 'palm') {
    let y = 0;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.5, 6), lam(0xa8743a));
      seg.position.set(i * 0.06, y + 0.25, 0); seg.rotation.z = -0.08; t.add(seg); y += 0.48;
    }
    const leaf = lam(S.leaves[(r() * S.leaves.length) | 0]);
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.35), leaf);
      const a = (i / 6) * Math.PI * 2;
      f.position.set(0.3 + Math.cos(a) * 0.6, y, Math.sin(a) * 0.6);
      f.rotation.set(0, -a, -0.35); t.add(f);
    }
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), lam(0x6b4a2a)); nut.position.set(0.3, y - 0.15, 0.1); t.add(nut);
  } else {
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.2, 6), trunk); tk.position.y = 0.9; t.add(tk);
    const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 + r() * 0.5, 0), lam(S.leaves[(r() * S.leaves.length) | 0]));
    lf.position.y = 2; t.add(lf);
  }
  return t;
}

// Floating islands, clouds and a sea of clouds, dressed for the season.
export function buildScenery(group, course, season, seed) {
  const S = SEASONS[season];
  const r = seeded(seed);
  const anim = [];
  const box3 = new THREE.Box3();
  for (const b of course.boxes) box3.expandByPoint(b.pos);
  const c = box3.getCenter(new THREE.Vector3());
  const size = box3.getSize(new THREE.Vector3());
  const grass = lam(S.island), dirt = lam(S.dirt);
  grass.userData.surf = season === 'fall' ? 'autumn' : season === 'winter' ? 'snow' : 'meadow';
  dirt.userData.surf = 'cliff';
  const cloudM = lam(0xffffff, { emissive: 0x404448 });
  cloudM.userData.hdLook = 'cloud';
  const flowerCols = [0xff6b9d, 0xffd84a, 0xffffff, 0xa98bff].map((x) => lam(x));

  for (let i = 0; i < 16; i++) {
    const R = Math.max(size.x, size.z) * 0.5 + 14 + r() * 30;
    const a = r() * Math.PI * 2;
    const rad = 2 + r() * 4;
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.92, 0.8, 9), grass);
    const under = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.92, rad * 1.6, 9), dirt);
    under.rotation.x = Math.PI; under.position.y = -0.4 - rad * 0.8;
    g.add(top, under);
    const trees = 1 + ((r() * 3) | 0);
    for (let t = 0; t < trees; t++) {
      const tr = makeTree(S.tree, r, S);
      tr.position.set((r() - 0.5) * rad, 0.4, (r() - 0.5) * rad);
      tr.rotation.y = r() * 6;
      g.add(tr);
    }
    if (S.flowers) {
      for (let f = 0; f < 6; f++) {
        const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), flowerCols[(r() * 4) | 0]);
        fl.position.set((r() - 0.5) * rad * 1.5, 0.5, (r() - 0.5) * rad * 1.5);
        g.add(fl);
      }
    }
    g.position.set(c.x + Math.cos(a) * R, Math.max(course.pan.y + 16 + rad * 1.6, c.y - size.y * 0.3 + (r() - 0.5) * size.y * 1.2), c.z + Math.sin(a) * R);
    group.add(g);
    anim.push({ o: g, y0: g.position.y, ph: r() * 6, amp: 0.4 + r() * 0.6 });
  }
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group();
    const n = 3 + ((r() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1 + r() * 1.4, 0), cloudM);
      s.position.set(k * 1.4 - n * 0.7, r() * 0.6, (r() - 0.5) * 1.2);
      g.add(s);
    }
    const R = Math.max(size.x, size.z) * 0.6 + 8 + r() * 50;
    const a = r() * Math.PI * 2;
    g.position.set(c.x + Math.cos(a) * R, box3.min.y - 8 + r() * (size.y + 30), c.z + Math.sin(a) * R);
    group.add(g);
    anim.push({ o: g, drift: 0.3 + r() * 0.5, x0: g.position.x, ph: r() * 100 });
  }
  // The giant frying pan everything floats above. Fall off the course and you land in it.
  group.add(buildPan(course.pan, course.spawn.heading, anim, r, season));
  return anim;
}

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

function buildPan(pan, heading, anim, r, season) {
  const g = new THREE.Group();
  const iron = lam(0x34343c), ironLite = lam(0x5c5c68), ironDark = lam(0x22222a);
  for (const m of [iron, ironLite, ironDark]) m.userData.surf = 'iron';
  const { R } = pan;
  // body and cooking surface
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.5, R * 0.96, 2.5, 72), ironDark);
  base.position.y = -1.3; g.add(base);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 72), Object.assign(new THREE.MeshPhongMaterial({ color: 0x45454f, shininess: 70, specular: 0x8a8a98, flatShading: true }), { userData: { surf: 'panfloor' } }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  for (let i = 0; i < 9; i++) {
    const o = new THREE.Mesh(new THREE.CircleGeometry(2 + r() * 6, 16), basic(0xc8b878, { transparent: true, opacity: 0.12, depthWrite: false }));
    o.userData.hdSwap = 'grease';
    o.rotation.x = -Math.PI / 2; const a = r() * 6.28, d = r() * R * 0.8;
    o.position.set(Math.cos(a) * d, 0.03, Math.sin(a) * d); g.add(o);
  }
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 3, R, 5, 72, 1, true), Object.assign(new THREE.MeshLambertMaterial({ color: 0x3a3a44, side: THREE.DoubleSide, flatShading: true }), { userData: { surf: 'iron' } }));
  wall.position.y = 2.5; g.add(wall);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R + 3, 0.7, 6, 72), ironLite);
  lip.rotation.x = Math.PI / 2; lip.position.y = 5; g.add(lip);
  // the long handle, pointing ahead of the start so it runs off toward the horizon
  if (!pan.customHandle) {
    const hd = new THREE.Group();
    const len = R * 1.5;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, len), iron); bar.position.set(0, 0, len / 2); hd.add(bar);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(3, 0.6, len - 6), ironLite); ridge.position.set(0, 1.3, len / 2 + 1); hd.add(ridge);
    const hole = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.9, 6, 16), iron); hole.rotation.x = Math.PI / 2; hole.position.set(0, 0, len + 1.2); hd.add(hole);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 3), iron); cap.position.set(0, 0, len - 1.4); hd.add(cap);
    for (const sx of [-2, 2]) { const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 8), ironLite); rv.position.set(sx, 1.4, 3); hd.add(rv); }
    hd.rotation.y = heading; hd.position.set(Math.sin(heading) * (R + 2), 4, Math.cos(heading) * (R + 2));
    hd.rotateX(-0.12);
    g.add(hd);
  }
  // a big pat of butter, melting. (Land on it and it saves you. Shh.)
  const ba = heading + 2.2, bx = Math.sin(ba) * R * 0.45, bz = Math.cos(ba) * R * 0.45;
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(9, 20), basic(0xffe27a, { transparent: true, opacity: 0.55, depthWrite: false }));
  puddle.userData.hdSwap = 'butterPuddle';
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(bx, 0.05, bz); g.add(puddle);
  const butter = new THREE.Mesh(new THREE.BoxGeometry(9, 2.4, 6.5), lam(0xfff1a8, { emissive: 0x2a2400 }));
  butter.userData.hdSwap = 'butter';
  butter.position.set(bx, 1.1, bz); butter.rotation.y = 0.5; g.add(butter);
  pan.butter = { x: pan.x + bx, z: pan.z + bz, rot: 0.5, hx: 4.5, hz: 3.25, top: pan.y + 2.3, mesh: butter };
  // steam
  const puffTex = canvasTexture(64, 64, (c) => {
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  });
  puffTex.magFilter = THREE.LinearFilter;
  for (let i = 0; i < 14; i++) {
    const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0.3, depthWrite: false }));
    const a = r() * 6.28, d = r() * R * 0.85;
    w.position.set(Math.cos(a) * d, 1 + r() * 6, Math.sin(a) * d);
    g.add(w);
    anim.push({ o: w, steam: true, y0: 1, h: 6 + r() * 3, sp: 0.8 + r() * 1.0, base: 2 + r() * 2 });
  }
  // what the pan sits on, and the horizon around it
  ({ spring: kitchen, fall: kitchen, summer: barbecue, winter: campfire })[season](g, R, r, anim, heading, season);
  if (season === 'fall') bacon(g, R, r, heading);
  mistRing(g, R, r, season);
  g.position.set(pan.x, pan.y, pan.z);
  return g;
}

const TOP = -2.7; // where the pan's base sits, relative to the cooking surface

// A soft bank of low cloud around the pan, so the stove, counter and fire fade away gently
// instead of ending in hard edges against the sky.
let mistTex = null;
function mistRing(g, R, r, season) {
  if (!mistTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    for (let i = 0; i < 7; i++) {   // a lumpy cloud, not a perfect circle
      const cx = 40 + Math.random() * 48, cy = 44 + Math.random() * 40, rad = 26 + Math.random() * 22;
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    }
    mistTex = new THREE.CanvasTexture(c);
    mistTex.colorSpace = THREE.SRGBColorSpace;
  }
  const tint = new THREE.Color(SEASONS[season].fog).lerp(new THREE.Color(0xffffff), 0.45);
  const n = 46;
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: mistTex, color: tint, transparent: true, opacity: 0.65 + r() * 0.25, depthWrite: false });
    const s = new THREE.Sprite(m);
    const a = (i / n) * Math.PI * 2 + r() * 0.3, d = R * (1.8 + r() * 1.7);
    // never wide enough to drift over the pan itself
    const size = Math.min(R * (1.1 + r() * 1.3), (d - R * 1.2) / 0.8);
    s.scale.set(size * 1.6, size, 1);
    s.position.set(Math.cos(a) * d, TOP - 2 + r() * 7, Math.sin(a) * d);
    g.add(s);
  }
}

function grate(g, R, y) {
  const m = lam(0x1c1c21);
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(R * 2.5, 0.9, 1.3), m); b.position.y = y; b.rotation.y = (k * Math.PI) / 4; g.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.05, 0.7, 4, 48), m); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
}
function flames(g, anim, n, radius, y, cols, size) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.ConeGeometry(size * 0.35, size, 5), basic(cols[i % cols.length], { fog: false }));
    f.position.set(Math.cos(a) * radius, y + size / 2, Math.sin(a) * radius);
    g.add(f);
    anim.push({ o: f, flame: true, ph: Math.random() * 6 });
  }
}

// Spring and fall: a giant stovetop on a tiled kitchen counter, a kettle, salt and pepper.
function kitchen(g, R, r, anim, heading, season) {
  const fall = season === 'fall';
  const tile = canvasTexture(64, 64, (c) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = (x + y) % 2 ? (fall ? '#e9c9a0' : '#cfe8f7') : '#fbf7ee'; c.fillRect(x * 32, y * 32, 32, 32); }
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, 31, 64, 2); c.fillRect(31, 0, 2, 64);
  }, 90);
  const counterM = new THREE.MeshLambertMaterial({ map: tile });
  counterM.userData.surf = fall ? 'counterFall' : 'counter';
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), counterM);
  counter.rotation.x = -Math.PI / 2; counter.position.y = TOP - 3.05; g.add(counter);
  const stoveM = lam(fall ? 0x2e2a28 : 0xf3efe6);
  stoveM.userData.surf = 'stove';
  const stove = new THREE.Mesh(new THREE.BoxGeometry(R * 4.6, 3, R * 3.2), stoveM);
  const side = heading + Math.PI / 2;
  stove.position.set(Math.sin(side) * R * 0.75, TOP - 1.55, Math.cos(side) * R * 0.75); stove.rotation.y = heading; g.add(stove);
  grate(g, R, TOP - 0.45);
  flames(g, anim, 30, R * 0.55, TOP - 0.2, [0x4aa3ff, 0x8fd3ff, 0x2f7fff], 3);
  // kettle on the next burner
  const kx = Math.sin(side) * R * 2.9, kz = Math.cos(side) * R * 2.9;
  const kettle = new THREE.Group();
  const col = fall ? 0xe07a2f : 0xe8493f;
  const enamel = lam(col); enamel.userData.hdLook = 'enamel';
  const body = new THREE.Mesh(new THREE.SphereGeometry(R * 0.5, 18, 12), enamel); body.scale.y = 0.8; body.position.y = R * 0.38; kettle.add(body);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.22, R * 0.28, R * 0.08, 16), enamel); lid.position.y = R * 0.78; kettle.add(lid);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(R * 0.06, 8, 6), lam(0x2b2b2b)); knob.position.y = R * 0.85; kettle.add(knob);
  const hdl = new THREE.Mesh(new THREE.TorusGeometry(R * 0.3, R * 0.035, 6, 16, Math.PI), lam(0x2b2b2b)); hdl.position.y = R * 0.78; kettle.add(hdl);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.04, R * 0.1, R * 0.5, 8), enamel); spout.position.set(R * 0.5, R * 0.5, 0); spout.rotation.z = -0.9; kettle.add(spout);
  kettle.position.set(kx, TOP - 3, kz); kettle.scale.setScalar(0.62); kettle.rotation.y = r() * 6; g.add(kettle);
  // salt and pepper on the counter
  const shaker = (col, ang, dist) => {
    const s = new THREE.Group();
    const h = R * 0.38, rad = R * 0.11;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, h, 16), lam(col)); b.position.y = h / 2; s.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.02, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xc9ced8)); cap.position.y = h; s.add(cap);
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.1, 6), basic(0x222222)); d.position.set(Math.cos(i * 1.256) * rad * 0.4, h + rad * 0.92, Math.sin(i * 1.256) * rad * 0.4); d.rotation.x = -Math.PI / 2; s.add(d); }
    s.position.set(Math.sin(ang) * dist, TOP - 3, Math.cos(ang) * dist);
    g.add(s);
  };
  shaker(0xfbfbf8, heading + Math.PI * 0.72, R * 3.2);
  shaker(0x3a3a3a, heading + Math.PI * 0.78, R * 3.35);
  // a wooden spoon
  const spoon = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.BoxGeometry(R * 0.09, R * 0.06, R * 1.6), lam(0xc98b55)); stick.position.z = R * 0.8; spoon.add(stick);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(R * 0.22, 12, 8), lam(0xc98b55)); bowl.scale.set(1, 0.25, 1.4); spoon.add(bowl);
  spoon.position.set(Math.sin(heading - 2) * R * 2.8, TOP - 2.9, Math.cos(heading - 2) * R * 2.3); spoon.rotation.y = heading + 0.6;
  g.add(spoon);
}

function bacon(g, R, r, heading) {
  const tex = canvasTexture(8, 64, (c) => {
    const rows = ['#b8402a', '#f4c6b0', '#c84a3a', '#e88a7a', '#a8352a', '#f4c6b0', '#c84a3a'];
    rows.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, (i * 64) / rows.length, 8, 64 / rows.length + 1); });
  });
  tex.magFilter = THREE.LinearFilter;
  for (let i = 0; i < 3; i++) {
    const len = R * 0.55, wid = R * 0.11;
    const geo = new THREE.PlaneGeometry(len, wid, 28, 1);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(pos.getX(k) / len * Math.PI * 5) * R * 0.02);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
    m.userData.hdSwap = 'bacon';
    m.rotation.x = -Math.PI / 2; m.rotation.z = heading + 0.3 + i * 0.25;
    const a = heading - 1.2 - i * 0.5, d = R * (0.35 + i * 0.12);
    m.position.set(Math.sin(a) * d, 0.6, Math.cos(a) * d);
    g.add(m);
  }
}

// Summer: a beach barbecue. The pan sits on a red kettle grill over glowing coals.
function barbecue(g, R, r, anim, heading) {
  const bowlR = R * 1.12;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(bowlR, 40, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc8302a, side: THREE.DoubleSide, flatShading: true }));
  bowl.position.y = TOP - 1; g.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(bowlR, 0.9, 6, 48), lam(0x2b2b2b)); rim.rotation.x = Math.PI / 2; rim.position.y = TOP - 1; g.add(rim);
  grate(g, R, TOP - 0.45);
  for (let i = 0; i < 60; i++) {
    const a = r() * 6.28, d = R * (0.98 + r() * 0.1);
    const hot = r() < 0.6;
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + r() * 1.4, 0), hot ? basic(r() < 0.5 ? 0xff7a1e : 0xffb03a, { fog: false }) : lam(0x3a2a20));
    c.position.set(Math.cos(a) * d, TOP - 2.2 - r(), Math.sin(a) * d); g.add(c);
    if (hot) anim.push({ o: c, flame: true, ph: r() * 6, glow: true });
  }
  const ground = TOP - bowlR - R * 0.6;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.04, R * 0.04, R * 1.3, 8), lam(0x2b2b2b));
    leg.position.set(Math.cos(a) * bowlR * 0.55, ground + R * 0.62, Math.sin(a) * bowlR * 0.55);
    leg.rotation.z = Math.cos(a) * 0.25; leg.rotation.x = -Math.sin(a) * 0.25; g.add(leg);
  }
  const sand = new THREE.Mesh(new THREE.CircleGeometry(900, 40), lam(0xf2d79b)); sand.rotation.x = -Math.PI / 2; sand.position.y = ground; g.add(sand);
  const sea = new THREE.Mesh(new THREE.RingGeometry(R * 3.6, 900, 48), lam(0x3fa9e8)); sea.rotation.x = -Math.PI / 2; sea.position.y = ground + 0.2; g.add(sea);
  // beach umbrella, ball, cooler and a surfboard
  const ua = heading + 2.4, ud = R * 2.2;
  const um = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.03, R * 0.03, R * 1.4, 8), lam(0xffffff)); pole.position.y = R * 0.7; um.add(pole);
  const stripes = canvasTexture(64, 8, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff6b6b'; c.fillRect(i * 8, 0, 8, 8); } });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(R * 0.8, R * 0.35, 16, 1, true), new THREE.MeshLambertMaterial({ map: stripes, side: THREE.DoubleSide }));
  canopy.position.y = R * 1.4; um.add(canopy);
  um.position.set(Math.sin(ua) * ud, ground, Math.cos(ua) * ud); um.rotation.z = 0.12; g.add(um);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R * 0.18, 12, 8), new THREE.MeshLambertMaterial({ map: stripes }));
  ball.position.set(Math.sin(ua + 0.25) * ud * 0.95, ground + R * 0.18, Math.cos(ua + 0.25) * ud * 0.95); g.add(ball);
  const cooler = new THREE.Mesh(new THREE.BoxGeometry(R * 0.5, R * 0.32, R * 0.32), lam(0x4aa3ff));
  cooler.position.set(Math.sin(ua - 0.3) * ud, ground + R * 0.16, Math.cos(ua - 0.3) * ud); g.add(cooler);
  const lidc = new THREE.Mesh(new THREE.BoxGeometry(R * 0.52, R * 0.07, R * 0.34), lam(0xffffff)); lidc.position.copy(cooler.position).add(new THREE.Vector3(0, R * 0.19, 0)); g.add(lidc);
  const board = new THREE.Mesh(new THREE.CapsuleGeometry(R * 0.14, R * 0.9, 4, 10), lam(0xffd23c)); board.scale.z = 0.25;
  board.position.set(Math.sin(heading - 2.3) * R * 2.4, ground + R * 0.55, Math.cos(heading - 2.3) * R * 2.4); board.rotation.z = 0.15; g.add(board);
  for (let i = 0; i < 6; i++) {
    const t = makeTree('palm', r, SEASONS.summer); t.scale.setScalar(R * 0.2);
    const a = heading + 3.6 + i * 0.5, d = R * (2.8 + r());
    t.position.set(Math.sin(a) * d, ground, Math.cos(a) * d); g.add(t);
  }
}

// Winter: a skillet over a campfire in the snow, with a snowman watching.
function campfire(g, R, r, anim, heading) {
  const ground = TOP - R * 0.75;
  const snow = new THREE.Mesh(new THREE.CircleGeometry(900, 40), lam(0xf4f8ff)); snow.rotation.x = -Math.PI / 2; snow.position.y = ground; g.add(snow);
  const logM = lam(0x7a4a2c);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    // each log runs from the snow up to just under the pan's base, never through it
    const lo = new THREE.Vector3(Math.cos(a) * R * 0.5, ground, Math.sin(a) * R * 0.5);
    const hi = new THREE.Vector3(Math.cos(a) * R * 0.1, TOP - 1.5, Math.sin(a) * R * 0.1);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.07, R * 0.08, lo.distanceTo(hi), 8), logM);
    log.position.copy(lo).add(hi).multiplyScalar(0.5);
    log.lookAt(hi); log.rotateX(Math.PI / 2);
    g.add(log);
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.IcosahedronGeometry(R * (0.09 + r() * 0.04), 0), lam(0x8a8a96));
    st.position.set(Math.cos(a) * R * 0.85, ground + R * 0.05, Math.sin(a) * R * 0.85); g.add(st);
  }
  // flames licking up under the pan
  const cols = [0xff7a1e, 0xffb03a, 0xffe066, 0xff5a1e];
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, d = r() * R * 0.45, h = R * (0.25 + r() * 0.35);
    const f = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h, 5), basic(cols[i % 4], { fog: false }));
    f.position.set(Math.cos(a) * d, TOP - h / 2 - 0.5, Math.sin(a) * d); g.add(f);
    anim.push({ o: f, flame: true, ph: r() * 6 });
  }
  // snowman
  const sm = new THREE.Group(), white = lam(0xffffff);
  [[0.42, 0.42], [0.32, 1.06], [0.24, 1.55]].forEach(([rr, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(R * rr, 16, 12), white); b.position.y = R * y; sm.add(b); });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(R * 0.05, R * 0.3, 8), lam(0xff8a1e)); nose.rotation.x = Math.PI / 2; nose.position.set(0, R * 1.55, R * 0.32); sm.add(nose);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(R * 0.035, 6, 4), lam(0x1d1208)); e.position.set(sx * R * 0.08, R * 1.65, R * 0.21); sm.add(e); }
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.16, R * 0.16, R * 0.3, 14), lam(0x2b2b2b)); hat.position.y = R * 1.9; sm.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.26, R * 0.26, R * 0.04, 14), lam(0x2b2b2b)); brim.position.y = R * 1.76; sm.add(brim);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(R * 0.26, R * 0.06, 6, 16), lam(0xe8302f)); scarf.rotation.x = Math.PI / 2; scarf.position.y = R * 1.33; sm.add(scarf);
  const sa = heading + 2.5;
  sm.scale.setScalar(0.45);
  sm.position.set(Math.sin(sa) * R * 3.0, ground, Math.cos(sa) * R * 3.0); sm.rotation.y = sa + Math.PI; g.add(sm);
  for (let i = 0; i < 12; i++) {
    const t = makeTree('pine', r, SEASONS.winter); t.scale.setScalar(R * (0.12 + r() * 0.08));
    const a = r() * 6.28, d = R * (2.0 + r() * 1.6);
    if (Math.abs(Math.atan2(Math.sin(a - heading), Math.cos(a - heading))) < 0.5) continue; // keep the handle's view clear
    t.position.set(Math.sin(a) * d, ground, Math.cos(a) * d); g.add(t);
  }
}

// Big set pieces that levels can ask for (lighthouse in the middle of a spiral, etc).
export function buildProp(type, pos, season) {
  const g = new THREE.Group();
  if (type === 'lighthouse' || type === 'tower') {
    const h = pos.h ?? 14;
    const bands = Math.ceil(h / 1.6);
    const winter = season === 'winter';
    for (let i = 0; i < bands; i++) {
      const col = winter ? (i % 2 ? 0x8fb8e8 : 0xffffff) : (i % 2 ? 0xffffff : 0xe8493f);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5 - i * 0.03, 1.55 - i * 0.03, 1.6, 10), lam(col));
      m.position.y = i * 1.6 + 0.8; g.add(m);
    }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0xfff3a0 }));
    lamp.position.y = bands * 1.6 + 0.55; g.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.2, 8), lam(winter ? 0xffffff : 0xe8493f));
    roof.position.y = bands * 1.6 + 1.7; g.add(roof);
  }
  g.position.set(pos.x, pos.y, pos.z);
  return g;
}

const wrap = (v, c, h) => { let r = (v - c + h) % (2 * h); if (r < 0) r += 2 * h; return c + r - h; };

// Weather: a box of particles that follows the camera.
export class Weather {
  constructor(scene, season) {
    const W = SEASONS[season].weather;
    this.kind = W.kind;
    this.n = W.count;
    const geo = W.kind === 'snow' ? new THREE.PlaneGeometry(0.09, 0.09)
      : W.kind === 'fluff' ? new THREE.PlaneGeometry(0.07, 0.07)
        : new THREE.PlaneGeometry(0.16, 0.1);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.n);
    this.mesh.frustumCulled = false;
    this.p = [];
    const col = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      this.p.push({
        x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 18, z: (Math.random() - 0.5) * 30,
        ph: Math.random() * 6, spin: 1 + Math.random() * 3, fall: this.fallSpeed() * (0.7 + Math.random() * 0.6),
      });
      this.mesh.setColorAt(i, col.setHex(W.colors[i % W.colors.length]));
    }
    this.dummy = new THREE.Object3D();
    this.t = 0;
    scene.add(this.mesh);
  }
  fallSpeed() { return { snow: 1.4, petals: 0.9, leaves: 1.2, fluff: 0.25 }[this.kind]; }
  update(dt, cam) {
    this.t += dt;
    const d = this.dummy;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i];
      q.y -= q.fall * dt;
      const sway = this.kind === 'fluff' ? 0.5 : 0.9;
      q.x += Math.sin(this.t * 0.8 + q.ph) * sway * dt + (this.kind === 'leaves' ? 0.4 * dt : 0);
      // particles live in the world (so they parallax), wrapped into a box around the camera
      d.position.set(wrap(q.x, cam.x, 15), wrap(q.y, cam.y, 9), wrap(q.z, cam.z, 15));
      d.rotation.set(this.t * q.spin + q.ph, this.t * q.spin * 0.7, q.ph);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
