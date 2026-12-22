# Music

Each season has its own tune. The notes live in **`src/songs.js`**: the game's synth plays them, and `tools/export-midi.mjs` writes the same notes out as MIDI, so the two always match.

| Season | Tune | Feel | Tempo | Loop |
| --- | --- | --- | --- | --- |
| Spring | Coop Hill Hop | The original tune: bright G major pentatonic | 132 BPM, 4/4 | 4 bars, 7.27 s |
| Summer | Beach Hop | Sunny calypso shuffle in C major, 3+3+2 rhythm, plucky steel-drum lead | 144 BPM, 4/4 | 8 bars, 13.33 s |
| Fall | Harvest Swing | Cosy swing in A minor, walking bass, soft flute-like lead | 112 BPM, 4/4 (swung) | 8 bars, 17.14 s |
| Winter | Frosty Waltz | Music-box waltz in E minor, oom-pah-pah bass, sleigh-bell ticks | 100 BPM, 3/4 | 8 bars, 14.40 s |

## MIDI files

`music/midi/` has, for every season:
- `<season>-<tune>.mid`: one loop, exactly as the game plays it
- `<season>-<tune>-x4.mid`: four loops back to back, easier to arrange over

Each file has three tracks (lead, bass, drums) plus tempo and time signature. Harvest Swing's swing is written into the note timings. Winter's drum track uses the General MIDI jingle bell (note 83); the others use a closed hi-hat (note 42).

To regenerate after editing `src/songs.js`, run `node tools/export-midi.mjs`.

## Recorded versions

The recorded-track option ("v2") is switched off for now, and the Sound button just toggles **on** / **off** (the synth tunes). The Spring recording is parked at `extras/music/theme-loop.flac`. To bring the option back, move it to `public/music/`, list it in `TRACKS` in `src/audio.js` and set `TRACK_OPTION = true`. The button then cycles classic → v2 → off again, and in v2 mode a season plays its recording if it has one, and its synth tune otherwise.

To add one for another season:
1. Import that season's MIDI into Reaper and choose "Import tempo map", so the project picks up the tempo (and, for Winter, the 3/4 time).
2. Arrange it with your instruments, keeping the length to whole loops.
3. **For a seamless loop**, place two copies back to back and set the time selection to exactly the second copy. Render with **Bounds: Time selection** and the tail option off. The second copy's start then already holds the reverb and release tails from the first copy, so its end flows straight back into its start.
4. Render as **FLAC, 16-bit, 44.1 kHz** (or WAV and send it over). Avoid MP3: it adds a little silence at both ends, which causes a gap or click when it loops.
5. Save it as `public/music/theme-<season>.flac` (for example `theme-summer.flac`) and add a line for it to `TRACKS` at the top of `src/audio.js`.

The current Spring recording was raised 6.6 dB to match the first version's loudness, and had a 6 ms fade added at its very end, because the render starts silent while its end is still ringing. Rendering the second copy (step 3) avoids needing the fade.
