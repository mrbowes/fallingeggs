import * as THREE from 'three';
import { CREATURES, buildCreature } from './creatures.js';
import { makeTree, SEASONS } from './seasons.js';

// The Coop: a little farm where every hatchling you've collected wanders about.
// Pure ambience: they walk, peck, nap, chase each other, splash in the pond and chat.
// The player only moves the camera (drag to orbit, pinch or scroll to zoom, WASD to pan).

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// Yard and obstacles (x/z ground plane)
const YARD = { x0: -11.2, x1: 11.2, z0: -8.2, z1: 8.2 };
const POND = { x: 5, z: 2.5, r: 2.6 };
const BLOCKS = [
  { x0: -10.2, x1: -4.8, z0: -8.6, z1: -3.2 },  // coop house + ramp
  { x0: -2.9, x1: -0.1, z0: -7.6, z1: -6.2 },   // trough
  { x0: 7.2, x1: 9.6, z0: -7.4, z1: -5.2 },     // hay bales
];

const SPEED = { hen: 0.9, chick: 1.1, duckling: 1.0, gosling: 1.0, quail: 1.3, penguin: 0.75, owlet: 0.9, bunny: 1.4,
  dino: 1.3, turtle: 0.45, robo: 1.0, dragon: 1.2, goose: 1.0, alien: 1.1 };
const WATER_LOVERS = new Set(['duckling', 'gosling', 'penguin', 'goose', 'turtle']);
const SAYS = {
  hen: ['bawk', 'bok bok', 'BAWK!', 'cluck'], chick: ['peep!', 'peep peep', 'cheep?'], duckling: ['quack!', 'wak?', 'quack quack'],
  gosling: ['honk?', 'hnk'], quail: ['pip!', 'chi-ca-go'], penguin: ['noot', 'noot noot!'], owlet: ['hoo?', 'hoo hoo'],
  bunny: ['...', '*sniff*', 'boing'], dino: ['rawr!', 'RAWR', 'rar?'], turtle: ['...', 'hi', 'sloooow'], robo: ['BEEP', 'BOOP', 'PEEP.EXE'],
  dragon: ['fwoosh', 'rawr~', '*puff*'], goose: ['HONK', 'HONK!!', 'honk'], alien: ['bleep?', 'take me to your hen', '✦'],
};
const CHAT = ['!', '?!', '♥', '♪', 'hehe', 'wow', 'no way', 'same'];

function insideBlock(x, z, pad = 0.4) {
  return BLOCKS.some((b) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad);
}
function inPond(x, z, extra = 0) { return Math.hypot(x - POND.x, z - POND.z) < POND.r + extra; }
function segHitsPond(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((POND.x - ax) * dx + (POND.z - az) * dz) / L2));
  return Math.hypot(ax + dx * t - POND.x, az + dz * t - POND.z) < POND.r + 0.4;
}
function randomYardPoint() {
  for (let i = 0; i < 40; i++) {
    const x = rand(YARD.x0, YARD.x1), z = rand(YARD.z0, YARD.z1);
    if (!insideBlock(x, z) && !inPond(x, z, 0.5)) return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(0, 0, 2);
}

// ---------- speech bubbles ----------
const bubbleTex = new Map();
function bubble(text) {
  if (!bubbleTex.has(text)) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    g.font = '600 30px Fredoka, "Trebuchet MS", sans-serif';
    const w = Math.max(70, Math.ceil(g.measureText(text).width) + 34);
    c.width = w; c.height = 72;
    g.font = '600 30px Fredoka, "Trebuchet MS", sans-serif';
    g.fillStyle = '#fff6e0'; g.strokeStyle = '#3b2614'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(3, 3, w - 6, 50, 16); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(w / 2 - 9, 51); g.lineTo(w / 2, 66); g.lineTo(w / 2 + 9, 51); g.fill(); g.stroke();
    g.fillStyle = '#fff6e0'; g.fillRect(w / 2 - 7, 47, 14, 6);
    g.fillStyle = '#3b2614'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 29);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter;
    bubbleTex.set(text, { t, aspect: w / 72 });
  }
  const { t, aspect } = bubbleTex.get(text);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(0.8 * aspect, 0.8, 1);
  s.renderOrder = 10;
  return s;
}

