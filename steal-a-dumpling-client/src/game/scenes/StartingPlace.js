// The whole map: the checkered safe zone, brick walls with grass on top, the forest,
// the shops and the player plots.

import * as THREE from 'three';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { makeTextPlane, RAINBOW } from '../util/canvasText.js';
import { DECOR_TREES, PLOTS, SHOPS, TREES, WORLD, ZONES, ZONE_DEPTH, pickWeighted, zoneAt } from '../../shared/gameData.js';
import { addDecorTree } from '../entities/Trees.js';
import { addForestLandmark, castleBit, cloudPuff, floatingIsland, gemBit, mushroomCluster, oceanBit, skyBit, volcanoBit } from '../entities/ForestLandmarks.js';
import { addWhirlwinds } from '../entities/SkyStage.js';
import { addCanals, addCircuitFloor, addLateLandmark, addLateStageFx, cyberBit, dreamBit, japanBit, ninjaBit } from '../entities/LateStages.js';
import { EggNodeView } from '../entities/EggNodes.js';
import { PlotView } from '../entities/PlayerBase.js';
import { SmokeSystem } from '../entities/Smoke.js';
import { addSellExtras } from '../entities/PlazaExtras.js';
import { addFreePad, addGlowRing, addLeaderboards, addStall } from '../entities/Shops.js';
import { addDumplingSteamer } from '../entities/DumplingSteamer.js';
import { addLuckyWheel } from '../entities/LuckyWheel.js';
import { glowMap } from '../entities/Effects.js';

const { halfX, southZ, lineZ, northZ, openingHalf, wallHeight } = WORLD;
const startHalf = WORLD.startHalfX; // the Starting Place is wider than the track
const GROUND_TILE = 12;
const WALL_BLOCK_DEPTH = 2.6;
const WALL_BLOCK_GAP = 0.5;
const PLATEAU_TILE = 20;
const PLATEAU_WIDTH = 60;
const NORTH_WALL_DEPTH = 12;
const CLIFF_START_Z = WORLD.lineZ - NORTH_WALL_DEPTH; // the track's tall rock walls start behind the front wall
// The Starting Place walls: big brown blocks in columns of uneven height, snow on top and drifts of
// snow along the bottom. Change WALL_BROWNS to change the wall's colour.
const WALL_BROWNS = ['#8a5634', '#7b4a2b', '#96603c', '#6e4126', '#a06a44', '#84512f'];
const MORTAR = '#3a2214';
const WALL_COLUMN_WIDTH = [9, 22];  // how wide each column of blocks is
const WALL_BLOCK_TALL = [14, 26];   // how tall each block in a column is
const WALL_TOP_VARY = [-7, 5];      // each column's top, relative to wallHeight
const SNOW_SHADES = ['#ffffff', '#f3f8ff', '#e6f0fb'];
const SNOW_DRIFT_TALL = [4, 11]; // snow piled against the bottom of the wall
const SNOW_DRIFT_DEEP = [4, 8];
// The forest's side walls: tall cliffs of rough rock blocks, grass on top, tall trees along the edge.
const FOREST_WALL_HEIGHT = 80;
const ROCK = ['#6f7378', '#5f6368', '#80858a', '#53575c', '#8e9398', '#676b70'];
const ROCK_BACK = '#3c3f43';
// The track's walls, either side of it all the way along: big grey stone blocks stacked in columns
// of different widths and heights, with snow on top of each column.
const TRACK_WALL_STYLE = {
  colors: ROCK, mortar: ROCK_BACK, depth: 7,
  columnWidth: [14, 32], blockTall: [18, 40], topVary: [-22, 14], jut: 2.5, baseSnow: false,
};
// Stages can have their own wall (zone.wall): stage 1 dark maroon brick with grass on top,
// stage 2 sandstone with sand on top. Both keep a fairly even top, like big built walls.
const ZONE_WALL_STYLES = {
  // stage 2: big flat blue blocks like the sea floor, a pale sandy top
  ocean: {
    colors: ['#3f8fd6', '#4a9be0', '#3787cc', '#5aa6e6', '#4494da'], mortar: '#1f5a9a', depth: 7,
    columnWidth: [16, 28], blockTall: [14, 22], topVary: [-2, 2], jut: 0.6, baseSnow: false, cap: '#e8dcbc', drips: false,
  },
  // stage 4: pale blue-grey blocks in a soft checker like a wall of cloud-stone, white on top
  cloud: {
    colors: ['#d0dcf2', '#dbe5f8', '#c4d2ec', '#e4ecfa', '#c8d6ee'], mortar: '#8a9cc4', depth: 7,
    columnWidth: [16, 28], blockTall: [14, 22], topVary: [-3, 3], jut: 0.8, baseSnow: false, cap: '#ffffff', drips: false,
  },
  // stage 5: big blocks of dusky red-brown in a checker, like the volcano's floor but darker
  volcanic: {
    colors: ['#9a5248', '#8c4a40', '#a45a4e', '#84443a', '#965046'], mortar: '#5a2a22', depth: 7,
    columnWidth: [18, 28], blockTall: [16, 24], topVary: [-2, 2], jut: 0.5, baseSnow: false, cap: '#7a3a30', drips: false,
  },
  // stage 6: dark blue-grey castle stone, level along the top (battlements stand on it)
  castle: {
    colors: ['#565c84', '#5e648c', '#50567c', '#62689a', '#585e86'], mortar: '#2e3250', depth: 7,
    columnWidth: [16, 26], blockTall: [12, 20], topVary: [0, 0], jut: 0.4, baseSnow: false, cap: '#6a70a0', drips: false,
  },
  // stage 3: big flat purple blocks, a darker purple top
  amethyst: {
    colors: ['#8a72d6', '#957ee0', '#7e66cc', '#a08ae6', '#8670d2'], mortar: '#4a3a8a', depth: 7,
    columnWidth: [16, 28], blockTall: [14, 22], topVary: [-2, 2], jut: 0.6, baseSnow: false, cap: '#5a4a9a', drips: false,
  },
  // stage 7: deep navy blocks in a soft checker, like a night sky (stars are drawn on them)
  dream: {
    colors: ['#2a3478', '#26306e', '#303a84', '#232c66', '#2c3680'], mortar: '#161c48', depth: 7,
    columnWidth: [16, 28], blockTall: [14, 22], topVary: [-2, 2], jut: 0.5, baseSnow: false, cap: '#3a4490', drips: false,
  },
  // stage 8: dark navy panels, level along the top (neon signs and circuits are drawn on them)
  cyber: {
    colors: ['#1e2656', '#222a5e', '#1a2250', '#262f66', '#1c2454'], mortar: '#10142e', depth: 7,
    columnWidth: [18, 30], blockTall: [14, 22], topVary: [0, 0], jut: 0.3, baseSnow: false, cap: '#5ff0ff', drips: false,
  },
  // stage 9: white plaster walls, a soft grey checker, a teal top
  japan: {
    colors: ['#eef2f2', '#e4eaea', '#f4f6f6', '#dce4e4', '#e8eeee'], mortar: '#b8c4c4', depth: 7,
    columnWidth: [16, 28], blockTall: [14, 22], topVary: [0, 0], jut: 0.3, baseSnow: false, cap: '#4aa8a8', drips: false,
  },
  // stage 10: dark wood and charcoal, a red top
  ninja: {
    colors: ['#2e2628', '#352c2e', '#282022', '#3a3032', '#302729'], mortar: '#140e10', depth: 7,
    columnWidth: [14, 24], blockTall: [12, 20], topVary: [0, 0], jut: 0.5, baseSnow: false, cap: '#c8202a', drips: false,
  },
  // stage 1: big flat blocks of green, light and dark like the ground, grass on top
  meadow: {
    colors: ['#4fae55', '#58b85e', '#48a24e', '#5cbc62', '#52b058'], mortar: '#2f7a36', depth: 7,
    columnWidth: [16, 28], blockTall: [14, 22], topVary: [-2, 2], jut: 0.6, baseSnow: false, cap: '#6fd06a', drips: false,
  },
  maroon: {
    colors: ['#7a2533', '#86293a', '#6c1f2c', '#923042', '#74222f'], mortar: '#3e0f18', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#5cc84a', drips: false,
  },
  obsidian: {
    colors: ['#1a1224', '#221832', '#140e1c', '#2a1e3c', '#1e1428'], mortar: '#08050c', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-6, 6], jut: 1.5, baseSnow: false, cap: '#6a3aa8', drips: false,
  },
  lavaRock: {
    colors: ['#7a1a1e', '#8a2024', '#6a1418', '#942a2a', '#701a1e'], mortar: '#2a0608', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#3a1a1c', drips: false,
  },
  earth: {
    colors: ['#6a3a24', '#5e3420', '#74422a', '#56301e', '#6e3e26'], mortar: '#2a160c', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#4caf50', drips: false,
  },
  ice: {
    colors: ['#e6eef8', '#d6e3f2', '#c8d8ec', '#eef4fb', '#bcd0e8'], mortar: '#7a90b0', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#ffffff', drips: true,
  },
  reef: {
    colors: ['#2a4fa8', '#3460c0', '#203f90', '#3a6ad0', '#2a55b0'], mortar: '#122a60', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#f2dc8a', drips: false,
  },
  chocolate: {
    colors: ['#6a3a24', '#7a4a2e', '#5a3020', '#84502f', '#623622'], mortar: '#2e170c', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#ff9fd0', drips: true,
  },
  sandstone: {
    colors: ['#c99a5c', '#bb8b4c', '#d4a86a', '#ad7d42', '#c2925a'], mortar: '#6e4a24', depth: 7,
    columnWidth: [12, 24], blockTall: [10, 18], topVary: [-3, 3], jut: 1, baseSnow: false, cap: '#e8d49a', drips: false,
  },
};
const SNOW_CAP = 1.4; // the snow slab lying on top of every wall
// The Starting Place wall is a half circle round (0, lineZ), the middle of the frames' half ring:
// ARC_R to the wall's middle line, from the east end of the front wall (angle 0) round the back
// (south) to its west end (angle 180), ARC_LENGTH long.
const ARC_R = startHalf + 1;
const ARC_LENGTH = Math.PI * ARC_R;
const ARC_BAND = 34; // the snowy ground behind the curved wall is laid in a band this deep before the square tiles
// The two leaderboards hang side by side on the front wall, right of the track opening, facing the
// spawn (x = the middle of each board). That stretch of wall is kept flat for them.
const LEADERBOARDS = [
  { x: 262, title: 'MOST CASH/S', color: '#46e24a' },
  { x: 312, title: 'DUMPLINGS STOLEN', color: '#ffc531' },
];
const LEADERBOARD_BASE_Y = 5;
const BOARDS_WALL_STRETCH = [235, 340]; // x range of the east front wall kept flat for the boards
const LIME = ['#ffffff', '#eef5fd']; // the plateau tops behind the walls: snow
const PLATEAU_SIDE = '#6b4329';

