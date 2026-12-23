// How each hole looks: its hour, its air, its turf and its trees. Colors are linear light unless written as #hex.
const oak = {
  // Direction to the sun, its color and strength, then the light from the sky and off the ground.
  sun: [-0.7, 0.5, -0.51], sunColor: [1, 0.83, 0.6], sunPower: 4.5, skyLight: 0xa9cfe6, groundLight: 0x64703a, fill: 1.5, exposure: 0.86,
  horizon: [0.8, 0.8, 0.66], glow: [1.7, 1.08, 0.46], mid: [0.16, 0.45, 0.78], top: [0.05, 0.22, 0.52], halo: [1, 0.72, 0.36],
  cloudLo: [0.66, 0.74, 0.8], cloudHi: [1.16, 1.06, 0.9], cloudSun: [1.3, 1.05, 0.7], wisp: [0.9, 0.9, 0.88],
  clouds: 1, stars: 0, disc: 1, aurora: 0, // banks of cloud, stars, sun disc, northern lights
  fog: 0.0014, mist: 0.5, mistTop: 10,
  turf: { roughLo: [0.06, 0.135, 0.035], roughHi: [0.115, 0.205, 0.05], dry: [0.2, 0.2, 0.075], fairLo: [0.105, 0.235, 0.055], fairHi: [0.175, 0.325, 0.08], fringe: [0.135, 0.275, 0.065], greenLo: [0.165, 0.355, 0.1], greenHi: [0.23, 0.44, 0.135], teeLo: [0.13, 0.28, 0.065], teeHi: [0.195, 0.37, 0.09], sand: [0.86, 0.69, 0.45], earth: [0.13, 0.1, 0.045], bank: [0.085, 0.07, 0.035], rock: [0.3, 0.27, 0.23], rockLo: [0.13, 0.115, 0.1] },
  land: [0.42, 0, 0.55, 9999], blades: 1, strata: 0,
  water: { deep: [0.008, 0.045, 0.05], shallow: [0.075, 0.085, 0.04], foam: 0.3, shine: 1, kind: 0, splash: ['#ffffff', '#d8eef2', '#aed3da'], say: 'In the water' }, // kind: 0 water, 1 lava, 2 cloud
  // Trees: bark dark and light, solid core dark and light, leaves low and high in the crown.
  trees: { bark: ['#3a2a1c', '#6d5239'], pine: ['#16300f', '#2c4f20', '#44733a', '#6d9246'], round: ['#20391a', '#4d7428', '#356329', '#6a9840'], oak: ['#33431a', '#74792c', '#48642a', '#948f35'] },
  turning: [0.16, 0.35], // how many round trees have begun to turn, and how far
  backdrop: { pine: 0.7, count: 340, hills: [26, 16] }, plants: { reeds: 1, tall: 1, shrubs: 1, shrub: ['#13240d', '#2f4c1b', '#4d7a2c'], tallTint: '#8d9150' }, birds: { color: [0.05, 0.07, 0.08], n: 7, r: 60, at: [10, 48, 350] }, ducks: true,
  // Spectators: rows of [x, d, angle, length, people, deep].
  dress: { rows: [[49, 424, 0.05, 19, 24, 3], [26, 409, 1.15, 13, 13, 2], [84, 402, 1.75, 13, 12, 2]] },
  // Fly-over after the green: camera and look-at points [x, height, z]. title: what the start screen circles.
  fly: [[[36, 50, -222], [20, 0, -300]], [[5, 32, -72], [14, 2, -250]]],
  title: { x: -1, y: 3, d: 316, r: 46, h: 5, up: 17, turn: 0.35 },
};
const make = (o) => { const t = { ...oak, ...o }; for (const k of ['turf', 'water', 'trees', 'backdrop', 'plants']) t[k] = { ...oak[k], ...(o[k] || {}) }; return t; };

/* Dusk on a lake: the sun has just gone behind the far trees and the lanterns are lit. */
const lantern = make({
  sun: [-0.5, 0.2, -0.84], sunColor: [1, 0.5, 0.32], sunPower: 2.6, skyLight: 0x9a94d8, groundLight: 0x5a5478, fill: 2.9, exposure: 1.02,
  horizon: [0.95, 0.5, 0.42], glow: [1.75, 0.66, 0.26], mid: [0.33, 0.25, 0.5], top: [0.045, 0.06, 0.2], halo: [1, 0.5, 0.26],
  cloudLo: [0.3, 0.22, 0.38], cloudHi: [0.95, 0.48, 0.46], cloudSun: [1.7, 0.75, 0.38], wisp: [0.95, 0.5, 0.52], clouds: 0.8, stars: 1.5, disc: 0.5, fog: 0.0016, mist: 0.55, mistTop: 7,
  turf: { roughLo: [0.05, 0.12, 0.065], roughHi: [0.1, 0.195, 0.09], dry: [0.12, 0.13, 0.08], fairLo: [0.075, 0.185, 0.07], fairHi: [0.13, 0.27, 0.1], greenLo: [0.13, 0.31, 0.115], greenHi: [0.19, 0.4, 0.15], teeLo: [0.08, 0.2, 0.07], teeHi: [0.13, 0.28, 0.1], fringe: [0.1, 0.23, 0.08], sand: [0.82, 0.66, 0.52], bank: [0.07, 0.06, 0.05], rock: [0.2, 0.18, 0.2], rockLo: [0.08, 0.07, 0.09] },
  water: { deep: [0.012, 0.018, 0.05], shallow: [0.05, 0.05, 0.07], foam: 0.16 },
  trees: { pine: ['#0d1f1a', '#1c3a2c', '#2b5540', '#4a7450'], round: ['#152a22', '#335239', '#2a5038', '#557a4a'], oak: ['#5a2440', '#a84f72', '#c0567f', '#ffb3c9'], bark: ['#2a1d1c', '#58403c'] }, turning: [0, 0],
  plants: { reeds: 0.7, tall: 0.6, shrubs: 0.8, shrub: ['#0f211a', '#24402c', '#3a6240'], tallTint: '#6b7a58' }, birds: false, ducks: false,
  dress: { rows: [[-42, 206, -0.35, 22, 20, 3], [46, 212, 0.4, 20, 18, 3]] },
  fly: [[[46, 20, -104], [4, 2, -150]], [[14, 17, -44], [4, 2, -140]]], sight: [-19, 206], title: { x: 3, y: 1, d: 152, r: 52, h: 7, up: 9, turn: 0.3 },
});

