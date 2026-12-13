import * as THREE from 'three';
import { CourseBuilder } from './builder.js';
import { SEASON_ORDER } from './seasons.js';

// Random courses. A seed + difficulty always produce the same course, so codes like "M-48213"
// can be shared. The generator strings together building blocks from a catalog, keeps them
// fair (run-ups before jumps, soft landings, gaps wider than the egg), and refuses any piece
// that would run into an earlier part of the track.

export const DIFFS = [
  { key: 'E', name: 'Easy', w: 4.0, pieces: 8, speed: 4.6 },
  { key: 'M', name: 'Medium', w: 3.4, pieces: 11, speed: 5.0 },
  { key: 'H', name: 'Hard', w: 2.9, pieces: 14, speed: 5.4 },
];

const THEME = {
  spring: { ground: 'grass', soft: 'hay', wall: 'hedge', adj: ['Blossom', 'Clover', 'Petal', 'Daisy', 'Meadow', 'Bluebell'] },
  summer: { ground: 'meadow', soft: 'sand', wall: 'wood', adj: ['Sunny', 'Sandy', 'Coconut', 'Breezy', 'Seashell', 'Lemonade'] },
  fall: { ground: 'autumn', soft: 'leaves', wall: 'haybale', adj: ['Maple', 'Pumpkin', 'Acorn', 'Harvest', 'Cider', 'Hayride'] },
  winter: { ground: 'snow', soft: 'snow', wall: 'snow', adj: ['Frosty', 'Icicle', 'Snowy', 'Mitten', 'Cocoa', 'Blizzard'] },
};
const NOUNS = ['Hollow', 'Ridge', 'Run', 'Ramble', 'Gauntlet', 'Tumble', 'Scramble', 'Switchback', 'Drop', 'Dash', 'Descent', 'Jumble', 'Loop', 'Shuffle'];

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newSeed() { return 10000 + Math.floor(Math.random() * 89999); }
export function codeFor(seed, d) { return `${DIFFS[d].key}-${seed}`; }
// Accepts "M-48213", "m48213" or just "48213" (keeps the given difficulty).
export function parseCode(text, fallbackDiff = 1) {
  const m = String(text).trim().toUpperCase().match(/^([EMH])?\s*-?\s*(\d{1,9})$/);
  if (!m) return null;
  const d = m[1] ? DIFFS.findIndex((x) => x.key === m[1]) : fallbackDiff;
  return { seed: +m[2], diff: d };
}

// ---- overlap bookkeeping ----
function footprint(box) {
  // world AABB of an oriented box
  const c = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    c.push(new THREE.Vector3(sx * box.half.x, sy * box.half.y, sz * box.half.z).applyQuaternion(box.quat).add(box.pos));
  }
  return new THREE.Box3().setFromPoints(c);
}
const CLEAR = 7.5; // vertical clearance needed above track for the egg and the chase camera

function collides(fresh, older) {
  for (const a of fresh) {
    for (const b of older) {
      if (a.max.x + 0.6 < b.min.x || b.max.x + 0.6 < a.min.x || a.max.z + 0.6 < b.min.z || b.max.z + 0.6 < a.min.z) continue;
      // overlapping in plan: fine only if one is far enough above the other
      if (a.min.y > b.max.y + CLEAR || b.min.y > a.max.y + CLEAR) continue;
      return true;
    }
  }
  return false;
}

function snapshot(b) {
  return {
    n: { boxes: b.boxes.length, cyls: b.cyls.length, movers: b.movers.length, tips: b.tips.length, path: b.path.length, props: b.props.length },
    p: b.p.clone(), h: b.h, w: b.w, last: b._last, lowest: b.lowest,
  };
}
function restore(b, s) {
  for (const k of Object.keys(s.n)) b[k].length = s.n[k];
  b.p.copy(s.p); b.h = s.h; b.w = s.w; b._last = s.last; b.lowest = s.lowest;
}

