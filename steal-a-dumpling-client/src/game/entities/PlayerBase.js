// A player's plot: the fenced pen, with a drop spot for eggs in front of it (shown only as a green
// glow while you carry an egg home).
// Plays the shred -> launch -> grow -> hatch sequence from the owner's server state.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { canvasTexture, drawOutlinedText, makeBillboard, FONT_TITLE, FONT_UI } from '../util/canvasText.js';
import { BELT_TOP, TREAD_LEVELS, lookOf, TreadmillDisplay, buildPillars, buildTreadmill } from './Treadmill.js';
import { FRAME, frameCash, framePrice, treadStep, treadmillPrice } from '../../shared/progression.js';
import { EGGS, FRAME_FLOOR, FRAME_RISE, FRAME_STAIRS, FRAME_STEP_HEIGHT, FRAME_STEPS, PLOT, PLOT_SCALE, RULES, STAGE_MS, TREAD_SIZE, TREADMILL_BELT, formatNumber } from '../../shared/gameData.js';
import { createEgg, luckText } from './Egg.js';
import { PetPen } from './PetDisplay.js';
import { PenBoxes } from './PenBoxes.js';
import { OwnerSign } from './OwnerSign.js';
import { createGlow } from './Effects.js';

const LAMP_OFF = new THREE.Color('#8a9098');
const _lamp = new THREE.Color();

const FENCE_POST = '#c8955a'; // level 1: tan wooden posts and white rails
const FENCE_RAIL = '#e6eaf0';
const FENCE_BASE = '#cc6d3d';
// the raised floor under each frame and its steps
const PLATFORM_CORE = '#6e4126';
const PLATFORM_STONES = ['#8a5634', '#7b4a2b', '#96603c', '#84512f'];
const PLATFORM_GRASS = ['#51ea1f', '#45de18']; // the same checker as the Starting Place ground
const PLATFORM_TRIM = '#f3f8ff';
const PLATFORM_TILE = 8;
const PLATFORM_BLOCK = 7;
const STEP_COLORS = ['#d9c7a0', '#cdb98e'];
const STEP_EDGE = '#f3f8ff';
const UPGRADE_GLOW_SECONDS = 1.6; // the glow that swells up from the treadmill on an upgrade
// The frames' white edges are shared by every frame, so lighting them costs nothing per frame.
// TRIM_MATERIAL is unlit (never dimmed by the dark weather); at night it brightens and the soft
// TRIM_GLOW_MATERIAL strip over it fades in (see PlotView.setNight).
const TRIM_MATERIAL = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#d8dde4' });
const TRIM_GLOW_MATERIAL = new THREE.MeshBasicMaterial({
  color: '#fff3c8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
});
const TRIM_DAY = new THREE.Color('#d8dde4');
const SKIN_GLOW_MATERIAL = new THREE.MeshBasicMaterial({ vertexColors: true }); // unlit: the level's glow strips
const TRIM_NIGHT = new THREE.Color('#ffffff').multiplyScalar(1.35);

// lit 0..1 (the lamps), lines: whether this device draws the glow strip. Called once per frame for all frames.
export function setFrameNight(lit, lines) {
  TRIM_MATERIAL.color.copy(TRIM_DAY).lerp(TRIM_NIGHT, lit);
  TRIM_GLOW_MATERIAL.opacity = lines ? lit * 0.45 : 0;
}

// The drop spot has no pad drawn any more: eggs dropped there sit on the ground, and slide inwards
// along BELT_LOW -> BELT_HIGH when they are used.
const PAD_TOP = 0;
const BELT_LOW = new THREE.Vector3(12.4, 1.2, PLOT.pad.z);
const BELT_HIGH = new THREE.Vector3(6.4, 4.2, PLOT.pad.z);
const LAUNCH_PEAK = 18;
const LAUNCH_FROM = new THREE.Vector3(PLOT.pad.x, 1.5, PLOT.pad.z); // new eggs pop up from the drop pad
const PEN_GAP_EDGE = 13; // the front fence starts this far from the middle, leaving a wide way in (plot units; the pen is narrow)
// up to 6 eggs on the pad (Egg Crate and rebirths make room for more than 2)
const PAD_SLOTS = [[0, -3], [0, 3], [-4.5, -3], [-4.5, 3], [4.5, -3], [4.5, 3]].map(([x, z]) => new THREE.Vector3(PLOT.pad.x + x, PAD_TOP, PLOT.pad.z + z));
const RIDE_SECONDS = 1.5;
const RIDE_GAP = 0.5;

const parse = (json) => {
  try { return JSON.parse(json); } catch { return []; }
};

const shadeHex = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