/* A crisp autumn morning: gold and scarlet woods, mist lying in the gorge. */
const redleaf = make({
  sun: [0.62, 0.52, 0.42], sunColor: [1, 0.87, 0.68], sunPower: 4.3, skyLight: 0xb3d0ea, groundLight: 0x7a5a38, fill: 1.55, exposure: 0.88,
  horizon: [0.86, 0.8, 0.7], glow: [1.5, 1.12, 0.66], mid: [0.2, 0.46, 0.76], top: [0.05, 0.19, 0.5], halo: [1, 0.8, 0.5],
  cloudLo: [0.72, 0.74, 0.8], cloudHi: [1.18, 1.1, 1], cloudSun: [1.3, 1.1, 0.85], clouds: 0.75, fog: 0.0013, mist: 0.85, mistTop: 4,
  turf: { roughLo: [0.095, 0.125, 0.035], roughHi: [0.17, 0.185, 0.05], dry: [0.3, 0.2, 0.06], fairLo: [0.12, 0.225, 0.05], fairHi: [0.2, 0.315, 0.075], fringe: [0.15, 0.265, 0.06], sand: [0.88, 0.76, 0.58], bank: [0.1, 0.075, 0.045], rock: [0.36, 0.31, 0.26], rockLo: [0.13, 0.11, 0.095] },
  water: { deep: [0.01, 0.05, 0.055], shallow: [0.08, 0.09, 0.05], foam: 0.55 }, land: [0.2, 1, 0.9, 9999],
  trees: { pine: ['#1a2f14', '#33502a', '#48703a', '#7d9448'], round: ['#5c1f0c', '#a8481a', '#b23a14', '#f0a02c'], oak: ['#5c1f0c', '#a8481a', '#b23a14', '#f0a02c'], bark: ['#33261d', '#74604c'] }, turning: [0, 0], hues: [[1, 1, 1], [1.05, 0.5, 0.5], [1.12, 1.22, 0.8], [0.8, 0.36, 0.5], [1, 0.8, 0.6]],
  backdrop: { pine: 0.22, count: 380 }, plants: { reeds: 0, tall: 1.2, shrubs: 1, shrub: ['#4a1c0c', '#8a4018', '#c0602a'], tallTint: '#b09048' }, ducks: false,
  dress: { rows: [[112, 452, 1.1, 18, 20, 3], [82, 468, 0.15, 18, 18, 3]] },
  fly: [[[78, 46, -318], [40, 0, -372]], [[-14, 34, -84], [10, 2, -250]]], title: { x: 14, y: 0, d: 322, r: 50, h: 9, up: 8, turn: -0.55 },
});

/* Noon by the sea: high sun, hard blue sky, pale dunes. */
const salt = make({
  sun: [-0.62, 0.62, 0.16], sunColor: [1, 0.95, 0.84], sunPower: 4.4, skyLight: 0xb8dcf2, groundLight: 0x9a9468, fill: 1.7, exposure: 0.84,
  horizon: [0.74, 0.86, 0.92], glow: [1.05, 1.02, 0.95], mid: [0.17, 0.5, 0.82], top: [0.035, 0.22, 0.58], halo: [1, 0.92, 0.72],
  cloudLo: [0.74, 0.82, 0.9], cloudHi: [1.25, 1.24, 1.2], cloudSun: [1.3, 1.25, 1.1], clouds: 1, fog: 0.0009, mist: 0.12, mistTop: 6,
  turf: { roughLo: [0.15, 0.17, 0.055], roughHi: [0.27, 0.265, 0.1], dry: [0.4, 0.34, 0.16], fairLo: [0.14, 0.25, 0.075], fairHi: [0.215, 0.33, 0.105], fringe: [0.165, 0.28, 0.08], greenLo: [0.18, 0.345, 0.115], greenHi: [0.245, 0.42, 0.15], sand: [0.95, 0.84, 0.64], earth: [0.3, 0.25, 0.14], bank: [0.72, 0.6, 0.42], rock: [0.5, 0.45, 0.38], rockLo: [0.25, 0.22, 0.19] },
  water: { deep: [0.006, 0.1, 0.22], shallow: [0.06, 0.32, 0.34], foam: 1.1, shine: 0.13 }, land: [0.2, 0.8, 2.1, 9999], blades: 1.35,
  backdrop: { count: 0, hills: [9, 7] }, plants: { reeds: 0, tall: 4, shrubs: 0, tallTint: '#c2b272' }, birds: { color: [0.95, 0.96, 0.98], n: 9, r: 42, at: [70, 26, 400] }, ducks: false,
  dress: { rows: [[2, 384, -0.5, 18, 18, 3], [30, 392, 0.1, 16, 16, 2]] },
  fly: [[[-26, 40, -262], [46, 0, -372]], [[-10, 34, -70], [30, 0, -260]]], sight: [76, 452], title: { x: 44, y: 3, d: 384, r: 76, h: 12, up: 16, turn: -0.3 },
});

