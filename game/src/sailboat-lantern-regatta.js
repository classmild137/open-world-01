// The Lake Mirror sailboat — the vale's fourth way to travel. Press F at
// the north-shore jetty to cast off: W/S trim the sail, A/D steer, and
// the Emberwind fills the canvas. Five paper lanterns drift on the lake
// for the Lantern Regatta; sail through each one to light it.

// Lake Mirror: an ellipse centred (-300,-420). The boat stays on it.
export const LAKE = { x: -300, y: -420, rx: 375, ry: 300 };
export const JETTY = { x: -300, y: -128 }; // north shore, by the viewpoint

export const REGATTA_LANTERNS = [
  { x: -520, y: -300 }, { x: -300, y: -560 }, { x: -90, y: -380 },
  { x: -430, y: -610 }, { x: -150, y: -230 },
];

export function makeSailboat() {
  return { x: -300, y: -205, angle: -1.57, speed: 0, heel: 0 };
}

export function onLake(x, y) {
  return Math.hypot((x - LAKE.x) / 1.25, y - LAKE.y) < 300;
}

// One sailing step: sail trim sets a target speed, steering tightens
// with way on, the hull heels into turns, and the shore pushes back.
export function stepSailboat(boat, input, dt) {
  const target = input.fwd > 0 ? 300 : input.fwd < 0 ? 60 : 130;
  boat.speed += (target - boat.speed) * Math.min(1, dt * 0.55);
  boat.angle += input.turn * 1.05 * dt * Math.min(1, boat.speed / 160 + 0.25);
  boat.heel += ((input.turn * 0.5) - boat.heel) * Math.min(1, dt * 3);
  boat.x += Math.cos(boat.angle) * boat.speed * dt;
  boat.y += Math.sin(boat.angle) * boat.speed * dt;
  // Soft shore: slide along the ellipse instead of beaching.
  const ex = (boat.x - LAKE.x) / (LAKE.rx - 36), ey = (boat.y - LAKE.y) / (LAKE.ry - 36);
  const e = Math.hypot(ex, ey);
  if (e > 1) {
    boat.x = LAKE.x + ex / e * (LAKE.rx - 36);
    boat.y = LAKE.y + ey / e * (LAKE.ry - 36);
    boat.speed *= 0.82;
  }
  return boat;
}

// Lanterns the hull is passing through right now (unlit ones only).
export function lanternsLitByHull(boat, lit) {
  const hit = [];
  REGATTA_LANTERNS.forEach((l, i) => {
    if (!lit.has(i) && Math.hypot(boat.x - l.x, boat.y - l.y) < 78) hit.push(i);
  });
  return hit;
}
