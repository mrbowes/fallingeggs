import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Breakable side walls. Each wall box from the course builder is cut into short panels with
// their own collider. A hard enough knock costs a panel 1 hit point (2 for a big one); at 0 it
// bursts apart and the gap stays open on your next attempts at that course.

// wear: tint for "hits taken" and for "one hit left" (multiplies the texture / base colour)
export const DURABILITY = {
  picket: { hp: 2, debris: [0xfffaf2, 0xe9e2d4, 0xd9cfbd], sound: 'wood', fence: true, wear: [0xc9c2b4, 0x8f6f4c], bump: 0xf2ece0 },
  picket1: { hp: 1, debris: [0xfffaf2, 0xe9e2d4, 0xd9cfbd], sound: 'wood', fence: true, wear: [0xc9c2b4, 0x8f6f4c], bump: 0xf2ece0 },
  hedge: { hp: 3, debris: [0x3f9f45, 0x4db352, 0x2f7d35, 0xff9ccf], sound: 'leaf', wear: [0xc8c060, 0x9a6a38], bump: 0x3f9f45 },
  haybale: { hp: 2, debris: [0xe8c04f, 0xf5d670, 0xc99a2c], sound: 'leaf', wear: [0xd0a870, 0x8a6438], bump: 0xe8c04f },
  snow: { hp: 1, debris: [0xffffff, 0xe2ecfa, 0xd6e3f5], sound: 'snow', wear: [0xd6e3f5, 0xb8c8de], bump: 0xf4f8ff },
};
// Wooden walls become white picket fences ('picket1' is a flimsy one-hit fence).
export const wallKind = (surf) => (surf === 'wood' ? 'picket' : surf);
export const HIT_MIN = 3.0;   // impact speed that counts as a knock
export const HIT_BIG = 7.0;   // impact speed that counts double

const THICK = 0.6;            // track floor thickness (matches builder.js)
const PANEL = 2.0;            // target panel length

const picketMat = new THREE.MeshLambertMaterial({ color: 0xfffaf2, flatShading: true });
const railMat = new THREE.MeshLambertMaterial({ color: 0xe3dccd, flatShading: true });

// A picket fence panel, built along +z, centred on the origin. Merged into two geometries.
function picketGeometry(len, half) {
  const surface = -half.y + THICK;
  const h = half.y * 2 - THICK + 0.1;
  const pick = [], rail = [];
  const n = Math.max(2, Math.round(len / 0.3));
  for (let i = 0; i < n; i++) {
    const z = -len / 2 + (i + 0.5) * (len / n);
    const b = new THREE.BoxGeometry(0.1, h, 0.06); b.translate(0, surface + h / 2, z); pick.push(b);
    const t = new THREE.ConeGeometry(0.075, 0.14, 4); t.rotateY(Math.PI / 4); t.translate(0, surface + h + 0.07, z); pick.push(t);
  }
  for (const y of [0.3, 0.72]) {
    const r = new THREE.BoxGeometry(0.08, 0.07, len); r.translate(-0.02, surface + h * y, 0); rail.push(r);
  }
  return { pickets: mergeGeometries(pick), rails: mergeGeometries(rail) };
}

export class Walls {
  constructor({ physics, RAPIER, body, colliderSurf, group, surfaceMaterial, boxGeometry, colliderFor }) {
    Object.assign(this, { physics, RAPIER, body, colliderSurf, group, surfaceMaterial, boxGeometry, colliderFor });
    this.byHandle = new Map();
    this.panels = [];
    this.debris = [];
    this.brokenThisRun = 0;
  }

  // Returns true if the box was handled as a breakable wall.
  add(b) {
    const kind = wallKind(b.surf);
    if (!b.wall || !DURABILITY[kind]) return false;
    const alongX = b.half.x > b.half.z;
    const full = (alongX ? b.half.x : b.half.z) * 2;
    const n = Math.max(1, Math.round(full / PANEL));
    const len = full / n;
    for (let i = 0; i < n; i++) {
      const off = -full / 2 + (i + 0.5) * len;
      const local = alongX ? new THREE.Vector3(off, 0, 0) : new THREE.Vector3(0, 0, off);
      const pos = local.applyQuaternion(b.quat).add(b.pos);
      const half = alongX ? new THREE.Vector3(len / 2, b.half.y, b.half.z) : new THREE.Vector3(b.half.x, b.half.y, len / 2);
      const surfPhys = DURABILITY[kind].fence ? 'wood' : b.surf;
      const d = this.colliderFor(this.RAPIER.ColliderDesc.cuboid(half.x + 0.005, half.y, half.z + 0.005), surfPhys)
        .setTranslation(pos.x, pos.y, pos.z).setRotation(b.quat);
      const collider = this.physics.createCollider(d, this.body);
      this.colliderSurf.set(collider.handle, surfPhys);
      let mesh;
      if (DURABILITY[kind].fence) {
        mesh = new THREE.Group();
        const g = picketGeometry(len, half);
        const p = new THREE.Mesh(g.pickets, picketMat), r = new THREE.Mesh(g.rails, railMat);
        p.castShadow = r.castShadow = true;
        mesh.add(p, r);
        if (alongX) mesh.rotation.y = Math.PI / 2;
        const outer = new THREE.Group(); outer.add(mesh); mesh = outer;
      } else {
        mesh = new THREE.Mesh(this.boxGeometry(half.x, half.y, half.z), this.surfaceMaterial(b.surf));
        mesh.castShadow = mesh.receiveShadow = true;
      }
      mesh.position.copy(pos); mesh.quaternion.copy(b.quat);
      this.group.add(mesh);
      const panel = { collider, mesh, kind, hp: DURABILITY[kind].hp, max: DURABILITY[kind].hp, pos, quat: b.quat.clone(), alongX, broken: false, half, len };
      this.byHandle.set(collider.handle, panel);
      this.panels.push(panel);
    }
    return true;
  }

