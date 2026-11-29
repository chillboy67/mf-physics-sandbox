# Tumbleworks — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chillboy67/mf-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chillboy67/mf-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox that runs offline in a desktop browser from static files.
Build towers, bridges and machines out of beams, crates, balls, wheels, ropes,
springs, bombs, balloons and anchors — then watch them stand, sag, roll or blow
apart. A real Verlet physics engine (shared joints, breakable links, friction,
solid beams you can roll a wheel across, one-sided ground that never lets a
part fall through the floor) makes every build behave honestly.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). No network request is made; everything is local.

- **Build toolbar** (keys 1–0, X): Grab, Beam, Crate, Ball, Wheel, Rope,
  Spring, Bomb, Balloon, Anchor, Erase. Drag beams, ropes and springs between
  two points; click for the rest. Beams snap onto nearby joints, so parts
  built end-to-end hold together.
- **Challenges**: Free Play, Reach the Star (build a tower tall enough to
  touch the star), Bridge the Gap (span the pit and roll a wheel across),
  Knockdown (topple the crown off the tower).
- **Controls**: Space pauses, G toggles slow motion, C clears. Gravity and
  wind sliders, a mute button, and a score that rewards building, breaking
  and finishing goals. Click a planted bomb to detonate it.
- **Sound**: all effects are synthesized with WebAudio — no audio files.

## How it is built

- `game/src/physics.js` — Verlet point-mass engine: particles, distance
  constraints, collisions, friction, breakage, solid beam surfaces.
- `game/src/parts.js` — the part factory: every buildable piece is particles
  joined by constraints, so a beam, a crate and a rope all collapse the same way.
- `game/src/world.js` — sandbox state: parts, challenges, goals, explosions,
  sparks, confetti and the score.
- `game/src/render.js` — canvas drawing: sky, ground, materials, effects,
  goal banner.
- `game/src/input.js` — mouse and keyboard: drag-to-place, grab, erase.
- `game/src/audio.js` — synthesized sound effects, no audio files.
- `game/src/shots.js` — deterministic staged scenes (`?shot=cover|bridge|
  collapse|star`) that play the real simulation forward for the screenshots.
- `game/src/config.js`, `game/src/random.js` — constants, palette, seeded RNG.

## Screenshots

The four images in `screenshots/` are real renders of the game's own code:
a truss tower climbing toward the star, a wheel rolling across a truss bridge,
a knockdown tower mid-collapse after the bomb, and the star goal reached.

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored make.fun
library. Check it locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built for the make.fun best-physics-sandbox-game bounty.

Rebuilt from scratch in a fresh session after the competition opened
(2026-11-29 03:00Z); every file was re-authored with this session's own
write/edit calls.
