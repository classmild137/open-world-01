// The market upgrade stall — where quest, contract, ring and cache coins
// go. Four permanent upgrades, bought one at a time with E at the striped
// stall by the Lantern Market arch: a better wing, a faster buggy,
// quicker boots, and a bell that makes Ember dig up double.

export const UPGRADE_STALL = { x: 170, y: 190, name: 'UPGRADES' };

export const UPGRADES = [
  { id: 'wing2', name: 'Emberwing II', cost: 90, blurb: 'wind stamina drains half as fast' },
  { id: 'turbo2', name: 'Turbo Buggy II', cost: 110, blurb: 'higher top speed, stronger sail push' },
  { id: 'boots', name: 'Trail Boots', cost: 70, blurb: 'run faster everywhere on foot' },
  { id: 'foxbell', name: "Ember's Bell", cost: 80, blurb: 'fox caches pay double coins' },
];

export function nextUpgrade(owned) {
  return UPGRADES.find((u) => !owned.has(u.id)) || null;
}

export function upgradeSummary(owned) {
  return UPGRADES.map((u) => `${owned.has(u.id) ? '✓' : '·'} ${u.name}`).join('  ');
}

// Try to buy the next upgrade. Pure: returns the outcome, sim.js moves
// the coins and toasts the result.
export function tryBuyUpgrade(owned, coins) {
  const next = nextUpgrade(owned);
  if (!next) return { ok: false, reason: 'all-owned', upgrade: null };
  if (coins < next.cost) return { ok: false, reason: 'too-poor', upgrade: next };
  return { ok: true, reason: 'bought', upgrade: next };
}