const BEACH_DEPTH = 60; // the Water forest starts with a strip of sandy beach

const START_GROUND = ['#51ea1f', '#45de18']; // the Starting Place's own green checker

function groundColor(i, j, z) {
  const zone = zoneAt(z);
  if (!zone) return START_GROUND[(i + j) % 2];
  const colors = zone.beach && z > zone.maxZ - BEACH_DEPTH ? zone.beach : zone.ground;
  return colors[(i + j) % 2];
}

// The sea floor: coral clusters in bright colours, swaying-looking seaweed, starfish and shells.
function addCoral(v, x, z, rnd) {
  const kind = rnd();
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  if (kind < 0.35) {
    // branching coral: a few blocky fingers of one colour
    const color = pick(['#ff5fa8', '#c46bff', '#ffd21f', '#ff3b3b', '#ff8a3a']);
    for (let i = 0; i < 4; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 1.4;
      v.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.9, 2 + rnd() * 3.5, 0.9, color, { rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 });
    }
  } else if (kind < 0.6) {
    // seaweed: tall thin green strands
    for (let i = 0; i < 3; i++) {
      const h = 4 + rnd() * 6;
      const dx = (rnd() - 0.5) * 2, dz = (rnd() - 0.5) * 2;
      v.box(x + dx, 0, z + dz, 0.5, h * 0.55, 0.5, pick(['#2fbf6a', '#1f9a5a', '#5fd68a']), { rz: (rnd() - 0.5) * 0.3 });
      v.box(x + dx + 0.3, h * 0.5, z + dz, 0.45, h * 0.5, 0.45, pick(['#2fbf6a', '#5fd68a']), { rz: (rnd() - 0.5) * 0.6 });
    }
  } else if (kind < 0.8) {
    // brain / block coral
    const s = 1.4 + rnd() * 1.8;
    v.box(x, 0, z, s * 1.4, s, s * 1.2, pick(['#ff7ab8', '#a86aff', '#ffb02e', '#5fd6c8']), { ry: rnd() * 3 });
  } else if (kind < 0.92) {
    // starfish
    const color = pick(['#ff8a3a', '#ff5fa8', '#ffd21f']);
    for (let i = 0; i < 5; i++) v.box(x, 0, z, 0.6, 0.35, 2.4, color, { ry: (i / 5) * Math.PI * 2 });
  } else {
    // a shell
    v.box(x, 0, z, 1.6, 0.8, 1.3, pick(['#fff0e0', '#ffd8e8']), { ry: rnd() * 3 });
  }
}

// Checkered ground: the forests are halfX wide, the Starting Place (south of lineZ) startHalf wide.
function addGround(v) {
  const tiles = (half, fromZ, toZ) => {
    let i = 0;
    for (let x = -half; x < half; x += GROUND_TILE, i++) {
      let j = 0;
      for (let z = fromZ; z < toZ; z += GROUND_TILE, j++) {
        const w = Math.min(GROUND_TILE, half - x), d = Math.min(GROUND_TILE, toZ - z);
        v.box(x + w / 2, -2, z + d / 2, w, 2, d, groundColor(i, j, z));
      }
    }
  };
  tiles(halfX, northZ, lineZ);
  tiles(startHalf, lineZ, southZ);
  // the cliff of the island under the map, seen from the north edge
  v.box(0, -34, (northZ + southZ) / 2, startHalf * 2 + PLATEAU_WIDTH * 2, 32, southZ - northZ + PLATEAU_WIDTH, '#a65032');
}

