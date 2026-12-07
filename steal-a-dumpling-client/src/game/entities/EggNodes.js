// The giant dumpling boxes out in each stage, waiting to be stolen: round steamer baskets full of
// dumplings, coloured like their stage and its guard. Each box holds ONE of its stage's dumplings
// (the protector's kind, smaller), sitting in it up to its middle with its lid off beside it. Nothing hits them: a player holds E beside one
// and takes it (its pet goes into their hands), the box is left open and empty with its lid on the
// ground, and after a while a new box pops up and the cycle starts again. hp from the server: > 0 =
// a full box stands there, 0 = stolen.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { TREE_TYPES, ZONES, treeHp } from '../../shared/gameData.js';
import { createDumplingModel } from './DumplingPets.js';
import { createLightBeam, glowMap } from './Effects.js';
import { FONT_TITLE, makeBillboard } from '../util/canvasText.js';

const LABEL_HEIGHT = 5.2;       // world height of the "NEW DUMPLING IN" sign over an empty box

const START_SCALE = 3.6;   // the box's size, times the spot's scale
const BOX_HEIGHT = 2.1;    // the box's own height (to the top of the lid's knob) at scale 1
const BOX_RADIUS = 0.9;    // the body's radius at scale 1 (the rims stick out a little past it)
const POP_SECONDS = 0.6;   // a new box pops up
const GLOW_COLOR = '#3dff6a';

// The box's shape, at scale 1 (y = up from the ground).
const BODY_TOP = 1.0;      // top of the basket's wall
const DOME_H = 0.44;       // the lid's dome, above its rim
const LID_RIM_H = 0.12;
const ROW = 0.2;           // the height of one row of wall slats

// Each stage's colours: body, bands (and rims), lid, accent (unlit glow). glowBands: the bands glow
// too. stripes: thin glowing rings round the body instead of the accent emblems.
const PALETTES = {
  forest: { body: '#e8b860', band: '#8a5a2a', lid: '#ffd23a', accent: '#ffe27a' },
  autumn: { body: '#2fb5a8', band: '#ffffff', lid: '#2f6fd8', accent: '#6ff6ff' },
  sakura: { body: '#8a4ad0', band: '#d8c0ff', lid: '#d83ab8', accent: '#ff8ad8' },
  snow: { body: '#f4f8ff', band: '#8fd0ff', lid: '#cfe6ff', accent: '#ffffff', stripes: ['#ff4a4a', '#ffd21f', '#3a8aff'] },
  water: { body: '#1f9a94', band: '#ff8a1f', lid: '#a0201a', accent: '#ff6a1a' },
  volcano: { body: '#8a5ac8', band: '#e8b830', lid: '#4a1a7a', accent: '#ffd84a' },
  heaven: { body: '#c8a8f0', band: '#1e2a5a', lid: '#e0ccff', accent: '#ffd84a' },
  candy: { body: '#141a3a', band: '#2ae8ff', lid: '#8a4ae8', accent: '#4af0ff', glowBands: true },
  mushroom: { body: '#c8b8ec', band: '#d0242a', lid: '#ffffff', accent: '#ff3a3a' },
  galaxy: { body: '#2a4ab0', band: '#e8b830', lid: '#ffffff', accent: '#4aa0ff', knob: '#ffd84a' },
};

const glowMaterial = new THREE.MeshBasicMaterial({ color: GLOW_COLOR, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.BackSide });
const accentMaterial = new THREE.MeshBasicMaterial({ vertexColors: true }); // unlit: the boxes' glowing trim

// The egg a spot gives (its pet's egg type): the most likely egg of its old tree type.
function eggTypeOf(node) {
  const list = TREE_TYPES[node.type].eggs;
  return list.reduce((best, e) => (e[1] > best[1] ? e : best))[0];
}

const _c = new THREE.Color();
function shade(color, k) {
  return '#' + _c.set(color).multiplyScalar(k).getHexString();
}

