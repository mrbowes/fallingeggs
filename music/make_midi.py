# Rebuild the in-game chiptune loop (src/audio.js startMusic) as a multi-track MIDI file.
import mido, sys
SCALE = [0, 2, 4, 7, 9, 12, 14, 16]
MELODY = [0, 2, 4, 2, 5, 4, 2, -1, 3, 4, 5, 7, 5, 4, 2, -1, 0, 2, 4, 5, 4, 2, 0, -1, 1, 2, 3, 2, 1, 0, -1, -1]
BASS = [0, 0, 3, 3, 4, 4, 3, 3]
PPQ, EIGHTH, BPM = 480, 240, 132
def build(path, transpose=0, loops=1):
    mid = mido.MidiFile(type=1, ticks_per_beat=PPQ)
    meta = mido.MidiTrack(); mid.tracks.append(meta)
    meta += [mido.MetaMessage('track_name', name='Falling Eggs theme', time=0),
             mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM), time=0),
             mido.MetaMessage('time_signature', numerator=4, denominator=4, time=0)]
    root_lead = 67 + transpose      # G4 = 392 Hz in game
    root_bass = 43 + transpose      # two octaves down (base / 4)
    def track(name, ch, prog, events):
        t = mido.MidiTrack(); mid.tracks.append(t)
        t.append(mido.MetaMessage('track_name', name=name, time=0))
        if prog is not None: t.append(mido.Message('program_change', channel=ch, program=prog, time=0))
        msgs = []
        for start, dur, note, vel in events:
            msgs.append((start, 1, mido.Message('note_on', channel=ch, note=note, velocity=vel)))
            msgs.append((start + dur, 0, mido.Message('note_off', channel=ch, note=note, velocity=0)))
        msgs.sort(key=lambda m: (m[0], m[1]))
        now = 0
        for at, _, m in msgs:
            m.time = at - now; now = at; t.append(m)
        end = 32 * EIGHTH * loops
        t.append(mido.MetaMessage('end_of_track', time=max(0, end - now)))
    lead, bass, hats = [], [], []
    for L in range(loops):
        off = L * 32 * EIGHTH
        for i, m in enumerate(MELODY):
            if m >= 0: lead.append((off + i * EIGHTH, int(EIGHTH * 0.9), root_lead + SCALE[m], 96))
            if i % 4 == 0: bass.append((off + i * EIGHTH, int(EIGHTH * 3.5), root_bass + SCALE[BASS[(i // 4) % 8]], 104))
            if i % 2 == 1: hats.append((off + i * EIGHTH, 60, 42, 72))
    track('Lead (square wave in game)', 0, 80, lead)    # GM Square Lead
    track('Bass (triangle wave in game)', 1, 38, bass)  # GM Synth Bass 1
    track('Hi-hat (filtered noise in game)', 9, None, hats)
    mid.save(path)
out = sys.argv[1]
build(f'{out}/falling-eggs-theme-G.mid', 0, 1)
build(f'{out}/falling-eggs-theme-G-x4.mid', 0, 4)
print('ok')
