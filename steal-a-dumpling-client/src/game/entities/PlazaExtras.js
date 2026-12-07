// More things by the start of the track (from the reference video):
//  - the Inferno Dragon: a huge red-and-gold dragon standing on a fiery pad, for sale (limited);
//  - the Fuse Machine: a dark block machine with a big "?" screen, a star panel, a heart panel and
//    an antenna; it shows how many pets of one kind you have towards a fusion ("2/3");
//  - the Feedback mailbox: a black mailbox on a post on a glowing pad (send ideas, get a reward);
//  - the eggs at the Sell Shop: a small egg on the counter, a big white egg beside it, white tiles;
//  - the weather sign: a tall post with a board saying when the next rain and snowfall start.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { canvasTexture, drawOutlinedText, makeBillboard, FONT_TITLE, FONT_UI } from '../util/canvasText.js';
import { glowMap } from './Effects.js';
import { addGlowRing } from './Shops.js';
import { liveLabel } from './WinterFusion.js';

const K = 2.4;

function sparks(scene, count, color, size) {
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({
    map: glowMap(), size, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  return { positions, geometry };
}

// ------------------------------------------------------------------ the Inferno Dragon

// The statue-sized Inferno Dragon for sale in the plaza: built here in more detail than the pet (in
// the pet's own colours: red scales, dark red, a silver belly plate and horns, a golden snout).
// It rears up on its hind legs with its wings spread, and every few seconds lifts its head, opens
// its jaws and breathes a column of fire up into the sky. Built facing +Z, about 17 units tall.
const DRAGON = { R: '#d8202e', D: '#8a141e', DD: '#5e0c14', S: '#c8c8d0', SD: '#8e8e9a', G: '#ffb13b', GD: '#e08a1a', W: '#f6f0e0', EYE: '#ffe14a' };
const DRAGON_SCALE = 2.9;
const FIRE_EVERY = 5.5;     // seconds from one breath of fire to the next
const FIRE_BURST = 2.4;     // how long each breath lasts
const FIRE_LIFE = 1.1;      // seconds a puff of flame lives
const FIRE_SPEED = 26;      // how fast the flames shoot out of the mouth (dragon units / s)
const FIRE_COUNT = 150;
const CORE_COUNT = 60;

function dragonBody(v) {
  const { R, D, DD, S, SD } = DRAGON;
  // hind legs: thick thighs, shins and clawed feet, planted wide
  for (const s of [-1, 1]) {
    v.box(s * 2.3, 2.6, -0.6, 2.6, 4.2, 3.4, R, { rx: 0.25 });          // thigh
    v.box(s * 2.4, 0.9, -0.2, 1.7, 2.4, 1.8, D, { rx: -0.3 });           // shin
    v.box(s * 2.4, 0, 0.6, 2.4, 0.9, 3, D);                               // foot
    for (const c of [-0.7, 0, 0.7]) v.box(s * 2.4 + c, 0, 2.2, 0.45, 0.5, 0.9, S, { rx: 0.2 }); // claws
  }
  // the torso, leaning back a little, with a ridged silver belly plate
  v.box(0, 3.6, -0.6, 4.6, 4, 4.4, R, { rx: -0.15 });                    // hips
  v.box(0, 6.8, -0.2, 5, 4.4, 4.2, R, { rx: -0.25 });                    // chest
  v.box(0, 10.4, -0.6, 4.4, 2.2, 3.8, R, { rx: -0.2 });                  // shoulders
  for (let i = 0; i < 6; i++) {
    v.box(0, 3.8 + i * 1.15, 1.75 + i * 0.22, 3.2 - Math.abs(i - 2.5) * 0.25, 1.05, 0.5, i % 2 ? S : SD, { rx: -0.22 });
  }
  // small arms held up in front, with silver claws
  for (const s of [-1, 1]) {
    v.box(s * 2.6, 8.4, 1, 1.3, 2.6, 1.3, D, { rx: -0.9, rz: s * 0.3 });
    v.box(s * 2.9, 9.2, 2.6, 1.1, 1.8, 1.1, D, { rx: -0.3 });
    for (const c of [-0.35, 0.35]) v.box(s * 2.9 + c, 9.1, 3.3, 0.3, 0.6, 0.6, S);
  }
  // the neck: rising and curving forward to the head
  for (let i = 0; i < 4; i++) {
    const w = 2.7 - i * 0.2;
    v.box(0, 11.6 + i * 1.25, 0.2 + i * 0.55, w, 1.6, w, i % 2 ? D : R, { rx: -0.35 });
    v.box(0, 11.8 + i * 1.25, 0.2 + i * 0.55 + w / 2, w * 0.7, 1.2, 0.3, i % 2 ? S : SD, { rx: -0.35 }); // throat plates
  }
  // spines down the back of the neck and the spine
  for (let i = 0; i < 9; i++) {
    const y = 15.5 - i * 1.45, zz = 0.9 - i * 0.32 - (i > 4 ? 0.6 : 0);
    v.box(0, y, zz - 1.7 - Math.max(0, 4 - i) * 0.15, 0.5, 1.3 - i * 0.05, 1.1, i % 2 ? DD : D, { rx: -0.6 });
  }
}

function dragonHead(v) {
  const { R, D, DD, S, G, GD } = DRAGON;
  // skull, brow ridges, the long golden snout and the upper teeth (the jaw is its own piece)
  v.box(0, -0.4, -0.6, 3.2, 2.6, 3.2, R);
  for (const s of [-1, 1]) v.box(s * 1.05, 1.5, 0.2, 1.3, 0.6, 2, D, { rz: s * -0.25 });
  v.box(0, -0.4, 1.6, 2.4, 1.6, 2.4, G);                                // snout
  v.box(0, 0.9, 1.6, 1.8, 0.5, 2.2, GD);                                // top of the snout
  v.box(0, 0.4, 2.9, 2, 0.8, 0.4, G);
  for (const s of [-1, 1]) v.box(s * 0.5, 0.6, 3.1, 0.35, 0.3, 0.12, DD); // nostrils
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) v.box(s * 0.8, -0.7, 0.8 + i * 0.6, 0.22, 0.4, 0.22, DRAGON.W); // teeth
  // horns: two swept back, curving up, in silver
  for (const s of [-1, 1]) {
    v.box(s * 1, 1.3, -1.4, 0.7, 0.7, 2.2, S, { rx: 0.5, ry: s * -0.2 });
    v.box(s * 1.15, 2.1, -2.8, 0.55, 0.55, 1.8, S, { rx: 0.15, ry: s * -0.25 });
    v.box(s * 1.2, 2.5, -3.9, 0.4, 0.4, 1.2, S, { rx: -0.4, ry: s * -0.3 });
    v.box(s * 1.7, 0.2, -1.4, 0.4, 1, 0.9, D, { rz: s * 0.6 });          // frills behind the jaw
  }
}

function dragonJaw(v) {
  const { G, GD, W } = DRAGON;
  v.box(0, -0.6, 1.1, 2, 0.6, 3.2, G);
  v.box(0, -0.75, 0.4, 2.2, 0.4, 2.4, GD);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) v.box(s * 0.7, 0, 1.2 + i * 0.7, 0.2, 0.35, 0.2, W);
}