/* Late afternoon in the desert: everything glows red. */
const scrub = ['#26331c', '#58683a', '#4c5f34', '#8f9a5c'];
const copper = make({
  sun: [0.66, 0.46, 0.3], sunColor: [1, 0.78, 0.52], sunPower: 4.8, skyLight: 0xa8cbe8, groundLight: 0xa8603c, fill: 1.5, exposure: 0.84,
  horizon: [0.95, 0.76, 0.58], glow: [1.6, 0.95, 0.46], mid: [0.16, 0.5, 0.74], top: [0.02, 0.2, 0.46], halo: [1, 0.68, 0.36],
  cloudLo: [0.8, 0.66, 0.62], cloudHi: [1.25, 1.02, 0.86], cloudSun: [1.4, 1, 0.66], clouds: 0.35, fog: 0.00075, mist: 0.1, mistTop: 6,
  turf: { roughLo: [0.36, 0.145, 0.07], roughHi: [0.52, 0.235, 0.115], dry: [0.44, 0.3, 0.13], fairLo: [0.11, 0.24, 0.06], fairHi: [0.18, 0.33, 0.085], sand: [0.95, 0.72, 0.5], earth: [0.24, 0.1, 0.05], bank: [0.2, 0.09, 0.05], rock: [0.62, 0.235, 0.11], rockLo: [0.27, 0.085, 0.045] },
  water: { deep: [0.005, 0.09, 0.1], shallow: [0.09, 0.2, 0.16], foam: 0.4 }, land: [0.13, 1, 0.5, 9999], blades: 0.3, strata: 0.75,
  trees: { cactus: ['#2f4a26', '#6f8c4a', '#6f8c4a', '#8aa45a'], juniper: scrub, pine: scrub, round: scrub, oak: scrub, bark: ['#4a3424', '#8a6a4c'] }, turning: [0, 0],
  backdrop: { pine: 0.5, count: 120, hills: [16, 9] }, plants: { reeds: 0.3, tall: 0.5, shrubs: 1.4, shrub: ['#38401f', '#6d7040', '#98975a'], tallTint: '#c9a45e' }, birds: { color: [0.08, 0.04, 0.03], n: 3, r: 34, at: [-10, 52, 214] }, ducks: false,
  dress: { rows: [[-34, 196, -0.9, 16, 16, 3], [36, 190, 0.9, 14, 14, 2]] },
  fly: [[[60, 30, -110], [6, 4, -168]], [[16, 48, -30], [4, 6, -150]]], sight: [4, 246], arch: [[-27, 6, 9], [-25, 15, 7], [-19, 24, 7], [-12, 29, 7], [-4, 31, 7], [4, 31, 7], [12, 28, 7], [20, 22, 7], [25, 13, 7], [28, 5, 9]], title: { x: 4, y: 4, d: 182, r: 58, h: 9, up: 11, turn: 0.25 },
});

/* First sun on the peaks, cold clear air. */
const snow = make({
  sun: [0.74, 0.38, 0.12], sunColor: [1, 0.83, 0.68], sunPower: 4.4, skyLight: 0xb0ccf4, groundLight: 0x58684c, fill: 1.8, exposure: 0.86,
  horizon: [0.8, 0.84, 0.92], glow: [1.3, 0.98, 0.8], mid: [0.17, 0.41, 0.78], top: [0.025, 0.12, 0.42], halo: [1, 0.78, 0.58],
  cloudLo: [0.7, 0.74, 0.88], cloudHi: [1.2, 1.08, 1.05], cloudSun: [1.35, 1.05, 0.88], clouds: 0.55, fog: 0.0009, mist: 0.6, mistTop: 6,
  turf: { roughLo: [0.05, 0.125, 0.045], roughHi: [0.105, 0.195, 0.065], dry: [0.19, 0.2, 0.09], sand: [0.92, 0.88, 0.8], bank: [0.26, 0.25, 0.24], rock: [0.36, 0.37, 0.4], rockLo: [0.15, 0.155, 0.175] },
  water: { deep: [0.004, 0.13, 0.17], shallow: [0.07, 0.36, 0.36], foam: 0.4 }, land: [0.36, 0.8, 0.7, 9999],
  trees: { pine: ['#142a1e', '#29462f', '#35604a', '#6b9166'], round: ['#4e4a14', '#8f7f28', '#a58a24', '#e8c645'] }, turning: [0, 0],
  backdrop: { pine: 0.96, count: 420, hills: [38, 26] }, plants: { reeds: 0.25, tall: 0.8, shrubs: 0.7, tallTint: '#93a05c' }, birds: { color: [0.06, 0.07, 0.09], n: 4, r: 55, at: [70, 58, 330] }, ducks: false,
  dress: { rows: [[132, 455, -0.1, 20, 20, 3], [164, 420, 1.2, 15, 15, 2]] },
  fly: [[[70, 46, -300], [60, 0, -372]], [[8, 34, -70], [10, 2, -250]]], sight: [215, 1120], title: { x: 60, y: 2, d: 330, r: 84, h: 16, up: 16, turn: 0.15 },
});

