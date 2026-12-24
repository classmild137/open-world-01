# open-world-01

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/classmild137/open-world-01/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/classmild137/open-world-01/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Emberfall Vale** — an open-world adventure across a whole vale you cross on foot and by buggy. Five districts with their own landmarks — Emberport's lighthouse and harbour, the Lantern Market arch, the singing Crystal Hollow, Pinewatch's watchtower among the pines, and the Sunspire Ruins — joined by lantern-lit roads round Lake Mirror. Follow the golden beacon through the six-quest chain of the Five Ember Seals: talk to Mira, gather sun shards, drive the crystal gate, light Pinewatch's cold lanterns, race the bell to the ruins, and wake the Sunspire under fireworks.

![Emberfall Vale](screenshots/1-cover.jpg)

## How to play

The demo traveller plays the quest chain the moment the page loads — no menus in the way. Press any key or click to take the road yourself.

- **W / S** walk · drive and reverse — **A / D** turn · steer
- **SHIFT** sprint (level 2) · turbo buggy (level 3) — **SPACE** jump · handbrake drift
- **E** talk, light lanterns, wake the beacon — **F** enter / leave the buggy
- **Mouse** drag to look around, wheel to zoom — **M** full vale map, **H** help, **N** sound

## The vale

- **A world, not a level**: ~3.7 km of meadows, forest, lake and roads; five named districts announce themselves as you arrive, each with its own ground, buildings and landmark on the horizon
- **On foot and by vehicle**: stroll, sprint and jump as the scarfed traveller, or hop in the teal buggy and drift the roads — traffic buggies, strolling neighbours with names and greetings, deer that bolt, birds overhead
- **Quest chain + progression**: six linked tasks with a beacon, minimap route and distance tracker; XP levels unlock sprint boots, a turbo buggy and the golden compass; 24 sun shards and coins reward detours
- **Living clock and weather**: a five-minute day turns dawn to dusk to starry night — lanterns, windows, crystals and the lighthouse beam light up, rain showers roll through
- **HUD**: quest tracker, compass strip, wallet/shards/level, speedometer and a circular minimap with roads, districts, route and markers; **M** opens the full parchment map
- Procedural WebAudio: pentatonic pad that follows the hour, pickup chimes, quest fanfares, footsteps and a puttering buggy engine

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Static files under `game/`, no build step, no network, no external assets — the vale, its people and its sound are all drawn and synthesized in code, split by job: `game/src/world.js` (districts, roads, scenery, quests), `sim.js` (traveller, buggy, traffic, wildlife, demo autopilot), `render.js` (perspective renderer, HUD, minimap, map), `audio.js` (WebAudio), `main.js` (input, loop, screenshot staging).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
