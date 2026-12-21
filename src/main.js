import '@fontsource/press-start-2p/400.css';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import * as THREE from 'three';
import { initPlatform } from './platform.js';
import { HD, defaultStyle, STYLE_KEY } from './hd.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { SURFACES, surfaceMaterial, getTexture } from './materials.js';
import { LEVELS } from './levels.js';
import { EggVisual, Splat, eggHullPoints, rollShell, EGG_A, SHELLS } from './egg.js';
import { CREATURES, RARITY, buildCreature, rollHatch } from './creatures.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { SEASONS, SEASON_ORDER, buildScenery, buildProp, Weather } from './seasons.js';
import { Coop } from './coop.js';
import { Coop2D } from './coop2d.js';
import { Walls, HIT_MIN } from './walls.js';
import { DIFFS, randomLevel, newSeed, codeFor, parseCode } from './generator.js';

// ---------------- Tunables ----------------
const G = 22;                                   // gravity (egg units / s^2)
const MAX_TILT = THREE.MathUtils.degToRad(20);  // how far the world tilts
const PIVOT_K = 0.06;                           // how strongly a stalled egg swings crosswise to roll
const HOP_UP = 4.2, HOP_FWD = 1.6, HOP_COOLDOWN = 0.8;
const DT = 1 / 120;
const VISUAL_TILT = 0.6;                         // fraction of the tilt shown on screen                             // physics step
const SAFE_IMPACT = 4.0;                        // impact speed x hardness that does no damage
const DAMAGE_K = 2.2;                           // damage = (v*hard - SAFE)^2 * K
const damageFor = (v, hard) => Math.max(0, v * hard - SAFE_IMPACT) ** 2 * DAMAGE_K;

// ---------------- Save data ----------------
const SAVE_KEY = 'fallingeggs.v1';
let save = { unlocked: 1, best: {}, nest: {}, log: [] };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) save = { ...save, ...s }; } catch { /* no storage */ }
if (!Array.isArray(save.log)) save.log = [];
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } };

// ---------------- Renderer & scene ----------------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
const world3 = new THREE.Group();   // everything in "level space"; this group is what visibly tilts
scene.add(world3);

const hemi = new THREE.HemisphereLight(0xdff3ff, 0xc7a27a, 1.4);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 80 });
sun.shadow.bias = -0.0015;
scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(0.35, 1, 0.25).normalize();

// Visual style: Old school (chunky pixels) or New school (realistic, src/hd.js).
const hd = new HD({ renderer, scene, camera, sun, hemi, onTooSlow: () => setStyle('retro', { auto: true }) });
let styleName = defaultStyle();   // 'retro' | 'smooth' | 'hd'
hd.setEnabled(styleName === 'hd');

function resize() {
  const w = innerWidth, h = innerHeight;
  if (hd.enabled) hd.setSize(w, h);
  else if (styleName === 'smooth') hd.setSmooth(true, w, h);
  else {
    hd.setSmooth(false);
    const scale = Math.max(1, h / 400);  // ~400px tall internal resolution, upscaled crisp
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(w / scale), Math.round(h / scale), false);
  }
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 70 : 55; // portrait phones need a wider view
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function skyTexture([top, bottom]) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------- Globals ----------------
const audio = new Audio();
initPlatform(audio);
const input = new Input(canvas);
const ui = (id) => document.getElementById(id);
let physics = null;     // RAPIER.World
let course = null;      // built level data
let levelIndex = 0;
let curLevel = LEVELS[0];   // the course being played (a LEVELS entry or a random course)
let randDiff = 1;
let state = 'menu';     // menu | play | paused | goal | splat | lost
let egg = null;         // { body, collider, visual, health, ... }
let colliderSurf = new Map();
let movers = [];
let simTime = 0;
let accumulator = 0;
const tilt = new THREE.Vector2();   // smoothed tilt input
let camYaw = 0;
const camPos = new THREE.Vector3(0, 50, -10);
const camLook = new THREE.Vector3();
let runTime = 0, timerOn = false;
let splat = null;
let hatch = null;
let tipsShown = new Set();
let tipTimer = 0;
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const levelGravity = new THREE.Vector3(0, -G, 0);
const viewQ = new THREE.Quaternion();
const decoAnim = [];
let weather = null;
let coop = null;
let coop2d = null;
let walls = null;
let friedTrail = [];   // eggs that fried in the pan stay there until the course is finished
// The 3D coop (src/coop.js) is kept but hidden for now; flip this to '3d' to bring it back.
const coopView = '2d';

// ---------------- Course building ----------------
function boxGeometry(hx, hy, hz) {
  const geo = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2);
  geo.userData.worldUV = true; // UVs are in world units (1 unit = 1 texture tile)
  const uv = geo.attributes.uv;
  const dims = [[hz, hy], [hz, hy], [hx, hz], [hx, hz], [hx, hy], [hx, hy]]; // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  return geo;
}

function colliderFor(desc, surf) {
  const s = SURFACES[surf];
  desc.setFriction(s.friction).setRestitution(s.restitution);
  if (s.frictionRule === 'min') desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
  if (s.restitutionRule === 'max') desc.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
  return desc;
}

function clearWorld() {
  while (world3.children.length) {
    const o = world3.children.pop();
    o.traverse?.((c) => { if (c.geometry) c.geometry.dispose(); });
  }
  decoAnim.length = 0;
  friedTrail = [];
  if (physics) { physics.free(); physics = null; }
  colliderSurf = new Map();
  movers = [];
  egg = null; splat = null; hatch = null;
}

function buildCourse(index) {
  clearWorld();
  const L = typeof index === 'number' ? LEVELS[index] : index;
  curLevel = L;
  levelIndex = LEVELS.indexOf(L);
  course = L.build();
  const S = SEASONS[L.season];
  scene.background = skyTexture(S.sky);
  scene.fog = new THREE.Fog(S.fog, 55, 230);
  hemi.color.setHex(S.hemi[0]); hemi.groundColor.setHex(S.hemi[1]); hemi.intensity = S.hemi[2];
  sun.color.setHex(S.sun[0]); sun.intensity = S.sun[1];
  weather?.dispose();
  weather = new Weather(scene, L.season);

  physics = new RAPIER.World({ x: 0, y: -G, z: 0 });
  physics.timestep = DT;
  const fixed = physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());

  walls = new Walls({ physics, RAPIER, body: fixed, colliderSurf, group: world3, surfaceMaterial, boxGeometry, colliderFor });
  for (const b of course.boxes) {
    if (!b.visualOnly && walls.add(b)) continue; // breakable fence/hedge/hay/snow walls
    if (!b.visualOnly) {
      const d = colliderFor(RAPIER.ColliderDesc.cuboid(b.half.x, b.half.y, b.half.z), b.surf)
        .setTranslation(b.pos.x, b.pos.y, b.pos.z).setRotation(b.quat);
      const col = physics.createCollider(d, fixed);
      colliderSurf.set(col.handle, b.surf);
    }
    const m = new THREE.Mesh(boxGeometry(b.half.x, b.half.y, b.half.z), surfaceMaterial(b.surf));
    m.position.copy(b.pos); m.quaternion.copy(b.quat);
    m.castShadow = true; m.receiveShadow = true;
    world3.add(m);
  }
  for (const c of course.cyls) {
    const d = colliderFor(RAPIER.ColliderDesc.cylinder(c.hh, c.r), c.surf).setTranslation(c.pos.x, c.pos.y, c.pos.z).setRotation(c.quat);
    colliderSurf.set(physics.createCollider(d, fixed).handle, c.surf);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, c.hh * 2, 12), surfaceMaterial(c.surf));
    m.position.copy(c.pos); m.quaternion.copy(c.quat); m.castShadow = m.receiveShadow = true;
    world3.add(m);
  }
  for (const mv of course.movers) {
    const body = physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(mv.pos.x, mv.pos.y, mv.pos.z).setRotation(mv.quat));
    const grp = new THREE.Group();
    for (const p of mv.parts) {
      let d, m;
      if (p.type === 'box') {
        d = RAPIER.ColliderDesc.cuboid(p.half.x, p.half.y, p.half.z);
        m = p.look ? lookMesh(p) : new THREE.Mesh(boxGeometry(p.half.x, p.half.y, p.half.z), surfaceMaterial(p.surf));
      } else if (p.type === 'ball') {
        d = RAPIER.ColliderDesc.ball(p.r);
        m = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 1), p.surf === 'rubber' ? new THREE.MeshLambertMaterial({ color: 0xff6b6b, flatShading: true }) : surfaceMaterial(p.surf));
      } else {
        d = RAPIER.ColliderDesc.cylinder(p.hh, p.r);
        m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, p.hh * 2, 12), surfaceMaterial(p.surf));
      }
      if (!p.visualOnly) {
        colliderFor(d, p.surf).setTranslation(p.pos.x, p.pos.y, p.pos.z).setRotation(p.quat);
        colliderSurf.set(physics.createCollider(d, body).handle, p.surf);
      }
      m.position.copy(p.pos); m.quaternion.copy(p.quat); m.castShadow = m.receiveShadow = true;
      grp.add(m);
    }
    world3.add(grp);
    movers.push({ ...mv, body, grp });
  }
  buildFinish(course.finish);
  decoAnim.push(...buildScenery(world3, course, L.season, 100 + (L.random ? L.seed : levelIndex * 31)));
  for (const pr of course.props) world3.add(buildProp(pr.type, pr, L.season));
  ring.visible = false;
  ring.userData.noHD = true;
  world3.add(ring);
  const built = course;
  hd.dressCourse(world3, L.season, () => course === built);
  hd.resetWatch();
}