// A ring of small boxes round the y axis: radius r (outer face), from y up h, t thick.
// color(i) gives each box's colour.
function ring(v, y, h, r, t, color, offset = 0) {
  const n = Math.max(6, Math.round((Math.PI * 2 * r) / 0.26));
  const w = (Math.PI * 2 * r) / n + 0.03;
  for (let i = 0; i < n; i++) {
    const a = ((i + offset) / n) * Math.PI * 2;
    v.box(Math.cos(a) * (r - t / 2), y, Math.sin(a) * (r - t / 2), t, h, w, color(i), { ry: -a });
  }
}

// Fills a disc (as an octagon of two squares), so no gap shows through the rings.
function disc(v, y, h, r, color) {
  v.box(0, y, 0, r * 1.42, h, r * 1.42, color);
  v.box(0, y, 0, r * 1.42, h, r * 1.42, color, { ry: Math.PI / 4 });
}

// The basket: slatted wall, two bands, a rim, emblems (or stripes). open: hollow, with a slatted floor.
function buildBody(v, g, p, open) {
  const slat = shade(p.body, 0.88);
  for (let y = 0, row = 0; y < BODY_TOP - 0.01; y += ROW, row++) {
    ring(v, y, ROW + 0.01, BOX_RADIUS, 0.14, (i) => (i % 2 ? slat : p.body), (row % 2) * 0.5);
  }
  const bands = p.glowBands ? g : v;
  for (const y of [0.04, 0.68]) ring(bands, y, 0.16, BOX_RADIUS + 0.04, 0.1, () => p.band);
  ring(v, BODY_TOP - 0.02, 0.12, BOX_RADIUS + 0.06, 0.2, () => p.band); // the rim
  if (p.stripes) {
    p.stripes.forEach((c, k) => ring(g, 0.3 + k * 0.11, 0.06, BOX_RADIUS + 0.025, 0.05, () => c));
  } else {
    for (let k = 0; k < 4; k++) { // a diamond emblem on four sides
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      g.box(Math.cos(a) * (BOX_RADIUS + 0.02), 0.3, Math.sin(a) * (BOX_RADIUS + 0.02), 0.22, 0.22, 0.06, p.accent, { ry: Math.PI / 2 - a, rz: Math.PI / 4 });
    }
  }
  if (open) {
    disc(v, 0, 0.12, BOX_RADIUS - 0.1, shade(p.body, 0.55));
    for (let k = -2; k <= 2; k++) v.box(k * 0.3, 0.12, 0, 0.1, 0.05, 1.5 - Math.abs(k) * 0.25, shade(p.band, 0.8)); // the steamer grid
  } else {
    disc(v, 0, BODY_TOP, BOX_RADIUS - 0.1, shade(p.body, 0.7));
  }
}

// The lid, its rim's bottom at y0: a rim, a slightly domed top, a glowing ring and a knob.
function buildLid(v, g, p, y0) {
  ring(v, y0, LID_RIM_H, BOX_RADIUS + 0.08, 0.18, () => p.band);
  disc(v, y0, LID_RIM_H, BOX_RADIUS, p.lid);
  const base = y0 + LID_RIM_H;
  const slat = shade(p.lid, 0.9);
  const step = 0.1;
  for (let y = base, row = 0; y < base + DOME_H - 0.05; y += step, row++) {
    const t = (y + step / 2 - base) / DOME_H;
    const r = (BOX_RADIUS + 0.02) * Math.sqrt(Math.max(0, 1 - t * t));
    if (r < 0.12) continue;
    ring(v, y, step + 0.01, r, 0.14, (i) => (i % 2 ? slat : p.lid), (row % 2) * 0.5);
    disc(v, y, step, r - 0.08, p.lid);
  }
  ring(g, base, 0.05, BOX_RADIUS + 0.03, 0.05, () => p.accent); // a glowing line round the dome's foot
  const top = base + DOME_H - 0.06;
  v.box(0, top, 0, 0.36, 0.14, 0.36, p.band);
  g.box(0, top + 0.14, 0, 0.24, 0.14, 0.24, p.knob || p.accent);
}

function finish(v, g) {
  const group = new THREE.Group();
  const body = v.mesh({ receiveShadow: false });
  group.add(body, new THREE.Mesh(g.geometry(), accentMaterial));
  return { group, body };
}