/* A storm has just gone over the moor: slate sky ahead, gold light from behind. */
const storm = make({ dark: true,
  sun: [0.66, 0.36, 0.44], sunColor: [1, 0.74, 0.42], sunPower: 5, skyLight: 0x93a6bd, groundLight: 0x5c5038, fill: 1.5, exposure: 0.92,
  horizon: [0.5, 0.5, 0.48], glow: [1.5, 0.98, 0.48], mid: [0.085, 0.115, 0.165], top: [0.03, 0.042, 0.072], halo: [1, 0.66, 0.3],
  cloudLo: [0.05, 0.065, 0.095], cloudHi: [0.4, 0.38, 0.37], cloudSun: [1.35, 0.9, 0.46], wisp: [0.5, 0.46, 0.44], clouds: 1.25, fog: 0.0011, mist: 0.35, mistTop: 8,
  turf: { roughLo: [0.085, 0.095, 0.04], roughHi: [0.17, 0.165, 0.065], dry: [0.2, 0.1, 0.16], fairLo: [0.095, 0.21, 0.05], fairHi: [0.165, 0.3, 0.075], fringe: [0.13, 0.25, 0.06], sand: [0.82, 0.7, 0.5], bank: [0.07, 0.055, 0.04], rock: [0.27, 0.26, 0.26], rockLo: [0.11, 0.105, 0.11] },
  water: { deep: [0.008, 0.022, 0.03], shallow: [0.06, 0.05, 0.035], foam: 0.5 }, land: [0.32, 0.9, 0.5, 9999], blades: 1.25,
  trees: { pine: ['#121f12', '#26391f', '#37502b', '#6d7c42'], round: ['#3a2f12', '#6f5a22', '#7c6a26', '#b8963a'], bark: ['#2a221c', '#5e5040'] }, turning: [0, 0],
  backdrop: { pine: 0.8, count: 90, hills: [30, 24] }, plants: { reeds: 0.6, tall: 3, shrubs: 1.6, shrub: ['#2c1830', '#5c3862', '#93609c'], tallTint: '#a06aa6' }, birds: { color: [0.03, 0.03, 0.04], n: 9, r: 26, at: [46, 48, 500] }, ducks: false,
  dress: { rows: [[62, 418, 0.9, 15, 18, 3], [10, 412, -0.9, 13, 13, 2]] },
  fly: [[[-34, 34, -300], [40, 6, -440]], [[-12, 30, -70], [6, 4, -260]]], sight: [48, 500], title: { x: 34, y: 9, d: 400, r: 76, h: 12, up: 25, turn: -0.12 },
});

/* Deep winter night: a full moon, frost on everything and the northern lights overhead. */
const night = make({ dark: true,
  sun: [0.62, 0.62, -0.1], sunColor: [0.66, 0.8, 1], sunPower: 2.7, skyLight: 0xa2b6dc, groundLight: 0x5a6c7c, fill: 1.9, exposure: 1.0,
  horizon: [0.1, 0.24, 0.32], glow: [0.24, 0.36, 0.5], mid: [0.03, 0.08, 0.17], top: [0.01, 0.022, 0.07], halo: [0.5, 0.64, 0.9],
  cloudLo: [0.04, 0.08, 0.14], cloudHi: [0.13, 0.22, 0.32], cloudSun: [0.6, 0.75, 1], wisp: [0.08, 0.16, 0.22], clouds: 0.25, stars: 2.2, disc: 1.2, aurora: 0.62, fog: 0.0011, mist: 0.3, mistTop: 5,
  turf: { roughLo: [0.22, 0.31, 0.38], roughHi: [0.44, 0.55, 0.66], dry: [0.5, 0.6, 0.7], fairLo: [0.085, 0.23, 0.09], fairHi: [0.15, 0.34, 0.13], fringe: [0.13, 0.31, 0.12], greenLo: [0.15, 0.4, 0.14], greenHi: [0.22, 0.52, 0.19], teeLo: [0.09, 0.26, 0.14], teeHi: [0.14, 0.35, 0.18], sand: [0.8, 0.7, 0.58], earth: [0.14, 0.17, 0.2], bank: [0.42, 0.53, 0.64], rock: [0.17, 0.2, 0.25], rockLo: [0.07, 0.085, 0.12] },
  water: { deep: [0.004, 0.028, 0.055], shallow: [0.05, 0.2, 0.26], foam: 0.5 }, land: [0.36, 0.8, 0.5, 9999], blades: 0.55,
  trees: { pine: ['#0e2028', '#2c4a58', '#3c6470', '#cfe2f0'], round: ['#0e2028', '#2c4a58', '#3c6470', '#cfe2f0'], bark: ['#1c1a1e', '#4a4650'] }, turning: [0, 0],
  backdrop: { pine: 1, count: 300, hills: [26, 14] }, plants: { reeds: 0, tall: 0.5, shrubs: 0.5, shrub: ['#1c3440', '#4a6c7c', '#a8c4d4'], tallTint: '#a8bccc' }, birds: false, ducks: false,
  dress: { rows: [[-38, 214, -0.7, 17, 18, 3], [-46, 188, -1.4, 14, 12, 2]] },
  fly: [[[34, 26, -120], [-8, 4, -190]], [[10, 24, -30], [-4, 4, -170]]], sight: [-14, 312], title: { x: -4, y: 3, d: 196, r: 62, h: 9, up: 24, turn: 0.25 },
});

/* Warm early morning in the tropics: white clouds, bright lagoon, deep green jungle. */
const jungle = ['#12300f', '#2c5c1c', '#33722a', '#86b444'];
const tropic = make({
  sun: [0.58, 0.52, 0.3], sunColor: [1, 0.89, 0.68], sunPower: 4.8, skyLight: 0xaedcf0, groundLight: 0x6c8448, fill: 1.6, exposure: 0.84,
  horizon: [0.82, 0.9, 0.86], glow: [1.4, 1.14, 0.76], mid: [0.13, 0.52, 0.78], top: [0.025, 0.22, 0.56], halo: [1, 0.84, 0.56],
  cloudLo: [0.7, 0.8, 0.88], cloudHi: [1.28, 1.22, 1.12], cloudSun: [1.35, 1.18, 0.9], clouds: 1.15, fog: 0.0011, mist: 0.55, mistTop: 9,
  turf: { roughLo: [0.05, 0.15, 0.03], roughHi: [0.11, 0.24, 0.045], dry: [0.2, 0.25, 0.06], fairLo: [0.1, 0.26, 0.05], fairHi: [0.17, 0.36, 0.075], fringe: [0.13, 0.3, 0.06], sand: [0.96, 0.86, 0.66], bank: [0.74, 0.62, 0.42], rock: [0.3, 0.29, 0.24], rockLo: [0.12, 0.13, 0.09] },
  water: { deep: [0.004, 0.13, 0.17], shallow: [0.08, 0.42, 0.38], foam: 0.7, shine: 0.36 }, land: [0.4, 0.4, 1.1, 9999],
  trees: { palm: ['#3c3020', '#6a5436', '#3f7f24', '#a3c648'], round: jungle, bark: ['#4e3e2c', '#a08a68'] }, turning: [0, 0],
  backdrop: { pine: 0.42, count: 240, hills: [34, 22] }, plants: { reeds: 0.3, tall: 0.8, shrubs: 2, shrub: ['#123312', '#2f6a20', '#64a836'], tallTint: '#9cba4c' }, birds: { color: [0.9, 0.16, 0.08], n: 7, r: 30, at: [-128, 40, 440] }, ducks: false,
  dress: { rows: [[-150, 446, -1.3, 16, 18, 3], [-128, 464, -0.2, 15, 14, 2]] },
  fly: [[[-52, 44, -300], [-126, 6, -470]], [[-10, 38, -80], [-30, 0, -270]]], sight: [-150, 536], title: { x: -126, y: 5, d: 446, r: 88, h: 9, up: 25, turn: 0.12 },
});

