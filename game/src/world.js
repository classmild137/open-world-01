// Emberfall Vale — the world itself: six districts, the roads between them,
// every building, tree, crystal, lantern, shard and neighbour placed by hand
// and by seeded scatter. Pure data + tiny geometry helpers; sim.js moves
// things around in it and render.js draws it.

export const WORLD_R = 1850; // playable radius from the vale's heart

export const DISTRICTS = [
  { id: 'emberport', name: 'Emberport', x: -1050, y: 1050, r: 430, ground: '#c9a86a', blurb: 'harbour town of amber roofs' },
  { id: 'market', name: 'Lantern Market', x: 0, y: 250, r: 460, ground: '#b7a06e', blurb: 'a hundred stalls, a thousand lanterns' },
  { id: 'crystal', name: 'Crystal Hollow', x: 1150, y: -1050, r: 470, ground: '#8fa3b8', blurb: 'singing crystals in a blue hollow' },
  { id: 'pinewatch', name: 'Pinewatch', x: -1150, y: -950, r: 500, ground: '#6f9a5e', blurb: 'tall pines and the old watchtower' },
  { id: 'sunspire', name: 'Sunspire Ruins', x: 1150, y: 1050, r: 470, ground: '#d3b078', blurb: 'broken pillars under the great spire' },
  { id: 'lake', name: 'Lake Mirror', x: -300, y: -420, r: 380, ground: '#7fb6c9', blurb: 'still water, silver fish' },
];

// Roads are polylines of waypoints; traffic drives them and the map draws them.
export const ROADS = [
  [[-1050, 1050], [-620, 820], [-260, 560], [0, 250]],                 // Emberport -> Market
  [[0, 250], [420, -160], [820, -620], [1150, -1050]],                // Market -> Crystal Hollow
  [[0, 250], [-420, -180], [-820, -600], [-1150, -950]],              // Market -> Pinewatch
  [[0, 250], [430, 560], [820, 830], [1150, 1050]],                   // Market -> Sunspire
  [[-1150, -950], [-420, -1180], [420, -1180], [1150, -1050]],        // north road
  [[-1050, 1050], [-320, 1240], [430, 1240], [1150, 1050]],           // south road
  [[-1150, -950], [-1280, -60], [-1050, 1050]],                       // west road
  [[1150, -1050], [1320, 0], [1150, 1050]],                           // east road
];

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