function buildFinish(f) {
  const q = f.quat;
  const across = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const postMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), postMat);
    post.position.copy(f.gate).addScaledVector(across, s * (f.w / 2 + 0.15)).add(new THREE.Vector3(0, 1.3, 0));
    post.castShadow = true; world3.add(post);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshLambertMaterial({ color: 0xff6b6b }));
    ball.position.copy(post.position).add(new THREE.Vector3(0, 1.4, 0)); world3.add(ball);
  }
  const ck = getTexture('checker').clone(); ck.needsUpdate = true; ck.repeat.set(f.w / 1.2, 1);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(f.w + 0.3, 0.5, 0.08), new THREE.MeshLambertMaterial({ map: ck }));
  banner.position.copy(f.gate).add(new THREE.Vector3(0, 2.35, 0)); banner.quaternion.copy(q); banner.castShadow = true;
  world3.add(banner);
  // nest
  const nest = new THREE.Group();
  const twig = new THREE.MeshLambertMaterial({ color: 0xa8743a, flatShading: true });
  const tor = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.26, 6, 14), twig);
  tor.rotation.x = Math.PI / 2; tor.position.y = 0.15; tor.castShadow = true; tor.receiveShadow = true;
  nest.add(tor);
  const twig2 = new THREE.MeshLambertMaterial({ color: 0x8a5a2a });
  for (let i = 0; i < 18; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.7), twig2);
    const a = (i / 18) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.78, 0.25 + (i % 3) * 0.05, Math.sin(a) * 0.78);
    s.rotation.set((Math.random() - 0.5) * 0.6, -a, (Math.random() - 0.5) * 0.4);
    nest.add(s);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.6, 14), new THREE.MeshLambertMaterial({ color: 0xd6b25a }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; nest.add(floor);
  nest.position.copy(f.nest);
  world3.add(nest);
}

// Custom looks for mover parts (the collider stays a simple box).
function lookMesh(p) {
  const g = new THREE.Group();
  if (p.look === 'glove') {
    const red = new THREE.MeshLambertMaterial({ color: 0xe8493f, flatShading: true });
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), red);
    fist.scale.set(0.9, 0.95, 1.05); fist.position.x = -p.side * 0.02;
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), red); thumb.position.set(0, 0.2, 0.3);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    cuff.rotation.z = Math.PI / 2; cuff.position.x = p.side * 0.32;
    g.add(fist, thumb, cuff);
  } else if (p.look === 'spring') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, p.half.x * 2, 8), new THREE.MeshLambertMaterial({ color: 0x9aa7b8 }));
    m.rotation.z = Math.PI / 2; g.add(m);
    for (let i = 0; i < Math.floor(p.half.x * 4); i++) {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 4, 8), new THREE.MeshLambertMaterial({ color: 0xffd23c }));
      c.rotation.y = Math.PI / 2; c.position.x = -p.half.x + 0.25 + i * 0.25; g.add(c);
    }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// landing ring (danger indicator)
const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 24), new THREE.MeshBasicMaterial({ color: 0x5cff7a, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
ring.geometry.rotateX(-Math.PI / 2);
ring.renderOrder = 5;

// ---------------- Egg ----------------
const hull = eggHullPoints();

function spawnEgg() {
  removeEgg();
  const sp = course.spawn;
  const shell = rollShell();
  const visual = new EggVisual(shell);
  hd.dressEgg(visual);
  world3.add(visual.mesh);
  // lie the egg on its side, long axis across the track, so it rolls (and curves) forward
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.heading)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
  const body = physics.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setTranslation(sp.pos.x, sp.pos.y, sp.pos.z).setRotation(q)
      .setCcdEnabled(true).setAngularDamping(0.35).setLinearDamping(0.04),
  );
  const collider = physics.createCollider(
    RAPIER.ColliderDesc.roundConvexHull(hull.points, hull.border).setDensity(1).setFriction(0.8).setRestitution(0.1),
    body,
  );
  if (walls) walls.brokenThisRun = 0;
  egg = { body, collider, visual, shell, health: 100, grounded: false, lastHard: 0.6, cracks: 0, lastKnock: 0 };
  camYaw = sp.heading;
  simTime = 0; accumulator = 0; runTime = 0; timerOn = false;
  tilt.set(0, 0);
  tipsShown = new Set();
  hideTip();
  ui('hud-cracks').innerHTML = '';
  updateShellHud();
  // snap camera behind
  const f = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  camPos.copy(sp.pos).addScaledVector(f, -7).add(new THREE.Vector3(0, 3.4, 0));
}

function removeEgg() {
  if (egg) {
    world3.remove(egg.visual.mesh);
    egg.visual.dispose();
    if (physics && egg.body) physics.removeRigidBody(egg.body);
    egg = null;
  }
  if (splat) { if (splat.fried) friedTrail.push(splat); else splat.dispose(); splat = null; }
  if (hatch) { hatch.group.parent?.remove(hatch.group); hatch = null; }
}

