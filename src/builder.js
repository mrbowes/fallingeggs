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
    this.props = [];
    this.shortcuts = [];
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
  straight({ len = 8, drop = 0, w = this.w, mat = this.mat, wallMat = this.wallMat, walls, wallH = this.wallH, bank = 0, extend = 0.06 } = {}) {
    this.w = w;
    const pitch = Math.atan2(drop, len);
    const L = Math.hypot(len, drop);
    let q = this.frameQ(this.h, pitch);
    if (bank) q = q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), bank));
    const o = this.p.clone();
    this.addBox(o, q, new THREE.Vector3(0, -THICK / 2, L / 2), new THREE.Vector3(w / 2, THICK / 2, L / 2 + extend), mat);
    const ws = this._walls(walls);
    const wh = (wallH + THICK) / 2, wy = (wallH - THICK) / 2;
    if (ws.L) this.addBox(o, q, new THREE.Vector3(w / 2 + WALL_T / 2, wy, L / 2), new THREE.Vector3(WALL_T / 2, wh, L / 2 + extend), wallMat, { wall: true });
    if (ws.R) this.addBox(o, q, new THREE.Vector3(-w / 2 - WALL_T / 2, wy, L / 2), new THREE.Vector3(WALL_T / 2, wh, L / 2 + extend), wallMat, { wall: true });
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

  // A jump: a short upward kicker, then a gap, landing `fall` lower. Follow it with a soft pad.
  jump({ gap = 1.8, fall = 1, kick = 0.25, kickLen = 1.6, w = this.w, mat = this.mat, wallMat = this.wallMat, walls } = {}) {
    this.straight({ len: kickLen, drop: -kick, w, mat, wallMat, walls });
    this.path[this.path.length - 1].jump = true;
    this.ledge({ gap, fall: fall + kick });
    return this;
  }

  // A fenced straight with a secret. The course loops round (three right turns) and comes back
  // *underneath* the middle of it on soft ground. Smash the fence there and drop straight down to
  // skip the loop. Fences that break leave you no tidy-run bonus, so it's a real trade.
  shortcutLoop({ lenA = 16, w = this.w, dropA = 0.5, loopLen = 9, below = 6.5, softMat = 'hay', fence = 'wood', detour } = {}) {
    const start = this.p.clone();
    this.tip('That fence looks flimsy... and what\'s that down there?');
    this.straight({ len: lenA, drop: dropA, w, walls: true, wallMat: fence });
    const midY = start.y - dropA / 2;
    const f0 = this.fwd(this.h), r0 = this.fwd(this.h - Math.PI / 2);
    this.shortcuts.push({ mid: start.clone().addScaledVector(f0, lenA / 2).setY(midY), right: r0, w });
    this.turn('R', { w });
    this.straight({ len: loopLen, drop: 1.0, w });
    if (detour) detour(this, loopLen);
    this.turn('R', { w });
    this.straight({ len: Math.max(2, lenA / 2 - w / 2), drop: 0.6, w });
    const LB = loopLen + w + 6, dB = 0.4, frac = (w / 2 + loopLen) / LB;
    const fall = this.p.y - (midY - below) - dB * frac;
    this.ledge({ fall: Math.max(0, fall), gap: 0.2 });
    this.turn('R', { w, mat: softMat });
    this.straight({ len: LB, drop: dB, w, mat: softMat });
    return this;
  }

  // Curved track built from short straight pieces. dir 'L' or 'R', angle in degrees.
  arc({ radius = 6, angle = 90, dir = 'L', drop = 0, w = this.w, mat = this.mat, wallMat = this.wallMat, walls, wallH = this.wallH, step = 10, prop } = {}) {
    const segs = Math.max(2, Math.ceil(Math.abs(angle) / step));
    const dth = THREE.MathUtils.degToRad(angle / segs) * (dir === 'L' ? 1 : -1);
    const chord = 2 * radius * Math.sin(Math.abs(dth) / 2);
    const extend = (w / 2 + WALL_T) * Math.tan(Math.abs(dth) / 2) + 0.06;
    const side = this.fwd(this.h + (dir === 'L' ? Math.PI / 2 : -Math.PI / 2));
    const center = this.p.clone().addScaledVector(side, radius);
    for (let i = 0; i < segs; i++) {
      this.h += dth / 2;
      this.straight({ len: chord, drop: drop / segs, w, mat, wallMat, walls, wallH, extend });
      this.h += dth / 2;
    }
    if (prop) this.props.push({ type: prop, x: center.x, y: this.p.y - 4, z: center.z, h: center.y - this.p.y + 10 });
    return this;
  }
  // A spiral is just a long arc. Keep `drop` per full turn above ~5 so the camera fits between loops.
  spiral({ turns = 1.5, ...o } = {}) { return this.arc({ ...o, angle: 360 * turns }); }

  // Boxing glove on a spring, punching across the last piece from one side at a set interval.
  punch({ z, side = 'R', reach, period = 2.6, phase = 0, mat = 'rubber', h = 0.65 } = {}) {
    const f = this._last;
    const s = side === 'L' ? 1 : -1;
    reach = reach ?? f.w - 1.3; // always leaves a gap wider than the egg against the far side
    const housing = new THREE.Vector3(s * (f.w / 2 + 0.85), h / 2 + 0.05, z);
    this.addBox(f.o, f.q, housing, new THREE.Vector3(0.55, 0.6, 0.6), 'metal', { wall: true });
    const pos = this.toWorld(f.o, f.q, new THREE.Vector3(s * (f.w / 2 + 0.35), h / 2 + 0.02, z));
    const axis = new THREE.Vector3(-s, 0, 0).applyQuaternion(f.q);
    const arm = reach + 0.9;
    const parts = [
      { type: 'box', pos: new THREE.Vector3(0, 0, 0), quat: new THREE.Quaternion(), half: new THREE.Vector3(0.28, h / 2, 0.36), surf: mat, look: 'glove', side: s },
      { type: 'box', pos: new THREE.Vector3(s * (arm / 2 + 0.2), 0, 0), quat: new THREE.Quaternion(), half: new THREE.Vector3(arm / 2, 0.07, 0.07), surf: 'metal', visualOnly: true, look: 'spring' },
    ];
    this.movers.push({ kind: 'punch', pos, quat: f.q.clone(), parts, axis, reach, period, phase });
    return this;
  }

  // A ball on a rod swinging across the last piece. Its frame stands just outside the track.
  pendulum({ z, height = 6.2, amp = 0.6, period = 3, phase = 0, r = 0.5, mat = 'rubber' } = {}) {
    const f = this._last;
    const pivot = this.toWorld(f.o, f.q, new THREE.Vector3(0, height, z));
    const L = height - r - 0.12;
    const parts = [
      { type: 'box', pos: new THREE.Vector3(0, -L / 2, 0), quat: new THREE.Quaternion(), half: new THREE.Vector3(0.05, L / 2, 0.05), surf: 'metal', visualOnly: true },
      { type: 'ball', pos: new THREE.Vector3(0, -L, 0), quat: new THREE.Quaternion(), r, surf: mat },
    ];
    this.movers.push({ kind: 'pendulum', pos: pivot, quat: f.q.clone(), parts, amp, period, phase });
    // frame (visual only): two posts and a beam
    const postX = f.w / 2 + 0.6;
    for (const sx of [-1, 1]) this.addBox(f.o, f.q, new THREE.Vector3(sx * postX, height / 2 - 0.3, z), new THREE.Vector3(0.12, height / 2 + 0.3, 0.12), 'wood', { visualOnly: true });
    this.addBox(f.o, f.q, new THREE.Vector3(0, height + 0.05, z), new THREE.Vector3(postX + 0.15, 0.12, 0.14), 'wood', { visualOnly: true });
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

  // Where the frying pan goes: centred under the course, big enough to catch falls.
  _panFor() {
    const box3 = new THREE.Box3();
    for (const b of this.boxes) box3.expandByPoint(b.pos);
    const c = box3.getCenter(new THREE.Vector3()), size = box3.getSize(new THREE.Vector3());
    return { x: c.x, z: c.z, y: this.lowest - 14, R: Math.max(size.x, size.z) * 0.5 + 24 };
  }

  // Finale: a chute down to the pan's rim, then along the pan handle itself to the nest.
  panFinish({ handleLen = 24, w = 2.6 } = {}) {
    const pan = this._panFor();
    const f = this.fwd();
    const dx = this.p.x - pan.x, dz = this.p.z - pan.z, rim = pan.R + 3;
    const bq = 2 * (dx * f.x + dz * f.z), cq = dx * dx + dz * dz - rim * rim;
    const t = Math.max(8, (-bq + Math.sqrt(Math.max(0, bq * bq - 4 * cq))) / 2);
    const lipY = pan.y + 5.7;
    this.tip('Down the chute and out along the pan handle!');
    this.straight({ len: t, drop: Math.max(0, this.p.y - (lipY + 0.5)), w: 3.2, mat: 'iron', wallMat: 'stone', walls: true });
    this.straight({ len: handleLen, drop: 0.8, w, mat: 'iron', walls: false });
    this.finish({ mat: 'mitt', w: 4.2, len: 5 });
    this.panOverride = { ...pan, customHandle: true };
    return this;
  }

  build() {
    const pan = this.panOverride ?? this._panFor();
    return {
      pan,
      boxes: this.boxes, cyls: this.cyls, movers: this.movers, tips: this.tips, decor: this.decor,
      spawn: this.spawn, finish: this.finishZone, killY: pan.y, path: this.path, props: this.props, shortcuts: this.shortcuts,
    };
  }
}
