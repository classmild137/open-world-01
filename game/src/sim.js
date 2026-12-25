// Emberfall Vale — simulation: the traveller on foot, the buggy, neighbours
// strolling their districts, traffic on the roads, deer in the meadows, the
// quest chain, progression, weather and the demo autopilot that plays until
// a human touches a key.

import { buildWorld, DISTRICTS, NEIGHBOURS, QUESTS, GREETINGS, ROADS, WORLD_R, makeRng } from './world.js';
import { SKY_RINGS, THERMALS, GLIDE, stepGlide, ringsThreaded } from './emberwind-sky-sail.js';
import { CONTRACTS, LANDMARKS, contractSatisfied, undiscoveredLandmark } from './contracts-and-discoveries.js';
import { EMBER_CACHES, makeFoxCompanion, stepFoxCompanion, foxSmellsCache, makeSheepFlock, stepSheepFlock } from './companion-fox-and-ember-caches.js';
import { REGATTA_LANTERNS, makeSailboat, stepSailboat, lanternsLitByHull, JETTY } from './sailboat-lantern-regatta.js';
import { CHECKPOINT_GATES, GRAND_TOUR_PAR, makeGrandTour, stepGrandTour, formatRaceTime } from './buggy-checkpoint-grand-tour.js';
import { UPGRADE_STALL, UPGRADES, nextUpgrade, tryBuyUpgrade } from './market-upgrades-and-ember-economy.js';
import * as sfx from './audio.js';

export { SKY_RINGS, THERMALS, CONTRACTS, LANDMARKS, EMBER_CACHES, REGATTA_LANTERNS, CHECKPOINT_GATES, UPGRADES, UPGRADE_STALL, JETTY, formatRaceTime };

export const S = {
  time: 0, dayT: 0.34, raining: false, rainT: 90,
  demo: true, mapOpen: false, helpOpen: false, won: false, winT: 0,
  quest: 0, questProgress: 0, raceT: 0, shards: 0, coins: 0, xp: 0, level: 1,
  toast: '', toastT: 0, banner: '', bannerT: 0, district: '',
  player: { x: -960, y: 1010, angle: -0.7, speed: 0, z: 0, vz: 0, walkPhase: 0, moving: false },
  buggy: { x: -880, y: 1085, angle: -0.5, speed: 0, steer: 0 },
  driving: false,
  cam: { yaw: -0.7, pitch: 0.32, dist: 330 },
  world: buildWorld(),
  neighbours: [], traffic: [], deer: [], birds: [], particles: [], fireworks: [],
  greeting: '', greetingT: 0, stepT: 0,
  // Emberwind sky-sail + contracts + discoveries (v2 systems).
  gliding: false, sailUp: false, windStamina: 100, inThermal: false,
  ringsClaimed: new Set(), contract: 0, contractsDone: 0,
  landmarksFound: new Set(), justLanded: false,
  // v3 systems: fox companion + caches, sailboat regatta, grand tour
  // checkpoint race, market upgrades, sheep and the vale balloon.
  fox: makeFoxCompanion(-1010, 1050), cachesDug: new Set(),
  boat: makeSailboat(), sailing: false, lanternsLit: new Set(),
  tour: makeGrandTour(), upgrades: new Set(),
  sheep: [], balloon: { angle: 0.6, x: 0, y: 0, z: 620 },
};

const rng = makeRng(777);
for (const n of NEIGHBOURS)
  S.neighbours.push({ ...n, x: n.home[0], y: n.home[1], angle: rng() * 6.28, tx: n.home[0], ty: n.home[1], wait: rng() * 3, walkPhase: rng() * 6 });
// Traffic buggies loop the road network, each on its own road, both ways.
const TRAFFIC_COLOURS = ['#c94f6d', '#4f7d8c', '#d9822b', '#5e8c4f', '#6b5b95', '#b5523c'];
for (let i = 0; i < 7; i++) {
  const road = ROADS[i % ROADS.length];
  S.traffic.push({ road, seg: 0, t: rng(), dir: i % 2 ? 1 : -1, speed: 150 + rng() * 70, colour: TRAFFIC_COLOURS[i % 6], x: 0, y: 0, angle: 0 });
}
for (let i = 0; i < 9; i++) {
  const a = rng() * 6.28, r = 500 + rng() * 1100;
  S.deer.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, angle: rng() * 6.28, tx: 0, ty: 0, wait: rng() * 4, phase: rng() * 6, flee: 0 });
  S.deer[i].tx = S.deer[i].x; S.deer[i].ty = S.deer[i].y;
}
for (let i = 0; i < 14; i++)
  S.birds.push({ x: (rng() - 0.5) * 3000, y: (rng() - 0.5) * 3000, z: 400 + rng() * 180, angle: rng() * 6.28, speed: 60 + rng() * 50, phase: rng() * 6 });
S.sheep = makeSheepFlock(rng);