// ---------------- Physics step ----------------
function stepPhysics() {
  simTime += DT;
  for (const m of movers) {
    if (m.kind === 'spin') {
      const a = m.speed * simTime + m.phase;
      tmpQ.copy(m.quat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a));
      m.body.setNextKinematicRotation(tmpQ);
    } else if (m.kind === 'slide') {
      const s = Math.sin((simTime / m.period) * Math.PI * 2 + m.phase) * m.amp;
      tmpV.copy(m.pos).addScaledVector(m.axis, s);
      m.body.setNextKinematicTranslation(tmpV);
    } else if (m.kind === 'punch') {
      // wind-up wiggle, fast punch, short hold, slow pull back, rest
      const u = (((simTime / m.period) + m.phase) % 1 + 1) % 1;
      let e = 0;
      if (u < 0.12) e = -0.04 * Math.sin(u / 0.12 * Math.PI * 4);
      else if (u < 0.28) { const k = (u - 0.12) / 0.16; e = 1 - (1 - k) * (1 - k); }
      else if (u < 0.4) e = 1;
      else if (u < 0.75) e = 1 - (u - 0.4) / 0.35;
      tmpV.copy(m.pos).addScaledVector(m.axis, Math.max(0, e) * m.reach + Math.min(0, e));
      m.body.setNextKinematicTranslation(tmpV);
    } else if (m.kind === 'pendulum') {
      const a = Math.sin((simTime / m.period) * Math.PI * 2 + m.phase) * m.amp;
      tmpQ.copy(m.quat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
      m.body.setNextKinematicRotation(tmpQ);
    }
  }
  physics.gravity = { x: levelGravity.x, y: levelGravity.y, z: levelGravity.z };
  const alive = egg && egg.body && state !== 'splat';
  let v0;
  if (alive) {
    if (state === 'play') pivotAssist();
    const v = egg.body.linvel(); v0 = new THREE.Vector3(v.x, v.y, v.z);
  }
  physics.step();
  if (alive && egg.grounded) egg.lastGround = simTime;
  if (!alive) return;

  // contacts: which surfaces is the egg touching?
  // contacts: which surfaces is the egg touching, and from which direction?
  const contacts = [];
  physics.contactPairsWith(egg.collider, (other) => {
    physics.contactPair(egg.collider, other, (man, flipped) => {
      if (man.numContacts() > 0) {
        const s = SURFACES[colliderSurf.get(other.handle)] ?? SURFACES.stone;
        const n = man.normal(); // points from collider1 to collider2
        // normal pointing from the surface into the egg
        contacts.push({ hard: s.hard, handle: other.handle, n: new THREE.Vector3(n.x, n.y, n.z).multiplyScalar(flipped ? 1 : -1) });
      }
    });
  });
  const touching = contacts.length > 0;
  egg.grounded = touching;

  const v = egg.body.linvel();
  const dv = new THREE.Vector3(v.x, v.y, v.z).sub(v0).addScaledVector(levelGravity, -DT);
  const impact = dv.length();

  // The surface that delivered the push is the one whose normal lines up with the change in
  // velocity (a glove hitting the side of an egg sitting on stone is a glove hit, not a stone hit).
  let hit = null, best = -Infinity;
  for (const c of contacts) { const a = impact > 0 ? c.n.dot(dv) / impact : 0; if (a > best) { best = a; hit = c; } }
  if (touching) egg.lastHard = contacts.reduce((m, c) => (c.n.y > m.n.y ? c : m)).hard; // floor, for rolling sound
  if (impact > 1.5) {
    const h = hit && best > 0.3 ? hit.hard : egg.lastHit ?? egg.lastHard;
    if (simTime - egg.lastKnock > 0.06) { audio.knock(impact / 12, h); egg.lastKnock = simTime; }
    const dmg = damageFor(impact, h);
    if (dmg > 0.4 && state === 'play') hurtEgg(dmg, dv, hit?.n ?? null);
  }
  // knocks on breakable walls wear them down (only the part of the hit aimed into the wall)
  if (hit && best > 0.3 && impact * best >= HIT_MIN && state === 'play') walls?.hit(hit.handle, impact * best, hit.n, audio);
  egg.lastHit = hit ? hit.hard : undefined;
}

// An egg can only roll around its long axis. Lying lengthwise to the slope it has to slide,
// and friction wins. A real egg swings round instead, so when it's stalled and you're tilting,
// turn it crosswise to the tilt.
function pivotAssist() {
  if (!egg.grounded || tilt.length() < 0.25) return;
  const lv = egg.body.linvel();
  const speed = Math.hypot(lv.x, lv.y, lv.z);
  if (speed > 2.5) return;
  const d = new THREE.Vector3(levelGravity.x, 0, levelGravity.z);
  if (d.lengthSq() < 1e-6) return;
  d.normalize();
  const r = egg.body.rotation();
  const a = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w));
  a.y = 0;
  if (a.lengthSq() < 0.05) return; // standing on its end: let it topple naturally
  a.normalize();
  const dot = a.dot(d);
  const cy = a.z * d.x - a.x * d.z;
  const tau = -PIVOT_K * dot * (cy >= 0 ? 1 : -1) * (1 - speed / 2.5) * Math.min(1, tilt.length());
  egg.body.applyTorqueImpulse({ x: 0, y: tau * DT * 60, z: 0 }, true);
}

// Hop / nudge: a little jump with a random tumble. Needs the egg on (or just off) the ground.
function hop() {
  if (state !== 'play' || !egg?.body) return;
  if (simTime - (egg.lastGround ?? -9) > 0.15 || simTime - (egg.lastHop ?? -9) < HOP_COOLDOWN) return;
  egg.lastHop = simTime;
  const m = egg.body.mass();
  const d = new THREE.Vector3(levelGravity.x, 0, levelGravity.z);
  if (d.lengthSq() > 1e-6) d.normalize().multiplyScalar(HOP_FWD * Math.min(1, tilt.length() * 1.5));
  egg.body.applyImpulse({ x: d.x * m, y: HOP_UP * m, z: d.z * m }, true);
  const w = egg.body.angvel();
  egg.body.setAngvel({ x: w.x + (Math.random() - 0.5) * 8, y: w.y + (Math.random() - 0.5) * 6, z: w.z + (Math.random() - 0.5) * 8 }, true);
  audio.hop();
  timerOn = true;
  const b = ui('btn-hop'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}

function hurtEgg(dmg, dv, nrm) {
  egg.health -= dmg;
  const sev = Math.min(1, dmg / 40);
  // impact spot = opposite of the push direction, in egg-local space
  const r = egg.body.rotation();
  const inv = new THREE.Quaternion(r.x, r.y, r.z, r.w).invert();
  const dir = dv.clone().normalize().negate().applyQuaternion(inv);
  egg.visual.crackAt(dir, sev);
  audio.crack(sev);
  addHudCrack(sev);
  const hud = document.querySelector('.hud-r');
  hud.classList.remove('hit'); void hud.offsetWidth; hud.classList.add('hit');
  shake = Math.min(0.5, 0.1 + sev * 0.5);
  if (egg.health <= 0) breakEgg(nrm ?? dv.clone().normalize());
  updateShellHud();
}

function breakEgg(normal) {
  egg.health = 0;
  const p = egg.body.translation();
  const pos = new THREE.Vector3(p.x, p.y, p.z);
  const up = normal.lengthSq() > 0 ? normal.clone().normalize() : new THREE.Vector3(0, 1, 0);
  splat = new Splat(world3, pos, up, levelGravity, egg.shell.base);
  hd.dressSplat(splat);
  world3.remove(egg.visual.mesh);
  physics.removeRigidBody(egg.body);
  egg.body = null;
  audio.splat();
  hideTip();
  ring.visible = false;
  shake = 0.6;
  state = 'splat';
  timerOn = false;
  const lines = ['Scrambled.', 'Over hard.', 'That\'s an omelette now.', 'Sunny side splat.', 'Shell shocked.', 'Eggs-pired.'];
  showSplat('SPLAT!', lines[(Math.random() * lines.length) | 0], 900);
}

// ---------------- Hatching ----------------
function startGoal() {
  state = 'goal';
  timerOn = false;
  audio.goal();
  const f = course.finish;
  const t = egg.body.translation(), r = egg.body.rotation();
  hatch = {
    t: 0, from: new THREE.Vector3(t.x, t.y, t.z), fromQ: new THREE.Quaternion(r.x, r.y, r.z, r.w),
    to: f.nest.clone().add(new THREE.Vector3(0, EGG_A + 0.05, 0)), toQ: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.heading + Math.PI),
    group: new THREE.Group(), stage: 0, confetti: [], orbit: camYaw,
  };
  physics.removeRigidBody(egg.body);
  egg.body = null;
  const condition = Math.max(0, egg.health);
  const ratio = runTime / curLevel.par;
  hatch.tidy = (walls?.brokenThisRun ?? 0) === 0;
  hatch.result = rollHatch(condition, ratio, hatch.tidy ? 0.25 : 0);
  hatch.condition = condition;
  world3.add(hatch.group);
  ring.visible = false;
  hideTip();
  if (egg.buttered) showTip('BUTTERED! You slid all the way to the nest.');
}

