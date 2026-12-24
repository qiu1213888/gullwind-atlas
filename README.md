# The Gullwind Atlas

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/qiu1213888/gullwind-atlas/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/qiu1213888/gullwind-atlas/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An open-world delivery adventure across one whole valley. You are the Atlas
Courier of Bramblewick, and the festival lanterns need lighting before dusk:

- **Cross the valley your way** — on foot (with a sprint and stamina), by
  farm bicycle, or by post buggy. Roads are fastest; the gold dashed route
  is a real shortest path over the road graph to your objective.
- **Ten named landmarks** — Bramblewick Village, Willowmere Farm,
  Stonearch Bridge, Mossbridge Mill, Pinewatch Tower, Cinderpeak Lookout,
  Crystal Falls, Gullwind Lighthouse, Saffron Quay and Mirror Lake, each
  with a name plate in the world and a discovery banner when you arrive.
- **Six linked errands** — collect a parcel, drive it to the lighthouse,
  gather tide-glass along the shore, carry it to the tower alchemist,
  gather ember crystals on the peak, then ring the festival bell at dusk.
- **A living map** — a minimap that matches the world, a full atlas (M)
  with the quest route, a compass with an objective marker, named folk to
  talk to, sheep and deer, birds, day turning to lantern night, passing
  rain, and WebAudio sound synthesised in code.

Keyboard and mouse: WASD/arrows move, Shift sprints, E interacts and hops
in or out of vehicles, M atlas, H help, N sound, P pause, R restart.
Buttons on screen do the same; clicking the world names what lies that way.

## Play

```sh
node serve.ts
# then open http://localhost:8080/
```

Static files only, no build step, no network requests. Add
`?shot=cover|coast|map|festival` to stage the screenshot scenes.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/*.js`:
  `world.js` the valley and road graph, `quests.js` the errand chain,
  `render.js` terrain and people, `hud.js` quest card and maps,
  `audio.js` synthesised sound, `main.js` state and input)
- `main.ts` — the hand-in program; `serve.ts` — local static server
- `screenshots/` — four real renders of play; `shots.json` — their staging
- `vendor/makefun-game.ts` — the competition kit's dossier builder, verbatim

MIT licensed; see `LICENSE`.