// A full box: open, its lid leaning on the ground beside it (the dumpling sitting in it is added
// by EggNodeView: it is the stage's own dumpling model).
function buildFullBox(p) {
  const v = new Voxels(), g = new Voxels();
  buildBody(v, g, p, false);
  const box = finish(v, g);
  const lv = new Voxels(), lg = new Voxels();
  buildLid(lv, lg, p, 0);
  const lid = finish(lv, lg).group;
  lid.position.set(-BOX_RADIUS * 2.2, 0.5, -0.3);
  lid.rotation.set(-0.1, 0, 0.55); // tipped up on its edge against the basket
  box.group.add(lid);
  return box;
}

// The dumpling sitting in a full box: DUMPLING_IN_BOX tall (box units), sunk to about its middle.
const DUMPLING_IN_BOX = 2.5;
const DUMPLING_SINK = 0.22; // this much of its height is down inside the basket
function boxDumpling(look, tier) {
  const model = createDumplingModel(look, tier);
  const k = DUMPLING_IN_BOX / model.height;
  model.group.scale.setScalar(k);
  model.group.position.y = BODY_TOP - DUMPLING_IN_BOX * DUMPLING_SINK;
  return model.group;
}

// After stealing: the basket open and empty, its lid tipped over on the ground beside it.
function buildEmptyBox(p) {
  const v = new Voxels(), g = new Voxels();
  buildBody(v, g, p, true);
  const box = finish(v, g).group;
  const lv = new Voxels(), lg = new Voxels();
  buildLid(lv, lg, p, 0);
  const lid = finish(lv, lg).group;
  lid.position.set(BOX_RADIUS * 2.3, 0.5, 0.35);
  lid.rotation.set(0.12, 0, -0.55); // tipped up on its edge, its high side towards the basket
  box.add(lid);
  return box;
}