export function distToRoads(x, y) {
  let best = 1e9;
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++)
      best = Math.min(best, distToSegment(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return best;
}

// Small deterministic RNG so every visit builds the same vale.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ROOFS = ['#b5523c', '#c96f3b', '#8c4a63', '#4f7d8c', '#a8642f', '#6b5b95'];
const WALLS = ['#f2e3c2', '#e8d3ac', '#f6ecd8', '#dfc9a8', '#eed9b8'];

// A building is an axis-aligned box: footprint w x d, height h, painted walls
// and roof, a door and lit windows on its south face.
function building(rng, x, y, w, d, h, kind = 'house') {
  return {
    kind, x, y, w, d, h,
    wall: WALLS[Math.floor(rng() * WALLS.length)],
    roof: ROOFS[Math.floor(rng() * ROOFS.length)],
    seed: rng() * 1000,
    solid: Math.max(w, d) * 0.52,
  };
}

export function buildWorld() {
  const rng = makeRng(20261224);
  const objects = [];   // everything solid or scenic, drawn far-to-near
  const shards = [];    // collectible sun shards
  const lanterns = [];  // Pinewatch quest lanterns (also scenic elsewhere)

  // --- Emberport: harbour rows around a plaza, lighthouse on the point ---
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rng() * 0.2;
    const r = 170 + rng() * 230;
    const x = -1050 + Math.cos(a) * r, y = 1050 + Math.sin(a) * r * 0.85;
    if (distToRoads(x, y) < 85) continue;
    objects.push(building(rng, x, y, 64 + rng() * 50, 58 + rng() * 44, 62 + rng() * 95));
  }
  objects.push({ kind: 'lighthouse', x: -1480, y: 1400, w: 70, d: 70, h: 330, solid: 44, seed: 7 });
  objects.push({ kind: 'dock', x: -1280, y: 1330, w: 300, d: 46, h: 10, solid: 0, seed: 3 });
  objects.push({ kind: 'boat', x: -1420, y: 1240, w: 90, d: 34, h: 46, solid: 0, seed: 5, hue: '#c96f3b' });
  objects.push({ kind: 'boat', x: -1210, y: 1460, w: 76, d: 30, h: 40, solid: 0, seed: 9, hue: '#4f7d8c' });
  objects.push({ kind: 'fountain', x: -1050, y: 1050, w: 90, d: 90, h: 44, solid: 52, seed: 1 });

  // --- Lantern Market: stalls in rings, lantern poles everywhere ---
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rng() * 0.25;
    const r = 150 + rng() * 250;
    const x = Math.cos(a) * r, y = 250 + Math.sin(a) * r * 0.85;
    if (distToRoads(x, y) < 80) continue;
    objects.push(building(rng, x, y, 56 + rng() * 42, 52 + rng() * 38, 54 + rng() * 80, 'stall'));
  }
  objects.push({ kind: 'arch', x: 0, y: 250, w: 190, d: 30, h: 150, solid: 0, seed: 2, label: 'LANTERN MARKET' });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    lanterns.push({ x: Math.cos(a) * 120, y: 250 + Math.sin(a) * 105, lit: true, scenic: true });
  }

  // --- Crystal Hollow: singing crystal clusters and a stone gate ---
  for (let i = 0; i < 30; i++) {
    const a = rng() * Math.PI * 2, r = 90 + rng() * 380;
    const x = 1150 + Math.cos(a) * r, y = -1050 + Math.sin(a) * r;
    if (distToRoads(x, y) < 70) continue;
    objects.push({ kind: 'crystal', x, y, w: 26 + rng() * 30, d: 26, h: 90 + rng() * 190, solid: 24, seed: rng() * 100 });
  }
  objects.push({ kind: 'arch', x: 1010, y: -880, w: 170, d: 30, h: 140, solid: 0, seed: 4, label: 'CRYSTAL HOLLOW' });

  // --- Pinewatch: cabins, watchtower, three cold quest lanterns ---
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2, r = 160 + rng() * 260;
    const x = -1150 + Math.cos(a) * r, y = -950 + Math.sin(a) * r;
    if (distToRoads(x, y) < 85) continue;
    objects.push(building(rng, x, y, 60 + rng() * 36, 54 + rng() * 30, 56 + rng() * 40, 'cabin'));
  }
  objects.push({ kind: 'tower', x: -1150, y: -950, w: 74, d: 74, h: 300, solid: 48, seed: 6, label: 'PINEWATCH' });
  lanterns.push({ x: -1330, y: -1120, lit: false, quest: true });
  lanterns.push({ x: -960, y: -1140, lit: false, quest: true });
  lanterns.push({ x: -1150, y: -720, lit: false, quest: true });

  // --- Sunspire Ruins: broken pillars around the great spire ---
  objects.push({ kind: 'spire', x: 1150, y: 1050, w: 96, d: 96, h: 460, solid: 60, seed: 8, label: 'SUNSPIRE' });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = 1150 + Math.cos(a) * 210, y = 1050 + Math.sin(a) * 210;
    if (distToRoads(x, y) < 70) continue;
    objects.push({ kind: 'pillar', x, y, w: 34, d: 34, h: 70 + rng() * 150, solid: 26, seed: rng() * 100 });
  }
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2, r = 280 + rng() * 190;
    objects.push({ kind: 'rock', x: 1150 + Math.cos(a) * r, y: 1050 + Math.sin(a) * r, w: 44 + rng() * 40, d: 40, h: 36 + rng() * 44, solid: 30, seed: rng() * 100 });
  }

  // --- Forest + meadow scatter over the whole vale ---
  for (let i = 0; i < 520; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * (WORLD_R - 60);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (distToRoads(x, y) < 62) continue;
    const lakeD = Math.hypot((x + 300) / 1.25, y + 420);
    if (lakeD < 330) continue;
    const inPine = Math.hypot(x + 1150, y + 950) < 560;
    const inCrystal = Math.hypot(x - 1150, y + 1050) < 500;
    if (inCrystal && rng() < 0.8) continue;
    if (!inPine && rng() < 0.45) continue; // meadows stay open
    const pine = inPine || rng() < 0.4;
    objects.push({
      kind: pine ? 'pine' : 'tree', x, y, w: 30, d: 30,
      h: (pine ? 120 : 92) + rng() * 70, solid: 15, seed: rng() * 100,
    });
  }
  for (let i = 0; i < 90; i++) { // meadow rocks and flower drifts (scenic)
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * (WORLD_R - 80);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (distToRoads(x, y) < 55) continue;
    objects.push({ kind: rng() < 0.5 ? 'rock' : 'flowers', x, y, w: 40, d: 30, h: 26 + rng() * 22, solid: 0, seed: rng() * 100 });
  }
  // Roadside lanterns along every road, so routes glow at dusk.
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 300);
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        lanterns.push({ x: ax + (bx - ax) * t + 46, y: ay + (by - ay) * t + 30, lit: true, scenic: true });
      }
    }

  // --- Windmills and sky docks: the Emberwind made visible. Windmills mark
  // the wind lanes between districts; sky docks are launch towers where a
  // glider climbs up and steps off into a thermal. ---
  for (const [x, y] of [[-520, 980], [620, 330], [-420, -980]])
    objects.push({ kind: 'windmill', x, y, w: 64, d: 64, h: 250, solid: 40, seed: x });
  for (const [x, y, label] of [[-920, 900, 'SKY DOCK'], [-360, 560, 'SKY DOCK'], [1320, 900, 'SKY DOCK']])
    objects.push({ kind: 'skydock', x, y, w: 58, d: 58, h: 210, solid: 36, seed: y, label });

  // --- Signposts at the junctions, edge mountains, the upgrade stall
  // and the Lake Mirror jetty: navigation you can read from the road. ---
  for (const [x, y, label] of [[-260, 560, 'EMBERPORT · MARKET'], [430, 560, 'SUNSPIRE →'],
      [-420, -180, 'PINEWATCH · LAKE'], [420, -160, 'CRYSTAL →'], [430, 1240, 'SOUTH ROAD'],
      [-420, -1180, 'NORTH ROAD']])
    objects.push({ kind: 'signpost', x: x + 58, y: y + 44, w: 14, d: 14, h: 96, solid: 12, seed: x, label });
  for (const [x, y, h] of [[-1700, -620, 430], [1700, -420, 460], [1680, 760, 400],
      [-1640, 260, 420], [620, -1720, 450], [-720, -1700, 420], [240, 1740, 390]])
    objects.push({ kind: 'mountain', x, y, w: 360, d: 360, h, solid: 130, seed: x * 0.01 });
  objects.push({ kind: 'upgradestall', x: 170, y: 190, w: 86, d: 64, h: 74, solid: 34, seed: 11, label: 'UPGRADES' });
  objects.push({ kind: 'jetty', x: -300, y: -150, w: 44, d: 120, h: 10, solid: 0, seed: 12, label: 'SAILBOAT · F' });

  // --- Sun shards: 24 collectibles at landmarks and along routes ---
  const shardSpots = [
    [-1050, 920], [-1240, 1180], [-820, 760], [-420, 640], [-90, 355], [140, 113],
    [-160, 86], [120, 337], [430, -140], [760, -560], [1020, -920], [1280, -1180],
    [-430, -160], [-760, -560], [-1010, -820], [-1300, -1040], [430, 580], [800, 820],
    [1010, 920], [1330, 1180], [-300, -120], [-560, -700], [60, -1180], [0, 1240],
  ];
  for (const [x, y] of shardSpots) shards.push({ x, y, taken: false, bob: rng() * 6.28 });

  return { objects, shards, lanterns };
}