  // Called from the physics step with the collider that took the hit.
  hit(handle, impact, dir, audio) {
    const p = this.byHandle.get(handle);
    if (!p || p.broken || impact < HIT_MIN) return;
    if (p.cool && performance.now() - p.cool < 250) return; // one knock per bump
    p.cool = performance.now();
    p.hp -= impact >= HIT_BIG ? 2 : 1;
    if (p.hp <= 0) this.break(p, dir, audio);
    else {
      // damaged: the panel leans and settles a little
      const lean = 0.22 * (1 - p.hp / p.max) + 0.06;
      const axis = new THREE.Vector3(p.alongX ? 1 : 0, 0, p.alongX ? 0 : 1).applyQuaternion(p.quat);
      p.mesh.quaternion.copy(p.quat).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, lean * (Math.random() < 0.5 ? 1 : -1)));
      p.mesh.position.y = p.pos.y - 0.05;
      this.tint(p);
      audio?.wallHit?.(DURABILITY[p.kind].sound, false);
    }
  }

  // Colour shows how many hits are left: the second tint means "one more and it goes".
  tint(p) {
    const wear = DURABILITY[p.kind].wear;
    const col = new THREE.Color(p.hp <= 1 ? wear[1] : wear[0]);
    p.mesh.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.ownMat) { o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); o.userData.ownMat = true; }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.color.copy(col);
        if (m.map) m.color.multiplyScalar(1.05);
      }
    });
  }

  // Broken bits that stay on the track as little bumps until the course resets.
  leaveBumps(p, dir) {
    if (!dir) return;
    const inward = new THREE.Vector3(dir.x, 0, dir.z);
    if (inward.lengthSq() < 0.01) return;
    inward.normalize();
    const along = new THREE.Vector3(p.alongX ? 1 : 0, 0, p.alongX ? 0 : 1).applyQuaternion(p.quat).setY(0).normalize();
    const surfaceY = p.pos.y - p.half.y + THICK;
    const D = DURABILITY[p.kind];
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const at = p.pos.clone().addScaledVector(inward, 0.55 + Math.random() * 0.9).addScaledVector(along, (Math.random() - 0.5) * p.len * 0.8);
      // only if there is track there to rest on
      const ray = new this.RAPIER.Ray({ x: at.x, y: surfaceY + 0.6, z: at.z }, { x: 0, y: -1, z: 0 });
      const hit = this.physics.castRay(ray, 1.2, true, this.RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      if (!hit) continue;
      const y = surfaceY + 0.6 - hit.timeOfImpact;
      const yaw = Math.random() * Math.PI;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      const half = D.fence ? new THREE.Vector3(0.34, 0.045, 0.07) : new THREE.Vector3(0.16, 0.06, 0.14);
      const d = this.colliderFor(this.RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z), 'wood')
        .setTranslation(at.x, y + half.y, at.z).setRotation(q);
      this.colliderSurf.set(this.physics.createCollider(d, this.body).handle, 'wood');
      const m = new THREE.Mesh(D.fence ? new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2) : new THREE.IcosahedronGeometry(0.18, 0),
        new THREE.MeshLambertMaterial({ color: D.bump, flatShading: true }));
      m.position.set(at.x, y + half.y, at.z); m.quaternion.copy(q);
      if (!D.fence) m.scale.set(1, 0.55, 1);
      m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
    }
  }

  break(p, dir, audio) {
    p.broken = true;
    this.brokenThisRun++;
    this.physics.removeCollider(p.collider, false);
    this.colliderSurf.delete(p.collider.handle);
    this.byHandle.delete(p.collider.handle);
    p.mesh.visible = false;
    this.leaveBumps(p, dir);
    audio?.wallHit?.(DURABILITY[p.kind].sound, true);
    const cols = DURABILITY[p.kind].debris;
    for (let i = 0; i < 14; i++) {
      const s = DURABILITY[p.kind].fence ? new THREE.BoxGeometry(0.08, 0.3 + Math.random() * 0.3, 0.05) : new THREE.IcosahedronGeometry(0.07 + Math.random() * 0.09, 0);
      const m = new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: cols[i % cols.length], flatShading: true }));
      m.position.copy(p.pos).add(new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 0.4, (Math.random() - 0.5) * 1.6));
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3);
      if (dir) v.addScaledVector(dir, -2.5);
      this.group.add(m);
      this.debris.push({ m, v, w: new THREE.Vector3().randomDirection().multiplyScalar(8), t: 0 });
    }
  }

  update(dt, gravity) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.t += dt;
      d.v.addScaledVector(gravity, dt * 0.6);
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt;
      if (d.t > 1.8) { this.group.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); this.debris.splice(i, 1); }
    }
  }

  get brokenTotal() { return this.panels.filter((p) => p.broken).length; }
}
