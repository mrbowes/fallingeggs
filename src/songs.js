// The game's music, one tune per season. The synth in audio.js plays these, and
// tools/export-midi.mjs writes the same notes out as MIDI files, so they always match.
//
// Notation: a voice is a string of tokens, read left to right on an eighth-note grid.
//   "E5"    the note E5 for the voice's default length
//   "E5:3"  E5 held for 3 eighths
//   "-" / "-:2"  a rest (1 or 2 eighths)
//   "|"     bar line, ignored (just for reading)
// Drums ("hats") list which eighths of each bar get a tick, with optional accents.

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name) {
  const m = name.match(/^([A-G])(#|b)?(-?\d)$/);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
function seq(text, def = 1, vel = 96) {
  const out = [];
  let t = 0;
  for (const tok of text.trim().split(/\s+/)) {
    if (tok === '|') continue;
    const [n, l] = tok.split(':');
    const len = l ? +l : def;
    if (n !== '-') out.push([t, len, midiOf(n), vel]);
    t += len;
  }
  return { notes: out, steps: t };
}
function drums(pattern, bars, vel = 72) {
  // pattern: array of [eighth-in-bar, velocity 0..127]
  const out = [];
  for (let b = 0; b < bars; b++) for (const [s, v] of pattern) out.push([b * pattern.barLen + s, v ?? vel]);
  return out;
}
const bar = (len, ...steps) => Object.assign(steps, { barLen: len });

export const SONGS = {
  // Spring: the original tune, note for note. G major pentatonic, bright and bouncy.
  spring: {
    title: 'Coop Hill Hop', bpm: 132, beatsPerBar: 4, bars: 4, swing: 0,
    lead: { wave: 'square', gain: 0.25, gate: 0.9, env: 'gate', program: 80, name: 'Lead (square)',
      ...seq('G4 B4 E5 B4 G5 E5 B4 - | D5 E5 G5 B5 G5 E5 B4 - | G4 B4 E5 G5 E5 B4 G4 - | A4 B4 D5 B4 A4 G4 - -') },
    bass: { wave: 'triangle', gain: 0.5, gate: 0.875, env: 'gate', program: 38, name: 'Bass (triangle)',
      ...seq('G2:4 G2:4 | D3:4 D3:4 | E3:4 E3:4 | D3:4 D3:4') },
    hats: drums(bar(8, [1], [3], [5], [7]), 4),
  },

  // Summer: a sunny calypso shuffle. C major, 3+3+2 rhythm, plucky "steel drum" lead.
  summer: {
    title: 'Beach Hop', bpm: 144, beatsPerBar: 4, bars: 8, swing: 0,
    lead: { wave: 'square', gain: 0.22, gate: 0.85, env: 'pluck', program: 114, name: 'Lead (plucky square, steel-drum feel)',
      ...seq(`E5:3 G5:3 A5:2 | G5 E5 C5:2 D5:2 E5:2 | F5:3 A5:3 C6:2 | B5 A5 G5:4 -:2 |
              E5:3 G5:3 A5:2 | C6 A5 G5:2 E5:2 G5:2 | D5:3 F5:3 B5:2 | C6:4 G5:2 E5:2`) },
    bass: { wave: 'triangle', gain: 0.55, gate: 0.8, env: 'gate', program: 33, name: 'Bass (triangle)',
      ...seq(`C3:3 G2:3 C3:2 | C3:3 G2:3 C3:2 | F2:3 C3:3 F2:2 | C3:3 G2:3 C3:2 |
              C3:3 G2:3 C3:2 | A2:3 E3:3 A2:2 | G2:3 D3:3 G2:2 | C3:3 G2:3 C3:2`) },
    hats: drums(bar(8, [0, 40], [2, 60], [3, 90], [5, 60], [6, 90], [7, 50]), 8),
  },

  // Fall: a cosy swing in A minor with a walking bass. Mellow triangle lead.
  fall: {
    title: 'Harvest Swing', bpm: 112, beatsPerBar: 4, bars: 8, swing: 0.32,
    lead: { wave: 'triangle', gain: 0.42, gate: 0.92, env: 'gate', program: 73, name: 'Lead (triangle, flute-like)',
      ...seq(`A4:2 C5 D5 E5:2 D5 C5 | D5:2 B4:2 G4:3 - | A4:2 C5 D5 F5:2 E5 D5 | E5:4 B4:2 -:2 |
              A5:2 G5 E5 D5:2 C5 D5 | B4:2 D5:2 G5:2 F5 E5 | C5:2 A4:2 B4:2 G#4:2 | A4:6 -:2`) },
    bass: { wave: 'triangle', gain: 0.5, gate: 0.9, env: 'gate', program: 32, name: 'Bass (walking, triangle)',
      ...seq(`A2:2 C3:2 E3:2 G3:2 | G2:2 B2:2 D3:2 B2:2 | F2:2 A2:2 C3:2 A2:2 | E2:2 G#2:2 B2:2 D3:2 |
              A2:2 E3:2 A3:2 E3:2 | G2:2 D3:2 G3:2 D3:2 | F2:2 C3:2 E2:2 B2:2 | A2:2 E2:2 A2:2 -:2`) },
    hats: drums(bar(8, [1, 45], [2, 80], [3, 45], [5, 45], [6, 80], [7, 45]), 8),
  },

  // Winter: a little music-box waltz in E minor (3/4), with sleigh-bell ticks.
  winter: {
    title: 'Frosty Waltz', bpm: 100, beatsPerBar: 3, bars: 8, swing: 0,
    lead: { wave: 'sine', gain: 0.4, gate: 1, env: 'bell', program: 10, name: 'Lead (music box)',
      ...seq(`B5:2 E6:2 D6:2 | C6:3 B5 A5:2 | B5:2 G5:2 D5:2 | F#5:4 A5:2 |
              G5:2 B5:2 E6:2 | E6:2 D6 C6 A5:2 | B5:2 A5:2 F#5:2 | E5:4 B5 E6`) },
    bass: { wave: 'triangle', gain: 0.42, gate: 0.85, env: 'gate', program: 0, name: 'Oom-pah-pah (triangle)',
      ...seq(`E2:2 G3:2 B3:2 | C3:2 E3:2 G3:2 | G2:2 B2:2 D3:2 | D3:2 F#3:2 A3:2 |
              E2:2 G3:2 B3:2 | A2:2 C3:2 E3:2 | B2:2 D#3:2 A3:2 | E2:2 G3:2 B3:2`) },
    hats: drums(bar(6, [2, 70], [3, 35], [4, 70], [5, 35]), 8),
  },
};

// Total length of a song in eighths.
export const songSteps = (s) => s.bars * s.beatsPerBar * 2;