function updateHatch(dt) {
  const h = hatch;
  h.t += dt;
  const mesh = egg.visual.mesh;
  if (h.stage === 0) {
    const k = Math.min(1, h.t / 0.9), e = k * k * (3 - 2 * k);
    mesh.position.lerpVectors(h.from, h.to, e);
    mesh.position.y += Math.sin(k * Math.PI) * 1.4;
    mesh.quaternion.slerpQuaternions(h.fromQ, h.toQ, e);
    if (k >= 1) { h.stage = 1; h.nextCrack = 0.4; }
  } else if (h.stage === 1) {
    const w = h.t - 0.9;
    const amp = 0.06 + w * 0.12;
    mesh.position.copy(h.to);
    mesh.quaternion.copy(h.toQ).multiply(tmpQ.setFromEuler(new THREE.Euler(Math.sin(w * 25) * amp, 0, Math.cos(w * 21) * amp)));
    if (w > h.nextCrack) {
      h.nextCrack += 0.45;
      egg.visual.drawCrack(Math.random() * 512, 30 + Math.random() * 90, 0.45);
      audio.wobble();
    }
    if (w > 1.7) popEgg();
  } else if (h.stage === 2) {
    const w = h.t - h.popT;
    // cap flies off
    h.capV.addScaledVector(levelGravity, dt * 0.6);
    h.cap.position.addScaledVector(h.capV, dt);
    h.cap.rotation.x += dt * 7; h.cap.rotation.z += dt * 4;
    // creature pops up, then idles with little hops
    const k = Math.min(1, w / 0.45);
    const s = k < 1 ? 1.25 * Math.sin(k * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1;
    h.creature.scale.setScalar(Math.max(0.01, Math.min(1.25, s)));
    const hop = w > 0.8 ? Math.abs(Math.sin((w - 0.8) * 5)) * 0.18 : 0;
    h.creature.position.y = hop + Math.min(1, w / 0.45) * 0.42;
    h.creature.rotation.y = Math.sin(w * 1.3) * 0.5;
    for (const c of h.confetti) {
      c.v.addScaledVector(levelGravity, dt * 0.08); c.v.multiplyScalar(1 - dt * 1.5);
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.spin * dt; c.m.rotation.y += c.spin * 0.7 * dt;
    }
    if (h.sparkle) h.sparkle.rotation.y += dt * 2;
  }
}

function popEgg() {
  const h = hatch;
  h.stage = 2; h.popT = h.t;
  const halves = egg.visual.makeHalves();
  const mesh = egg.visual.mesh;
  mesh.visible = false;
  halves.low.position.copy(mesh.position); halves.low.quaternion.copy(mesh.quaternion);
  halves.cap.position.copy(mesh.position); halves.cap.quaternion.copy(mesh.quaternion);
  h.group.add(halves.low, halves.cap);
  h.cap = halves.cap;
  const toCam = camPos.clone().sub(h.to).setY(0).normalize();
  h.capV = new THREE.Vector3(0, 6, 0).addScaledVector(toCam, -1.5).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, 0));
  const { creature, shiny } = h.result;
  h.creature = buildCreature(creature.id, { shiny });
  h.creature.position.copy(h.to);
  h.creature.scale.setScalar(0.01);
  const holder = new THREE.Group(); holder.position.copy(h.to);
  holder.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(toCam.x, toCam.z));
  h.creature.position.set(0, 0, 0); h.creature.rotation.set(0, 0, 0);
  holder.add(h.creature);
  h.group.add(holder);
  holder.position.y = h.to.y - EGG_A; // nest floor
  const colors = [0xff6b6b, 0xffc93c, 0x5cc95c, 0x4aa3ff, 0xff8ad8, 0xffffff];
  const n = { common: 30, uncommon: 50, rare: 80, legendary: 140 }[creature.rarity];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.14), new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide }));
    m.position.copy(holder.position).add(new THREE.Vector3(0, 0.9, 0));
    const v = new THREE.Vector3((Math.random() - 0.5) * 7, 5 + Math.random() * 6, (Math.random() - 0.5) * 7);
    h.confetti.push({ m, v, spin: 5 + Math.random() * 10 });
    h.group.add(m);
  }
  if (shiny) {
    const sp = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xfff3a0 }));
      const a = (i / 8) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.6, 0.5 + (i % 2) * 0.35, Math.sin(a) * 0.6);
      sp.add(s);
    }
    holder.add(sp); h.sparkle = sp;
  }
  audio.hatch(creature.rarity);
  shake = 0.15;
  // record
  const key = creature.id;
  const rec = save.nest[key] ?? { count: 0, shiny: 0 };
  rec.count++; if (shiny) rec.shiny++;
  save.nest[key] = rec;
  const L = curLevel;
  // every hatch, so the Nest can show each version and where it came from
  save.log.push({ id: key, shiny, course: L.id, name: L.random ? `${L.name} (${L.code})` : undefined, shellType: egg.shell.id, shell: Math.round(h.condition), time: +runTime.toFixed(1), at: Date.now() });
  if (save.log.length > 500) save.log.splice(0, save.log.length - 500);
  const prev = save.best[L.id];
  if (!prev || runTime < prev.time) save.best[L.id] = { time: runTime, shell: Math.max(prev?.shell ?? 0, h.condition) };
  else if (h.condition > (prev.shell ?? 0)) prev.shell = h.condition;
  if (levelIndex >= 0) save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, levelIndex + 2));
  persist();
  course.dirty = true; // finished: next attempt gets fresh fences
  setTimeout(() => showHatchCard(), 700);
}

