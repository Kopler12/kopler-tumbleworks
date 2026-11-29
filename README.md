# kopler-tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Kopler12/kopler-tumbleworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Kopler12/kopler-tumbleworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**TUMBLEWORKS — Physics Sandbox**: an original 2D physics sandbox that runs offline in any desktop browser. Build with beams, planks, crates, balls, wheels, ropes and pins — then knock it all down with bombs and wind. A from-scratch verlet physics engine (particles + breakable distance constraints) makes towers wobble, bridges sag and snap, and wheel vehicles roll, tumble and launch. Four scenes with real goals: Tower Siege, Bridge Test, Catapult Run, and a Free Sandbox. WebAudio synth thuds, cracks and fanfares — no audio files, no libraries, no network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in your browser. Or serve `game/` with any static server.

## How to play

Build structures with the toolbar on the left, then break them. Everything is simulated live: joints strain (green → amber → red) and snap when overstretched, balls roll, wheels spin, ropes swing.

### Scenes

1. **Tower Siege** — a tall Jenga-style tower of crates and planks. Knock it down: topple 8+ blocks to complete the challenge.
2. **Bridge Test** — a plank bridge spans a gap on rope pins. Get the crate across to the green flag.
3. **Catapult Run** — a wheel vehicle on a launch ramp. Fire the blast and launch the rider ball past the 1000px line.
4. **Free Sandbox** — a messy pile of parts, a rope swing and a wobbly tower. Build anything, then blow it up.

### Tools

| Tool | What it does |
| --- | --- |
| Grab | Drag parts around — fling them |
| Beam | Drag to draw a wooden beam |
| Plank | Click to drop a plank (R rotates) |
| Box | Click to drop a crate |
| Ball | Click to drop a bouncy ball |
| Wheel | Click to drop a rolling wheel |
| Rope | Click to hang a rope from a pin |
| Pin | Click a part to pin it in place |
| Bomb | Click to blast everything nearby |
| Wind | Click to fire a gust of wind |
| Eraser | Click a part to remove it |

### Controls

| Input | Action |
| --- | --- |
| Mouse | Place / drag parts |
| Right-click | Delete the part under the cursor |
| R | Rotate the next plank/beam |
| Space | Pause / resume |
| G | Toggle grid snap |
| C | Reset the current scene |
| M | Mute |
| 1–9 | Select a tool |
| 🏎️ Spawn Vehicle | Drop a two-wheel vehicle with a rider |
| 🌍 Gravity | Flip gravity upside down |

Score comes from breaking joints (+25 each) and completing a scene challenge (+500).

## Tech notes

- `game/src/physics.js` — original verlet engine: particles, distance constraints, breakable joints, circle + ground collision
- `game/src/tools.js` — the build/spawn toolbar: beams, planks, boxes, balls, wheels, ropes, pins, bombs, wind, eraser, grab
- `game/src/scenes.js` — the four preset scenes, challenge goals and `?shot=` presets for screenshots
- `game/src/render.js` — canvas renderer: wood grain, metal, rubber, stone, stress colouring, dust, sparks, bomb flash
- `game/src/audio.js` — WebAudio synth: thuds, snaps, booms, whooshes, win fanfare
- `game/src/main.js` — game loop (fixed timestep), input, HUD, toolbar wiring, goals
- `game/index.html` + `game/style.css` — page, toolbar DOM, HUD

Screenshots are real renders of the game itself, staged with `?shot=tower`, `?shot=bridge`, `?shot=vehicle` and `?shot=sandbox`.

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=3t08f211&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
