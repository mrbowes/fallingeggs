# Music

`falling-eggs-theme-G.mid` is the in-game chiptune loop exactly as the game plays it (from `startMusic` in `src/audio.js`):

- 132 BPM, 4/4, a 4-bar loop (7.27 seconds), in G major pentatonic
- Track 1, **Lead:** a square wave in the game (General MIDI program 81, Square Lead)
- Track 2, **Bass:** a triangle wave, two octaves below (GM program 39, Synth Bass 1)
- Track 3, **Hi-hat:** filtered noise on the off-beats (GM drums, channel 10, note 42)

`falling-eggs-theme-G-x4.mid` is the same loop repeated four times, which is easier to arrange over.

`make_midi.py` regenerates both files (`pip install mido`, then `python3 make_midi.py music`).

## Keys used in game

The game transposes the same loop per course:

| Courses | Key |
| --- | --- |
| Coop Hill, Harvest Swing | G (as exported) |
| Blossom Bend, Frosty Peaks | A (+2) |
| Sunny Spiral, Sunny Side Down | B (+4) |
| Beach Hop | C# (+6) |
| Crackle Canyon, the Coop | D# (+8) |

## Making a recorded loop in Reaper

1. Drag the .mid file into Reaper. Choose "Import tempo map" so the project is set to 132 BPM.
2. Put an instrument plugin on each track and change the notes as much as you like.
3. **For a seamless loop**, the loop should be a whole number of bars. Make two copies of it back to back. Set the time selection to exactly the second copy.
4. Go to File, then Render. Set **Bounds** to *Time selection* and leave **Tail** unchecked. Rendering the second copy means its start already holds the reverb and release tails from the first copy, so the end flows straight back into the start.
5. Render as **WAV, 44.1 kHz, 24-bit**. Avoid MP3 for the master: MP3 adds a little silence at the start and end, which causes a click or gap when it loops.

Commit the WAV to this folder, or send it over. The game can then play it with sample-accurate looping and a compressed copy for the web.

## The recorded track in the game

`public/music/theme-loop.flac` is the recorded loop (16 bars, 29.09 s). On the title screen, the Sound button cycles between **classic** (the built-in chiptune, the default), **new track** (this file) and **off**. The track is lossless FLAC, so it loops with no gap, and it only downloads when someone picks it. If a browser can't decode it, the game falls back to the classic tune.

To replace it, render from Reaper as described above, then either:
- render straight to **FLAC, 16-bit, 44.1 kHz** and save it over `public/music/theme-loop.flac`, or
- send the WAV over and it can be converted.

The current file (second recording) was raised 6.6 dB to match the first version's loudness, and had a 6 ms fade added at its very end, because the render starts silent while its end is still ringing. Rendering the *second* copy of the loop (see step 3) avoids needing the fade.
