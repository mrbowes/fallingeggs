import * as THREE from 'three';

// CourseBuilder: a little "turtle" that lays down track pieces.
// Heading is a yaw angle; forward = (sin h, 0, cos h). Turning right = h - 90deg.
// Every piece is described in a local frame (x across, y up from the surface, z along)
// and converted to world boxes, so levels read like directions:
//   b.straight({ len: 10, drop: 1 }).turn('R').straight(...)

const UP = new THREE.Vector3(0, 1, 0);
const AX = new THREE.Vector3(1, 0, 0);
const THICK = 0.6;
const WALL_T = 0.3;

export class CourseBuilder {
  constructor(opts = {}) {
    this.p = new THREE.Vector3(0, 0, 0);
    this.h = 0;
    this.w = opts.w ?? 3;
    this.mat = opts.mat ?? 'grass';
    this.wallMat = opts.wallMat ?? 'wood';
    this.wallH = opts.wallH ?? 0.55;
    this.boxes = [];
    this.cyls = [];
    this.movers = [];
    this.tips = [];
    this.decor = [];
    this.spawn = null;
    this.finishZone = null;
    this.lowest = Infinity;
    this.path = []; // centre-line waypoints (handy for tests and future ghost/AI)
  }

  fwd(h = this.h) { return new THREE.Vector3(Math.sin(h), 0, Math.cos(h)); }
  frameQ(h, pitch = 0) {
    const qy = new THREE.Quaternion().setFromAxisAngle(UP, h);
    const qx = new THREE.Quaternion().setFromAxisAngle(AX, pitch);
    return qy.multiply(qx);
  }
  toWorld(origin, q, local) { return local.clone().applyQuaternion(q).add(origin); }

  addBox(origin, q, center, half, surf, extra = {}) {
    const pos = this.toWorld(origin, q, center);
    this.boxes.push({ pos, quat: q.clone(), half: half.clone(), surf, ...extra });
    this.lowest = Math.min(this.lowest, pos.y - half.y - 1);
  }

  // Walls spec: true | false | 'L' | 'R' | {L,R}
  _walls(spec) {
    if (spec === false) return { L: false, R: false };
    if (spec === true || spec === undefined) return { L: true, R: true };
    if (spec === 'L') return { L: true, R: false };
    if (spec === 'R') return { L: false, R: true };
    return spec;
  }

  start({ x = 0, y = 30, z = 0, heading = 0, w, mat = 'hay', len } = {}) {
    this.p.set(x, y, z);
    this.h = heading;
    if (w) this.w = w;
    const L = len ?? this.w + 1;
    // start pad: walls on back and both sides
    this.pad({ len: L, mat, walls: { L: true, R: true, back: true } });
    const f = this.fwd();
    this.spawn = { pos: this.p.clone().addScaledVector(f, -L * 0.55).add(new THREE.Vector3(0, 0.6, 0)), heading: this.h };
    return this;
  }

  // A flat pad of length `len` (defaults to width) laid ahead.
  pad({ len, w = this.w, mat = this.mat, wallMat = this.wallMat, walls = {}, wallH = this.wallH } = {}) {
    len = len ?? w;
    const q = this.frameQ(this.h);
    const o = this.p.clone();
    this.addBox(o, q, new THREE.Vector3(0, -THICK / 2, len / 2), new THREE.Vector3(w / 2, THICK / 2, len / 2 + 0.02), mat);
    const wh = (wallH + THICK) / 2, wy = (wallH - THICK) / 2;
    if (walls.L) this.addBox(o, q, new THREE.Vector3(w / 2 + WALL_T / 2, wy, len / 2), new THREE.Vector3(WALL_T / 2, wh, len / 2), wallMat, { wall: true });
    if (walls.R) this.addBox(o, q, new THREE.Vector3(-w / 2 - WALL_T / 2, wy, len / 2), new THREE.Vector3(WALL_T / 2, wh, len / 2), wallMat, { wall: true });
    // back/front: true for a full wall, or a number to leave a centred gap of that width
    const endWall = (spec, z) => {
      if (!spec) return;
      if (spec === true) { this.addBox(o, q, new THREE.Vector3(0, wy, z), new THREE.Vector3(w / 2 + WALL_T, wh, WALL_T / 2), wallMat, { wall: true }); return; }
      const seg = (w + 2 * WALL_T - spec) / 2;
      for (const s of [-1, 1]) this.addBox(o, q, new THREE.Vector3(s * (spec / 2 + seg / 2), wy, z), new THREE.Vector3(seg / 2, wh, WALL_T / 2), wallMat, { wall: true });
    };
    endWall(walls.back, -WALL_T / 2);
    endWall(walls.front, len + WALL_T / 2);
    const frame = { o, q, len, w };
    this.p.addScaledVector(this.fwd(), len);
    this.path.push(this.p.clone());
    this._last = frame;
    return this;
  }