/* Dusk on a volcano: black ground, red sky, light coming up from the lava. */
const char = ['#141013', '#2b2224', '#3a2a28', '#7a4a34'];
const ember = make({ dark: true,
  sun: [-0.6, 0.34, 0.5], sunColor: [1, 0.6, 0.42], sunPower: 3.4, skyLight: 0x9c7a9c, groundLight: 0xc0502c, fill: 2.3, exposure: 0.96,
  horizon: [0.62, 0.2, 0.13], glow: [1.3, 0.42, 0.16], mid: [0.2, 0.07, 0.13], top: [0.045, 0.025, 0.07], halo: [1, 0.44, 0.2],
  cloudLo: [0.09, 0.05, 0.07], cloudHi: [0.5, 0.17, 0.13], cloudSun: [1.2, 0.45, 0.2], wisp: [0.44, 0.15, 0.14], clouds: 0.9, stars: 0.6, disc: 0, fog: 0.0011, mist: 0.25, mistTop: 7,
  turf: { roughLo: [0.05, 0.046, 0.045], roughHi: [0.105, 0.094, 0.085], dry: [0.13, 0.085, 0.065], fairLo: [0.08, 0.2, 0.06], fairHi: [0.14, 0.29, 0.085], fringe: [0.11, 0.25, 0.07], greenLo: [0.15, 0.36, 0.11], greenHi: [0.21, 0.45, 0.145], sand: [0.36, 0.31, 0.3], earth: [0.05, 0.04, 0.04], bank: [0.5, 0.11, 0.03], rock: [0.115, 0.085, 0.085], rockLo: [0.03, 0.023, 0.026] },
  water: { kind: 1, deep: [0.035, 0.016, 0.014], shallow: [1.7, 0.36, 0.045], foam: 0, splash: ['#ffd27a', '#ff7a2a', '#c8301a'], say: 'In the lava' }, land: [0.2, 1, 0.45, 9999], blades: 0.45, strata: 0.45,
  trees: { pine: char, round: char, bark: ['#1a1415', '#3a2e2c'] }, turning: [0, 0], backdrop: { pine: 1, count: 60, hills: [20, 16] }, plants: { reeds: 0, tall: 0.5, shrubs: 0, tallTint: '#6a5148' }, birds: false, ducks: false,
  dress: { rows: [[44, 206, 0.5, 16, 16, 3], [-34, 210, -0.6, 15, 14, 2]] },
  fly: [[[52, 26, -110], [8, 6, -165]], [[12, 34, -26], [6, 4, -150]]], sight: [40, 640], title: { x: 8, y: 5, d: 160, r: 66, h: 10, up: 30, turn: 0.05 },
});

/* A fresh spring morning on the flat: big sky, bright flowers. */
const mills = make({
  sun: [0.6, 0.5, 0.42], sunColor: [1, 0.92, 0.76], sunPower: 4.4, skyLight: 0xb4d8f0, groundLight: 0x7c8c50, fill: 1.65, exposure: 0.86,
  horizon: [0.84, 0.9, 0.92], glow: [1.3, 1.16, 0.88], mid: [0.22, 0.52, 0.82], top: [0.05, 0.24, 0.6], halo: [1, 0.88, 0.62],
  cloudLo: [0.74, 0.8, 0.88], cloudHi: [1.26, 1.22, 1.16], cloudSun: [1.32, 1.2, 0.98], clouds: 1.35, fog: 0.0008, mist: 0.2, mistTop: 5,
  turf: { roughLo: [0.075, 0.17, 0.04], roughHi: [0.14, 0.25, 0.06], dry: [0.22, 0.25, 0.08], bank: [0.12, 0.1, 0.055] }, water: { deep: [0.008, 0.1, 0.16], shallow: [0.05, 0.17, 0.17], foam: 0.3, shine: 0.55 },
  trees: { pine: ['#1c3a18', '#35602a', '#4a7c34', '#8db54e'], round: ['#28491c', '#58842c', '#4f8a34', '#a4cc54'] }, turning: [0, 0], backdrop: { pine: 0.55, count: 60, hills: [3, 3] }, plants: { reeds: 1.4, tall: 0.6, shrubs: 0.6, tallTint: '#a8b860' }, birds: { color: [0.96, 0.96, 0.94], n: 8, r: 40, at: [0, 30, 330] },
  dress: { rows: [[-32, 408, -0.9, 16, 18, 3], [14, 412, 0.7, 14, 14, 2]] },
  fly: [[[34, 34, -300], [-6, 3, -384]], [[8, 30, -60], [4, 0, -240]]], sight: [24, 462], title: { x: -4, y: 4, d: 392, r: 66, h: 10, up: 19, turn: -0.3 },
});