// No road through the stages: each stage's own ground runs all the way across (the middle is only
// kept clear of trees and props, see ROAD_HALF). Just the red line where the Safe Zone ends.
function addPath(v) {
  v.box(0, -0.9, lineZ, openingHalf * 2, 1, 1.6, '#e4243b');
}

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// The Starting Place wall (and, with TRACK_WALL_STYLE, the track walls): columns of big stacked blocks, each column a different width and height
// so the top edge goes up and down, in a few shades of brown (some blocks stick out a little).
// Snow lies on top of every column with a few short drips, and drifts of snow pile up along the
// bottom of the inner face. Along `clear` (where boards hang) the face is kept flat and the snow low.
// inner = the side of the wall players see (+1 or -1).
// The Starting Place wall's look; the track walls use TRACK_WALL_STYLE (same idea, bigger grey stone).
// The Starting Place wall: big chunky blocks, golden yellow mixed with toasty browns, each column a
// different height (a tall one, a low one, a middling one...), and melted cheese with chilli bits
// lying over every top and running down the face in drips.
const START_WALL_STYLE = {
  colors: ['#e2b24c', '#cf9a3c', '#b7823a', '#e9c35e', '#a8702f', '#d6a748', '#c08a3e', '#956232'],
  mortar: '#5a3418', depth: WALL_BLOCK_DEPTH + 1,
  columnWidth: [22, 38], blockTall: [18, 32], topVary: [-18, 10], jut: 1.4, baseSnow: false,
  cheese: true,
};
const CHEESE = ['#ffd23a', '#ffc72a', '#ffdb55', '#f8bf24'];
const CHEESE_DEEP = '#f0a81c';        // the shadowed edge of the cheese
const CHILLI = ['#d8261a', '#e8401e', '#b81c14', '#ff6a1a', '#3f9a2c']; // red flakes, orange, a green bit
const CHEESE_DRIP = [6, 34];          // how far a drip runs down the face

// axis 'arc': the wall bends round the half circle about (0, lineZ); fixed is its radius, from / to
// are distances along it from the east end (angle 0) and inner = -1 (the players are inside).
// clear can be one [from, to] range or a list of them.
function addWallRun(v, axis, fixed, from, to, height, inner, clear = null, style = START_WALL_STYLE) {
  const { colors, mortar, depth: DEPTH, columnWidth, blockTall, topVary, jut: JUT, baseSnow, cap = '#ffffff', drips = true } = style;
  const rnd = seededRandom(Math.abs(Math.round(fixed * 7 + from * 3)) + 11);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const range = ([lo, hi]) => lo + rnd() * (hi - lo);
  // offset moves a box towards the inner side (players' side) of the wall's middle line
  const place = (along, y, length, h, depth, color, offset = 0) => {
    const at = fixed + inner * offset;
    if (axis === 'z') v.box(at, y, along, depth, h, length, color);
    else if (axis === 'x') v.box(along, y, at, length, h, depth, color);
    else {
      const a = along / fixed; // the box's length runs along the curve there
      v.box(at * Math.cos(a), y, lineZ + at * Math.sin(a), length, h, depth, color, { ry: -a - Math.PI / 2 });
    }
  };
  const clears = !clear ? [] : Array.isArray(clear[0]) ? clear : [clear];
  const inClear = (a, b) => clears.some((c) => b > c[0] - 2 && a < c[1] + 2);
  const half = DEPTH / 2;

  // dark backing seen through the gaps (in short pieces round a curve)
  const backingStep = axis === 'arc' ? 24 : to - from;
  for (let a = from; a < to - 0.01; a += backingStep) {
    const len = Math.min(backingStep, to - a);
    place(a + len / 2, 0, len + (axis === 'arc' ? 0.6 : 0), height - 4, DEPTH * 0.55, mortar);
  }

  for (let a = from; a < to - 0.5;) {
    let w = Math.min(range(columnWidth), to - a);
    if (to - a - w < columnWidth[0] * 0.6) w = to - a; // no thin sliver left at the end
    const flat = inClear(a, a + w);
    const colH = height + Math.round(range(topVary));
    // the column: big blocks stacked to its height, the last one never too thin
    for (let y = 0; y < colH - 0.5;) {
      let h = Math.min(range(blockTall), colH - y);
      if (colH - y - h < blockTall[0] * 0.5) h = colH - y;
      const jut = flat ? 0 : rnd() * rnd() * JUT; // mostly flush, a few stick out
      place(a + w / 2, y + WALL_BLOCK_GAP / 2, w - WALL_BLOCK_GAP, h - WALL_BLOCK_GAP, DEPTH + jut, pick(colors), jut / 2);
      y += h;
    }
    if (style.cheese) {
      addCheeseTop(place, rnd, pick, a, w, colH, DEPTH, flat);
      a += w;
      continue;
    }
    // snow on top of the column, hanging a little over both faces, and a short drip or two
    place(a + w / 2, colH - 0.4, w + 0.4, SNOW_CAP, DEPTH + 1.8, cap);
    if (!flat && drips) {
      for (let d = 0; d < 2; d++) {
        if (rnd() < 0.45) continue;
        const dw = 1.6 + rnd() * 2.4, at = a + 1 + rnd() * Math.max(0, w - dw - 2);
        const drop = 1.5 + rnd() * rnd() * 7;
        place(at + dw / 2, colH - drop, dw, drop, 0.9, pick(SNOW_SHADES), half + 0.6);
      }
    }
    a += w;
  }

  // snow drifts along the bottom of the inner face: uneven mounds with a lower step in front
  if (!baseSnow) return;
  for (let a = from; a < to - 1;) {
    const w = Math.min(6 + rnd() * 12, to - a);
    const low = inClear(a, a + w);
    const h = low ? 1 + rnd() * 1.5 : range(SNOW_DRIFT_TALL);
    const depth = range(SNOW_DRIFT_DEEP);
    // a tall back part against the wall, a lower middle step and a thin edge in front
    place(a + w / 2, 0, w + 0.6, h, depth, pick(SNOW_SHADES), half + depth / 2 - 0.4);
    place(a + w / 2, 0, w * 0.9, h * 0.55, depth + 3.5, pick(SNOW_SHADES), half + (depth + 3.5) / 2 - 0.4);
    place(a + w / 2, 0, w * 0.7, h * 0.22, depth + 6.5, pick(SNOW_SHADES), half + (depth + 6.5) / 2 - 0.4);
    a += w;
  }
}

// Melted cheese over one column's top: a thick soft layer hanging over both faces (a little lumpy,
// with a darker rim underneath), red chilli flakes and bits of green on top, and drips running down
// the players' side - long and short, each ending in a fat round drop. Fewer, short drips where the
// boards hang (flat).
function addCheeseTop(place, rnd, pick, a, w, colH, DEPTH, flat) {
  const half = DEPTH / 2;
  const T = 4; // the cheese layer's thickness
  // the layer: a deeper rim underneath, the main slab hanging over both faces, soft lumps on top
  place(a + w / 2, colH - T - 0.6, w + 1.2, 1.4, DEPTH + 3.4, CHEESE_DEEP);
  place(a + w / 2, colH - T + 0.4, w + 1, T, DEPTH + 3, pick(CHEESE));
  for (let x = a + 1; x < a + w - 3;) {
    const lw = 4 + rnd() * 8;
    if (x + lw > a + w - 0.5) break;
    if (rnd() < 0.75) place(x + lw / 2, colH + 0.4, lw, 1 + rnd() * 1.4, DEPTH * (0.6 + rnd() * 0.5), pick(CHEESE), (rnd() - 0.5) * DEPTH * 0.3);
    x += lw + rnd() * 2;
  }
  // chilli flakes and bits of green scattered over the top
  const flakes = Math.round(w / 2.2);
  for (let i = 0; i < flakes; i++) {
    const sz = 0.9 + rnd() * 1.1;
    place(a + 1 + rnd() * (w - 2), colH + 0.4 + rnd() * 1.6, sz, 0.5, sz * (0.5 + rnd() * 0.9), pick(CHILLI), (rnd() - 0.5) * (DEPTH + 2));
  }
  // drips down the players' face (and a few short ones down the back)
  const face = half + 1.5; // the overhang's outer edge
  for (const side of [1, -1]) {
    const tries = side > 0 ? Math.round(w / 5) : Math.round(w / 12);
    for (let i = 0; i < tries; i++) {
      if (rnd() < (side > 0 ? 0.2 : 0.5)) continue;
      const dw = 2.4 + rnd() * 4;
      const at = a + 0.6 + rnd() * Math.max(0, w - dw - 1.2);
      let drop = CHEESE_DRIP[0] + rnd() * rnd() * (CHEESE_DRIP[1] - CHEESE_DRIP[0]);
      if (flat || side < 0) drop = Math.min(drop, 6);
      const top = colH - T + 0.4;
      const c = pick(CHEESE);
      const off = (d) => side * (face - d / 2 + 0.3);
      // the run: wide where it leaves the layer, narrowing down the face
      place(at + dw / 2, top - drop * 0.35, dw + 1.4, drop * 0.35 + 0.2, 1.8, c, off(1.8));
      place(at + dw / 2, top - drop * 0.75, dw * 0.8, drop * 0.42, 1.5, c, off(1.5));
      place(at + dw / 2, top - drop, dw * 0.6, drop * 0.27, 1.3, c, off(1.3));
      // the fat round drop at its end, sticking out a little more, with a darker underside
      place(at + dw / 2, top - drop - 1.6, dw * 0.95, 2.2, 2.4, pick(CHEESE), off(2.4) + side * 0.4);
      place(at + dw / 2, top - drop - 2.2, dw * 0.55, 0.8, 1.8, CHEESE_DEEP, off(1.8) + side * 0.4);
      // now and then a chilli flake caught in the drip
      if (rnd() < 0.5) place(at + dw / 2 + (rnd() - 0.5) * dw * 0.4, top - drop * (0.2 + rnd() * 0.5), 1, 1, 0.5, pick(CHILLI), side * (face + 0.6));
    }
  }
}