// ---- the catalog ----
// Each piece: min difficulty, weight, and a builder. `g` holds rng, difficulty, theme and helpers.
const PIECES = {
  ramp: {
    min: 0, w: 5, hazard: false,
    make(b, g) {
      b.straight({ len: g.range(8, 13), drop: g.range(0.8, 1.6), w: g.width(), walls: g.walls(0.95, 0.8, 0.55) });
    },
  },
  turn: {
    min: 0, w: 4, hazard: false,
    make(b, g) {
      const dir = g.turnDir(90);
      b.turn(dir, { w: g.width() + 0.4 });
      b.straight({ len: g.range(4, 7), drop: g.range(0.3, 0.8), w: g.width(), walls: g.walls(1, 0.9, 0.7) });
    },
  },
  curve: {
    min: 0, w: 5, hazard: false,
    make(b, g) {
      const angle = g.pick([60, 90, 120, 150]);
      const dir = g.turnDir(angle);
      const outer = dir === 'L' ? 'R' : 'L';
      const walls = g.d === 0 ? true : g.chance(g.d === 1 ? 0.5 : 0.25) ? true : outer;
      b.arc({ dir, angle, radius: g.range(5, 7.5), drop: g.range(0.5, 1.3), w: g.width(), walls });
    },
  },
  bridge: {
    min: 0, w: 3, hazard: true, tip: 'No rails on this bridge. Easy does it.',
    make(b, g) {
      const w = [3.4, 2.6, 2.1][g.d];
      b.straight({ len: g.range(7, 11), drop: g.range(0.1, 0.4), w, walls: false, mat: 'wood' });
      b.pad({ len: 3, w: g.width() + 0.4, walls: { L: true, R: true } });
    },
  },
  pegs: {
    min: 0, w: 3, hazard: true, tip: 'Bouncy posts. Weave through them.',
    make(b, g) {
      const len = g.range(11, 15), w = g.width() + 0.6;
      b.straight({ len, drop: g.range(0.8, 1.3), w });
      const n = [2, 3, 4][g.d];
      for (let i = 0; i < n; i++) b.peg({ x: (i % 2 ? -1 : 1) * (w / 2 - 1.0), z: ((i + 1) / (n + 1)) * len });
    },
  },
  drop: {
    min: 0, w: 3, hazard: true, tip: 'Drop! Land on the soft stuff.',
    make(b, g) {
      b.pad({ len: 3, w: g.width() + 0.4, walls: { L: true, R: true } });
      b.ledge({ fall: g.range(2, [2.6, 3.4, 4][g.d]), gap: g.range(0.2, [0.6, 1.0, 1.3][g.d]) });
      b.pad({ len: 6, w: g.width() + 1.4, mat: g.t.soft, walls: { L: true, R: true } });
    },
  },
  steps: {
    min: 0, w: 2, hazard: true, tip: 'Soft steps. Hop, hop, hop.',
    make(b, g) {
      b.pad({ len: 3, w: g.width() + 0.2, walls: { L: true, R: true } });
      const n = g.int(2, 3);
      for (let i = 0; i < n; i++) {
        b.ledge({ fall: g.range(1.4, [1.7, 2.0, 2.3][g.d]), gap: g.range(0.2, 0.6) });
        b.pad({ len: 3.6, w: g.width() + 0.2, mat: g.d === 0 ? 'cushion' : g.t.soft, walls: { L: true, R: true } });
      }
    },
  },
  jump: {
    min: 0, w: 3, hazard: true, tip: 'Ramp! Build speed and jump.',
    make(b, g) {
      // run-up, kicker, gap, wide soft landing
      b.straight({ len: g.range(8, 11), drop: g.range(1.4, 1.8), w: g.width() + 0.2, walls: true });
      b.jump({ gap: g.range([1.0, 1.5, 1.9][g.d], [1.4, 2.0, 2.5][g.d]), fall: g.range(1.0, 2.0), w: g.width() + 0.2, walls: true });
      b.pad({ len: 7, w: Math.max(4.4, g.width() + 1.2), mat: g.t.soft, walls: { L: true, R: true } });
    },
  },
  gloves: {
    min: 1, w: 3, hazard: true, tip: 'Punching gloves! Time your run.',
    make(b, g) {
      const w = 3.4 + (g.d === 1 ? 0.2 : 0), len = g.range(12, 15), n = g.d === 1 ? 2 : 3;
      const period = g.range(...[[2.6, 2.9], [2.3, 2.7], [1.9, 2.3]][g.d]);
      b.straight({ len, drop: g.range(0.3, 0.6), w, walls: true, wallMat: g.t.wall });
      for (let i = 0; i < n; i++) b.punch({ z: ((i + 1) / (n + 1)) * len, side: i % 2 ? 'L' : 'R', period, phase: g.range(0, 1) });
    },
  },
  pendulums: {
    min: 1, w: 3, hazard: true, tip: 'Pendulums. Go when they swing away.',
    make(b, g) {
      const len = g.range(10, 14), n = g.d === 1 ? g.int(1, 2) : g.int(2, 3);
      const w = g.d === 1 ? 3.0 : 2.4;
      b.straight({ len, drop: g.range(0.1, 0.4), w, walls: g.d === 1 && g.chance(0.5), mat: 'wood' });
      for (let i = 0; i < n; i++) b.pendulum({ z: ((i + 1) / (n + 1)) * len, period: g.range(...[[3, 3.4], [2.8, 3.2], [2.4, 2.8]][g.d]), phase: g.range(0, 6.28), mat: g.d === 2 && g.chance(0.5) ? 'wood' : 'rubber' });
      b.pad({ len: 3, w: g.width() + 0.4, walls: { L: true, R: true } });
    },
  },
  spatula: {
    min: 1, w: 2, hazard: true, tip: 'Spinning spatula. Wait for the gap.',
    make(b, g) {
      const s = g.d === 1 ? 7.5 : 6.5;
      b.straight({ len: 4, drop: 0.3, w: 3.2 });
      b.pad({ len: s, w: s, mat: 'tile', walls: { L: true, R: true, back: 3.4, front: 3.4 } })
        .sweeper({ speed: (g.chance(0.5) ? 1 : -1) * g.range(...[[1, 1.2], [1.1, 1.4], [1.3, 1.7]][g.d]), arms: g.d === 2 && g.chance(0.5) ? 2 : 1 });
      b.straight({ len: 4, drop: 0.3, w: 3.2 });
    },
  },
  pistons: {
    min: 1, w: 2, hazard: true, tip: 'Pistons. Slip through the gaps.',
    make(b, g) {
      const len = g.range(12, 15), n = g.d === 1 ? 2 : 3;
      b.straight({ len, drop: g.range(0.3, 0.6), w: 4.4, mat: 'stone', wallMat: g.t.wall, walls: true });
      for (let i = 0; i < n; i++) b.piston({ z: ((i + 1) / (n + 1)) * len, amp: 0.45, w: 1.6, period: g.range(...[[2.2, 2.6], [1.8, 2.3], [1.6, 2.0]][g.d]), phase: g.range(0, 6.28), mat: g.season === 'winter' ? 'ice' : 'metal' });
    },
  },
  ice: {
    min: 1, w: 2, hazard: true, tip: 'Ice! Tiny tilts.',
    make(b, g) {
      if (g.chance(0.5)) {
        const dir = g.turnDir(90);
        b.arc({ dir, angle: 90, radius: g.range(6, 7), drop: 0.5, w: g.width(), mat: 'ice', wallMat: 'wood', wallH: 0.45, walls: g.d === 2 ? (dir === 'L' ? 'R' : 'L') : true });
      } else {
        b.straight({ len: g.range(8, 11), drop: 0.4, w: g.width(), mat: 'ice', wallMat: 'wood', wallH: 0.45, walls: g.d === 2 ? g.pick(['L', 'R', true]) : true });
      }
    },
  },
  spiral: {
    min: 1, w: 1, hazard: true, tip: 'Spiral! Hug the outside.',
    make(b, g) {
      const turns = g.pick([1, 1.25]);
      const dir = turns === 1 ? g.pick(['L', 'R']) : g.turnDir(90);
      b.spiral({ dir, turns, radius: 7.5, drop: 8.5, w: g.width(), step: 10, walls: g.d === 2 ? (dir === 'L' ? 'R' : 'L') : true, prop: g.season === 'winter' ? 'tower' : 'lighthouse' });
    },
  },
};

