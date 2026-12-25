// The Emberfall Grand Tour — an 8-gate checkpoint race around the whole
// vale. Drive the buggy through the chequered start gate at Lantern
// Market and the clock runs: Sunspire road, east road, Crystal Hollow,
// the north road and Pinewatch, finishing back at the market arch.
// Beat par for bonus coins; your best time is kept for the session.

// Gates sit on the roads so the tour teaches the whole map.
export const CHECKPOINT_GATES = [
  { x: 0, y: 250, name: 'Market Arch — start' },
  { x: 430, y: 560, name: 'Sunspire road' },
  { x: 820, y: 830, name: 'Ruins approach' },
  { x: 1150, y: 1050, name: 'Sunspire turn' },
  { x: 1320, y: 0, name: 'East road' },
  { x: 1150, y: -1050, name: 'Crystal Hollow' },
  { x: 420, y: -1180, name: 'North road' },
  { x: -1150, y: -950, name: 'Pinewatch — finish' },
];
export const GRAND_TOUR_PAR = 95; // seconds for a clean, fast lap

export function makeGrandTour() {
  return { active: false, gate: 0, time: 0, best: 0, laps: 0 };
}

// One race step. Returns 'started' | 'gate' | 'finished' | null so sim.js
// can toast, chime and pay out without this module knowing about coins.
export function stepGrandTour(tour, x, y, driving, dt) {
  if (!driving) return null;
  if (!tour.active) {
    const g = CHECKPOINT_GATES[0];
    if (Math.hypot(x - g.x, y - g.y) < 105) {
      tour.active = true; tour.gate = 1; tour.time = 0;
      return 'started';
    }
    return null;
  }
  tour.time += dt;
  const next = CHECKPOINT_GATES[tour.gate];
  if (next && Math.hypot(x - next.x, y - next.y) < 115) {
    tour.gate++;
    if (tour.gate >= CHECKPOINT_GATES.length) {
      tour.active = false; tour.laps++;
      if (!tour.best || tour.time < tour.best) tour.best = tour.time;
      return 'finished';
    }
    return 'gate';
  }
  return null;
}

export function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