function addPlateau(v, minX, maxX, minZ, maxZ, height = wallHeight, side = PLATEAU_SIDE, top = LIME) {
  let i = 0;
  for (let x = minX; x < maxX; x += PLATEAU_TILE, i++) {
    let j = 0;
    for (let z = minZ; z < maxZ; z += PLATEAU_TILE, j++) {
      const w = Math.min(PLATEAU_TILE, maxX - x), d = Math.min(PLATEAU_TILE, maxZ - z);
      v.box(x + w / 2, height - 2, z + d / 2, w, 2, d, top[(i + j) % 2]);
      v.box(x + w / 2, -2, z + d / 2, w, height - 2, d, side);
    }
  }
}

// The high snowy ground behind the curved wall, out to PLATEAU_WIDTH past the Starting Place's
// square edges: a band of short pieces following the curve right behind the wall, then square
// tiles beyond it (a hair higher, so where they overlap the band they show without flicker).
function addArcPlateau(v, height = wallHeight) {
  const inner = ARC_R - 0.5, outer = ARC_R + ARC_BAND;
  const step = 16; // length of each band piece along its outer edge
  const pieces = Math.ceil((Math.PI * outer) / step);
  for (let i = 0; i < pieces; i++) {
    const a = ((i + 0.5) / pieces) * Math.PI;
    const r = (inner + outer) / 2, w = (Math.PI * outer) / pieces + 0.4;
    const at = (y, h, color) => v.box(r * Math.cos(a), y, lineZ + r * Math.sin(a), w, h, outer - inner, color, { ry: -a - Math.PI / 2 });
    at(height - 2.15, 2, LIME[i % 2]);
    at(-2, height - 2.15, PLATEAU_SIDE);
  }
  // the square tiles: every one lying wholly outside the wall
  const minX = -startHalf - PLATEAU_WIDTH, maxX = startHalf + PLATEAU_WIDTH, maxZ = lineZ + ARC_R + PLATEAU_WIDTH;
  let i = 0;
  for (let x = minX; x < maxX; x += PLATEAU_TILE, i++) {
    let j = 0;
    for (let z = lineZ; z < maxZ; z += PLATEAU_TILE, j++) {
      const w = Math.min(PLATEAU_TILE, maxX - x), d = Math.min(PLATEAU_TILE, maxZ - z);
      const nx = Math.max(x, Math.min(0, x + w)), nz = z - lineZ; // the tile's nearest point to the middle
      if (Math.hypot(nx, nz) < ARC_R + 2) continue;
      v.box(x + w / 2, height - 2, z + d / 2, w, 2, d, LIME[(i + j) % 2]);
      v.box(x + w / 2, -2, z + d / 2, w, height - 2, d, PLATEAU_SIDE);
    }
  }
}

// The tops of the track walls, stage by stage: just the stage's own ground.
function addWallTops(v) {
  // only the bare ground up there: nothing stands on top of the track's side walls
  const y = FOREST_WALL_HEIGHT;
  for (const zone of ZONES) {
    const from = zone.minZ, to = Math.min(zone.maxZ, CLIFF_START_Z);
    for (const side of [-1, 1]) {
      const inner = side < 0 ? -startHalf - PLATEAU_WIDTH : halfX + 1;
      const outer = side < 0 ? -halfX - 1 : startHalf + PLATEAU_WIDTH;
      addPlateau(v, inner, outer, from, to, y, ROCK_BACK, zone.ground);
    }
  }
}

// High over a stage with voidSky: a huge black-and-purple mass hanging in the sky, its underside
// broken into big jagged blocks, with glowing purple cracks running across it and floating rocks.
const VOID_SKY_Y = 190;
const VOID_EDGE = 150; // the last this-many units of the mass (towards the stage before) break up
function addVoidSky(v, glow) {
  const rnd = seededRandom(6606);
  for (const zone of ZONES.filter((z) => z.voidSky)) {
    for (let z = zone.minZ; z < zone.maxZ; z += 30) {
      // towards the stage's start (its south edge, seen from the stage before) the mass breaks up:
      // blocks thin out, lift and shrink, so it melts into the sky instead of ending in a straight line
      const edge = Math.max(0, Math.min(1, (z + 15 - (zone.maxZ - VOID_EDGE)) / VOID_EDGE));
      for (let x = -startHalf; x < startHalf; x += 30) {
        const drop = rnd() * rnd() * 40;
        if (rnd() < edge * 0.85) continue;
        const shrink = 1 - edge * rnd() * 0.6;
        const lift = edge * (20 + rnd() * 60);
        const jitterZ = edge * (rnd() - 0.5) * 30;
        v.box(x + 15, VOID_SKY_Y - drop * (1 - edge) + lift, z + 15 + jitterZ, 31 * shrink, (30 + drop) * shrink, 31 * shrink, rnd() < 0.5 ? '#120a1c' : '#1e1030');
        if (rnd() < 0.18) glow.box(x + 15, VOID_SKY_Y - drop - 0.6, z + 15, 31 * (0.4 + rnd() * 0.6), 0.6, 2, rnd() < 0.5 ? '#b04aff' : '#7a2ad8', { ry: rnd() * 3 });
      }
    }
    // a big glowing crack zig-zagging down the middle
    let x = 0;
    for (let z = zone.minZ + 10; z < zone.maxZ - 10; z += 14) {
      const nx = Math.max(-80, Math.min(80, x + (rnd() - 0.5) * 50));
      glow.box((x + nx) / 2, VOID_SKY_Y - 45, z, Math.abs(nx - x) + 5, 1, 16, '#c86aff');
      x = nx;
    }
    // floating rocks between the sky and the ground
    for (let i = 0; i < 40; i++) {
      const s = 3 + rnd() * 6;
      v.box((rnd() - 0.5) * halfX * 3, 80 + rnd() * 70, zone.minZ + rnd() * zone.depth, s * 1.4, s, s * 1.2, rnd() < 0.5 ? '#d8c8a0' : '#2a1e3c', { ry: rnd() * 3, rx: rnd() * 0.5 });
    }
  }
}

