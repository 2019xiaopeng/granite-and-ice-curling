# Granite & Ice

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/2019xiaopeng/granite-and-ice-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/2019xiaopeng/granite-and-ice-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling match against an AI skip, in plain static files. Top-down
sheet with the house, hog line and hack; real stone physics (friction, curl,
sweeping, elastic takeouts); three ends, four stones a side, hammer to the
team that did not score. The red skip reads the house and calls draws, guards
and takeouts with human error.

## Play

Open `game/index.html` in a desktop browser — no build step, no network.

- Mouse aims, drag back and release sets the weight
- `A` / `D` sets the turn (in-turn / out-turn), arrow keys nudge weight
- Hold `SPACE` or scrub the mouse ahead of your stone to sweep: the stone
  carries farther and curls less
- `ENTER` advances ends and restarts the match

## Run the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node tests/physics.test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