// The colours of a frame's surroundings (fence, the raised floor's sides, the walls by the steps)
// for each frame level: level 1 is the plain brown wood and stone; from level 2 on they take the
// same colours as that level's pillars and treadmill (TREAD_LOOKS), with a strip of its glow colour
// along the raised floor and on the fence posts, so the whole frame upgrades together.
function frameSkin(level) {
  if (level <= 1) {
    return {
      post: FENCE_POST, postShade: shadeHex(FENCE_POST, 0.84), rail: FENCE_RAIL, railShade: shadeHex(FENCE_RAIL, 0.78),
      base: FENCE_BASE, core: PLATFORM_CORE, stones: PLATFORM_STONES, glow: null,
    };
  }
  const P = lookOf(level);
  // the level's colours mixed: dark posts, rails in the main colour, the accent on the base, stones of
  // all three, and a strip of the thunder colour that glows at night
  return {
    post: P.dark, postShade: shadeHex(P.dark, 0.8), rail: P.main, railShade: shadeHex(P.main, 0.75),
    base: P.accent, core: shadeHex(P.dark, 0.85),
    stones: [P.main, shadeHex(P.main, 0.82), P.dark, P.accent, shadeHex(P.main, 1.12)], glow: P.thunder,
  };
}

// A round white dumpling sitting on a post top (plot units, y = its bottom): a squat rounded body of
// stacked slices with a pleated crest along the top, like the ones in the Dumpling Steamer.
const DUMPLING_SKIN = '#fbf4e4';
const DUMPLING_SHADE = '#eee2c8';
function postDumpling(v, x, y, z) {
  const rows = [[0, 0.7], [0.14, 0.94], [0.3, 1], [0.48, 0.94], [0.64, 0.8], [0.78, 0.58]];
  const W = 2.5, H = 1.9;
  rows.forEach(([t, w], i) => {
    const next = rows[i + 1]?.[0] ?? 0.9;
    v.box(x, y + t * H, z, w * W, (next - t) * H + 0.02, w * W, i % 2 ? DUMPLING_SKIN : DUMPLING_SHADE);
  });
  // the pleats: a little ridge of folds across the top
  for (let k = -2; k <= 2; k++) v.box(x + k * 0.36, y + 0.86 * H, z, 0.3, 0.42 - Math.abs(k) * 0.07, 0.9 - Math.abs(k) * 0.1, DUMPLING_SKIN);
}

// A wooden fence like a farm's: tall square tan posts with four little studs on top, and two thick
// white rails running between them. The posts at each end (the frame's corners and either side of
// its way in) carry a round dumpling on top. From level 2 the wood and rails take the level's
// colours (frameSkin), with a glowing cap on the plain posts.
// colliders: where the fence blocks walking (only filled the first time a frame is built)
const POST_W = 1.8, POST_H = 6.2, RAIL_H = 0.95, RAIL_D = 0.75;
function addFence(v, ax, az, bx, bz, colliders, skin = frameSkin(1), glow = null) {
  const horizontal = az === bz;
  const length = horizontal ? Math.abs(bx - ax) : Math.abs(bz - az);
  const cx = (ax + bx) / 2, cz = (az + bz) / 2;
  const box = (y, h, across, color) => v.box(cx, y, cz, horizontal ? length : across, h, horizontal ? across : length, color);
  box(1.9, RAIL_H, RAIL_D, skin.rail);
  box(4.1, RAIL_H, RAIL_D, skin.rail);
  // a darker line under each rail, so the white reads as a round-edged plank
  box(1.85, 0.12, RAIL_D + 0.04, skin.railShade);
  box(4.05, 0.12, RAIL_D + 0.04, skin.railShade);
  const posts = Math.max(1, Math.round(length / 9));
  for (let i = 0; i <= posts; i++) {
    const k = i / posts;
    const px = ax + (bx - ax) * k, pz = az + (bz - az) * k;
    v.box(px, 0, pz, POST_W, POST_H, POST_W, skin.post);
    v.box(px, 0, pz, POST_W + 0.3, 0.5, POST_W + 0.3, skin.postShade); // a darker foot at the grass
    if (i === 0 || i === posts) {
      v.box(px, POST_H, pz, POST_W + 0.2, 0.3, POST_W + 0.2, skin.postShade);
      postDumpling(v, px, POST_H + 0.3, pz);
    } else {
      // the four little studs on the post's top
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(px + sx * 0.42, POST_H, pz + sz * 0.42, 0.55, 0.18, 0.55, skin.postShade);
      if (glow && skin.glow) glow.box(px, POST_H + 0.18, pz, 0.6, 0.3, 0.6, skin.glow);
    }
  }
  colliders.push([Math.min(ax, bx) - 0.9, Math.max(ax, bx) + 0.9, Math.min(az, bz) - 0.9, Math.max(az, bz) + 0.9, POST_H]);
}