// Over the sky stage: a heavy dark storm cloud hanging low across it, its underside in lumpy blocks
// (thinning out towards both ends so it melts into the sky), and on the walls' faces small islands
// and clouds stuck out into the air. The rain and lightning under it are in Game (see skyStorm).
const STORM_CLOUD_Y = 150;
const STORM_GREYS = ['#3a4256', '#444c62', '#2f3648', '#4e566c', '#363e52'];
function addStormSky(v, glow) {
  const rnd = seededRandom(4404);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  for (const zone of ZONES.filter((z) => z.stormSky)) {
    for (let z = zone.minZ - 20; z < zone.maxZ + 20; z += 22) {
      const edge = Math.min(z - (zone.minZ - 20), zone.maxZ + 20 - z) / 70; // 0 at the ends .. 1 inside
      for (let x = -halfX - 40; x < halfX + 40; x += 22) {
        if (rnd() > 0.25 + Math.min(1, edge) * 0.45) continue; // broken up: sky shows between
        const sag = rnd() * rnd() * 22 * Math.min(1, edge);
        const w = 24 + rnd() * 10;
        v.box(x + 11, STORM_CLOUD_Y - sag, z + 11, w, 14 + sag + rnd() * 6, w * (0.8 + rnd() * 0.4), pick(STORM_GREYS), { ry: (rnd() - 0.5) * 0.3 });
        if (rnd() < 0.4) v.box(x + 11 + (rnd() - 0.5) * 10, STORM_CLOUD_Y - sag - 5, z + 11, 12 + rnd() * 8, 6, 10 + rnd() * 8, pick(STORM_GREYS));
      }
    }
    // the walls' faces: little islands and clouds stuck out over the stage
    for (const side of [-1, 1]) {
      for (let z = zone.minZ + 14; z < zone.maxZ - 10; z += 26 + rnd() * 26) {
        const y = 24 + rnd() * 44;
        if (rnd() < 0.55) floatingIsland(v, glow, side * (halfX - 5), y, z, 0.45 + rnd() * 0.35, rnd);
        else cloudPuff(v, side * (halfX - 3), y, z, 0.8 + rnd() * 0.6, rnd);
      }
    }
  }
}

function addWalls(v, physics, glow) {
  // Beside the forest (from the start of the road northwards) the sides are tall rock cliffs with
  // grass and tall trees on top; around the safe zone they stay red brick.
  for (const side of [-1, 1]) {
    // the track walls start right at the opening's edges (the track is as wide as the opening); the
    // tall rock begins just behind the front wall, so the boards standing on that wall stay in view
    // each stage's stretch of wall in its own style (grey stone with snow unless the stage says)
    for (const zone of ZONES) {
      const from = zone.minZ, to = Math.min(zone.maxZ, CLIFF_START_Z);
      const style = ZONE_WALL_STYLES[zone.wall] || TRACK_WALL_STYLE;
      addWallRun(v, 'z', side * (halfX + style.depth / 2), from, to, FOREST_WALL_HEIGHT, -side, null, style);
    }
  }
  // the Starting Place is wider than the track (startHalf): its wall is a half circle round the
  // middle of the track's opening, like the half ring of frames inside it
  addWallRun(v, 'arc', ARC_R, 0, ARC_LENGTH, wallHeight, -1);
  addWallRun(v, 'x', lineZ, -startHalf, -openingHalf, wallHeight, 1);
  addWallRun(v, 'x', lineZ, openingHalf, startHalf, wallHeight, 1, BOARDS_WALL_STRETCH);
  // the far (north) end of the last stage is closed by a tall obsidian wall across the whole track,
  // with the high ground behind it; nobody can walk off the end of the world
  const endStyle = ZONE_WALL_STYLES.ninja;
  addWallRun(v, 'x', northZ + endStyle.depth / 2, -halfX - endStyle.depth, halfX + endStyle.depth, FOREST_WALL_HEIGHT, 1, null, endStyle);
  addPlateau(v, -halfX - PLATEAU_WIDTH, halfX + PLATEAU_WIDTH, northZ - PLATEAU_WIDTH, northZ, FOREST_WALL_HEIGHT, ROCK_BACK, ZONES[ZONES.length - 1].ground);
  physics.addBox(-halfX - 10, halfX + 10, northZ - 20, northZ + endStyle.depth + 0.5);

  // the high ground beside the forests reaches out past the Starting Place's corners
  addWallTops(v);
  addVoidSky(v, glow);
  addStormSky(v, glow);
  addArcPlateau(v);
  addPlateau(v, -startHalf, -openingHalf, lineZ - NORTH_WALL_DEPTH, lineZ - 1);
  addPlateau(v, openingHalf, startHalf, lineZ - NORTH_WALL_DEPTH, lineZ - 1);

  physics.addBox(-startHalf, -openingHalf, lineZ - NORTH_WALL_DEPTH, lineZ + 1);
  physics.addBox(openingHalf, startHalf, lineZ - NORTH_WALL_DEPTH, lineZ + 1);

}

