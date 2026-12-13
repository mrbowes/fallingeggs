import { CourseBuilder } from './builder.js';

// Each level is a function that drives a CourseBuilder. Heights are in "egg units"
// (the egg is about 1.1 long). With gravity at 22, a 1-unit fall onto stone chips the shell,
// about 2.5 units onto stone breaks a fresh egg, and hay or cushions forgive almost anything.

export const LEVELS = [
  {
    id: 'coop-hill',
    name: 'Coop Hill',
    blurb: 'A gentle roll down to the farm.',
    par: 25,
    sky: ['#7ec8ff', '#d9f1ff'],
    fog: 0xcfeeff,
    build() {
      const b = new CourseBuilder({ w: 3.4, mat: 'grass', wallMat: 'wood' });
      b.start({ y: 40, mat: 'hay', w: 4, len: 4.5 });
      b.tip('You tilt the world, not the egg. Tilt your phone, drag, or use WASD, arrows or a gamepad.', 5);
      b.straight({ len: 12, drop: 1.2, w: 3.4 });
      b.turn('R');
      b.tip('Eggs are lopsided, so they roll in curves. Steer gently.');
      b.straight({ len: 10, drop: 0.8, w: 2.8 });
      b.tip('Stuck? HOP: Space, the HOP button, or shake your phone.');
      b.turn('L', { w: 2.8 });
      b.tip('Narrow bridge, no rails. Easy does it.');
      b.straight({ len: 9, drop: 0.4, w: 2.3, walls: false, mat: 'wood' });
      b.pad({ len: 3, w: 3.4, walls: { L: true, R: true } });
      b.tip('Big drop! Hay is soft. Watch the ring under your egg.');
      b.ledge({ fall: 3.2, gap: 0.2 });
      b.pad({ len: 6, w: 5, mat: 'hay', walls: { L: true, R: true } });
      b.straight({ len: 12, drop: 2.0, w: 3.2 });
      b.tip('Hitting walls fast cracks the shell too.');
      b.turn('R', { w: 3.2 });
      b.straight({ len: 5, drop: 0.4, w: 3.2 });
      b.finish();
      return b.build();
    },
  },
  {
    id: 'crackle-canyon',
    name: 'Crackle Canyon',
    blurb: 'Posts, ice, cushions and a spinning spatula.',
    par: 45,
    sky: ['#ffb27a', '#ffe7c4'],
    fog: 0xffe2c0,
    build() {
      const b = new CourseBuilder({ w: 3.2, mat: 'stone', wallMat: 'stone' });
      b.start({ y: 50, mat: 'hay', w: 4 });
      b.tip('Stone is hard. Keep it smooth.');
      b.straight({ len: 10, drop: 1.6 });
      b.turn('L');
      b.tip('Rubber posts are bouncy. Weave through.');
      b.straight({ len: 14, drop: 1.4, w: 4.2, mat: 'grass', wallMat: 'wood' })
        .peg({ x: 0.9, z: 3.8 }).peg({ x: -1.0, z: 7.2 }).peg({ x: 0.9, z: 10.6 });
      b.turn('R', { w: 4.2, mat: 'grass', wallMat: 'wood' });
      b.tip('Ice! It barely grips. Small tilts.');
      b.straight({ len: 11, drop: 0.5, w: 2.4, mat: 'ice', wallMat: 'wood', wallH: 0.4 });
      b.pad({ len: 3, w: 3.2, mat: 'stone', walls: { L: true, R: true } });
      b.tip('Cushion steps. Hop, hop, hop.');
      for (let i = 0; i < 3; i++) {
        b.ledge({ fall: 1.6, gap: 0.3 });
        b.pad({ len: 3.6, w: 3.2, mat: 'cushion', walls: { L: true, R: true } });
      }
      b.straight({ len: 6, drop: 0.6, w: 3.2 });
      b.tip('Mind the spinning spatula!');
      b.pad({ len: 7.5, w: 7.5, mat: 'tile', walls: { L: true, R: true, back: 3.4, front: 3.4 } }).sweeper({ speed: 1.3 });
      b.straight({ len: 10, drop: 1.2, w: 3.2 });
      b.turn('L');
      b.straight({ len: 6, drop: 0.6 });
      b.finish();
      return b.build();
    },
  },
  {
    id: 'sunny-side-down',
    name: 'Sunny Side Down',
    blurb: 'No rails, pistons, jelly and a double spatula.',
    par: 58,
    sky: ['#9a8cff', '#ffd1f0'],
    fog: 0xf3d6ff,
    build() {
      const b = new CourseBuilder({ w: 2.4, mat: 'wood', wallMat: 'metal' });
      b.start({ y: 60, mat: 'hay', w: 3.6 });
      b.tip('No rails from here. Breathe.');
      b.straight({ len: 10, drop: 1.0, w: 2.0, walls: false });
      b.turn('R', { w: 2.6 });
      b.straight({ len: 8, drop: 0.7, w: 1.5, walls: false });
      b.turn('L', { w: 2.6 });
      b.tip('Metal pistons hurt. Slip through the gaps slowly.');
      b.straight({ len: 14, drop: 0.6, w: 4.4, mat: 'metal', wallMat: 'stone' })
        .piston({ z: 4, amp: 0.45, w: 1.6, period: 2.2 })
        .piston({ z: 8.5, amp: 0.45, w: 1.6, period: 2.2, phase: Math.PI })
        .piston({ z: 12.4, amp: 0.45, w: 1.6, period: 1.7, phase: Math.PI / 2 });
      b.pad({ len: 3, w: 3.2, mat: 'stone', walls: { L: true, R: true } });
      b.tip('Jump! The jelly will catch you.');
      b.ledge({ fall: 4.5, gap: 0.3 });
      b.pad({ len: 5.5, w: 4.2, mat: 'jelly', walls: { L: true, R: true }, wallH: 1.0 });
      b.straight({ len: 9, drop: 1.2, w: 3, mat: 'grass', wallMat: 'wood' });
      b.turn('R', { w: 3, mat: 'grass', wallMat: 'wood' });
      b.tip('Zig. Zag. Don\'t look down.');
      b.straight({ len: 6, drop: 0.8, w: 1.6, walls: false, mat: 'stone' });
      b.turn('L', { w: 2.6, mat: 'stone', wallMat: 'stone' });
      b.straight({ len: 6, drop: 0.8, w: 1.6, walls: false, mat: 'stone' });
      b.turn('R', { w: 2.6, mat: 'stone', wallMat: 'stone' });
      b.straight({ len: 6, drop: 0.5, w: 3, mat: 'ice', wallMat: 'wood' });
      b.tip('Double spatula. Wait for the gap.');
      b.pad({ len: 6, w: 6, mat: 'tile', walls: { L: true, R: true, back: 3.2, front: 3.2 } }).sweeper({ speed: -1.2, arms: 2 });
      b.straight({ len: 5, drop: 0.4, w: 3, mat: 'grass', wallMat: 'wood' });
      b.finish();
      return b.build();
    },
  },
];