// ---------- a critter ----------
class Critter {
  constructor(coop, id, shiny) {
    this.coop = coop;
    this.id = id;
    this.shiny = shiny;
    this.root = new THREE.Group();
    this.body = buildCreature(id, { shiny });
    if (id === 'hen') this.body.scale.setScalar(1.45);
    this.root.add(this.body);
    this.pos = randomYardPoint();
    this.heading = rand(0, Math.PI * 2);
    this.speed = (SPEED[id] ?? 1) * rand(0.85, 1.15);
    this.phase = rand(0, 10);
    this.state = 'idle';
    this.t = rand(0.5, 2);
    this.target = null;
    this.other = null;
    this.bubble = null;
    this.bubbleT = 0;
    this.sink = 0;
    this.hopY = 0;
    this.root.position.copy(this.pos);
  }

  say(text, time = 1.4) {
    this.clearBubble();
    this.bubble = bubble(text);
    this.bubble.position.set(0, this.id === 'hen' ? 1.95 : 1.45, 0);
    this.root.add(this.bubble);
    this.bubbleT = time;
    this.coop.chirp(this);
  }
  clearBubble() { if (this.bubble) { this.root.remove(this.bubble); this.bubble.material.dispose(); this.bubble = null; } }

  setState(s, t) {
    this.state = s; this.t = t;
    this.body.rotation.x = 0; this.body.scale.y = this.id === 'hen' ? 1.45 : 1;
  }

  // Choose what to do next.
  next() {
    const others = this.coop.critters.filter((c) => c !== this && ['idle', 'wander', 'peck'].includes(c.state));
    const near = others.filter((c) => c.pos.distanceTo(this.pos) < 6);
    const w = [
      ['wander', 40], ['peck', 18], ['nap', 6], ['hop', 6],
      ['splash', WATER_LOVERS.has(this.id) ? 22 : 5],
      ['chase', others.length ? 9 : 0],
      ['chat', near.length ? 14 : 0],
    ];
    let r = Math.random() * w.reduce((a, b) => a + b[1], 0), choice = 'wander';
    for (const [k, v] of w) { if ((r -= v) <= 0) { choice = k; break; } }
    switch (choice) {
      case 'wander': this.setState('wander', 12); this.target = this.safeTarget(); break;
      case 'peck': this.setState('peck', rand(1.5, 3.5)); break;
      case 'nap': this.setState('nap', rand(4, 7)); this.say('z z z', 2.5); break;
      case 'hop': this.setState('hop', rand(1, 2)); if (Math.random() < 0.6) this.say(pick(SAYS[this.id] ?? CHAT)); break;
      case 'splash': {
        const a = rand(0, Math.PI * 2), rr = rand(0, POND.r - 0.9);
        this.setState('toPond', 15);
        this.target = new THREE.Vector3(POND.x + Math.cos(a) * rr, 0, POND.z + Math.sin(a) * rr);
        break;
      }
      case 'chase': {
        const o = pick(others);
        this.setState('chase', rand(3, 5)); this.other = o;
        o.setState('flee', this.t); o.other = this;
        this.say(pick(['tag!', 'gotcha!', 'wait up!', '!!']), 1.2);
        break;
      }
      case 'chat': {
        const o = pick(near);
        this.setState('toChat', 6); this.other = o;
        o.setState('chatWait', 8); o.other = this;
        break;
      }
    }
  }

  safeTarget() {
    for (let i = 0; i < 12; i++) {
      const t = randomYardPoint();
      if (!segHitsPond(this.pos.x, this.pos.z, t.x, t.z)) return t;
    }
    return randomYardPoint();
  }