function dragonEyes(v) {
  for (const s of [-1, 1]) v.box(s * 1.62, 0.5, 0.5, 0.1, 0.55, 0.8, DRAGON.EYE);
}

// One wing, side -1 (left) or 1 (right): a jointed bone arm reaching up and out with four long
// fingers, the skin stretched between them in strips that hang lower further out.
function dragonWing(v, s) {
  const { R, D, DD, S } = DRAGON;
  v.box(s * 2.2, 0, 0, 4.4, 0.9, 0.9, R, { rz: s * 0.55 });             // upper arm, angled up
  v.box(s * 5.6, 2.2, 0, 3.6, 0.7, 0.7, R, { rz: s * 0.15 });           // forearm
  v.box(s * 7.6, 2.4, 0, 0.6, 1.3, 0.6, S);                             // the claw on the wrist
  // the fingers fan out from the wrist: [angle down from straight out, length]
  const fingers = [[-0.5, 3], [0.15, 4], [0.7, 4.6], [1.15, 4.4]];
  fingers.forEach(([a, len], i) => {
    const mx = s * (7.6 + Math.cos(a) * len / 2), my = 2.4 - Math.sin(a) * len / 2;
    v.box(mx, my - 0.2, -0.1 - i * 0.15, len, 0.4, 0.4, D, { rz: s * -a });
  });
  // the skin: strips from the arm down to the finger tips, darker near the body
  for (let i = 0; i < 9; i++) {
    const along = 1.2 + i * 0.85;
    const drop = 1.6 + i * 0.55;
    v.box(s * along, 2.4 - drop - (i < 3 ? 1.6 - i * 0.5 : 0), -0.25, 0.9, drop + (i < 3 ? 1.6 - i * 0.5 : 0), 0.18, i < 3 ? DD : i % 2 ? D : '#a8141e');
  }
}