/* Mid-morning in an old forest: green shade, gold light through the crowns. */
const giants = make({ dark: true,
  sun: [-0.5, 0.72, -0.42], sunColor: [1, 0.86, 0.6], sunPower: 4.4, skyLight: 0x9cc4b8, groundLight: 0x5c6a34, fill: 1.75, exposure: 0.92,
  horizon: [0.68, 0.78, 0.62], glow: [1.5, 1.2, 0.62], mid: [0.32, 0.56, 0.6], top: [0.12, 0.32, 0.48], halo: [1, 0.84, 0.48], clouds: 0.5, fog: 0.0021, mist: 0.75, mistTop: 14,
  turf: { roughLo: [0.055, 0.115, 0.03], roughHi: [0.11, 0.175, 0.045], dry: [0.2, 0.125, 0.06], earth: [0.15, 0.085, 0.045], bank: [0.09, 0.07, 0.04] }, water: { deep: [0.01, 0.045, 0.045], shallow: [0.07, 0.09, 0.045], foam: 0.4 },
  trees: { giant: ['#1d3a18', '#3c6a2a', '#447a32', '#9cbc52'], elder: ['#1d3a18', '#3c6a2a', '#3f7430', '#94b650'], pine: ['#15301a', '#2c5228', '#3f7238', '#7ba04c'], bark: ['#4a2517', '#a0603c'] }, turning: [0, 0], backdrop: { pine: 0.6, count: 150, hills: [24, 14] }, plants: { reeds: 0.7, tall: 1.6, shrubs: 1.8, shrub: ['#163312', '#33661f', '#5f9434'], tallTint: '#7da03e' }, birds: false,
  dress: { rows: [[76, 498, 0.3, 16, 18, 3], [36, 492, -0.7, 14, 13, 2]] },
  fly: [[[4, 40, -330], [62, 6, -480]], [[-6, 24, -70], [-16, 8, -240]]], sight: [82, 546], title: { x: 68, y: 6, d: 492, r: 92, h: 7, up: 40, turn: -0.12 },
});

/* Sunrise above the clouds. */
const cloud = make({
  sun: [-0.62, 0.3, -0.6], sunColor: [1, 0.78, 0.56], sunPower: 3.9, skyLight: 0xc4c0ec, groundLight: 0xd8b8b8, fill: 2.1, exposure: 0.9,
  horizon: [1.02, 0.78, 0.68], glow: [1.75, 1.05, 0.6], mid: [0.42, 0.52, 0.82], top: [0.1, 0.2, 0.56], halo: [1, 0.72, 0.42],
  cloudLo: [0.7, 0.58, 0.72], cloudHi: [1.2, 0.98, 0.88], cloudSun: [1.5, 1.06, 0.66], wisp: [1.05, 0.84, 0.8], clouds: 0.5, stars: 0.35, disc: 1, fog: 0.0009, mist: 0, mistTop: 1,
  turf: { roughLo: [0.07, 0.15, 0.05], roughHi: [0.135, 0.225, 0.075], dry: [0.24, 0.22, 0.12], bank: [0.42, 0.35, 0.36], rock: [0.42, 0.35, 0.35], rockLo: [0.19, 0.155, 0.17], sand: [0.92, 0.8, 0.68] },
  water: { kind: 2, deep: [0.5, 0.44, 0.62], shallow: [1.12, 0.94, 0.88], foam: 0, splash: ['#ffffff', '#ffeede', '#e6dcf0'], say: 'Lost in the clouds' }, land: [0.2, 1, 0.3, 9999], blades: 0.9,
  trees: { round: ['#5c2f52', '#a8648c', '#cc7ca2', '#ffd0dc'], pine: ['#5c2f52', '#a8648c', '#cc7ca2', '#ffd0dc'], bark: ['#33262a', '#6a5254'] }, turning: [0, 0],
  backdrop: { pine: 0, count: 0, hills: [0, 0] }, plants: { reeds: 0, tall: 0.12, shrubs: 0.4, shrub: ['#24401c', '#4a7030', '#e08aa8'], tallTint: '#c8b07a' }, birds: { color: [0.96, 0.92, 0.9], n: 7, r: 34, at: [10, 24, 150] }, ducks: false,
  dress: { rows: [[-6, 154.2, 0.08, 11, 7, 1]] },
  fly: [[[34, 30, -92], [-5, 8, -139]], [[14, 24, 14], [-2, 9, -120]]], sight: [16, 420], title: { x: -5, y: 9, d: 139, r: 58, h: 13, up: 13, turn: 0.2 },
});

/* Harvest time, an hour before sunset. */
const vine = make({
  sun: [-0.72, 0.36, 0.34], sunColor: [1, 0.72, 0.42], sunPower: 4.9, skyLight: 0xb0c2e0, groundLight: 0x9a7a40, fill: 1.5, exposure: 0.88,
  horizon: [1, 0.8, 0.56], glow: [1.6, 1, 0.48], mid: [0.3, 0.5, 0.74], top: [0.07, 0.22, 0.52], halo: [1, 0.68, 0.32],
  cloudLo: [0.7, 0.58, 0.6], cloudHi: [1.24, 1, 0.8], cloudSun: [1.45, 1.02, 0.6], wisp: [1, 0.84, 0.7], clouds: 0.6, fog: 0.0012, mist: 0.35, mistTop: 12,
  turf: { roughLo: [0.13, 0.145, 0.045], roughHi: [0.24, 0.215, 0.075], dry: [0.38, 0.28, 0.11], fairLo: [0.12, 0.225, 0.055], fairHi: [0.195, 0.31, 0.08], fringe: [0.15, 0.265, 0.065], earth: [0.27, 0.17, 0.09], rock: [0.46, 0.36, 0.24], rockLo: [0.22, 0.16, 0.1] }, land: [0.13, 0.75, 0.5, 9999],
  trees: { cypress: ['#16270f', '#2b431a', '#33501f', '#6b8638'], round: ['#3a4020', '#6f7440', '#6d7640', '#b4b478'], bark: ['#3f3022', '#8a7256'] }, turning: [0, 0],
  backdrop: { pine: 0.75, count: 110, hills: [30, 22] }, plants: { reeds: 0, tall: 1.2, shrubs: 0.7, shrub: ['#343818', '#6c6c30', '#a89c50'], tallTint: '#d2b060' }, birds: { color: [0.06, 0.05, 0.05], n: 9, r: 40, at: [100, 58, 400] }, ducks: false,
  dress: { rows: [[146, 372, 0.9, 16, 18, 3], [98, 368, -0.9, 13, 12, 2]] },
  fly: [[[60, 42, -220], [122, 14, -345]], [[-14, 32, -70], [16, 8, -240]]], sight: [158, 462], title: { x: 128, y: 14, d: 354, r: 74, h: 7, up: 22, turn: -0.18 },
});