function seeded(text) {
  let s = [...text].reduce((a, c) => a * 31 + c.charCodeAt(0), 11) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export class EggNodeView {
  static sparkles = true;

  constructor(node, scene, physics) {
    this.tree = node; // (named tree for the rest of the game)
    this.max = treeHp(node);
    this.type = eggTypeOf(node);
    const rnd = seeded(node.id);
    const s = node.scale;
    const palette = PALETTES[node.zone] || PALETTES.forest;

    this.group = new THREE.Group();
    this.group.position.set(node.x, 0, node.z);
    this.shell = buildEmptyBox(palette); // the open, empty box left after stealing
    this.shell.visible = false;
    this.group.add(this.shell);

    this.eggPivot = new THREE.Group(); // shakes and squashes; the box itself sits in it
    const full = buildFullBox(palette);
    this.egg = full.group;
    // the stage's own dumpling in it (a giant box's is a king, with its crown)
    const look = ZONES.find((z) => z.id === node.zone)?.animal || 'dumpling';
    this.dumpling = boxDumpling(look, node.giant ? 2 : 0);
    this.dumpling.rotation.y = rnd() * Math.PI * 2;
    this.egg.add(this.dumpling);
    this.eggPivot.add(this.egg);
    this.glow = new THREE.Mesh(full.body.geometry, glowMaterial);
    this.glow.scale.setScalar(1.08);
    this.glow.renderOrder = 2;
    this.glow.visible = false;
    this.egg.add(this.glow);
    this.group.add(this.eggPivot);
    if (node.giant) this.addShine();
    // a soft beam of light rising from the box, so it can be found behind trees and rocks
    this.beam = createLightBeam('#fff6d0', 3.2 * node.scale, 22 * node.scale, 0.3); // a short glow, just over the box
    this.group.add(this.beam);
    scene.add(this.group);

    this.trunkW = BOX_RADIUS * 2 * START_SCALE;
    this.hp = null;
    this.pop = 0;
    this.size = START_SCALE;
    this.collider = physics.addCircle(node.x, node.z, BOX_RADIUS * START_SCALE * s);
    this.setSize(START_SCALE);
  }

  // The box's scale (before the spot's own scale); the collider follows it.
  setSize(k) {
    this.size = k;
    const s = k * this.tree.scale;
    this.egg.scale.setScalar(s);
    this.shell.scale.setScalar(s);
    this.collider.r = BOX_RADIUS * s;
    this.collider.top = BOX_HEIGHT * s;
    this.trunkW = BOX_RADIUS * 2 * k;
  }

  // After it is stolen: "NEW DUMPLING IN 0:27" over the empty box, counting down to the new one
  // (seconds from the server; 0 hides it). Redrawn only when the number changes.
  setRespawn(seconds) {
    const s = this.standing ? 0 : Math.max(0, Math.ceil(seconds || 0));
    if (s === this.respawnShown) return;
    this.respawnShown = s;
    if (this.respawnLabel) {
      this.group.remove(this.respawnLabel);
      this.respawnLabel.material.map.dispose();
      this.respawnLabel.material.dispose();
      this.respawnLabel = null;
    }
    if (!s) return;
    this.respawnLabel = makeBillboard([
      { text: 'NEW DUMPLING IN', size: 50, fill: '#ffd21f', font: FONT_TITLE },
      { text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, size: 110, fill: s <= 5 ? '#7dff3f' : '#ffffff', font: FONT_TITLE },
    ], LABEL_HEIGHT);
    this.respawnLabel.position.y = 2 * this.tree.scale + LABEL_HEIGHT * 0.6; // just over the box
    this.group.add(this.respawnLabel);
  }

  get standing() {
    return this.hp === null || this.hp > 0;
  }

  // The box glows green while the player is close enough to steal it.
  setHighlight(on) {
    this.glow.visible = on && this.standing;
  }

  // world height just above the box, for labels
  get topHeight() {
    return (BOX_HEIGHT * this.size + 6) * this.tree.scale;
  }

  setHp(hp) {
    const previous = this.hp;
    this.hp = hp;
    const standing = hp > 0;
    this.egg.visible = standing;
    this.shell.visible = !standing;
    this.collider.active = standing;
    this.beam.visible = standing;
    if (previous !== null && previous <= 0 && standing) this.pop = POP_SECONDS; // a new box appears
  }

  // A giant spot shines: a glow on the ground under it.
  addShine() {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9 * this.tree.scale, 40), new THREE.MeshBasicMaterial({
      map: glowMap(), color: '#fff6c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.08;
    floor.renderOrder = 2;
    this.group.add(floor);
  }

  update(dt) {
    if (!this.egg.visible) return;
    let k = 1;
    if (this.pop > 0) {
      this.pop = Math.max(0, this.pop - dt);
      const t = 1 - this.pop / POP_SECONDS;
      k = t < 1 ? Math.min(1.12, t * 1.4) - Math.max(0, t - 0.8) * 0.6 : 1; // grows in, overshoots a little
    }
    this.eggPivot.scale.setScalar(k);
    // the dumpling bobs and looks about a little
    this.bob = (this.bob || 0) + dt;
    this.dumpling.position.y = BODY_TOP - DUMPLING_IN_BOX * DUMPLING_SINK + Math.abs(Math.sin(this.bob * 2.2)) * 0.08;
  }
}

// A closed dumpling box (its lid on), in a stage's colours: carried over a thief's head and set down
// to grow in their frame. Standing on y = 0, BOX_HEIGHT tall (scale it). zone: a stage id.
const closedBoxes = new Map();
export function createDumplingBox(zone) {
  const key = PALETTES[zone] ? zone : 'forest';
  if (!closedBoxes.has(key)) {
    const p = PALETTES[key];
    const v = new Voxels(), g = new Voxels();
    buildBody(v, g, p, false);
    buildLid(v, g, p, BODY_TOP - 0.02);
    const m = v.mesh();
    closedBoxes.set(key, { geometry: m.geometry, glow: g.geometry(), material: m.material });
  }
  const b = closedBoxes.get(key);
  const group = new THREE.Group();
  const body = new THREE.Mesh(b.geometry, b.material);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(b.glow, accentMaterial));
  group.userData.shared = true; // the geometry is shared: never disposed with one box
  return group;
}
export const DUMPLING_BOX_HEIGHT = BOX_HEIGHT;
