import * as THREE from 'three';

// ---------- Shape ----------
// A real egg profile: long axis on Y, blunt end at the bottom.
// r(t) = b sin t (1 + k cos t), y = -a cos t, t in [0, PI].
export const EGG_A = 0.56; // half length
export const EGG_B = 0.4;  // max radius-ish
const EGG_K = 0.15;
export const EGG_RADIUS = 0.42; // rough radius used for ground clearance

function profile(n, a = EGG_A, b = EGG_B, k = EGG_K, t0 = 0, t1 = Math.PI) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * (i / n);
    const r = Math.max(0, b * Math.sin(t) * (1 + k * Math.cos(t)));
    pts.push(new THREE.Vector2(i === 0 && t0 === 0 ? 0 : i === n && t1 === Math.PI ? 0 : r, -a * Math.cos(t)));
  }
  return pts;
}

// Points for the physics convex hull (slightly shrunk for a rounded hull).
export function eggHullPoints() {
  const border = 0.025;
  const prof = profile(18, EGG_A - border, EGG_B - border);
  const out = [];
  const seg = 28;
  for (const p of prof) {
    if (p.x < 1e-4) { out.push(0, p.y, 0); continue; }
    for (let i = 0; i < seg; i++) {
      const phi = (i / seg) * Math.PI * 2;
      out.push(p.x * Math.sin(phi), p.y, p.x * Math.cos(phi));
    }
  }
  return { points: new Float32Array(out), border };
}

// ---------- Shell looks (cosmetic RNG) ----------
export const SHELLS = [
  { id: 'white', name: 'White', base: '#fbf5ea', spots: null, w: 30 },
  { id: 'brown', name: 'Brown', base: '#d9a073', spots: '#b97c4f', w: 30 },
  { id: 'blue', name: 'Robin blue', base: '#aee3df', spots: '#6aa9a5', w: 14 },
  { id: 'speckled', name: 'Speckled', base: '#f1e2c5', spots: '#6b4426', w: 14, many: true },
  { id: 'olive', name: 'Olive', base: '#c3d39a', spots: '#8a9d5c', w: 8 },
  { id: 'choc', name: 'Chocolate', base: '#7a4a2c', spots: '#5d341b', w: 3 },
  { id: 'gold', name: 'Golden', base: '#ffd34d', spots: '#f2a900', w: 1, metal: true },
];
export function rollShell(rand = Math.random) {
  const total = SHELLS.reduce((s, x) => s + x.w, 0);
  let r = rand() * total;
  for (const s of SHELLS) { if ((r -= s.w) <= 0) return s; }
  return SHELLS[0];
}