function dragonTail(v, i) {
  const { R, D, DD, G } = DRAGON;
  const w = 2.2 - i * 0.24;
  v.box(0, -w / 2, -1, w, w, 2.2, i % 2 ? D : R);
  v.box(0, w / 2 - 0.1, -1, 0.35, 0.7, 0.7, DD, { rx: -0.5 });          // a spine on each piece
  if (i === 6) v.box(0, -0.2, -2.6, 1.8, 0.4, 1.6, G, { ry: Math.PI / 4 }); // the spade at the tip
}

function buildDragon() {
  const root = new THREE.Group();
  const mesh = (build) => { const v = new Voxels(); build(v); return v.mesh({ receiveShadow: false }); };
  root.add(mesh(dragonBody));
  // head and jaw (the head nods and lifts, the jaw drops open to breathe fire)
  const head = new THREE.Group();
  head.position.set(0, 16.6, 2.8);
  head.add(mesh(dragonHead));
  const eyes = new Voxels();
  dragonEyes(eyes);
  head.add(eyes.mesh({ receiveShadow: false }));
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.6, -0.4);
  jaw.add(mesh(dragonJaw));
  head.add(jaw);
  const mouth = new THREE.Object3D(); // where the flames come out: between the jaws, at the snout's tip
  mouth.position.set(0, -0.6, 3.3);
  head.add(mouth);
  root.add(head);
  // the wings, hinged at the shoulders
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * 2, 11, -1.6);
    w.rotation.y = s * -0.35; // swept a little back
    w.add(mesh((v) => dragonWing(v, s)));
    root.add(w);
    return { node: w, side: s };
  });
  // the tail: a chain of pieces, each hinged to the one before, curling round on the ground
  const tail = [];
  let parent = root;
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(0, 3.4, -2.6);
    else seg.position.set(0, 0, -2);
    seg.add(mesh((v) => dragonTail(v, i)));
    parent.add(seg);
    tail.push(seg);
    parent = seg;
  }
  return { root, head, jaw, mouth, wings, tail };
}

// A column of fire from the mouth: puffs born at the mouth while the dragon breathes, shooting the way
// its head points, spreading and rising, turning from white-yellow to orange to dark red as they fade
// (additive, so fading to black is fading away).
// The flames are drawn with ordinary transparency (so they keep their orange and red even against a
// bright sky; adding them up washed them out to white) and fade out by their own alpha. The hot
// core inside them is added on top, so it glows.
function fireStream(scene, count, size, stops, additive) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4)); // rgba: a puff fades by its alpha
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: glowMap(), size, vertexColors: true, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  points.frustumCulled = false;
  points.renderOrder = additive ? 4 : 3;
  scene.add(points);
  // each puff's own random spread
  const jitter = Float32Array.from({ length: count * 3 }, () => Math.random() * 2 - 1);
  return { positions, colors, geometry, jitter, count, stops };
}

// [life 0..1, [r, g, b, alpha]]: yellow at the mouth, then orange, deep red, and gone (dark smoke edge)
const FLAME_STOPS = [[0, [1, 0.9, 0.35, 0.95]], [0.2, [1, 0.62, 0.1, 0.95]], [0.5, [0.95, 0.28, 0.04, 0.8]], [0.8, [0.55, 0.08, 0.03, 0.4]], [1, [0.25, 0.05, 0.03, 0]]];
const CORE_STOPS = [[0, [1, 1, 0.8, 1]], [0.3, [1, 0.8, 0.3, 0.8]], [0.7, [1, 0.4, 0.05, 0.3]], [1, [0, 0, 0, 0]]];
function flameColor(stops, k, out, i, on = 1) {
  let a = stops[0], b = stops[stops.length - 1];
  for (let s = 0; s < stops.length - 1; s++) if (k >= stops[s][0] && k <= stops[s + 1][0]) { a = stops[s]; b = stops[s + 1]; break; }
  const t = (k - a[0]) / (b[0] - a[0] || 1);
  for (let c = 0; c < 4; c++) out[i * 4 + c] = a[1][c] + (b[1][c] - a[1][c]) * t;
  out[i * 4 + 3] *= on;
}

