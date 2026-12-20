// "New school" visual style: realistic materials, sky lighting, soft shadows and smoothing.
// The game itself (physics, levels, egg) is identical; this only swaps how the courses look.
// Quality steps down by itself if the frame rate drops, and falls back to Old school if even the
// lowest step can't keep up.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const STYLE_KEY = 'fallingeggs.style';
const BASE = './hd/';

// Which photo-texture set each surface uses: [set, world units per tile, tint].
// Ground surfaces get a different texture on the sides of the track (dirt under the turf).
const T = (set, size, tint = 0xffffff) => ({ set, size, tint });
const DIRT = T('forest_ground_04', 3, 0xe8d8c8);
const SETS = {
  grass:   { top: T('rocky_terrain_02', 5, 0xf4ffd8), side: DIRT, rough: 1 },
  meadow:  { top: T('rocky_terrain_02', 5, 0xd2f5b4), side: DIRT, rough: 1 },
  autumn:  { top: T('leafy_grass', 4, 0xffe6b0), side: DIRT, rough: 1 },
  hay:     { all: T('thatch_roof_angled', 2.2, 0xf7d77a), rough: 1 },
  haybale: { all: T('thatch_roof_angled', 2.2, 0xf2cc66), rough: 1 },
  wood:    { all: T('wood_planks', 3, 0xffe9d2), rough: 0.9 },
  picket1: { all: T('wood_planks', 3, 0xffe9d2), rough: 0.9 },
  hedge:   { all: T('forest_leaves_03', 1.6, 0xb0f890), rough: 1, normal: 1.6 },
  stone:   { all: T('cobblestone_floor_04', 3), rough: 1 },
  tile:    { keepMap: true, rough: 0.25 },
  snow:    { top: T('snow_02', 4), side: T('snow_02', 4, 0xe8f0ff), rough: 0.9 },
  sand:    { all: T('coast_sand_01', 4), rough: 1 },
  leaves:  { all: T('forest_leaves_03', 1.6, 0xffc080), rough: 1 },
  metal:   { all: T('metal_plate', 2, 0xd8e0ea), metal: 0.85, rough: 0.8 },
  iron:    { plain: 0x2e2e34, metal: 0.45, rough: 0.6 },     // seasoned cast iron: dark, soft sheen
  panfloor:{ plain: 0x2a2a30, metal: 0.55, rough: 0.45 },
  cliff:   { all: T('forest_ground_04', 3, 0xd9b48c), rough: 1 },
  stove:   { plain: 0x1b1b20, metal: 0.15, rough: 0.18 },   // glossy black glass cooktop, so it never reads as a hole to the sky
  counter: { all: T('kitchen_wood', 45, 0xfff2e2), rough: 0.8 },
  counterFall: { all: T('kitchen_wood', 45, 0xd8a878), rough: 0.8 },
};
// Which part of a mesh is "top" for ground surfaces, by geometry groups.
const GROUND_PARTS = {
  BoxGeometry: ['side', 'side', 'top', 'side', 'side', 'side'],  // +x -x +y -y +z -z
  CylinderGeometry: ['side', 'top', 'side'],                       // wall, top cap, bottom cap
};

// How many world units the 0..1 UV range covers, so photo textures keep a real-world size.
function uvScale(geo, group) {
  const p = geo.parameters || {};
  if (geo.userData?.worldUV) return [1, 1];
  switch (geo.type) {
    case 'BoxGeometry': {
      const d = [[p.depth, p.height], [p.depth, p.height], [p.width, p.depth], [p.width, p.depth], [p.width, p.height], [p.width, p.height]];
      return d[group ?? 2];
    }
    case 'PlaneGeometry': return [p.width, p.height];
    case 'CircleGeometry': case 'RingGeometry': { const r = p.radius ?? p.outerRadius; return [r * 2, r * 2]; }
    case 'CylinderGeometry': case 'ConeGeometry': {
      const r = Math.max(p.radiusTop ?? p.radius ?? 1, p.radiusBottom ?? p.radius ?? 1);
      return group === 0 || group === undefined ? [Math.PI * 2 * r, p.height] : [r * 2, r * 2];
    }
    case 'SphereGeometry': case 'IcosahedronGeometry': return [Math.PI * 2 * p.radius, Math.PI * p.radius];
    case 'TorusGeometry': return [Math.PI * 2 * p.radius, Math.PI * 2 * p.tube];
    default: return [1, 1];
  }
}

