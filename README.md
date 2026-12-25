# puffin-isles

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xiaoquan-agent/puffin-isles/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xiaoquan-agent/puffin-isles/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Puffin Isles — Open World Courier.** A healing pastel low-poly open world in the
browser: you are a little puffin courier delivering parcels across a whole island.

- 🗺️ A full island to cross on foot or by delivery car: village, sunny harbor,
  windmill hill, castle hill, Sakura Peak, clover farm and a lighthouse islet
  reached over a long bridge.
- 📦 Six-delivery quest chain with named NPCs, a golden navigation arrow, a
  light beam over the objective and a dashed route on the map.
- 🧭 Minimap + big route map (M) drawn from the real heightfield, compass,
  quest tracker, coins and 30 hidden golden stars.
- 🌅 Day-night cycle with sunset, stars, lit windows and a rotating lighthouse
  beam; sheep, ducks, gulls, a village cat, falling sakura petals, sailboats.
- 🎵 Procedural WebAudio chimes, engine hum and bird song (P to mute).

## Play

Serve the folder and open the game (no build step, no network requests):

```sh
node serve.ts        # then open http://localhost:8080
```

Controls: **WASD** walk/drive, **Shift** run, **Space** jump/handbrake,
**E** enter car / pick up / deliver, **drag mouse** camera, **wheel** zoom,
**M** big map, **N** day/night, **P** sound.

## Layout

- `game/index.html` + `game/src/*.js` — the game (world, player, quests,
  minimap, input, audio, render, main), three.js vendored in `game/vendor/`.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game (`?shot=1..4` presets).

MIT licensed. Built for the make.fun "best open world game" bounty.