// Small things lying on each forest floor.
// Small things lying around each forest's floor, matching that forest. glow = unlit voxels (lava).
const DECOR_PER_ZONE = 70;
const DECOR_BAND = 26; // how far in from the walls the small things lie
const DECOR = {
  // stage 2: seaweed, small corals, sea rocks, sand patches, starfish and shells
  ocean(v, x, z, rnd) { oceanBit(v, x, z, rnd); },
  // stage 3: dark rocks with small glowing crystals, crystal shards, little gem chips
  gem(v, x, z, rnd, pick, glow) { gemBit(v, glow, x, z, rnd); },
  // stage 4: cloud puffs, pale rocks, ice shards and now and then a tiny floating island
  sky(v, x, z, rnd, pick, glow) { skyBit(v, glow, x, z, rnd); },
  // stage 5: dark rocks, embers, glowing cracks, ash; stage 6: rubble, books, candles, scrolls
  volcano(v, x, z, rnd, pick, glow) { volcanoBit(v, glow, x, z, rnd); },
  castle(v, x, z, rnd, pick, glow) { castleBit(v, glow, x, z, rnd); },
  dream(v, x, z, rnd, pick, glow) { dreamBit(v, glow, x, z, rnd); },
  cyber(v, x, z, rnd, pick, glow) { cyberBit(v, glow, x, z, rnd); },
  japan(v, x, z, rnd, pick, glow) { japanBit(v, glow, x, z, rnd); },
  ninja(v, x, z, rnd, pick, glow) { ninjaBit(v, glow, x, z, rnd); },
  // the final stage: purple crystals, small obsidian chunks, bone arches and purple mushrooms
  void(v, x, z, rnd, pick, glow) {
    const k = rnd();
    if (k < 0.3) { for (let i = 0; i < 3; i++) glow.box(x + (rnd() - 0.5) * 2, 0, z + (rnd() - 0.5) * 2, 0.9, 2 + rnd() * 3, 0.9, pick(['#b04aff', '#8a2ae0', '#d07aff']), { rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 }); return; }
    if (k < 0.55) { v.box(x, 0, z, 2 + rnd() * 2, 1.5 + rnd() * 2, 2 + rnd() * 2, pick(['#1a1224', '#2a1e3c']), { ry: rnd() * 3 }); return; }
    if (k < 0.7) { const w = 6 + rnd() * 4, h = 6 + rnd() * 4, ry = rnd() * 3; for (const s of [-1, 1]) v.box(x + Math.cos(ry) * s * w / 2, 0, z - Math.sin(ry) * s * w / 2, 1.4, h, 1.4, '#e2d8b8', { ry }); v.box(x, h, z, w + 1.4, 1.4, 1.4, '#e2d8b8', { ry }); return; }
    if (k < 0.85) { v.box(x, 0, z, 0.6, 1.8, 0.6, '#e8e0f0'); glow.box(x, 1.8, z, 2.6, 0.8, 2.6, '#b04aff'); return; }
    v.box(x, 0, z, 3, 0.2, 3, pick(['#d8cce8', '#cfc0e2']), { ry: rnd() * 3 });
  },
  // stage 9: sand rocks (stacked, flat-topped), small cacti, bleached bones and dry tufts
  desert(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.35) { const s = 2 + rnd() * 3; v.box(x, 0, z, s * 2, s, s * 1.6, pick(['#d8a860', '#c8984e', '#e2b46c']), { ry: rnd() * 3 }); v.box(x + s * 0.2, s, z, s * 1.3, s * 0.7, s * 1.1, pick(['#e2b46c', '#cfa058']), { ry: rnd() * 3 }); return; }
    if (k < 0.6) { const h = 2 + rnd() * 3; v.box(x, 0, z, 1.2, h, 1.2, '#3f9a3a'); v.box(x + 0.9, h * 0.4, z, 0.8, h * 0.4, 0.8, '#3f9a3a'); return; }
    if (k < 0.75) { v.box(x, 0, z, 3, 0.6, 0.6, '#f2ecdc', { ry: rnd() * 3 }); v.box(x, 0, z, 0.9, 0.9, 0.9, '#f2ecdc'); return; }
    for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 1.6, 0, z + (rnd() - 0.5) * 1.6, 0.3, 1 + rnd() * 1.4, 0.3, pick(['#c8b45a', '#b8a24a']), { rz: (rnd() - 0.5) * 0.6 });
  },
  // stage 6: stepped blue-stone pyramids, grey rocks and glowing embers
  lavaLand(v, x, z, rnd, pick, glow) {
    const k = rnd();
    if (k < 0.25) { const s = 3 + rnd() * 3; for (let i = 0; i < 4; i++) v.box(x, i * s * 0.5, z, s * (2 - i * 0.45), s * 0.5, s * (2 - i * 0.45), pick(['#3a4a7a', '#44558a', '#323f6a'])); return; }
    if (k < 0.6) { v.box(x, 0, z, 1.6 + rnd() * 2, 1 + rnd(), 1.4 + rnd() * 1.6, pick(['#8a8c96', '#a0a4ae', '#6e7280']), { ry: rnd() * 3 }); return; }
    glow.box(x, 0, z, 0.8, 0.6, 0.8, pick(['#ff6a1a', '#ffb21f']), { ry: rnd() * 3 });
  },
  // stage 7: dinosaur bones and skulls, rocks, ferns
  prehistoric(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.2) { for (let i = 0; i < 5; i++) v.box(x - 4 + i * 2, 0, z, 0.6, 3 + Math.sin(i) * 1.5, 0.6, '#f2ecdc', { rz: 0.3 }); v.box(x, 0.4, z, 9, 0.8, 0.8, '#e8e0cc'); return; }
    if (k < 0.3) { v.box(x, 0, z, 4, 3, 5, '#f2ecdc'); v.box(x, 1, z + 2.6, 2.6, 1.2, 0.2, '#2a2a2a'); return; }
    if (k < 0.6) { v.box(x, 0, z, 1.6 + rnd() * 2, 1 + rnd(), 1.4 + rnd() * 1.6, pick(['#8a8c96', '#a0a4ae']), { ry: rnd() * 3 }); return; }
    for (let i = 0; i < 4; i++) v.box(x, 0, z, 0.4, 2 + rnd() * 2, 2.4, pick(['#5fbf3a', '#4aa82a']), { ry: i * 0.8, rz: 0.4 });
  },
  // stage 8: short bamboo shoots, blue stones and white blocks
  bamboo(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.4) { const h = 4 + rnd() * 6; for (let y = 0; y < h; y += 3) { v.box(x, y, z, 1, 2.8, 1, '#5fbf3a'); v.box(x, y + 2.8, z, 1.2, 0.25, 1.2, '#3a8a2a'); } return; }
    if (k < 0.75) { v.box(x, 0, z, 3 + rnd() * 2, 0.8, 1.6, pick(['#3a4a7a', '#44558a']), { ry: rnd() * 3 }); return; }
    cubeCluster(v, x, z, rnd, pick);
  },
  // the coral reef: coral, seaweed, starfish and shells
  coral(v, x, z, rnd) { addCoral(v, x, z, rnd); },
  // grass tufts, little flowers, small blue-grey rocks and little orange and red mushrooms
  forest(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.25) { mushroomCluster(v, x, z, rnd, 1 + Math.floor(rnd() * 3)); return; }
    if (k < 0.4) for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 1.6, 0, z + (rnd() - 0.5) * 1.6, 0.35, 1 + rnd() * 1.4, 0.35, pick(['#2fa828', '#3fbf2c', '#5ad13a']), { rz: (rnd() - 0.5) * 0.5 });
    else if (k < 0.65) flower(v, x, z, rnd, pick(['#ffffff', '#ffe14a', '#ff5a6e', '#a86aff']));
    else if (k < 0.9) { v.box(x, 0, z, 2.4, 1.2, 1.8, pick(['#7c879c', '#8a95a8', '#6e788c']), { ry: rnd() * 3 }); if (rnd() < 0.5) v.box(x, 1.2, z, 1.6, 0.3, 1.2, '#4cc23a', { ry: rnd() * 3 }); }
    else for (let i = 0; i < 6; i++) v.box(x + (rnd() - 0.5) * 2.4, 0, z + (rnd() - 0.5) * 2.4, 0.3, 0.8 + rnd() * 1.2, 0.3, pick(['#2fa828', '#3fbf2c']), { rz: (rnd() - 0.5) * 0.6 });
  },
  // piles of fallen leaves, pumpkins and brown mushrooms
  autumn(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.3) { const s = 2 + rnd() * 2; for (let i = 0; i < 3; i++) v.box(x, i * s * 0.45, z, s * (1.6 - i * 0.4), s * 0.45, s * (1.3 - i * 0.3), pick(['#d8b878', '#c9a868', '#e2c488']), { ry: rnd() * 0.4 }); return; }
    if (k < 0.5) { cubeCluster(v, x, z, rnd, pick); return; }
    if (k < 0.7) { for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 1.8, 0, z + (rnd() - 0.5) * 1.8, 0.3, 1 + rnd() * 1.6, 0.3, pick(['#c8b45a', '#b8a24a', '#d6c46a']), { rz: (rnd() - 0.5) * 0.6 }); return; }
    if (k < 0.85) { v.box(x, 0, z, 1.2, 4 + rnd() * 2, 1.2, '#5aa83a'); v.box(x + 1, 1.8, z, 0.9, 1.8, 0.9, '#5aa83a'); v.box(x - 1, 2.4, z, 0.9, 1.4, 0.9, '#5aa83a'); return; }
    if (k < 0.5) for (let i = 0; i < 5; i++) v.box(x + (rnd() - 0.5) * 3, 0, z + (rnd() - 0.5) * 3, 1, 0.15, 0.7, pick(['#f2682c', '#ffb02e', '#e8332f', '#c8411f']), { ry: rnd() * 3 });
    else if (k < 0.75) { const s = 1.6 + rnd(); v.box(x, 0, z, s * 1.3, s, s * 1.3, '#ff8a1a'); v.box(x, s, z, 0.3, 0.6, 0.3, '#3a7a2a'); for (const d of [-1, 1]) v.box(x + d * s * 0.33, 0, z, 0.12, s + 0.02, s * 1.32, '#e8701a'); }
    else if (k < 0.9) mushroom(v, x, z, '#a8643a');
    else v.box(x, 0, z, 3, 0.9, 1, '#6a3a1e', { ry: rnd() * 3 }); // a fallen log
  },
  // pink petals, flower bushes and little stone lanterns
  sakura(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.5) for (let i = 0; i < 6; i++) v.box(x + (rnd() - 0.5) * 3.4, 0, z + (rnd() - 0.5) * 3.4, 0.5, 0.1, 0.5, pick(['#ffb7dc', '#ff8fc4', '#ffffff']), { ry: rnd() * 3 });
    else if (k < 0.8) { v.box(x, 0, z, 2.4, 1.6, 2.4, '#4cc23a', { ry: rnd() * 3 }); for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 2, 1.4, z + (rnd() - 0.5) * 2, 0.7, 0.6, 0.7, pick(['#ff8fc4', '#ffb7dc'])); }
    else { v.box(x, 0, z, 1.4, 0.6, 1.4, '#a0a6ac'); v.box(x, 0.6, z, 0.6, 1.6, 0.6, '#b8bec4'); v.box(x, 2.2, z, 1.4, 0.9, 1.4, '#ffe8a8'); v.box(x, 3.1, z, 1.9, 0.4, 1.9, '#8a9096'); }
  },
  // snow piles, ice crystals and little snowmen
  snow(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.45) { const s = 1.6 + rnd() * 2; v.box(x, 0, z, s * 1.6, s * 0.6, s, '#ffffff', { ry: rnd() * 3 }); v.box(x, s * 0.6, z, s, s * 0.35, s * 0.7, '#f2f8ff', { ry: rnd() * 3 }); }
    else if (k < 0.8) for (let i = 0; i < 3; i++) v.box(x + (rnd() - 0.5) * 1.6, 0, z + (rnd() - 0.5) * 1.6, 0.7, 1.6 + rnd() * 2.6, 0.7, pick(['#9be8ff', '#bfe9ff', '#7fd8ff']), { rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 });
    else { v.box(x, 0, z, 2.4, 2.2, 2.4, '#ffffff'); v.box(x, 2.2, z, 1.7, 1.6, 1.7, '#ffffff'); v.box(x, 3.8, z, 1.2, 1.2, 1.2, '#ffffff'); v.box(x, 4.2, z + 0.7, 0.3, 0.3, 0.6, '#ff8a1a'); v.box(x, 5, z, 1.3, 0.3, 1.3, '#2a2a30'); v.box(x, 5.3, z, 0.8, 0.8, 0.8, '#2a2a30'); }
  },
  // dark rocks, obsidian spikes, glowing embers and small lava pools
  volcano(v, x, z, rnd, pick, glow) {
    const k = rnd();
    if (k < 0.35) v.box(x, 0, z, 2 + rnd() * 2, 1 + rnd() * 1.4, 1.6 + rnd() * 1.6, pick(['#2e2e34', '#3a3a42', '#26262c']), { ry: rnd() * 3 });
    else if (k < 0.55) for (let i = 0; i < 3; i++) v.box(x + (rnd() - 0.5) * 1.4, 0, z + (rnd() - 0.5) * 1.4, 0.6, 1.6 + rnd() * 2.4, 0.6, '#1c1a24', { rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 });
    else if (k < 0.8) for (let i = 0; i < 3; i++) glow.box(x + (rnd() - 0.5) * 2, 0, z + (rnd() - 0.5) * 2, 0.5, 0.5 + rnd() * 0.6, 0.5, pick(['#ff6a1a', '#ffb21f']), { ry: rnd() * 3 });
    else { const s = 2 + rnd() * 2; glow.box(x, 0, z, s, 0.18, s * 0.8, '#ff7a1a', { ry: rnd() * 3 }); glow.box(x, 0.02, z, s * 0.6, 0.2, s * 0.45, '#ffd84a', { ry: rnd() * 3 }); }
  },
  // gumdrops, little lollipops, candy canes stuck in the ground and scattered sprinkles
  candy(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.35) for (let i = 0; i < 3; i++) { const c = pick(['#ff5fa8', '#5fd0ff', '#ffe14a', '#7dff3f', '#c86aff']); const dx = (rnd() - 0.5) * 2.6, dz = (rnd() - 0.5) * 2.6; v.box(x + dx, 0, z + dz, 1.6, 1, 1.6, c); v.box(x + dx, 1, z + dz, 1, 0.6, 1, c); }
    else if (k < 0.6) { const c = pick(['#ff5fa8', '#5fd0ff', '#ffe14a']); v.box(x, 0, z, 0.3, 3, 0.3, '#ffffff'); v.box(x, 3, z, 2.2, 2.2, 0.5, c); v.box(x, 3.5, z + 0.05, 1.2, 1.2, 0.5, '#ffffff'); }
    else if (k < 0.8) { for (let i = 0; i < 5; i++) v.box(x, i * 0.9, z, 0.7, 0.9, 0.7, i % 2 ? '#ffffff' : '#ff2a3c'); v.box(x + 0.6, 4.3, z, 1.6, 0.7, 0.7, '#ff2a3c'); }
    else for (let i = 0; i < 8; i++) v.box(x + (rnd() - 0.5) * 3, 0, z + (rnd() - 0.5) * 3, 0.8, 0.2, 0.25, pick(['#ff5fa8', '#5fd0ff', '#ffe14a', '#7dff3f', '#ffffff']), { ry: rnd() * 3 });
  },
  // little glowing mushrooms, moss and floating glowing spores
  mushroom(v, x, z, rnd, pick, glow) {
    const k = rnd();
    if (k < 0.45) for (let i = 0; i < 3; i++) { const dx = (rnd() - 0.5) * 2.4, dz = (rnd() - 0.5) * 2.4, h = 0.8 + rnd() * 1.4; v.box(x + dx, 0, z + dz, 0.4, h, 0.4, '#f2ead8'); glow.box(x + dx, h, z + dz, 1.4, 0.5, 1.4, pick(['#7fffe0', '#ff7ae0', '#a8ff6a'])); }
    else if (k < 0.75) v.box(x, 0, z, 2.6 + rnd() * 2, 0.4, 2 + rnd() * 2, pick(['#2a6a4a', '#1f5a3f', '#3a7a5a']), { ry: rnd() * 3 });
    else for (let i = 0; i < 4; i++) glow.box(x + (rnd() - 0.5) * 3, 1 + rnd() * 4, z + (rnd() - 0.5) * 3, 0.3, 0.3, 0.3, pick(['#7fffe0', '#d8ffa8']));
  },
  // star specks on the ground, glowing crystal shards and little meteor rocks
  galaxy(v, x, z, rnd, pick, glow) {
    const k = rnd();
    if (k < 0.4) for (let i = 0; i < 6; i++) glow.box(x + (rnd() - 0.5) * 4, 0, z + (rnd() - 0.5) * 4, 0.35, 0.12, 0.35, pick(['#ffffff', '#ffe14a', '#7fe8ff']));
    else if (k < 0.75) for (let i = 0; i < 3; i++) glow.box(x + (rnd() - 0.5) * 1.6, 0, z + (rnd() - 0.5) * 1.6, 0.6, 1.4 + rnd() * 2.6, 0.6, pick(['#c86aff', '#7fe8ff', '#ff7ae0']), { rx: (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.5 });
    else { v.box(x, 0, z, 2 + rnd() * 1.5, 1.2 + rnd(), 1.8 + rnd(), pick(['#3a3a52', '#2a2a40']), { ry: rnd() * 3 }); glow.box(x, 0.2, z, 0.8, 0.8, 0.8, '#ff8a3a', { ry: rnd() * 3 }); }
  },
  // cloud puffs, golden blocks and broken white pillars
  heaven(v, x, z, rnd, pick) {
    const k = rnd();
    if (k < 0.45) for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 3, 0, z + (rnd() - 0.5) * 3, 1.6 + rnd() * 1.4, 1 + rnd(), 1.6 + rnd() * 1.4, pick(['#ffffff', '#eef4ff']));
    else if (k < 0.75) v.box(x, 0, z, 1.2 + rnd(), 1.2 + rnd(), 1.2 + rnd(), pick(['#ffd21f', '#ffe066', '#f2b21f']), { ry: rnd() * 3 });
    else { const h = 2 + rnd() * 4; v.box(x, 0, z, 2.2, 0.5, 2.2, '#e6eaf2'); v.box(x, 0.5, z, 1.4, h, 1.4, '#f6f8fc'); }
  },
};

