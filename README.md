# Tumbleworks — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chillboy67/mf-physics-sandbox/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chillboy67/mf-physics-sandbox/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox you play in the browser. Drag beams, crates, balls,
wheels, ropes, springs, bombs, balloons and anchors into the yard and watch
a Verlet point-mass simulation sort it out: towers wobble, bridges sag,
wheels roll, bombs scatter everything.

## Play

Open `game/index.html` from any static server — `node serve.ts` serves it
at http://localhost:8080. No network requests, no build step, no assets
beyond the files in `game/`. All art is drawn on canvas and all sound is
synthesized with WebAudio.

- **11 tools** (keys 1–0 and –): Grab, Beam, Crate, Ball, Wheel, Rope,
  Spring, Bomb, Balloon, Anchor, Erase.
- **4 modes**: Free Play, Reach the Star, Bridge the Gap, Knockdown.
- **Sliders**: gravity (0–2×) and wind. Space pauses, S slows time,
  C clears the yard, R restarts the challenge.
- **Score**: 5 points per part placed, 30 per crate toppled, 10 per tie
  snapped under stress, plus the challenge bonus (star +500, bridge
  +300, knockdown +100). A settled build stops jittering: slow, supported
  parts are put to sleep.

## How it works

- `game/src/engine.js` — Verlet dots and ties, collisions, breakage,
  bombs, sleep for settled parts.
- `game/src/catalog.js` — the eleven tools and what each one spawns.
- `game/src/stage.js` — challenges, scoring, and the four staged scenes.
- `game/src/draw.js` — the canvas renderer: sky, ground, materials.
- `game/src/controls.js` — mouse and keyboard input, ghost previews.
- `game/src/sound.js` — WebAudio bleeps, thuds and booms; no audio files.
- `game/src/app.js` — boot, game loop, toolbar, HUD, screenshot mode.
- `game/src/rng.js` — a seeded generator so staged scenes reproduce.

Screenshots are real renders of the game: `?shot=cover|bridge|collapse|star`
with `&seed=7` builds a fixed scene, settles it, and renders once.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's `buildDossier`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for the make.fun competition
[best-physics-sandbox-game-20261129-0300](https://make.fun/c/best-physics-sandbox-game-20261129-0300).
MIT licensed.
