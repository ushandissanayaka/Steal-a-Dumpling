// The stages' hand-placed landmarks (see LANDMARKS in gameData). Stage 1: the big old tree with a
// glowing crystal in its trunk, the fallen hollow log on rocks, little bamboo gardens with a flower
// bush and mushrooms, the stone statue with a carved face, boulders and round steamer baskets.
// Stage 2 (the ocean): corals on sandy rocks, tide pools, rock arches with sea plants and a giant
// clam with a pearl. Stage 3 (the gem cave): dark rocks with big glowing crystals and obsidian pillars.
// Stage 4 (the sky): floating islands, banks of cloud, rainbows and the bases of the whirlwinds (their
// spinning funnels are drawn in SkyStage.js). Stage 5 (the volcano): lava falls down the walls into
// stone basins, volcanoes with lava running down them, burnt trees, rocks with glowing cracks.
// Stage 6 (the castle): pillars with banners, shields and glowing doorways on the walls, flag poles,
// a fortune teller's table, stacks of spell books, candle stands, planters, gargoyles, a book chest.
// Every stage also has round steamer baskets lying about.
// All built from voxel boxes into the stage's shared meshes (v = lit, glow = unlit).
// A box's y is its bottom; rotations turn it round its middle.

const BARK = ['#5a3a22', '#4e321d', '#654126', '#47301c'];
const BARK_DARK = '#33200f';
const LEAVES = ['#3f9e3c', '#47ab42', '#368f35'];
const LEAF_TOP = '#5cc252';
const MOSS = ['#5cbf4a', '#4cad3e'];
const STONE = ['#7c879c', '#8a95a8', '#6e788c', '#939db0']; // blue-grey rocks
const GREY = ['#8a9096', '#9aa0a8', '#7a8088', '#a6acb2'];  // grey boulders and the statue
const GREYS = GREY;
const SEA_ROCK = ['#3e4a66', '#4a5878', '#36405a', '#55637f']; // dark blue-grey sea rocks
const SAND = ['#e8dcbc', '#dccfab', '#efe4c8'];                 // the pale sand slabs under the corals
const DARK_ROCK = ['#2a2438', '#332c44', '#231e30', '#3a3250']; // the gem cave's near-black rock
const CORAL = { pink: ['#f27a9a', '#e86a8c', '#ff8fb0'], lavender: ['#b69ae8', '#a488dc', '#c6aef0'] };
const SEAWEED = ['#2f9a6a', '#3aaa78', '#268a5c'];
const GEM_PINK = ['#ff7ae0', '#ff9af0', '#f060d8'];
const GEM_TEAL = ['#5ff4e0', '#7ffff0', '#40dcc8'];
const WOOD = '#8a5a34';
const CRYSTAL = ['#ffe14a', '#ffc21f'];
const CLOUD = ['#ffffff', '#f4f8ff', '#e8f0fc', '#dde8f8']; // blocky clouds, lit from above
const SKY_ROCK = ['#7a8cae', '#6a7c9e', '#8a9cbc', '#5c6e90']; // the blue-grey rock under the islands
const ICICLE = ['#a8ecff', '#c8f6ff', '#88dcff'];            // the glowing ice hanging from them
const LAVA = ['#ff6a1a', '#ff7e22', '#ff5a12'];
const LAVA_HOT = ['#ffd04a', '#ffb43a'];
const LAVA_DARK = '#e0401a';
const VOLCANIC = ['#4a4652', '#3e3a46', '#55505e', '#38343f']; // dark grey volcanic rock
const CHAR = ['#26242c', '#302c36', '#1e1c24'];                // burnt black wood
const CASTLE = ['#4c5276', '#565c82', '#444a6c', '#5e6490'];    // dark blue-grey castle stone
const GOLD = '#e0b04a';
const BANNER = '#5e2a5c';
const BOOKS = ['#8a2a3a', '#2a3a7a', '#2e6a4a', '#6a3a8a', '#7a4a2a', '#3a2a5a', '#a0603a'];
const PAGES = '#f4ead2';
const SPELL = '#ff7ad8';
const CANDLE_FLAME = '#7ff4ff';
const RAINBOW_BANDS = ['#ff5a6a', '#ff9a3a', '#ffe04a', '#6ae06a', '#4ab8ff', '#7a7aff', '#c07aff'];

function seededFrom(text) {
  let s = [...String(text)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const pickOf = (rnd) => (list) => list[Math.floor(rnd() * list.length)];

// A rough heap of rocks round (x, z): n chunky boxes, turned every way.
function rockPile(v, x, z, radius, n, rnd, colors = STONE) {
  const pick = pickOf(rnd);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * radius;
    const s = 1.6 + rnd() * 2.4;
    v.box(x + Math.cos(a) * r, -0.3, z + Math.sin(a) * r, s * 1.3, s * 0.8, s, pick(colors), { ry: rnd() * 3, rx: (rnd() - 0.5) * 0.3 });
  }
}

function mushroom(v, x, z, cap, s = 1) {
  v.box(x, 0, z, 0.5 * s, 1.1 * s, 0.5 * s, '#f4ead8');
  v.box(x, 1.1 * s, z, 1.6 * s, 0.6 * s, 1.6 * s, cap);
  v.box(x, 1.7 * s, z, 1, 0.3 * s, 1, cap);
  v.box(x + 0.4 * s, 1.75 * s, z + 0.3 * s, 0.32, 0.3 * s, 0.32, '#fff6e8');
}
const MUSHROOM_CAPS = ['#f28a2a', '#e8293c', '#d8a868', '#ff6a3a'];

// A little cluster of mushrooms (the small ones lying all over the stage too).
export function mushroomCluster(v, x, z, rnd, n = 3) {
  const pick = pickOf(rnd);
  for (let i = 0; i < n; i++) mushroom(v, x + (rnd() - 0.5) * 3, z + (rnd() - 0.5) * 3, pick(MUSHROOM_CAPS), 0.7 + rnd() * 0.6);
}

// A round bush with white and pink flowers dotted over it.
function flowerBush(v, x, y, z, s, rnd) {
  const pick = pickOf(rnd);
  v.box(x, y, z, 4.4 * s, 2.6 * s, 4 * s, '#4caf50', { ry: rnd() * 3 });
  v.box(x, y + 2.2 * s, z, 3 * s, 1.4 * s, 2.8 * s, '#5cbf4a', { ry: rnd() * 3 });
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    v.box(x + Math.cos(a) * 2 * s, y + (0.8 + rnd() * 2.6) * s, z + Math.sin(a) * 1.9 * s, 0.8, 0.6, 0.8, pick(['#ffffff', '#ffb7dc', '#ffffff', '#ff8fc4']));
  }
}

// One bamboo stalk: green segments with darker rings at the joints and a few leaves near the top.
function bambooStalk(v, x, z, h, rnd) {
  const pick = pickOf(rnd);
  const lean = (rnd() - 0.5) * 0.08;
  for (let y = 0; y < h; y += 3) {
    const seg = Math.min(3, h - y);
    v.box(x + lean * y, y, z, 1, seg - 0.2, 1, pick(['#5fbf3a', '#6ccb44', '#55b034']));
    v.box(x + lean * y, y + seg - 0.25, z, 1.25, 0.3, 1.25, '#3a8a2a');
  }
  for (let i = 0; i < 4; i++) {
    const y = h * (0.55 + rnd() * 0.45), a = rnd() * Math.PI * 2;
    v.box(x + lean * y + Math.cos(a) * 1.6, y, z + Math.sin(a) * 1.6, 3.4, 0.2, 0.9, pick(['#4aa82a', '#7fd84a']), { ry: -a, rz: -0.35 });
  }
}

const LIDS = {
  pink: ['#e88aa8', '#d06e8e'], green: ['#6aa84a', '#528a36'], plain: ['#d8a868', '#b8884a'],
  red: ['#e0523a', '#b83e2a'], purple: ['#8a6ae0', '#6a4ec0'], teal: ['#4ab8b0', '#348e88'], blue: ['#5a9ae8', '#3e78c8'],
  cream: ['#f4e6b8', '#e0c47a'], stone: ['#d8dce6', '#a8aec0'],
};