export function questTarget() {
  const q = QUESTS[S.quest];
  if (!q) return null;
  if (q.kind === 'lanterns') {
    const cold = S.world.lanterns.filter((l) => l.quest && !l.lit);
    if (cold.length) return { x: cold[0].x, y: cold[0].y, label: q.title };
  }
  if (q.kind === 'shards') {
    const near = S.world.shards.filter((s) => !s.taken && Math.hypot(s.x, s.y - 250) < 560)
      .sort((a, b) => Math.hypot(a.x - S.player.x, a.y - S.player.y) - Math.hypot(b.x - S.player.x, b.y - S.player.y));
    if (near.length) return { x: near[0].x, y: near[0].y, label: q.title };
  }
  return { x: q.x, y: q.y, label: q.title };
}

function toast(msg, dur = 4) { S.toast = msg; S.toastT = dur; }

function gainXp(amount) {
  S.xp += amount;
  const need = S.level * 100;
  if (S.xp >= need) {
    S.xp -= need; S.level++;
    const unlock = { 2: 'Sprint boots — hold SHIFT to run faster', 3: 'Turbo buggy — hold SHIFT while driving', 4: 'Golden compass — route line on the minimap', 5: 'Emberwing master of the vale' }[S.level];
    toast(`Level ${S.level}!${unlock ? ' ' + unlock : ''}`, 6);
    sfx.sfxLevelUp();
    burst(S.player.x, S.player.y, 60, '#f2c14e', 26);
  }
}

export function burst(x, y, z, colour, n = 16) {
  for (let i = 0; i < n; i++)
    S.particles.push({ x, y, z, vx: (rng() - 0.5) * 160, vy: (rng() - 0.5) * 160, vz: 60 + rng() * 130, life: 0.7 + rng() * 0.6, colour });
}

function completeQuest() {
  const q = QUESTS[S.quest];
  S.coins += q.coins;
  gainXp(q.xp);
  sfx.sfxQuestDone(); sfx.sfxCoin();
  burst(S.player.x, S.player.y, 70, '#7fe0a8', 30);
  S.quest++; S.questProgress = 0;
  if (S.quest >= QUESTS.length) {
    S.won = true; S.winT = 0;
    sfx.sfxWin();
    toast('The Sunspire burns bright — Emberfall Vale is yours to roam!', 9);
  } else {
    const next = QUESTS[S.quest];
    toast(`Quest complete: ${q.title}  (+${q.coins} coins)   Next: ${next.title}`, 6);
    if (next.kind === 'race') S.raceT = next.time;
  }
}

// E key / demo: talk, light lanterns, wake the beacon.
export function interact() {
  const p = S.player, q = QUESTS[S.quest];
  if (S.driving) return;
  if (q && q.kind === 'talk' && Math.hypot(p.x - q.x, p.y - q.y) < 95) {
    S.greeting = 'Mira: "The five Ember Seals are fading, traveller. Gather shards, light lanterns, wake the Sunspire!"';
    S.greetingT = 7;
    completeQuest();
    return;
  }
  for (const l of S.world.lanterns)
    if (l.quest && !l.lit && Math.hypot(p.x - l.x, p.y - l.y) < 80) {
      l.lit = true;
      sfx.sfxLantern();
      burst(l.x, l.y, 80, '#ffb84e', 22);
      if (q && q.kind === 'lanterns') {
        S.questProgress++;
        toast(`Lantern lit (${S.questProgress}/3)`, 3.5);
        if (S.questProgress >= 3) completeQuest();
      }
      return;
    }
  if (q && q.kind === 'beacon' && Math.hypot(p.x - q.x, p.y - q.y) < 130) {
    completeQuest();
    for (let i = 0; i < 5; i++) launchFirework();
    return;
  }
  if (!S.demo && Math.hypot(p.x - UPGRADE_STALL.x, p.y - UPGRADE_STALL.y) < 135) {
    const res = tryBuyUpgrade(S.upgrades, S.coins);
    if (res.ok) {
      S.coins -= res.upgrade.cost;
      S.upgrades.add(res.upgrade.id);
      sfx.sfxLevelUp(); sfx.sfxCoin();
      burst(UPGRADE_STALL.x, UPGRADE_STALL.y, 90, '#7fe0a8', 28);
      const next = nextUpgrade(S.upgrades);
      toast(`${res.upgrade.name} fitted — ${res.upgrade.blurb}!${next ? ` Next: ${next.name} (${next.cost} coins)` : ' Stall sold out — fully upgraded!'}`, 6);
    } else if (res.reason === 'too-poor') {
      toast(`${res.upgrade.name}: ${res.upgrade.cost} coins — ${res.upgrade.blurb}. You have ${S.coins}.`, 5);
    } else toast('Fully upgraded, traveller. The vale is yours.', 4);
    return;
  }
  // Otherwise greet the nearest neighbour.
  for (const n of S.neighbours)
    if (Math.hypot(p.x - n.x, p.y - n.y) < 85) {
      S.greeting = `${n.name}: "${GREETINGS[Math.floor(rng() * GREETINGS.length)]}"`;
      S.greetingT = 4.5;
      S.coins += 1; sfx.sfxCoin();
      return;
    }
}