// Neighbours with names, home districts and coat colours. They stroll their
// district, pause, and greet you when you pass.
export const NEIGHBOURS = [
  { name: 'Mira', home: [-920, 940], coat: '#c94f6d', hat: '#f2c14e', quest: true },
  { name: 'Tomas', home: [-1120, 980], coat: '#4f7d8c', hat: '#e8d3ac' },
  { name: 'Pell', home: [-980, 1180], coat: '#6b5b95', hat: '#c96f3b' },
  { name: 'Suki', home: [90, 190], coat: '#d9822b', hat: '#8c4a63' },
  { name: ' Bram'.trim(), home: [-110, 320], coat: '#5e8c4f', hat: '#f2e3c2' },
  { name: 'Ines', home: [180, 330], coat: '#b5523c', hat: '#4f7d8c' },
  { name: 'Odo', home: [1080, -980], coat: '#7fb6c9', hat: '#f2c14e' },
  { name: 'Wren', home: [-1080, -880], coat: '#3f6d4e', hat: '#d9822b' },
  { name: 'Halla', home: [1080, 1120], coat: '#a8642f', hat: '#f6ecd8' },
  { name: 'Fen', home: [-240, -300], coat: '#4a6fa5', hat: '#c94f6d' },
];

// The quest chain: "The Five Ember Seals". Each step names its target so the
// HUD, the minimap route and the beacon in the world all agree.
export const QUESTS = [
  { title: 'A Letter from Mira', task: 'Talk to Mira by the Emberport fountain', x: -920, y: 940, kind: 'talk', xp: 40, coins: 20 },
  { title: 'Shards for the Market', task: 'Gather 3 sun shards at Lantern Market', x: 0, y: 250, kind: 'shards', need: 3, xp: 60, coins: 35 },
  { title: 'The Singing Hollow', task: 'Drive through the Crystal Hollow gate', x: 1010, y: -880, kind: 'gate', xp: 80, coins: 45 },
  { title: 'Lanterns of Pinewatch', task: 'Light Pinewatch\'s 3 cold lanterns (E)', x: -1150, y: -950, kind: 'lanterns', need: 3, xp: 90, coins: 55 },
  { title: 'Race the Sun', task: 'Reach the Sunspire Ruins before the bell', x: 1150, y: 1050, kind: 'race', time: 75, xp: 110, coins: 70 },
  { title: 'Light the Sunspire', task: 'Wake the Sunspire beacon (E at its base)', x: 1150, y: 1130, kind: 'beacon', xp: 160, coins: 120 },
];

export const GREETINGS = [
  'Fine day for the vale road!', 'Mind the deer by Lake Mirror.',
  'The crystals sing when the wind turns.', 'Sun shards fetch a good price!',
  'Lanterns lit, roads safe. Mostly.', 'Have you seen the Sunspire at dusk?',
];
