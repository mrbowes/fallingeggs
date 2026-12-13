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
  const cloudM = lam(0xffffff, { emissive: 0x404448 });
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
    g.position.set(c.x + Math.cos(a) * R, c.y - size.y * 0.3 + (r() - 0.5) * size.y * 1.2, c.z + Math.sin(a) * R);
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
  const R = Math.max(size.x, size.z) * 0.5 + 24;
  course.pan = { x: c.x, z: c.z, y: course.killY, R };
  group.add(buildPan(course.pan, course.spawn.heading, anim, r));
  return anim;
}

function buildPan(pan, heading, anim, r) {
  const g = new THREE.Group();
  const iron = lam(0x34343c), ironLite = lam(0x5c5c68), ironDark = lam(0x22222a);
  const { R } = pan;
  // body and cooking surface
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.5, R * 0.96, 2.5, 72), ironDark);
  base.position.y = -1.3; g.add(base);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshPhongMaterial({ color: 0x45454f, shininess: 70, specular: 0x8a8a98, flatShading: true }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // a little oil sheen
  for (let i = 0; i < 9; i++) {
    const o = new THREE.Mesh(new THREE.CircleGeometry(2 + r() * 6, 16), new THREE.MeshBasicMaterial({ color: 0xc8b878, transparent: true, opacity: 0.12, depthWrite: false }));
    o.rotation.x = -Math.PI / 2; const a = r() * 6.28, d = r() * R * 0.8;
    o.position.set(Math.cos(a) * d, 0.03, Math.sin(a) * d); g.add(o);
  }
  // sloped wall and rolled lip
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 3, R, 5, 72, 1, true), new THREE.MeshLambertMaterial({ color: 0x3a3a44, side: THREE.DoubleSide, flatShading: true }));
  wall.position.y = 2.5; g.add(wall);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R + 3, 0.7, 6, 72), ironLite);
  lip.rotation.x = Math.PI / 2; lip.position.y = 5; g.add(lip);
  // the long handle, pointing ahead of the start so it runs off toward the horizon
  const hd = new THREE.Group();
  const len = R * 1.5;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, len), iron);
  bar.position.set(0, 0, len / 2); hd.add(bar);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(3, 0.6, len - 6), ironLite);
  ridge.position.set(0, 1.3, len / 2 + 1); hd.add(ridge);
  const hole = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.9, 6, 16), iron);
  hole.rotation.x = Math.PI / 2; hole.position.set(0, 0, len + 1.2); hd.add(hole);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 3), iron); cap.position.set(0, 0, len - 1.4); hd.add(cap);
  for (const sx of [-2, 2]) { const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 8), ironLite); rv.position.set(sx, 1.4, 3); hd.add(rv); }
  hd.rotation.y = heading; hd.position.set(Math.sin(heading) * (R + 2), 4, Math.cos(heading) * (R + 2));
  hd.rotateX(-0.12);
  g.add(hd);
  // a pat of butter, melting
  const bx = Math.sin(heading + 2.2) * R * 0.45, bz = Math.cos(heading + 2.2) * R * 0.45;
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(7, 20), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.55, depthWrite: false }));
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(bx, 0.05, bz); g.add(puddle);
  const butter = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 4.2), lam(0xfff1a8, { emissive: 0x2a2400 }));
  butter.position.set(bx, 1.0, bz); butter.rotation.y = 0.5; butter.rotation.z = 0.05; g.add(butter);
  // steam: soft round puffs rising off the hot iron
  const pc = document.createElement('canvas'); pc.width = pc.height = 64;
  const pg = pc.getContext('2d'); const gr = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  pg.fillStyle = gr; pg.fillRect(0, 0, 64, 64);
  const puffTex = new THREE.CanvasTexture(pc);
  for (let i = 0; i < 16; i++) {
    const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0.3, depthWrite: false }));
    const a = r() * 6.28, d = r() * R * 0.85;
    w.position.set(Math.cos(a) * d, 1 + r() * 10, Math.sin(a) * d);
    w.scale.setScalar(4);
    g.add(w);
    anim.push({ o: w, steam: true, y0: 1, h: 12 + r() * 6, sp: 1.2 + r() * 1.5, base: 3 + r() * 3 });
  }
  g.position.set(pan.x, pan.y, pan.z);
  return g;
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