const _mouth = new THREE.Vector3();
const _headAt = new THREE.Vector3();
const _dir = new THREE.Vector3();

export function addInfernoDragon(scene, physics, x, z) {
  const built = buildDragon();
  const dragon = built.root;
  dragon.scale.setScalar(DRAGON_SCALE);
  dragon.position.set(x, 0.3, z);
  dragon.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(dragon);
  const flames = fireStream(scene, FIRE_COUNT, 13, FLAME_STOPS, false);
  const core = fireStream(scene, CORE_COUNT, 6, CORE_STOPS, true);
  const mouthGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ff9a2a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(mouthGlow);
  // when (in this dragon's own clock) the current breath of fire started, for each puff
  const fireAt = (t) => t - Math.floor(t / FIRE_EVERY) * FIRE_EVERY;     // seconds into the cycle
  const breathing = (t) => fireAt(t) < FIRE_BURST;
  const updateStream = (s, time, speed, spread, lift) => {
    for (let i = 0; i < s.count; i++) {
      const age = ((time / FIRE_LIFE + i / s.count) % 1) * FIRE_LIFE;       // each puff loops through its life
      const born = time - age;
      const live = breathing(born);
      const k = age / FIRE_LIFE;
      if (!live) {
        s.positions[i * 3 + 1] = -500;                                     // hidden until the next breath
        flameColor(s.stops, 1, s.colors, i, 0);
        continue;
      }
      const d = age * speed;
      const sp = age * spread;
      s.positions[i * 3] = _mouth.x + _dir.x * d + s.jitter[i * 3] * sp;
      s.positions[i * 3 + 1] = _mouth.y + _dir.y * d + s.jitter[i * 3 + 1] * sp + age * age * lift;
      s.positions[i * 3 + 2] = _mouth.z + _dir.z * d + s.jitter[i * 3 + 2] * sp;
      flameColor(s.stops, k, s.colors, i);
    }
    s.geometry.attributes.position.needsUpdate = true;
    s.geometry.attributes.color.needsUpdate = true;
  };
  const { head, jaw, mouth, wings, tail } = built;
  // the fiery pad
  const pad = new THREE.Mesh(new THREE.CircleGeometry(16, 40), new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0.75 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(x, 0.14, z);
  scene.add(pad);
  const ring = addGlowRing(scene, x, z, 16, '#ffb21f');
  physics.addBox(x - 12, x + 12, z - 14, z + 14);
  // flames licking up around it
  const fire = sparks(scene, 46, '#ff7a1a', 4);
  const embers = sparks(scene, 20, '#ffe14a', 2.2);
  const label = liveLabel(scene, 720, 400, 30);
  label.sprite.position.set(x, 82, z); // above the dragon, clear of its head
  return (time, info = {}) => {
    ring(time);
    // breathing in and out; rearing a little higher while it breathes fire
    const inCycle = fireAt(time);
    const fireK = inCycle < FIRE_BURST ? Math.min(1, inCycle / 0.25, (FIRE_BURST - inCycle) / 0.35) : 0; // 0..1 how hard it breathes fire
    const windUp = inCycle > FIRE_EVERY - 0.8 ? (inCycle - (FIRE_EVERY - 0.8)) / 0.8 : 0;              // drawing breath before it
    const rear = Math.max(fireK, windUp);
    dragon.position.y = 0.3 + Math.sin(time * 1.6) * 0.25;
    dragon.rotation.y = Math.sin(time * 0.35) * 0.25;
    dragon.rotation.x = -0.06 * rear;
    // the head: looks around, then lifts and points up to breathe its fire into the sky
    head.rotation.x = -0.15 + Math.sin(time * 0.9) * 0.08 - rear * 0.5;
    head.rotation.y = Math.sin(time * 0.6) * 0.3 * (1 - rear);
    jaw.rotation.x = 0.08 + fireK * 0.65 + windUp * 0.2;
    // wings beat slowly, spread wide while it breathes fire
    for (const w of wings) w.node.rotation.z = w.side * (-0.15 + Math.sin(time * 1.8) * 0.22 * (1 - rear) - rear * 0.25);
    // the tail sways, the movement travelling down it
    tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(time * 1.4 - i * 0.6) * (0.12 + i * 0.03) + (i > 2 ? 0.28 : 0); // curling round
      seg.rotation.x = i === 0 ? 0.55 : -0.12;                                                  // down to the ground
    });
    // the fire, from where the mouth is now, the way the head points (and a little up)
    dragon.updateMatrixWorld(true);
    mouth.getWorldPosition(_mouth);
    head.getWorldPosition(_headAt);
    _dir.subVectors(_mouth, _headAt).normalize();
    _dir.y += 0.15; // up and out over the plaza
    _dir.normalize();
    updateStream(flames, time, FIRE_SPEED * DRAGON_SCALE * 0.55, 9, 18);
    updateStream(core, time + 0.37, FIRE_SPEED * DRAGON_SCALE * 0.62, 3.5, 10);
    mouthGlow.position.copy(_mouth);
    const glow = Math.max(fireK, windUp * 0.5);
    mouthGlow.visible = glow > 0.02;
    mouthGlow.scale.setScalar(10 + glow * 26 + Math.sin(time * 30) * 2 * glow);
    mouthGlow.material.opacity = 0.35 + glow * 0.6;
    for (let i = 0; i < 46; i++) {
      const t = (time * 0.7 + i / 46) % 1;
      const a = i * 2.39;
      const r = 6 + (i % 5) * 2.2;
      fire.positions[i * 3] = x + Math.cos(a) * r * (1 - t * 0.5);
      fire.positions[i * 3 + 1] = 1 + t * 26;
      fire.positions[i * 3 + 2] = z + Math.sin(a) * r * (1 - t * 0.5);
    }
    fire.geometry.attributes.position.needsUpdate = true;
    for (let i = 0; i < 20; i++) {
      const t = (time * 0.25 + i / 20) % 1;
      const a = i * 1.7 + time * 0.5;
      embers.positions[i * 3] = x + Math.cos(a) * 14;
      embers.positions[i * 3 + 1] = 2 + t * 45;
      embers.positions[i * 3 + 2] = z + Math.sin(a) * 14;
    }
    embers.geometry.attributes.position.needsUpdate = true;
    label.draw([
      { text: 'SPECIAL', size: 54, fill: '#ff3a3a' },
      { text: 'Inferno Dragon', size: 84, fill: '#ff8a1a' },
      { text: '300% Best Pet', size: 54, fill: '#ff5fd8' },
      { text: info.price ? `Only $${info.price}!` : 'Only a few!', size: 62, fill: '#7dff3f' },
      { text: info.left === 0 ? 'SOLD OUT!' : `Only ${info.left ?? 8} left!`, size: 58, fill: '#ff3a3a' },
    ]);
  };
}

