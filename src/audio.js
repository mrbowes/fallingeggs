import { SONGS, songSteps } from './songs.js';

// Recorded versions of the season songs (made in a DAW from the MIDI exports). A season without
// one plays its synth tune even in "new track" mode.
// The recorded 'v2' track is parked (file in extras/music). Put it back here and set TRACK_OPTION to bring it back.
const TRACKS = {};
const TRACK_OPTION = false;

// Tiny WebAudio synth: knocks, cracks, splats, fanfares and a chiptune loop.

export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('fallingeggs.muted') === '1'; } catch { /* storage unavailable */ }
    this.musicOn = false;
    // music: 'synth' (the built-in chiptune, default) or 'track' (the recorded loop)
    this.musicMode = 'synth';
    try { this.musicMode = TRACK_OPTION && localStorage.getItem('fallingeggs.music') === 'track' ? 'track' : 'synth'; } catch { /* ignore */ }
    // versioned so phones fetch a new recording instead of a cached old one
    this.trackBufs = {};
    this.trackLoads = {};
  }

  // Sound button cycles: classic music -> recorded track -> off -> classic
  get soundLabel() { return this.muted ? 'off' : !TRACK_OPTION ? 'on' : this.musicMode === 'track' ? 'v2' : 'classic'; }
  cycleSound() {
    if (this.muted) { this.setMuted(false); this.setMusicMode('synth'); }
    else if (TRACK_OPTION && this.musicMode === 'synth') this.setMusicMode('track');
    else { this.setMusicMode('synth'); this.setMuted(true); }
  }
  setMusicMode(m) {
    if (m === this.musicMode) return;
    this.musicMode = m;
    try { localStorage.setItem('fallingeggs.music', m); } catch { /* ignore */ }
    if (this.musicOn || this._track) { const root = this.wantMusic; this.stopMusic(); this.startMusic(root); }
  }

  // The recorded loop: fetched once, decoded, looped sample-accurately.
  async _playTrack(season) {
    // versioned URL so phones fetch a new recording instead of a cached old one
    const url = new URL(`${TRACKS[season]}?v=${encodeURIComponent(__APP_VERSION__)}`, document.baseURI).href;
    try {
      if (!this.trackBufs[url]) {
        if (!this.trackLoads[url]) this.trackLoads[url] = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then((b) => new Promise((res, rej) => this.ctx.decodeAudioData(b, res, rej)));
        this.trackBufs[url] = await this.trackLoads[url];
      }
      if (this.musicMode !== 'track' || !this.musicOn || this._track || this.wantMusic !== season) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.trackBufs[url]; src.loop = true;
      const g = this.ctx.createGain(); g.gain.value = 0;
      g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.25);
      src.connect(g).connect(this.trackGain);
      src.start();
      this._track = { src, g };
    } catch (e) {
      // couldn't load or decode it: fall back to the synth version of the same song
      console.warn('Recorded music unavailable, using the synth tune.', e);
      delete this.trackLoads[url];
      if (this.musicMode === 'track' && this.musicOn && !this._track) this._playSynth(season);
    }
  }


  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8; this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = 0.16; this.mus.connect(this.master);
    this.trackGain = c.createGain(); this.trackGain.gain.value = 0.7; this.trackGain.connect(this.master);
    // noise buffer
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // (No continuous rolling/wind noise. Save that sound for a real wind obstacle.)
    if (this.wantMusic) this.startMusic(this.wantMusic);
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('fallingeggs.muted', m ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  roll() { /* intentionally silent: the old rolling hiss sounded like wind */ }


  _noiseHit(dur, freq, q, gain, type = 'bandpass', when = 0) {
    const c = this.ctx, t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  _tone(freq, dur, type = 'square', gain = 0.2, when = 0, slideTo, dest) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  knock(intensity, hard) {
    if (!this.ctx) return;
    const i = Math.min(1, intensity);
    this._noiseHit(0.08 + i * 0.1, 300 + hard * 900, 1.5, 0.15 + i * 0.5);
    this._tone(90 + hard * 120, 0.12, 'sine', 0.1 + i * 0.3, 0, 50);
  }
  crack(severity) {
    if (!this.ctx) return;
    const n = 2 + Math.round(severity * 6);
    for (let k = 0; k < n; k++) this._noiseHit(0.03 + Math.random() * 0.03, 2500 + Math.random() * 3000, 4, 0.25 + severity * 0.4, 'bandpass', k * (0.015 + Math.random() * 0.02));
  }
  splat() {
    if (!this.ctx) return;
    this.crack(1);
    this._noiseHit(0.5, 400, 0.8, 0.9, 'lowpass', 0.03);
    this._tone(220, 0.5, 'sine', 0.35, 0.03, 45);
    this._tone(330, 0.35, 'square', 0.08, 0.25, 110);
  }
  fall() {
    if (!this.ctx) return;
    this._tone(880, 1.4, 'square', 0.12, 0, 80);
  }
  tip() { if (this.ctx) { this._tone(1320, 0.08, 'square', 0.06); this._tone(1760, 0.1, 'square', 0.06, 0.07); } }
  hop() { if (this.ctx) { this._tone(300, 0.14, 'square', 0.1, 0, 700); this._noiseHit(0.05, 900, 2, 0.15); } }
  // Coop voices: little chirps, honks and beeps, quieter with distance.
  peep(id, vol = 1) {
    if (!this.ctx) return;
    const v = 0.07 * vol;
    const r = 0.85 + Math.random() * 0.3;
    switch (id) {
      case 'hen': this._tone(420 * r, 0.12, 'square', v, 0, 300); this._tone(380 * r, 0.16, 'square', v, 0.14, 260); break;
      case 'goose': case 'gosling': this._tone(260 * r, 0.22, 'sawtooth', v * 0.8, 0, 220); break;
      case 'duckling': this._tone(520 * r, 0.12, 'sawtooth', v * 0.7, 0, 380); break;
      case 'robo': this._tone(880, 0.07, 'square', v, 0); this._tone(660, 0.07, 'square', v, 0.09); break;
      case 'dino': case 'dragon': this._noiseHit(0.25, 300 * r, 3, v * 3); this._tone(140 * r, 0.25, 'sawtooth', v, 0, 90); break;
      case 'alien': this._tone(700 * r, 0.25, 'sine', v * 1.2, 0, 1400); break;
      case 'turtle': case 'bunny': this._tone(900 * r, 0.05, 'sine', v * 0.6, 0); break;
      default: this._tone(1500 * r, 0.08, 'square', v, 0, 2300); if (Math.random() < 0.5) this._tone(1600 * r, 0.07, 'square', v, 0.1, 2400);
    }
  }
  wallHit(kind, broke) {
    if (!this.ctx) return;
    if (kind === 'wood') {
      this._noiseHit(broke ? 0.25 : 0.08, broke ? 900 : 1400, 2, broke ? 0.7 : 0.35, 'bandpass');
      this._tone(broke ? 160 : 240, broke ? 0.2 : 0.08, 'triangle', 0.25, 0, 90);
      if (broke) for (let i = 0; i < 4; i++) this._noiseHit(0.04, 2500, 4, 0.3, 'bandpass', 0.05 + i * 0.04);
    } else if (kind === 'snow') {
      this._noiseHit(broke ? 0.35 : 0.12, 600, 0.7, broke ? 0.6 : 0.3, 'lowpass');
    } else {
      this._noiseHit(broke ? 0.3 : 0.1, 1800, 0.8, broke ? 0.5 : 0.25, 'bandpass');
    }
  }
  butter() { if (this.ctx) { this._tone(300, 0.5, 'sine', 0.25, 0, 1400); [784, 988, 1319].forEach((f, i) => this._tone(f, 0.15, 'square', 0.1, 0.45 + i * 0.08)); } }
  sizzle() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3500;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    s.connect(f).connect(g).connect(this.sfx); s.start(t); s.stop(t + 3.1);
    for (let i = 0; i < 14; i++) this._noiseHit(0.02, 5000 + Math.random() * 3000, 6, 0.3, 'bandpass', 0.1 + Math.random() * 2.4);
  }
  splish() { if (this.ctx) this._noiseHit(0.18, 1800, 1.5, 0.08); }
  click() { if (this.ctx) this._tone(660, 0.06, 'square', 0.08); }
  wobble() { if (this.ctx) { this._noiseHit(0.05, 3000, 5, 0.2); this._tone(500 + Math.random() * 200, 0.06, 'triangle', 0.08); } }
  goal() {
    if (!this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.18, 'square', 0.12, i * 0.08));
  }
  hatch(rarity) {
    if (!this.ctx) return;
    this._noiseHit(0.25, 3000, 2, 0.5);
    const seqs = {
      common: [784, 988, 1175],
      uncommon: [659, 784, 988, 1319],
      rare: [523, 659, 784, 1047, 1319, 1568],
      legendary: [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093],
    };
    (seqs[rarity] ?? seqs.common).forEach((f, i) => {
      this._tone(f, 0.22, 'square', 0.12, 0.15 + i * 0.09);
      this._tone(f / 2, 0.22, 'triangle', 0.12, 0.15 + i * 0.09);
    });
  }

  // --- music: one song per season (see songs.js) ---
  startMusic(season = 'spring') {
    if (!SONGS[season]) season = 'spring';
    this.wantMusic = season;
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    if (this.musicMode === 'track' && TRACKS[season]) this._playTrack(season);
    else this._playSynth(season);
  }

  _playSynth(season) {
    const song = SONGS[season];
    const step = 60 / song.bpm / 2;                 // one eighth note, in seconds
    const loopLen = songSteps(song) * step;
    const events = [];
    for (const v of ['lead', 'bass']) for (const n of song[v].notes) events.push({ at: n[0], v: song[v], n });
    for (const h of song.hats) events.push({ at: h[0], h });
    events.sort((a, b) => a.at - b.at);
    const swingAt = (st) => st * step + (song.swing && st % 2 === 1 ? song.swing * step : 0);
    let loopStart = this.ctx.currentTime + 0.1, i = 0;
    const tick = () => {
      if (!this.musicOn) return;
      const now = this.ctx.currentTime;
      for (;;) {
        const e = events[i];
        const t = loopStart + swingAt(e.at);
        if (t > now + 0.3) break;
        if (t > now - 0.05) this._musicEvent(e, t - now, step, season);
        if (++i >= events.length) { i = 0; loopStart += loopLen; }
      }
      this._musT = setTimeout(tick, 60);
    };
    tick();
  }

  _musicEvent(e, when, step, season) {
    if (e.h) {
      const [, vel] = e.h;
      const c = this.ctx, t = c.currentTime + when;
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = season === 'winter' ? 9000 : 7000;
      const g = c.createGain(); g.gain.setValueAtTime(0.12 * (vel / 72), t); g.gain.exponentialRampToValueAtTime(0.001, t + (season === 'winter' ? 0.09 : 0.04));
      s.connect(f).connect(g).connect(this.mus); s.start(t, Math.random()); s.stop(t + 0.12);
      return;
    }
    const v = e.v, [, len, midi, vel] = e.n;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const gain = v.gain * (vel / 96);
    const dur = len * step;
    if (v.env === 'bell') {          // music box: two sines, long ring
      const ring = Math.max(dur, 0.9);
      this._tone(f, ring, 'sine', gain, when, undefined, this.mus);
      this._tone(f * 2, ring * 0.6, 'sine', gain * 0.3, when, undefined, this.mus);
    } else if (v.env === 'pluck') {  // quick decay, like a steel drum
      this._tone(f, Math.min(dur * v.gate, 0.3), v.wave, gain, when, undefined, this.mus);
      this._tone(f * 2, 0.08, 'triangle', gain * 0.25, when, undefined, this.mus);
    } else {
      this._tone(f, dur * v.gate, v.wave, gain, when, undefined, this.mus);
    }
  }
  stopMusic() {
    this.musicOn = false; clearTimeout(this._musT);
    if (this._track) {
      const { src, g } = this._track; this._track = null;
      const t = this.ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.08); try { src.stop(t + 0.4); } catch { /* already stopped */ }
    }
  }
}