// An upgrade board: "Upgrade Treadmill / Level 1 > 2 / +2 > +80 Speed / $15K" (or "Upgrade Frame ...
// x1 > x1.25 Cash"), a dark board on a post in front of the frame. info: { title, line(level) }.
function drawBoard(canvas, info, level, price, afford) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  g.fillStyle = info.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = info.tile;
  for (let y = 18; y < H; y += 46) for (let x = 18; x < W; x += 46) g.fillRect(x, y, 30, 30);
  drawOutlinedText(g, info.title, W / 2, 62, { size: 58, fill: '#ffffff', font: FONT_UI, weight: 800, strokeWidth: 9 });
  if (price === null) {
    drawOutlinedText(g, `Level ${level}`, W / 2, 150, { size: 66, fill: '#7dff3f', font: FONT_TITLE, strokeWidth: 10 });
    drawOutlinedText(g, 'MAX LEVEL!', W / 2, 270, { size: 80, fill: '#ffd21f', font: FONT_TITLE, strokeWidth: 12 });
  } else {
    drawOutlinedText(g, `Level ${level} > ${level + 1}`, W / 2, 140, { size: 64, fill: '#7dff3f', font: FONT_TITLE, strokeWidth: 10 });
    drawOutlinedText(g, info.line(level), W / 2, 198, { size: 40, fill: '#ffd21f', font: FONT_UI, weight: 800, strokeWidth: 7 });
    g.fillStyle = '#14141a';
    g.fillRect(56, 236, W - 112, 112);
    g.fillStyle = afford ? '#3fdc2c' : '#8a909a';
    g.fillRect(62, 242, W - 124, 100);
    drawOutlinedText(g, `$${formatNumber(price)}`, W / 2, 294, { size: 72, fill: '#ffffff', font: FONT_TITLE, strokeWidth: 10 });
  }
}

// The two boards in front of every frame (shown only on your own): the treadmill's on one side of the
// way in, the frame's on the other. price(level) is what the next level costs (null at the top).
const BOARDS = {
  treadmill: {
    title: 'Upgrade Treadmill', bg: '#0e1630', tile: '#16204a', side: -1,
    price: (level) => treadmillPrice(level - 1),
    line: (level) => `+${formatNumber(treadStep(level, 0))} > +${formatNumber(treadStep(level + 1, 0))} Speed`,
  },
  frame: {
    title: 'Upgrade Frame', bg: '#2a1030', tile: '#3e1a48', side: 1,
    price: (level) => framePrice(level - 1),
    line: (level) => `x${frameCash(level - 1)} > x${frameCash(level)} Dumpling Cash`,
  },
};

export class PlotView {
  constructor(index, plot, scene, physics, effects, smoke) {
    this.index = index;
    this.plot = plot;
    this.effects = effects;
    this.group = new THREE.Group();
    this.group.position.set(plot.x, FRAME_RISE, plot.z); // the whole frame stands on its raised floor
    this.group.rotation.y = plot.rot;
    this.group.scale.setScalar(PLOT_SCALE);
    scene.add(this.group);

    // The shredder machine, its conveyor, pipe, lever and the treadmill were taken out of the
    // frames: a frame is now just the fenced pen with the drop pad in front of it.
    this.buildStatic(physics);

    this.labels = {};
    this.pens = new PetPen(this.group);
    this.penBoxes = new PenBoxes(this.group, effects); // dumpling boxes growing in the frame
    // a pet placed from the hands lands in the frame with a burst of sparkles (no magic dust: the
    // frames' stages stay clear of it)
    this.pens.onPlaced = (x, y, z) => {
      this.effects.burst(this.localToWorld(x, y, z), '#fff6c8', 26, 20);
    };
    this.padEggs = [];
    this.padKey = '[]';
    this.padList = [];
    this.riders = [];
    this.stage = 'idle';
    this.stageT = 0;
    this.egg = null;
    this.glow = null;
    this.ownerSign = new OwnerSign(this.group, new THREE.Vector3((PLOT.penMinX + PLOT.penMaxX) / 2, 32, 0)); // over the middle of the frame
    this.time = index * 1.7;
    this.lit = 0;
    // the treadmill's belt: a raised floor the player runs on (its size follows the level)
    this.physics = physics;
    this.surface = physics.addPlotSurface(plot, 0, 0, 0, 0, 0, plot.rot + Math.PI, { belt: true });
    this.boards = { treadmill: this.buildBoard('treadmill'), frame: this.buildBoard('frame') };
    this.board = this.boards.treadmill;
    this.setLevel(1);
    this.setFrameLevel(1);
  }

  // The frame's own level (1..6, its upgrade board): the corner pillars with their lanterns and the
  // fence and floor colours. Rebuilt only when the level changes.
  setFrameLevel(level) {
    if (level === this.frameLevel) return;
    const upgraded = this.frameLevel && level > this.frameLevel;
    this.frameLevel = level;
    if (this.pillars) {
      this.group.remove(this.pillars.group);
      this.pillars.group.traverse((o) => { o.geometry?.dispose(); });
    }
    for (const h of this.halos || []) this.group.remove(h);
    if (this.skin && this.skinLevel !== level) this.buildSkin(level); // the fence and floor take the level's colours
    const { penMinX, penMaxX, penHalfZ } = PLOT;
    const spots = [[penMinX, -penHalfZ], [penMinX, penHalfZ], [penMaxX, -penHalfZ], [penMaxX, penHalfZ], [penMaxX, -PEN_GAP_EDGE], [penMaxX, PEN_GAP_EDGE]];
    // level 1 has no pillars: the fence's own corner posts (with their dumplings) stand there
    this.pillars = buildPillars(level, level > 1 ? spots : []);
    this.group.add(this.pillars.group);
    this.lampOn = new THREE.Color(this.pillars.light);
    this.halos = this.pillars.halos.map((p) => {
      const halo = createGlow(this.pillars.light, 9 + level * 1.5);
      halo.position.copy(p);
      halo.visible = false;
      this.group.add(halo);
      return halo;
    });
    this.litLevel = null;
    this.boards.frame.key = '';
    if (upgraded) this.celebrateFrame(level);
  }