export function toggleVehicle() {
  const p = S.player, b = S.buggy;
  if (S.sailing) {
    S.sailing = false;
    p.x = JETTY.x; p.y = JETTY.y + 26; p.angle = 1.57;
    toast('Ashore at the jetty. F to cast off again.', 3);
  } else if (!S.driving && Math.hypot(p.x - S.boat.x, p.y - S.boat.y) < 125) {
    S.sailing = true;
    sfx.sfxSplash(); sfx.sfxHorn();
    toast('Sailing Lake Mirror — W/S trim sail, A/D steer. Light the 5 regatta lanterns!', 4.5);
  } else if (S.driving) {
    S.driving = false;
    p.x = b.x + Math.cos(b.angle + 1.57) * 46;
    p.y = b.y + Math.sin(b.angle + 1.57) * 46;
    p.angle = b.angle;
    toast('On foot. F to drive again.', 2.5);
  } else if (Math.hypot(p.x - b.x, p.y - b.y) < 95) {
    S.driving = true;
    sfx.sfxHorn();
    toast('Driving the vale buggy — W/S throttle, A/D steer, SPACE handbrake.', 3.5);
  }
}

// G key: unfurl / furl the Emberwing on foot; raise / lower the buggy sail.
export function toggleGlide() {
  const p = S.player;
  if (S.sailing) { toast('Hands on the tiller — F to come ashore first.', 2.6); return; }
  if (S.driving) {
    S.sailUp = !S.sailUp;
    toast(S.sailUp ? 'Sail up — the Emberwind pushes the buggy. Steering runs loose!' : 'Sail furled.', 3);
    return;
  }
  if (S.gliding) {
    S.gliding = false;
    toast('Wing furled — dropping in!', 2.2);
  } else {
    S.gliding = true;
    p.z = Math.max(p.z, GLIDE.launchZ);
    p.vz = 0;
    toast('Emberwing open! A/D steer · SHIFT dive · ride a thermal to climb · G to land', 4.5);
    burst(p.x, p.y, p.z, '#ffb84e', 18);
  }
}

export function contractTarget() {
  const c = CONTRACTS[S.contract];
  return c ? { x: c.x, y: c.y, label: c.title } : null;
}

function checkContractsAndDiscoveries() {
  const p = S.player;
  const c = CONTRACTS[S.contract];
  if (c && contractSatisfied(c, {
    x: p.x, y: p.y, driving: S.driving, gliding: S.gliding,
    rings: S.ringsClaimed.size, justLanded: S.justLanded,
  })) {
    S.coins += c.coins; S.contractsDone++; S.contract++;
    gainXp(c.xp);
    sfx.sfxQuestDone();
    burst(p.x, p.y, 80, '#7fd4e0', 26);
    const next = CONTRACTS[S.contract];
    toast(`Contract done: ${c.title} (+${c.coins} coins)${next ? '  Next: ' + next.title : '  All 9 contracts complete!'}`, 6);
  }
  const found = undiscoveredLandmark(p.x, p.y, S.landmarksFound);
  if (found >= 0) {
    S.landmarksFound.add(found);
    const lm = LANDMARKS[found];
    gainXp(20);
    burst(p.x, p.y, 90, '#ffe9b8', 22);
    toast(`Discovered: ${lm.name} (${S.landmarksFound.size}/8) — ${lm.note}`, 5);
  }
}

function launchFirework() {
  S.fireworks.push({ x: 1150 + (rng() - 0.5) * 500, y: 1050 + (rng() - 0.5) * 500, z: 0, vz: 340 + rng() * 120, hue: rng() * 360, burst: false, life: 0 });
}

function collide(x, y, radius) {
  // Push out of solid scenery; returns corrected position.
  for (const o of S.world.objects) {
    if (!o.solid) continue;
    const dx = x - o.x, dy = y - o.y;
    const d = Math.hypot(dx, dy), min = o.solid + radius;
    if (d > 0.01 && d < min) { x = o.x + (dx / d) * min; y = o.y + (dy / d) * min; }
  }
  const dc = Math.hypot(x, y);
  if (dc > WORLD_R) { x *= WORLD_R / dc; y *= WORLD_R / dc; }
  return [x, y];
}

function inLake(x, y) { return Math.hypot((x + 300) / 1.25, y + 420) < 300; }

const keys = {};
export function setKey(code, down) { keys[code] = down; }
export function key(code) { return !!keys[code]; }

