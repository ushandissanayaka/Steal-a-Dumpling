// Game constants shared by client and server. Keep both copies of this file identical.

export const GAME_NAME = 'Steal a Dumpling';
export const ROOM_NAME = 'starting_place';

// North is -Z. The safe zone (with the player plots) ends at lineZ; the forests are north of it.
// Each forest is longer than the one before it (world units along the road).
export const ZONE_DEPTHS = [300, 360, 420, 500, 580, 680, 800, 860, 920, 1000];
const LINE_Z = -20;

export const WORLD = {
  avatarScale: 0.78,
  halfX: 150,        // half width of the track and its biomes: the same as the opening into it
  startHalfX: 640,   // the Starting Place is a half circle this radius round (0, lineZ), the frames' half ring's middle
  southZ: LINE_Z + 640, // the back of that half circle (= lineZ + startHalfX)
  lineZ: LINE_Z,
  northZ: LINE_Z - ZONE_DEPTHS.reduce((a, b) => a + b, 0), // the far end of the last forest
  openingHalf: 150, // half width of the gap in the north wall that leads to the track (= halfX)
  wallHeight: 88,   // the Starting Place walls (their columns of blocks vary a little around this): tall, to match the raised frames
};

// Half the width you can walk in at a point along the map: the Starting Place is a half circle
// (round the middle of the track's opening), wider than the track.
export const halfWidthAt = (z) => (z > WORLD.lineZ
  ? Math.sqrt(Math.max(0, WORLD.startHalfX ** 2 - (z - WORLD.lineZ) ** 2))
  : WORLD.halfX);

// Seven frames in a half ring round the start of the track: seen from the track's opening
// (x = 0, z = lineZ) they stand on a half circle in front of you, each entrance facing the opening.
// Each plot has its own local frame: +x points out of the entrance, the pen is at -x, and
// everything in the plot is drawn PLOT_SCALE times its local size. rot turns that local frame
// about the vertical axis (like three.js rotation.y): 0 = entrance faces east, PI = west,
// PI / 2 = north (towards the track). The frames are not at right angles, so their walls and
// floors are turned with them in physics (PhysicsWorld.addPlotBox / addPlotSurface).
export const PLOT_SCALE = 1.5;
export const FRAME_RING = {
  x: 0, z: LINE_Z,  // the middle of the half circle: where the track starts
  radius: 380,      // to each frame's origin (its stairs start 304 out, its back is 620 out)
  // where each frame stands round the half circle, in degrees: 0 = east, 90 = south (straight
  // back from the track), 180 = west. 20 / 160 (not 0 / 180) keeps the end frames off the front wall.
  angles: [20, 43.33, 66.67, 90, 113.33, 136.67, 160], // seven, one per player (a room holds 7)
};
export const PLOTS = FRAME_RING.angles.map((deg) => {
  const a = (deg * Math.PI) / 180;
  return {
    x: Math.round(FRAME_RING.x + FRAME_RING.radius * Math.cos(a)),
    z: Math.round(FRAME_RING.z + FRAME_RING.radius * Math.sin(a)),
    rot: Math.PI - a, // entrance (+x) facing the middle of the ring
  };
});
export const MAX_CLIENTS = PLOTS.length;

// Frames are long and narrow: the pen runs a long way back from the entrance.
export const PLOT = {
  pad: { x: 20, z: 5, half: 8 },  // (moved off the middle line so the biggest treadmill clears it)
  lever: { x: 12, z: 16 },
  machine: { x: 1, z: 0 },
  eggSpot: { x: -36, z: 0 },
  spawn: { x: 38, z: 0 },
  treadmill: { x: 20, z: -18 }, // the biggest treadmill and its corner posts stay on the frame's floor
  penMinX: -156,
  penMaxX: -2,
  penHalfZ: 38, // wide pens: the frames stand close together round the ring, with more room inside each
};
// The belt of the treadmill, around PLOT.treadmill, in plot units.
export const TREADMILL_BELT = { halfX: 4.8, backZ: 4.6, frontZ: 6.5, height: 1.23 };

// The frames stand straight on the ground (FRAME_STEPS = 0, so FRAME_RISE = 0: no raised floor and
// no steps). Set FRAME_STEPS above 0 to raise them again on a floor reached by that many steps in
// front of the entrance (world units). FRAME_FLOOR is the raised floor's extent in plot units
// (around the pen, the drop spot and the treadmill); the steps run out from its front edge (+x).
export const FRAME_STEPS = 0;
export const FRAME_STEP_HEIGHT = 1.4;
export const FRAME_RISE = FRAME_STEPS * FRAME_STEP_HEIGHT; // the top step is level with the floor
export const FRAME_FLOOR = { minX: -160, maxX: 36, halfZ: 34 }; // 196 long x 68 wide
export const FRAME_STAIRS = { depth: 3, halfZ: 20 };        // each step's depth and the stairs' half width (plot units)

// Rounded so the right-angle turns give exact 0 / 1 / -1 (no 6e-17 left over from Math.cos).
const turn = (rot) => ({ c: Math.round(Math.cos(rot) * 1e9) / 1e9, s: Math.round(Math.sin(rot) * 1e9) / 1e9 });

export function plotToWorld(plot, lx, lz) {
  const { c, s } = turn(plot.rot);
  const X = lx * PLOT_SCALE, Z = lz * PLOT_SCALE;
  return { x: plot.x + X * c + Z * s, z: plot.z - X * s + Z * c };
}

// The other way round: a world point in a plot's own local frame (plot units).
export function worldToPlot(plot, x, z) {
  const { c, s } = turn(plot.rot);
  const dx = x - plot.x, dz = z - plot.z;
  return { x: (dx * c - dz * s) / PLOT_SCALE, z: (dx * s + dz * c) / PLOT_SCALE };
}

// Inside a frame: anywhere in the fenced pen or on the drop spot in front of it (margin in world units).
export function inFrame(plot, x, z, margin = 0) {
  const l = worldToPlot(plot, x, z);
  const m = margin / PLOT_SCALE;
  return l.x >= PLOT.penMinX - m && l.x <= PLOT.pad.x + PLOT.pad.half + m && Math.abs(l.z) <= PLOT.penHalfZ + m;
}

// Inside the frame's fenced pen itself (not its steps, the drop spot or the treadmill): the only
// place a pet can be placed (margin in world units).
export function inPen(plot, x, z, margin = 0) {
  const l = worldToPlot(plot, x, z);
  const m = margin / PLOT_SCALE;
  return l.x >= PLOT.penMinX - m && l.x <= PLOT.penMaxX + m && Math.abs(l.z) <= PLOT.penHalfZ + m;
}

// level 1..6: a bigger treadmill has a bigger belt (TREAD_SIZE)
export const TREAD_SIZE = [1.4, 1.6, 1.8, 2, 2.2, 2.4]; // bigger at every level (and already big at level 1)
export function onTreadmill(plot, x, y, z, level = 1) {
  const k = TREAD_SIZE[Math.min(TREAD_SIZE.length - 1, Math.max(0, level - 1))];
  const { c, s } = turn(plot.rot);
  const dx = (x - plot.x) / PLOT_SCALE, dz = (z - plot.z) / PLOT_SCALE;
  const lx = dx * c - dz * s - PLOT.treadmill.x;
  const lz = dx * s + dz * c - PLOT.treadmill.z;
  return Math.abs(lx) <= TREADMILL_BELT.halfX * k && lz >= -TREADMILL_BELT.backZ * k && lz <= TREADMILL_BELT.frontZ * k
    && y > FRAME_RISE + TREADMILL_BELT.height * PLOT_SCALE * 0.5;
}

// The shops and machines stand inside the half ring of frames (closer to the track than the
// frames' steps, 304 out from the track's start), on both sides of the centre lane, which stays
// open from the spawn to the track.
export const SHOPS = {
  // right of the centre lane (+x)
  invite: { x: 240, z: 72 },    // the Invite Friend pad with the dancing character
  trails: { x: 110, z: 60 },
  free: { x: 75, z: 170 },      // the big gift box
  // left of the centre lane (-x)
  sell: { x: -140, z: 165 },
  // either side of the centre lane, half way from the spawn to the track
  spin: { x: -60, z: 95 },     // the Lucky Wheel (a free spin every SPIN.every)
  steamer: { x: 60, z: 95 },   // the Dumpling Steamer (fresh dumplings every STEAMER.everyMs)
  spawn: { x: 0, z: 210 },      // where everyone appears: the middle of the centre lane
};

