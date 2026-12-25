// Emberfall Vale — entry point: input (keyboard + mouse), the game loop,
// screenshot presets (?shot=cover|market|map|win) that stage real gameplay
// moments for the dossier, and a small test hook for headless self-checks.
// Foot, buggy, Emberwing glide and sailboat, with Ember the fox aboard.

import { S, update, setKey, interact, toggleVehicle, toggleGlide } from './sim.js';
import { initRender, draw } from './render.js';
import { initAudio, toggleSound } from './audio.js';

const canvas = document.getElementById('game');
initRender(canvas);

function takeControl() {
  if (S.demo) {
    S.demo = false;
    S.toast = 'You have the road, traveller. Follow the golden beacon!';
    S.toastT = 4;
  }
  initAudio();
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  takeControl();
  setKey(e.code, true);
  if (e.repeat) return;
  if (e.code === 'KeyM') S.mapOpen = !S.mapOpen;
  if (e.code === 'KeyH') S.helpOpen = !S.helpOpen;
  if (e.code === 'Escape') { S.mapOpen = false; S.helpOpen = false; }
  if (e.code === 'KeyN') { const on = toggleSound(); S.toast = on ? 'Sound on' : 'Sound off'; S.toastT = 2; }
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') toggleVehicle();
  if (e.code === 'KeyG') toggleGlide();
});
addEventListener('keyup', (e) => setKey(e.code, false));

// Mouse: drag to orbit the camera, wheel to zoom, click takes control.
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  takeControl();
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  S.mouseOrbit = true;
});
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  S.cam.yaw += (e.clientX - lastX) * 0.005;
  S.cam.pitch = Math.max(0.05, Math.min(0.85, S.cam.pitch + (e.clientY - lastY) * 0.003));
  lastX = e.clientX; lastY = e.clientY;
});
addEventListener('pointerup', () => {
  dragging = false;
  setTimeout(() => { S.mouseOrbit = false; }, 1600); // ease back behind the traveller
});
addEventListener('wheel', (e) => {
  S.cam.dist = Math.max(190, Math.min(640, S.cam.dist + e.deltaY * 0.35));
}, { passive: true });