// Demo autopilot: walk to Mira, fetch the buggy for long legs, drive the
// roads' general direction, hop out and interact. It plays the real quest
// chain, so attract mode shows genuine gameplay.
function demoInput(dt) {
  if (S.staged) // screenshot staging: cruise straight or stand, world stays alive
    return { fwd: S.driving ? 1 : 0, turn: 0, sprint: false, interact: false, vehicle: false };
  // Stuck detection: if the autopilot barely moved for 2.5s, swing wide.
  demoStuckT += dt;
  if (demoStuckT > 2.5) {
    if (Math.hypot(S.player.x - demoLastX, S.player.y - demoLastY) < 55 && demoEscapeT <= 0) {
      demoEscapeT = 1.1; demoEscapeDir = -demoEscapeDir;
    }
    demoStuckT = 0; demoLastX = S.player.x; demoLastY = S.player.y;
  }
  if (demoEscapeT > 0) {
    demoEscapeT -= dt;
    return { fwd: S.driving ? -0.85 : 1, turn: demoEscapeDir, sprint: false, interact: false, vehicle: false };
  }
  const target = questTarget();
  const input = { fwd: 0, turn: 0, sprint: false, interact: false, vehicle: false };
  if (!target) { // free roam between landmarks after the win
    const spots = DISTRICTS;
    const spot = spots[((Math.floor(S.time / 26) % spots.length) + spots.length) % spots.length];
    return steerToward(spot.x, spot.y, input);
  }
  const p = S.player, b = S.buggy;
  const distT = Math.hypot(target.x - p.x, target.y - p.y);
  const q = QUESTS[S.quest];
  if (!S.driving && distT > 420 && Math.hypot(b.x - p.x, b.y - p.y) > 70)
    return steerToward(b.x, b.y, input);           // go fetch the buggy
  if (!S.driving && distT > 420) { input.vehicle = true; return input; }
  if (S.driving && distT < 215 && q.kind !== 'gate' && q.kind !== 'race') { input.vehicle = true; return input; }
  if (!S.driving && distT < 78) { input.interact = true; return input; }
  // No-progress watchdog: if the target is not getting closer, swing wide
  // and re-route along the roads.
  demoProgressT += dt;
  if (demoProgressT > 6) {
    if (distT > demoBestDist - 40 && demoEscapeT <= 0) {
      demoEscapeT = 1.3; demoEscapeDir = -demoEscapeDir; demoPathKey = '';
    }
    demoBestDist = distT; demoProgressT = 0;
  }
  if (distT > 200) {
    const wp = demoWaypoint(target);
    return steerToward(wp.x, wp.y, input);
  }
  return steerToward(target.x, target.y, input);
}

// Road-graph navigation for the autopilot: nodes are road waypoints, edges
// run along roads, Dijkstra finds the route; the demo then drives waypoint
// to waypoint and only cuts cross-country for the final approach.
const ROAD_NODES = [];
const ROAD_EDGES = new Map();
{
  const key = (x, y) => `${x},${y}`;
  const nodeId = (x, y) => {
    const k = key(x, y);
    let id = ROAD_NODES.findIndex((n) => n.k === k);
    if (id < 0) { id = ROAD_NODES.length; ROAD_NODES.push({ x, y, k }); ROAD_EDGES.set(id, []); }
    return id;
  };
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++) {
      const a = nodeId(road[i][0], road[i][1]);
      const b = nodeId(road[i + 1][0], road[i + 1][1]);
      const w = Math.hypot(road[i][0] - road[i + 1][0], road[i][1] - road[i + 1][1]);
      ROAD_EDGES.get(a).push([b, w]);
      ROAD_EDGES.get(b).push([a, w]);
    }
}
function nearestNode(x, y) {
  let best = 0, bd = 1e18;
  ROAD_NODES.forEach((n, i) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = i; } });
  return best;
}
function roadRoute(fromX, fromY, toX, toY) {
  const start = nearestNode(fromX, fromY), goal = nearestNode(toX, toY);
  const dist = new Array(ROAD_NODES.length).fill(Infinity);
  const prev = new Array(ROAD_NODES.length).fill(-1);
  dist[start] = 0;
  const open = [start];
  while (open.length) {
    open.sort((a, b) => dist[a] - dist[b]);
    const u = open.shift();
    if (u === goal) break;
    for (const [v, w] of ROAD_EDGES.get(u))
      if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; open.push(v); }
  }
  const path = [];
  for (let u = goal; u !== -1; u = prev[u]) path.unshift(ROAD_NODES[u]);
  return path;
}
let demoPath = [], demoPathKey = '';
function demoWaypoint(target) {
  const key = `${Math.round(target.x)},${Math.round(target.y)},${S.quest}`;
  if (key !== demoPathKey) {
    demoPathKey = key;
    demoPath = roadRoute(S.player.x, S.player.y, target.x, target.y);
  }
  while (demoPath.length && Math.hypot(demoPath[0].x - S.player.x, demoPath[0].y - S.player.y) < 110)
    demoPath.shift();
  return demoPath[0] || target;
}

function steerToward(tx, ty, input) {
  const me = S.driving ? S.buggy : S.player;
  const want = Math.atan2(ty - me.y, tx - me.x);
  let diff = want - me.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  input.turn = Math.max(-1, Math.min(1, diff * 2.2));
  input.fwd = Math.abs(diff) > 2.4 ? -0.6 : 1;
  // Steer around solid scenery looming ahead (trees, cabins, pillars).
  const probe = S.driving ? 150 : 85;
  const px = me.x + Math.cos(me.angle) * probe, py = me.y + Math.sin(me.angle) * probe;
  for (const o of S.world.objects) {
    if (!o.solid) continue;
    const d = Math.hypot(px - o.x, py - o.y);
    if (d < o.solid + 46) {
      const side = Math.sign((o.x - me.x) * Math.sin(me.angle) - (o.y - me.y) * Math.cos(me.angle)) || 1;
      input.turn = Math.max(-1, Math.min(1, input.turn - side * 1.1));
      if (S.driving) input.fwd = Math.min(input.fwd, 0.55);
      break;
    }
  }
  input.sprint = S.driving;
  return input;
}

