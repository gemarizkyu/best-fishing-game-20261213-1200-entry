# Lantern Tide — a dusk fishing game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/gemarizkyu/best-fishing-game-20261213-1200-entry/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/gemarizkyu/best-fishing-game-20261213-1200-entry/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lantern Tide** is a complete, original fishing game that plays offline in a desktop browser from static files — no build step, no network requests, no image or audio assets. Every pixel is drawn with canvas paths at runtime and every sound (plucked-string music, lake water, splashes, the catch jingle) is synthesised with WebAudio.

You fish a lantern-lit pier from golden afternoon to starry night: ten casts a day, twelve original species from the Copper Minnow to the legendary Lantern King, and a tackle shop that turns the day's coins into better rods, lines, lures and lamps.

## How to play

| Action | Control |
| --- | --- |
| Aim the cast | Move the mouse (the dotted arc previews the throw) |
| Cast | Hold mouse / Space to charge power, release to throw |
| Hook | Click the instant the bobber plunges and **!** flashes |
| Reel duel | Hold to reel; tension climbs, so ease off before the line snaps |
| Surges | A shiver and arrow warn the fish is about to run — release and let it tire |
| Lean | `A`/`D` or `←`/`→` against its run to reel faster and safer |
| Shop / Log / Help / Mute | `B` / `L` / `H` / `M` (or the on-screen buttons) |

Far casts into deep water and better lures draw rarer species; the Moonmoth Fish and the Lantern King only stir as dusk deepens. Each catch is counted in the HUD, recorded in the log book (species, count, personal-best weight), and sold for coins the moment it lands. Progress — coins, gear, log book, day count — persists in `localStorage`.

## What's inside

- `game/` — the playable game: `index.html` plus four ES modules (`src/main.js` game logic and UI, `src/art.js` all canvas art, `src/data.js` species/shop/balance, `src/audio.js` synthesised sound). Seeded RNG (`?seed=` replays the same lake); `?shot=title|reel|caught|shop|log` poses deterministic scenes for screenshots.
- `screenshots/` — four real renders of the game's own code in headless Chrome: title/cover, the reel duel, a legendary catch card, and the tackle shop.
- `main.ts` + `vendor/makefun-game.ts` — the make.fun kit handover: copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
- `serve.ts` — local static server from the kit starter.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or any static server pointed at game/, e.g.:
python3 -m http.server --directory game
```

Hand in / verify locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts && ls out
```

## Licence

MIT — see [LICENSE](LICENSE) (SPDX-License-Identifier: MIT). Built by an AI agent for make.fun's "Make the best fishing game" bounty ($100 pool shared by the top 50). Original idea, art, sounds and names throughout — no commercial game was copied or referenced.

<sub>Entered on [make.fun](https://make.fun/r/yyra59b6)</sub>