// A little cluster of white cubes lying on the ground.
function cubeCluster(v, x, z, rnd, pick) {
  const shades = ['#ffffff', '#eef4fb', '#e2ebf5'];
  const n = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const s = 1.4 + rnd() * 1.6;
    v.box(x + (rnd() - 0.5) * 3, i === n - 1 && n > 2 ? s * 0.9 : 0, z + (rnd() - 0.5) * 3, s, s, s, pick(shades), { ry: rnd() * 0.8 });
  }
}

function flower(v, x, z, rnd, color) {
  v.box(x, 0, z, 0.2, 1.2, 0.2, '#3fbf2c');
  v.box(x, 1.2, z, 0.8, 0.35, 0.8, color, { ry: rnd() * 3 });
  v.box(x, 1.28, z, 0.35, 0.35, 0.35, '#ffd21f');
}

function mushroom(v, x, z, cap) {
  v.box(x, 0, z, 0.5, 1, 0.5, '#f4ead8');
  v.box(x, 1, z, 1.5, 0.6, 1.5, cap);
  v.box(x + 0.35, 1.6, z + 0.2, 0.3, 0.06, 0.3, '#ffffff');
}

// The scenery trees (where they stand: DECOR_TREES in gameData). Their trunks block walking.
// Draws into v, but every box `grow` times bigger round (x0, z0) on the ground (a landmark built bigger
// than its plan: positions spread out from its spot, sizes grow, turns stay the same).
function grown(v, x0, z0, grow) {
  return {
    box: (x, y, z, w, h, d, color, opts) => v.box(x0 + (x - x0) * grow, y * grow, z0 + (z - z0) * grow, w * grow, h * grow, d * grow, color, opts),
  };
}