  // A frame upgrade: sparkles burst up all round the pen in the new level's colour.
  celebrateFrame(level) {
    const glow = lookOf(level).glow;
    const { penMinX, penMaxX, penHalfZ } = PLOT;
    for (const [x, z] of [[penMinX, -penHalfZ], [penMinX, penHalfZ], [penMaxX, -penHalfZ], [penMaxX, penHalfZ], [(penMinX + penMaxX) / 2, 0]]) {
      const at = this.localToWorld(x, 8, z);
      this.effects.burst(at, glow, 26, 22);
      this.effects.burst(at, '#ffffff', 14, 16);
    }
  }

  // The treadmill for its level (1..6): rebuilt only when the level changes.
  setLevel(level) {
    if (level === this.level) return;
    const upgraded = this.level && level > this.level; // (not the first build)
    this.level = level;
    this.display?.dispose();
    if (this.tread) {
      this.group.remove(this.tread.group);
      this.tread.group.traverse((o) => { o.geometry?.dispose(); });
    }
    const size = TREAD_SIZE[level - 1];
    this.tread = buildTreadmill(level);
    this.tread.group.position.set(PLOT.treadmill.x, 0, PLOT.treadmill.z);
    this.tread.group.scale.setScalar(size);
    this.group.add(this.tread.group);
    // the live display on its console
    this.display = new TreadmillDisplay(this.tread.group, this.tread.screen, this.tread.look, level, treadStep(level, 0));
    if (upgraded) this.celebrateUpgrade(size);
    this.litLevel = null;
    // the belt's floor (turned with the frame)
    this.physics.setPlotSurface(this.surface,
      PLOT.treadmill.x - TREADMILL_BELT.halfX * size, PLOT.treadmill.x + TREADMILL_BELT.halfX * size,
      PLOT.treadmill.z - TREADMILL_BELT.backZ * size, PLOT.treadmill.z + TREADMILL_BELT.frontZ * size,
      FRAME_RISE + BELT_TOP * size * PLOT_SCALE);
    this.boards.treadmill.key = '';
  }

  // An upgrade: the new treadmill and frame shine - sparkles and magic dust burst out of the
  // treadmill and a big glow in the new level's colour swells up and fades (everyone sees it).
  celebrateUpgrade(size) {
    const look = this.tread.look;
    const at = this.localToWorld(PLOT.treadmill.x, 6 * size, PLOT.treadmill.z);
    this.effects.burst(at, look.glow, 40, 26);
    this.effects.burst(at, '#ffffff', 24, 20);
    this.effects.magicDust(at, 40, 10 * size, 14);
    if (!this.upgradeGlow) {
      this.upgradeGlow = createGlow('#ffffff', 10);
      this.group.add(this.upgradeGlow);
    }
    this.upgradeGlow.material.color.set(look.glow);
    this.upgradeGlow.position.set(PLOT.treadmill.x, 6 * size, PLOT.treadmill.z);
    this.upgradeGlow.visible = true;
    this.upgradeT = 0;
  }

