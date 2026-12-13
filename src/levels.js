import { CourseBuilder } from './builder.js';

// Eight courses, two per season, getting harder as the year goes on.
// Heights are in "egg units" (the egg is about 1.1 long). With gravity at 22, a 1-unit fall onto
// stone chips the shell, about 2.5 units onto stone breaks a fresh egg, and the soft surfaces
// (hay, sand, leaves, snow, cushions, jelly) forgive almost any drop.
//
// Difficulty knobs, roughly in the order they appear: track width, walls (soft hedges early, hard
// stone late), rail-free bridges, posts, curves, drops, jumps, punching arms, pendulums,
// spatulas, ice and pistons.

export const LEVELS = [
  // ---------------- SPRING: learn to roll ----------------
  {
    id: 'coop-hill', name: 'Coop Hill', season: 'spring', par: 25,
    blurb: 'Wide paths, soft hedges. A gentle start.',
    build() {
      const b = new CourseBuilder({ w: 4.6, mat: 'grass', wallMat: 'hedge', wallH: 0.6 });
      b.start({ y: 40, mat: 'hay', w: 5, len: 4.5 });
      b.tip('You tilt the world, not the egg. Tilt your phone, drag, or use WASD, arrows or a gamepad.', 5);
      b.straight({ len: 12, drop: 1.0 });
      b.turn('R');
      b.tip('Eggs are lopsided, so they roll in curves. Steer gently.');
      b.straight({ len: 10, drop: 0.7, w: 4.2 });
      b.tip('Stuck? HOP: Space, the HOP button, or shake your phone.');
      b.turn('L', { w: 4.2 });
      b.straight({ len: 9, drop: 0.3, w: 3.6, mat: 'wood', wallH: 0.4 });
      b.pad({ len: 3, w: 4.6, walls: { L: true, R: true } });
      b.tip('A little drop onto hay. Hay is soft. Watch the ring under your egg.');
      b.ledge({ fall: 2.0, gap: 0.2 });
      b.pad({ len: 6, w: 5.5, mat: 'hay', walls: { L: true, R: true } });
      b.straight({ len: 12, drop: 1.4, w: 4.4 });
      b.turn('R', { w: 4.4 });
      b.straight({ len: 5, drop: 0.3 });
      b.finish();
      return b.build();
    },
  },
  {
    id: 'blossom-bend', name: 'Blossom Bend', season: 'spring', par: 32,
    blurb: 'Sweeping curves, a first bridge without rails, and a hop.',
    build() {
      const b = new CourseBuilder({ w: 4.0, mat: 'grass', wallMat: 'hedge', wallH: 0.6 });
      b.start({ y: 45, mat: 'hay', w: 4.6 });
      b.straight({ len: 8, drop: 0.8 });
      b.tip('Curves! Lean into them.');
      b.arc({ dir: 'L', angle: 90, radius: 6, drop: 0.8, w: 3.8 });
      b.tip('No rails on this bridge, but it\'s wide. Easy does it.');
      b.straight({ len: 7, drop: 0.2, w: 3.2, walls: false, mat: 'wood' });
      b.arc({ dir: 'R', angle: 90, radius: 5.5, drop: 0.6, w: 3.8 });
      b.tip('Bouncy posts. Weave through them.');
      b.straight({ len: 11, drop: 1.0, w: 4.4 })
        .peg({ x: 1.0, z: 3.5 }).peg({ x: -1.1, z: 7.5 });
      b.pad({ len: 3, w: 4.4, walls: { L: true, R: true } });
      b.tip('Hop down onto the hay.');
      b.ledge({ fall: 2.5, gap: 0.6 });
      b.pad({ len: 6, w: 5.5, mat: 'hay', walls: { L: true, R: true } });
      b.arc({ dir: 'L', angle: 120, radius: 6, drop: 1.0, w: 3.8 });
      b.straight({ len: 5, drop: 0.4 });
      b.finish();
      return b.build();
    },
  },

  // ---------------- SUMMER: speed and air ----------------
  {
    id: 'sunny-spiral', name: 'Sunny Spiral', season: 'summer', par: 45,
    blurb: 'A long spiral down around the lighthouse.',
    build() {
      const b = new CourseBuilder({ w: 3.8, mat: 'meadow', wallMat: 'wood', wallH: 0.6 });
      b.start({ y: 70, mat: 'hay', w: 4.6 });
      b.straight({ len: 7, drop: 0.6 });
      b.tip('The big spiral. Keep it steady and let it roll.');
      b.spiral({ dir: 'R', turns: 1.75, radius: 8, drop: 11.5, w: 3.6, mat: 'wood', step: 9, prop: 'lighthouse' });
      b.straight({ len: 6, drop: 0.4, w: 4 });
      b.pad({ len: 3, w: 4.2, walls: { L: true, R: true } });
      b.tip('Drop onto the sand. Sand is soft too.');
      b.ledge({ fall: 2.8, gap: 0.3 });
      b.pad({ len: 6, w: 5.5, mat: 'sand', walls: { L: true, R: true } });
      b.straight({ len: 8, drop: 0.8, w: 4 });
      b.finish({ mat: 'sand' });
      return b.build();
    },
  },
  {
    id: 'beach-hop', name: 'Beach Hop', season: 'summer', par: 32,
    blurb: 'Real jumps, and boxing gloves that punch out on a beat.',
    build() {
      const b = new CourseBuilder({ w: 3.8, mat: 'meadow', wallMat: 'wood' });
      b.start({ y: 55, mat: 'hay', w: 4.4 });
      b.tip('Build speed downhill, then fly off the ramp. Land on the sand.');
      b.straight({ len: 11, drop: 1.6 });
      b.jump({ gap: 1.4, fall: 1.2 });
      b.pad({ len: 6.5, w: 5.2, mat: 'sand', walls: { L: true, R: true } });
      b.straight({ len: 6, drop: 0.6 });
      b.turn('L');
      b.tip('Punching gloves! They swing on a beat. Time your run.');
      b.straight({ len: 13, drop: 0.6, w: 3.8 })
        .punch({ z: 4, side: 'R', period: 2.8 })
        .punch({ z: 9.5, side: 'L', period: 2.8, phase: 0.5 });
      b.turn('R');
      b.straight({ len: 9, drop: 1.6 });
      b.tip('Bigger jump. Go fast!');
      b.jump({ gap: 1.6, fall: 1.5 });
      b.pad({ len: 7, w: 5.2, mat: 'cushion', walls: { L: true, R: true } });
      b.straight({ len: 5, drop: 0.4 });
      b.finish({ mat: 'sand' });
      return b.build();
    },
  },

  // ---------------- FALL: things that move ----------------
  {
    id: 'crackle-canyon', name: 'Crackle Canyon', season: 'fall', par: 40,
    blurb: 'Swinging pendulums, leaf piles and the spinning spatula.',
    build() {
      const b = new CourseBuilder({ w: 3.6, mat: 'autumn', wallMat: 'haybale' });
      b.start({ y: 60, mat: 'hay', w: 4.2 });
      b.straight({ len: 10, drop: 1.3 });
      b.turn('L');
      b.tip('Posts again, a bit tighter.');
      b.straight({ len: 13, drop: 1.2, w: 4.2 })
        .peg({ x: 0.9, z: 3.6 }).peg({ x: -1.0, z: 7 }).peg({ x: 0.9, z: 10.4 });
      b.turn('R', { w: 4.2 });
      b.tip('A pendulum swings across the bridge. Go when it\'s on the far side.');
      b.straight({ len: 10, drop: 0.3, w: 3.4, mat: 'wood' })
        .pendulum({ z: 5, period: 3.4 });
      b.pad({ len: 3, w: 3.6, walls: { L: true, R: true } });
      b.tip('Leaf piles. Hop, hop, hop.');
      for (let i = 0; i < 3; i++) {
        b.ledge({ fall: 1.6, gap: 0.3 });
        b.pad({ len: 3.6, w: 3.6, mat: 'leaves', walls: { L: true, R: true } });
      }
      b.straight({ len: 6, drop: 0.6 });
      b.tip('Mind the spinning spatula!');
      b.pad({ len: 7.5, w: 7.5, mat: 'tile', walls: { L: true, R: true, back: 3.8, front: 3.8 } }).sweeper({ speed: 1.1 });
      b.straight({ len: 10, drop: 1.2 });
      b.turn('L');
      b.straight({ len: 6, drop: 0.6 });
      b.finish({ mat: 'leaves' });
      return b.build();
    },
  },
  {
    id: 'harvest-swing', name: 'Harvest Swing', season: 'fall', par: 45,
    blurb: 'Rail-free bridges with pendulums, gloves and a leaf-pile leap.',
    build() {
      const b = new CourseBuilder({ w: 3.4, mat: 'autumn', wallMat: 'haybale' });
      b.start({ y: 65, mat: 'hay', w: 4 });
      b.straight({ len: 8, drop: 1.0 });
      b.tip('Two pendulums, no rails. Watch the rhythm.');
      b.straight({ len: 13, drop: 0.3, w: 2.9, walls: false, mat: 'wood' })
        .pendulum({ z: 4, period: 2.9 })
        .pendulum({ z: 9, period: 3.3, phase: 1.6 });
      b.pad({ len: 3.5, w: 4, walls: { L: true, R: true } });
      b.turn('R', { w: 4 });
      b.tip('Gloves from both sides.');
      b.straight({ len: 13, drop: 0.6, w: 3.6 })
        .punch({ z: 3.5, side: 'L', period: 2.4 })
        .punch({ z: 8.5, side: 'R', period: 2.4, phase: 0.45 });
      b.straight({ len: 7, drop: 1.4 });
      b.tip('Leap into the leaves!');
      b.jump({ gap: 1.8, fall: 2.0 });
      b.pad({ len: 6.5, w: 5, mat: 'leaves', walls: { L: true, R: true } });
      b.arc({ dir: 'L', angle: 180, radius: 5.5, drop: 1.5, w: 3.4 });
      b.tip('Last bridge. Heavier pendulum.');
      b.straight({ len: 9, drop: 0.2, w: 2.7, walls: false, mat: 'wood' })
        .pendulum({ z: 4.5, period: 2.7, mat: 'wood', r: 0.55 });
      b.pad({ len: 3, w: 3.6, walls: { L: true, R: true } });
      b.straight({ len: 4, drop: 0.3 });
      b.finish({ mat: 'leaves' });
      return b.build();
    },
  },

  // ---------------- WINTER: put it all together ----------------
  {
    id: 'frosty-peaks', name: 'Frosty Peaks', season: 'winter', par: 65,
    blurb: 'Ice curves, ice-block pistons, a snowy spiral and a big jump.',
    build() {
      const b = new CourseBuilder({ w: 3.6, mat: 'snow', wallMat: 'snow' });
      b.start({ y: 80, mat: 'snow', w: 4.2 });
      b.straight({ len: 10, drop: 1.2 });
      b.tip('Icy curve. Tiny tilts!');
      b.arc({ dir: 'R', angle: 90, radius: 6.5, drop: 0.5, w: 3.4, mat: 'ice', wallMat: 'wood', wallH: 0.45 });
      b.straight({ len: 4, drop: 0.2 });
      b.tip('Ice-block pistons. Slip through the gaps.');
      b.straight({ len: 14, drop: 0.6, w: 4.4, mat: 'stone', wallMat: 'stone' })
        .piston({ z: 4, amp: 0.45, w: 1.6, period: 2.4, mat: 'ice' })
        .piston({ z: 8.5, amp: 0.45, w: 1.6, period: 2.4, phase: Math.PI, mat: 'ice' })
        .piston({ z: 12.4, amp: 0.45, w: 1.6, period: 2.0, phase: Math.PI / 2, mat: 'ice' });
      b.pad({ len: 3, w: 3.6, walls: { L: true, R: true } });
      b.tip('Snowbank below. Snow is soft.');
      b.ledge({ fall: 4, gap: 0.3 });
      b.pad({ len: 5.5, w: 5, mat: 'snow', walls: { L: true, R: true } });
      b.tip('Spiral down the frozen tower.');
      b.spiral({ dir: 'L', turns: 1.25, radius: 7.5, drop: 8, w: 3.4, step: 9, prop: 'tower' });
      b.straight({ len: 8, drop: 1.6 });
      b.tip('Big jump. Full speed!');
      b.jump({ gap: 2.0, fall: 1.8 });
      b.pad({ len: 7, w: 5, mat: 'snow', walls: { L: true, R: true } });
      b.straight({ len: 6, drop: 0.5 });
      b.finish({ mat: 'snow' });
      return b.build();
    },
  },
  {
    id: 'sunny-side-down', name: 'Sunny Side Down', season: 'winter', par: 55,
    blurb: 'The finale. Narrow, rail-free and full of moving parts.',
    build() {
      const b = new CourseBuilder({ w: 2.6, mat: 'stone', wallMat: 'stone' });
      b.start({ y: 90, mat: 'hay', w: 3.8 });
      b.tip('No rails from here. Breathe.');
      b.straight({ len: 10, drop: 1.0, w: 2.4, walls: false });
      b.turn('R', { w: 3 });
      b.straight({ len: 10, drop: 0.4, w: 2.6, walls: false, mat: 'wood' })
        .pendulum({ z: 5, period: 2.6, mat: 'metal', r: 0.5 });
      b.turn('L', { w: 3 });
      b.tip('Three gloves. Count the beat.');
      b.straight({ len: 13, drop: 0.5, w: 3.6 })
        .punch({ z: 3, side: 'L', period: 2.2 })
        .punch({ z: 6.6, side: 'R', period: 2.2, phase: 0.33 })
        .punch({ z: 10.2, side: 'L', period: 2.2, phase: 0.66 });
      b.straight({ len: 7, drop: 1.5, w: 3.2 });
      b.jump({ gap: 2.1, fall: 2.5, w: 3.2 });
      b.pad({ len: 6.5, w: 4.6, mat: 'snow', walls: { L: true, R: true } });
      b.tip('Icy hairpin.');
      b.arc({ dir: 'R', angle: 180, radius: 5, drop: 1.4, w: 3.0, mat: 'ice', wallMat: 'wood', wallH: 0.45 });
      b.tip('Zig. Zag. Don\'t look down.');
      b.straight({ len: 6, drop: 0.7, w: 1.9, walls: false });
      b.turn('L', { w: 2.8 });
      b.straight({ len: 6, drop: 0.7, w: 1.9, walls: false });
      b.turn('R', { w: 2.8 });
      b.straight({ len: 4, drop: 0.3, w: 3 });
      b.tip('Double spatula. Wait for the gap.');
      b.pad({ len: 6, w: 6, mat: 'tile', walls: { L: true, R: true, back: 3.2, front: 3.2 } }).sweeper({ speed: -1.2, arms: 2 });
      b.straight({ len: 5, drop: 0.4, w: 3 });
      b.finish({ mat: 'snow' });
      return b.build();
    },
  },
];