// A branching coral: a short trunk splitting into fingers that bend up, all one colour.
function coral(v, x, y, z, h, colors, rnd) {
  const pick = pickOf(rnd);
  const c = pick(colors);
  v.box(x, y, z, 1.6, h * 0.45, 1.6, c);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rnd(), out = 1.2 + rnd() * 1.6, by = y + h * (0.3 + rnd() * 0.25);
    const bx = x + Math.cos(a) * out, bz = z + Math.sin(a) * out;
    v.box((x + bx) / 2, by, (z + bz) / 2, out + 1, 1.1, 1.1, c, { ry: -a });            // the arm out
    const up = h * (0.35 + rnd() * 0.35);
    v.box(bx, by, bz, 1.1, up, 1.1, pick(colors));                                       // and up
    v.box(bx, by + up, bz, 1.25, 0.5, 1.25, '#ffd0dc');                                  // a pale tip
  }
  v.box(x, y + h * 0.45, z, 1.2, h * 0.5, 1.2, c);
  v.box(x, y + h * 0.95, z, 1.35, 0.5, 1.35, '#ffd0dc');
}

// Seaweed: a few tall wavy green strands.
function seaweed(v, x, z, rnd, n = 3, tall = 1) {
  const pick = pickOf(rnd);
  for (let i = 0; i < n; i++) {
    const dx = (rnd() - 0.5) * 2.4, dz = (rnd() - 0.5) * 2.4;
    let y = 0;
    for (let k = 0; k < 4; k++) {
      const h = (1.6 + rnd()) * tall;
      v.box(x + dx + Math.sin(k * 1.3 + i) * 0.5, y, z + dz, 0.6, h, 0.35, pick(SEAWEED), { rz: Math.sin(k + i) * 0.25 });
      y += h * 0.9;
    }
  }
}

// A glowing crystal standing on (x, y, z): a tall block leaning by lean (towards ry), a narrower
// block for its point and a pale tip; glow = it shines. Rotations turn a box round its middle, so each
// piece's middle is placed along the leaning axis.
function crystal(glow, v, x, y, z, h, w, colors, lean, ry, rnd) {
  const pick = pickOf(rnd);
  const c = pick(colors);
  const dx = -Math.sin(lean) * Math.cos(ry), dy = Math.cos(lean), dz = Math.sin(lean) * Math.sin(ry); // up the crystal
  const piece = (at, len, width, color) => {
    const cx = x + dx * at, cy = y + dy * at, cz = z + dz * at; // the piece's middle
    glow.box(cx, cy - len / 2, cz, width, len, width, color, { ry, rz: lean });
  };
  piece(h * 0.4, h * 0.8, w, c);
  piece(h * 0.88, h * 0.2, w * 0.62, pick(colors));
  piece(h * 1.0, h * 0.08, w * 0.3, '#ffeefc');
}

// A blocky cloud: a big soft block with smaller ones round it and on top, s = its size.
export function cloudPuff(v, x, y, z, s, rnd) {
  const pick = pickOf(rnd);
  v.box(x, y, z, 6 * s, 3.2 * s, 4.4 * s, pick(CLOUD));
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2, r = (2 + rnd() * 1.6) * s, w = (2.6 + rnd() * 2) * s;
    v.box(x + Math.cos(a) * r, y + rnd() * 1.2 * s, z + Math.sin(a) * r * 0.7, w, (2 + rnd() * 1.4) * s, w * 0.8, pick(CLOUD), { ry: rnd() * 0.6 });
  }
  v.box(x + (rnd() - 0.5) * s, y + 2.6 * s, z, 3.4 * s, 2 * s, 2.8 * s, CLOUD[0]);
}

// A small island floating in the air at height y: a white top with cloud tufts, blue-grey rock in
// layers getting narrower down to a point, and glowing icicles hanging under it.
export function floatingIsland(v, glow, x, y, z, s, rnd) {
  const pick = pickOf(rnd);
  const ry = rnd() * 3;
  v.box(x, y, z, 9 * s, 1.4 * s, 8 * s, '#f6faff', { ry });                     // the top
  v.box(x, y - 2 * s, z, 8.4 * s, 2 * s, 7.4 * s, pick(SKY_ROCK), { ry });
  v.box(x, y - 4 * s, z, 6.2 * s, 2 * s, 5.6 * s, pick(SKY_ROCK), { ry: ry + 0.3 });
  v.box(x, y - 5.8 * s, z, 3.8 * s, 1.8 * s, 3.4 * s, pick(SKY_ROCK), { ry: ry + 0.6 });
  v.box(x, y - 7.2 * s, z, 1.6 * s, 1.4 * s, 1.6 * s, pick(SKY_ROCK), { ry });
  for (let i = 0; i < 4; i++) {
    const a = ry + (i / 4) * Math.PI * 2 + rnd() * 0.5, r = (1.4 + rnd() * 1.6) * s, h = (1.6 + rnd() * 2.6) * s;
    glow.box(x + Math.cos(a) * r, y - 4 * s - h, z + Math.sin(a) * r, 0.6 * s, h, 0.6 * s, pick(ICICLE));
  }
  // tufts of cloud and a little white rock on top
  v.box(x + 2 * s, y + 1.4 * s, z - 1 * s, 3 * s, 1.4 * s, 2.4 * s, CLOUD[1], { ry });
  v.box(x - 2.2 * s, y + 1.4 * s, z + 1.5 * s, 2 * s, 1 * s, 1.8 * s, CLOUD[2], { ry });
  if (rnd() < 0.6) glow.box(x - 0.5 * s, y + 1.4 * s, z - 1.6 * s, 0.6 * s, 2 * s, 0.6 * s, pick(ICICLE), { rz: 0.3 });
}

// An eight-sided ring (four boxes turned 45 degrees apart) round (x, z): rad = half its width.
function octRing(target, x, y, z, rad, tall, color) {
  for (let k = 0; k < 4; k++) target.box(x, y, z, rad * 2, tall, rad * 0.83, color, k ? { ry: (k * Math.PI) / 4 } : undefined);
}

// One book lying flat: its cover, the pale page edges on three sides.
function book(v, x, y, z, w, h, d, color, ry = 0) {
  v.box(x, y, z, w, h, d, color, { ry });
  v.box(x + Math.cos(ry) * 0.15, y + h * 0.15, z - Math.sin(ry) * 0.15, w - 0.2, h * 0.7, d + 0.06, PAGES, { ry });
}

// An open book: two pages rising in a shallow V from the spine, covers under them, a glowing sigil.
function openBook(v, glow, x, y, z, s, ry, rnd) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  for (const side of [-1, 1]) {
    const ox = c * side * 1.1 * s, oz = -sn * side * 1.1 * s;
    v.box(x + ox, y, z + oz, 2.3 * s, 0.25 * s, 3 * s, BOOKS[Math.floor(rnd() * BOOKS.length)], { ry, rz: side * 0.12 });
    v.box(x + ox, y + 0.25 * s, z + oz, 2.1 * s, 0.25 * s, 2.8 * s, PAGES, { ry, rz: side * 0.12 });
    glow.box(x + ox, y + 0.52 * s, z + oz, 1 * s, 0.04, 1 * s, SPELL, { ry: ry + 0.785, rz: side * 0.12 });
  }
}