// ------------------------------------------------------------------ the Fuse Machine

function questionScreen() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(1, '#dff4ff');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  drawOutlinedText(g, '?', 128, 136, { size: 210, fill: '#2f8fe8', font: FONT_TITLE, stroke: '#1f5aa8', strokeWidth: 8 });
  return canvasTexture(c);
}

export function addFuseMachine(scene, v, glow, physics, x, z) {
  const b = (bx, by, bz, w, h, d, color, opts) => v.box(x + bx * K, by * K, z + bz * K, w * K, h * K, d * K, color, opts);
  const g = (bx, by, bz, w, h, d, color, opts) => glow.box(x + bx * K, by * K, z + bz * K, w * K, h * K, d * K, color, opts);
  const DARK = '#1a1e2a', NAVY = '#203070', GREY = '#8a909c', BLUE = '#2f6ae8', CYAN = '#5fe8ff';
  // base step, the big body with rounded top, the grey-framed screen
  b(0, 0, 0, 14, 1, 10, '#2a2e3a');
  b(0, 1, -0.5, 11, 9, 7, DARK);
  b(0, 10, -0.5, 9, 1, 6, DARK);
  b(0, 11, -0.5, 6, 0.8, 4, DARK);
  g(0, 11.8, -0.5, 2.6, 0.6, 1.6, CYAN);                       // the light on top
  b(-1, 2, 3.05, 7.6, 7.2, 0.4, GREY);                          // screen frame
  b(4.1, 2, 2.6, 1.8, 7.2, 1.2, BLUE);                           // blue side panel
  g(4.6, 3, 3.25, 0.6, 5, 0.1, CYAN);                           // the light strip
  b(-5.2, 1, 2.6, 0.6, 9, 1.2, BLUE);
  // the console on the left: star panel, heart panel, antenna
  b(-8.2, 1, 1.5, 5, 3.2, 4, '#2a2e3a');
  b(-9.2, 4.2, 1.5, 2.6, 2.6, 0.6, '#0c0e14');
  for (const [sx, sy] of [[-0.6, 1], [0.5, 0.4], [-0.2, -0.4]]) g(-9.2 + sx, 5.2 + sy, 1.85, 0.5, 0.5, 0.1, '#ffffff', { rz: 0.785 });
  b(-6.6, 4.2, 1.5, 1.4, 2.8, 0.6, '#d8202e');
  for (let i = 0; i < 3; i++) g(-6.6, 4.5 + i * 0.8, 1.85, 0.6, 0.5, 0.1, '#ffd8e0');
  b(-10.2, 4.2, 0.6, 0.3, 4, 0.3, '#14141a');
  b(-10.2, 8.2, 0.6, 0.7, 0.7, 0.7, '#14141a');

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(7 * K, 6.6 * K), new THREE.MeshBasicMaterial({ map: questionScreen() }));
  screen.position.set(x - 1 * K, 5.6 * K, z + 3.3 * K);
  scene.add(screen);
  const ring = addGlowRing(scene, x, z, 9 * K, CYAN);
  physics.addBox(x - 11 * K, x + 7.5 * K, z - 4.5 * K, z + 5.5 * K);

  const tag = makeBillboard([{ text: 'NEW!', size: 64, fill: { gradient: [[0, '#ff5a5a'], [1, '#d8202e']] }, font: FONT_TITLE, stroke: '#ffffff', strokeWidth: 12 }], 2.2 * K);
  tag.position.set(x, 21.5 * K, z);
  scene.add(tag);
  const label = liveLabel(scene, 760, 260, 9 * K);
  label.sprite.position.set(x, 17.5 * K, z);
  return (time, info = {}) => {
    ring(time);
    screen.scale.setScalar(1 + Math.sin(time * 3) * 0.015);
    label.draw([
      { text: 'Fuse Machine', size: 104, fill: '#5fc8ff' },
      { text: `${info.have ?? 0}/3`, size: 80, fill: '#ffffff' },
    ]);
  };
}