// ---------------- Main loop ----------------
let shake = 0;
let last = performance.now();
let menuT = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt);
  last = now;
  if (state === 'play') hd.watch(rawDt);
  input.update();

  if (state === 'paused') { hd.render(); return; }
  if (state === 'coop') {
    if (coopView === '2d') { coop2d.update(dt); coop2d.render(); }
    else { coop.update(dt); renderer.render(coop.scene, coop.camera); }
    return;
  }

  // tilt (only while actually playing)
  const playing = state === 'play';
  const tx = playing ? input.tilt.x : 0, ty = playing ? input.tilt.y : 0;
  const k = 1 - Math.exp(-dt * 7);
  tilt.x += (tx - tilt.x) * k; tilt.y += (ty - tilt.y) * k;
  if (playing && !timerOn && Math.hypot(tx, ty) > 0.2) timerOn = true;
  if (playing) camYaw += input.cam * dt * 2.2;

  // gravity in level space: lean "down" toward the tilt direction (camera relative)
  const fwd = tmpV.set(Math.sin(camYaw), 0, Math.cos(camYaw));
  const right = tmpV2.set(-Math.cos(camYaw), 0, Math.sin(camYaw));
  const dir = new THREE.Vector3().addScaledVector(fwd, tilt.y).addScaledVector(right, tilt.x);
  const mag = Math.min(1, dir.length());
  const ang = MAX_TILT * mag;
  if (mag > 1e-4) dir.normalize();
  levelGravity.set(0, -Math.cos(ang), 0).addScaledVector(dir, Math.sin(ang)).multiplyScalar(G);
  viewQ.setFromUnitVectors(tmpV.copy(levelGravity).normalize(), new THREE.Vector3(0, -1, 0));

  if (physics && (state === 'play' || state === 'goal' || state === 'splat' || state === 'lost' || state === 'menu')) {
    accumulator += dt;
    let n = 0;
    while (accumulator >= DT && n < 8) { stepPhysics(); accumulator -= DT; n++; }
    if (n === 8) accumulator = 0;
  }
  for (const m of movers) {
    const t = m.body.translation(), r = m.body.rotation();
    m.grp.position.set(t.x, t.y, t.z); m.grp.quaternion.set(r.x, r.y, r.z, r.w);
  }

  if (timerOn) runTime += dt;

  // egg visuals and game rules
  let pivot = null;
  if (egg && egg.body) {
    const t = egg.body.translation(), r = egg.body.rotation();
    egg.visual.mesh.position.set(t.x, t.y, t.z);
    egg.visual.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    pivot = new THREE.Vector3(t.x, t.y, t.z);
    const av = egg.body.angvel(), lv = egg.body.linvel();
    audio.roll(Math.hypot(lv.x, lv.y, lv.z) + Math.hypot(av.x, av.y, av.z) * 0.3, egg.grounded, egg.lastHard);

    if (state === 'play') {
      // auto camera: gently swing behind the direction of travel
      const sp = Math.hypot(lv.x, lv.z);
      if (sp > 2.5 && Math.abs(input.cam) < 0.1) {
        const want = Math.atan2(lv.x, lv.z);
        let d = want - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 1.9) camYaw += d * Math.min(1, dt * 0.9 * Math.min(1, sp / 6));
      }
      checkTips(pivot);
      updateRing(pivot, lv);
      if (t.y < course.killY + 11 && !egg.grounded && lv.y < -3 && !trackBelow(t)) lostEgg();
      else if (t.y < course.killY + 1) lostEgg();
      // remember the last solid spot on the track, for the butter save
      if (egg.grounded && Math.abs(lv.y) < 2 && t.y > course.killY + 7 && simTime - (egg.safeAt ?? -9) > 0.25) {
        egg.safeAt = simTime; egg.safe = { pos: new THREE.Vector3(t.x, t.y, t.z), yaw: camYaw };
      }
      else if (insideFinish(pivot)) startGoal();
    }
  } else {
    ring.visible = false;
    audio.roll(0, false);
  }
  if (state === 'goal' && hatch) updateHatch(dt);
  // falling off the course: into the pan, or past it into the sky
  if (state === 'lost' && egg?.body) {
    const t = egg.body.translation(), pan = course.pan;
    const inPan = Math.hypot(t.x - pan.x, t.z - pan.z) < pan.R - 0.5;
    const bt = pan.butter;
    let onButter = false;
    if (bt && !egg.butterUsed && t.y < bt.top + 0.5) {
      const lx = t.x - bt.x, lz = t.z - bt.z, c = Math.cos(-bt.rot), s2 = Math.sin(-bt.rot);
      onButter = Math.abs(lx * c - lz * s2) < bt.hx + 0.3 && Math.abs(lx * s2 + lz * c) < bt.hz + 0.3;
    }
    if (onButter) butterSave();
    else if (inPan && t.y < pan.y + 0.45) fryEgg(new THREE.Vector3(t.x, pan.y + 0.42, t.z));
    else if (t.y < pan.y - 30 && !egg.overboard) {
      egg.overboard = true;
      const lines = ['Missed the pan entirely.', 'Free-range, technically.', 'It wanted to fly.'];
      showSplat('OVERBOARD!', lines[(Math.random() * lines.length) | 0], 200);
    }
  }
  if (splat) splat.update(dt);
  walls?.update(dt, levelGravity);

  // ----- world tilt (visual) around the egg -----
  if (!pivot) pivot = hatch ? hatch.from.clone() : (splat ? splat.floorP.clone() : course?.spawn.pos.clone() ?? new THREE.Vector3());
  if (state === 'goal' && hatch) pivot = course.finish.nest.clone();
  // visual tilt is half the physical tilt: enough to sell it, without burying the camera
  const showQ = state === 'play' ? new THREE.Quaternion().slerp(viewQ, VISUAL_TILT) : new THREE.Quaternion();
  world3.quaternion.slerp(showQ, state === 'play' ? 1 : 1 - Math.exp(-dt * 4));
  world3.position.copy(pivot).sub(pivot.clone().applyQuaternion(world3.quaternion));
  const pivotView = pivot.clone().applyQuaternion(world3.quaternion).add(world3.position);

  // ----- camera -----
  const f = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  let target, look;
  if (state === 'menu') {
    menuT += dt;
    const a = camYaw + menuT * 0.18;
    target = pivotView.clone().add(new THREE.Vector3(-Math.sin(a) * 9, 4.5, -Math.cos(a) * 9));
    look = pivotView.clone().add(new THREE.Vector3(0, -0.5, 0));
  } else if (state === 'goal' && hatch) {
    hatch.orbit += dt * 0.25;
    const a = hatch.orbit;
    target = pivotView.clone().add(new THREE.Vector3(-Math.sin(a) * 3.9, 1.9, -Math.cos(a) * 3.9));
    look = pivotView.clone().add(new THREE.Vector3(0, -0.15, 0));
  } else if (state === 'splat' && splat) {
    target = pivotView.clone().addScaledVector(f, -3.6).add(new THREE.Vector3(0, 3.4, 0));
    look = pivotView.clone().add(new THREE.Vector3(0, -0.6, 0));
  } else {
    const fallSpeed = egg?.body ? Math.max(0, -egg.body.linvel().y) : 0;
    target = pivotView.clone().addScaledVector(f, -6.2).add(new THREE.Vector3(0, 4.3 + Math.min(3, fallSpeed * 0.12), 0));
    look = pivotView.clone().addScaledVector(f, 2.2).add(new THREE.Vector3(0, -0.3, 0));
  }
  const kp = 1 - Math.exp(-dt * (state === 'goal' ? 2.5 : 6));
  camPos.x += (target.x - camPos.x) * kp;
  camPos.z += (target.z - camPos.z) * kp;
  camPos.y += (target.y - camPos.y) * (1 - Math.exp(-dt * (state === 'goal' ? 2.5 : 8)));
  camLook.lerp(look, 1 - Math.exp(-dt * 10));
  camera.position.copy(camPos);
  if (shake > 0) {
    camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
    shake = Math.max(0, shake - dt * 1.6);
  }
  camera.lookAt(camLook);

  // sun + shadows follow the action
  sun.position.copy(pivotView).addScaledVector(SUN_DIR, 30);
  sun.target.position.copy(pivotView);

  weather?.update(dt, camera.position);

  // scenery bob
  const tt = now / 1000;
  for (const d of decoAnim) {
    if (d.flame) {
      const k = 0.75 + 0.3 * Math.sin(tt * 11 + d.ph) + 0.1 * Math.sin(tt * 23 + d.ph * 2);
      if (d.glow) d.o.scale.setScalar(0.85 + 0.2 * Math.sin(tt * 3 + d.ph)); else d.o.scale.set(1, k, 1);
    } else if (d.steam) {
      d.o.position.y += d.sp * dt;
      const k = (d.o.position.y - d.y0) / d.h;
      d.o.material.opacity = 0.35 * Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);
      d.o.scale.setScalar((d.base ?? 4) * (1 + k * 1.5));
      if (k >= 1) d.o.position.y = d.y0;
    } else if (d.drift) d.o.position.x = d.x0 + Math.sin(tt * 0.05 * d.drift + d.ph) * 12;
    else d.o.position.y = d.y0 + Math.sin(tt * 0.6 + d.ph) * d.amp;
  }

  // HUD
  if (state === 'play' || state === 'goal') ui('hud-time').textContent = fmtTime(runTime);
  if (tipTimer > 0) { tipTimer -= dt; if (tipTimer <= 0) hideTip(); }

  if (camOverride) { // testing only: look at something from a fixed spot (in level space)
    camera.position.copy(world3.localToWorld(new THREE.Vector3(...camOverride.pos)));
    camera.lookAt(world3.localToWorld(new THREE.Vector3(...camOverride.look)));
  }
  hd.render();
}

// Is there any track just below the egg? (So a bouncy egg low on the finale chute isn't "lost".)
function trackBelow(t) {
  const ray = new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
  const hit = physics.castRay(ray, 6, true, undefined, undefined, undefined, egg.body);
  return !!hit;
}

function insideFinish(p) {
  const z = course.finish;
  const local = p.clone().sub(z.pos).applyQuaternion(z.quat.clone().invert());
  return Math.abs(local.x) < z.half.x && Math.abs(local.y) < z.half.y && Math.abs(local.z) < z.half.z;
}

