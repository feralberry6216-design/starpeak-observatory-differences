# Starpeak Observatory — Spot the Difference

[![make.fun competition](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/feralberry6216-design/starpeak-observatory-differences/rank.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/feralberry6216-design/starpeak-observatory-differences/reward.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)

Two pictures of one alpine observatory mountain, almost identical. Ring
every difference before the clock runs out.

![Night observatory level, mid-hunt](screenshots/1-cover.jpg)

## The game

Six hand-built scenes follow one mountain through a day and a festival
night. Every scene is painted procedurally on canvas — no image files, no
network, no build step — and the right-hand picture carries a set of fair,
visible mutations of the left: recolours, missing or added creatures,
resized trees, flipped flags and dishes, changed clock faces, re-lettered
signs, lost balloon stripes and more.

| Level | Scene | Differences |
| --- | --- | --- |
| 1 | Dawn Meadow | 7 |
| 2 | Terrace Town | 8 |
| 3 | Dusk Pine Camp | 8 |
| 4 | Night Observatory | 9 |
| 5 | Snowy Summit | 10 |
| 6 | Comet Festival | 10 |

52 differences in all. Animated clouds, aurora, fountain spray, campfire
flames and wagging tails run on one shared clock, so both panels always
move in perfect sync and a difference can never drift.

## How to play

- **Click either picture** to ring a difference on both sides. The big
  amber counter always shows how many remain.
- A wrong click costs seconds (4 on Classic) and breaks your combo.
- Finds in a streak build a **combo**: 100 points, then +25 per link.
  Finishing banks a time bonus of 5 points per second left, and each
  level awards 1–3 stars for clean, hint-free hunting.
- **Hints** are limited; one pulses an amber ring around a hidden
  difference for a few seconds and costs 30 points.
- Three difficulties — Relaxed, Classic, Expert — scale the clock, the
  hint count, the click radius and the mistake penalty.

### Keyboard

| Key | Action |
| --- | --- |
| ← ↑ ↓ → / WASD | Move the crosshair (mirrored on both panels) |
| Tab | Switch the active panel |
| Enter / Space | Confirm the crosshair position |
| H | Hint |
| P / Esc | Pause / resume |
| R | Restart level |
| M | Mute |

Sound is synthesized with WebAudio — find chimes climb a scale as your
combo grows. No audio files are loaded.

## Run it locally

Needs Node.js 22.18 or later (only for the dev server and the entry
program; the game itself is plain static files).

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. Screenshot
states are deterministic: `?shot=cover|play|hint|win&seed=20261216`
(see `shots.json`).

To build the make.fun dossier exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page, HUD and overlays
- `game/src/levels.js` — the six scenes and their differences as data
- `game/src/draw.js` — procedural painting of every scene object
- `game/src/main.js` — game state, input, scoring, screenshot states
- `game/src/audio.js` — WebAudio synth sound effects
- `main.ts`, `vendor/makefun-game.ts` — make.fun entry program and kit library
- `screenshots/` — four real renders of the game

## License

MIT — see [LICENSE](LICENSE).