// Quality steps. 2: desktop, 1: newer phones, 0: lowest before giving up.
const TIERS = [
  { ratio: 1, shadow: 1024, ao: false, msaa: 0 },
  { ratio: 1.5, shadow: 2048, ao: false, msaa: 4 },
  { ratio: 2, shadow: 2048, ao: true, msaa: 4 },
];

export function defaultStyle() {
  try { const s = localStorage.getItem(STYLE_KEY); if (s === 'hd' || s === 'retro') return s; } catch { /* ignore */ }
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (!coarse) return 'hd';
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  return cores >= 4 && mem >= 4 ? 'hd' : 'retro';
}

export class HD {
  constructor({ renderer, scene, camera, sun, hemi, onTooSlow }) {
    Object.assign(this, { renderer, scene, camera, sun, hemi, onTooSlow });
    this.enabled = false;
    this.tier = matchMedia('(pointer: coarse)').matches ? 1 : 2;
    this.texLoader = new THREE.TextureLoader();
    this.sets = {};        // set name -> { color, normal, rough, ready }
    this.matCache = new Map();
    this.converted = new WeakMap();
    this.sky = null;       // { background, env }
    this.composer = null;
    this.size = [1, 1];
    this._frames = 0; this._acc = 0; this._slow = 0; this._grace = 3;
    this.noWatch = /[?&]nowatch/.test(location.search); // for testing on slow machines
  }

  // ---------- switching ----------
  setEnabled(on) {
    this.enabled = on;
    const r = this.renderer;
    r.shadowMap.type = on ? THREE.PCFShadowMap : THREE.BasicShadowMap;
    r.domElement.classList.toggle('hd', on);
    this._applyTier();
    if (on) this._loadSky();
  }

  pixelRatio() { return Math.min(window.devicePixelRatio || 1, TIERS[this.tier].ratio); }

  setSize(w, h) {
    this.size = [w, h];
    if (!this.enabled) return;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(w, h, false);
    this._buildComposer();
  }