  // Walk toward a point; returns true on arrival.
  walk(dt, tx, tz, mul = 1, avoidPond = true) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.15) return true;
    const want = Math.atan2(dx, dz);
    let dh = want - this.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.heading += dh * Math.min(1, dt * 6);
    const v = this.speed * mul * (Math.abs(dh) > 1.2 ? 0.3 : 1);
    let nx = this.pos.x + Math.sin(this.heading) * v * dt, nz = this.pos.z + Math.cos(this.heading) * v * dt;
    if (insideBlock(nx, nz, 0.2) || (avoidPond && inPond(nx, nz, 0.2) && !inPond(this.pos.x, this.pos.z, 0.2))) {
      // blocked: slide round the obstacle by turning
      this.heading += 1.4 * dt * 4;
      return false;
    }
    nx = Math.max(YARD.x0, Math.min(YARD.x1, nx)); nz = Math.max(YARD.z0, Math.min(YARD.z1, nz));
    this.pos.x = nx; this.pos.z = nz;
    this.phase += v * dt * 9;
    this.moving = true;
    return d < 0.35;
  }

  update(dt) {
    this.t -= dt;
    this.moving = false;
    if (this.bubble) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.clearBubble(); }
    const o = this.other;
    switch (this.state) {
      case 'idle': if (this.t <= 0) this.next(); break;
      case 'wander':
        if (this.walk(dt, this.target.x, this.target.z) || this.t <= 0) this.setState('idle', rand(0.4, 2));
        break;
      case 'peck':
        this.body.rotation.x = Math.max(0, Math.sin(this.t * 9)) * 0.45;
        if (this.t <= 0) this.setState('idle', rand(0.3, 1.5));
        break;
      case 'nap':
        this.body.scale.y = (this.id === 'hen' ? 1.45 : 1) * (0.86 + Math.sin(this.t * 2) * 0.02);
        if (this.t <= 0) { this.setState('idle', 0.5); this.say(pick(['*yawn*', '!', 'huh?']), 1); }
        break;
      case 'hop':
        this.hopY = Math.abs(Math.sin(this.t * 8)) * 0.4;
        this.heading += dt * 2;
        if (this.t <= 0) { this.hopY = 0; this.setState('idle', rand(0.5, 1.5)); }
        break;
      case 'toPond':
        if (this.walk(dt, this.target.x, this.target.z, 1, false) || this.t <= 0) { this.setState('swim', rand(4, 7)); this.say(pick(['splash!', 'wheee', 'ahh', pick(SAYS[this.id] ?? CHAT)]), 1.2); }
        break;
      case 'swim': {
        if (Math.random() < dt * 0.6 || !this.swimTo) {
          const a = rand(0, Math.PI * 2), rr = rand(0, POND.r - 0.9);
          this.swimTo = new THREE.Vector3(POND.x + Math.cos(a) * rr, 0, POND.z + Math.sin(a) * rr);
        }
        this.walk(dt, this.swimTo.x, this.swimTo.z, 0.55, false);
        if (Math.random() < dt * 2.2) this.coop.splash(this.pos);
        if (this.t <= 0) {
          this.swimTo = null;
          const a = Math.atan2(this.pos.z - POND.z, this.pos.x - POND.x);
          this.setState('wander', 10);
          this.target = new THREE.Vector3(POND.x + Math.cos(a) * (POND.r + 1.2), 0, POND.z + Math.sin(a) * (POND.r + 1.2));
          if (insideBlock(this.target.x, this.target.z)) this.target = this.safeTarget();
        }
        break;
      }
      case 'chase':
        if (!o || o.other !== this) { this.setState('idle', 1); break; }
        this.walk(dt, o.pos.x, o.pos.z, 1.8);
        if (this.pos.distanceTo(o.pos) < 0.75 || this.t <= 0) {
          this.setState('hop', 1.2); o.setState('hop', 1.2);
          this.say(this.t > 0 ? pick(['tag!', 'got you!', 'hehe']) : '*pant*', 1.2);
          o.other = null; this.other = null;
        }
        break;
      case 'flee':
        if (!o || o.other !== this) { this.setState('idle', 1); break; }
        {
          const ax = this.pos.x - o.pos.x, az = this.pos.z - o.pos.z, d = Math.hypot(ax, az) || 1;
          let tx = this.pos.x + (ax / d) * 3 + Math.sin(this.phase * 0.2) * 1.5, tz = this.pos.z + (az / d) * 3;
          if (tx < YARD.x0 + 1 || tx > YARD.x1 - 1 || tz < YARD.z0 + 1 || tz > YARD.z1 - 1) { tx = -this.pos.x * 0.5; tz = -this.pos.z * 0.5; }
          this.walk(dt, tx, tz, 1.55);
        }
        if (Math.random() < dt * 0.5) this.say(pick(['eep!', 'nope!', 'aaa!']), 0.9);
        break;
      case 'toChat':
        if (!o || o.other !== this) { this.setState('idle', 1); break; }
        {
          const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, d = Math.hypot(dx, dz);
          if (d > 1.1) this.walk(dt, o.pos.x - dx / d, o.pos.z - dz / d);
          else { this.setState('chat', rand(3, 5)); o.setState('chat', this.t); this.chatTurn = true; o.chatTurn = false; this.say(pick(SAYS[this.id] ?? CHAT), 0.9); this.nextLine = 0.9; o.nextLine = 0.9; }
          if (this.t <= 0) { this.setState('idle', 1); o.setState('idle', 1); }
        }
        break;
      case 'chatWait':
        if (!o || o.other !== this) { this.setState('idle', 1); break; }
        { const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z; this.heading += (Math.atan2(Math.sin(Math.atan2(dx, dz) - this.heading), Math.cos(Math.atan2(dx, dz) - this.heading))) * Math.min(1, dt * 4); }
        if (this.t <= 0) this.setState('idle', 1);
        break;
      case 'chat': {
        if (!o) { this.setState('idle', 1); break; }
        const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z;
        const want = Math.atan2(dx, dz); let dh = want - this.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        this.heading += dh * Math.min(1, dt * 5);
        this.body.rotation.x = Math.sin(this.t * 6) * 0.08;
        this.nextLine -= dt;
        if (this.nextLine <= 0 && !this.chatTurn) {
          this.say(Math.random() < 0.5 ? pick(SAYS[this.id] ?? CHAT) : pick(CHAT), 0.9);
          this.chatTurn = true; o.chatTurn = false; o.nextLine = 0.9;
        }
        if (this.t <= 0) { this.other = null; this.setState('idle', rand(0.5, 2)); }
        break;
      }
    }

    // keep personal space
    for (const c of this.coop.critters) {
      if (c === this) continue;
      const dx = this.pos.x - c.pos.x, dz = this.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      const min = (this.id === 'hen' || c.id === 'hen') ? 0.95 : 0.62;
      if (d > 0 && d < min) { const k = (min - d) * 0.5; this.pos.x += (dx / d) * k; this.pos.z += (dz / d) * k; }
    }

    // animate
    const inWater = inPond(this.pos.x, this.pos.z, -0.3);
    this.sink += ((inWater ? -0.3 : 0) - this.sink) * Math.min(1, dt * 5);
    let bob = 0, roll = 0;
    if (this.moving) {
      if (this.id === 'bunny') bob = Math.abs(Math.sin(this.phase * 0.6)) * 0.3;
      else if (this.id === 'robo') bob = Math.abs(Math.sin(this.phase * 2)) * 0.02;
      else { bob = Math.abs(Math.sin(this.phase)) * 0.06; roll = Math.sin(this.phase) * 0.14; }
    }
    const hover = this.id === 'alien' ? 0.25 + Math.sin(performance.now() / 500 + this.phase) * 0.08 : 0;
    this.root.position.set(this.pos.x, this.sink + bob + this.hopY + hover, this.pos.z);
    this.root.rotation.y = this.heading;
    this.body.rotation.z = inWater ? Math.sin(performance.now() / 300 + this.phase) * 0.08 : roll;
  }
}