// ---------- Egg visual with a crack canvas ----------
export class EggVisual {
  constructor(shell) {
    this.shell = shell;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512; this.canvas.height = 256;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.paintBase();
    this.geo = new THREE.LatheGeometry(profile(40), 48);
    this.mat = new THREE.MeshStandardMaterial({
      map: this.tex, roughness: shell.metal ? 0.25 : 0.62, metalness: shell.metal ? 0.65 : 0.0,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = true;
    this.damage = 0;
  }

  paintBase() {
    const { g } = this;
    const W = 512, H = 256, s = this.shell;
    g.fillStyle = s.base; g.fillRect(0, 0, W, H);
    // subtle mottling
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.035})`;
      const r = 2 + Math.random() * 10;
      g.beginPath(); g.arc(Math.random() * W, Math.random() * H, r, 0, 7); g.fill();
    }
    if (s.spots) {
      const n = s.many ? 260 : 50;
      for (let i = 0; i < n; i++) {
        g.fillStyle = s.spots; g.globalAlpha = 0.35 + Math.random() * 0.5;
        const r = s.many ? 1 + Math.random() * 3.5 : 1 + Math.random() * 2;
        g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, r * 1.4, r, Math.random() * 3, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    this.tex.needsUpdate = true;
  }

  // dirLocal: unit vector in egg-local space pointing at the impact spot.
  crackAt(dirLocal, severity) {
    const u = ((Math.atan2(dirLocal.x, dirLocal.z) / (Math.PI * 2)) + 1) % 1;
    const v = Math.acos(THREE.MathUtils.clamp(-dirLocal.y, -1, 1)) / Math.PI;
    const x = u * 512, y = (1 - v) * 256;
    this.drawCrack(x, y, severity);
  }

  drawCrack(x, y, severity) {
    const g = this.g;
    const branches = 2 + Math.round(severity * 4);
    const len = 14 + severity * 110;
    const dark = this.shell.id === 'choc' ? '#2a1408' : '#4a3020';
    for (const ox of [-512, 0, 512]) {
      for (let b = 0; b < branches; b++) {
        this._branch(x + ox, y, Math.random() * Math.PI * 2, len * (0.5 + Math.random() * 0.6), 2.4, dark, 0);
      }
      // a little dent at the centre
      g.fillStyle = 'rgba(60,40,20,.35)';
      g.beginPath(); g.arc(x + ox, y, 2 + severity * 5, 0, 7); g.fill();
    }
    this.tex.needsUpdate = true;
  }

  _branch(x, y, ang, len, width, color, depth) {
    const g = this.g;
    let px = x, py = y, travelled = 0;
    const pts = [[px, py]];
    while (travelled < len) {
      const step = 5 + Math.random() * 7;
      ang += (Math.random() - 0.5) * 1.1;
      px += Math.cos(ang) * step; py += Math.sin(ang) * step * 0.75;
      travelled += step;
      pts.push([px, py]);
      if (depth < 2 && Math.random() < 0.16) this._branch(px, py, ang + (Math.random() < 0.5 ? 0.9 : -0.9), (len - travelled) * 0.6, width * 0.7, color, depth + 1);
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = width + 1.6;
    g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b + 1) : g.moveTo(a, b + 1))); g.stroke();
    g.strokeStyle = color; g.lineWidth = width;
    g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
  }

  // Two halves with a zig-zag rim, for hatching.
  makeHalves() {
    const n = 40, cutT = Math.PI * 0.6, teeth = 14;
    const lowP = profile(Math.round(n * 0.6), EGG_A, EGG_B, EGG_K, 0, cutT);
    const capP = profile(Math.round(n * 0.4), EGG_A, EGG_B, EGG_K, cutT, Math.PI);
    const seg = teeth * 2;
    const mk = (pts, rimIndex) => {
      const geo = new THREE.LatheGeometry(pts, seg);
      const pos = geo.attributes.position;
      for (let i = 0; i <= seg; i++) {
        const idx = i * pts.length + rimIndex;
        pos.setY(idx, pos.getY(idx) + (i % 2 ? 0.07 : -0.05));
      }
      geo.computeVertexNormals();
      return geo;
    };
    const lowGeo = mk(lowP, lowP.length - 1);
    const capGeo = mk(capP, 0);
    const inner = new THREE.MeshLambertMaterial({ color: 0xfff8ea, side: THREE.BackSide });
    const outer = this.mat;
    const build = (geo) => {
      const grp = new THREE.Group();
      const a = new THREE.Mesh(geo, outer); a.castShadow = true;
      const b = new THREE.Mesh(geo, inner);
      grp.add(a, b);
      return grp;
    };
    return { low: build(lowGeo), cap: build(capGeo) };
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

// ---------- Splat: shards + yolk ----------
export class Splat {
  constructor(parent, pos, normal, gravity, shellColor, opts = {}) {
    this.fried = !!opts.fried;
    this.group = new THREE.Group();
    parent.add(this.group);
    this.t = 0;
    this.gravity = gravity.clone();
    this.floorN = normal.clone().normalize();
    this.floorP = this.fried ? pos.clone().addScaledVector(this.floorN, -0.4) : pos.clone().addScaledVector(this.floorN, -0.38);
    this.shards = [];
    const shellMat = new THREE.MeshLambertMaterial({ color: shellColor, side: THREE.DoubleSide, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const shape = new THREE.Shape();
      const k = 3 + ((Math.random() * 3) | 0), r = 0.11 + Math.random() * 0.15;
      for (let j = 0; j < k; j++) {
        const a = (j / k) * Math.PI * 2 + Math.random() * 0.6, rr = r * (0.6 + Math.random() * 0.6);
        j ? shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), shellMat);
      m.castShadow = true;
      m.position.copy(pos).add(new THREE.Vector3().randomDirection().multiplyScalar(0.25));
      const v = new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 4).addScaledVector(this.floorN, 3 + Math.random() * 2);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.shards.push({ m, v, w: new THREE.Vector3().randomDirection().multiplyScalar(10), rest: false });
      this.group.add(m);
    }
    // goo
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.floorN);
    this.white = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshLambertMaterial({ color: 0xfff3cf, emissive: 0x2a2410 }));
    this.white.geometry.rotateX(-Math.PI / 2);
    this.white.userData.hdSwap = 'eggWhite';
    this.white.quaternion.copy(q);
    this.white.position.copy(this.floorP).addScaledVector(this.floorN, 0.02);
    this.white.scale.setScalar(0.01);
    this.yolk = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 12), new THREE.MeshStandardMaterial({ color: 0xffb000, roughness: 0.25, emissive: 0x4a2a00 }));
    this.yolk.userData.hdSwap = 'yolk';
    this.yolk.quaternion.copy(q);
    this.yolk.position.copy(this.floorP).addScaledVector(this.floorN, 0.06);
    this.yolk.scale.set(0.01, 0.01, 0.01);
    this.group.add(this.white, this.yolk);
    if (this.fried) {
      // crispy golden-brown lace round the edge
      this.crisp = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.12, 24), new THREE.MeshLambertMaterial({ color: 0xc98b3a, side: THREE.DoubleSide }));
      this.crisp.geometry.rotateX(-Math.PI / 2);
      this.crisp.userData.hdSwap = 'crisp';
      this.crisp.quaternion.copy(q);
      this.crisp.position.copy(this.floorP).addScaledVector(this.floorN, 0.015);
      this.crisp.scale.setScalar(0.01);
      this.group.add(this.crisp);
      this.puffs = [];
      const pm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + Math.random() * 0.2, 0), pm.clone());
        m.position.copy(this.floorP).add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.1, (Math.random() - 0.5) * 2.4));
        this.puffs.push({ m, sp: 0.8 + Math.random(), y0: m.position.y, ph: Math.random() });
        this.group.add(m);
      }
    }
    this.blobs = [];
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.12 + Math.random() * 0.2, 10), this.white.material);
      s.geometry.rotateX(-Math.PI / 2);
      s.quaternion.copy(q);
      const off = new THREE.Vector3((Math.random() - 0.5) * 2.6, 0, (Math.random() - 0.5) * 2.6).applyQuaternion(q);
      s.position.copy(this.floorP).add(off).addScaledVector(this.floorN, 0.015);
      s.scale.setScalar(0.01);
      this.blobs.push(s); this.group.add(s);
    }
  }

  update(dt) {
    this.t += dt;
    const e = Math.min(1, this.t / 0.35), ease = 1 - (1 - e) ** 3;
    const big = this.fried ? 1.9 : 1.05;
    this.white.scale.setScalar(0.01 + ease * big);
    if (this.crisp) this.crisp.scale.setScalar(0.01 + ease * big);
    if (this.puffs) for (const p of this.puffs) {
      const k = ((this.t * p.sp * 0.5 + p.ph) % 1);
      p.m.position.y = p.y0 + k * 2.2; p.m.material.opacity = 0.45 * Math.sin(k * Math.PI); p.m.scale.setScalar(1 + k * 2);
    }
    this.yolk.scale.set(0.01 + ease, 0.01 + ease * 0.45, 0.01 + ease);
    this.blobs.forEach((b, i) => b.scale.setScalar(0.01 + Math.min(1, Math.max(0, (this.t - 0.05 * i) / 0.3))));
    const tmp = new THREE.Vector3();
    for (const s of this.shards) {
      if (s.rest) continue;
      s.v.addScaledVector(this.gravity, dt);
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt;
      const h = tmp.copy(s.m.position).sub(this.floorP).dot(this.floorN);
      const lateral = tmp.copy(s.m.position).sub(this.floorP).addScaledVector(this.floorN, -h).length();
      if (h < 0.02 && lateral < 2.2 && this.t < 3) {
        const vn = s.v.dot(this.floorN);
        if (vn < 0) {
          s.m.position.addScaledVector(this.floorN, 0.02 - h);
          s.v.addScaledVector(this.floorN, -vn * 1.35).multiplyScalar(0.55);
          s.w.multiplyScalar(0.5);
          if (s.v.length() < 0.4) s.rest = true;
        }
      }
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose?.(); });
  }
}