/* Just after dawn on a wild beach: pink sky, long shadows. */
const cove = make({
  sun: [0.66, 0.3, -0.4], sunColor: [1, 0.74, 0.54], sunPower: 4.2, skyLight: 0xc0bce8, groundLight: 0xb08a70, fill: 1.9, exposure: 0.9,
  horizon: [1.05, 0.72, 0.62], glow: [1.75, 1.0, 0.56], mid: [0.5, 0.46, 0.72], top: [0.12, 0.2, 0.5], halo: [1, 0.68, 0.4],
  cloudLo: [0.6, 0.44, 0.58], cloudHi: [1.2, 0.84, 0.76], cloudSun: [1.6, 1, 0.6], wisp: [1.08, 0.74, 0.72], clouds: 0.9, stars: 0.2, fog: 0.001, mist: 0.15, mistTop: 5,
  turf: { roughLo: [0.14, 0.165, 0.06], roughHi: [0.25, 0.25, 0.1], dry: [0.44, 0.34, 0.18], fairLo: [0.115, 0.235, 0.07], fairHi: [0.185, 0.315, 0.1], sand: [0.98, 0.82, 0.62], earth: [0.4, 0.3, 0.18], bank: [0.84, 0.66, 0.47], rock: [0.42, 0.34, 0.3], rockLo: [0.2, 0.16, 0.15] },
  water: { deep: [0.02, 0.1, 0.2], shallow: [0.1, 0.36, 0.4], foam: 1.1, shine: 0.3 }, land: [0.24, 0.8, 2.3, 9999], blades: 1.1,
  trees: { palm: ['#3c3020', '#6a5436', '#48782a', '#b0c04e'], round: ['#26401a', '#57702c', '#5c7c34', '#a8b458'], bark: ['#4e3e2c', '#a48c6c'] }, turning: [0, 0],
  backdrop: { pine: 0.75, count: 130, hills: [16, 12] }, plants: { reeds: 0, tall: 2.4, shrubs: 1, shrub: ['#2a3f1a', '#5c7030', '#a09a50'], tallTint: '#cbb070' }, birds: { color: [0.95, 0.9, 0.9], n: 9, r: 34, at: [74, 34, 300] }, ducks: false,
  dress: { rows: [[12, 494, -0.7, 16, 18, 3], [58, 500, 0.6, 12, 12, 2]] },
  fly: [[[10, 42, -330], [42, 4, -470]], [[-24, 34, -80], [24, 0, -270]]], sight: [74, 292], title: { x: 52, y: 4, d: 282, r: 64, h: 7, up: 17, turn: -0.5 },
});

/* High noon in a marble quarry: white stone, hard blue shadows, turquoise water. */
const quarry = make({
  sun: [-0.52, 0.72, 0.2], sunColor: [1, 0.95, 0.86], sunPower: 4.1, skyLight: 0xb4d2f4, groundLight: 0xc8c2b4, fill: 1.6, exposure: 0.8,
  horizon: [0.7, 0.82, 0.92], glow: [1, 0.98, 0.92], mid: [0.13, 0.42, 0.8], top: [0.02, 0.15, 0.5], halo: [1, 0.94, 0.8],
  cloudLo: [0.72, 0.8, 0.9], cloudHi: [1.25, 1.24, 1.22], cloudSun: [1.3, 1.26, 1.15], clouds: 0.55, fog: 0.0008, mist: 0, mistTop: 1,
  turf: { roughLo: [0.19, 0.195, 0.1], roughHi: [0.36, 0.35, 0.22], dry: [0.68, 0.64, 0.54], sand: [0.96, 0.92, 0.84], earth: [0.6, 0.56, 0.48], bank: [0.8, 0.77, 0.7], rock: [0.84, 0.82, 0.77], rockLo: [0.56, 0.55, 0.53] },
  water: { deep: [0.004, 0.17, 0.2], shallow: [0.1, 0.52, 0.48], foam: 0.5, shine: 0.42 }, land: [0.1, 1, 1.2, 9999], blades: 0.5, strata: 0.55,
  trees: { cypress: ['#16270f', '#2b431a', '#33501f', '#6b8638'], round: ['#3a4020', '#6f7440', '#6d7640', '#b4b478'], bark: ['#3f3022', '#8a7256'] }, turning: [0, 0],
  backdrop: { pine: 1, count: 0, hills: [16, 12] }, plants: { reeds: 0, tall: 0.5, shrubs: 0.5, shrub: ['#343c1c', '#6a7434', '#a8a860'], tallTint: '#c8b880' }, birds: { color: [0.06, 0.06, 0.08], n: 6, r: 34, at: [0, 54, 190] }, ducks: false,
  dress: { rows: [[33, 208, 0.75, 14, 14, 2], [-2, 214, -0.3, 10, 10, 2]] },
  fly: [[[-44, 34, -100], [13, 10, -200]], [[14, 46, -16], [10, 4, -176]]], sight: [14, 243], title: { x: 12, y: 12, d: 200, r: 66, h: 14, up: 12, turn: 0.2 },
});

