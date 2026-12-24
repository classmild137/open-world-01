// Contracts and discoveries — the depth beside the main quest chain.
// Nine optional contracts (deliveries, rescues, photo spots, a ring run)
// run in parallel with the Five Ember Seals, and eight named landmarks
// reward wandering off the road. sim.js tracks progress; render.js shows
// the contract card, map pins and discovery counter.

// Each contract: go to (x, y) — some ask you to arrive a certain way
// (glide in, drive in, or simply show up) — for coins and XP.
export const CONTRACTS = [
  { title: 'Post for Pell', task: 'Deliver Mira\'s parcel to Pell in Emberport', x: -980, y: 1180, how: 'any', coins: 30, xp: 25 },
  { title: 'Stallholder\'s Errand', task: 'Carry lantern oil to Ines at Lantern Market', x: 180, y: 330, how: 'any', coins: 35, xp: 30 },
  { title: 'First Flight', task: 'Glide (G) through any sky ring', x: -260, y: 1240, how: 'ring', coins: 50, xp: 45 },
  { title: 'Lake Mirror Postcard', task: 'Stand at the Lake Mirror shore viewpoint', x: -300, y: -120, how: 'any', coins: 40, xp: 35 },
  { title: 'Crystal Courier', task: 'Drive a crystal sample to Odo in Crystal Hollow', x: 1080, y: -980, how: 'drive', coins: 60, xp: 50 },
  { title: 'Watchtower Relief', task: 'Report to Wren under the Pinewatch tower', x: -1080, y: -880, how: 'any', coins: 55, xp: 45 },
  { title: 'Harbour Lights', task: 'Reach the Emberport lighthouse point', x: -1420, y: 1340, how: 'any', coins: 65, xp: 55 },
  { title: 'Ring Runner', task: 'Thread 3 sky rings in total', x: 720, y: 1150, how: 'rings3', coins: 90, xp: 75 },
  { title: 'Sunspire Pilgrim', task: 'Glide into the Sunspire Ruins and land', x: 1150, y: 1050, how: 'glide-land', coins: 120, xp: 100 },
];

// Eight discoverable landmarks. Stepping within radius the first time
// logs the discovery, pays XP and pins it gold on the map.
export const LANDMARKS = [
  { name: 'Emberport Lighthouse', x: -1480, y: 1400, r: 230, note: 'its beam sweeps the harbour at dusk' },
  { name: 'Lantern Market Arch', x: 0, y: 250, r: 220, note: 'a hundred stalls under one arch' },
  { name: 'Crystal Gate', x: 1010, y: -880, r: 220, note: 'the crystals hum as you pass' },
  { name: 'Pinewatch Watchtower', x: -1150, y: -950, r: 230, note: 'the whole vale from its top' },
  { name: 'The Great Sunspire', x: 1150, y: 1050, r: 250, note: 'older than every road in the vale' },
  { name: 'Lake Mirror Shore', x: -300, y: -140, r: 240, note: 'still water, silver fish' },
  { name: 'Emberport Fountain', x: -1050, y: 1050, r: 200, note: 'where Mira waits with her letter' },
  { name: 'Singing Crystal Cluster', x: 1280, y: -1180, r: 220, note: 'it rings when the wind turns' },
];

// Is the active contract satisfied right now? ctx carries the live facts
// sim.js knows: position, driving/gliding, rings claimed, just-landed flag.
export function contractSatisfied(contract, ctx) {
  if (!contract) return false;
  const near = Math.hypot(ctx.x - contract.x, ctx.y - contract.y) < 130;
  switch (contract.how) {
    case 'ring': return ctx.rings >= 1;
    case 'rings3': return ctx.rings >= 3;
    case 'drive': return near && ctx.driving;
    case 'glide-land': return near && ctx.justLanded;
    default: return near && !ctx.gliding;
  }
}

export function undiscoveredLandmark(x, y, found) {
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    if (!found.has(i) && Math.hypot(x - lm.x, y - lm.y) < lm.r) return i;
  }
  return -1;
}