// The Dumpling Steamer in the Starting Place: a big round bamboo steamer. Every everyMs its lid pops
// and `count` fresh dumplings (pets, like the ones stolen on the track) jump out around it, for anyone
// to grab and carry home. They stay stayMs (until just before the next batch). The first batch comes
// firstMs after the server starts. eggs: which egg each dumpling comes from (weights); luck x luck.
export const STEAMER = {
  everyMs: 4 * 60_000,
  firstMs: 45_000,
  stayMs: 3 * 60_000,
  count: 3,
  radius: 15,     // the steamer itself (nobody walks through it)
  popRadius: 30,  // where the dumplings land, round its middle
  size: 1.3,      // a little bigger than dumplings dropped on the track
  luck: 2,
  eggs: [['chicken', 30], ['stone', 28], ['maple', 24], ['sakura', 12], ['frost', 6]],
};

export const RULES = {
  carryCap: 1,          // eggs held in the hands at once: one at a time
  padCap: 2,            // eggs the drop pad takes before the lever
  pickHoldMs: 700,      // hold E this long to pick an egg up
  stealHoldMs: 1200,    // hold E this long beside a giant egg to steal it (no hitting: you just take it)
  treeRespawnMs: 30_000, // a stolen egg's nest gets a new egg after this long (counted down in the nest)
  groundEggMs: 30_000,   // eggs dropped on the ground vanish if nobody picks them up in time
  shownPets: 12,
  giantRespawnMs: 90_000,
  boxGrowMs: 30_000,     // a dumpling box placed in your frame grows this long before it can be opened
  penBoxes: 6,           // boxes growing in a frame at once
  caughtMs: 3_000,       // a caught player lies knocked down this long, then gets up on the spot
};
// Where a box may be set down in the frame (plot units): inside the pen, clear of its fence, and this
// far from the other boxes.
export const PEN_BOX = { margin: 14, gap: 20 };
export function penBoxSpot(taken, rnd = Math.random) {
  const { margin, gap } = PEN_BOX;
  let best = null, bestGap = -1;
  for (let i = 0; i < 40; i++) {
    const x = PLOT.penMinX + margin + rnd() * (PLOT.penMaxX - PLOT.penMinX - margin * 2);
    const z = (rnd() * 2 - 1) * (PLOT.penHalfZ - margin * 0.6);
    const near = taken.reduce((m, b) => Math.min(m, Math.hypot(b.lx - x, b.lz - z)), Infinity);
    if (near >= gap) return { lx: Math.round(x * 10) / 10, lz: Math.round(z * 10) / 10 };
    if (near > bestGap) { bestGap = near; best = { lx: Math.round(x * 10) / 10, lz: Math.round(z * 10) / 10 }; }
  }
  return best;
}

// The weather changes every 5 minutes: snow, then a normal sunny day, then a rain storm, then snow again...
// Day and night take turns, WEATHER.switchMs each. Before every change: freezeAt seconds before it
// everyone stops for 2 seconds and whoever is out on the track is sent back to the Starting Place;
// from wallAt seconds before it a dark wall closes the track's start, counting down to the change.
export const WEATHER = { switchMs: 5 * 60_000, kinds: ['day', 'night'], freezeAt: 12, wallAt: 10 };

export const RANGE = { openBox: 14, pick: 11, pad: 11 * PLOT_SCALE, lever: 11 * PLOT_SCALE, hatch: 18 * PLOT_SCALE, shop: 30 };
// a giant egg is stolen from beside it: its radius is about 3.2 * scale (see EggNodes.js)
export const stealRange = (tree) => 9 + 7 * tree.scale;

// shredding -> launch -> growing -> ready -> (E) -> hatching -> idle
export const STAGE_MS = { shredding: 2600, launch: 1400, growing: 5000, hatching: 1200 };

// Speed comes from running on the treadmill. Walk speed grows slowly with it.
export const walkSpeed = (speed) => 22 + 4 * Math.log2(1 + Math.max(0, speed));
export const treadmillGain = (speed) => 1 + Math.floor(speed * 0.015);
// Walking and running about also makes you a little faster: every RUN_PER_GAIN units add RUN_GAIN
// speed (a small, fixed amount - the treadmill is the real way to get fast).
export const RUN_PER_GAIN = 110;
export const RUN_GAIN = 1;
export const runGain = () => RUN_GAIN;

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'];
export const RARITY_COLOR = {
  Common: '#d7dde3', Uncommon: '#62e34b', Rare: '#49b8ff', Epic: '#c46bff', Legendary: '#ffc531', Mythic: '#ff4fd8',
};

export const TREE_TYPES = {
  // hp is the egg's value for a spot of scale 1 (the stage's scale squared multiplies it): it sets
  // the cash paid for stealing it. Nothing is hit any more, so it is never worn down.
  oak: { name: 'Oak', hp: 20, eggs: [['chicken', 70], ['stone', 30]] },
  birch: { name: 'Birch', hp: 26, eggs: [['stone', 60], ['chicken', 40]] },
  maple: { name: 'Maple', hp: 200, eggs: [['maple', 1]] },
  sakura: { name: 'Sakura', hp: 2_400, eggs: [['sakura', 1]] },
  coconut: { name: 'Ice Coconut', hp: 30_000, eggs: [['frost', 1]] },
  pine: { name: 'Snow Pine', hp: 30_000, eggs: [['frost', 1]] },
  seapalm: { name: 'Sea Palm', hp: 250_000, eggs: [['ocean', 1]] },
  lavatree: { name: 'Lava Tree', hp: 2_000_000, eggs: [['magma', 1]] },
  goldtree: { name: 'Golden Tree', hp: 15_000_000, eggs: [['heavenly', 1]] },
  candytree: { name: 'Cotton Candy Tree', hp: 120_000_000, eggs: [['candy', 1]] },
  mushroom: { name: 'Glow Mushroom', hp: 1_000_000_000, eggs: [['spore', 1]] },
  galaxytree: { name: 'Nebula Tree', hp: 9_000_000_000, eggs: [['cosmic', 1]] },
};
// From the 3rd forest on, one giant shining tree stands on the road in the middle of each forest:
// GIANT.scale times bigger, much tougher, and it drops a pile of extra eggs.
export const GIANT = { scale: 2.2, hpMult: 8, extraEggs: 8, fromZone: 2 };
// HP, eggs and rewards follow hpScale (how tough the forest is); tree.scale is only how big it looks.
const toughness = (tree) => tree.hpScale ?? tree.scale;
// Every giant egg is a little different: its value (and so its cash reward) is x0.7 to x1.5 of its stage's usual.
export function eggValueK(tree) {
  let h = 7;
  for (const ch of String(tree.id)) h = (h * 31 + ch.charCodeAt(0)) % 1009;
  return 0.7 + (h % 9) * 0.1;
}
// The egg's value. The server keeps it as the spot's hp: full = an egg is there, 0 = stolen (empty nest).
export const treeHp = (tree) => Math.round(TREE_TYPES[tree.type].hp * toughness(tree) ** 2 * (tree.giant ? GIANT.hpMult : 1) * eggValueK(tree));
// Cash for stealing a giant egg (on top of the pet inside it).
export const treeReward = (tree) => Math.max(3, Math.round(treeHp(tree) ** 0.6));
// Bigger trees drop more eggs, and bigger ones: 2 from the first forest, up to 6 in the snow.
const baseScale = (tree) => (tree.giant ? toughness(tree) / GIANT.scale : toughness(tree));
export const eggsPerTree = (tree) => 2 + Math.round((baseScale(tree) - FIRST_TREE_SCALE) * 4) + (tree.giant ? GIANT.extraEggs : 0);
export const eggSize = (tree) => baseScale(tree) / FIRST_TREE_SCALE;
const FIRST_TREE_SCALE = 1.2;