const BUILD = {
  // The big old tree: a thick twisting trunk on roots and rocks, four branches holding flat layered
  // platforms of leaves, a glowing yellow crystal set in the trunk, a little hollow and moss.
  bigTree(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    rockPile(v, x, z, 11, 12, rnd);
    // roots spreading out over the rocks
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.4;
      const len = 7 + rnd() * 5;
      v.box(x + Math.cos(a) * len * 0.45, 0.6, z + Math.sin(a) * len * 0.45, len, 2.2, 2.4, pick(BARK), { ry: -a, rz: 0.25 });
    }
    // the trunk: stacked chunks that drift round as they go up, so it looks twisted
    let cx = x, cz = z;
    const H = 34;
    for (let y = 0, i = 0; y < H; y += 4, i++) {
      const w = 9 - y * 0.08;
      cx = x + Math.sin(i * 0.9) * 1.4;
      cz = z + Math.cos(i * 0.7) * 1.2;
      v.box(cx, y, cz, w, 4.3, w * 0.92, pick(BARK), { ry: i * 0.12 });
      if (i % 2) v.box(cx + w / 2 - 0.3, y + 1, cz, 0.6, 2.4, w * 0.5, BARK_DARK, { ry: i * 0.12 }); // bark groove
    }
    // the hollow, and moss on the trunk
    v.box(x + 4.3, 4, z - 1.5, 0.6, 3.6, 2.6, '#1f140a');
    v.box(x - 3.2, 9, z + 3.8, 3, 1, 2, pick(MOSS));
    // the glowing crystal facing the road (east, +x)
    glow.box(x + 4.6, 13, z + 0.8, 1.6, 4.4, 2.4, CRYSTAL[0], { rx: 0.4 });
    glow.box(x + 4.7, 13.6, z + 0.8, 1.4, 3.2, 1.6, CRYSTAL[1], { rx: -0.5 });
    glow.box(x + 4.9, 14.2, z + 0.8, 0.6, 1.8, 0.8, '#fff6c8');
    // branches and their leaf platforms
    const branches = [[0.6, 22, 13, 1.25], [2.3, 26, 12, 1.1], [3.9, 18, 11, 1], [5.2, 30, 10, 1.15], [1.5, 33, 6, 1.4]];
    for (const [a, y, len, size] of branches) {
      const ex = Math.cos(a) * len, ez = Math.sin(a) * len;
      // the branch: a thick beam angled up and out from the trunk
      v.box(x + ex / 2, y - 2, z + ez / 2, len, 2.4, 2.4, pick(BARK), { ry: -a, rz: 0.35 });
      const px = x + ex, pz = z + ez, py = y + len * 0.18;
      // a flat platform of leaves: a dark underside, the main layer, a lighter top, blocks hanging down
      const w = 18 * size, d = 15 * size;
      v.box(px, py, pz, w, 1.6, d, LEAVES[2], { ry: rnd() * 3 });
      v.box(px, py + 1.4, pz, w * 0.92, 2.6, d * 0.92, pick(LEAVES), { ry: rnd() * 3 });
      v.box(px + (rnd() - 0.5) * 3, py + 3.8, pz + (rnd() - 0.5) * 3, w * 0.6, 1.6, d * 0.6, LEAF_TOP, { ry: rnd() * 3 });
      for (let i = 0; i < 5; i++) {
        const ha = rnd() * Math.PI * 2, hr = (0.3 + rnd() * 0.35) * w;
        v.box(px + Math.cos(ha) * hr, py - 1.6 - rnd() * 1.4, pz + Math.sin(ha) * hr * 0.8, 2.2, 2.4 + rnd() * 1.6, 2.2, pick(LEAVES));
      }
    }
    // a crown on top of the trunk
    v.box(x, H, z, 16, 3, 15, pick(LEAVES), { ry: 0.4 });
    v.box(x, H + 2.6, z, 10, 2.6, 9, LEAF_TOP, { ry: 0.9 });
    mushroomCluster(v, x + 9, z + 8, rnd, 3);
    mushroomCluster(v, x + 8, z - 10, rnd, 2);
  },

  // The fallen hollow log: lying north-south on a bed of rocks, bark ridges, dark hollow ends with
  // rings, moss on top, a broken branch sticking up and a little green sprout.
  fallenLog(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const L = 34, D = 8.5, y = 1.2;
    rockPile(v, x, z - L / 2 + 3, 6, 7, rnd);
    rockPile(v, x, z + L / 2 - 3, 6, 7, rnd);
    rockPile(v, x + 2, z, 5, 4, rnd);
    // the round body: an octagon (four bands turned every 45 degrees round its length), in two
    // shades of bark, with long bark strips along it
    const a = D / 2, cy = y + a;
    for (let k = 0; k < 4; k++) v.box(x, cy - a * 0.415, z, a * 2, a * 0.83, L, k % 2 ? '#6e4224' : '#7a4a2a', k ? { rz: (k * Math.PI) / 4 } : undefined);
    for (let i = 0; i < 7; i++) {
      const ang = -0.3 + (i / 6) * (Math.PI + 0.6); // round the top half
      v.box(x + Math.cos(ang) * (a + 0.05), cy + Math.sin(ang) * (a + 0.05) - 0.2, z + (rnd() - 0.5) * 6, 0.5, 0.4, L * (0.5 + rnd() * 0.35), i % 2 ? '#5a3420' : '#8a5a34', { rz: ang });
    }
    // the hollow ends: a pale ring of wood round a dark hole
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) v.box(x, cy - a * 0.38, z + s * (L / 2 + 0.05), a * 1.84, a * 0.76, 0.3, '#c8955a', k ? { rz: (k * Math.PI) / 4 } : undefined);
      for (let k = 0; k < 4; k++) v.box(x, cy - a * 0.27, z + s * (L / 2 + 0.15), a * 1.3, a * 0.54, 0.3, '#2a1a10', k ? { rz: (k * Math.PI) / 4 } : undefined);
    }
    // moss, a broken branch and a sprout on top
    for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 3, y + D - 0.2, z - L / 2 + 4 + rnd() * (L - 8), 3 + rnd() * 3, 0.6, 3 + rnd() * 4, pick(MOSS), { ry: rnd() });
    v.box(x + 1.5, y + D - 1, z - 6, 1.8, 6, 1.8, '#5a3420', { rz: -0.5, rx: 0.2 });
    v.box(x - 1, y + D - 0.2, z + 6, 0.3, 2.2, 0.3, '#3a8a2a');
    v.box(x - 1.6, y + D + 1.8, z + 6, 1.6, 0.2, 0.8, '#5cbf4a', { rz: 0.4 });
    v.box(x - 0.4, y + D + 2, z + 6, 1.6, 0.2, 0.8, '#5cbf4a', { rz: -0.4 });
    mushroomCluster(v, x + 6, z + L / 2 - 2, rnd, 3);
    mushroomCluster(v, x - 6, z - 4, rnd, 2);
  },

  // A little garden: bamboo stalks in a clump on a low bed of rocks, a flower bush and mushrooms.
  bambooGarden(v, glow, t) {
    const rnd = seededFrom(t.id);
    const { x, z } = t;
    const out = t.flip ? -1 : 1; // which way the bush and mushrooms sit (towards the road)
    rockPile(v, x, z, 7, 9, rnd);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 5;
      bambooStalk(v, x + Math.cos(a) * r, z + Math.sin(a) * r, 12 + rnd() * 14, rnd);
    }
    flowerBush(v, x + out * 7, 0.8, z + 5, 1, rnd);
    flowerBush(v, x + out * 4, 0, z - 8, 0.7, rnd);
    mushroomCluster(v, x + out * 10, z - 2, rnd, 4);
    mushroomCluster(v, x + out * 3, z + 11, rnd, 3);
  },

  // A tall old stone with a face carved into it, on a ring of rocks, moss on its head and broken
  // planks leaning on it.
  rockStatue(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const f = -1; // it faces the road (west, -x)
    rockPile(v, x, z, 9, 12, rnd);
    v.box(x, 0, z, 8, 19, 7, GREY[0]);
    v.box(x, 2, z, 8.6, 6, 7.6, GREY[2]);
    v.box(x + 0.4, 19, z, 6.6, 2.4, 6, GREY[1]);
    // the carved face
    const fx = x + f * 4.05;
    v.box(fx, 14.4, z, 0.4, 0.9, 5.6, '#5d636a');                    // brow
    for (const s of [-1, 1]) v.box(fx, 12.2, z + s * 1.5, 0.3, 1.6, 1.4, '#2a2e33'); // eyes
    v.box(fx + f * 0.6, 9.4, z, 1.2, 3.2, 1.6, GREY[3]);              // nose
    v.box(fx, 6.6, z, 0.3, 0.9, 3.6, '#2a2e33');                     // mouth
    // moss on top and down one side
    v.box(x + 0.4, 21.3, z, 7, 0.8, 6.4, MOSS[0]);
    v.box(x + 3.6, 15, z - 2.4, 1.2, 6, 2, MOSS[1]);
    // broken planks leaning against it
    for (let i = 0; i < 3; i++) v.box(x + f * (5 + i), 0, z + 3 + i * 1.6, 1.4, 8 - i * 2, 0.5, WOOD, { rz: f * (0.5 + i * 0.2), ry: rnd() * 0.5 });
    mushroomCluster(v, x + f * 8, z - 6, rnd, 3);
    v.box(x + f * 8, 0, z + 7, 2.4, 1, 2, pick(STONE), { ry: 0.6 });
  },

  // ---------------------------------------------------------------- stage 2: the ocean
  // Pale sand slabs on the sea floor with dark rocks, a big coral (pink or lavender), small corals,
  // seaweed and a shell or two.
  coralGarden(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const out = t.flip ? -1 : 1;
    for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 10, 0, z + (rnd() - 0.5) * 10, 7 + rnd() * 5, 0.6 + rnd() * 0.5, 6 + rnd() * 4, pick(SAND), { ry: rnd() * 3 });
    rockPile(v, x - out * 2, z, 4, 5, rnd, SEA_ROCK);
    const colors = rnd() < 0.6 ? CORAL.pink : CORAL.lavender;
    coral(v, x, 1, z, 13 + rnd() * 5, colors, rnd);
    coral(v, x + out * 5, 0.6, z + 4, 6 + rnd() * 3, rnd() < 0.5 ? CORAL.lavender : CORAL.pink, rnd);
    seaweed(v, x - out * 5, z - 3, rnd, 3);
    seaweed(v, x + out * 2, z + 7, rnd, 2, 0.7);
    // a little shell
    for (let i = 0; i < 5; i++) v.box(x + out * 7, 0.6, z - 5, 0.5, 0.4, 2.2, '#ffe0ec', { ry: -0.6 + i * 0.3 });
  },

  // A tide pool: a pale sand rim round a lighter blue pool (flat: you walk over it), rocks and corals
  // round the edge.
  tidePool(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    for (const [dx, dz, w, d] of [[0, -9, 26, 5], [0, 9, 22, 5], [-12, 0, 5, 22], [12, 1, 5, 18], [8, -6, 8, 6]]) v.box(x + dx, 0, z + dz, w, 0.35, d, pick(SAND));
    v.box(x, 0, z, 20, 0.2, 14, '#7fd0f4');
    v.box(x - 1, 0.02, z + 1, 14, 0.2, 9, '#95dcf8');
    for (const [dx, dz] of [[-11, -9], [13, 6], [9, -9]]) v.box(x + dx, 0, z + dz, 2.6, 1.8, 2.2, pick(SEA_ROCK), { ry: rnd() * 3 });
    coral(v, x - 12, 0.3, z + 8, 5, CORAL.pink, rnd);
    seaweed(v, x + 13, z - 3, rnd, 2, 0.6);
  },

  // A rock arch on sand with sea plants growing on it and a coral beside it.
  rockArch(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const out = t.flip ? -1 : 1;
    for (let i = 0; i < 3; i++) v.box(x + (rnd() - 0.5) * 8, 0, z + (rnd() - 0.5) * 12, 8, 0.5, 7, pick(SAND), { ry: rnd() * 3 });
    for (const dz of [-6, 6]) {
      v.box(x, 0, z + dz, 6, 9, 5, pick(SEA_ROCK), { ry: rnd() * 0.3 });
      v.box(x + 0.5, 8, z + dz * 0.8, 5, 4, 5, pick(SEA_ROCK), { ry: rnd() * 0.3 });
    }
    v.box(x, 11.5, z, 6.5, 4, 17, pick(SEA_ROCK), { rx: 0.08 });
    v.box(x - out * 0.5, 15, z + 2, 4.5, 2, 9, pick(SEA_ROCK));
    seaweed(v, x, z - 5, rnd, 2, 0.6);
    for (let i = 0; i < 3; i++) v.box(x + (rnd() - 0.5) * 3, 15.4, z - 4 + i * 3, 0.5, 2 + rnd() * 2, 0.5, pick(SEAWEED), { rz: (rnd() - 0.5) * 0.6 });
    coral(v, x + out * 2, 17, z + 4, 5, CORAL.lavender, rnd);
    coral(v, x + out * 7, 0.4, z - 2, 7, CORAL.pink, rnd);
  },

  // The giant clam: a huge ribbed shell, open, its lid raised behind, a big glowing pearl inside.
  giantShell(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const face = t.x > 0 ? -1 : 1; // it opens towards the road
    for (let i = 0; i < 4; i++) v.box(x + (rnd() - 0.5) * 16, 0, z + (rnd() - 0.5) * 16, 10, 0.6, 8, pick(SAND), { ry: rnd() * 3 });
    const R = 16, RIBS = 13;
    // the bottom half: a shallow ribbed bowl
    v.box(x, 0, z, R * 1.5, 2.4, R * 1.5, '#e8dcf4', { ry: Math.PI / 4 });
    v.box(x, 0, z, R * 1.6, 2.6, R * 1.2, '#f2e8fa');
    v.box(x, 2.2, z, R * 1.3, 0.6, R * 1.0, '#c8b8e8');                // the inside, a shade darker
    // the lid, open: an upright fan of ribs spreading from the hinge at the back (a scallop)
    const hx = x - face * R * 0.7, hy = 1.5;
    for (let i = 0; i < RIBS; i++) {
      const a = -1.25 + (i / (RIBS - 1)) * 2.5;                          // round the fan
      const len = R * (0.95 + 0.1 * Math.cos(a * 2));
      const color = i % 2 ? '#f6eefc' : '#e2d2f2';
      const cy = hy + Math.cos(a) * len / 2, cz = z + Math.sin(a) * len / 2; // the rib's middle
      v.box(hx - face * 0.3 * (i % 2), cy - len / 2, cz, 1.4, len, (Math.PI * R) / RIBS + 0.6, color, { rx: a, rz: -face * 0.18 });
    }
    v.box(hx, 0.5, z, 3, 3, 6, '#cbb8e4'); // the hinge
    // the pearl: stacked rounder and rounder layers, glowing white
    const px = x + face * 1.5, py = 2.6, PR = 3.6;
    for (const [h, k] of [[0, 0.55], [0.12, 0.85], [0.3, 1], [0.55, 1], [0.75, 0.85], [0.9, 0.55]]) {
      glow.box(px, py + h * PR * 2, z, PR * 2 * k, PR * 0.4, PR * 2 * k, '#fdf8ff', { ry: Math.PI / 4 });
      glow.box(px, py + h * PR * 2, z, PR * 2 * k, PR * 0.4, PR * 2 * k, '#f4eeff');
    }
    glow.box(px + face * 0.8, py + PR * 1.3, z + 0.8, PR * 0.6, PR * 0.4, PR * 0.4, '#ffffff'); // the shine on it
    coral(v, x + face * 10, 0.4, z + 9, 7, CORAL.pink, rnd);
    seaweed(v, x - face * 4, z - 11, rnd, 3);
  },

  // ---------------------------------------------------------------- stage 3: the gem cave
  // A heap of near-black rock with big glowing pink crystals growing out of it and small teal ones.
  crystalCluster(v, glow, t) {
    const rnd = seededFrom(t.id);
    const { x, z } = t;
    const out = t.flip ? -1 : 1;
    rockPile(v, x, z, 6, 10, rnd, DARK_ROCK);
    v.box(x, 0, z, 9, 4.5, 8, DARK_ROCK[0], { ry: rnd() * 3 });
    v.box(x - out * 1, 3.5, z, 6, 3.5, 5.5, DARK_ROCK[1], { ry: rnd() * 3 });
    // the big crystals, leaning out like a bunch
    const big = [[0, 0, 19, 3.4, 0.12, 0], [out * 3, 2, 15, 2.8, 0.5, 0], [-out * 3, -1, 13, 2.6, 0.5, Math.PI], [out * 1, -3.5, 11, 2.2, 0.45, -Math.PI / 2], [-out * 1, 3.5, 10, 2, 0.5, Math.PI / 2], [out * 5, -2, 7, 1.6, 0.7, 0.3]];
    big.forEach(([dx, dz, h, w, lean, ry]) => crystal(glow, v, x + dx, 2.5, z + dz, h, w, GEM_PINK, lean, ry, rnd));
    for (let i = 0; i < 4; i++) {
      const a = rnd() * Math.PI * 2, r = 5 + rnd() * 3;
      crystal(glow, v, x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 2.5 + rnd() * 2.5, 0.9, GEM_TEAL, (rnd() - 0.5) * 0.8, rnd() * 3, rnd);
    }
  },

  // A tall obsidian pillar against the wall, in uneven blocks, crystals growing out of it.
  crystalPillar(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const out = t.flip ? -1 : 1;
    let y = 0;
    for (let i = 0; i < 6; i++) {
      const h = 5 + rnd() * 4, w = 7 - i * 0.5;
      v.box(x + (rnd() - 0.5) * 1.5, y, z + (rnd() - 0.5) * 1.5, w, h, w * 0.9, pick(DARK_ROCK), { ry: (rnd() - 0.5) * 0.4 });
      if (i % 2) glow.box(x + out * (w / 2 + 0.05), y + h * 0.3, z, 0.2, h * 0.5, 0.5, GEM_PINK[0], { rx: 0.5 }); // a glowing crack
      y += h * 0.92;
    }
    crystal(glow, v, x + out * 3.5, y * 0.55, z + 1, 5, 1.4, GEM_PINK, -out * 0.9, 0, rnd);
    crystal(glow, v, x + out * 3, y * 0.3, z - 2, 3.5, 1, GEM_TEAL, -out * 1, 0.4, rnd);
    crystal(glow, v, x, y - 0.5, z, 6, 1.8, GEM_PINK, 0.1, 0.5, rnd);
    rockPile(v, x + out * 4, z, 3, 4, rnd, DARK_ROCK);
  },

  // ---------------------------------------------------------------- stage 4: the sky
  // An island floating high up (t.lift), with a smaller one near it and a wisp of cloud.
  floatingIsland(v, glow, t) {
    const rnd = seededFrom(t.id);
    const s = t.size || 1, y = t.lift || 40;
    floatingIsland(v, glow, t.x, y, t.z, s, rnd);
    floatingIsland(v, glow, t.x + (rnd() < 0.5 ? -1 : 1) * 12 * s, y - 6 - rnd() * 8, t.z + (rnd() - 0.5) * 10, s * 0.45, rnd);
    cloudPuff(v, t.x + (rnd() - 0.5) * 14, y - 12 - rnd() * 6, t.z + 8 * s, 0.7 * s, rnd);
  },

  // A big bank of cloud lying on the ground, piled up high in the middle.
  cloudBank(v, glow, t) {
    const rnd = seededFrom(t.id);
    const out = t.flip ? -1 : 1;
    cloudPuff(v, t.x, 0, t.z, 2, rnd);
    cloudPuff(v, t.x + out * 6, 4, t.z + 3, 1.4, rnd);
    cloudPuff(v, t.x - out * 7, 0, t.z - 5, 1.3, rnd);
    cloudPuff(v, t.x + out * 2, 8, t.z - 2, 1, rnd);
    if (rnd() < 0.7) glow.box(t.x + out * 9, 0, t.z + 7, 0.8, 3.5, 0.8, ICICLE[0], { rz: 0.2 }); // a glinting shard of ice
  },

  // A rainbow: seven glowing bands in an arch standing across the stage (along z), its feet in clouds.
  rainbow(v, glow, t) {
    const rnd = seededFrom(t.id);
    const R = 26, SEG = 44, BAND = 1.25;
    RAINBOW_BANDS.forEach((color, b) => {
      const r = R - b * BAND;
      const len = (Math.PI * r) / SEG + 0.5;
      for (let i = 0; i < SEG; i++) {
        const a = ((i + 0.5) / SEG) * Math.PI;
        const cz = t.z + Math.cos(a) * r, cy = Math.sin(a) * r;
        glow.box(t.x, cy - BAND / 2, cz, 1.4, BAND, len, color, { rx: Math.PI / 2 - a });
      }
    });
    // the clouds its ends rest in
    for (const end of [-1, 1]) {
      const ez = t.z + end * (R - BAND * 3);
      cloudPuff(v, t.x, 0, ez, 1.7, rnd);
      cloudPuff(v, t.x + 3, 3.5, ez + end * 2, 1.1, rnd);
    }
  },

  // The bottom of a whirlwind: a round pale platform with a glowing rim, cloud round its edge and a
  // lamp beside it (the spinning funnel and the islands flying round it are in SkyStage.js).
  whirlwind(v, glow, t) {
    const rnd = seededFrom(t.id);
    const { x, z } = t;
    const ring = (y, rad, tall, color, target = v) => {
      for (let k = 0; k < 4; k++) target.box(x, y, z, rad * 2, tall, rad * 0.83, color, k ? { ry: (k * Math.PI) / 4 } : undefined);
    };
    ring(0, 9, 1.2, '#dbe6f6');
    ring(1.2, 7.6, 0.8, '#eef4ff');
    ring(0.9, 9.15, 0.35, '#7ff0ff', glow);
    ring(2, 3, 0.6, '#bff6ff', glow);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.4;
      cloudPuff(v, x + Math.cos(a) * 10.5, 0, z + Math.sin(a) * 10.5, 0.7 + rnd() * 0.3, rnd);
    }
    const lx = x + (t.flip ? 13 : -13), lz = z + 8;
    v.box(lx, 0, lz, 1.6, 1, 1.6, '#3a4a66');
    v.box(lx, 1, lz, 0.6, 9, 0.6, '#3a4a66');
    glow.box(lx, 10, lz, 1.6, 1.8, 1.6, '#fff6c8');
    v.box(lx, 11.8, lz, 2, 0.5, 2, '#3a4a66');
  },

  // ---------------------------------------------------------------- stage 5: the volcano
  // Lava pouring down the wall's face from a spout near the top, wavy and glowing, into a stone basin
  // full of lava, with a dark burnt channel (a red glowing line in it) running out across the floor.
  lavaFall(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const into = t.flip ? -1 : 1;                 // towards the middle of the track
    const face = t.x - into * 3.4;                // on the wall's face
    let y = 4;
    for (let k = 0; y < 80; k++) {
      const h = 5 + rnd() * 3, w = 12 + Math.sin(k * 0.9) * 2.4 + rnd() * 2;
      const dz = Math.sin(k * 0.7) * 2;
      glow.box(face - into * 0.2, y, t.z + dz, 1.2, h + 0.4, w + 1.4, LAVA_DARK);
      glow.box(face + into * 0.3, y, t.z + dz, 1.2, h + 0.2, w, pick(LAVA));
      for (let b = 0; b < 2; b++) if (rnd() < 0.7) glow.box(face + into * 0.95, y + h * rnd() * 0.6, t.z + dz + (rnd() - 0.5) * w * 0.5, 0.3, 1 + rnd() * 2, 0.8 + rnd() * 1.4, pick(LAVA_HOT), { rx: (rnd() - 0.5) * 0.8 });
      y += h;
    }
    v.box(face + into * 0.6, 76, t.z, 2.4, 2.4, 15, VOLCANIC[1]);             // the spout
    // the basin: a stone trough against the wall, lava in it bubbling up
    const bx = t.x + into * 2;
    v.box(bx, 0, t.z, 10, 3.6, 19, VOLCANIC[0]);
    v.box(bx, 3.6, t.z, 10.6, 0.6, 19.6, VOLCANIC[2]);
    glow.box(bx, 3.7, t.z, 8.2, 0.6, 17, LAVA[0]);
    for (let i = 0; i < 4; i++) glow.box(bx + (rnd() - 0.5) * 6, 4.1, t.z + (rnd() - 0.5) * 9, 1.4, 0.5, 1.4, pick(LAVA_HOT));
    // the burnt channel out across the floor, with its glowing line
    v.box(t.x + into * 18, 0, t.z + 2, 26, 0.12, 6, '#2a2228', { ry: into * 0.12 });
    glow.box(t.x + into * 18, 0.13, t.z + 2, 24, 0.08, 0.6, '#ff3a1a', { ry: into * 0.12 });
  },

  // A volcano: a cone of dark rock in rough steps, a crater of lava at the top and a stream of lava
  // running down the side facing the road; rocks round its foot.
  volcano(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const s = t.size || 1, { x, z } = t;
    const STEPS = 15, R0 = 14 * s, STEP_H = 1.5 * s, SHRINK = 0.62 * s;
    for (let i = 0; i < STEPS; i++) octRing(v, x, i * STEP_H, z, R0 - i * SHRINK, STEP_H + 0.2, pick(VOLCANIC));
    const topY = STEPS * STEP_H, topR = R0 - STEPS * SHRINK;
    // the crater: a broken rim round a pool of lava
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd() * 0.3;
      v.box(x + Math.cos(a) * (topR + 0.4), topY - 0.4, z + Math.sin(a) * (topR + 0.4), 3.4 * s, (1.4 + rnd() * 1.8) * s, 2.4 * s, pick(VOLCANIC), { ry: -a });
    }
    octRing(glow, x, topY - 0.3, z, topR - 0.6, 0.6, LAVA[0]);
    glow.box(x, topY + 0.1, z, topR * 0.8, 0.5, topR * 0.8, LAVA_HOT[0], { ry: 0.4 });
    // the stream down the side facing the road, wiggling a little
    const dir = t.x > 0 ? -1 : 1;
    const tilt = Math.atan(SHRINK / STEP_H);
    for (let y = topY - 1; y > 0.5; y -= 2.2 * s) {
      const r = R0 - (y / STEP_H) * SHRINK + 0.25;
      const wob = Math.sin(y * 0.4) * 1.4 * s;
      glow.box(x + dir * r, y - 1.4 * s, z + wob, 0.8, 3 * s, 2.2 * s, pick(LAVA), { rz: dir * tilt });
      glow.box(x + dir * (r + 0.2), y - 1 * s, z + wob, 0.6, 1.6 * s, 0.9 * s, LAVA_HOT[0], { rz: dir * tilt });
    }
    glow.box(x + dir * (R0 + 3), 0, z, 6 * s, 0.25, 4 * s, LAVA[1], { ry: 0.3 }); // a pool where it runs out
    for (let i = 0; i < 5; i++) {
      const a = rnd() * Math.PI * 2, r = R0 + 1 + rnd() * 4;
      v.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 2 + rnd() * 2.4, 1.4 + rnd() * 1.6, 2 + rnd() * 2, pick(VOLCANIC), { ry: rnd() * 3 });
    }
  },

  // A dead burnt tree: a black trunk leaning a little, a few bare branches forking up.
  deadTree(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const lean = (rnd() - 0.5) * 0.12;
    v.box(x, 0, z, 2.6, 2, 2.6, CHAR[2]);
    v.box(x, 0, z, 1.8, 15, 1.8, pick(CHAR), { rz: lean });
    for (const [h, a, len, up] of [[7, 0.3, 6, 0.7], [10, 2.6, 5.5, 0.6], [12.5, 4.4, 5, 0.5], [14, 1.4, 4, 0.3]]) {
      const ang = a + rnd() * 0.5;
      const cx = x + Math.cos(ang) * len * 0.35 * Math.sin(up + 0.4), cz = z + Math.sin(ang) * len * 0.35 * Math.sin(up + 0.4);
      v.box(cx, h, cz, 0.9, len, 0.9, pick(CHAR), { ry: -ang, rz: -(1.2 - up) });
      v.box(cx + Math.cos(ang) * len * 0.3, h + len * 0.55, cz + Math.sin(ang) * len * 0.3, 0.6, len * 0.5, 0.6, pick(CHAR), { ry: -ang, rz: -0.25 });
    }
    // a faint glowing ember crack near its foot
    glow.box(x + 0.92, 1.2, z, 0.1, 2.4, 0.3, '#ff4a1a', { rx: 0.4 });
  },

  // A heap of dark rock with glowing red cracks running over it and a red glow deep in a hollow.
  lavaRock(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const s = t.size || 1, { x, z } = t;
    const ry = rnd() * 3;
    v.box(x, -0.3, z, 8 * s, 4.4 * s, 6.4 * s, pick(VOLCANIC), { ry });
    v.box(x + 1.2 * s, 3.6 * s, z - 0.6 * s, 5.4 * s, 3 * s, 4.6 * s, pick(VOLCANIC), { ry: ry + 0.4, rz: 0.15 });
    v.box(x - 4.5 * s, -0.2, z + 2.5 * s, 3.4 * s, 2.4 * s, 3 * s, pick(VOLCANIC), { ry: ry + 1 });
    for (let i = 0; i < 4; i++) glow.box(x + (rnd() - 0.5) * 5 * s, 0.6 + rnd() * 4 * s, z + (rnd() - 0.5) * 4 * s, 0.3, 0.3, 3 * s, '#ff3a1a', { ry: rnd() * 3, rz: (rnd() - 0.5) * 0.8 });
    glow.box(x + Math.cos(ry) * 3.95 * s, 1.6 * s, z - Math.sin(ry) * 3.95 * s, 0.4, 0.9 * s, 1.4 * s, '#ff2a2a', { ry }); // the red glow in its hollow
  },

  // ---------------------------------------------------------------- stage 6: the castle
  // A square stone pillar standing against the wall, up past its top, with a long banner hanging on
  // the side facing the track: deep purple with a gold edge, a gold key on it and a pointed end.
  wallPillar(v, glow, t) {
    const into = t.flip ? -1 : 1;
    const { x, z } = t;
    v.box(x, 0, z, 10, 3, 10, CASTLE[2]);
    v.box(x, 3, z, 7.4, 80, 7.4, CASTLE[1]);
    v.box(x + into * 3.75, 3, z - 3, 0.2, 80, 0.8, CASTLE[3]); // light edges
    v.box(x + into * 3.75, 3, z + 3, 0.2, 80, 0.8, CASTLE[3]);
    v.box(x, 83, z, 9, 2.4, 9, CASTLE[0]);
    v.box(x, 85.4, z, 6, 3, 6, CASTLE[1]);
    // the banner: rod, cloth, gold edges, the key, the pointed bottom
    const bx = x + into * 3.9;
    v.box(bx + into * 0.3, 62, z, 0.8, 0.8, 10, GOLD);
    v.box(bx, 30, z, 0.3, 32, 8, BANNER);
    v.box(bx + into * 0.1, 30, z - 3.6, 0.3, 32, 0.8, GOLD);
    v.box(bx + into * 0.1, 30, z + 3.6, 0.3, 32, 0.8, GOLD);
    for (const sd of [-1, 1]) v.box(bx, 26.2, z + sd * 2, 0.3, 5.4, 4.4, BANNER, { rx: sd * 0.75 });
    // the key: a ring, a shaft and its teeth
    v.box(bx + into * 0.2, 50, z, 0.3, 4.4, 4.4, GOLD, { rx: 0.785 });
    v.box(bx + into * 0.3, 50.9, z, 0.3, 2.6, 2.6, BANNER, { rx: 0.785 });
    v.box(bx + into * 0.2, 36, z, 0.3, 14, 1, GOLD);
    v.box(bx + into * 0.2, 37, z + 1.2, 0.3, 1, 1.6, GOLD);
    v.box(bx + into * 0.2, 39.5, z + 1.2, 0.3, 1, 1.6, GOLD);
  },

  // A shield hanging high on the wall: a gold rim round deep purple, a pointed bottom, a gold cross.
  wallShield(v, glow, t) {
    const into = t.flip ? -1 : 1;
    const y = t.lift || 30, x = t.x + into * 0.4, { z } = t;
    v.box(x, y, z, 0.5, 8, 7.4, GOLD);
    v.box(x, y - 2.3, z, 0.5, 4.6, 4.6, GOLD, { rx: 0.785 });
    v.box(x + into * 0.15, y + 0.5, z, 0.5, 7, 6.2, '#4a2a6a');
    v.box(x + into * 0.15, y - 1.6, z, 0.5, 3.6, 3.6, '#4a2a6a', { rx: 0.785 });
    v.box(x + into * 0.3, y - 1.2, z, 0.4, 8, 1, GOLD);
    v.box(x + into * 0.3, y + 3.4, z, 0.4, 1, 5, GOLD);
    v.box(x + into * 0.45, y + 1.8, z, 0.3, 1.8, 1.8, '#c8e8ff', { rx: 0.785 }); // a pale gem in the middle
  },

  // A tall dark doorway in the wall with a pointed arch, its edge glowing cyan, a faint glow inside.
  glowDoor(v, glow, t) {
    const into = t.flip ? -1 : 1;
    const x = t.x + into * 0.3, { z } = t;
    v.box(x, 0, z, 0.6, 18, 12, '#161a30');
    for (const sd of [-1, 1]) {
      v.box(x, 16, z + sd * 2.6, 0.6, 8, 6.4, '#161a30', { rx: sd * 0.6 });
      glow.box(x + into * 0.4, 0, z + sd * 6.2, 0.3, 17, 0.7, '#5ff0ff');
      glow.box(x + into * 0.4, 16.5, z + sd * 3.4, 0.3, 8.6, 0.7, '#5ff0ff', { rx: sd * 0.68 });
    }
    glow.box(x + into * 0.35, 6, z, 0.2, 8, 0.5, '#2ab8d0', { rx: 0.5 });
    glow.box(x + into * 0.35, 9, z + 1, 0.2, 5, 0.5, '#2ab8d0', { rx: -0.6 });
    v.box(x + into * 1.6, 0, z, 3, 0.6, 14, CASTLE[0]); // its step
  },

  // A long stone planter of pink flowers along the wall.
  planter(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    v.box(x, 0, z, 6, 3, 13, '#2e3350');
    v.box(x, 2.6, z, 6.6, 0.6, 13.6, CASTLE[3]);
    v.box(x, 2.9, z, 5, 0.4, 12, '#4a3434');
    for (let i = 0; i < 10; i++) {
      const fx = x + (rnd() - 0.5) * 4, fz = z + (rnd() - 0.5) * 11;
      v.box(fx, 3.2, fz, 1.6, 1.2, 1.6, pick(['#3e8a4a', '#2e7a3e']), { ry: rnd() * 3 });
      v.box(fx + (rnd() - 0.5), 4.2, fz + (rnd() - 0.5), 1.2, 1, 1.2, pick(['#ff6ab0', '#ff8ac8', '#e84a9a']), { ry: rnd() * 3 });
    }
  },

  // A candle stand: a stone pedestal, an iron stem with three arms, white candles with cyan flames.
  candelabra(v, glow, t) {
    const { x, z } = t;
    v.box(x, 0, z, 4.4, 1.2, 4.4, CASTLE[0]);
    v.box(x, 1.2, z, 3.2, 3, 3.2, '#2e3350');
    v.box(x, 4.2, z, 0.6, 5, 0.6, '#3a3a48');
    v.box(x, 8, z, 5.4, 0.5, 0.5, '#3a3a48');
    for (const dx of [-2.5, 0, 2.5]) {
      const h = dx ? 1.8 : 2.6;
      v.box(x + dx, 8.5, z, 0.9, h, 0.9, '#f4f0e6');
      glow.box(x + dx, 8.5 + h, z, 0.7, 1.4, 0.7, CANDLE_FLAME, { ry: 0.785 });
      glow.box(x + dx, 8.5 + h + 0.3, z, 0.35, 1.6, 0.35, '#e8ffff');
    }
  },

  // The fortune teller's table: a round table under a purple cloth with gold trim and stars, a glowing
  // crystal ball on a gold stand, an open spell book, books piled up, candles, and a stool.
  seerTable(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    octRing(v, x, 0, z, 5.4, 4.2, '#5a2a8a');                 // the cloth hanging to the floor
    octRing(v, x, 4.2, z, 5.8, 0.6, '#6a3a9a');
    octRing(v, x, 0.4, z, 5.5, 0.5, GOLD);                    // its gold hem
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      glow.box(x + Math.cos(a) * 5.5, 2.2, z + Math.sin(a) * 5.5, 0.6, 0.6, 0.6, '#ffe48a', { ry: -a, rx: 0.785 }); // stars
    }
    // the crystal ball on its stand
    v.box(x, 4.8, z, 2.2, 0.6, 2.2, GOLD, { ry: 0.785 });
    v.box(x, 5.4, z, 1.2, 0.8, 1.2, GOLD);
    const BALL = 1.9;
    for (const [h, k] of [[0, 0.55], [0.15, 0.85], [0.35, 1], [0.6, 0.85], [0.8, 0.55]]) {
      glow.box(x, 6 + h * BALL * 2, z, BALL * 2 * k, BALL * 0.45, BALL * 2 * k, '#d8b8ff', { ry: Math.PI / 4 });
      glow.box(x, 6 + h * BALL * 2, z, BALL * 2 * k, BALL * 0.45, BALL * 2 * k, '#c8a4ff');
    }
    glow.box(x + 0.5, 7.6, z + 0.6, 0.8, 0.6, 0.6, '#ffffff');
    // the open book, a pile of books and two candles
    openBook(v, glow, x + 2.6, 4.8, z - 2.4, 0.9, 0.5, rnd);
    for (let i = 0; i < 4; i++) book(v, x - 2.8, 4.8 + i * 0.75, z + 2.2, 2.8 - i * 0.2, 0.7, 2.2, pick(BOOKS), rnd() * 0.6);
    for (const [dx, dz] of [[-3.4, -2.2], [3.2, 2.6]]) {
      v.box(x + dx, 4.8, z + dz, 0.7, 1.8, 0.7, '#f4f0e6');
      glow.box(x + dx, 6.6, z + dz, 0.5, 0.9, 0.5, '#ffd06a');
    }
    // a stool to sit at it
    const sx = x + (t.flip ? -8 : 8);
    octRing(v, sx, 0, z, 1.6, 3, '#4a2e22');
    octRing(v, sx, 3, z, 2, 0.6, '#6a3a9a');
  },

  // Stacks of old spell books, leaning a little, and one lying open on top.
  bookStack(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { x, z } = t;
    const piles = [[0, 0, 9], [3.6, 1.2, 6], [-2.6, 2.8, 4], [1.6, -3.2, 3]];
    let top = 0;
    for (const [dx, dz, n] of piles) {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const h = 0.6 + rnd() * 0.4;
        book(v, x + dx + (rnd() - 0.5) * 0.4, y, z + dz + (rnd() - 0.5) * 0.4, 3 - rnd() * 0.8, h, 2.2 - rnd() * 0.4, pick(BOOKS), (rnd() - 0.5) * 0.7);
        y += h;
      }
      if (dx === 0) top = y;
    }
    openBook(v, glow, x, top, z, 0.8, rnd() * 3, rnd);
    // a rolled scroll by them
    v.box(x - 3.2, 0, z - 2, 0.9, 0.9, 3.6, '#efe0b8', { ry: 0.5 });
    v.box(x - 3.2, 0, z - 2, 1, 1, 0.4, '#c84a3a', { ry: 0.5 });
  },

  // A tall flag pole with a gold ball on top, a purple flag with a gold stripe streaming out and a
  // small pennant under it.
  flagPole(v, glow, t) {
    const out = t.flip ? -1 : 1;
    const { x, z } = t;
    v.box(x, 0, z, 2.6, 1.2, 2.6, CASTLE[0]);
    v.box(x, 1.2, z, 0.6, 30, 0.6, '#3a3a48');
    v.box(x, 31.2, z, 1.4, 1.4, 1.4, GOLD, { ry: 0.785 });
    // the flag: in wavy strips, purple with a gold band across
    for (let i = 0; i < 6; i++) {
      const fz = z + out * (1 + i * 1.6), wave = Math.sin(i * 1.1) * 0.6;
      v.box(x + wave, 22 - i * 0.15, fz, 0.3, 7, 1.7, i % 2 ? '#6a2a7a' : '#5a2a6c');
      v.box(x + wave + 0.05, 24.6 - i * 0.15, fz, 0.32, 1.4, 1.72, GOLD);
    }
    // the pennant: a triangle of steps
    for (let i = 0; i < 4; i++) v.box(x, 17 + i * 0.5, z + out * (1 + i * 1.4), 0.3, 3.6 - i * 0.9, 1.5, '#2a3a8a');
  },

  // A stone gargoyle crouching on a plinth: wings folded back, horns, glowing cyan eyes.
  gargoyle(v, glow, t) {
    const into = t.flip ? -1 : 1;
    const { x, z } = t;
    const G = ['#6a7092', '#5c6284', '#767ca0'];
    v.box(x, 0, z, 7, 4, 7, CASTLE[2]);
    v.box(x, 4, z, 7.6, 0.6, 7.6, CASTLE[3]);
    v.box(x, 4.6, z, 4, 4.4, 3.6, G[0]);                          // body
    v.box(x + into * 1.6, 8.2, z, 3, 3, 3, G[1]);                 // head
    v.box(x + into * 2.9, 8.6, z, 1.2, 1.4, 2.2, G[2]);           // snout
    for (const sd of [-1, 1]) {
      v.box(x - into * 0.6, 6.8, z + sd * 2.2, 3.6, 4.6, 0.6, G[1], { rx: sd * 0.4, rz: into * 0.5 }); // wings
      v.box(x + into * 1.2, 11, z + sd * 1, 0.6, 1.6, 0.6, G[2], { rz: -into * 0.4 });              // horns
      v.box(x + into * 1.6, 4.6, z + sd * 1.3, 1.6, 1.4, 1.2, G[2]);                                // feet
      glow.box(x + into * 3.1, 9.6, z + sd * 0.7, 0.3, 0.5, 0.6, '#6ff8ff');                        // eyes
    }
  },

  // A dark chest with a spell book lying open on its lid and a glowing purple face on its front.
  bookMimic(v, glow, t) {
    const rnd = seededFrom(t.id);
    const into = t.flip ? -1 : 1;
    const { x, z } = t;
    v.box(x, 0, z, 8, 6, 8, '#1e2038');
    v.box(x, 6, z, 8.6, 0.8, 8.6, '#2a2e4c');
    v.box(x, 0, z, 8.4, 0.6, 8.4, '#14162a');
    openBook(v, glow, x, 6.8, z, 1.5, into > 0 ? 0 : Math.PI, rnd);
    // the face: two glowing eyes, one squinting, and a zig-zag grin
    const fx = x + into * 4.05;
    glow.box(fx, 3.6, z - 1.8, 0.2, 1.2, 1.2, '#e0b0ff');
    glow.box(fx, 3.9, z + 1.6, 0.2, 0.5, 1.8, '#e0b0ff', { rx: 0.3 });
    for (let i = 0; i < 4; i++) glow.box(fx, 1.6 + (i % 2) * 0.5, z - 1.5 + i, 0.2, 0.4, 1.3, '#c88aff', { rx: i % 2 ? 0.6 : -0.6 });
  },

  // A grey boulder of a few chunky blocks, a smaller one beside it.
  boulder(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const GREY = t.tone === 'sea' ? SEA_ROCK : t.tone === 'dark' ? DARK_ROCK : GREYS;
    const s = t.size || 1;
    v.box(t.x, -0.4, t.z, 7 * s, 4.6 * s, 6 * s, pick(GREY), { ry: rnd() * 3 });
    v.box(t.x + 0.6 * s, 3.4 * s, t.z - 0.4 * s, 4.8 * s, 2.6 * s, 4.2 * s, pick(GREY), { ry: rnd() * 3 });
    v.box(t.x + 5 * s, -0.3, t.z + 3 * s, 3 * s, 2 * s, 2.6 * s, pick(GREY), { ry: rnd() * 3 });
    if (rnd() < 0.6) v.box(t.x - 0.5 * s, 5.6 * s, t.z, 2.6 * s, 0.4, 2.2 * s, MOSS[0], { ry: rnd() * 3 });
  },

  // A round bamboo steamer basket: woven tan sides with darker bands, and a lid (pink, green or
  // plain), or no lid with dumplings inside.
  basket(v, glow, t) {
    const s = t.size || 1, { x, z } = t;
    const r = 2.6 * s, h = 2.2 * s;
    // an octagon of apothem rad: four bands through the middle, every 45 degrees
    const ring = (y, rad, tall, color) => {
      for (let k = 0; k < 4; k++) v.box(x, y, z, rad * 2, tall, rad * 0.83, color, k ? { ry: (k * Math.PI) / 4 } : undefined);
    };
    ring(0, r, h, '#c8955a');
    ring(0.3 * s, r + 0.12, 0.5 * s, '#a8743a');
    ring(h - 0.8 * s, r + 0.12, 0.5 * s, '#a8743a');
    for (let i = 0; i < 8; i++) { // weave lines round the side
      const a = (i / 8) * Math.PI * 2;
      v.box(x + Math.cos(a) * (r - 0.05), 0.9 * s, z + Math.sin(a) * (r - 0.05), 0.3, h - 1.8 * s, 0.6, '#b07e46', { ry: -a });
    }
    if (t.lid === 'open') {
      ring(h - 0.3, r - 0.4, 0.3, '#e8c890');
      for (const [dx, dz] of [[-0.9, -0.6], [0.9, -0.5], [0, 0.9]]) {
        v.box(x + dx * s, h - 0.1, z + dz * s, 1.6 * s, 0.9 * s, 1.6 * s, '#fff4e2');
        v.box(x + dx * s, h + 0.7 * s, z + dz * s, 0.7 * s, 0.4 * s, 0.7 * s, '#f6e8d2');
      }
      return;
    }
    const lid = LIDS[t.lid] || LIDS.plain;
    ring(h, r + 0.2, 0.6 * s, lid[1]);
    ring(h + 0.6 * s, r - 0.2, 0.5 * s, lid[0]);
    ring(h + 1.1 * s, r * 0.55, 0.3 * s, lid[1]);
  },
};

