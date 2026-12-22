import table from './clubspeeds.json' with { type: 'json' };
// carry in yards at 100% power. loft = launch angle (deg). spin in rad/s at full speed.
export const CLUBS = [
  { id: 'driver', name: 'Driver', short: 'D', carry: 300, loft: 11.5, spin: 270 },
  { id: 'wood', name: '3 Wood', short: '3W', carry: 265, loft: 14.5, spin: 340 },
  { id: 'hybrid', name: 'Hybrid', short: 'HY', carry: 240, loft: 16, spin: 430 },
  { id: 'i5', name: '5 Iron', short: '5', carry: 210, loft: 17.5, spin: 520 },
  { id: 'i6', name: '6 Iron', short: '6', carry: 196, loft: 19, spin: 590 },
  { id: 'i7', name: '7 Iron', short: '7', carry: 182, loft: 21, spin: 660 },
  { id: 'i8', name: '8 Iron', short: '8', carry: 168, loft: 23.5, spin: 730 },
  { id: 'i9', name: '9 Iron', short: '9', carry: 154, loft: 26, spin: 790 },
  { id: 'pw', name: 'Pitching Wedge', short: 'PW', carry: 140, loft: 30, spin: 820 },
  { id: 'gw', name: 'Gap Wedge', short: 'GW', carry: 122, loft: 35, spin: 800 },
  { id: 'sw', name: 'Sand Wedge', short: 'SW', carry: 104, loft: 42, spin: 760 },
  { id: 'lw', name: 'Lob Wedge', short: 'LW', carry: 84, loft: 48, spin: 760 },
  { id: 'chip', name: 'Chip', short: 'CH', carry: 24, loft: 27, spin: 200 },
  { id: 'putter', name: 'Putter', short: 'PT', carry: 0, loft: 0, spin: 0 },
];
export const PUTTER = CLUBS.length - 1;
export const YD = 0.9144;
export const NODES = [0, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1];

/** Ball speed (m/s) that carries `power` of the club's full distance on flat ground. */
export function clubSpeed(club, power) {
  const t = table[club];
  let i = 0;
  while (i < NODES.length - 2 && power > NODES[i + 1]) i++;
  const f = (power - NODES[i]) / (NODES[i + 1] - NODES[i]);
  return t[i] + (t[i + 1] - t[i]) * f;
}