export const EGG_ORDER = ['chicken', 'stone', 'maple', 'sakura', 'frost', 'ocean', 'magma', 'heavenly', 'candy', 'spore', 'cosmic', 'golden'];
// cash = $ per second of a Common pet from this egg at x1 Luck
export const EGGS = {
  chicken: { name: 'Forest Dumpling', rarity: 'Common', color: '#f2cfb4', lo: 0.9, hi: 1.6, cash: 2 },
  stone: { name: 'Mushroom Dumpling', rarity: 'Common', color: '#e2323c', lo: 1.1, hi: 2.2, cash: 3 },
  maple: { name: 'Ocean Dumpling', rarity: 'Rare', color: '#e8c47a', lo: 1.5, hi: 3, cash: 25 },
  sakura: { name: 'Crystal Dumpling', rarity: 'Epic', color: '#dff4ff', lo: 2, hi: 4, cash: 300 },
  frost: { name: 'Storm Dumpling', rarity: 'Legendary', color: '#ffd2bf', lo: 3, hi: 6, cash: 4000 },
  ocean: { name: 'Lava Dumpling', rarity: 'Legendary', color: '#ff9fd8', lo: 3.5, hi: 7, cash: 15_000 },
  magma: { name: 'Spellbook Dumpling', rarity: 'Mythic', color: '#ff5a1a', lo: 4, hi: 8, cash: 70_000 },
  heavenly: { name: 'Starlight Dumpling', rarity: 'Mythic', color: '#f2a41a', lo: 4.5, hi: 9, cash: 300_000 },
  candy: { name: 'Circuit Dumpling', rarity: 'Mythic', color: '#5fbf3a', lo: 5, hi: 10, cash: 1_400_000 },
  spore: { name: 'Sakura Dumpling', rarity: 'Mythic', color: '#e0b060', lo: 5.5, hi: 11, cash: 6_500_000 },
  cosmic: { name: 'Shadow Dumpling', rarity: 'Mythic', color: '#2a1a3a', lo: 6, hi: 12, cash: 32_000_000 },
  golden: { name: 'Golden Dumpling', rarity: 'Mythic', color: '#ffcf33', lo: 4, hi: 8, cash: 50_000 },
  // shop-only: their pets earn fixed amounts (see FEATURED and LIMITED in progression.js)
  alien: { name: 'Alien Hunters Dumpling', rarity: 'Mythic', color: '#3a1a5a', lo: 1, hi: 1, cash: 25_000 },
  limited: { name: 'Limited Dumpling', rarity: 'Mythic', color: '#ff3a3a', lo: 1, hi: 1, cash: 1 },
};

// Every pet is a DUMPLING (there are no animals): each stage's boxes hold that stage's own dumplings,
// three kinds each, dressed in the stage's things like its protector (look = the protector model it
// is built from). tier 0: plain, 1: shiny (a glowing gold ring and sparkles), 2: king (a gold crown).
const STAGE_DUMPLINGS = {
  chicken: ['dumpling', [['Sprout Dumpling', 'Common'], ['Leafy Dumpling', 'Uncommon'], ['Golden Root Dumpling', 'Rare']]],          // Forest
  stone: ['dumpling', [['Toadstool Dumpling', 'Common'], ['Mossy Dumpling', 'Uncommon'], ['Forest King Dumpling', 'Rare']]],          // Forest
  maple: ['oceanDumpling', [['Pearl Dumpling', 'Uncommon'], ['Coral Dumpling', 'Rare'], ['Tide King Dumpling', 'Epic']]],            // Ocean
  sakura: ['gemDumpling', [['Crystal Dumpling', 'Rare'], ['Amethyst Dumpling', 'Epic'], ['Gem King Dumpling', 'Legendary']]],         // Gem Cave
  frost: ['skyDumpling', [['Cloud Dumpling', 'Epic'], ['Rainbow Dumpling', 'Legendary'], ['Thunder King Dumpling', 'Mythic']]],       // Sky Storm
  ocean: ['lavaDumpling', [['Ember Dumpling', 'Epic'], ['Magma Dumpling', 'Legendary'], ['Volcano King Dumpling', 'Mythic']]],        // Volcano
  magma: ['bookDumpling', [['Scroll Dumpling', 'Legendary'], ['Wizard Dumpling', 'Mythic'], ['Spellbook King Dumpling', 'Mythic']]], // Castle
  heavenly: ['dreamDumpling', [['Sleepy Dumpling', 'Legendary'], ['Moonbeam Dumpling', 'Mythic'], ['Dream King Dumpling', 'Mythic']]], // Dream Night
  candy: ['cyberDumpling', [['Pixel Dumpling', 'Legendary'], ['Circuit Dumpling', 'Mythic'], ['Mainframe King Dumpling', 'Mythic']]], // Cyber City
  spore: ['dragonDumpling', [['Lantern Dumpling', 'Legendary'], ['Blossom Dumpling', 'Mythic'], ['Dragon King Dumpling', 'Mythic']]], // Japan Town
  cosmic: ['ninjaDumpling', [['Shadow Dumpling', 'Legendary'], ['Shuriken Dumpling', 'Mythic'], ['Ninja Master Dumpling', 'Mythic']]], // Ninja Dojo
};
const TIER_WEIGHTS = [60, 30, 10];

export const PETS = {};
export const PET_POOLS = {};
for (const [egg, [look, kinds]] of Object.entries(STAGE_DUMPLINGS)) {
  PET_POOLS[egg] = kinds.map(([name, rarity], tier) => {
    const id = `${egg}_d${tier}`;
    PETS[id] = { name, rarity, look, tier, egg };
    return [id, TIER_WEIGHTS[tier]];
  });
}
// The shop's dumplings (the golden box, Alien Hunters packs, limited offers): tint gives them their
// own colour so they never look like a stage's.
Object.assign(PETS, {
  dragon: { name: 'Golden Dragon Dumpling', rarity: 'Legendary', look: 'dragonDumpling', tier: 1, tint: '#ffd24a', egg: 'golden' },
  unicorn: { name: 'Rainbow Star Dumpling', rarity: 'Epic', look: 'skyDumpling', tier: 1, tint: '#ffe27a', egg: 'golden' },
  shadowRaptor: { name: 'Alien Scout Dumpling', rarity: 'Epic', look: 'cyberDumpling', tier: 0, tint: '#a46bff', egg: 'alien' },
  voidStalker: { name: 'Void Hunter Dumpling', rarity: 'Legendary', look: 'dreamDumpling', tier: 1, tint: '#8a5aff', egg: 'alien' },
  nightPanther: { name: 'Night Stalker Dumpling', rarity: 'Legendary', look: 'ninjaDumpling', tier: 1, tint: '#6a4ad8', egg: 'alien' },
  riftBeast: { name: 'Rift Dumpling', rarity: 'Mythic', look: 'dreamDumpling', tier: 2, tint: '#c04aff', egg: 'alien' },
  novaDragon: { name: 'Nova Dragon Dumpling', rarity: 'Mythic', look: 'dragonDumpling', tier: 2, tint: '#ff7ae0', egg: 'alien' },
  xeno: { name: 'Xeno Dumpling', rarity: 'Mythic', look: 'cyberDumpling', tier: 2, tint: '#6aff7a', egg: 'alien' },
  infernoDragon: { name: 'Inferno Dumpling', rarity: 'Mythic', look: 'lavaDumpling', tier: 2, tint: '#ff4a1a', egg: 'limited' },
  cyberWolf: { name: 'Cyber King Dumpling', rarity: 'Mythic', look: 'cyberDumpling', tier: 2, tint: '#2ae8ff', egg: 'limited' },
});
Object.assign(PET_POOLS, {
  golden: [['dragon', 55], ['unicorn', 45]],
  alien: [['shadowRaptor', 45], ['voidStalker', 36], ['nightPanther', 15], ['riftBeast', 3.5], ['novaDragon', 0.5], ['xeno', 1]],
  limited: [['infernoDragon', 1], ['cyberWolf', 1]],
});
const RARITY_CASH = { Common: 1, Uncommon: 1.6, Rare: 2.5, Epic: 4, Legendary: 7, Mythic: 12 };

// A saved pet from before pets were dumplings (an animal id): the dumpling of the same stage that
// matches what it earns. Returns the new id, or the id itself when it is already a dumpling.
export function dumplingIdFor(pet) {
  if (PETS[pet.id]) return pet.id;
  const egg = pet.egg && STAGE_DUMPLINGS[pet.egg] ? pet.egg : 'chicken';
  const k = (pet.cash || 0) / Math.max(1, EGGS[egg].cash);
  return `${egg}_d${k >= 4 ? 2 : k >= 1.6 ? 1 : 0}`;
}