/* A silver afternoon on the cliffs: sea mist, wet black rock and very green grass. */
const pipes = make({
  sun: [-0.55, 0.42, 0.5], sunColor: [1, 0.93, 0.8], sunPower: 3.5, skyLight: 0xb4c4d0, groundLight: 0x5a6a50, fill: 2.0, exposure: 0.92,
  horizon: [0.62, 0.7, 0.74], glow: [1.1, 1.02, 0.86], mid: [0.32, 0.43, 0.52], top: [0.13, 0.22, 0.32], halo: [0.9, 0.88, 0.78],
  cloudLo: [0.34, 0.4, 0.46], cloudHi: [0.88, 0.92, 0.94], cloudSun: [1.25, 1.16, 0.98], wisp: [0.78, 0.82, 0.84], clouds: 1.25, fog: 0.0019, mist: 0.5, mistTop: 14,
  turf: { roughLo: [0.055, 0.15, 0.035], roughHi: [0.115, 0.24, 0.055], dry: [0.2, 0.23, 0.08], fairLo: [0.09, 0.24, 0.055], fairHi: [0.155, 0.335, 0.085], bank: [0.075, 0.08, 0.08], rock: [0.19, 0.2, 0.215], rockLo: [0.08, 0.085, 0.095], sand: [0.72, 0.68, 0.6] },
  water: { deep: [0.01, 0.06, 0.085], shallow: [0.12, 0.26, 0.26], foam: 1.8, shine: 0.45 }, land: [0.2, 1, 1.6, 9999], blades: 1.4,
  trees: { juniper: ['#16240f', '#33471f', '#3c5526', '#7c8a48'], round: ['#1c2f14', '#40592a', '#466030', '#8c9a54'], bark: ['#2e2822', '#6a6052'] }, turning: [0, 0],
  backdrop: { pine: 0.6, count: 50, hills: [26, 18] }, plants: { reeds: 0, tall: 2.6, shrubs: 1, shrub: ['#22341a', '#586a2e', '#d8b63a'], tallTint: '#a8b070' }, birds: { color: [0.94, 0.95, 0.96], n: 12, r: 32, at: [84, 34, 250] }, ducks: false,
  dress: { rows: [[24, 312, -0.6, 14, 16, 3], [62, 314, 0.5, 11, 10, 2]] },
  fly: [[[-26, 44, -196], [44, 20, -300]], [[-10, 44, -30], [30, 16, -230]]], sight: [44, 346], title: { x: 46, y: 31, d: 300, r: 78, h: 10, up: 14, turn: -0.35 },
});

/* Friday night on the waterfront: floodlit grass and the whole city shining in the harbor. */
const harbor = make({ dark: true,
  sun: [0.5, 0.62, 0.42], sunColor: [1, 0.92, 0.8], sunPower: 2.9, skyLight: 0x8a90d0, groundLight: 0x4a3c50, fill: 1.7, exposure: 1.0,
  horizon: [0.3, 0.15, 0.24], glow: [0.42, 0.22, 0.26], mid: [0.04, 0.036, 0.115], top: [0.008, 0.011, 0.042], halo: [0.3, 0.3, 0.42],
  cloudLo: [0.07, 0.05, 0.12], cloudHi: [0.24, 0.14, 0.24], cloudSun: [0.4, 0.26, 0.34], wisp: [0.2, 0.12, 0.2], clouds: 0.5, stars: 1.6, disc: 0, fog: 0.0009, mist: 0.2, mistTop: 4,
  turf: { roughLo: [0.045, 0.125, 0.05], roughHi: [0.09, 0.2, 0.075], dry: [0.13, 0.15, 0.08], fairLo: [0.08, 0.215, 0.07], fairHi: [0.145, 0.32, 0.105], sand: [0.84, 0.74, 0.58], bank: [0.13, 0.12, 0.13], rock: [0.2, 0.19, 0.22], rockLo: [0.09, 0.085, 0.1] },
  water: { deep: [0.004, 0.01, 0.03], shallow: [0.03, 0.045, 0.07], foam: 0.25, splash: ['#cfd8ff', '#8f9ad0', '#ffd9a0'] }, land: [0.3, 0.9, 0.8, 9999],
  trees: { round: ['#12281c', '#2c5034', '#2c5838', '#5c8450'], palm: ['#2c2620', '#5a4a3a', '#2c5c3a', '#7a9a50'], bark: ['#2a2226', '#5c4c4c'] }, turning: [0, 0],
  backdrop: { pine: 0.3, count: 40, hills: [7, 5] }, plants: { reeds: 0, tall: 0.4, shrubs: 1, shrub: ['#14261c', '#2c4a34', '#c05a7a'], tallTint: '#7a8a68' }, birds: false, ducks: false,
  dress: { rows: [[-6, 472, 0.55, 16, 20, 3], [-42, 464, -0.8, 13, 14, 3]] },
  fly: [[[40, 34, -330], [-22, 10, -450]], [[14, 34, -70], [-10, 6, -260]]], sight: [-120, 640], title: { x: -20, y: 14, d: 440, r: 64, h: 8, up: 27, turn: 0.25 },
});

export const THEMES = { 'old-oak': oak, 'lantern-island': lantern, 'redleaf-river': redleaf, 'salt-wind': salt, 'copper-canyon': copper, snowline: snow, stormkeep: storm, 'northern-light': night, 'sunken-temple': tropic, 'ember-crater': ember, millwater: mills, 'giants-hollow': giants, 'cloud-nine': cloud, 'vintners-bend': vine, 'castaway-cove': cove, 'white-quarry': quarry, 'organ-pipes': pipes, 'harbor-lights': harbor };
export const themeOf = (def) => THEMES[def.id] || oak;