  buildBoard(kind) {
    const info = BOARDS[kind];
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 380;
    const texture = canvasTexture(canvas);
    const group = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6, 1.4), new THREE.MeshLambertMaterial({ color: info.bg }));
    post.position.y = 3;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, 3), post.material);
    foot.position.y = 0.3;
    const back = new THREE.Mesh(new THREE.BoxGeometry(15, 9.2, 0.8), post.material);
    back.position.set(0, 10.4, -0.45);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 8.55), new THREE.MeshBasicMaterial({ map: texture }));
    face.position.set(0, 10.4, 0);
    group.add(post, foot, back, face);
    // on the ground in front of the frame, either side of its way in, facing whoever comes up to it
    group.position.set(FRAME_FLOOR.maxX + FRAME_STEPS * FRAME_STAIRS.depth + 6, -FRAME_RISE / PLOT_SCALE, info.side * (FRAME_STAIRS.halfZ + 10));
    group.rotation.y = Math.PI / 2;
    this.group.add(group);
    const alert = makeBillboard([{ text: '!', size: 120, fill: '#ff2a3c', font: FONT_TITLE }], 4.4);
    alert.position.set(0, 18.5, 0);
    group.add(alert);
    return { kind, info, group, face, canvas, texture, alert, key: '' };
  }

  // the boards show only on your own frame; the "!" when you can afford the upgrade
  syncBoard(state, mine) {
    for (const board of Object.values(this.boards)) {
      board.group.visible = !!(mine && state);
      if (!board.group.visible) continue;
      const level = board.kind === 'frame' ? this.frameLevel : this.level;
      const price = board.info.price(level);
      const afford = price !== null && state.cash >= price;
      board.alert.visible = afford;
      const key = `${level}|${afford}`;
      if (key === board.key) continue;
      board.key = key;
      drawBoard(board.canvas, board.info, level, price, afford);
      board.texture.needsUpdate = true;
    }
  }

  // The raised floor the frame stands on, and FRAME_STEPS wide steps up to it in front of the
  // entrance (the top step is level with the floor). Built in plot units under the group's origin
  // (the group is lifted by FRAME_RISE); each step and the floor are also walkable floors in physics.
  buildRaisedFloor(v, physics, skin, glow) {
    if (FRAME_RISE <= 0) return; // the frame stands on the ground: nothing to build
    const rise = FRAME_RISE / PLOT_SCALE;
    const step = FRAME_STEP_HEIGHT / PLOT_SCALE;
    const { minX, maxX, halfZ } = FRAME_FLOOR;
    const w = maxX - minX, cx = (minX + maxX) / 2;
    // the floor: a block of brown stone, grass checker on top and a light trim round the edge
    v.box(cx, -rise, 0, w, rise - 0.4, halfZ * 2, skin.core);
    for (let x = minX, i = 0; x < maxX; x += PLATFORM_TILE, i++) {
      for (let z = -halfZ, j = 0; z < halfZ; z += PLATFORM_TILE, j++) {
        const tw = Math.min(PLATFORM_TILE, maxX - x), td = Math.min(PLATFORM_TILE, halfZ - z);
        v.box(x + tw / 2, -0.4, z + td / 2, tw, 0.4, td, PLATFORM_GRASS[(i + j) % 2]);
      }
    }
    // stone blocks set into the sides (they stick out a little), and the trim along the top edge
    const side = (x, z, along, len, i) => {
      const color = skin.stones[i % skin.stones.length];
      if (along === 'x') v.box(x, -rise, z, len - 0.3, rise - 0.5, 0.8, color);
      else v.box(x, -rise, z, 0.8, rise - 0.5, len - 0.3, color);
    };
    let n = 0;
    for (let x = minX; x < maxX - 0.1; x += PLATFORM_BLOCK) {
      const len = Math.min(PLATFORM_BLOCK, maxX - x);
      for (const s of [-1, 1]) side(x + len / 2, s * halfZ, 'x', len, n++);
    }
    for (let z = -halfZ; z < halfZ - 0.1; z += PLATFORM_BLOCK) {
      const len = Math.min(PLATFORM_BLOCK, halfZ - z);
      side(minX, z + len / 2, 'z', len, n++);
      // the front, either side of the steps
      if (Math.abs(z + len / 2) > FRAME_STAIRS.halfZ) side(maxX, z + len / 2, 'z', len, n++);
    }
    // from level 2: a glowing strip in the level's colour round the floor's sides, halfway up
    if (skin.glow) {
      const y = -rise * 0.55;
      for (const s of [-1, 1]) glow.box(cx, y, s * (halfZ + 0.45), w, 0.45, 0.12, skin.glow);
      glow.box(minX - 0.45, y, 0, 0.12, 0.45, halfZ * 2, skin.glow);
      for (const s of [-1, 1]) glow.box(maxX + 0.45, y, s * (halfZ + FRAME_STAIRS.halfZ) / 2, 0.12, 0.45, halfZ - FRAME_STAIRS.halfZ, skin.glow);
    }
    // the white line along the top edge: unlit (its own mesh), so it shines in the dark, with a soft
    // glow strip just over it that fades in with the lamps
    const trim = new Voxels(), shine = new Voxels();
    const edge = (x, z, sx, sz) => {
      // its top stands a little above the grass (the same height made the two flicker against each
      // other), and the glow strip a little above that
      trim.box(x, -0.5, z, sx, 0.62, sz, PLATFORM_TRIM);
      shine.box(x, 0.16, z, sx + 1.6, 0.04, sz + 1.6, '#ffffff');
    };
    for (const s of [-1, 1]) edge(cx, s * halfZ, w + 1, 1.2);
    edge(minX, 0, 1.2, halfZ * 2 + 1);
    for (const s of [-1, 1]) edge(maxX, s * (halfZ + FRAME_STAIRS.halfZ) / 2, 1.2, halfZ - FRAME_STAIRS.halfZ + 0.6);

    // the steps: outermost (lowest) first; step k is k step-heights tall
    const floors = [{ minX, maxX, minZ: -halfZ, maxZ: halfZ, height: FRAME_RISE }];
    for (let k = 1; k <= FRAME_STEPS; k++) {
      const x0 = maxX + (FRAME_STEPS - k) * FRAME_STAIRS.depth;
      const top = k * step;
      v.box(x0 + FRAME_STAIRS.depth / 2, -rise, 0, FRAME_STAIRS.depth, top - 0.3, FRAME_STAIRS.halfZ * 2, k % 2 ? STEP_COLORS[0] : STEP_COLORS[1]);
      trim.box(x0 + FRAME_STAIRS.depth / 2, -rise + top - 0.3, 0, FRAME_STAIRS.depth + 0.2, 0.38, FRAME_STAIRS.halfZ * 2 - 0.1, STEP_EDGE); // the tread's edge (just above the step, never level with it)
      floors.push({ minX: x0, maxX: x0 + FRAME_STAIRS.depth, minZ: -FRAME_STAIRS.halfZ, maxZ: FRAME_STAIRS.halfZ, height: k * FRAME_STEP_HEIGHT });
    }
    // low walls either side of the steps
    for (const s of [-1, 1]) {
      v.box(maxX + (FRAME_STEPS * FRAME_STAIRS.depth) / 2, -rise, s * (FRAME_STAIRS.halfZ + 0.6), FRAME_STEPS * FRAME_STAIRS.depth, rise * 0.55, 1.2, skin.stones[1]);
      if (!physics) continue;
      physics.addPlotBox(this.plot, maxX, maxX + FRAME_STEPS * FRAME_STAIRS.depth, s * FRAME_STAIRS.halfZ, s * (FRAME_STAIRS.halfZ + 1.2), FRAME_RISE * 0.55);
    }
    // (turned with the frame: the frames stand round a half circle)
    if (physics) for (const f of floors) physics.addPlotSurface(this.plot, f.minX, f.maxX, f.minZ, f.maxZ, f.height, 0);
    this.skin.add(new THREE.Mesh(trim.geometry(), TRIM_MATERIAL));
    this.trimGlow = new THREE.Mesh(shine.geometry(), TRIM_GLOW_MATERIAL);
    this.trimGlow.renderOrder = 2;
    this.trimGlow.visible = false;
    this.skin.add(this.trimGlow);
  }

  // The fence and the raised floor with its steps, in the colours of a frame level. Rebuilt when
  // the frame upgrades; physics (walls and floors) is only given the first time, and the fence's
  // colliders are filled then.
  buildSkin(level, physics = null, boxes = []) {
    if (this.skin) {
      this.group.remove(this.skin);
      this.skin.traverse((o) => { o.geometry?.dispose(); });
    }
    this.skin = new THREE.Group();
    this.group.add(this.skin);
    this.skinLevel = level;
    const skin = frameSkin(level);
    const v = new Voxels();
    const glow = new Voxels();
    const { penMinX, penMaxX, penHalfZ } = PLOT;
    addFence(v, penMinX, -penHalfZ, penMaxX, -penHalfZ, boxes, skin, glow);
    addFence(v, penMinX, penHalfZ, penMaxX, penHalfZ, boxes, skin, glow);
    addFence(v, penMinX, -penHalfZ, penMinX, penHalfZ, boxes, skin, glow);
    // two short front sections leave a wide walk-in gap in the middle
    addFence(v, penMaxX, -penHalfZ, penMaxX, -PEN_GAP_EDGE, boxes, skin, glow);
    addFence(v, penMaxX, PEN_GAP_EDGE, penMaxX, penHalfZ, boxes, skin, glow);
    this.buildRaisedFloor(v, physics, skin, glow);
    this.skin.add(v.mesh());
    if (glow.positions.length) this.skin.add(new THREE.Mesh(glow.geometry(), SKIN_GLOW_MATERIAL));
  }

  buildStatic(physics) {
    const boxes = [];
    this.buildSkin(1, physics, boxes);

    // a see-through green column in the middle of the pen, shown while you carry a pet home: the pet
    // can only be placed inside the pen
    const size = 22;
    this.padGlow = new THREE.Mesh(new THREE.BoxGeometry(size, 7, size), new THREE.MeshBasicMaterial({
      color: '#3dff6a', transparent: true, opacity: 0.3, depthWrite: false,
    }));
    this.padGlow.position.set((PLOT.penMinX + PLOT.penMaxX) / 2, 3.5, 0);
    this.padGlow.renderOrder = 2;
    this.padGlow.visible = false;
    this.group.add(this.padGlow);

    for (const [a, b, c, d, top] of boxes) physics.addPlotBox(this.plot, a, b, c, d, FRAME_RISE + top * PLOT_SCALE);
  }

  // Replaces a text label; does nothing while its text is unchanged.
  setLabel(slot, key, lines, height, position) {
    const old = this.labels[slot];
    if (old?.key === key) return;
    if (old) {
      this.group.remove(old.sprite);
      old.sprite.material.map.dispose();
      old.sprite.material.dispose();
    }
    if (!lines) return void delete this.labels[slot];
    const sprite = makeBillboard(lines, height, { renderOrder: 6 });
    sprite.position.copy(position);
    this.group.add(sprite);
    this.labels[slot] = { key, sprite };
  }

  localToWorld(x, y, z) {
    return this.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  // owner: { name, pfp, mine } or null
  setOwner(owner) {
    this.ownerSign.set(owner);
  }

  // character: the owner's player (local or remote), so a pet they just let go of is placed from their hands
  sync(state, mine, owner = null, character = null) {
    this.setOwner(owner);
    this.setLevel(Math.min(TREAD_LEVELS, Math.max(1, state?.tread || 1)));
    this.setFrameLevel(Math.min(FRAME.maxLevel + 1, Math.max(1, state?.frame || 1)));
    this.syncBoard(state, mine);
    // "+4/step" over the treadmill: what a step on it earns its owner
    const step = state ? treadStep(this.level, state.speed) : treadStep(this.level, 0);
    const size = TREAD_SIZE[this.level - 1];
    this.setLabel('step', `${step}|${this.level}`, [{ text: `+${formatNumber(step)}/step`, size: 72, fill: { gradient: [[0, '#fff27a'], [1, '#ffb21f']] }, font: FONT_TITLE }],
      4.4, new THREE.Vector3(PLOT.treadmill.x, (this.tread.top + 4) * size, PLOT.treadmill.z));
    // the pets only change now and then: re-read them only when they do
    const petsJson = state ? state.pets : '';
    if (petsJson !== this.petsKey) {
      this.petsKey = petsJson;
      let from = null;
      const held = character?.dropped;
      if (held && performance.now() - held.at < 2000) {
        const local = this.group.worldToLocal(held.pos.clone());
        from = { x: local.x, y: local.y, z: local.z, scale: held.scale / PLOT_SCALE };
        character.dropped = null;
      }
      // a dumpling from a box just opened jumps out of where the box stood
      const opened = this.penBoxes.opened && performance.now() - this.penBoxes.opened.at < 3000 ? this.penBoxes.opened : null;
      if (opened) this.penBoxes.opened = null;
      this.pens.sync(state ? parse(state.pets) : [], from, opened);
    }
    if (!state) { this.pens.clear(); this.penBoxes.clear(); } else this.penBoxes.sync(state.boxes || '[]', character);

    const metaJson = state?.meta || '{}';
    if (metaJson !== this.metaKey) {
      this.metaKey = metaJson;
      this.padCap = Math.min(PAD_SLOTS.length, parse(metaJson).padCap || RULES.padCap);
    }
    const stage = state?.stage || 'idle';
    const padJson = state?.pad || '[]';
    if (padJson !== this.padKey) {
      this.padKey = padJson;
      this.showPad(parse(padJson));
    }
    if (stage !== this.stage) this.enterStage(stage, state);

    // glow green while I am bringing an egg and the pad has room for it
    this.padGlow.visible = !!(mine && state && state.carried !== '[]');
    this.updateEggLabel(stage, state);
  }

  showPad(list) {
    // keep the eggs just removed so they can ride the conveyor
    this.previousPad = this.padEggs;
    this.padEggs = [];
    this.padList = list;
    list.slice(0, PAD_SLOTS.length).forEach((egg, i) => {
      const mesh = createEgg(egg.type);
      mesh.position.copy(PAD_SLOTS[i]);
      this.group.add(mesh);
      this.padEggs.push(mesh);
    });
    if (list.length || this.stage !== 'idle') this.clearPrevious();
  }

  clearPrevious() {
    for (const mesh of this.previousPad || []) this.group.remove(mesh);
    this.previousPad = [];
  }

  updateEggLabel(stage, state) {
    if (stage !== 'growing' && stage !== 'ready') return this.setLabel('egg', '', null);
    const name = EGGS[state.eggType]?.name || 'Dumpling';
    const key = `${stage}:${name}:${state.eggLuck.toFixed(2)}`;
    this.setLabel('egg', key, [
      ...(stage === 'ready' ? [{ text: name, size: 56, fill: '#ffffff' }] : []),
      { text: luckText(state.eggLuck), size: 56, fill: '#7dff3f' },
    ], stage === 'ready' ? 4.6 : 2.6, new THREE.Vector3(PLOT.eggSpot.x, 11, PLOT.eggSpot.z));
  }

  removeEgg() {
    if (this.egg) this.group.remove(this.egg);
    if (this.glow) this.group.remove(this.glow);
    this.egg = null;
    this.glow = null;
  }

  ensureEgg(type) {
    if (this.egg) return;
    this.egg = createEgg(type || 'stone');
    this.egg.position.set(PLOT.eggSpot.x, 0, PLOT.eggSpot.z);
    this.group.add(this.egg);
  }

  ensureGlow() {
    if (this.glow) return;
    this.glow = createGlow('#f6ffd8', 12);
    this.glow.position.set(PLOT.eggSpot.x, 3, PLOT.eggSpot.z);
    this.group.add(this.glow);
  }

  enterStage(stage, state) {
    const previous = this.stage;
    this.stage = stage;
    this.stageT = 0;

    if (stage === 'shredding') {
      this.riders = (this.previousPad || []).map((mesh, i) => ({ mesh, delay: i * RIDE_GAP, from: mesh.position.clone() }));
      this.previousPad = [];
    } else if (stage === 'launch') {
      // with no machine any more, the new egg pops up from the drop pad and arcs to its spot
      this.removeEgg();
      this.ensureEgg(state?.eggType);
      this.egg.position.copy(LAUNCH_FROM);
      if (previous === 'shredding') this.effects.burst(this.localToWorld(LAUNCH_FROM.x, LAUNCH_FROM.y, LAUNCH_FROM.z), '#fff3b0', 12, 14);
    } else if (stage === 'growing' || stage === 'ready' || stage === 'hatching') {
      this.ensureEgg(state?.eggType);
      this.ensureGlow();
      // a slow frame rate can end the launch before the arc has finished
      this.egg.position.set(PLOT.eggSpot.x, 0, PLOT.eggSpot.z);
    } else if (stage === 'idle') {
      if (previous === 'hatching') {
        this.effects.burst(this.localToWorld(PLOT.eggSpot.x, 3, PLOT.eggSpot.z), '#fff6c8', 26, 22);
      }
      this.removeEgg();
    }
  }

  updateRiders(t) {
    for (const r of this.riders) {
      const k = Math.min(1, Math.max(0, (t - r.delay) / RIDE_SECONDS));
      if (k < 0.3) r.mesh.position.lerpVectors(r.from, BELT_LOW, k / 0.3);
      else r.mesh.position.lerpVectors(BELT_LOW, BELT_HIGH, (k - 0.3) / 0.7);
      r.mesh.visible = k < 1;
    }
  }

  update(dt, lit = 0) {
    if (this.trimGlow) this.trimGlow.visible = TRIM_GLOW_MATERIAL.opacity > 0.01;
    // the belt runs; the board's "!" bobs; the pillar lanterns light up in snow and rain
    this.tread.belt.texture.offset.y += dt * 0.9;
    this.tread.storm?.update(dt); // the dark swirl round the treadmill and its lightning
    for (const board of Object.values(this.boards)) if (board.alert.visible) board.alert.position.y = 18.5 + Math.abs(Math.sin(this.time * 3)) * 1.2;
    if (Math.abs(lit - this.lit) > 0.002 || this.litLevel === null) {
      this.lit = lit;
      this.litLevel = 1;
      this.pillars.lamps.color.copy(_lamp.copy(LAMP_OFF).lerp(this.lampOn, lit));
      for (const h of [...this.halos, ...this.tread.halos]) {
        h.visible = lit > 0.03;
        h.material.opacity = lit * 0.95;
      }
    }
    if (this.padGlow.visible) {
      this.glowT = (this.glowT || 0) + dt;
      this.padGlow.material.opacity = 0.24 + Math.sin(this.glowT * 4) * 0.1; // a gentle pulse
    }
    this.time += dt;
    this.stageT += dt;
    this.display?.update(dt);
    if (this.upgradeGlow?.visible) {
      this.upgradeT += dt;
      const k = Math.min(1, this.upgradeT / UPGRADE_GLOW_SECONDS);
      this.upgradeGlow.scale.setScalar(10 + k * 70);
      this.upgradeGlow.material.opacity = (1 - k) * 0.9;
      if (k >= 1) this.upgradeGlow.visible = false;
    }
    this.pens.update(dt);
    this.penBoxes.update(dt);
    this.ownerSign.update(dt);

    const t = this.stageT;
    const shredding = this.stage === 'shredding';

    if (shredding) this.updateRiders(t);
    else if (this.riders.length) {
      for (const r of this.riders) this.group.remove(r.mesh);
      this.riders = [];
    }

    if (this.stage === 'launch' && this.egg) {
      const k = Math.min(1, t / (STAGE_MS.launch / 1000));
      this.egg.position.x = LAUNCH_FROM.x + (PLOT.eggSpot.x - LAUNCH_FROM.x) * k;
      this.egg.position.z = LAUNCH_FROM.z + (PLOT.eggSpot.z - LAUNCH_FROM.z) * k;
      this.egg.position.y = LAUNCH_FROM.y * (1 - k) + 4 * LAUNCH_PEAK * k * (1 - k);
      this.egg.rotation.z = k * 9;
      this.egg.scale.setScalar(0.8 + k * 0.5);
    }
    if (this.stage === 'growing' && this.egg) {
      const k = Math.min(1, t / (STAGE_MS.growing / 1000));
      this.egg.position.y = 0;
      this.egg.rotation.z = 0;
      this.egg.scale.setScalar(1.3 + k * 1.5);
      this.glow.scale.setScalar(10 + k * 16 + Math.sin(this.time * 9) * 1.6);
      this.glow.material.opacity = 0.75;
    }
    if (this.stage === 'ready' && this.egg) {
      this.egg.position.y = 0;
      this.egg.rotation.z = Math.sin(this.time * 5) * 0.05;
      this.egg.scale.setScalar(2.8);
      this.glow.scale.setScalar(13 + Math.sin(this.time * 4) * 1.5);
      this.glow.material.opacity = 0.14; // faint, so the finished egg can be seen
    }
    if (this.stage === 'hatching' && this.egg) {
      const k = Math.min(1, t / (STAGE_MS.hatching / 1000));
      this.egg.rotation.z = Math.sin(t * 46) * (0.1 + k * 0.28);
      this.egg.scale.setScalar(2.8 + k * 0.9);
      this.glow.scale.setScalar(16 + k * 34);
      this.glow.material.opacity = 0.5 + k * 0.5;
    }
  }
}
