# open-world-01

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/classmild137/open-world-01/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/classmild137/open-world-01/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Emberfall Vale — glide, sail, race, with a fox named Ember.** An open-world adventure across **6 districts** you cross **four ways**: on foot with Ember the fox at your heel (she rides in the buggy and the boat, and digs up **6 buried ember caches**), by sail-rigged buggy in the **8-gate Grand Tour** checkpoint race, gliding under the feathered **Emberwing** through **12 sky rings** on 3 routes lifted by **6 thermals**, and sailing the Lake Mirror boat through the **5-lantern Regatta**. A **6-quest chain** (the Five Ember Seals) runs beside **9 side contracts**, **8 discoverable landmarks**, **4 market upgrades** to buy with your coins, 24 sun shards, 10 named neighbours, traffic, deer, sheep and a living day/night clock with weather.

![Emberfall Vale — gliding over Lake Mirror toward Lantern Market](screenshots/1-cover.jpg)

## How to play

The demo traveller plays the quest chain the moment the page loads — no menus in the way. Press any key or click to take the road yourself. Ember follows wherever you go.

- **W / S** walk · drive · trim the sail — **A / D** turn · steer · bank the wing
- **G** unfurl the Emberwing and glide (ride thermals, thread sky rings) · raise the buggy's sail
- **F** enter / leave the buggy · cast off / come ashore in the sailboat at the Lake Mirror jetty
- **E** talk, light lanterns, wake the beacon, buy upgrades at the market stall
- **SHIFT** sprint · turbo · dive — **SPACE** jump · handbrake drift
- **Mouse** drag to look around, wheel to zoom — **M** full vale map, **H** help, **N** sound

## The vale

- **6 districts, one world**: Emberport's lighthouse and harbour, the Lantern Market arch, the singing Crystal Hollow, Pinewatch's watchtower, the Sunspire Ruins and Lake Mirror — joined by 8 lantern-lit roads with signposts, a river, crop fields, snow-capped edge mountains, 3 windmills, 3 sky docks and a drifting balloon
- **Four ways to cross it**: stroll and sprint with Ember trotting beside you; hop in the teal buggy (Ember rides shotgun), raise its sail and race the Grand Tour's 8 chequered gates against par; press **G** and glide the ring routes; or cast off in the sailboat and light the regatta lanterns
- **Depth that tracks**: 6 main quests + 9 contracts in parallel, 8 landmark discoveries, 6 fox caches, 5 regatta lanterns, a timed Grand Tour with a best lap, 4 coin-bought upgrades (wing, turbo, boots, Ember's bell), XP levels, quest + contract trackers, golden route chevrons, compass strip, circular minimap and a full map on **M** showing gates, boat, caches and rings
- **Living world**: a five-minute day turns dawn to dusk to starry night — lanterns, windows, crystals and the lighthouse beam light up, rain showers roll through, neighbours greet you by name, deer bolt, sheep graze, birds circle
- Procedural WebAudio: pentatonic pad that follows the hour, pickup chimes, quest fanfares, footsteps and a puttering buggy engine

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Static files under `game/`, no build step, no network, no external assets — the vale, its fox and its sound are all drawn and synthesized in code, split by job: `game/src/world.js` (districts, roads, scenery, quests), `emberwind-sky-sail.js` (glide physics, sky rings, thermals), `companion-fox-and-ember-caches.js` (Ember, caches, sheep), `sailboat-lantern-regatta.js` (sailing, lanterns), `buggy-checkpoint-grand-tour.js` (8-gate race), `market-upgrades-and-ember-economy.js` (upgrade stall), `contracts-and-discoveries.js` (9 contracts, 8 landmarks), `sim.js` (traveller, buggy, traffic, wildlife, demo autopilot), `render.js` (perspective renderer, HUD, minimap, map), `audio.js` (WebAudio), `main.js` (input, loop, screenshot staging).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