  // Straight ramp. drop > 0 goes downhill.
  straight({ len = 8, drop = 0, w = this.w, mat = this.mat, wallMat = this.wallMat, walls, wallH = this.wallH, bank = 0 } = {}) {
    this.w = w;
    const pitch = Math.atan2(drop, len);
    const L = Math.hypot(len, drop);
    let q = this.frameQ(this.h, pitch);
    if (bank) q = q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), bank));
    const o = this.p.clone();
    this.addBox(o, q, new THREE.Vector3(0, -THICK / 2, L / 2), new THREE.Vector3(w / 2, THICK / 2, L / 2 + 0.06), mat);
    const ws = this._walls(walls);
    const wh = (wallH + THICK) / 2, wy = (wallH - THICK) / 2;
    if (ws.L) this.addBox(o, q, new THREE.Vector3(w / 2 + WALL_T / 2, wy, L / 2), new THREE.Vector3(WALL_T / 2, wh, L / 2 + 0.06), wallMat, { wall: true });
    if (ws.R) this.addBox(o, q, new THREE.Vector3(-w / 2 - WALL_T / 2, wy, L / 2), new THREE.Vector3(WALL_T / 2, wh, L / 2 + 0.06), wallMat, { wall: true });
    this._last = { o, q, len: L, w };
    this.p.addScaledVector(this.fwd(), len);
    this.p.y -= drop;
    this.path.push(this.p.clone());
    return this;
  }

  // Square corner pad then change heading. dir: 'L' or 'R'.
  turn(dir, { w = this.w, mat = this.mat, wallMat = this.wallMat, wallH = this.wallH } = {}) {
    const right = dir === 'R';
    // pad has a wall at the far end and on the outer side
    this.pad({ len: w, w, mat, wallMat, wallH, walls: { front: true, L: right, R: !right } });
    this.path.pop();
    const center = this.p.clone().addScaledVector(this.fwd(), -w / 2);
    this.path.push(center.clone());
    this.h += right ? -Math.PI / 2 : Math.PI / 2;
    this.p.copy(center).addScaledVector(this.fwd(), w / 2);
    return this;
  }

  // Floor ends; the next piece starts `fall` lower and `gap` further ahead.
  ledge({ fall = 2, gap = 0 } = {}) {
    this.p.addScaledVector(this.fwd(), gap);
    this.p.y -= fall;
    return this;
  }

  // Obstacles placed relative to the last piece (x across, z along its length).
  peg({ x = 0, z, r = 0.35, h = 1.0, mat = 'rubber' }) {
    const f = this._last;
    const pos = this.toWorld(f.o, f.q, new THREE.Vector3(x, h / 2 - 0.05, z ?? f.len / 2));
    this.cyls.push({ pos, quat: f.q.clone(), r, hh: h / 2, surf: mat });
    return this;
  }
  bump({ z, h = 0.18, depth = 0.5, mat = 'wood' }) {
    const f = this._last;
    this.addBox(f.o, f.q, new THREE.Vector3(0, h / 2 - 0.05, z), new THREE.Vector3(f.w / 2, h / 2, depth / 2), mat);
    return this;
  }
  block({ x = 0, z, w = 1, d = 1, h = 0.6, mat = 'stone' }) {
    const f = this._last;
    this.addBox(f.o, f.q, new THREE.Vector3(x, h / 2 - 0.05, z), new THREE.Vector3(w / 2, h / 2, d / 2), mat, { wall: true });
    return this;
  }

  // Rotating sweeper arm centered on the last piece.
  sweeper({ z, armLen, speed = 1.2, mat = 'rubber', h = 0.55, arms = 1, phase = 0 } = {}) {
    const f = this._last;
    armLen = armLen ?? f.w / 2 - 0.2;
    const pos = this.toWorld(f.o, f.q, new THREE.Vector3(0, h / 2, z ?? f.len / 2));
    const parts = [];
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI;
      const qa = new THREE.Quaternion().setFromAxisAngle(UP, a);
      parts.push({ type: 'box', pos: new THREE.Vector3(0, 0, 0), quat: qa, half: new THREE.Vector3(armLen, h / 2, 0.16), surf: mat });
    }
    parts.push({ type: 'cyl', pos: new THREE.Vector3(0, 0.1, 0), quat: new THREE.Quaternion(), r: 0.35, hh: h / 2 + 0.1, surf: 'metal' });
    this.movers.push({ kind: 'spin', pos, quat: f.q.clone(), parts, speed, phase });
    return this;
  }

  // Block sliding side-to-side across the last piece.
  piston({ z, amp, period = 2.4, phase = 0, w = 1.2, d = 0.8, h = 0.7, mat = 'metal' } = {}) {
    const f = this._last;
    amp = amp ?? f.w / 2;
    const pos = this.toWorld(f.o, f.q, new THREE.Vector3(0, h / 2 - 0.02, z));
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(f.q);
    const parts = [{ type: 'box', pos: new THREE.Vector3(), quat: new THREE.Quaternion(), half: new THREE.Vector3(w / 2, h / 2, d / 2), surf: mat }];
    this.movers.push({ kind: 'slide', pos, quat: f.q.clone(), parts, axis, amp, period, phase });
    return this;
  }

  tip(text, r = 3.5) { this.tips.push({ pos: this.p.clone(), r, text }); return this; }
  deco(type, x, z) {
    const f = this._last;
    this.decor.push({ type, pos: this.toWorld(f.o, f.q, new THREE.Vector3(x, 0, z ?? f.len / 2)), h: this.h });
    return this;
  }

  // Finish: a gate then a nest pad.
  finish({ w = Math.max(this.w, 4), len = 5, mat = 'hay' } = {}) {
    const gateAt = this.p.clone();
    this.pad({ len, w, mat, walls: { L: true, R: true, front: true }, wallH: 0.8 });
    const q = this.frameQ(this.h);
    const center = gateAt.clone().addScaledVector(this.fwd(), len / 2);
    this.finishZone = {
      pos: gateAt.clone().addScaledVector(this.fwd(), 0.9).add(new THREE.Vector3(0, 1, 0)),
      quat: q.clone(), half: new THREE.Vector3(w / 2 + 0.3, 1.6, 0.6), nest: center, heading: this.h, gate: gateAt, w,
    };
    return this;
  }

  build() {
    return {
      boxes: this.boxes, cyls: this.cyls, movers: this.movers, tips: this.tips, decor: this.decor,
      spawn: this.spawn, finish: this.finishZone, killY: this.lowest - 14, path: this.path,
    };
  }
}