// ---- screenshot presets: stage the game itself, no compositing ----
function stageShot(name) {
  S.demo = true; S.staged = true; // staged cast, world stays alive
  // Park traffic out of frame; one red buggy adds depth where wanted.
  S.traffic.forEach((car, i) => { car.x = -1600 + i * 60; car.y = 1600; car.angle = 0; });
  S.balloon.angle = 2.25; S.balloon.x = -660; S.balloon.y = -260; S.balloon.z = 640;
  if (name === 'cover') {
    // Golden hour over Lake Mirror: gliding the Emberwing toward a sky
    // ring, sailboat + Ember below, sail buggy on the shore road, market
    // arch and Sunspire beacon on the horizon — every way to cross.
    S.quest = 4; S.raceT = 58; S.level = 4; S.xp = 220; S.coins = 264; S.shards = 12;
    S.contract = 7; S.contractsDone = 7;
    S.ringsClaimed = new Set([0, 1, 4, 5]);
    S.landmarksFound = new Set([0, 1, 3, 5]);
    S.cachesDug = new Set([0, 1, 5]);
    S.lanternsLit = new Set([0, 4]);
    S.upgrades = new Set(['wing2', 'boots']);
    S.dayT = 0.705;
    S.driving = false; S.sailing = false; S.gliding = true; S.windStamina = 84;
    S.player.x = -790; S.player.y = -170; S.player.z = 295; S.player.angle = 0.3;
    S.boat.x = -525; S.boat.y = -295; S.boat.angle = 0.15; S.boat.speed = 240;
    S.fox.x = S.boat.x; S.fox.y = S.boat.y; S.fox.angle = 0.15;
    S.buggy.x = -215; S.buggy.y = -28; S.buggy.angle = 0.85; S.sailUp = true;
    S.cam.yaw = 0.3; S.cam.dist = 470; S.cam.pitch = 0.36;
    S.district = 'Lake Mirror'; S.banner = ''; S.bannerT = 0;
    S.toast = 'Sky ring 6/12 — Lake Crossing! +25 coins'; S.toastT = 6;
    S.traffic[0].x = 120; S.traffic[0].y = 90; S.traffic[0].angle = -2.2;
    const fen = S.neighbours.find((n) => n.name === 'Fen');
    if (fen) { fen.x = -150; fen.y = -85; fen.angle = 2.6; fen.wait = 9; }
  } else if (name === 'market') {
    // On foot in Lantern Market, turned to camera: Ember at heel, Suki
    // and Bram, upgrade stall, signpost, buggy parked, arch behind.
    S.quest = 1; S.questProgress = 1; S.level = 2; S.xp = 60; S.coins = 164; S.shards = 4;
    S.contract = 1; S.contractsDone = 1; S.ringsClaimed = new Set([0]);
    S.landmarksFound = new Set([1, 6]);
    S.cachesDug = new Set([1]); S.lanternsLit = new Set([4]);
    S.upgrades = new Set(['boots']);
    S.dayT = 0.46;
    S.driving = false; S.sailing = false; S.gliding = false;
    S.player.x = -140; S.player.y = 440; S.player.angle = 1.95;
    S.fox.x = -255; S.fox.y = 468; S.fox.angle = 1.9;
    S.buggy.x = 165; S.buggy.y = 525; S.buggy.angle = -0.9; S.sailUp = false;
    S.boat.x = -300; S.boat.y = -205; S.boat.angle = -1.57;
    const suki = S.neighbours.find((n) => n.name === 'Suki');
    if (suki) { suki.x = -285; suki.y = 352; suki.angle = 2.3; suki.wait = 9; }
    const bram = S.neighbours.find((n) => n.name === 'Bram');
    if (bram) { bram.x = -238; bram.y = 398; bram.angle = 1.2; bram.wait = 9; }
    S.cam.yaw = -0.95; S.cam.dist = 325; S.cam.pitch = 0.32;
    S.district = 'Lantern Market'; S.banner = ''; S.bannerT = 0;
    S.greeting = 'Suki: "Ember found another cache, traveller!"'; S.greetingT = 6;
    S.toast = 'Ember dug up the market cache! (1/6) +45 coins'; S.toastT = 6;
  } else if (name === 'map') {
    // The full vale map: districts, river, fields, tour gates, boat.
    S.quest = 3; S.questProgress = 1; S.level = 3; S.xp = 140; S.coins = 198; S.shards = 8;
    S.contract = 5; S.contractsDone = 5; S.ringsClaimed = new Set([0, 1, 4]);
    S.landmarksFound = new Set([0, 1, 3, 5, 6]);
    S.cachesDug = new Set([0, 1]); S.lanternsLit = new Set([0, 4]);
    S.upgrades = new Set(['boots', 'wing2']);
    S.tour.best = 88;
    S.dayT = 0.62;
    for (const l of S.world.lanterns) if (l.quest && l.x < -1200) l.lit = true;
    S.driving = true; S.sailing = false; S.gliding = false;
    S.buggy.x = -720; S.buggy.y = -540; S.buggy.angle = -2.5; S.buggy.speed = 320;
    S.player.x = -720; S.player.y = -540; S.player.angle = -2.5;
    S.fox.x = -720; S.fox.y = -540; S.fox.angle = -2.5;
    S.boat.x = -440; S.boat.y = -520; S.boat.angle = 0.4;
    S.cam.yaw = -2.5; S.cam.dist = 420;
    S.mapOpen = true;
    S.district = 'Pinewatch'; S.bannerT = 0;
  } else if (name === 'win') {
    // Dusk Grand Tour: buggy + Ember through gate 3 toward the lit
    // Sunspire, sail up, fireworks, free roam after the beacon.
    S.quest = 6; S.won = true; S.winT = 15;
    S.level = 5; S.xp = 300; S.coins = 486; S.shards = 17;
    S.contract = 8; S.contractsDone = 8; S.ringsClaimed = new Set([0, 1, 2, 3, 4, 5, 6]);
    S.landmarksFound = new Set([0, 1, 2, 3, 4, 5, 6]);
    S.cachesDug = new Set([0, 1, 2, 4, 5]); S.lanternsLit = new Set([0, 1, 2, 3, 4]);
    S.upgrades = new Set(['wing2', 'turbo2', 'boots', 'foxbell']);
    S.tour.active = true; S.tour.gate = 2; S.tour.time = 31; S.tour.best = 88;
    S.toast = 'Gate 2/8 · 0:31 — next: Ruins approach'; S.toastT = 8;
    S.dayT = 0.755;
    S.driving = true; S.sailing = false; S.gliding = false; S.sailUp = true;
    S.buggy.x = 712; S.buggy.y = 780; S.buggy.angle = 0.53; S.buggy.speed = 505;
    S.player.x = 712; S.player.y = 780; S.player.angle = 0.53;
    S.fox.x = 712; S.fox.y = 780; S.fox.angle = 0.53;
    S.boat.x = -300; S.boat.y = -205; S.boat.angle = -1.57;
    S.cam.yaw = 0.2; S.cam.dist = 465; S.cam.pitch = 0.33;
    S.district = 'Sunspire Ruins'; S.bannerT = 0;
    for (let i = 0; i < 7; i++)
      S.fireworks.push({
        x: 1150 + (i - 3) * 210, y: 900 + (i % 3) * 90, z: 430,
        vz: 0, hue: i * 52, burst: true, life: 1.05,
      });
    for (let i = 0; i < 26; i++)
      S.particles.push({
        x: 712 - Math.cos(0.53) * (40 + i * 7), y: 780 - Math.sin(0.53) * (40 + i * 7),
        z: 14 + (i % 5) * 7, vx: 0, vy: 0, vz: 20, life: 0.8, colour: '#d9c48f',
      });
  }
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

// Headless self-test hook: fast-forward the real simulation.
window.__vale = {
  get state() {
    return {
      quest: S.quest, won: S.won, shards: S.shards, coins: S.coins,
      level: S.level, driving: S.driving, district: S.district, demo: S.demo,
      gliding: S.gliding, sailUp: S.sailUp, rings: S.ringsClaimed.size,
      contract: S.contract, contractsDone: S.contractsDone,
      caches: S.cachesDug.size, lanterns: S.lanternsLit.size, sailing: S.sailing,
      tourActive: S.tour.active, tourGate: S.tour.gate, tourBest: Math.round(S.tour.best),
      upgrades: S.upgrades.size, foxX: Math.round(S.fox.x), foxY: Math.round(S.fox.y),
      landmarks: S.landmarksFound.size, windStamina: Math.round(S.windStamina),
      x: Math.round(S.player.x), y: Math.round(S.player.y), z: Math.round(S.player.z),
    };
  },
  fastForward(seconds) {
    const steps = Math.floor(seconds * 30);
    for (let i = 0; i < steps; i++) update(1 / 30);
    return this.state;
  },
  stage: stageShot,
};

let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