// The forests, from the safe zone northwards. speed = the recommended speed.
// Stages get longer as they go (ZONE_DEPTHS). All trees in a stage are the same size (treeScale);
// each stage's trees are taller and thicker than the last.
export const ZONE_DEPTH = 360; // the reference length: tree and animal counts scale with depth / ZONE_DEPTH
const zoneStart = (i) => WORLD.lineZ - ZONE_DEPTHS.slice(0, i).reduce((a, b) => a + b, 0);
const zoneSpan = (i) => ({ maxZ: zoneStart(i), minZ: zoneStart(i + 1), depth: ZONE_DEPTHS[i] });
export const ZONES = [
  { id: 'forest', name: 'Forest', difficulty: 'Easy', speed: 5, ...zoneSpan(0), treeScale: 1.2, hpScale: 1.2, trees: [['oak', 65], ['birch', 35]], animal: 'dumpling', guards: 1, eggs: 5, decorTreeSize: 1, decorType: 'blocky', wall: 'meadow', landmarks: true, ground: ['#57b45c', '#50aa55'] },
  // stage 2: under the sea. Blue ground, corals on sand, seaweed, tide pools, a giant clam with a pearl
  { id: 'autumn', name: 'Ocean', difficulty: 'Medium', speed: 60, ...zoneSpan(1), treeScale: 1.4, hpScale: 1.55, trees: [['maple', 1]], animal: 'oceanDumpling', guards: 1, eggs: 5, decorTreeSize: 0.8, decorType: 'coral', wall: 'ocean', decor: 'ocean', landmarks: 'ocean', ground: ['#4a9fe0', '#4396d8'] },
  // stage 3: a gem cave. Purple ground, dark rocks with glowing crystals, obsidian pillars
  { id: 'sakura', name: 'Gem Cave', difficulty: 'Hard', speed: 400, ...zoneSpan(2), treeScale: 1.6, hpScale: 1.9, trees: [['sakura', 1]], animal: 'gemDumpling', guards: 1, eggs: 5, decorType: 'obsidian', decorTreeSize: 0.8, wall: 'amethyst', decor: 'gem', landmarks: 'gem', ground: ['#9d8ae0', '#9381d8'] },
  { id: 'snow', name: 'Sky Storm', difficulty: 'Extra Hard', speed: 2000, ...zoneSpan(3), treeScale: 1.75, hpScale: 2.1, trees: [['pine', 55], ['coconut', 45]], animal: 'skyDumpling', guards: 1, eggs: 5, decorType: 'blocky', decorTreeSize: 0.8, wall: 'cloud', decor: 'sky', landmarks: 'sky', stormSky: true, ground: ['#dfe9f6', '#d2e0f1'] },
  // the sea floor: a sandy beach where it starts, then blue water, ice-blue palms, corals, octopuses and crabs
  { id: 'water', name: 'Volcano', difficulty: 'Insane', speed: 25_000, ...zoneSpan(4), treeScale: 1.9, hpScale: 2.35, trees: [['seapalm', 1]], animal: 'lavaDumpling', guards: 1, eggs: 5, decorType: 'deadTree', decorTreeSize: 0.8, wall: 'volcanic', decor: 'volcano', landmarks: 'volcano', ground: ['#b0685c', '#a65f54'] },
  // dark ash ground with glowing lava rivers, black trees with burning canopies, lava beasts
  { id: 'volcano', name: 'Castle', difficulty: 'Insane', speed: 150_000, ...zoneSpan(5), treeScale: 2, hpScale: 2.6, trees: [['lavatree', 1]], animal: 'bookDumpling', guards: 1, eggs: 5, decorType: 'blocky', decorTreeSize: 0.8, wall: 'castle', decor: 'castle', landmarks: 'castle', battlements: true, ground: ['#7c82aa', '#747a9e'] },
  // stage 7: a dream night. Navy checker floor, dark walls full of twinkling stars, crescent moons on
  // clouds, ringed planets, swirly clouds and comets; the sleepy Dream Dumpling
  { id: 'heaven', name: 'Dream Night', difficulty: 'Nightmare', speed: 1_000_000, ...zoneSpan(6), treeScale: 2.1, hpScale: 2.85, trees: [['goldtree', 1]], animal: 'dreamDumpling', guards: 1, eggs: 5, decorType: 'blocky', decorTreeSize: 0.8, wall: 'dream', decor: 'dream', landmarks: 'dream', ground: ['#3d4fa8', '#35459a'] },
  // stage 8: a cyber city. Pale tiles with glowing circuit lines, neon signs, a metro station, server
  // racks, a PC tower with spinning fans, a trojan horse, a box titan, robots; the hologram Cyber Dumpling
  { id: 'candy', name: 'Cyber City', difficulty: 'Impossible', speed: 8_000_000, ...zoneSpan(7), treeScale: 2.2, hpScale: 3, trees: [['candytree', 1]], animal: 'cyberDumpling', guards: 1, eggs: 5, decorType: 'blocky', decorTreeSize: 0.8, wall: 'cyber', decor: 'cyber', landmarks: 'cyber', circuits: true, ground: ['#b4c2e0', '#a8b6d6'] },
  // stage 9: a Japanese town. Canals along both walls under drifting mist, red arched bridges, tea houses
  // with teal roofs, stone lanterns, paper lanterns; the Dragon Dumpling with a white dragon round it
  { id: 'mushroom', name: 'Japan Town', difficulty: 'Mythical', speed: 60_000_000, ...zoneSpan(8), treeScale: 2.3, hpScale: 3.15, trees: [['mushroom', 1]], animal: 'dragonDumpling', guards: 1, eggs: 5, decorType: 'blocky', decorTreeSize: 0.8, wall: 'japan', decor: 'japan', landmarks: 'japan', canals: true, ground: ['#dcf0f0', '#c8e4e6'] },
  // stage 10, the last: a ninja dojo. Dark wood floor, ninja crests on the walls, bent bonsai trees
  // dropping leaves, weapon racks, training dummies; the Ninja Dumpling, and a giant winged ninja
  // dumpling with two swords on top of the wall at the end of the track
  { id: 'galaxy', name: 'Ninja Dojo', difficulty: 'Godly', speed: 500_000_000, ...zoneSpan(9), treeScale: 2.4, hpScale: 3.3, trees: [['galaxytree', 1]], animal: 'ninjaDumpling', guards: 1, eggs: 5, decorType: 'blocky', decorTreeSize: 0.9, wall: 'ninja', decor: 'ninja', landmarks: 'ninja', ground: ['#5a4a46', '#52423e'] },
];
export const zoneAt = (z) => (z > WORLD.lineZ ? null : ZONES.find((zone) => z > zone.minZ) || ZONES[ZONES.length - 1]);

// How hard a stage is (how fast its protector runs): shown above its animals and on its gate.
export const DIFFICULTY_COLOR = {
  Easy: '#5ff04a', Medium: '#ffc21f', Hard: '#ff3b3b', 'Extra Hard': '#ff4fe0', 'Super Hard': '#35c8ff', Insane: '#ff7a1a', Nightmare: '#f4f6ff',
  Impossible: '#c86aff', Mythical: '#2fe6b8', Godly: '#ffe14a',
};

