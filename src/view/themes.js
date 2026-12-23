// How each hole looks: its hour, its air, its turf and its trees. Colors are linear light unless written as #hex.
const oak = {
  // Direction to the sun, its color and strength, then the light from the sky and off the ground.
  sun: [-0.7, 0.5, -0.51], sunColor: [1, 0.83, 0.6], sunPower: 4.5, skyLight: 0xa9cfe6, groundLight: 0x64703a, fill: 1.5, exposure: 0.86,
  horizon: [0.8, 0.8, 0.66], glow: [1.7, 1.08, 0.46], mid: [0.16, 0.45, 0.78], top: [0.05, 0.22, 0.52], halo: [1, 0.72, 0.36],
  cloudLo: [0.66, 0.74, 0.8], cloudHi: [1.16, 1.06, 0.9], cloudSun: [1.3, 1.05, 0.7], wisp: [0.9, 0.9, 0.88],
  clouds: 1, stars: 0, disc: 1, // banks of cloud, stars, sun disc
  fog: 0.0014, mist: 0.5, mistTop: 10,
  turf: { roughLo: [0.06, 0.135, 0.035], roughHi: [0.115, 0.205, 0.05], dry: [0.2, 0.2, 0.075], fairLo: [0.105, 0.235, 0.055], fairHi: [0.175, 0.325, 0.08], fringe: [0.135, 0.275, 0.065], greenLo: [0.165, 0.355, 0.1], greenHi: [0.23, 0.44, 0.135], teeLo: [0.13, 0.28, 0.065], teeHi: [0.195, 0.37, 0.09], sand: [0.86, 0.69, 0.45], earth: [0.13, 0.1, 0.045], bank: [0.085, 0.07, 0.035], rock: [0.3, 0.27, 0.23], rockLo: [0.13, 0.115, 0.1] },
  land: [0.42, 0, 0.55, 9999], blades: 1, strata: 0,
  water: { deep: [0.008, 0.045, 0.05], shallow: [0.075, 0.085, 0.04], foam: 0.3 },
  // Trees: bark dark and light, solid core dark and light, leaves low and high in the crown.
  trees: { bark: ['#3a2a1c', '#6d5239'], pine: ['#16300f', '#2c4f20', '#44733a', '#6d9246'], round: ['#20391a', '#4d7428', '#356329', '#6a9840'], oak: ['#33431a', '#74792c', '#48642a', '#948f35'] },
  turning: [0.16, 0.35], // how many round trees have begun to turn, and how far
  backdrop: { pine: 0.7, count: 340, hills: [26, 16] }, plants: { reeds: 1, tall: 1, shrubs: 1, shrub: ['#13240d', '#2f4c1b', '#4d7a2c'], tallTint: '#8d9150' }, birds: true, ducks: true,
  // Spectators: rows of [x, d, angle, length, people, deep].
  dress: { rows: [[49, 424, 0.05, 19, 24, 3], [26, 409, 1.15, 13, 13, 2], [84, 402, 1.75, 13, 12, 2]] },
  // Fly-over after the green: camera and look-at points [x, height, z]. title: what the start screen circles.
  fly: [[[36, 50, -222], [20, 0, -300]], [[5, 32, -72], [14, 2, -250]]],
  title: { x: -1, y: 3, d: 316, r: 46, h: 5, up: 17, turn: 0.35 },
};
const make = (o) => { const t = { ...oak, ...o }; for (const k of ['turf', 'water', 'trees', 'backdrop', 'plants']) t[k] = { ...oak[k], ...(o[k] || {}) }; return t; };

export const THEMES = { 'old-oak': oak };
export const themeOf = (def) => THEMES[def.id] || oak;
export { make };