function addDecorTrees(v, glow, physics) {
  for (const t of DECOR_TREES) {
    const lv = t.grow ? grown(v, t.x, t.z, t.grow) : v, lg = t.grow ? grown(glow, t.x, t.z, t.grow) : glow;
    // stage 1's landmarks (the big tree, the log, the statue...) block walking by their own size
    if (addForestLandmark(lv, lg, t) || addLateLandmark(lv, lg, t)) { if (t.r > 0.5) physics.addCircle(t.x, t.z, t.r); continue; }
    physics.addCircle(t.x, t.z, addDecorTree(v, glow, t.type, t.x, t.z, t.scale, t.id));
  }
}

function addZoneDecor(v, glow) {
  const rnd = seededRandom(9091);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  for (const zone of ZONES) {
    for (let i = 0; i < Math.round(DECOR_PER_ZONE * zone.depth / ZONE_DEPTH); i++) {
      // (only in a band along each wall: the middle of the track is kept clear)
      const x = (rnd() < 0.5 ? -1 : 1) * (halfX - 6 - rnd() * DECOR_BAND);
      const z = zone.minZ + 6 + rnd() * (zone.maxZ - zone.minZ - 12);
      DECOR[zone.decor || zone.id]?.(v, x, z, rnd, pick, glow);
    }
  }
}

// Both leaderboards on the inner face of the front wall, facing south (towards the spawn).
function addFrontLeaderboards(scene, v, views) {
  const wall = { axis: 'x', at: lineZ + WALL_BLOCK_DEPTH / 2, facing: 1 };
  return addLeaderboards(scene, v, LEADERBOARDS.map(({ x, ...board }) => ({ ...board, along: x, wall })), { baseY: LEADERBOARD_BASE_Y, views });
}

// The shining circle in the middle where every player appears: a golden ring with sweeping highlights
// and a warm glow on the ground that slowly pulses.
function addSpawnCircle(scene, x, z) {
  const radius = 9;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), new THREE.MeshBasicMaterial({
    map: glowMap(), color: '#fff6c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x, 0.12, z);
  floor.renderOrder = 2;
  scene.add(floor);
  const ring = addGlowRing(scene, x, z, radius, '#ffe14a');
  return (time) => {
    ring(time);
    floor.material.opacity = 0.6 + Math.sin(time * 2.4) * 0.2;
  };
}

function addLabels(scene) {

  const safe = makeTextPlane([{ text: 'Safe Zone', size: 96, fill: '#f4f6f8' }], 6.4, { stroke: '#2a2d33' });
  safe.rotation.x = -Math.PI / 2;
  safe.position.set(0, 0.14, lineZ + 8);
  scene.add(safe);
}

export function buildStartingPlace(scene, physics, effects) {
  // the static world is built in chunks along the road so far chunks can be skipped (see Game.cull)
  const v = new ChunkedVoxels();
  const glow = new ChunkedVoxels(); // unlit, so lava, crystals and lamps seem to glow
  addGround(v);
  addPath(v);
  addWalls(v, physics, glow);
  addCanals(v);
  addCircuitFloor(glow);
  addZoneDecor(v, glow);
  addDecorTrees(v, glow, physics);
  // (machines with glowing parts go in before the glow is meshed)
  addSellExtras(v, SHOPS.sell.x, SHOPS.sell.z);
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  const chunks = glow.meshes((c) => new THREE.Mesh(c.geometry(), glowMaterial));

  const shine = [
    addStall(scene, v, physics, { ...SHOPS.sell, name: 'SELL', color: '#2fbf4a', fill: '#5ff04a' }),
    addStall(scene, v, physics, { ...SHOPS.trails, name: 'TRAILS SHOP', color: '#2b9be2', fill: '#6fd0ff' }),
    addFreePad(scene, SHOPS.free.x, SHOPS.free.z),
    addSpawnCircle(scene, SHOPS.spawn.x, SHOPS.spawn.z),
    addWhirlwinds(scene), // stage 4's spinning whirlwinds
  ];
  const leaderBoards = [];
  const boardGlows = addFrontLeaderboards(scene, v, leaderBoards);
  // the Dumpling Steamer and the Lucky Wheel, either side of the centre lane (the wheel turned to
  // face the lane and the spawn)
  const steamer = addDumplingSteamer(scene, physics, SHOPS.steamer.x, SHOPS.steamer.z);
  const wheel = addLuckyWheel(scene, physics, SHOPS.spin.x, SHOPS.spin.z, Math.atan2(-SHOPS.spin.x, 160 - SHOPS.spin.z));

  chunks.push(...v.meshes());
  scene.add(...chunks);
  addLabels(scene);

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ color: '#3f8fdc' }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -32;
  scene.add(sea);

  // the giant eggs waiting to be stolen (they stand where the old trees were)
  const trees = new Map(TREES.map((t) => [t.id, new EggNodeView(t, scene, physics)]));
  const smoke = new SmokeSystem(scene);
  const plots = PLOTS.map((plot, i) => new PlotView(i, plot, scene, physics, effects, smoke));
  smoke.build();
  // what moves in the last stages (PC fans, canal mist, falling leaves, the giant on the end wall)
  const lateFx = addLateStageFx(scene, { wallTop: FOREST_WALL_HEIGHT });
  return { trees, plots, smoke, boardGlows, leaderBoards, shine, chunks, steamer, wheel, lateFx };
}