// ---------- the coop ----------
export class Coop {
  constructor(renderer, audio, input) {
    this.renderer = renderer;
    this.audio = audio;
    this.input = input;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
    this.critters = [];
    this.splashes = [];
    this.built = false;
    this.cam = { yaw: 0.5, pitch: 0.62, dist: 21, target: new THREE.Vector3(0, 0, 0), idle: 0 };
    this.pointers = new Map();
    this.active = false;
    this.t = 0;
    this._bind();
  }

  build() {
    const S = SEASONS.spring;
    const sc = this.scene;
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#6fc0ff'); gr.addColorStop(1, '#e8f7ff'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    sc.background = new THREE.CanvasTexture(c); sc.background.colorSpace = THREE.SRGBColorSpace;
    sc.fog = new THREE.Fog(0xd8f0ff, 40, 110);
    sc.add(new THREE.HemisphereLight(0xe6f6ff, 0xb08a5a, 1.5));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.3);
    sun.position.set(10, 22, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
    sun.shadow.bias = -0.002;
    sc.add(sun);

    const add = (m, x, y, z, shadow = true) => { m.position.set(x, y, z); if (shadow) { m.castShadow = true; m.receiveShadow = true; } sc.add(m); return m; };

    // ground
    const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 32), lam(0x7ad66f));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 18.4), lam(0x8ade73));
    yard.rotation.x = -Math.PI / 2; yard.position.y = 0.01; yard.receiveShadow = true; sc.add(yard);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2, 14), lam(0xd9b878));
    path.rotation.x = -Math.PI / 2; path.position.set(-6.5, 0.02, 4); path.receiveShadow = true; sc.add(path);

    // fence with a gate gap at the front
    const wood = lam(0xc98b55), woodD = lam(0xa86e3e);
    for (let x = -12; x <= 12.01; x += 1.5) {
      for (const z of [-9, 9]) { if (z === 9 && Math.abs(x + 6.5) < 1.2) continue; add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), wood), x, 0.55, z); }
    }
    for (let z = -9; z <= 9.01; z += 1.5) for (const x of [-12, 12]) add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), wood), x, 0.55, z);
    for (const y of [0.4, 0.85]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 0.08), woodD), 0, y, -9);
      add(new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.1, 0.08), woodD), -9.85, y, 9);
      add(new THREE.Mesh(new THREE.BoxGeometry(17.3, 0.1, 0.08), woodD), 3.35, y, 9);
      for (const x of [-12, 12]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 18), woodD), x, y, 0);
    }

    // the coop house
    const red = lam(0xc8493f), white = lam(0xfff6e0), roofM = lam(0x7a4a2c), dark = lam(0x3b2614);
    add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.4), red), -7.5, 1.3, -6);
    for (const [x, z, w, d] of [[-9.7, -6, 0.15, 3.5], [-5.3, -6, 0.15, 3.5]]) add(new THREE.Mesh(new THREE.BoxGeometry(w, 2.7, d), white), x, 1.35, z);
    for (const s of [-1, 1]) {
      const r = add(new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.2, 2.4), roofM), -7.5, 3.15, -6 + s * 0.95);
      r.rotation.x = s * 0.62;
    }
    const gable = new THREE.Shape(); gable.moveTo(-2.2, 0); gable.lineTo(2.2, 0); gable.lineTo(0, 1.35); gable.lineTo(-2.2, 0);
    for (const z of [-7.7, -4.3]) { const m = add(new THREE.Mesh(new THREE.ShapeGeometry(gable), red), -7.5, 2.6, z); m.material = new THREE.MeshLambertMaterial({ color: 0xc8493f, side: THREE.DoubleSide }); }
    add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.05), dark), -6.6, 0.85, -4.27, false);
    const ramp = add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.6), wood), -6.6, 0.12, -3.6); ramp.rotation.x = 0.28;
    const win = add(new THREE.Mesh(new THREE.CircleGeometry(0.35, 12), lam(0xfff3a0, { emissive: 0x554400 })), -8.6, 1.7, -4.27, false);
    win.rotation.y = 0;
    // sign
    const sc2 = document.createElement('canvas'); sc2.width = 256; sc2.height = 80;
    const sg = sc2.getContext('2d'); sg.fillStyle = '#fff6e0'; sg.fillRect(0, 0, 256, 80);
    sg.strokeStyle = '#3b2614'; sg.lineWidth = 8; sg.strokeRect(4, 4, 248, 72);
    sg.fillStyle = '#3b2614'; sg.font = '700 40px Fredoka, "Trebuchet MS", sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('THE COOP', 128, 42);
    const st = new THREE.CanvasTexture(sc2); st.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.56), new THREE.MeshLambertMaterial({ map: st })), -7.5, 3.05, -4.25, false);

    // pond
    add(new THREE.Mesh(new THREE.CylinderGeometry(POND.r + 0.45, POND.r + 0.6, 0.06, 24), lam(0xe9d29a)), POND.x, 0.02, POND.z);
    this.water = add(new THREE.Mesh(new THREE.CylinderGeometry(POND.r, POND.r, 0.05, 24),
      new THREE.MeshPhongMaterial({ color: 0x4fb3ff, transparent: true, opacity: 0.78, shininess: 80, specular: 0xffffff })), POND.x, 0.06, POND.z, false);
    this.water.receiveShadow = true;
    const rock = lam(0x9a96ad);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand(0, 0.4);
      const m = add(new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.22, 0.4), 0), rock), POND.x + Math.cos(a) * (POND.r + 0.45), 0.1, POND.z + Math.sin(a) * (POND.r + 0.45));
      m.rotation.set(rand(0, 3), rand(0, 3), 0);
    }
    for (let i = 0; i < 4; i++) {
      const a = rand(0, Math.PI * 2), rr = rand(0.8, POND.r - 0.4);
      const pad = add(new THREE.Mesh(new THREE.CircleGeometry(0.28, 8), lam(0x3ea845, { side: THREE.DoubleSide })), POND.x + Math.cos(a) * rr, 0.1, POND.z + Math.sin(a) * rr, false);
      pad.rotation.x = -Math.PI / 2;
      if (i % 2) add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), lam(0xff9ccf)), pad.position.x, 0.16, pad.position.z, false);
    }
    for (let i = 0; i < 10; i++) {
      const a = rand(Math.PI * 0.9, Math.PI * 1.5), rr = POND.r + rand(0.1, 0.5);
      const x = POND.x + Math.cos(a) * rr, z = POND.z + Math.sin(a) * rr, h = rand(0.7, 1.2);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h, 4), lam(0x4a8f3a)), x, h / 2, z, false);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.25, 6), lam(0x7a4a2c)), x, h, z, false);
    }

    // trough, hay bales, flowers
    add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.2), wood), -1.5, 0.25, -6.9);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.9), lam(0xe8c04f)), -1.5, 0.48, -6.9, false);
    const hayM = lam(0xe8c04f);
    for (const [x, z, y] of [[7.8, -6.6, 0.45], [9, -6.6, 0.45], [8.4, -6.6, 1.3], [8.4, -5.6, 0.45]]) {
      const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 10), hayM), x, y, z); b.rotation.z = Math.PI / 2;
    }
    const fcol = [0xff6b9d, 0xffd84a, 0xffffff, 0xa98bff].map((x) => lam(x));
    for (let i = 0; i < 70; i++) {
      const x = rand(-11.5, 11.5), z = rand(-8.6, 8.6);
      if (insideBlock(x, z, 0.2) || inPond(x, z, 0.8)) continue;
      add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), pick(fcol)), x, 0.1, z, false);
    }

    // trees and a windmill outside the fence
    let seed = 7; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + r() * 0.2, R = 17 + r() * 14;
      const t = makeTree('round', r, S); t.scale.setScalar(1.2 + r() * 0.8);
      t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R * 0.85);
      t.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      sc.add(t);
    }
    const mill = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 7, 8), white); tower.position.y = 3.5; mill.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.4, 8), red); cap.position.y = 7.6; mill.add(cap);
    this.blades = new THREE.Group(); this.blades.position.set(0, 6.6, 1.1);
    for (let i = 0; i < 4; i++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 0.06), white); bl.position.y = 1.8;
      const arm = new THREE.Group(); arm.rotation.z = (i / 4) * Math.PI * 2; arm.add(bl); this.blades.add(arm);
    }
    mill.add(this.blades);
    mill.position.set(10, 0, -15); mill.rotation.y = -0.5;
    mill.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    sc.add(mill);

    // clouds
    this.clouds = [];
    const cm = lam(0xffffff, { emissive: 0x404448 });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + r(), 0), cm); s.position.set(k * 1.5, r() * 0.6, r()); cg.add(s); }
      cg.position.set(rand(-50, 50), rand(14, 22), rand(-40, 10));
      sc.add(cg); this.clouds.push(cg);
    }
    this.built = true;
  }

  populate(save) {
    for (const c of this.critters) this.scene.remove(c.root);
    this.critters = [];
    const list = [['hen', false]];
    for (const cr of CREATURES) {
      const rec = save.nest[cr.id];
      if (!rec) continue;
      const normal = rec.count - rec.shiny;
      for (let i = 0; i < Math.min(normal, 3); i++) list.push([cr.id, false]);
      for (let i = 0; i < Math.min(rec.shiny, 2); i++) list.push([cr.id, true]);
    }
    for (const [id, shiny] of list.slice(0, 36)) {
      const c = new Critter(this, id, shiny);
      this.critters.push(c);
      this.scene.add(c.root);
    }
    return list.length - 1;
  }

  open(save) {
    if (!this.built) this.build();
    const n = this.populate(save);
    this.active = true;
    this.cam.yaw = 0.5; this.cam.pitch = 0.62; this.cam.dist = 21; this.cam.target.set(0, 0, 0); this.cam.idle = 3;
    return n;
  }
  close() { this.active = false; this.pointers.clear(); }

  chirp(c) {
    const d = c.pos.distanceTo(this.camera.position);
    const vol = Math.max(0, 1 - d / 30);
    if (vol > 0.05) this.audio.peep(c.id, vol);
  }
  splash(p) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.1, p.z);
    this.scene.add(ring);
    const drops = [];
    for (let i = 0; i < 5; i++) {
      const d = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshBasicMaterial({ color: 0xbfe8ff }));
      d.position.set(p.x, 0.2, p.z); this.scene.add(d);
      drops.push({ m: d, v: new THREE.Vector3(rand(-1, 1), rand(1.5, 3), rand(-1, 1)) });
    }
    this.splashes.push({ ring, drops, t: 0 });
    if (Math.random() < 0.4) this.audio.splish?.();
  }

  _bind() {
    const cv = this.renderer.domElement;
    cv.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      cv.setPointerCapture?.(e.pointerId);
      this.cam.idle = 0;
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.active || !this.pointers.has(e.pointerId)) return;
      const p = this.pointers.get(e.pointerId);
      if (this.pointers.size === 1) {
        this.cam.yaw -= (e.clientX - p.x) * 0.006;
        this.cam.pitch = Math.max(0.18, Math.min(1.35, this.cam.pitch + (e.clientY - p.y) * 0.005));
      } else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        const [a2, b2] = [...this.pointers.values()];
        const after = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (before > 0) this.cam.dist = Math.max(4, Math.min(34, this.cam.dist * before / after));
      }
      p.x = e.clientX; p.y = e.clientY;
      this.cam.idle = 0;
    });
    const up = (e) => this.pointers.delete(e.pointerId);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.cam.dist = Math.max(4, Math.min(34, this.cam.dist * (1 + Math.sign(e.deltaY) * 0.1)));
      this.cam.idle = 0;
    }, { passive: false });
  }

  update(dt) {
    this.t += dt;
    for (const c of this.critters) c.update(dt);
    // splashes
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i]; s.t += dt;
      s.ring.scale.setScalar(1 + s.t * 3); s.ring.material.opacity = Math.max(0, 0.8 - s.t);
      for (const d of s.drops) { d.v.y -= 12 * dt; d.m.position.addScaledVector(d.v, dt); }
      if (s.t > 0.9) { this.scene.remove(s.ring); s.ring.geometry.dispose(); s.ring.material.dispose(); s.drops.forEach((d) => { this.scene.remove(d.m); d.m.geometry.dispose(); }); this.splashes.splice(i, 1); }
    }
    this.blades.rotation.z += dt * 0.8;
    this.water.material.opacity = 0.75 + Math.sin(this.t * 1.5) * 0.04;
    for (const c of this.clouds) { c.position.x += dt * 0.6; if (c.position.x > 60) c.position.x = -60; }

    // camera: keys pan, idle slowly circles
    const k = this.input.keys, cam = this.cam;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    let mx = 0, mz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) { mx += fx; mz += fz; }
    if (k.has('KeyS') || k.has('ArrowDown')) { mx -= fx; mz -= fz; }
    if (k.has('KeyA') || k.has('ArrowLeft')) { mx += fz; mz -= fx; }
    if (k.has('KeyD') || k.has('ArrowRight')) { mx -= fz; mz += fx; }
    if (k.has('KeyQ')) cam.yaw += dt * 1.2;
    if (k.has('KeyE')) cam.yaw -= dt * 1.2;
    if (mx || mz || k.has('KeyQ') || k.has('KeyE')) cam.idle = 0;
    cam.target.x = Math.max(-12, Math.min(12, cam.target.x + mx * dt * 8));
    cam.target.z = Math.max(-9, Math.min(9, cam.target.z + mz * dt * 8));
    cam.idle += dt;
    if (cam.idle > 4) cam.yaw += dt * 0.08;
    const cp = Math.cos(cam.pitch);
    this.camera.position.set(
      cam.target.x + Math.sin(cam.yaw) * cam.dist * cp,
      cam.target.y + Math.sin(cam.pitch) * cam.dist,
      cam.target.z + Math.cos(cam.yaw) * cam.dist * cp,
    );
    this.camera.lookAt(cam.target.x, 0.5, cam.target.z);
    const cv = this.renderer.domElement;
    this.camera.aspect = cv.clientWidth / Math.max(1, cv.clientHeight);
    this.camera.fov = this.camera.aspect < 0.8 ? 66 : 50;
    this.camera.updateProjectionMatrix();
  }
}