  _applyTier() {
    const t = TIERS[this.tier], sun = this.sun;
    const want = this.enabled ? t.shadow : 1024;
    if (sun.shadow.mapSize.x !== want) {
      sun.shadow.mapSize.set(want, want);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
    sun.shadow.radius = this.enabled ? 3 : 1;
    sun.shadow.bias = this.enabled ? -0.0006 : -0.0015;
    sun.shadow.normalBias = this.enabled ? 0.02 : 0;
    if (this.enabled) this.setSize(...this.size);
  }

  _buildComposer() {
    this.composer?.dispose?.();
    this.composer = null;
    const t = TIERS[this.tier];
    if (!t.msaa && !t.ao) return; // lowest step draws straight to the screen
    const [w, h] = this.size, pr = this.pixelRatio();
    const rt = new THREE.WebGLRenderTarget(Math.round(w * pr), Math.round(h * pr), { type: THREE.HalfFloatType, samples: t.msaa });
    const c = new EffectComposer(this.renderer, rt);
    c.setPixelRatio(pr); c.setSize(w, h);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (t.ao) {
      const ao = new GTAOPass(this.scene, this.camera, Math.round(w * pr), Math.round(h * pr));
      ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 12 });
      c.addPass(ao);
    }
    c.addPass(new OutputPass());
    this.composer = c;
  }

  render() {
    if (this.enabled && this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  // ---------- frame-rate watch ----------
  // Call every frame while playing with the real (unscaled) frame time.
  watch(dt) {
    if (!this.enabled || this.noWatch) return;
    if (this._grace > 0) { this._grace -= dt; return; }
    this._acc += dt; this._frames++;
    if (this._acc < 2) return;
    const fps = this._frames / this._acc;
    this._acc = 0; this._frames = 0;
    if (fps < (this.tier > 0 ? 48 : 38)) this._slow++; else this._slow = 0;
    if (this._slow < (this.tier > 0 ? 2 : 3)) return;
    this._slow = 0; this._grace = 3;
    if (this.tier > 0) { this.tier--; this._applyTier(); } else this.onTooSlow?.();
  }
  resetWatch() { this._grace = 3; this._acc = 0; this._frames = 0; this._slow = 0; }

  // ---------- sky ----------
  _loadSky() {
    if (this._skyPromise) return this._skyPromise;
    this._skyPromise = new Promise((resolve) => {
      new HDRLoader().load(BASE + 'sky-spring.hdr', (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const pm = new THREE.PMREMGenerator(this.renderer);
        const env = pm.fromEquirectangular(tex).texture;
        pm.dispose();
        this.sky = { background: tex, env };
        resolve(this.sky);
      }, undefined, () => resolve(null));
    });
    return this._skyPromise;
  }

  // Called after a course is built. Swaps materials, sky and lighting once the textures are in.
  async dressCourse(root, season, isCurrent) {
    if (!this.enabled) return;
    const need = new Set();
    root.traverse((o) => {
      const mats = o.isMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        const def = SETS[m?.userData?.surf];
        if (!def) continue;
        for (const k of ['top', 'side', 'all']) if (def[k]?.set) need.add(def[k].set);
      }
    });
    await Promise.all([...need].map((s) => this._loadSet(s)).concat(this._loadSky()));
    if (!this.enabled || !isCurrent()) return;
    this.upgrade(root);
    this._dressScene(season);
  }

  _dressScene(season) {
    const s = this.scene;
    if (this.sky) {
      s.environment = this.sky.env;
      s.environmentIntensity = 0.9;
      if (season === 'spring' || season === 'summer') { s.background = this.sky.background; s.backgroundIntensity = 1; }
    }
    if (s.fog) { s.fog.near = 90; s.fog.far = 360; }
    this.hemi.intensity *= 0.5;
    this.sun.intensity *= 1.35;
  }

  // ---------- textures ----------
  _loadSet(name) {
    if (this.sets[name]) return this.sets[name].ready;
    const load = (file, srgb) => new Promise((res) => {
      this.texLoader.load(`${BASE}tex/${name}/${file}.jpg`, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        res(t);
      }, undefined, () => res(null));
    });
    const entry = {};
    entry.ready = Promise.all([load('color', true), load('normal'), load('rough')]).then(([color, normal, rough]) => {
      Object.assign(entry, { color, normal, rough });
    });
    this.sets[name] = entry;
    return entry.ready;
  }

  _surfMat(surf, part, src, scale = [1, 1]) {
    const key = `${surf}:${part}:${scale[0].toFixed(1)}:${scale[1].toFixed(1)}`;
    if (this.matCache.has(key)) return this.matCache.get(key);
    const def = SETS[surf];
    const spec = def[part] || def.all || def.top;
    let m;
    if (def.keepMap) {
      m = this._generic(src);
      m.roughness = def.rough;
    } else if (def.plain !== undefined) {
      m = new THREE.MeshStandardMaterial({ color: def.plain, roughness: def.rough, metalness: def.metal ?? 0, side: src.side });
    } else {
      const set = this.sets[spec.set];
      const rx = scale[0] / spec.size, ry = scale[1] / spec.size;
      const tex = (t) => { if (!t) return null; const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
      m = new THREE.MeshStandardMaterial({
        color: spec.tint, map: tex(set.color), normalMap: tex(set.normal), roughnessMap: tex(set.rough),
        roughness: def.rough ?? 1, metalness: def.metal ?? 0,
      });
      const ns = def.normal ?? 1; m.normalScale.set(ns, ns);
    }
    m.userData.hd = true;
    this.matCache.set(key, m);
    return m;
  }

  // Everything without a photo texture: keep its colours, give it real shading.
  _generic(src) {
    if (this.converted.has(src)) return this.converted.get(src);
    let m;
    if (src.isMeshLambertMaterial || src.isMeshPhongMaterial) {
      const map = src.map ? src.map.clone() : null;
      if (map) { map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4; map.needsUpdate = true; }
      m = new THREE.MeshStandardMaterial({
        color: src.color, map, emissive: src.emissive, transparent: src.transparent, opacity: src.opacity,
        side: src.side, depthWrite: src.depthWrite, vertexColors: src.vertexColors,
        roughness: src.isMeshPhongMaterial ? 0.35 : 0.82, metalness: src.isMeshPhongMaterial ? 0.4 : 0,
        flatShading: false,
      });
      if (src.userData?.hdLook === 'cloud') { m.roughness = 1; m.emissive = new THREE.Color(0x6a6e74); }
      const surf = src.userData?.surf;
      if (surf === 'ice') { m.roughness = 0.05; m.transparent = true; m.opacity = 0.85; m.envMapIntensity = 1.6; }
      if (surf === 'jelly') { m.roughness = 0.15; m.envMapIntensity = 1.4; }
      if (surf === 'rubber') m.roughness = 0.55;
      if (surf === 'cushion' || surf === 'mitt') m.roughness = 0.95;
    } else {
      m = src; // basic/sprite/standard materials stay as they are
    }
    m.userData = { ...src.userData, hd: true };
    this.converted.set(src, m);
    return m;
  }

  upgrade(root) {
    root.traverse((o) => {
      if (!o.isMesh || o.userData.hdDone || o.userData.noHD) return;
      o.userData.hdDone = true;
      const geo = o.geometry;
      // chunky low-poly blobs (clouds, tree tops, pebbles) become smooth and round
      if (geo?.type === 'IcosahedronGeometry' && geo.parameters.detail === 0) {
        o.geometry = this._smoothIco(geo.parameters.radius);
      }
      const src = o.material;
      if (Array.isArray(src)) { o.material = src.map((m) => this._generic(m)); return; }
      const surf = src?.userData?.surf, def = SETS[surf];
      const parts = GROUND_PARTS[geo?.type];
      if (def && !def.keepMap && (def.top || def.side) && parts && geo.groups.length === parts.length) {
        o.material = parts.map((p, i) => this._surfMat(surf, p, src, uvScale(geo, i)));
      } else if (def && !def.keepMap && geo.groups.length > 1 && !geo.userData?.worldUV) {
        o.material = geo.groups.map((g, i) => this._surfMat(surf, 'all', src, uvScale(geo, i)));
      } else if (def) {
        o.material = this._surfMat(surf, 'all', src, uvScale(geo));
      } else {
        o.material = this._generic(src);
      }
    });
  }

  _smoothIco(r) {
    this._icoCache ??= new Map();
    const k = r.toFixed(3);
    if (!this._icoCache.has(k)) this._icoCache.set(k, new THREE.IcosahedronGeometry(r, 3));
    return this._icoCache.get(k);
  }

  // ---------- the egg ----------
  dressEgg(visual) {
    if (!this.enabled) return;
    const s = visual.shell;
    const m = new THREE.MeshPhysicalMaterial({
      map: visual.tex, roughness: s.metal ? 0.22 : 0.48, metalness: s.metal ? 0.7 : 0,
      clearcoat: s.metal ? 0.6 : 0.2, clearcoatRoughness: 0.35,
      sheen: s.metal ? 0 : 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff),
      normalMap: eggBumps(), normalScale: new THREE.Vector2(0.35, 0.35),
    });
    visual.mat = m;
    visual.mesh.material = m;
  }
}

// Fine pitted texture of a real eggshell, made once as a normal map.
let _eggBumps = null;
function eggBumps() {
  if (_eggBumps) return _eggBumps;
  const N = 256, h = new Float32Array(N * N);
  for (let i = 0; i < 2600; i++) {
    const cx = Math.random() * N, cy = Math.random() * N, r = 0.8 + Math.random() * 2.2, d = Math.random() < 0.7 ? -1 : 0.6;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const q = (x * x + y * y) / (r * r);
      if (q > 1) continue;
      const px = ((Math.floor(cx) + x) % N + N) % N, py = ((Math.floor(cy) + y) % N + N) % N;
      h[py * N + px] += d * (1 - q);
    }
  }
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (xx, yy) => h[((yy + N) % N) * N + ((xx + N) % N)];
    const dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1);
    const len = Math.hypot(dx, dy, 1), k = (y * N + x) * 4;
    img.data[k] = (-dx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (-dy / len * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  _eggBumps = new THREE.CanvasTexture(c);
  _eggBumps.wrapS = _eggBumps.wrapT = THREE.RepeatWrapping;
  _eggBumps.repeat.set(3, 2);
  return _eggBumps;
}