// The giant animals guarding each forest. speed in world units per second, fixed (not from the player).
// A starting player walks at 32.3 (walkSpeed(5)): they can outrun the animals of the first three
// forests only; from the Ice Forest on, the animals are faster than that, so you need more speed.
export const ANIMALS = {
  // the first two biomes each have one giant guard: a big sleepy yellow dumpling, then a lion
  dumpling: { name: 'Giant Dumpling', speed: 25, scale: 4.5, reach: 14 },
  // stages 2 and 3: the Ocean Dumpling (sea-plant fronds, a pearl) and the Gem Dumpling (a crown of gems)
  oceanDumpling: { name: 'Ocean Dumpling', speed: 27.5, scale: 3.8, reach: 14 },
  gemDumpling: { name: 'Gem Dumpling', speed: 30, scale: 3.2, reach: 14 },
  skyDumpling: { name: 'Storm Dumpling', speed: 32.5, scale: 2.9, reach: 14 },
  lavaDumpling: { name: 'Lava Dumpling', speed: 35, scale: 2.7, reach: 14 },
  bookDumpling: { name: 'Spellbook Dumpling', speed: 37.5, scale: 2.5, reach: 14 },
  dreamDumpling: { name: 'Dream Dumpling', speed: 40, scale: 2.1, reach: 14 },
  cyberDumpling: { name: 'Cyber Dumpling', speed: 42.5, scale: 1.8, reach: 14 },
  dragonDumpling: { name: 'Dragon Dumpling', speed: 45, scale: 1.75, reach: 14 },
  ninjaDumpling: { name: 'Ninja Dumpling', speed: 47.5, scale: 1.9, reach: 14 },
  chicken: { name: 'Giant Chicken', speed: 25, scale: 7, reach: 12 },
  lion: { name: 'Giant Lion', speed: 27.5, scale: 6, reach: 13 },
  fox: { name: 'Fox', speed: 27.5, scale: 2.6, reach: 5 },
  unicorn: { name: 'Unicorn', speed: 30, scale: 2.2, reach: 5.5 },
  polarBear: { name: 'Polar Bear', speed: 62, scale: 1.5, reach: 6.5 },
  octopus: { name: 'Octopus', speed: 70, scale: 1.5, reach: 7 },
  crab: { name: 'Giant Crab', speed: 62, scale: 2.3, reach: 10 },
  voidDragon: { name: 'Void Dragon', speed: 110, scale: 1.7, reach: 13 },
  scorpion: { name: 'Giant Scorpion', speed: 100, scale: 1.5, reach: 11 },
  mammoth: { name: 'Mammoth', speed: 78, scale: 1.5, reach: 11, alertMs: 1600 }, // alertMs: it raises its trunk and slams the ground before it charges
  tiger: { name: 'Sabre Tiger', speed: 90, scale: 1.5, reach: 10 },
  hydra: { name: 'Hydra', speed: 95, scale: 1.5, reach: 11 },
  yeti: { name: 'Yeti', speed: 30, scale: 3.4, reach: 12 },
  cobra: { name: 'King Cobra', speed: 70, scale: 1.7, reach: 11 },
  lavabeast: { name: 'Lava Beast', speed: 78, scale: 1.35, reach: 8 },
  pegasus: { name: 'Pegasus', speed: 88, scale: 1.3, reach: 8 },
  gummyBear: { name: 'Gummy Bear', speed: 92, scale: 1.25, reach: 8.5 },
  frog: { name: 'Giant Frog', speed: 98, scale: 1.4, reach: 9 },
  alien: { name: 'Alien', speed: 105, scale: 1.3, reach: 9.5 },
};
export const ANIMALS_PER_ZONE = 4; // per ZONE_DEPTH of forest (longer forests get a few more)
// The guard animals grow forest by forest: x1.3 in the first forest, about x4.2 in Heaven.
export const animalGrowth = (zoneIndex) => Math.min(5, 1.3 * 1.22 ** zoneIndex); // capped at x5
export const animalSize = (type) => {
  const i = ZONES.findIndex((z) => (z.animals || [z.animal]).includes(type));
  return animalGrowth(Math.max(0, i));
};

export const round2 = (v) => Math.round(v * 100) / 100;

export function pickWeighted(list, rnd = Math.random) {
  let roll = rnd() * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [id, w] of list) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return list[0][0];
}

export function rollLuck(type, rnd = Math.random) {
  const { lo, hi } = EGGS[type];
  return round2(lo + (hi - lo) * rnd());
}

// Luck of the new egg made by shredding these eggs.
export function combineLuck(eggs) {
  return round2(1 + eggs.reduce((sum, e) => sum + (e.luck - 1), 0) * 0.5);
}

// The new egg is as good as the best egg shredded, with a Luck-based chance of one tier better.
export function rollEggType(eggs, luck, rnd = Math.random) {
  const best = Math.max(...eggs.map((e) => EGG_ORDER.indexOf(e.type)));
  const upgrade = rnd() < Math.min(0.6, (luck - 1) * 0.15);
  return EGG_ORDER[Math.min(EGG_ORDER.length - 1, best + (upgrade ? 1 : 0))];
}

// Luck makes rarer pets likelier and every pet earn more.
export function rollPet(egg, luck, rnd = Math.random) {
  const pool = PET_POOLS[egg].map(([id, w]) => [id, w * Math.max(1, luck) ** (RARITIES.indexOf(PETS[id].rarity) * 0.5)]);
  const id = pickWeighted(pool, rnd);
  const cash = Math.max(1, Math.round(EGGS[egg].cash * RARITY_CASH[PETS[id].rarity] * Math.max(1, luck)));
  return { id, cash, egg };
}

// How tall each stage's dumplings stand in a frame, in world units (a player is about 5.5): the first
// two stages' a little taller than a player, then bigger and bigger from the Gem Cave on. The shiny
// and king kinds (tier 1, 2) are a bit bigger again.
export const DUMPLING_HEIGHT = { chicken: 7, stone: 7.5, maple: 8.5, sakura: 11, frost: 13, ocean: 15, magma: 17, heavenly: 19, candy: 21, spore: 23, cosmic: 25, golden: 14, alien: 16, limited: 20 };
export const TIER_SIZE = [1, 1.08, 1.18];
export function dumplingHeight(pet) {
  const def = PETS[pet.id];
  const egg = def?.egg && DUMPLING_HEIGHT[def.egg] ? def.egg : (pet.egg && DUMPLING_HEIGHT[pet.egg] ? pet.egg : 'chicken');
  return DUMPLING_HEIGHT[egg] * TIER_SIZE[def?.tier || 0];
}
// relative size (1 = the first stage's plain dumpling)
export const petSize = (pet) => dumplingHeight(pet) / DUMPLING_HEIGHT.chicken;
export const framePetSize = petSize;

// A pet can hatch mutated: it earns more and shows the mutation's name and colour.
export const MUTATIONS = {
  winter: { name: 'Winter', mult: 2, color: '#7fe8ff', weight: 60 },
  bloodMoon: { name: 'Blood Moon', mult: 3, color: '#ff4a4a', weight: 30 },
  alien: { name: 'Alien', mult: 5, color: '#c46bff', weight: 10 },
};
export const petLabel = (pet) => `${pet.mut && MUTATIONS[pet.mut] ? `${MUTATIONS[pet.mut].name} ` : ''}${PETS[pet.id]?.name || pet.id}`;

export const petIncome = (pets) => pets.reduce((sum, p) => sum + (p.cash || 0), 0);

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa'];
export function formatNumber(n) {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) < 1000) return String(Math.floor(n));
  let i = 0;
  let v = n;
  while (Math.abs(v) >= 1000 && i < UNITS.length - 1) {
    v /= 1000;
    i++;
  }
  const digits = Math.abs(v) < 10 ? 2 : Math.abs(v) < 100 ? 1 : 0;
  return `${Number(v.toFixed(digits))}${UNITS[i]}`;
}

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The road runs straight up the middle of every forest.
export const ROAD_HALF = 24;
export const pathX = () => 0;

// every giant egg in every stage is drawn this big
export const EGG_NODE_SCALE = 1.6;
const TREES_PER_ZONE = 55;   // fewer trees, spread over longer stages
const MAX_TREES_PER_ZONE = 70; // keeps the far forests open (and light to draw)
const TREE_SPACING = 22; // times the stage's tree scale
const GATE_CLEARANCE = 10;

// Each stage's protector sits in one spot (it does not wander), halfway along the stage, on one side of
// the road (the other side each stage). Its 5 dumpling boxes stand in a ring round it; one of them is
// a giant box, bigger than the rest and shining (and worth more).
const GUARD_X = 62;
const BOX_GAP = 16;          // between the protector's side and the ring of boxes
const GIANT_BOX_SCALE = 1.45;
export function guardHome(zone) {
  const i = ZONES.indexOf(zone);
  return { x: (i % 2 ? 1 : -1) * GUARD_X, z: zone.maxZ - zone.depth * 0.5 };
}
// how far from the protector's middle its ring of boxes stands
export function boxRing(zone) {
  const type = zone.animal;
  return ANIMALS[type].scale * animalSize(type) * 3.62 + BOX_GAP;
}

// Same seed on client and server, so both agree on every box.
export const TREES = (() => {
  const rnd = seeded(20261111);
  const out = [];
  for (const zone of ZONES) {
    const home = guardHome(zone), R = boxRing(zone);
    const count = zone.eggs ?? 5;
    const face = home.x < 0 ? 0 : Math.PI; // the giant box is on the road side
    for (let k = 0; k < count; k++) {
      const a = face + (k / count) * Math.PI * 2;
      const giant = k === 0;
      out.push({
        id: `t${out.length}`, type: pickWeighted(zone.trees, rnd), zone: zone.id,
        x: home.x + Math.cos(a) * (R + (giant ? 4 : 0)), z: home.z + Math.sin(a) * (R + (giant ? 4 : 0)),
        scale: EGG_NODE_SCALE * (giant ? GIANT_BOX_SCALE : 1), hpScale: zone.hpScale, ...(giant ? { giant: true } : {}),
      });
    }
  }
  return out;
})();