// ------------------------------------------------------------------ the Feedback mailbox

export function addFeedbackBox(scene, v, physics, x, z) {
  const BLACK = '#161a26';
  v.box(x, 0, z, 1.6, 9, 1.6, BLACK);                              // the post
  v.box(x, 9, z, 6, 4.4, 9, BLACK);                                // the box
  v.box(x, 13.4, z, 5, 1.2, 9, BLACK);                             // its rounded top
  v.box(x, 14.6, z, 3, 0.8, 9, BLACK);
  v.box(x + 3.1, 12, z - 2, 0.4, 3.6, 0.6, '#d8202e');             // the little red flag
  v.box(x + 3.1, 14.8, z - 2.6, 0.4, 1.4, 1.8, '#d8202e');
  const pad = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.55 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(x, 0.14, z);
  scene.add(pad);
  const ring = addGlowRing(scene, x, z, 9, '#7fe8ff');
  physics.addBox(x - 3, x + 3, z - 4.5, z + 4.5);
  const label = makeBillboard([
    { text: 'FREE REWARD!', size: 56, fill: '#7dff3f', font: FONT_TITLE },
    { text: '✉ FEEDBACK ✉', size: 78, fill: '#ffffff', font: FONT_TITLE },
    { text: 'Ideas, bugs or wishes? Tell us!', size: 40, fill: '#ffffff', font: FONT_UI },
  ], 18);
  label.position.set(x, 30, z);
  scene.add(label);
  return (time) => ring(time);
}

// ------------------------------------------------------------------ the Sell Shop's eggs

