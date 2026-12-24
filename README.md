# open-world-01

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/classmild137/open-world-01/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/classmild137/open-world-01/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Emberfall Vale — ride the Emberwind.** An open-world adventure across **6 districts** you cross three ways: on foot, by sail-rigged buggy, and gliding under the orange **Emberwing** through **12 sky rings** on 3 routes, lifted by **6 thermal updrafts** over the landmarks. A **6-quest chain** (the Five Ember Seals) runs beside **9 side contracts** — deliveries, a crystal courier run, ring runs, a Sunspire pilgrimage — and **8 discoverable landmarks**, 24 sun shards, 10 named neighbours, traffic, deer and a living day/night clock with weather.

![Emberfall Vale — gliding a sky ring toward the Sunspire](screenshots/1-cover.jpg)

## How to play

The demo traveller plays the quest chain the moment the page loads — no menus in the way. Press any key or click to take the road yourself.

- **W / S** walk · drive and reverse — **A / D** turn · steer · bank the wing
- **G** unfurl the Emberwing and glide (ride thermals to climb, thread sky rings) · raise the buggy's sail for a wind boost
- **SHIFT** sprint (level 2) · turbo buggy (level 3) · dive while gliding — **SPACE** jump · handbrake drift
- **E** talk, light lanterns, wake the beacon — **F** enter / leave the buggy
- **Mouse** drag to look around, wheel to zoom — **M** full vale map, **H** help, **N** sound

## The vale

- **6 districts, one world**: Emberport's lighthouse and harbour, the Lantern Market arch, the singing Crystal Hollow, Pinewatch's watchtower, the Sunspire Ruins and Lake Mirror — each announces itself as you arrive, joined by 8 lantern-lit roads, 3 windmills and 3 sky docks
- **Three ways to cross it**: stroll, sprint and jump as the scarfed traveller; hop in the teal buggy, raise its sail and drift past traffic; or press **G** and glide — wind stamina, thermal lift, 12 rings paying coins and XP
- **Depth that tracks**: 6 main quests + 9 contracts in parallel, 8 landmark discoveries, XP levels unlocking sprint boots, turbo, the golden compass and Emberwing mastery; quest + contract trackers, golden route chevrons on the ground, compass strip, circular minimap (roads, rings, landmarks, contract pin, route) and a full parchment map on **M**
- **Living world**: a five-minute day turns dawn to dusk to starry night — lanterns, windows, crystals and the lighthouse beam light up, rain showers roll through, neighbours greet you by name, deer bolt, birds circle
- Procedural WebAudio: pentatonic pad that follows the hour, pickup chimes, quest fanfares, footsteps and a puttering buggy engine

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Static files under `game/`, no build step, no network, no external assets — the vale, its people and its sound are all drawn and synthesized in code, split by job: `game/src/world.js` (districts, roads, scenery, quests), `emberwind-sky-sail.js` (glide physics, sky rings, thermals), `contracts-and-discoveries.js` (9 contracts, 8 landmarks), `sim.js` (traveller, buggy, traffic, wildlife, demo autopilot), `render.js` (perspective renderer, HUD, minimap, map), `audio.js` (WebAudio), `main.js` (input, loop, screenshot staging).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
