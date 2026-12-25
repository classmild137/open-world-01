// Ember the fox — the traveller's companion. She trots at your heel on
// foot, rides in the buggy and the sailboat, and her nose finds the six
// buried ember caches scattered off the roads: stand near one and she
// digs it up for coins and XP. Sheep graze the meadows she chases through.

// Six buried ember caches, all off-road so the fox rewards wandering.
export const EMBER_CACHES = [
  { x: -760, y: 760, name: 'harbour cache' },
  { x: 330, y: 60, name: 'market cache' },
  { x: -620, y: -760, name: 'pinewood cache' },
  { x: 760, y: -760, name: 'crystal cache' },
  { x: 560, y: 980, name: 'sunspire cache' },
  { x: -120, y: -900, name: 'lakeshore cache' },
];

export function makeFoxCompanion(x, y) {
  return { name: 'Ember', x, y, angle: 0, phase: 0, digging: 0, barkT: 0, riding: false };
}

// One fox step: heel position beside the traveller, catch-up teleport if
// left far behind (after a glide), trot cycle while moving.
export function stepFoxCompanion(fox, owner, dt, riding) {
  fox.riding = riding;
  if (riding) {
    fox.x = owner.x; fox.y = owner.y; fox.angle = owner.angle;
    fox.phase += dt * 3;
    return;
  }
  const heelX = owner.x - Math.cos(owner.angle) * 52 + Math.cos(owner.angle + 1.57) * 40;
  const heelY = owner.y - Math.sin(owner.angle) * 52 + Math.sin(owner.angle + 1.57) * 40;
  const d = Math.hypot(heelX - fox.x, heelY - fox.y);
  if (d > 760) { fox.x = heelX; fox.y = heelY; } // she always finds you
  else if (d > 26) {
    const speed = Math.min(430, 120 + d * 1.7);
    fox.angle = Math.atan2(heelY - fox.y, heelX - fox.x);
    fox.x += Math.cos(fox.angle) * speed * dt;
    fox.y += Math.sin(fox.angle) * speed * dt;
    fox.phase += dt * (speed > 260 ? 15 : 10);
  } else {
    fox.angle = owner.angle;
    fox.phase += dt * 2.2; // idle tail wag
  }
  if (fox.barkT > 0) fox.barkT -= dt;
}

// The undug cache the fox can smell from here, or -1. She digs when both
// she and the traveller stand over it.
export function foxSmellsCache(fox, owner, dug) {
  for (let i = 0; i < EMBER_CACHES.length; i++) {
    if (dug.has(i)) continue;
    const c = EMBER_CACHES[i];
    if (Math.hypot(fox.x - c.x, fox.y - c.y) < 120 &&
        Math.hypot(owner.x - c.x, owner.y - c.y) < 150) return i;
  }
  return -1;
}

export function nearestUndugCache(x, y, dug) {
  let best = -1, bestD = 1e9;
  EMBER_CACHES.forEach((c, i) => {
    if (dug.has(i)) return;
    const d = Math.hypot(x - c.x, y - c.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return { index: best, distance: bestD };
}

// A grazing flock for the market meadow and the Pinewatch slopes.
export function makeSheepFlock(rng) {
  const sheep = [];
  const meadows = [[420, 430], [-820, -620], [700, 180]];
  for (const [mx, my] of meadows)
    for (let i = 0; i < 4; i++)
      sheep.push({
        x: mx + (rng() - 0.5) * 260, y: my + (rng() - 0.5) * 200,
        angle: rng() * 6.28, tx: mx, ty: my, wait: rng() * 4, phase: rng() * 6,
      });
  return sheep;
}

export function stepSheepFlock(sheep, dt, rng) {
  for (const sh of sheep) {
    if (sh.wait > 0) { sh.wait -= dt; continue; }
    if (Math.hypot(sh.tx - sh.x, sh.ty - sh.y) < 18) {
      sh.wait = 2 + rng() * 5;
      sh.tx = sh.x + (rng() - 0.5) * 240;
      sh.ty = sh.y + (rng() - 0.5) * 180;
    } else {
      sh.angle = Math.atan2(sh.ty - sh.y, sh.tx - sh.x);
      sh.x += Math.cos(sh.angle) * 34 * dt;
      sh.y += Math.sin(sh.angle) * 34 * dt;
      sh.phase += dt * 7;
    }
  }
}