const rayDir = new THREE.Vector3();
function updateRing(p, lv) {
  rayDir.copy(levelGravity).normalize();
  const ray = new RAPIER.Ray({ x: p.x, y: p.y, z: p.z }, { x: rayDir.x, y: rayDir.y, z: rayDir.z });
  const hit = physics.castRayAndGetNormal(ray, 80, true, undefined, undefined, undefined, egg.body);
  const danger = ui('danger');
  if (!hit) { ring.visible = false; danger.classList.add('hidden'); return; }
  const toi = hit.timeOfImpact;
  const hp = p.clone().addScaledVector(rayDir, toi);
  const n = new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z);
  ring.visible = true;
  ring.position.copy(hp).addScaledVector(n, 0.04);
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  const h = Math.max(0, toi - 0.45);
  const vDown = Math.max(0, lv.x * rayDir.x + lv.y * rayDir.y + lv.z * rayDir.z);
  const vImpact = Math.sqrt(vDown * vDown + 2 * G * h);
  const surf = SURFACES[colliderSurf.get(hit.collider.handle)] ?? SURFACES.stone;
  const dmg = damageFor(vImpact, surf.hard);
  const col = dmg < 0.5 ? 0x5cff7a : dmg < egg.health ? 0xffd23c : 0xff4b4b;
  ring.material.color.setHex(col);
  const s = 0.9 + Math.min(1.5, h * 0.12);
  ring.scale.setScalar(s);
  const lethal = dmg >= egg.health && h > 0.6;
  danger.classList.toggle('hidden', !lethal);
}

// Course pop-up tips are switched off. Set to true to bring them back.
const COURSE_TIPS = false;
function checkTips(p) {
  if (!COURSE_TIPS) return;
  course.tips.forEach((t, i) => {
    if (tipsShown.has(i)) return;
    if (p.distanceTo(t.pos) < t.r) {
      tipsShown.add(i);
      showTip(t.text);
    }
  });
}

function lostEgg() {
  // Fell off. Keep simulating the fall; the pan (or the sky) decides how it ends.
  state = 'lost';
  timerOn = false;
  audio.fall();
  hideTip();
  ring.visible = false;
  ui('danger').classList.add('hidden');
}

// Secret: land on the butter and it slides you all the way to the finish nest.
function butterSave() {
  egg.butterUsed = true;
  egg.buttered = true;
  const f = course.finish;
  const fwd = new THREE.Vector3(Math.sin(f.heading), 0, Math.cos(f.heading));
  const at = f.gate.clone().addScaledVector(fwd, 0.9);
  egg.body.setTranslation({ x: at.x, y: at.y + 0.6, z: at.z }, true);
  egg.body.setLinvel({ x: fwd.x * 2, y: 0, z: fwd.z * 2 }, true);
  egg.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  camYaw = f.heading;
  const bm = course.pan.butter.mesh; bm.scale.y = 0.5; bm.position.y = 0.6; // it melted a bit
  state = 'play'; // the finish gate picks it up on the next frame and the hatch begins
  audio.butter?.();
  shake = 0.2;
}

function fryEgg(pos) {
  splat = new Splat(world3, pos, new THREE.Vector3(0, 1, 0), levelGravity, egg.shell.base, { fried: true });
  hd.dressSplat(splat);
  world3.remove(egg.visual.mesh);
  physics.removeRigidBody(egg.body);
  egg.body = null; egg.health = 0;
  audio.splat(); audio.sizzle();
  shake = 0.5;
  state = 'splat';
  updateShellHud();
  const lines = ['Sunny side down.', 'Fried to perfection.', 'Breakfast is served.', 'Over easy? Over.', 'Well, that\'s one way to cook.'];
  showSplat('FRIED!', lines[(Math.random() * lines.length) | 0], 900);
}

// ---------------- UI ----------------
function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
function updateShellHud() {
  const pct = Math.max(0, Math.round(egg?.health ?? 0));
  ui('hud-shell').textContent = pct + '%';
  ui('hud-egg-shape').style.fill = pct > 66 ? '#fffaf0' : pct > 33 ? '#ffe9b0' : '#ffc4b0';
}
function addHudCrack(sev) {
  const g = ui('hud-cracks');
  if (g.childElementCount > 10) return;
  let x = 8 + Math.random() * 24, y = 12 + Math.random() * 30;
  let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
  const n = 2 + Math.round(sev * 4);
  for (let i = 0; i < n; i++) { x += (Math.random() - 0.5) * 9; y += (Math.random() - 0.5) * 9; d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; }
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  g.appendChild(p);
}
function showTip(text) { const t = ui('tip'); t.textContent = text; t.classList.add('on'); tipTimer = 5; audio.tip(); }
function hideTip() { ui('tip').classList.remove('on'); tipTimer = 0; }

const screens = ['scr-title', 'scr-how', 'scr-nest', 'scr-dex', 'scr-coop', 'scr-random', 'scr-pause', 'scr-splat', 'scr-hatch'];
function show(id) { screens.forEach((s) => ui(s).classList.toggle('hidden', s !== id)); }

let splatShown = false;
function showSplat(title, sub, delay) {
  splatShown = false;
  ui('danger').classList.add('hidden');
  setTimeout(() => {
    const st = state === 'paused' ? pausedFrom : state;
    if (st !== 'splat' && st !== 'lost') return;
    ui('splat-title').textContent = title;
    ui('splat-sub').textContent = sub;
    splatShown = true;
    if (state !== 'paused') show('scr-splat');
  }, delay);
}

function showHatchCard() {
  if (state !== 'goal' || !hatch) return;
  const { creature, shiny, luck } = hatch.result;
  const r = ui('hatch-rarity');
  r.className = creature.rarity;
  r.textContent = RARITY[creature.rarity].label + (shiny ? ' \u00b7 Shiny' : '');
  ui('hatch-name').textContent = (shiny ? '★ ' : '') + creature.name + (shiny ? ' ★' : '');
  const rec = save.nest[creature.id];
  const firstOfVersion = shiny ? rec.shiny === 1 : rec.count - rec.shiny === 1;
  const shellName = egg.shell.name.toLowerCase();
  ui('hatch-flavor').textContent = `From a ${shellName} egg. ` + (firstOfVersion ? `New ${shiny ? 'shiny ' : ''}find for your coop! ` : '') + creature.flavor;
  ui('hatch-time').textContent = fmtTime(runTime);
  ui('hatch-shell').textContent = Math.round(hatch.condition) + '%';
  ui('hatch-luck').textContent = 'x' + luck.toFixed(1) + (hatch.tidy ? ' \u2605' : '');
  ui('hatch-luck').title = hatch.tidy ? 'Bonus: no fences broken' : '';
  const last = levelIndex >= LEVELS.length - 1;
  ui('btn-next').textContent = curLevel.random ? 'New random course' : last ? 'Back to start' : 'Next course';
  show('scr-hatch');
}

let seasonTab = 'spring'; // the title screen opens on Spring
function renderLevelList() {
  ui('season-tabs').innerHTML = SEASON_ORDER.map((k) => {
    const on = k === seasonTab;
    const done = LEVELS.filter((L) => L.season === k).every((L) => save.best[L.id]);
    return `<button role="tab" class="stab ${k}" data-season="${k}" aria-selected="${on}" tabindex="${on ? 0 : -1}">${SEASONS[k].label}${done ? ' \u2605' : ''}</button>`;
  }).join('');
  ui('level-list').setAttribute('aria-label', `${SEASONS[seasonTab].label} courses`);
  ui('level-list').className = `levels ${seasonTab}`;
  ui('level-list').innerHTML = LEVELS.map((L, i) => {
    if (L.season !== seasonTab) return '';
    const b = save.best[L.id];
    const locked = i >= save.unlocked;
    const best = b ? `Best ${fmtTime(b.time)}<br>Shell ${Math.round(b.shell)}%` : `Par ${fmtTime(L.par)}`;
    return `<button class="lvl ${L.season}" data-level="${i}" ${locked ? 'disabled' : ''}>
      <span class="n">${locked ? '?' : i + 1}</span>
      <span>${L.name}<small>${locked ? 'Finish the previous course to unlock' : L.blurb}</small></span>
      <span class="best">${locked ? '' : best}</span></button>`;
  }).join('');
}
ui('season-tabs').addEventListener('click', (e) => {
  const t = e.target.closest('[data-season]'); if (!t) return;
  audio.unlock(); audio.click();
  seasonTab = t.dataset.season; renderLevelList();
  ui('season-tabs').querySelector(`[data-season="${seasonTab}"]`).focus();
});
ui('season-tabs').addEventListener('keydown', (e) => {
  const i = SEASON_ORDER.indexOf(seasonTab);
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  seasonTab = SEASON_ORDER[(i + d + 4) % 4]; renderLevelList();
  ui('season-tabs').querySelector(`[data-season="${seasonTab}"]`).focus();
});

