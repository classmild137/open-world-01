// Emberfall Vale — entry point: input (keyboard + mouse), the game loop,
// screenshot presets (?shot=cover|market|map|win) that stage real gameplay
// moments for the dossier, and a small test hook for headless self-checks.

import { S, update, setKey, interact, toggleVehicle } from './sim.js';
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
  S.demo = true; S.staged = true; // staged cruise/stand, world stays alive
  if (name === 'cover') {
    // Golden hour on the south road, buggy at speed toward the Sunspire,
    // beacon ahead, race quest on the tracker, minimap route glowing.
    S.quest = 4; S.raceT = 58; S.level = 4; S.xp = 220; S.coins = 186; S.shards = 11;
    S.dayT = 0.715;
    S.driving = true;
    S.buggy.x = -260; S.buggy.y = 1240; S.buggy.angle = 0; S.buggy.speed = 390;
    S.player.x = -260; S.player.y = 1240; S.player.angle = 0;
    S.cam.yaw = 0; S.cam.dist = 430; S.cam.pitch = 0.3;
    S.district = 'Emberfall Vale'; S.banner = ''; S.bannerT = 0;
  } else if (name === 'market') {
    // On foot in Lantern Market at midday: stalls, neighbours, shards,
    // the market arch and the shard quest in progress.
    S.quest = 1; S.questProgress = 1; S.level = 2; S.xp = 60; S.coins = 74; S.shards = 4;
    S.dayT = 0.46;
    S.driving = false;
    S.player.x = -150; S.player.y = 425; S.player.angle = -0.88;
    S.buggy.x = 55; S.buggy.y = 475; S.buggy.angle = -0.7;
    S.cam.yaw = -0.88; S.cam.dist = 300; S.cam.pitch = 0.34;
    S.district = 'Lantern Market'; S.banner = 'Lantern Market';
    S.bannerSub = 'a hundred stalls, a thousand lanterns'; S.bannerT = 0;
    S.greeting = 'Suki: "Sun shards fetch a good price, traveller!"'; S.greetingT = 6;
  } else if (name === 'map') {
    // The full vale map over a dusk drive through Pinewatch pines.
    S.quest = 3; S.questProgress = 1; S.level = 3; S.xp = 140; S.coins = 142; S.shards = 8;
    S.dayT = 0.68;
    for (const l of S.world.lanterns) if (l.quest && l.x < -1200) l.lit = true;
    S.driving = true;
    S.buggy.x = -260; S.buggy.y = -230; S.buggy.angle = -2.35; S.buggy.speed = 300;
    S.player.x = -260; S.player.y = -230; S.player.angle = -2.35;
    S.cam.yaw = -2.35; S.cam.dist = 420;
    S.mapOpen = true;
    S.district = 'Pinewatch'; S.bannerT = 0;
  } else if (name === 'win') {
    // Dusk at the Sunspire: beacon lit, fireworks, victory card, free roam.
    S.quest = 6; S.won = true; S.winT = 1.2;
    S.level = 5; S.xp = 300; S.coins = 402; S.shards = 17;
    S.dayT = 0.79;
    S.driving = false;
    S.player.x = 760; S.player.y = 1245; S.player.angle = -0.32;
    S.buggy.x = 625; S.buggy.y = 1290; S.buggy.angle = -0.3;
    S.cam.yaw = -0.32; S.cam.dist = 470; S.cam.pitch = 0.36;
    S.district = 'Sunspire Ruins'; S.bannerT = 0;
    for (let i = 0; i < 6; i++)
      S.fireworks.push({
        x: 1150 + (i - 2.5) * 230, y: 980 + (i % 3) * 80, z: 400,
        vz: 0, hue: i * 58, burst: true, life: 1.05,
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
      x: Math.round(S.player.x), y: Math.round(S.player.y),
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