// small things lying on the sea floor and in the gem cave (DECOR in StartingPlace uses these)
export function oceanBit(v, x, z, rnd) {
  const pick = pickOf(rnd);
  const k = rnd();
  if (k < 0.3) seaweed(v, x, z, rnd, 2, 0.6);
  else if (k < 0.45) coral(v, x, 0, z, 3 + rnd() * 2, rnd() < 0.5 ? CORAL.pink : CORAL.lavender, rnd);
  else if (k < 0.65) v.box(x, 0, z, 2 + rnd() * 2, 0.9 + rnd(), 1.6 + rnd() * 1.6, pick(SEA_ROCK), { ry: rnd() * 3 });
  else if (k < 0.78) v.box(x, 0, z, 4 + rnd() * 4, 0.3, 3 + rnd() * 3, pick(SAND), { ry: rnd() * 3 });
  else if (k < 0.9) { const c = pick(['#ff8a3a', '#ff5fa8', '#ffd21f']); for (let i = 0; i < 5; i++) v.box(x, 0, z, 0.5, 0.3, 2, c, { ry: (i / 5) * Math.PI * 2 }); }
  else for (let i = 0; i < 5; i++) v.box(x, 0, z, 0.5, 0.4, 2, '#ffe0ec', { ry: -0.6 + i * 0.3 });
}
export function gemBit(v, glow, x, z, rnd) {
  const pick = pickOf(rnd);
  const k = rnd();
  if (k < 0.35) { v.box(x, 0, z, 2 + rnd() * 1.5, 1 + rnd(), 1.8 + rnd(), pick(DARK_ROCK), { ry: rnd() * 3 }); for (let i = 0; i < 2; i++) glow.box(x + (rnd() - 0.5) * 1.6, 0.6, z + (rnd() - 0.5) * 1.6, 0.6, 1.4 + rnd() * 1.5, 0.6, pick(GEM_TEAL), { rx: (rnd() - 0.5) * 0.6, rz: (rnd() - 0.5) * 0.6 }); }
  else if (k < 0.65) for (let i = 0; i < 3; i++) glow.box(x + (rnd() - 0.5) * 2, 0, z + (rnd() - 0.5) * 2, 0.7, 1.4 + rnd() * 2.4, 0.7, pick(i ? GEM_PINK : GEM_TEAL), { rx: (rnd() - 0.5) * 0.6, rz: (rnd() - 0.5) * 0.6 });
  else if (k < 0.85) v.box(x, 0, z, 1.6 + rnd() * 1.6, 0.8 + rnd() * 0.8, 1.4 + rnd() * 1.4, pick(DARK_ROCK), { ry: rnd() * 3 });
  else glow.box(x, 0, z, 0.5, 0.25, 0.5, pick([...GEM_PINK, ...GEM_TEAL]), { ry: rnd() * 3 });
}

