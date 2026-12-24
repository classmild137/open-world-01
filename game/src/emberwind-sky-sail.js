// Emberwind sky-sail — the vale's signature way to travel. Press G on foot
// to unfurl the orange Emberwing and glide; six thermal updrafts over the
// landmarks lift you back up, and twelve sky rings strung between the
// districts reward a clean line. The buggy gets a sail too: G while driving
// raises it for a wind boost with looser steering. Pure data + the glide
// physics step; sim.js owns the state, render.js draws wing, rings, thermals.

// Twelve sky rings on three routes: the south road run, the lake crossing,
// and the high northern loop. Fly through the middle to claim one.
export const SKY_RINGS = [
  { x: -700, y: 1180, z: 240, route: 'South Road Run' },
  { x: -260, y: 1240, z: 280, route: 'South Road Run' },
  { x: 240, y: 1230, z: 260, route: 'South Road Run' },
  { x: 720, y: 1150, z: 300, route: 'South Road Run' },
  { x: -820, y: 620, z: 260, route: 'Lake Crossing' },
  { x: -420, y: 120, z: 300, route: 'Lake Crossing' },
  { x: -300, y: -420, z: 320, route: 'Lake Crossing' },
  { x: 260, y: -420, z: 280, route: 'Lake Crossing' },
  { x: -1150, y: -700, z: 340, route: 'Northern Loop' },
  { x: -420, y: -1180, z: 300, route: 'Northern Loop' },
  { x: 420, y: -1180, z: 320, route: 'Northern Loop' },
  { x: 1150, y: -800, z: 340, route: 'Northern Loop' },
];

// Six thermals: warm air columns over sun-baked landmarks. Glide into one
// and it carries you up — the way back to ring height without a tower.
export const THERMALS = [
  { x: -1050, y: 1050, name: 'Emberport thermal' },
  { x: 0, y: 250, name: 'Market thermal' },
  { x: -300, y: -420, name: 'Lake Mirror thermal' },
  { x: -1150, y: -950, name: 'Pinewatch thermal' },
  { x: 1150, y: -1050, name: 'Crystal Hollow thermal' },
  { x: 1150, y: 1050, name: 'Sunspire thermal' },
];

export const GLIDE = {
  launchZ: 150,      // unfurling the wing pops you to at least this height
  cruiseSpeed: 335,  // forward speed under the wing
  sinkRate: 34,      // gentle descent in still air
  thermalLift: 150,  // climb rate inside a thermal column
  thermalRadius: 190,
  ringRadius: 120,   // how close to a ring centre counts as through it
  maxZ: 560,
  staminaDrain: 7,   // wind stamina per second aloft (100 = full)
  staminaRefill: 26, // per second on the ground or in a thermal
};

export function nearestThermal(x, y) {
  let best = null, bestD = 1e9;
  for (const t of THERMALS) {
    const d = Math.hypot(x - t.x, y - t.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return { thermal: best, distance: bestD };
}

// One glide physics step. Mutates player {x,y,z,angle}; returns events so
// sim.js can toast / reward without this module knowing about quests.
export function stepGlide(player, input, dt, stamina) {
  const events = { landed: false, inThermal: false, thermalName: '', stamina };
  player.angle += input.turn * 1.55 * dt;
  const speed = GLIDE.cruiseSpeed * (input.sprint ? 1.28 : 1);
  player.x += Math.cos(player.angle) * speed * dt;
  player.y += Math.sin(player.angle) * speed * dt;
  const { thermal, distance } = nearestThermal(player.x, player.y);
  if (distance < GLIDE.thermalRadius) {
    events.inThermal = true;
    events.thermalName = thermal.name;
    player.z = Math.min(GLIDE.maxZ, player.z + GLIDE.thermalLift * dt);
    events.stamina = Math.min(100, stamina + GLIDE.staminaRefill * dt);
  } else {
    player.z -= GLIDE.sinkRate * (input.sprint ? 1.5 : 1) * dt;
    events.stamina = Math.max(0, stamina - GLIDE.staminaDrain * dt);
    if (events.stamina <= 0) player.z -= 90 * dt; // tired arms, faster sink
  }
  if (player.z <= 0) { player.z = 0; events.landed = true; }
  return events;
}

// Rings the traveller is currently threading (centre within ringRadius in
// plan view and within 90 of the ring's height).
export function ringsThreaded(player, claimed) {
  const hit = [];
  SKY_RINGS.forEach((ring, i) => {
    if (claimed.has(i)) return;
    if (Math.hypot(player.x - ring.x, player.y - ring.y) < GLIDE.ringRadius &&
        Math.abs(player.z - ring.z) < 95) hit.push(i);
  });
  return hit;
}