function startLevel(i) {
  const lvl = typeof i === 'number' ? LEVELS[i] : i;
  audio.unlock();
  if (lvl !== curLevel || !physics || course?.dirty) buildCourse(lvl);
  else { // reset movers
    simTime = 0;
  }
  spawnEgg();
  state = 'play';
  input.enabled = true;
  show(null);
  ui('hud').classList.remove('hidden');
  ui('btn-hop').classList.toggle('hidden', !touchy);
  ui('cam-btns').classList.toggle('hidden', !touchy);
  ui('hud-level').textContent = lvl.random ? `${lvl.name} \u00b7 ${lvl.code}` : lvl.name;
  ui('hud-time').textContent = fmtTime(0);
  ui('danger').classList.add('hidden');
  audio.stopMusic(); audio.startMusic(lvl.season);
  input.calibrate();   // however the phone is held now is "level"
  keepAwake(true);
}

function toMenu() {
  state = 'menu';
  if (course) course.dirty = true;
  keepAwake(false);
  refreshTiltUi();
  input.enabled = false;
  ui('hud').classList.add('hidden');
  ui('danger').classList.add('hidden');
  hideTip();
  if (!physics) buildCourse(0);
  removeEgg();
  spawnEgg();
  renderLevelList();
  show('scr-title');
}

// The menu button also works after a splat: "Back" returns to the splat card.
let pausedFrom = 'play';
function pause() {
  if (!['play', 'splat', 'lost'].includes(state)) return;
  pausedFrom = state;
  state = 'paused';
  ui('btn-resume').textContent = pausedFrom === 'play' ? 'Resume' : 'Back';
  show('scr-pause');
}
function resume() {
  if (state !== 'paused') return;
  state = pausedFrom;
  if (state === 'play') { input.calibrate(); show(null); }
  else show(splatShown ? 'scr-splat' : null);
  last = performance.now();
}

