// Writes every season song in src/songs.js out as MIDI files, so they always match the game.
//   node tools/export-midi.mjs            -> music/midi/*.mid
// Each song gets a one-loop file and a "x4" file (four loops back to back, easier to arrange over).
import { writeFileSync, mkdirSync } from 'node:fs';
import { SONGS, songSteps } from '../src/songs.js';

const PPQ = 480, EIGHTH = 240;
const vlq = (n) => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
const str = (s) => [...Buffer.from(s, 'utf8')];
const chunk = (type, data) => [...str(type), (data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255, ...data];

function track(name, events, endTick) {
  // events: [tick, bytes[]]
  events.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const out = [0, 0xff, 0x03, ...vlq(name.length), ...str(name)];
  let now = 0;
  for (const [t, bytes] of events) { out.push(...vlq(t - now), ...bytes); now = t; }
  out.push(...vlq(Math.max(0, endTick - now)), 0xff, 0x2f, 0x00);
  return chunk('MTrk', out);
}

function songToMidi(song, loops) {
  const loopTicks = songSteps(song) * EIGHTH;
  const at = (step) => Math.round(step * EIGHTH + (song.swing && step % 2 === 1 ? song.swing * EIGHTH : 0));
  const end = loopTicks * loops;
  const tempo = Math.round(60000000 / song.bpm);
  const meta = [
    [0, [0xff, 0x51, 0x03, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255], 0],
    [0, [0xff, 0x58, 0x04, song.beatsPerBar, 2, 24, 8], 0],
  ];
  const voice = (v, ch) => {
    const ev = [[0, [0xc0 | ch, v.program], 0]];
    for (let L = 0; L < loops; L++) for (const [st, len, note, vel] of v.notes) {
      const on = L * loopTicks + at(st);
      const off = L * loopTicks + Math.round(at(st) + Math.max(40, len * EIGHTH * Math.min(v.gate, 0.98)));
      ev.push([on, [0x90 | ch, note, vel], 1], [off, [0x80 | ch, note, 0], 0]);
    }
    return ev;
  };
  const drumNote = song.beatsPerBar === 3 ? 83 : 42; // winter: jingle bell; others: closed hi-hat
  const hats = [];
  for (let L = 0; L < loops; L++) for (const [st, vel] of song.hats) {
    const on = L * loopTicks + at(st);
    hats.push([on, [0x99, drumNote, Math.min(127, vel + 20)], 1], [on + 60, [0x89, drumNote, 0], 0]);
  }
  const header = chunk('MThd', [0, 1, 0, 4, (PPQ >> 8) & 255, PPQ & 255]);
  return Buffer.from([
    ...header,
    ...track(`Falling Eggs: ${song.title}`, meta, end),
    ...track(song.lead.name, voice(song.lead, 0), end),
    ...track(song.bass.name, voice(song.bass, 1), end),
    ...track(drumNote === 83 ? 'Sleigh bells (noise in game)' : 'Hi-hat (noise in game)', hats, end),
  ]);
}

const dir = new URL('../music/midi/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [season, song] of Object.entries(SONGS)) {
  const slug = `${season}-${song.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  writeFileSync(new URL(`${slug}.mid`, dir), songToMidi(song, 1));
  writeFileSync(new URL(`${slug}-x4.mid`, dir), songToMidi(song, 4));
  const secs = (songSteps(song) * 30) / song.bpm;
  console.log(`${slug}: ${song.bpm} BPM, ${song.beatsPerBar}/4, ${song.bars} bars, ${secs.toFixed(2)} s per loop`);
}