// The scenery trees in each stage (not hit: they stand between the giant eggs). Each stage has one
// grove (trees close together in one spot, on one side of the road) and a few single trees. Shared
// so the client draws them and the server keeps the guards from walking through their trunks.
// r = the trunk's radius, for walking into it.
const GROVE_TREES = 9;
const GROVE_RADIUS = 34;
const GROVE_GAP = 11;      // how close the grove's trees stand to each other
const LONE_TREES = 4;
const DECOR_TREE_SIZE = 1.35; // a little taller than the stage's giant guard
const TRUNK_W = { birch: 3, coconut: 2.8, seapalm: 2.8, pine: 3.4, lavatree: 4.6, mushroom: 5.4, blocky: 4.4, acacia: 2.4, deadTree: 3, bamboo: 3, cactus: 3.4, obsidian: 6 };
export const decorTrunkRadius = (type, scale) => ((TRUNK_W[type] ?? 4) / 2 + 0.4) * scale;
// Stages with zone.landmarks have no grove: they have hand-placed landmarks instead, and round
// steamer baskets lying about. 'solid' entries only block walking (a long log is three of them).
// x is across the track (the road is x = 0); dz is from the stage's south edge (more negative is
// further in). r = how wide it is for walking into.
const LANDMARKS = {
  // stage 1: a big old tree with a glowing crystal, a fallen hollow log on rocks, two bamboo gardens,
  // a stone statue with a carved face, boulders
  forest: [
    ['bigTree', -112, -248, 7],
    ['fallenLog', -116, -140, 0.1],
    ['solid', -116, -128, 5], ['solid', -116, -140, 5], ['solid', -116, -152, 5],
    ['bambooGarden', -126, -72, 4],
    ['bambooGarden', 128, -215, 4, { flip: true }],
    ['rockStatue', 120, -140, 6],
    ['boulder', -46, -262, 4.5, { size: 1.5 }],
    ['boulder', 62, -195, 3.5, { size: 1.1 }],
    ['boulder', -132, -196, 4, { size: 1.3 }],
    ['boulder', 36, -42, 3, { size: 0.9 }],
    ['boulder', 132, -282, 4.5, { size: 1.5 }],
    ['boulder', 132, -30, 3.5, { size: 1.1 }],
  ],
  // stage 2: a giant open clam with a pearl, corals on sandy rocks, tide pools, rock arches with sea plants
  ocean: [
    ['giantShell', 108, -305, 12],
    ['coralGarden', -118, -55, 6],
    ['coralGarden', 88, -72, 6, { flip: true }],
    ['coralGarden', -52, -212, 6],
    ['coralGarden', 36, -282, 6, { flip: true }],
    ['coralGarden', 134, -345, 6, { flip: true }],
    ['tidePool', -42, -108, 0],
    ['tidePool', -128, -330, 0],
    ['rockArch', -138, -205, 6],
    ['rockArch', 140, -262, 6, { flip: true }],
    ['boulder', 30, -30, 3, { size: 0.9, tone: 'sea' }],
    ['boulder', -88, -300, 4, { size: 1.3, tone: 'sea' }],
    ['boulder', 136, -120, 3.5, { size: 1.1, tone: 'sea' }],
  ],
  // stage 3: dark rocks with big glowing crystals, tall obsidian pillars with crystals in them
  gem: [
    ['crystalCluster', -118, -112, 7],
    ['crystalCluster', 122, -92, 7, { flip: true }],
    ['crystalCluster', 130, -205, 7, { flip: true }],
    ['crystalCluster', -108, -272, 7],
    ['crystalCluster', 100, -292, 7, { flip: true }],
    ['crystalCluster', -128, -398, 7],
    ['crystalCluster', 48, -398, 7],
    ['crystalPillar', -140, -28, 5],
    ['crystalPillar', 141, -150, 5, { flip: true }],
    ['crystalPillar', -141, -350, 5],
    ['crystalPillar', 141, -408, 5, { flip: true }],
    ['boulder', -40, -170, 3.5, { size: 1.1, tone: 'dark' }],
    ['boulder', 40, -130, 3, { size: 0.9, tone: 'dark' }],
  ],
  // stage 4, the sky: floating islands in the air, banks of cloud on the ground, glowing whirlwinds
  // with islands flying round them and rainbows (r 0: walked through, or up in the air)
  sky: [
    ['whirlwind', 112, -150, 9],
    ['whirlwind', -116, -360, 9, { flip: true }],
    ['rainbow', -96, -80, 0],
    ['rainbow', 104, -300, 0, { flip: true }],
    ['rainbow', -70, -455, 0],
    ['cloudBank', -132, -150, 6],
    ['cloudBank', 136, -40, 6, { flip: true }],
    ['cloudBank', 60, -230, 5],
    ['cloudBank', -48, -280, 5, { flip: true }],
    ['cloudBank', 134, -420, 6, { flip: true }],
    ['cloudBank', -134, -470, 6],
    ['floatingIsland', -60, -40, 0, { lift: 34, size: 1.1 }],
    ['floatingIsland', 70, -110, 0, { lift: 48, size: 1.4 }],
    ['floatingIsland', -128, -220, 0, { lift: 40, size: 1.2 }],
    ['floatingIsland', 40, -190, 0, { lift: 62, size: 0.9 }],
    ['floatingIsland', -90, -320, 0, { lift: 54, size: 1.3 }],
    ['floatingIsland', 130, -260, 0, { lift: 30, size: 1 }],
    ['floatingIsland', 80, -380, 0, { lift: 44, size: 1.5 }],
    ['floatingIsland', -36, -410, 0, { lift: 70, size: 1 }],
    ['floatingIsland', 50, -470, 0, { lift: 38, size: 1.2 }],
  ],
  // stage 5, the volcano: lava falls pouring down the walls into stone basins, volcanoes with lava
  // running down them, burnt dead trees and dark rocks with glowing cracks
  volcano: [
    ['lavaFall', -146, -60, 5],
    ['lavaFall', 146, -150, 5, { flip: true }],
    ['lavaFall', -146, -250, 5],
    ['lavaFall', 146, -330, 5, { flip: true }],
    ['lavaFall', -146, -430, 5],
    ['lavaFall', 146, -520, 5, { flip: true }],
    ['volcano', -112, -170, 14],
    ['volcano', 108, -250, 14, { flip: true }],
    ['volcano', -100, -470, 14],
    ['volcano', 116, -540, 12, { flip: true, size: 0.85 }],
    ['deadTree', -128, -95, 1.5],
    ['deadTree', 132, -90, 1.5, { flip: true }],
    ['deadTree', -60, -300, 1.5],
    ['deadTree', 70, -400, 1.5, { flip: true }],
    ['deadTree', -136, -360, 1.5],
    ['deadTree', 136, -440, 1.5, { flip: true }],
    ['lavaRock', -70, -120, 4.5, { size: 1.2 }],
    ['lavaRock', 60, -40, 4, { size: 1 }],
    ['lavaRock', 128, -210, 4.5, { size: 1.3 }],
    ['lavaRock', -40, -380, 4, { size: 1 }],
    ['lavaRock', 52, -500, 4.5, { size: 1.2 }],
  ],
  // stage 6, the castle: pillars with hanging banners along the walls, shields and glowing doorways
  // on them, flag poles, a fortune teller's table of books and a crystal ball, stacks of spell books,
  // candle stands, flower planters, gargoyle statues and a book chest with a glowing face
  castle: [
    ['wallPillar', -147, -40, 4], ['wallPillar', 147, -40, 4, { flip: true }],
    ['wallPillar', -147, -180, 4], ['wallPillar', 147, -180, 4, { flip: true }],
    ['wallPillar', -147, -320, 4], ['wallPillar', 147, -320, 4, { flip: true }],
    ['wallPillar', -147, -460, 4], ['wallPillar', 147, -460, 4, { flip: true }],
    ['wallPillar', -147, -600, 4], ['wallPillar', 147, -600, 4, { flip: true }],
    ['wallShield', -149, -110, 0, { lift: 30 }], ['wallShield', 149, -110, 0, { flip: true, lift: 34 }],
    ['wallShield', -149, -390, 0, { lift: 34 }], ['wallShield', 149, -250, 0, { flip: true, lift: 30 }],
    ['wallShield', -149, -530, 0, { lift: 30 }], ['wallShield', 149, -530, 0, { flip: true, lift: 34 }],
    ['glowDoor', -149, -250, 0], ['glowDoor', 149, -390, 0, { flip: true }], ['glowDoor', -149, -640, 0],
    ['planter', -138, -140, 4], ['planter', 138, -280, 4, { flip: true }], ['planter', -138, -420, 4], ['planter', 138, -560, 4, { flip: true }],
    ['candelabra', -120, -70, 2], ['candelabra', 116, -210, 2], ['candelabra', -110, -350, 2], ['candelabra', 120, -500, 2], ['candelabra', -116, -580, 2],
    ['seerTable', -96, -220, 7],
    ['seerTable', 92, -440, 7, { flip: true }],
    ['bookStack', 108, -120, 4], ['bookStack', -84, -300, 4], ['bookStack', 80, -350, 4], ['bookStack', -100, -520, 4], ['bookStack', 104, -620, 4],
    ['flagPole', -60, -100, 1.5], ['flagPole', 64, -260, 1.5, { flip: true }], ['flagPole', -66, -480, 1.5], ['flagPole', 60, -580, 1.5, { flip: true }],
    ['gargoyle', 126, -70, 4, { flip: true }], ['gargoyle', -128, -270, 4], ['gargoyle', 126, -400, 4, { flip: true }],
    ['bookMimic', 118, -330, 5, { flip: true }], ['bookMimic', -112, -620, 5],
  ],
  // stage 7: the dream night. Crescent moons on clouds, ringed planets, stars, swirly clouds and comets
  // on the walls, twinkling stars all over them
  dream: [
    ['moonCloud', -128, -90, 10], ['moonCloud', 128, -280, 10, { flip: true }], ['moonCloud', -128, -620, 10], ['moonCloud', 128, -740, 10, { flip: true }],
    ['wallSaturn', -149, -60, 0, { lift: 44 }], ['wallSaturn', 149, -180, 0, { flip: true, lift: 50 }], ['wallSaturn', -149, -260, 0, { lift: 40 }],
    ['wallSaturn', 149, -470, 0, { flip: true, lift: 46 }], ['wallSaturn', -149, -560, 0, { lift: 50 }], ['wallSaturn', 149, -650, 0, { flip: true, lift: 42 }],
    ['wallStar', 149, -110, 0, { flip: true, lift: 62 }], ['wallStar', -149, -200, 0, { lift: 60 }], ['wallStar', 149, -380, 0, { flip: true, lift: 64 }],
    ['wallStar', -149, -500, 0, { lift: 62 }], ['wallStar', 149, -560, 0, { flip: true, lift: 58 }], ['wallStar', -149, -720, 0, { lift: 64 }],
    ['wallSwirl', -149, -140, 0, { lift: 24 }], ['wallSwirl', 149, -240, 0, { flip: true, lift: 28 }], ['wallSwirl', -149, -420, 0, { lift: 26 }],
    ['wallSwirl', 149, -600, 0, { flip: true, lift: 24 }], ['wallSwirl', -149, -770, 0, { lift: 28 }],
    ['wallComet', 149, -40, 0, { flip: true, lift: 66 }], ['wallComet', -149, -330, 0, { lift: 70 }], ['wallComet', 149, -520, 0, { flip: true, lift: 68 }], ['wallComet', -149, -680, 0, { lift: 70 }],
    ...[-30, -120, -210, -300, -390, -480, -570, -660, -750].flatMap((dz) => [['starField', -149.5, dz, 0], ['starField', 149.5, dz - 45, 0, { flip: true }]]),
    ['dreamCloud', 136, -30, 5, { flip: true }], ['dreamCloud', -136, -180, 5], ['dreamCloud', 136, -560, 5, { flip: true }], ['dreamCloud', -136, -700, 5],
  ],
  // stage 8: the cyber city. Neon signs, glowing circuit lines and metro stations on the walls; a food
  // stall, arcade machines, server racks, a PC tower with spinning fans, a trojan horse, a box titan,
  // robots and hologram stands along them
  cyber: [
    ['metroStation', -146.5, -130, 0], ['metroStation', 146.5, -640, 0, { flip: true }],
    ['towerFacade', -149.5, -330, 0, { w: 34, h: 66 }], ['towerFacade', 149.5, -160, 0, { flip: true, w: 30, h: 72 }], ['towerFacade', -149.5, -560, 0, { w: 38, h: 60 }],
    ['towerFacade', 149.5, -430, 0, { flip: true, w: 34, h: 68 }], ['towerFacade', -149.5, -790, 0, { w: 32, h: 70 }], ['towerFacade', 149.5, -760, 0, { flip: true, w: 36, h: 62 }],
    ['neonSign', 149, -60, 0, { flip: true, lift: 46, kind: 0 }], ['neonSign', -149, -250, 0, { lift: 50, kind: 1 }], ['neonSign', 149, -300, 0, { flip: true, lift: 52, kind: 2 }],
    ['neonSign', -149, -420, 0, { lift: 46, kind: 3 }], ['neonSign', 149, -540, 0, { flip: true, lift: 50, kind: 4 }], ['neonSign', -149, -720, 0, { lift: 48, kind: 0 }],
    ['neonSign', 149, -810, 0, { flip: true, lift: 52, kind: 1 }],
    ...[-40, -200, -360, -520, -680, -840].flatMap((dz) => [['wallCircuit', -149.5, dz, 0], ['wallCircuit', 149.5, dz + 60, 0, { flip: true }]]),
    ['steamStall', -133, -330, 8], ['steamStall', 133, -730, 8, { flip: true }],
    ['arcade', -139, -30, 4], ['arcade', 139, -170, 4, { flip: true }], ['arcade', -139, -560, 4],
    ['serverRack', 140, -95, 4, { flip: true }], ['serverRack', -140, -480, 4], ['serverRack', 140, -600, 4, { flip: true }], ['serverRack', -140, -800, 4],
    ['pcTower', 131, -240, 8, { flip: true }], ['pcTower', -131, -650, 8],
    ['trojanHorse', -124, -200, 13], ['trojanHorse', 124, -815, 13, { flip: true }],
    ['boxTitan', 127, -545, 10, { flip: true }], ['boxTitan', -127, -745, 10],
    ['robot', -139, -390, 4], ['robot', 139, -300, 4, { flip: true }], ['robot', -139, -860, 4],
    ['holoPedestal', 140, -680, 3, { flip: true }], ['holoPedestal', -140, -280, 3],
  ],
  // stage 9: the Japanese town. Canals run along both walls (drawn with the floor); red bridges arch over
  // them, tea-house roofs shade the walkways by the walls, stone lanterns stand on the canal banks,
  // paper lanterns, round windows and lattice windows hang on the walls, blossom trees by the water
  japan: [
    ...[[-1, -60], [1, -150], [-1, -260], [1, -340], [1, -560], [-1, -640], [1, -760], [-1, -870]].map(([sd, dz]) => ['stoneLantern', sd * 108, dz, 3, sd > 0 ? { flip: true } : {}]),
    ...[[-1, -120], [1, -250], [-1, -330], [1, -470], [-1, -600], [1, -720], [-1, -850]].map(([sd, dz]) => ['redBridge', sd * 128, dz, 0, sd > 0 ? { flip: true } : {}]),
    ['teaHouse', -149.5, -60, 0, { w: 48 }], ['teaHouse', 149.5, -260, 0, { flip: true, w: 52 }], ['teaHouse', -149.5, -380, 0, { w: 48 }],
    ['teaHouse', 149.5, -660, 0, { flip: true, w: 50 }], ['teaHouse', -149.5, -560, 0, { w: 46 }], ['teaHouse', 149.5, -40, 0, { flip: true, w: 44 }], ['teaHouse', -149.5, -820, 0, { w: 48 }],
    ['pavilion', -145, -200, 0, { len: 80 }], ['pavilion', 145, -380, 0, { flip: true, len: 80 }], ['pavilion', -145, -700, 0, { len: 80 }], ['pavilion', 145, -840, 0, { flip: true, len: 70 }],
    ...[[1, -90], [-1, -110], [1, -300], [-1, -420], [1, -520], [-1, -560], [1, -640], [-1, -790], [1, -890]].map(([sd, dz], i) => ['paperLantern', sd * 149, dz, 0, { flip: sd > 0, lift: 22 + (i % 3) * 4 }]),
    ['blossomTree', 145.5, -140, 0, { flip: true }], ['blossomTree', -145.5, -450, 0], ['blossomTree', 145.5, -600, 0, { flip: true }], ['blossomTree', -145.5, -900, 0],
  ],
  // stage 10: the ninja dojo. Ninja crests on the walls, bent bonsai trees dropping leaves, weapon
  // racks, training dummies, stone lanterns and bamboo fences along the walls
  ninja: [
    ...[[-1, -80], [1, -200], [-1, -340], [1, -470], [-1, -620], [1, -760], [-1, -900], [1, -960]].map(([sd, dz], i) => ['wallEmblem', sd * 149, dz, 0, { flip: sd > 0, lift: 38 + (i % 2) * 8 }]),
    ['teaHouse', -149.5, -250, 0, { dojo: true, w: 50 }], ['teaHouse', 149.5, -60, 0, { flip: true, dojo: true, w: 48 }], ['teaHouse', 149.5, -340, 0, { flip: true, dojo: true, w: 52 }],
    ['teaHouse', -149.5, -520, 0, { dojo: true, w: 48 }], ['teaHouse', 149.5, -620, 0, { flip: true, dojo: true, w: 50 }], ['teaHouse', -149.5, -760, 0, { dojo: true, w: 50 }], ['teaHouse', 149.5, -880, 0, { flip: true, dojo: true, w: 48 }],
    ['bonsai', -130, -150, 7], ['bonsai', 130, -300, 7, { flip: true }], ['bonsai', -130, -450, 7], ['bonsai', 130, -650, 7, { flip: true }], ['bonsai', -130, -800, 7], ['bonsai', 130, -930, 7, { flip: true }],
    ['weaponRack', -140, -240, 4], ['weaponRack', 140, -120, 4, { flip: true }], ['weaponRack', -140, -560, 4], ['weaponRack', 140, -760, 4, { flip: true }],
    ['trainingDummy', -136, -60, 3], ['trainingDummy', 136, -400, 3, { flip: true }], ['trainingDummy', -136, -700, 3], ['trainingDummy', 136, -860, 3, { flip: true }],
    ['stoneLantern', -140, -380, 3], ['stoneLantern', 140, -580, 3, { flip: true }], ['stoneLantern', -140, -960, 3],
    ['fenceRun', -146.5, -400, 0, { len: 80 }], ['fenceRun', 146.5, -760, 0, { flip: true, len: 60 }], ['fenceRun', 146.5, -150, 0, { flip: true, len: 60 }],
  ],
};
const AIRY = new Set(['tidePool', 'fallenLog', 'rainbow', 'floatingIsland', 'wallShield', 'glowDoor',
  'wallSaturn', 'wallStar', 'wallSwirl', 'wallComet', 'starField', 'metroStation', 'neonSign', 'wallCircuit', 'redBridge', 'pavilion',
  'paperLantern', 'roundWindow', 'latticeWindow', 'blossomTree', 'wallEmblem', 'fenceRun', 'towerFacade', 'teaHouse']); // kept though nothing walks into them