function eggVoxels(v, x, y, z, s, color, spot) {
  // an egg from stacked slices, widest a little below the middle
  const rows = [[0, 0.62], [0.12, 0.86], [0.26, 0.98], [0.42, 1], [0.58, 0.92], [0.72, 0.78], [0.84, 0.58], [0.94, 0.34]];
  const H = 2.6 * s;
  rows.forEach(([t, w], i) => {
    const next = rows[i + 1]?.[0] ?? 1;
    v.box(x, y + t * H, z, w * 1.8 * s, (next - t) * H + 0.02, w * 1.8 * s, color);
  });
  if (spot) v.box(x, y + 0.5 * H, z + 0.9 * s, 0.5 * s, 0.4 * s, 0.1, spot);
}

export function addSellExtras(v, x, z) {
  // white tiles in front of the stall
  for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) v.box(x + i * 8.4, 0, z + 14 + j * 8.4, 8, 0.6, 8, j % 2 === i % 2 ? '#f4f6f8' : '#e2e6ec');
  eggVoxels(v, x - 4, 8.2, z + 5, 1.6, '#f2dcb0');           // on the counter
  eggVoxels(v, x + 17, 0.6, z + 14, 4.4, '#f8f8fa');          // the big white egg beside it
}

// ------------------------------------------------------------------ the weather sign

function weatherIcon(g, kind, x, y, s) {
  if (kind === 'rain') {
    g.fillStyle = '#e8eef8';
    for (const [cx, cy, r] of [[-18, 4, 20], [6, -8, 26], [28, 6, 18]]) { g.beginPath(); g.arc(x + cx * s, y + cy * s, r * s, 0, Math.PI * 2); g.fill(); }
    g.fillRect(x - 36 * s, y + 4 * s, 82 * s, 20 * s);
    g.strokeStyle = '#35a8ff';
    g.lineWidth = 7 * s;
    for (const dx of [-20, 0, 20]) { g.beginPath(); g.moveTo(x + dx * s, y + 34 * s); g.lineTo(x + (dx - 6) * s, y + 52 * s); g.stroke(); }
  } else {
    g.strokeStyle = '#9fe8ff';
    g.lineWidth = 9 * s;
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      g.beginPath();
      g.moveTo(x - Math.cos(a) * 36 * s, y - Math.sin(a) * 36 * s);
      g.lineTo(x + Math.cos(a) * 36 * s, y + Math.sin(a) * 36 * s);
      g.stroke();
    }
  }
}

export function addWeatherSign(scene, v, x, z) {
  const POST = '#3a3e48';
  v.box(x, 0, z, 2.4, 52, 2.4, POST);
  v.box(x, 0, z, 5, 1.4, 5, POST);
  const W = 30, H = 36, top = 50;
  v.box(x, top - H - 1, z - 0.8, W + 2, H + 2, 1.2, POST);
  v.box(x, top + 1, z - 0.8, W + 3, 1.6, 2, '#5a3520');
  const c = document.createElement('canvas');
  c.width = 500;
  c.height = 600;
  const texture = canvasTexture(c);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.set(x, top - H / 2, z + 0.05);
  scene.add(face);
  let last = '';
  // rain / snow: "m:ss" until it starts, or '' when it is on now
  return (rain, snow) => {
    const key = `${rain}|${snow}`;
    if (key === last) return;
    last = key;
    const g = c.getContext('2d');
    g.fillStyle = '#111318';
    g.fillRect(0, 0, 500, 600);
    const row = (y, kind, title, time) => {
      g.fillStyle = '#1c1f27';
      g.fillRect(20, y, 460, 270);
      weatherIcon(g, kind, 100, y + 120, 1.1);
      drawOutlinedText(g, title, 190, y + 70, { size: 46, fill: kind === 'rain' ? '#7fd0ff' : '#c8f4ff', align: 'left', font: FONT_UI, weight: 800 });
      drawOutlinedText(g, time ? 'Starts in' : 'Falling now!', 190, y + 128, { size: 40, fill: '#ffffff', align: 'left', font: FONT_UI, weight: 700 });
      if (time) drawOutlinedText(g, time, 190, y + 210, { size: 96, fill: '#ffffff', align: 'left', font: FONT_TITLE });
    };
    row(20, 'rain', 'Growth Rain', rain);
    row(310, 'snow', 'Snowfall', snow);
    texture.needsUpdate = true;
  };
}