// small things lying about the sky stage: puffs of cloud, pale rocks and glinting ice shards
export function skyBit(v, glow, x, z, rnd) {
  const pick = pickOf(rnd);
  const k = rnd();
  if (k < 0.45) cloudPuff(v, x, 0, z, 0.35 + rnd() * 0.4, rnd);
  else if (k < 0.7) v.box(x, 0, z, 1.6 + rnd() * 2, 0.8 + rnd(), 1.4 + rnd() * 1.6, pick(['#e8eef8', '#d6e0f0', '#c4d0e6']), { ry: rnd() * 3 });
  else if (k < 0.85) for (let i = 0; i < 2; i++) glow.box(x + (rnd() - 0.5) * 1.6, 0, z + (rnd() - 0.5) * 1.6, 0.6, 1.4 + rnd() * 2, 0.6, pick(ICICLE), { rx: (rnd() - 0.5) * 0.6, rz: (rnd() - 0.5) * 0.6 });
  else floatingIsland(v, glow, x, 10 + rnd() * 16, z, 0.3 + rnd() * 0.25, rnd);
}

// small things lying about the volcano: dark rocks, glowing embers, lava cracks and ash
export function volcanoBit(v, glow, x, z, rnd) {
  const pick = pickOf(rnd);
  if (rnd() < 0.45) return; // (kept sparse)
  const k = rnd();
  if (k < 0.35) v.box(x, 0, z, 1.6 + rnd() * 2.4, 0.8 + rnd() * 1.4, 1.4 + rnd() * 2, pick(VOLCANIC), { ry: rnd() * 3 });
  else if (k < 0.55) { glow.box(x, 0.02, z, 4 + rnd() * 5, 0.1, 0.5, '#ff4a1a', { ry: rnd() * 3 }); glow.box(x + 1, 0.02, z + 0.5, 2 + rnd() * 2, 0.1, 0.4, '#ff4a1a', { ry: rnd() * 3 }); }
  else if (k < 0.75) { v.box(x, 0, z, 1.4, 0.8, 1.2, pick(VOLCANIC), { ry: rnd() * 3 }); glow.box(x + 0.3, 0.6, z, 0.6, 0.5, 0.6, pick(LAVA_HOT)); }
  else v.box(x, 0, z, 3 + rnd() * 3, 0.15, 2.4 + rnd() * 2.4, '#8a4a40', { ry: rnd() * 3 });
}
// small things lying about the castle: stone rubble, a fallen book, a single candle, a scroll
export function castleBit(v, glow, x, z, rnd) {
  const pick = pickOf(rnd);
  if (rnd() < 0.45) return; // (kept sparse)
  const k = rnd();
  if (k < 0.4) v.box(x, 0, z, 1.4 + rnd() * 2, 0.7 + rnd() * 1, 1.2 + rnd() * 1.8, pick(CASTLE), { ry: rnd() * 3 });
  else if (k < 0.65) book(v, x, 0, z, 2.6, 0.6, 2, pick(BOOKS), rnd() * 3);
  else if (k < 0.8) { v.box(x, 0, z, 0.7, 1.4, 0.7, '#f4f0e6'); glow.box(x, 1.4, z, 0.5, 0.8, 0.5, CANDLE_FLAME); }
  else if (k < 0.9) v.box(x, 0, z, 0.8, 0.8, 3, '#efe0b8', { ry: rnd() * 3 });
  else v.box(x, 0, z, 3 + rnd() * 2, 0.15, 2 + rnd() * 2, '#5a3a6a', { ry: rnd() * 3 });
}

// Builds a landmark if this is one; returns false otherwise (so it is drawn as a tree).
export function addForestLandmark(v, glow, t) {
  if (t.type === 'solid') return true;
  const build = BUILD[t.type];
  if (!build) return false;
  build(v, glow, t);
  return true;
}