const WALL_BAND = 108; // landmarks nearer the middle than this are moved out to the wall
// The landmarks standing on the floor (trees, statues, corals, crystals, volcanoes...) are built this
// many times bigger than their plans, round their own spot: big, eye-catching scenery along the walls.
// Their radius grows with them, so they are moved out to the wall, spaced and walked into at their
// real size. (Things on the walls and in the air keep their size: nothing reaches over the wall tops.)
export const LANDMARK_GROW = 1.7;
const NO_GROW = new Set(['whirlwind']); // its spinning funnel is drawn on its own (SkyStage.js)
function zoneLandmarks(zone) {
  const kind = zone.landmarks === true ? 'forest' : zone.landmarks;
  const z0 = zone.maxZ;
  const out = LANDMARKS[kind].map(([type, x, dz, r, extra = {}]) => ({
    id: `land_${zone.id}_${type}_${x}_${-dz}`, zone: zone.id, type, x, z: z0 + dz, scale: 1, r, ...extra,
  }));
  for (const o of out) {
    if (o.type === 'solid' || AIRY.has(o.type) || NO_GROW.has(o.type) || !(o.r > 0)) continue;
    // ones set against the wall (lava falls, pillars...) stay as they are: grown, they would reach into it
    if (Math.abs(o.x) >= WALL_BAND && Math.abs(o.x) + o.r * LANDMARK_GROW > WORLD.halfX - 3) continue;
    o.grow = LANDMARK_GROW;
    o.r *= LANDMARK_GROW;
  }
  // out to the wall: what stands in the middle of the track moves to the same side, just in from the wall
  for (const o of out) {
    if (o.type === 'solid' || AIRY.has(o.type) || Math.abs(o.x) >= WALL_BAND) continue;
    o.x = (o.x < 0 ? -1 : 1) * (WORLD.halfX - 10 - Math.max(3, o.r));
  }
  // clear of the protector's ring of boxes, then spaced out along each wall
  const home = guardHome(zone), ring = boxRing(zone) + 12;
  const floor = out.filter((o) => o.type !== 'solid' && !AIRY.has(o.type));
  for (const o of floor) {
    if (Math.sign(o.x) !== Math.sign(home.x) || Math.abs(o.z - home.z) > ring + o.r) continue;
    if (Math.abs(o.x - home.x) > ring + o.r) continue;
    o.z = home.z + (o.z >= home.z ? 1 : -1) * (ring + o.r + 2);
  }
  for (const side of [-1, 1]) {
    const row = floor.filter((o) => Math.sign(o.x) === side).sort((a, b) => b.z - a.z);
    for (let i = 1; i < row.length; i++) {
      const gap = row[i - 1].r + row[i].r + 8;
      if (row[i - 1].z - row[i].z < gap) row[i].z = Math.max(zone.minZ + row[i].r + 4, row[i - 1].z - gap);
    }
  }
  return out.filter((o) => o.r > 0 || AIRY.has(o.type));
}