let interactCooldown = 0, vehicleCooldown = 0;
let demoStuckT = 0, demoLastX = 0, demoLastY = 0, demoEscapeT = 0, demoEscapeDir = 1;
let demoProgressT = 0, demoBestDist = 1e9;

export function update(dt) {
  S.time += dt;
  S.dayT = (S.dayT + dt / 300) % 1;               // a vale day lasts 5 minutes
  S.rainT -= dt;
  if (S.rainT <= 0) { S.raining = !S.raining; S.rainT = S.raining ? 35 : 110; if (S.raining) toast('A shower rolls over the vale…', 3); }
  if (S.toastT > 0) S.toastT -= dt;
  if (S.bannerT > 0) S.bannerT -= dt;
  if (S.greetingT > 0) S.greetingT -= dt;
  interactCooldown -= dt; vehicleCooldown -= dt;

  // --- gather input (human or demo) ---
  let input;
  if (S.demo) input = demoInput(dt);
  else input = {
    fwd: (key('KeyW') || key('ArrowUp') ? 1 : 0) - (key('KeyS') || key('ArrowDown') ? 1 : 0),
    turn: (key('KeyD') || key('ArrowRight') ? 1 : 0) - (key('KeyA') || key('ArrowLeft') ? 1 : 0),
    strafe: (key('KeyE') ? 0 : 0),
    sprint: key('ShiftLeft') || key('ShiftRight'),
    jump: key('Space'),
  };
  if (input.interact && interactCooldown <= 0) { interact(); interactCooldown = 1.2; }
  if (input.vehicle && vehicleCooldown <= 0) { toggleVehicle(); vehicleCooldown = 1.2; }

  const p = S.player, b = S.buggy;
  if (!S.staged) { // screenshot staging freezes the cast, world stays alive
  if (S.sailing) {
    // Sailboat: trim and steer on Lake Mirror, lanterns light as you pass.
    const turn = S.demo ? input.turn
      : (key('KeyD') || key('ArrowRight') ? 1 : 0) - (key('KeyA') || key('ArrowLeft') ? 1 : 0);
    stepSailboat(S.boat, { fwd: input.fwd, turn }, dt);
    p.x = S.boat.x; p.y = S.boat.y; p.angle = S.boat.angle; p.moving = S.boat.speed > 20;
    if (S.boat.speed > 120 && rng() < 0.5)
      S.particles.push({ x: S.boat.x - Math.cos(S.boat.angle) * 46, y: S.boat.y - Math.sin(S.boat.angle) * 46, z: 6, vx: 0, vy: 0, vz: 14, life: 0.7, colour: '#dff2f8' });
    for (const i of lanternsLitByHull(S.boat, S.lanternsLit)) {
      S.lanternsLit.add(i);
      S.coins += 20; gainXp(25);
      sfx.sfxLantern(); sfx.sfxCoin();
      burst(REGATTA_LANTERNS[i].x, REGATTA_LANTERNS[i].y, 46, '#ffb84e', 26);
      toast(S.lanternsLit.size >= 5
        ? 'Lantern Regatta complete — Lake Mirror glows! +60 bonus coins'
        : `Regatta lantern lit (${S.lanternsLit.size}/5) +20 coins`, 4.5);
      if (S.lanternsLit.size >= 5) S.coins += 60;
    }
  } else if (S.driving) {
    // Buggy physics: throttle, steering that tightens with speed, handbrake drift.
    const turbo = S.level >= 3 && input.sprint;
    const maxSpeed = (turbo ? 620 : 460) + (S.sailUp ? 150 : 0) + (S.upgrades.has('turbo2') ? 95 : 0);
    b.speed += input.fwd * (input.fwd > 0 ? 340 : 420) * dt;
    if (S.sailUp && input.fwd > 0) b.speed += 130 * dt; // Emberwind in the sail
    b.speed -= b.speed * (input.fwd === 0 ? 0.9 : 0.22) * dt;
    if (!S.demo && key('Space')) b.speed -= b.speed * 2.4 * dt;
    b.speed = Math.max(-170, Math.min(maxSpeed, b.speed));
    const grip = Math.min(1, Math.abs(b.speed) / 220);
    b.angle += input.turn * (S.sailUp ? 1.25 : 1.85) * grip * dt * Math.sign(b.speed || 1);
    b.steer = input.turn;
    let nx = b.x + Math.cos(b.angle) * b.speed * dt;
    let ny = b.y + Math.sin(b.angle) * b.speed * dt;
    if (inLake(nx, ny)) { b.speed *= 0.985; if (Math.abs(b.speed) > 60 && rng() < 0.3) sfx.sfxSplash(); }
    const [cx, cy] = collide(nx, ny, 30);
    if (Math.hypot(cx - nx, cy - ny) > 6 && Math.abs(b.speed) > 190) { sfx.sfxBump(); burst(cx, cy, 30, '#ffd98a', 8); }
    if (Math.hypot(cx - nx, cy - ny) > 2) b.speed *= 0.55;
    b.x = cx; b.y = cy;
    p.x = b.x; p.y = b.y; p.angle = b.angle; p.moving = Math.abs(b.speed) > 8;
    if (Math.abs(b.speed) > 300 && rng() < 0.55)
      S.particles.push({ x: b.x - Math.cos(b.angle) * 44, y: b.y - Math.sin(b.angle) * 44, z: 12, vx: -Math.cos(b.angle) * 60, vy: -Math.sin(b.angle) * 60, vz: 34, life: 0.55, colour: '#d9c48f' });
    if (turbo && Math.abs(b.speed) > 380 && rng() < 0.6)
      S.particles.push({ x: b.x - Math.cos(b.angle) * 40, y: b.y - Math.sin(b.angle) * 40, z: 16, vx: -Math.cos(b.angle) * 90, vy: -Math.sin(b.angle) * 90, vz: 26, life: 0.4, colour: '#ffb84e' });
  } else if (S.gliding) {
    // Emberwing glide: steer with A/D, SHIFT dives for speed, thermals lift.
    const turn = S.demo ? input.turn
      : (key('KeyD') || key('ArrowRight') ? 1 : 0) - (key('KeyA') || key('ArrowLeft') ? 1 : 0);
    const ev = stepGlide(p, { turn, sprint: !!input.sprint }, dt, S.windStamina);
    S.windStamina = ev.stamina;
    if (S.upgrades.has('wing2') && !ev.inThermal) S.windStamina = Math.min(100, S.windStamina + dt * 3.5);
    S.inThermal = ev.inThermal;
    p.moving = true;
    p.walkPhase += dt * 4;
    const [cx, cy] = collide(p.x, p.y, 18);
    p.x = cx; p.y = cy;
    if (rng() < 0.18)
      S.particles.push({ x: p.x, y: p.y, z: p.z - 14, vx: -Math.cos(p.angle) * 60, vy: -Math.sin(p.angle) * 60, vz: -12, life: 0.45, colour: '#ffd98a' });
    for (const i of ringsThreaded(p, S.ringsClaimed)) {
      S.ringsClaimed.add(i);
      S.coins += 25;
      gainXp(30);
      sfx.sfxQuestDone();
      burst(SKY_RINGS[i].x, SKY_RINGS[i].y, SKY_RINGS[i].z, '#ffd94e', 30);
      toast(`Sky ring ${S.ringsClaimed.size}/12 — ${SKY_RINGS[i].route}! +25 coins`, 4);
    }
    if (ev.landed) {
      S.gliding = false; S.inThermal = false; S.justLanded = true;
      burst(p.x, p.y, 24, '#e8d9ae', 14);
      toast('Touchdown. G to fly again — thermals over landmarks lift you.', 3.5);
    }
  } else {
    // On foot: camera-relative WASD, sprint, jump, swim-slow in the lake.
    S.windStamina = Math.min(100, S.windStamina + GLIDE.staminaRefill * dt);
    const run = (input.sprint ? (S.level >= 2 ? 330 : 265) : 185) + (S.upgrades.has('boots') ? 45 : 0);
    let mx = 0, my = 0;
    if (S.demo) {
      p.angle += input.turn * 3.4 * dt;
      mx = Math.cos(p.angle) * input.fwd; my = Math.sin(p.angle) * input.fwd;
    } else {
      const fwdA = S.cam.yaw;
      const f = input.fwd, s = (key('KeyD') || key('ArrowRight') ? 1 : 0) - (key('KeyA') || key('ArrowLeft') ? 1 : 0);
      // A/D turn the traveller (and camera follows); W walks where they face.
      p.angle += s * 2.6 * dt;
      mx = Math.cos(p.angle) * f; my = Math.sin(p.angle) * f;
      void fwdA;
    }
    const mag = Math.hypot(mx, my);
    p.moving = mag > 0.05;
    if (p.moving) {
      const wade = inLake(p.x, p.y) ? 0.45 : 1;
      let nx = p.x + (mx / (mag || 1)) * run * wade * dt;
      let ny = p.y + (my / (mag || 1)) * run * wade * dt;
      [nx, ny] = collide(nx, ny, 18);
      p.x = nx; p.y = ny;
      p.walkPhase += dt * (input.sprint ? 13 : 9.5);
      S.stepT -= dt;
      if (S.stepT <= 0 && p.z === 0) { sfx.sfxStep(input.sprint); S.stepT = input.sprint ? 0.27 : 0.38; }
    }
    if (!S.demo && input.jump && p.z === 0) p.vz = 300;
    if (p.z > 0 || p.vz > 0) { p.z += p.vz * dt; p.vz -= 880 * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; } }
  }

  // Camera eases behind the traveller / buggy; mouse drag offsets it.
  const focusAngle = (S.driving || S.sailing) ? (S.sailing ? S.boat.angle : b.angle) : p.angle;
  if (!S.mouseOrbit) {
    let diff = focusAngle - S.cam.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    S.cam.yaw += diff * Math.min(1, dt * (S.driving ? 2.6 : 3.4));
  }
  S.cam.dist += ((S.gliding ? 500 : S.sailing ? 460 : S.driving ? 430 : 320) - S.cam.dist) * Math.min(1, dt * 2);

  checkContractsAndDiscoveries();
  S.justLanded = false;

  // --- district banner ---
  let here = 'Emberfall Vale';
  for (const d of DISTRICTS) if (Math.hypot(p.x - d.x, p.y - d.y) < d.r) here = d.name;
  if (here !== S.district) {
    S.district = here;
    const d = DISTRICTS.find((x) => x.name === here);
    S.banner = here; S.bannerSub = d ? d.blurb : 'roads, meadows and far hills';
    S.bannerT = 3.2;
  }

  // --- shards ---
  for (const s of S.world.shards) {
    if (s.taken) continue;
    if (Math.hypot(p.x - s.x, p.y - s.y) < (S.driving ? 68 : 58)) {
      s.taken = true; S.shards++; S.coins += 5;
      sfx.sfxPickup(); burst(s.x, s.y, 55, '#ffd94e', 18);
      const q = QUESTS[S.quest];
      if (q && q.kind === 'shards' && Math.hypot(s.x, s.y - 250) < 560) {
        S.questProgress++;
        toast(`Sun shard ${S.questProgress}/3 for the market`, 3);
        if (S.questProgress >= 3) completeQuest();
      } else toast(`Sun shard! (${S.shards}/24)  +5 coins`, 2.6);
      gainXp(12);
    }
  }

  // --- quest gates / race clock ---
  const q = QUESTS[S.quest];
  if (q && q.kind === 'gate' && S.driving && Math.hypot(p.x - q.x, p.y - q.y) < 120) completeQuest();
  if (q && q.kind === 'race') {
    S.raceT -= dt;
    if (Math.hypot(p.x - q.x, p.y - q.y) < 190) {
      if (S.raceT > 0) { S.coins += Math.round(S.raceT); toast(`Beat the bell with ${Math.ceil(S.raceT)}s to spare — bonus coins!`, 4); }
      completeQuest();
    } else if (S.raceT <= 0) { S.raceT = q.time; toast('The bell rang — the race resets. Drive, traveller!', 4); }
  }

  // --- Ember the fox: heel, ride, and dig up ember caches ---
  stepFoxCompanion(S.fox, S.sailing ? S.boat : S.driving ? b : p, dt, S.driving || S.sailing);
  if (!S.driving && !S.sailing && !S.gliding) {
    const ci = foxSmellsCache(S.fox, p, S.cachesDug);
    if (ci >= 0) {
      S.fox.digging += dt;
      if (rng() < 0.7) burst(EMBER_CACHES[ci].x, EMBER_CACHES[ci].y, 18, '#a5855c', 2);
      if (S.fox.digging > 1.1) {
        S.fox.digging = 0;
        S.cachesDug.add(ci);
        const pay = (S.upgrades.has('foxbell') ? 90 : 45);
        S.coins += pay; gainXp(35);
        sfx.sfxPickup(); sfx.sfxCoin();
        burst(EMBER_CACHES[ci].x, EMBER_CACHES[ci].y, 60, '#ffd94e', 32);
        toast(`Ember dug up the ${EMBER_CACHES[ci].name}! (${S.cachesDug.size}/6) +${pay} coins`, 5);
      }
    } else S.fox.digging = 0;
  }
  // --- Grand Tour checkpoint race ---
  const tourEvent = stepGrandTour(S.tour, p.x, p.y, S.driving, dt);
  if (tourEvent === 'started') toast('🏁 Grand Tour! 8 gates around the vale — next: Sunspire road', 4.5);
  else if (tourEvent === 'gate') {
    sfx.sfxPickup();
    burst(CHECKPOINT_GATES[S.tour.gate - 1].x, CHECKPOINT_GATES[S.tour.gate - 1].y, 90, '#7fe0a8', 24);
    toast(`Gate ${S.tour.gate}/8 · ${formatRaceTime(S.tour.time)} — next: ${CHECKPOINT_GATES[S.tour.gate].name}`, 3.5);
  } else if (tourEvent === 'finished') {
    const bonus = S.tour.time < GRAND_TOUR_PAR ? 120 : 60;
    S.coins += bonus; gainXp(80);
    sfx.sfxWin();
    toast(`🏁 Grand Tour finished in ${formatRaceTime(S.tour.time)} (par ${formatRaceTime(GRAND_TOUR_PAR)}) +${bonus} coins! Best ${formatRaceTime(S.tour.best)}`, 7);
  }
  } // end !S.staged

  // --- balloon drifts its slow circle over the vale ---
  S.balloon.angle += dt * 0.016;
  S.balloon.x = Math.cos(S.balloon.angle) * 1050;
  S.balloon.y = Math.sin(S.balloon.angle) * 900 + 100;
  stepSheepFlock(S.sheep, dt, rng);

  if (!S.staged) {
  // --- neighbours stroll, pause, greet ---
  for (const n of S.neighbours) {
    const d = Math.hypot(n.tx - n.x, n.ty - n.y);
    if (n.wait > 0) { n.wait -= dt; }
    else if (d < 14) {
      n.wait = 1.5 + rng() * 3.5;
      const a = rng() * 6.28, r = rng() * 190;
      n.tx = n.home[0] + Math.cos(a) * r; n.ty = n.home[1] + Math.sin(a) * r;
    } else {
      n.angle = Math.atan2(n.ty - n.y, n.tx - n.x);
      n.x += Math.cos(n.angle) * 62 * dt; n.y += Math.sin(n.angle) * 62 * dt;
      n.walkPhase += dt * 8;
    }
    if (!S.driving && Math.hypot(p.x - n.x, p.y - n.y) < 70 && S.greetingT <= 0 && rng() < dt * 0.25) {
      S.greeting = `${n.name}: "${GREETINGS[Math.floor(rng() * GREETINGS.length)]}"`;
      S.greetingT = 3.6;
    }
  }

  // --- traffic follows its road, ping-ponging at the ends ---
  for (const car of S.traffic) {
    const road = car.road;
    let [ax, ay] = road[car.seg], [bx, by] = road[car.seg + 1];
    if (car.dir < 0) { [ax, ay] = road[car.seg + 1]; [bx, by] = road[car.seg]; }
    const segLen = Math.hypot(bx - ax, by - ay) || 1;
    car.t += (car.speed * dt) / segLen;
    if (car.t >= 1) {
      car.t = 0;
      car.seg += car.dir;
      if (car.seg >= road.length - 1) { car.dir = -1; car.seg = road.length - 2; }
      if (car.seg < 0) { car.dir = 1; car.seg = 0; }
    }
    [ax, ay] = road[car.seg]; [bx, by] = road[car.seg + 1];
    if (car.dir < 0) { [ax, ay] = road[car.seg + 1]; [bx, by] = road[car.seg]; }
    car.x = ax + (bx - ax) * car.t + Math.cos(Math.atan2(by - ay, bx - ax) + 1.57) * 26;
    car.y = ay + (by - ay) * car.t + Math.sin(Math.atan2(by - ay, bx - ax) + 1.57) * 26;
    car.angle = Math.atan2(by - ay, bx - ax);
    if (S.driving && Math.hypot(p.x - car.x, p.y - car.y) < 58 && Math.abs(b.speed) > 120) {
      b.speed *= 0.45; sfx.sfxHorn(); sfx.sfxBump();
      toast('Careful — vale traffic has right of way!', 2.6);
    }
  }

  // --- deer graze and bolt from a fast approach; birds circle ---
  for (const d of S.deer) {
    const distP = Math.hypot(p.x - d.x, p.y - d.y);
    if (distP < 210) d.flee = 1.6;
    if (d.flee > 0) {
      d.flee -= dt;
      d.angle = Math.atan2(d.y - p.y, d.x - p.x);
      d.x += Math.cos(d.angle) * 300 * dt; d.y += Math.sin(d.angle) * 300 * dt;
      d.phase += dt * 16;
    } else if (d.wait > 0) d.wait -= dt;
    else if (Math.hypot(d.tx - d.x, d.ty - d.y) < 16) {
      d.wait = 2 + rng() * 5;
      d.tx = d.x + (rng() - 0.5) * 420; d.ty = d.y + (rng() - 0.5) * 420;
    } else {
      d.angle = Math.atan2(d.ty - d.y, d.tx - d.x);
      d.x += Math.cos(d.angle) * 55 * dt; d.y += Math.sin(d.angle) * 55 * dt;
      d.phase += dt * 7;
    }
    const dc = Math.hypot(d.x, d.y);
    if (dc > WORLD_R - 60) { d.x *= (WORLD_R - 60) / dc; d.y *= (WORLD_R - 60) / dc; }
  }
  } // end !S.staged (neighbours, traffic, deer)
  for (const bird of S.birds) {
    bird.x += Math.cos(bird.angle) * bird.speed * dt;
    bird.y += Math.sin(bird.angle) * bird.speed * dt;
    bird.phase += dt * 9;
    if (Math.hypot(bird.x, bird.y) > 2100) bird.angle += Math.PI;
  }

  // --- particles & fireworks ---
  for (const pt of S.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.vz -= 300 * dt; pt.life -= dt; }
  S.particles = S.particles.filter((pt) => pt.life > 0);
  if (S.won) {
    S.winT += dt;
    if (rng() < dt * 1.4) launchFirework();
  }
  for (const fw of S.fireworks) {
    if (!fw.burst) { fw.z += fw.vz * dt; if (fw.z > 420) { fw.burst = true; fw.life = 1.1; } }
    else fw.life -= dt;
  }
  S.fireworks = S.fireworks.filter((fw) => !fw.burst || fw.life > 0);

  sfx.updateAudio(dt, S.driving, Math.min(1, Math.abs(b.speed) / 520), S.raining);
}
