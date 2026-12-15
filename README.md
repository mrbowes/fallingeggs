# Falling Eggs

Roll a fragile, lopsided egg down floating courses to the nest at the bottom. Hard knocks crack the shell, big falls splat it, and an egg that makes it to the nest hatches into a random collectible baby creature.

## Play

```bash
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. In the repo, set **Settings → Pages → Source** to **GitHub Actions**.

### Controls

| Action | Keyboard | Gamepad | Touch / mouse |
| --- | --- | --- | --- |
| Tilt the world | WASD / arrow keys | Left stick or d-pad | Drag anywhere, or tilt the phone |
| Hop / nudge | Space | A / B | HOP button, or shake the phone |
| Turn the camera | Q / E | Right stick or bumpers | Hold the curved-arrow buttons |
| Restart | R | Y / Triangle | |
| Pause | Esc / P | Start | II button |
| Recenter phone tilt | | | Recenter button |
| Mute | M | | Title screen |

**Phone tilt:** tap *Phone tilt* on the title screen (iOS asks for motion access). Each course starts by treating however you hold the phone as level; *Recenter* resets that at any time. Tilting needs the page served over https, so it works on GitHub Pages but not inside sandboxed previews. The screen stays awake while you play.

## What's in it

- **A real egg shape.** The collider is a rounded convex hull of an actual egg profile (blunt end, tapered tip), so the off-centre mass makes it roll in arcs and wobble like a real egg. You steer around the curve; it isn't a ball.
- **Tilt-the-world controls.** Input tilts gravity up to 20° relative to the camera, and the course visibly tilts around the egg (shown at 60% so the camera stays readable).
- **Unsticking.** An egg lying lengthwise to the slope can't roll, so a stalled egg gently swings crosswise when you tilt (`PIVOT_K`), and a hop gives a small jump with a random tumble.
- **A crack system instead of instant death.** Every step compares the egg's change in velocity against gravity to measure impacts. Damage is `(impact × surface hardness − 4)² × 2.2`, so hay and cushions forgive almost anything while stone and metal punish. Cracks are drawn onto the shell where it was hit, and the HUD egg cracks with it.
- **A landing ring.** A ray cast along gravity shows where you'll land, coloured by predicted damage: green is safe, yellow will crack, red will break (with a "Too high!" warning).
- **Surfaces:** grass, hay, stone, wood, ice (friction combines to the minimum), jelly (bouncy), cushions, rubber posts, metal pistons and spinning spatulas.
- **Eight courses across four seasons**, easy to hard. Each season has its own sky, scenery, weather (petals, summer fluff, falling leaves, snow) and soft landing surface (hay, sand, leaf piles, snowbanks):
  - Spring: *Coop Hill*, *Blossom Bend*. Wide paths, soft hedges, gentle curves.
  - Summer: *Sunny Spiral* (a long spiral around a lighthouse), *Beach Hop* (ramp jumps, punching gloves).
  - Fall: *Crackle Canyon*, *Harvest Swing*. Pendulums, leaf-pile drops, the spinning spatula.
  - Winter: *Frosty Peaks*, *Sunny Side Down*. Ice, pistons, a frozen spiral and the finale.
- **Random courses** (Easy / Medium / Hard). A seeded generator strings together building blocks (curves, rail-free bridges, drops, jumps, gloves, pendulums, spatulas, pistons, ice, spirals). It follows fairness rules (run-ups before jumps, soft landings, gaps wider than the egg) and rejects any piece that would run into or pass too close above earlier track. Each course has a shareable code such as `M-48213`; the same code always builds the same course. See `src/generator.js`.
- **The frying pan.** Every course floats above a giant cast-iron pan with butter and rising steam, its handle running off to the horizon. What the pan sits on changes with the season: a stovetop on a tiled kitchen counter with a kettle, salt and pepper (spring), the same kitchen with bacon in the pan (fall), a beach barbecue over glowing coals (summer), and a campfire in the snow with a snowman (winter). Fall off the course and your egg lands in the pan and fries, sunny side up. Fried eggs stay in the pan until you finish the course. Land on the butter and it pops you back onto the track (once per egg). The finale ends by sliding down a chute to the pan's rim and rolling out along the handle to the nest.
- **Breakable walls.** Side walls wear out: white picket fences take 2 knocks, hedges 3, hay bales 2, snowbanks 1, and stone and metal never break. Wear shows in the colour, and cracked brown means one more knock breaks it. Broken panels burst apart and leave planks or clumps on the track as small bumps. Breaks and bumps stay while you retry a course, so each attempt gets harder, and they reset when you finish or leave. A run with no broken fences gets a luck bonus for the hatch (shown with a star). Random courses pick fence toughness by difficulty: hedges on Easy, seasonal fences on Medium, one-hit pickets on Hard.
- **Shortcuts.** Beach Hop, Harvest Swing and Frosty Peaks each have a fenced straight that the course later loops back underneath. Smash the fence over the crossing and drop onto the soft lower track to skip the loop, at the cost of the tidy-run bonus (`shortcutLoop` in `src/builder.js`).
- **Obstacles:** rubber posts, punching gloves on a timer, swinging pendulums, sweepers and sliding pistons.
- **Hatching with skill-weighted RNG.** At the nest the egg wobbles, cracks and pops open. A clean shell and a time under par raise your "luck", which boosts rare and legendary odds. There are 13 hatchlings in 4 rarities, each with a shiny variant (1 in 20, or 1 in 8 for a pristine egg). Even the shell colour is rolled per run, from common white and brown up to a 1% golden egg.
- **The farm:** a top-down pixel-art farm (a 3D version lives in `src/coop.js`, hidden for now) where every hatchling you've collected (plus Mother Hen) wanders about. They peck, nap, chase each other, splash in the pond and chat with little squeaks. Drag to look around, pinch or scroll to zoom.
- **Your Coop**, the collection screen. Tap a hatchling to see its normal and shiny versions side by side and a hatch log (course, shell colour, shell %, time). Best times and shell percentages (localStorage).
- **Retro presentation:** about 400px internal resolution upscaled with crisp pixels, flat-shaded low-poly scenery and canvas-generated textures. The egg is smooth and physically shaded, so it stands out. Sound effects and a chiptune loop are all synthesised with WebAudio, with no assets.

## Code map

| File | What it does |
| --- | --- |
| `src/main.js` | Game loop, physics stepping, tilt, camera, damage, hatching, UI wiring |
| `src/builder.js` | `CourseBuilder`: a "turtle" that lays straights, turns, ledges, pads, pegs, pistons and sweepers |
| `src/levels.js` | Course definitions (read these first to make new levels) |
| `src/seasons.js` | Season looks, scenery, props and weather |
| `src/walls.js` | Breakable wall panels, durability, damage and debris |
| `src/generator.js` | Random course generator, course codes and par estimates |
| `src/songs.js` | The four season tunes (synth and MIDI both read these) |
| `music/` | Season tunes as MIDI, plus notes for recording your own versions in Reaper |
| `src/coop2d.js` | The Coop, top-down pixel art: tiles, sprites painted in code, hatchling behaviour |
| `src/coop.js` | The Coop, 3D version |
| `src/egg.js` | Egg profile, physics hull, crack-texture painting, splat effect, hatch halves |
| `src/creatures.js` | Hatchling models, rarity table and hatch roll |
| `src/materials.js` | Surface physics values and procedural textures |
| `src/audio.js` | WebAudio synth: rolling rumble, knocks, cracks, fanfares, music |
| `src/input.js` | Keyboard, gamepad and touch stick |

Making a level looks like this:

```js
const b = new CourseBuilder({ w: 3.2, mat: 'stone', wallMat: 'stone' });
b.start({ y: 50, mat: 'hay' });
b.straight({ len: 10, drop: 1.6 });
b.turn('L');
b.straight({ len: 14, drop: 1.4, mat: 'grass' }).peg({ x: 0.9, z: 4 });
b.arc({ dir: 'R', angle: 90, radius: 6 });
b.straight({ len: 12 }).punch({ z: 4, side: 'L' }).pendulum({ z: 8 });
b.jump({ gap: 1.6, fall: 1.2 }).pad({ len: 6, mat: 'sand', walls: { L: true, R: true } });
b.finish();
```

Tuning lives at the top of `src/main.js` (`G`, `MAX_TILT`, `SAFE_IMPACT`, `DAMAGE_K`, `VISUAL_TILT`) and in `SURFACES` in `src/materials.js`.

## Ideas for next steps

- Ghost replays and a per-course leaderboard (the builder already records a centre-line `path`).
- More egg types with different physics: a quail egg (small and fast), an ostrich egg (heavy and tough), a boiled egg (easy mode).
- Hatchlings that follow you on later runs, or a nest hub to walk around.
- A level editor built on `CourseBuilder`.

Built with [three.js](https://threejs.org), [Rapier](https://rapier.rs) and [Vite](https://vitejs.dev).