export const DECOR_TREES = (() => {
  const rnd = seeded(4242);
  const out = [];
  for (const zone of ZONES) {
    if (zone.landmarks) { out.push(...zoneLandmarks(zone)); continue; }
    const placed = [];
    const free = (x, z, gap) => Math.abs(x - pathX(z)) >= ROAD_HALF + 14
      && Math.abs(x) <= WORLD.halfX - 14
      && !TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 14 + 9 * t.scale) // room round the eggs
      && !placed.some((p) => Math.hypot(p.x - x, p.z - z) < gap);
    const plant = (x, z) => {
      const type = zone.decorType || pickWeighted(zone.trees, rnd);
      const scale = zone.treeScale * (zone.decorTreeSize ?? DECOR_TREE_SIZE) * (0.85 + rnd() * 0.3);
      const tree = { id: `decor${out.length}`, zone: zone.id, type, x, z, scale, r: decorTrunkRadius(type, scale) };
      out.push(tree);
      placed.push(tree);
    };
    const side = rnd() < 0.5 ? -1 : 1;
    const cx = side * (ROAD_HALF + 14 + (WORLD.halfX - ROAD_HALF - 28) / 2);
    const cz = zone.minZ + zone.depth * (0.3 + rnd() * 0.4);
    for (let i = 0, tries = 0; i < GROVE_TREES && tries < 200; tries++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * GROVE_RADIUS;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (!free(x, z, GROVE_GAP)) continue;
      plant(x, z);
      i++;
    }
    for (let i = 0, tries = 0; i < LONE_TREES && tries < 200; tries++) {
      const x = -WORLD.halfX + 18 + rnd() * (WORLD.halfX * 2 - 36);
      const z = zone.minZ + 14 + rnd() * (zone.maxZ - zone.minZ - 28);
      if (Math.hypot(x - cx, z - cz) < GROVE_RADIUS + 40 || !free(x, z, 40)) continue;
      plant(x, z);
      i++;
    }
  }
  return out;
})();

// How wide a guard animal is (its body's radius), for bumping into trees.
export const animalRadius = (type) => ANIMALS[type].scale * animalSize(type) * 1.7;

export const ANIMAL_SPAWNS = (() => {
  const rnd = seeded(777);
  const out = [];
  for (const zone of ZONES) {
    // zone.guards: a set number of guards (the giant ones), otherwise by the forest's length
    const count = zone.guards ?? Math.round(ANIMALS_PER_ZONE * zone.depth / ZONE_DEPTH);
    for (let i = 0; i < count; i++) {
      out.push({
        type: zone.animals ? zone.animals[i % zone.animals.length] : zone.animal, zone: zone.id,
        ...guardHome(zone),
      });
    }
  }
  return out;
})();