export function randomLevel(seed, diff) {
  const r = mulberry32(seed * 7919 + diff * 104729);
  const season = SEASON_ORDER[Math.floor(r() * 4)];
  const t = THEME[season];
  const name = `${t.adj[Math.floor(r() * t.adj.length)]} ${NOUNS[Math.floor(r() * NOUNS.length)]}`;
  const D = DIFFS[diff];
  let estPar = 0;
  const level = {
    id: `random-${codeFor(seed, diff)}`,
    name, season, random: true, seed, diff, code: codeFor(seed, diff),
    blurb: `${D.name} random course`,
    get par() { if (!estPar) this.build(); return estPar; },
    build() {
      // try a few variations of the seed (still deterministic) until the course comes out full length
      let bestTry = null;
      for (let k = 0; k < 6; k++) {
        const out = this._attempt(k);
        if (!bestTry || out.pieceCount > bestTry.pieceCount) bestTry = out;
        if (out.pieceCount >= D.pieces) break;
      }
      estPar = bestTry.par;
      return bestTry;
    },
    _attempt(k) {
      const rr = mulberry32(seed * 31337 + diff * 7 + k * 1013);
      const g = {
        r: rr, d: diff, t, season,
        range: (a, b) => a + rr() * (b - a),
        int: (a, b) => a + Math.floor(rr() * (b - a + 1)),
        chance: (p) => rr() < p,
        pick: (arr) => arr[Math.floor(rr() * arr.length)],
        width: () => D.w + (rr() - 0.5) * 0.4,
        walls: (...p) => rr() < p[diff],
        // keep the overall heading within 90 degrees of the start so the course keeps moving away
        turnDir(angle) {
          const a = THREE.MathUtils.degToRad(angle);
          let dir = rr() < 0.5 ? 'L' : 'R';
          const after = (d) => b.h + (d === 'L' ? a : -a) - h0;
          if (Math.abs(after(dir)) > Math.PI / 2 + 1e-3) dir = dir === 'L' ? 'R' : 'L';
          return dir;
        },
      };
      // fence toughness by difficulty: sturdy hedges (3 hits), seasonal fences (1-2), flimsy one-hit pickets
      const wallMat = [ 'hedge', t.wall, season === 'winter' ? 'snow' : 'picket1' ][diff];
      const b = new CourseBuilder({ w: D.w, mat: t.ground, wallMat });
      const h0 = rr() * Math.PI * 2;
      b.start({ y: 60 + D.pieces * 5, mat: 'hay', w: D.w + 0.8, heading: h0 });
      b.tip(`${name}: ${D.name} random course. ${['Sturdy hedges today.', 'Good luck!', 'Flimsy fences: one knock and they\'re gone.'][diff]}`, 5);
      b.straight({ len: 8, drop: 0.8, w: D.w + 0.4 });

      const usedTips = new Set();
      const footprints = []; // per piece: array of Box3
      const seen = b.boxes.length;
      footprints.push(b.boxes.slice(0, seen).map(footprint));
      let lastHazard = false, lastKind = 'ramp', hazards = 0, placedCount = 0;
      for (let i = 0; i < D.pieces; i++) {
        let placed = false;
        for (let tries = 0; tries < 10 && !placed; tries++) {
          // weighted pick, respecting difficulty and pacing
          const opts = Object.entries(PIECES).filter(([k, p]) => p.min <= diff && k !== lastKind
            && !(lastHazard && p.hazard && (diff === 0 || (diff === 1 && rr() < 0.5)))
            && !(k === 'spiral' && (diff === 0 || i < 2)));
          const tot = opts.reduce((s, [, p]) => s + p.w, 0);
          let x = rr() * tot, kind = opts[0][0];
          for (const [k, p] of opts) { if ((x -= p.w) <= 0) { kind = k; break; } }
          const snap = snapshot(b);
          const tipAt = b.tips.length;
          if (PIECES[kind].tip && !usedTips.has(kind)) b.tip(PIECES[kind].tip);
          PIECES[kind].make(b, g);
          const fresh = b.boxes.slice(snap.n.boxes).filter((x2) => !x2.visualOnly).map(footprint);
          const older = footprints.slice(0, -1).flat(); // ignore the piece we're attached to
          if (collides(fresh, older)) { restore(b, snap); b.tips.length = tipAt; continue; }
          if (PIECES[kind].tip) usedTips.add(kind);
          footprints.push(fresh);
          placed = true; placedCount++;
          lastHazard = PIECES[kind].hazard; lastKind = kind;
          if (lastHazard) hazards++;
        }
        if (!placed) break; // boxed in: finish early
      }
      b.straight({ len: 6, drop: 0.5, w: D.w + 0.4 });
      b.finish({ mat: t.soft === 'snow' ? 'snow' : 'hay' });
      const course = b.build();
      course.pieceCount = placedCount;
      // par: path length at a brisk pace, plus a little per hazard
      let len = 0;
      for (let i = 1; i < course.path.length; i++) len += course.path[i].distanceTo(course.path[i - 1]);
      course.par = Math.round(len / D.speed + hazards * 1.5);
      return course;
    },
  };
  return level;
}