// Nest thumbnails, rendered once with a small offscreen renderer.
let thumbR = null;
const thumbCache = new Map();
function thumb(id, shiny, locked) {
  const key = `${id}:${shiny}:${locked}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    thumbR.setSize(96, 96, false);
    thumbR.outputColorSpace = THREE.SRGBColorSpace;
  }
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0xc7a27a, 2));
  const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(1, 2, 2); sc.add(d);
  const cr = buildCreature(id, { shiny, silhouette: locked });
  cr.rotation.y = 0.45;
  sc.add(cr);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  cam.position.set(0, 0.85, 2.7); cam.lookAt(0, 0.45, 0);
  thumbR.render(sc, cam);
  const url = thumbR.domElement.toDataURL();
  thumbCache.set(key, url);
  return url;
}

function renderNest() {
  const found = CREATURES.filter((c) => save.nest[c.id]).length;
  const shinies = CREATURES.filter((c) => save.nest[c.id]?.shiny).length;
  ui('nest-count').textContent = `${found} of ${CREATURES.length} hatched` + (shinies ? `, ${shinies} shiny` : '') + '. Tap one to see every version you\u2019ve found.';
  ui('nest-grid').innerHTML = CREATURES.map((c) => {
    const rec = save.nest[c.id];
    if (!rec) {
      return `<div class="card locked"><img alt="Unknown hatchling" src="${thumb(c.id, false, true)}">
        <div class="nm">???</div><div class="rr">${RARITY[c.rarity].label}</div></div>`;
    }
    const normal = rec.count - rec.shiny;
    return `<button class="card found" data-dex="${c.id}">
      <img alt="${c.name}" src="${thumb(c.id, normal === 0, false)}">
      <div class="nm">${c.name}</div><div class="rr">${RARITY[c.rarity].label}</div>
      <div class="vers">${normal ? `<span>x${normal}</span>` : ''}${rec.shiny ? `<span class="sh">\u2605 x${rec.shiny}</span>` : ''}</div></button>`;
  }).join('');
}

const shellById = Object.fromEntries(SHELLS.map((s) => [s.id, s]));
const courseById = Object.fromEntries(LEVELS.map((L) => [L.id, L]));
function renderDex(id) {
  const c = CREATURES.find((x) => x.id === id);
  const rec = save.nest[id] ?? { count: 0, shiny: 0 };
  const normal = rec.count - rec.shiny;
  ui('dex-name').textContent = c.name;
  ui('dex-rarity').textContent = RARITY[c.rarity].label;
  ui('dex-rarity').className = 'tag ' + c.rarity;
  ui('dex-flavor').textContent = c.flavor;
  const tile = (shiny, n) => `<div class="ver ${n ? '' : 'locked'}">
      <img alt="${n ? (shiny ? 'Shiny ' : '') + c.name : 'Not found yet'}" src="${thumb(id, shiny, !n)}">
      <b>${shiny ? '\u2605 Shiny' : 'Normal'}</b><span>${n ? `Hatched x${n}` : 'Not found yet'}</span></div>`;
  ui('dex-versions').innerHTML = tile(false, normal) + tile(true, rec.shiny);
  const log = save.log.filter((e) => e.id === id).reverse();
  const older = rec.count - log.length;
  const rows = log.map((e) => {
    const sh = shellById[e.shellType] ?? SHELLS[0];
    const when = new Date(e.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `<li><span class="sw" style="background:${sh.base}"></span>
      <span class="what">${e.shiny ? '<b class="star">\u2605 Shiny</b>' : 'Normal'} from a ${sh.name.toLowerCase()} egg
      <small>${courseById[e.course]?.name ?? e.name ?? 'Random course'} \u00b7 shell ${e.shell}% \u00b7 ${fmtTime(e.time)}</small></span>
      <span class="when">${when}</span></li>`;
  }).join('');
  ui('dex-log').innerHTML = rows + (older > 0 ? `<li class="older">${older} earlier hatch${older > 1 ? 'es' : ''} from before the log existed.</li>` : '');
  ui('dex-log-h').classList.toggle('hidden', !rec.count);
}

// ---------------- Phone tilt ----------------
const touchy = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let tiltPref = false;
try { tiltPref = localStorage.getItem('fallingeggs.tilt') === '1'; } catch { /* ignore */ }
const tiltBtns = [ui('btn-tilt'), ui('btn-tilt-p')];
if (touchy && Input.tiltSupported) tiltBtns.forEach((b) => b.classList.remove('hidden'));
function refreshTiltUi() {
  const on = input.motion.on;
  tiltBtns.forEach((b) => (b.textContent = `Phone tilt: ${on ? 'on' : tiltPref ? 'tap a course' : 'off'}`));
  ui('btn-recenter').classList.toggle('hidden', !on);
}
async function setTilt(want) {
  if (!want) {
    input.disableTilt(); tiltPref = false;
  } else {
    const ok = await input.enableTilt();
    tiltPref = ok;
    if (!ok) showTip('No tilt data from this browser. Open the game in Safari or Chrome over https, then allow motion access.');
  }
  try { localStorage.setItem('fallingeggs.tilt', tiltPref ? '1' : '0'); } catch { /* ignore */ }
  refreshTiltUi();
  return input.motion.on;
}
tiltBtns.forEach((b) => (b.onclick = () => { audio.unlock(); audio.click(); setTilt(!input.motion.on); }));
ui('btn-hop').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); hop(); });
input.onJolt = () => hop();
// hold-to-turn camera buttons for touch screens (same as Q / E)
for (const [id, dir] of [['cam-l', -1], ['cam-r', 1]]) {
  const b = ui(id);
  const on = (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); input.touchCam = dir; b.classList.add('on'); };
  const off = () => { if (input.touchCam === dir) input.touchCam = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
ui('btn-recenter').onclick = () => { input.calibrate(); audio.click(); showTip('Recentered: this is level now.'); };
// re-enable a saved preference on the first tap (iOS needs a tap to ask)
function resumeTiltPref() { if (tiltPref && !input.motion.on && touchy) setTilt(true); }

// keep the screen awake while playing
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null)); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
refreshTiltUi();

// buttons
ui('level-list').addEventListener('click', (e) => {
  const b = e.target.closest('.lvl');
  if (b && !b.disabled) { audio.unlock(); audio.click(); resumeTiltPref(); startLevel(+b.dataset.level); }
});
ui('btn-how').onclick = () => { audio.unlock(); audio.click(); show('scr-how'); };
ui('btn-nest').onclick = () => { audio.unlock(); audio.click(); renderNest(); show('scr-nest'); };
ui('nest-grid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dex]');
  if (b) { audio.click(); renderDex(b.dataset.dex); show('scr-dex'); }
});
ui('dex-back').onclick = () => { audio.click(); renderNest(); show('scr-nest'); };

function openCoop() {
  audio.unlock(); audio.click();
  let n;
  if (coopView === '2d') {
    if (!coop2d) coop2d = new Coop2D(ui('coop2d'), audio, input);
    n = coop2d.open(save);
  } else {
    if (!coop) coop = new Coop(renderer, audio, input);
    coop2d?.close();
    n = coop.open(save);
  }
  state = 'coop';
  ui('coop-view').textContent = coopView === '2d' ? '3D' : '2D';
  ui('coop-view').setAttribute('aria-label', coopView === '2d' ? 'Switch to the 3D coop' : 'Switch to the 2D coop');
  ui('coop-count').textContent = n
    ? `${n} hatchling${n === 1 ? '' : 's'} and Mother Hen`
    : 'Just Mother Hen so far. Hatch eggs to fill it!';
  const hint = ui('coop-hint'); hint.style.opacity = 1;
  hint.textContent = coopView === '2d' ? 'Drag to look around. Pinch or scroll to zoom.' : 'Drag to look around. Pinch or scroll to zoom. WASD to wander.';
  clearTimeout(openCoop.t); openCoop.t = setTimeout(() => (hint.style.opacity = 0), 5000);
  show('scr-coop');
  if (!audio.musicOn) audio.startMusic('spring');
}
function closeCoop() {
  if (state !== 'coop') return;
  coop?.close(); coop2d?.close();
  state = 'menu';
  last = performance.now();
  audio.stopMusic();
  renderNest(); show('scr-nest');
}
ui('btn-coop').onclick = openCoop;

// ---------------- Random courses ----------------
let randSeed = newSeed();
function renderRandom() {
  document.querySelectorAll('#rand-diff button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.d === randDiff)));
  const L = randomLevel(randSeed, randDiff);
  ui('rand-code').value = L.code;
  ui('rand-name').textContent = L.name;
  ui('rand-meta').textContent = `${SEASONS[L.season].label} \u00b7 par ${fmtTime(L.par)}`;
  ui('rand-err').textContent = '';
}
ui('btn-random').onclick = () => { audio.unlock(); audio.click(); renderRandom(); show('scr-random'); };
ui('rand-diff').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-d]'); if (!b) return;
  audio.click(); randDiff = +b.dataset.d; renderRandom();
});
ui('rand-roll').onclick = () => { audio.click(); randSeed = newSeed(); renderRandom(); };
ui('rand-code').addEventListener('change', () => {
  const c = parseCode(ui('rand-code').value, randDiff);
  if (!c) { ui('rand-err').textContent = 'Codes look like M-48213.'; return; }
  randSeed = c.seed; randDiff = c.diff; renderRandom();
});
ui('rand-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(ui('rand-code').value); ui('rand-err').textContent = 'Code copied.'; }
  catch { ui('rand-code').select(); ui('rand-err').textContent = 'Select the code and copy it.'; }
};
ui('rand-play').onclick = () => {
  const c = parseCode(ui('rand-code').value, randDiff);
  if (c) { randSeed = c.seed; randDiff = c.diff; }
  audio.unlock(); audio.click(); resumeTiltPref();
  startLevel(randomLevel(randSeed, randDiff));
};
ui('coop-back').onclick = () => { audio.click(); closeCoop(); };
// ---------------- Visual style ----------------
const STYLE_NAMES = { retro: 'Old school', smooth: 'Old school (smooth)', hd: 'New school' };
const styleBtn = () => (ui('btn-style').textContent = `Style: ${STYLE_NAMES[styleName]}`);
function setStyle(style, { auto = false } = {}) {
  try { localStorage.setItem(STYLE_KEY, style); } catch { /* ignore */ }
  styleName = style;
  hd.setEnabled(style === 'hd');
  if (!hd.enabled) scene.environment = null;
  resize();
  styleBtn();
  if (auto) {
    // too slow mid-run: keep playing, the course switches over properly next time it's built
    if (course) course.dirty = true;
    showTip('Switched to Old school style for smoother play.', 4);
    return;
  }
  if (curLevel) buildCourse(curLevel);
}
ui('btn-style').onclick = () => setStyle({ retro: 'smooth', smooth: 'hd', hd: 'retro' }[styleName]);
styleBtn();

const soundBtn = () => (ui('btn-mute').textContent = `Sound: ${audio.soundLabel}`);
ui('btn-mute').onclick = () => {
  audio.unlock();
  audio.cycleSound();
  soundBtn();
  if (!audio.muted) { audio.click(); if (!audio.musicOn) audio.startMusic(audio.wantMusic || 'spring'); }
};
soundBtn();
ui('version').textContent = `v${__APP_VERSION__}`;
document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => { audio.click(); show('scr-title'); }));
ui('btn-pause').onclick = () => pause();
ui('btn-resume').onclick = () => resume();
ui('btn-restart').onclick = () => startLevel(curLevel);
ui('btn-quit').onclick = () => toMenu();
ui('btn-retry').onclick = () => startLevel(curLevel);
ui('btn-again').onclick = () => startLevel(curLevel);
ui('btn-menu').onclick = () => toMenu();
ui('btn-next').onclick = () => {
  if (curLevel.random) startLevel(randomLevel(newSeed(), curLevel.diff));
  else if (levelIndex >= LEVELS.length - 1) toMenu(); else startLevel(levelIndex + 1);
};

input.onKey = (code) => {
  audio.unlock();
  if (code === 'Escape' && state === 'coop') { closeCoop(); return; }
  if (code === 'Escape' || code === 'KeyP') {
    if (['play', 'splat', 'lost'].includes(state)) pause(); else if (state === 'paused') resume();
  } else if (code === 'KeyR') {
    if (['play', 'splat', 'lost', 'paused'].includes(state)) startLevel(curLevel);
  } else if (code === 'Space') {
    hop();
  } else if (code === 'KeyM') {
    audio.setMuted(!audio.muted);
    soundBtn();
  } else if (code === 'Enter' && state === 'menu' && document.activeElement === document.body) {
    startLevel(Math.min(save.unlocked - 1, LEVELS.length - 1));
  }
};
addEventListener('visibilitychange', () => { if (document.hidden) pause(); else if (state !== 'menu') keepAwake(true); });
addEventListener('pointerdown', () => audio.unlock(), { once: true });

// ---------------- Boot ----------------
await RAPIER.init();
buildCourse(0);
toMenu();
ui('loading').remove();
requestAnimationFrame(frame);

// test hook (used by automated checks; harmless in play)
let camOverride = null;
window.__fe = {
  setCam(pos, look) { camOverride = pos ? { pos, look } : null; },
  scene, world3, lostEgg,
  get state() { return state; }, get egg() { return egg; }, get course() { return course; }, get runTime() { return runTime; },
  get hatch() { return hatch; }, get camYaw() { return camYaw; }, get walls() { return walls; }, get friedCount() { return friedTrail.length + (splat?.fried ? 1 : 0); },
  startLevel, toMenu, input, LEVELS, randomLevel, audio,
  teleport(x, y, z) { egg.body.setTranslation({ x, y, z }, true); egg.body.setLinvel({ x: 0, y: 0, z: 0 }, true); },
};
