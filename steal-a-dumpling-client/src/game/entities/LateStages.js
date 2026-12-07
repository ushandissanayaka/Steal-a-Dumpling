// The last four stages' landmarks (see LANDMARKS in gameData), all standing along the walls:
// Stage 7 (Dream Night): crescent moons sitting on clouds, ringed planets, stars, swirly clouds,
// comets and twinkling stars on the dark walls. Stage 8 (Cyber City): metro stations and neon signs
// on the walls, glowing circuit lines, a food stall, arcade machines, server racks, a PC tower with
// fans, a trojan horse, a titan built of boxes, robots, hologram stands. Stage 9 (Japan Town): canals
// by the walls (drawn with the floor, addCanals), red bridges over them, tea-house roofs over the
// walkways, stone lanterns, paper lanterns, round and lattice windows, blossom trees. Stage 10 (Ninja
// Dojo): ninja crests on the walls, bent bonsai trees, weapon racks, training dummies, bamboo fences.
// Built from voxel boxes into the stage's shared meshes (v = lit, glow = unlit, so it shines at
// night). A box's y is its bottom; rotations turn it round its middle. On a wall, `into` is the way
// out of the wall towards the track (+x on the west wall, -x on the east one: t.flip).
// addLateStageFx adds what moves: the PC fans spinning, mist drifting over the canals, leaves falling
// from the bonsai trees and the giant winged ninja dumpling on the wall at the end of the track.

import * as THREE from 'three';
import { DECOR_TREES, WORLD, ZONES } from '../../shared/gameData.js';
import { glowMap } from './Effects.js';
import { giantNinja } from './DumplingGuard.js';

function seededFrom(text) {
  let s = [...String(text)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const pickOf = (rnd) => (list) => list[Math.floor(rnd() * list.length)];
const intoOf = (t) => (t.flip ? -1 : 1);

// A flat shape on a wall: boxes in the wall's plane (z across, y up), `out` from the wall face.
// row(y, z0, z1): a horizontal strip; disc: a filled circle of strips; ring: a circle of small boxes.
function wallDraw(target, t, out, thick = 0.5) {
  const x = t.x + intoOf(t) * out;
  return {
    strip: (y, z0, z1, h, color) => target.box(x, y, (z0 + z1) / 2, thick, h, Math.abs(z1 - z0), color),
    dot: (y, z, s, color, rx = 0) => target.box(x, y, z, thick, s, s, color, { rx }),
    bar: (y, z, len, w, angle, color) => target.box(x, y, z, thick, len, w, color, { rx: angle }), // a bar turned in the wall's plane
    disc: (cy, cz, r, color, step = 0.8) => {
      for (let y = -r; y < r; y += step) {
        const hw = Math.sqrt(Math.max(0, r * r - (y + step / 2) ** 2));
        if (hw > 0.1) target.box(x, cy + y, cz, thick, step + 0.02, hw * 2, color);
      }
    },
    ring: (cy, cz, r, s, color, from = 0, to = Math.PI * 2, n = null) => {
      const count = n || Math.max(8, Math.round((r * (to - from)) / (s * 0.8)));
      for (let i = 0; i <= count; i++) {
        const a = from + ((to - from) * i) / count;
        target.box(x, cy + Math.sin(a) * r - s / 2, cz + Math.cos(a) * r, thick, s, s, color, { rx: -a });
      }
    },
  };
}

// ------------------------------------------------------------------ stage 7: dream night
const CLOUD_DREAM = ['#eef0ff', '#dfe2fa', '#d0d4f4', '#e6e0fa'];
const MOON = '#ffd86a', MOON_LIGHT = '#fff0b8';
const STARS = ['#ffffff', '#cfe8ff', '#e6d4ff', '#fff4c8'];

function cloudHeap(v, x, y, z, s, rnd) {
  const pick = pickOf(rnd);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 4.2 * s;
    const w = (3 + rnd() * 3) * s;
    v.box(x + Math.cos(a) * r, y + rnd() * 2.4 * s, z + Math.sin(a) * r, w, (2 + rnd() * 2.2) * s, w, pick(CLOUD_DREAM), { ry: rnd() * 3 });
  }
  v.box(x, y + 2.8 * s, z, 6 * s, 2.6 * s, 6 * s, CLOUD_DREAM[0], { ry: rnd() * 3 });
  // the soft blue dimples on the cloud
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2;
    v.box(x + Math.cos(a) * 4.6 * s, y + 1 + rnd() * 2.4 * s, z + Math.sin(a) * 4.6 * s, 1.2 * s, 0.9 * s, 1.2 * s, '#b8c4ec', { ry: a });
  }
}

const TEA_HOUSE = { plaster: '#f6f2e8', roof: ['#4aa8a8', '#5ab8b8'], ridge: '#2e7a7a', trim: '#ffffff', curtain: '#2a3a7a' };
const DOJO = { plaster: '#3a2c26', roof: ['#2a2a30', '#34343c'], ridge: '#1a1a20', trim: '#c8202a', curtain: '#c8202a' };

const LATE_BUILD = {
  // A big golden crescent moon sitting on a fluffy cloud, sparkles round it.
  moonCloud(v, glow, t) {
    const rnd = seededFrom(t.id);
    const { x, z } = t;
    const into = intoOf(t);
    cloudHeap(v, x, 0, z, 1.4, rnd);
    // the crescent stands up facing the track (in the y-z plane), its opening turned up and out
    const cy = 19, R = 9;
    for (let a = 0.35 * Math.PI; a <= 1.68 * Math.PI; a += 0.07) {
      const k = (a - 0.35 * Math.PI) / (1.33 * Math.PI);
      const th = 0.6 + 3.2 * Math.sin(k * Math.PI);
      const dz = Math.cos(a + 0.5) * R, dy = Math.sin(a + 0.5) * R;
      glow.box(x, cy + dy - th / 2, z + dz * into, 2.4, th, th, MOON);
      glow.box(x + into * 1.25, cy + dy - th * 0.3, z + dz * into, 0.3, th * 0.55, th * 0.55, MOON_LIGHT);
    }
    for (let i = 0; i < 7; i++) {
      const sx = x + (rnd() - 0.5) * 6, sy = 10 + rnd() * 20, sz = z + (rnd() - 0.5) * 24;
      const s = 0.6 + rnd() * 0.9;
      glow.box(sx, sy, sz, s, s, s, STARS[i % STARS.length], { rx: 0.785, ry: 0.785 });
    }
  },

  // A ringed planet on the wall: a dark disc with a glowing rim, a tilted golden ring round it.
  wallSaturn(v, glow, t) {
    const y = t.lift || 44, { z } = t;
    const back = wallDraw(v, t, 0.25), rim = wallDraw(glow, t, 0.35), front = wallDraw(glow, t, 0.75, 0.6);
    back.disc(y, z, 7, '#1c2050');
    rim.ring(y, z, 7, 0.9, '#ffe9a8');
    rim.ring(y, z, 5.6, 0.5, '#f2c45a', 0.2, 1.4);
    // the ring: an ellipse turned a little, its back half hidden behind the planet
    const A = 13, B = 3.4, tilt = 0.32;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const ez = Math.cos(a) * A, ey = Math.sin(a) * B;
      const rz = ez * Math.cos(tilt) - ey * Math.sin(tilt), ry = ez * Math.sin(tilt) + ey * Math.cos(tilt);
      const behind = Math.sin(a) > 0 && Math.hypot(rz, ry) < 7.2;
      if (behind) continue;
      front.dot(y + ry - 0.5, z + rz, 1.1, i % 4 ? '#f2c45a' : '#fff0c0', -a);
    }
  },

  // A star with a little ring round it, high on the wall.
  wallStar(v, glow, t) {
    const y = t.lift || 60, { z } = t;
    const g = wallDraw(glow, t, 0.4, 0.6), back = wallDraw(v, t, 0.2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.bar(y + Math.cos(a) * 1.8 - 1.8, z + Math.sin(a) * 1.8, 3.8, 1.6, -a, '#fff4c8');
      back.bar(y + Math.cos(a) * 1.8 - 2.2, z + Math.sin(a) * 1.8, 4.8, 2.2, -a, '#d8a84a');
    }
    g.dot(y - 1.2, z, 2.6, '#ffffff', 0.785);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      if (Math.sin(a) > 0.2 && Math.abs(Math.cos(a)) < 0.5) continue; // behind the star
      const ez = Math.cos(a) * 7, ey = Math.sin(a) * 1.8;
      g.dot(y + ez * 0.25 + ey - 0.4, z + ez, 0.7, '#f2c45a', -a);
    }
  },

  // A swirly lavender cloud on the wall, a spiral drawn on it.
  wallSwirl(v, glow, t) {
    const rnd = seededFrom(t.id);
    const y = t.lift || 26, { z } = t;
    const body = wallDraw(v, t, 0.3);
    for (const [dy, dz, r] of [[0, 0, 6], [2.5, -5.5, 4.4], [1.6, 6, 4.6], [-2.4, 3, 4], [-2, -4, 3.8], [4.4, 1, 4]]) body.disc(y + dy, z + dz, r, pickOf(rnd)(['#b8a6ec', '#a996e2', '#c4b4f2']));
    const line = wallDraw(v, t, 0.65, 0.4);
    for (let k = 0; k < 60; k++) {
      const a = k * 0.2, r = 0.5 + k * 0.085;
      line.dot(y + Math.sin(a) * r, z + Math.cos(a) * r, 0.8, '#7d6ac4');
    }
    const shine = wallDraw(glow, t, 0.6, 0.3);
    shine.strip(y - 5.6, z - 6, z + 7, 0.6, '#9ee8ff');
  },

  // A comet streaking down the wall: a glowing white head and a long tail from orange to pink.
  wallComet(v, glow, t) {
    const y = t.lift || 68, { z } = t;
    const g = wallDraw(glow, t, 0.4, 0.6);
    const dir = intoOf(t) > 0 ? 1 : -1;
    const TAIL = ['#ffd06a', '#ffa04a', '#ff7a5a', '#ff6a8a', '#e85ab0'];
    for (let i = 0; i < 22; i++) {
      const k = i / 22;
      const s = 3.2 * (1 - k * 0.8);
      g.dot(y + i * 0.9, z - dir * i * 0.75, s, TAIL[Math.floor(k * TAIL.length)], 0.65 * dir);
    }
    g.dot(y - 1.2, z + dir * 1.2, 3.6, '#ffffff', 0.785);
    // a little puff of dust where it goes
    const puff = wallDraw(v, t, 0.3);
    puff.disc(y - 4, z + dir * 4, 2.4, '#e8c8a8');
  },

  // Twinkling stars scattered over a stretch of wall.
  starField(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const g = wallDraw(glow, t, 0.3, 0.4);
    for (let i = 0; i < 16; i++) {
      const s = 0.5 + rnd() * 0.9;
      g.dot(8 + rnd() * 70, t.z + (rnd() - 0.5) * 80, s, pick(STARS), 0.785);
    }
    for (let i = 0; i < 3; i++) {
      const y = 15 + rnd() * 60, z = t.z + (rnd() - 0.5) * 70;
      g.strip(y, z - 1.6, z + 1.6, 0.35, '#ffffff');
      g.dot(y - 1.4, z, 0.35, '#ffffff');
      glow.box(t.x + intoOf(t) * 0.3, y - 1.5, z, 0.4, 3.4, 0.35, '#ffffff');
    }
  },

  // A small cloud resting on the floor by the wall.
  dreamCloud(v, glow, t) {
    const rnd = seededFrom(t.id);
    cloudHeap(v, t.x, 0, t.z, 0.8, rnd);
    glow.box(t.x, 5.4, t.z, 1, 1, 1, '#fff4c8', { rx: 0.785, ry: 0.785 });
  },

  // ---------------------------------------------------------------- stage 8: cyber city
  // A metro station built into the wall: a white bay with glowing cyan edges, a platform, a train
  // waiting inside (rounded ends with round gold-rimmed doors), ticket gates in front.
  metroStation(v, glow, t) {
    const into = intoOf(t), { z } = t;
    const wx = t.x - into * 0.5; // the wall face
    const at = (d) => wx + into * d;
    const L = 46;
    v.box(at(0.3), 0, z, 0.6, 18, L + 6, '#1c2450');                       // the dark back
    v.box(at(4), 15, z, 8, 2.2, L + 6, '#e8eef8');                          // the roof
    glow.box(at(8.1), 15.2, z, 0.3, 0.6, L + 6, '#5ff0ff');
    glow.box(at(4), 14.8, z, 7.6, 0.25, L + 4, '#9af8ff');
    for (const s of [-1, 1]) {
      v.box(at(4), 0, z + s * (L / 2 + 2), 8, 15, 2, '#e8eef8');            // its sides
      glow.box(at(8.1), 0, z + s * (L / 2 + 2), 0.3, 15, 0.6, '#5ff0ff');
    }
    v.box(at(4), 0, z, 8, 1.2, L + 2, '#cfd8ea');                           // the platform
    glow.box(at(8.1), 1.2, z, 0.3, 0.2, L + 2, '#ffd84a');                  // the yellow line along its edge
    // the train
    const tx = at(3.2);
    v.box(tx, 2, z, 4.6, 8.4, L - 8, '#f4f7fc');
    v.box(tx + into * 2.31, 6, z, 0.1, 2.4, L - 12, '#22304a');             // the windows
    glow.box(tx + into * 2.33, 4.6, z, 0.1, 0.35, L - 10, '#ffd84a');
    for (const s of [-1, 1]) {
      const ez = z + s * (L / 2 - 4);
      for (const [dy, w] of [[2.4, 3.4], [3.4, 4.4], [8.4, 3.4]]) v.box(tx, dy, ez + s * 0.6, 4.4, dy === 3.4 ? 5 : 2, w, '#f4f7fc');
      // a round door: dark, a gold rim
      const door = { x: tx + into * 2.4, flip: into < 0 };
      const d = wallDraw(v, door, 0, 0.2);
      d.disc(6, ez - s * 2.4, 2.2, '#2a3450');
      wallDraw(glow, door, 0.15, 0.2).ring(6, ez - s * 2.4, 2.2, 0.45, '#ffcf5a');
    }
    // ticket gates in front of it
    for (const dz of [-4, 4]) {
      v.box(at(11), 0, z + L / 2 + 8 + dz, 1.4, 4, 1.4, '#eef2fa');
      glow.box(at(11) + into * 0.75, 2.8, z + L / 2 + 8 + dz, 0.1, 0.8, 1, '#5ff0ff');
    }
  },

  // A neon sign on the wall: a dark board edged in neon, with glowing letter shapes on it.
  neonSign(v, glow, t) {
    const y = t.lift || 46, { z } = t;
    const kind = t.kind || 0;
    const COLORS = ['#5ff0ff', '#ff5ad8', '#b46aff', '#5ff0ff', '#ffd84a'];
    const c = COLORS[kind % COLORS.length];
    const back = wallDraw(v, t, 0.3, 0.6), neon = wallDraw(glow, t, 0.7, 0.4);
    if (kind === 3) {
      back.disc(y, z, 6, '#141a3a');
      neon.ring(y, z, 6, 0.6, c);
    } else if (kind === 2) {
      back.strip(y - 8, z - 2.4, z + 2.4, 18, '#141a3a');
      neon.strip(y - 8, z - 2.6, z - 2.2, 18, c);
      neon.strip(y - 8, z + 2.2, z + 2.6, 18, c);
      for (let i = 0; i < 4; i++) neon.strip(y - 6 + i * 4, z - 1.2, z + 1.2, 1.6, '#ffffff');
      return;
    } else {
      back.strip(y - 3.5, z - 9, z + 9, 7, '#141a3a');
      for (const dy of [-3.8, 3.2]) neon.strip(y + dy, z - 9.4, z + 9.4, 0.6, c);
      for (const dz of [-9.2, 9.2]) neon.strip(y - 3.6, z + dz - 0.3, z + dz + 0.3, 7.4, c);
    }
    // the letters: little glowing blocks (strokes of a word)
    const g = wallDraw(glow, t, 0.75, 0.3);
    const n = kind === 3 ? 3 : 4, w = kind === 3 ? 2.2 : 3;
    for (let i = 0; i < n; i++) {
      const lz = z + (i - (n - 1) / 2) * (w + 1.2);
      g.strip(y - 2, lz - w / 2, lz - w / 2 + 0.5, 4, '#ffffff');
      g.strip(y + 1.5, lz - w / 2, lz + w / 2, 0.5, '#ffffff');
      if (i % 2) g.strip(y - 2, lz + w / 2 - 0.5, lz + w / 2, 4, '#ffffff');
      else g.strip(y - 2, lz - w / 2, lz + w / 2, 0.5, '#ffffff');
    }
    // the bracket holding it out from the wall
    v.box(t.x + intoOf(t) * 0.2, y - 4.4, z, 0.6, 0.6, 3, '#3a4060');
  },

  // Glowing circuit lines running over the wall: straight runs that turn corners, dots at the ends.
  wallCircuit(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const g = wallDraw(glow, t, 0.25, 0.3);
    for (let k = 0; k < 4; k++) {
      let y = 4 + rnd() * 50, z = t.z + (rnd() - 0.5) * 50;
      const c = pick(['#5ff0ff', '#5ff0ff', '#ff5ad8', '#ffd84a']);
      g.dot(y - 0.6, z, 1.2, c);
      for (let s = 0; s < 5; s++) {
        const len = 4 + rnd() * 10;
        if (s % 2 === 0) { const d = rnd() < 0.5 ? -1 : 1; g.strip(y, Math.min(z, z + d * len), Math.max(z, z + d * len), 0.35, c); z += d * len; }
        else { const d = rnd() < 0.5 ? -1 : 1; const ny = Math.max(2, Math.min(70, y + d * len)); g.strip(Math.min(y, ny), z - 0.175, z + 0.175, Math.abs(ny - y) + 0.35, c); y = ny; }
      }
      g.dot(y - 0.6, z, 1.2, c);
    }
  },

  // A pink food stall: a counter with steamer baskets on it, a striped awning, a glowing sign and
  // strings of little lights.
  steamStall(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    v.box(x, 0, z, 5, 4.4, 14, '#f08ab0');
    v.box(x, 4.4, z, 5.6, 0.5, 14.6, '#ffffff');
    glow.box(x + into * 2.55, 1, z, 0.2, 0.4, 13, '#ff9ad8');
    for (const dz of [-4, 0, 4]) for (let k = 0; k < 3; k++) v.box(x, 4.9 + k * 0.9, z + dz, 2.6, 0.8, 2.6, k % 2 ? '#c89a5a' : '#d8aa6a');
    glow.box(x, 7.8, z, 1.2, 1.6, 0.4, '#ffffff'); // steam
    for (const s of [-1, 1]) v.box(x - into * 2, 0, z + s * 7, 0.7, 14, 0.7, '#d8d8e8');
    for (let i = 0; i < 7; i++) v.box(x + into * 0.5, 11, z - 6 + i * 2, 7, 0.6, 2, i % 2 ? '#ffffff' : '#ff6aa8', { rz: into * -0.25 });
    v.box(x - into * 2, 14, z, 0.6, 3.4, 10, '#ff6aa8');
    glow.box(x - into * 1.65, 14.6, z, 0.2, 2.2, 8.4, '#ffe0f0');
    for (let i = 0; i < 9; i++) glow.box(x + into * 3.2, 12.8 + Math.sin((i / 8) * Math.PI) * -0.8, z - 7 + i * 1.75, 0.5, 0.5, 0.5, ['#ff5ad8', '#ffd84a', '#5ff0ff'][i % 3]);
  },

  // Two arcade machines side by side, pink and cyan, their screens and buttons glowing.
  arcade(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    for (const [dz, c] of [[-2.2, '#ff5aa8'], [2.2, '#3ac8e8']]) {
      v.box(x, 0, z + dz, 3.6, 8, 3.4, c);
      v.box(x + into * 0.6, 4.2, z + dz, 2.6, 3.4, 3, '#1a1a2a', { rz: into * 0.15 });
      glow.box(x + into * 1.95, 4.7, z + dz, 0.1, 2.4, 2.4, dz < 0 ? '#7ff4ff' : '#ff9ae8');
      v.box(x + into * 2.1, 3.4, z + dz, 1.4, 0.4, 3, '#2a2a3a');
      glow.box(x + into * 2.3, 3.8, z + dz - 0.6, 0.4, 0.3, 0.4, '#ffd84a');
      glow.box(x + into * 2.3, 3.8, z + dz + 0.6, 0.4, 0.3, 0.4, '#ff5a5a');
      glow.box(x, 8, z + dz, 3.6, 0.4, 3.4, c === '#ff5aa8' ? '#ffb0e0' : '#a8f4ff');
    }
  },

  // A tall server rack: dark, rows of little lights, a glowing top edge.
  serverRack(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const into = intoOf(t), { x, z } = t;
    for (const dz of [-2.4, 2.4]) {
      v.box(x, 0, z + dz, 4, 15, 4.4, '#1a2040');
      for (let row = 0; row < 9; row++) {
        v.box(x + into * 2.02, 1.2 + row * 1.5, z + dz, 0.05, 1.1, 3.8, '#262e58');
        for (let k = 0; k < 4; k++) if (rnd() < 0.7) glow.box(x + into * 2.06, 1.6 + row * 1.5, z + dz - 1.4 + k * 0.6, 0.05, 0.3, 0.3, pick(['#5aff8a', '#5ff0ff', '#ff5ad8', '#ffd84a']));
      }
      glow.box(x, 15, z + dz, 4.1, 0.3, 4.5, '#5ff0ff');
    }
  },

  // A giant PC: a tall case with a glass side towards the track (its three fans spin, see
  // addLateStageFx), glowing edges in pink and cyan, and a big monitor beside it showing a circuit.
  pcTower(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    v.box(x, 0, z, 8, 19, 11, '#e8ecf6');
    v.box(x + into * 4.01, 1, z, 0.1, 17, 9.6, '#141a32');                 // the glass side
    for (const [dy, dz, h, w] of [[0.6, 0, 0.5, 10.6], [18, 0, 0.5, 10.6]]) glow.box(x + into * 4.06, dy, z + dz, 0.1, h, w, '#ff5ad8');
    for (const s of [-1, 1]) glow.box(x + into * 4.06, 0.6, z + s * 5.1, 0.1, 17.9, 0.4, '#5ff0ff');
    for (const fy of PC_FANS) {
      wallDraw(glow, { x: x + into * 4.1, flip: into < 0 }, 0, 0.12).ring(fy, z - 2, 2.4, 0.45, '#9af8ff');
      v.box(x + into * 4.06, fy - 0.4, z - 2, 0.1, 0.8, 0.8, '#3a4060');
    }
    v.box(x + into * 4.06, 3, z + 3, 0.2, 6, 2.6, '#2a3458');               // the graphics card and parts
    glow.box(x + into * 4.12, 5, z + 3, 0.1, 0.4, 2.2, '#5aff8a');
    v.box(x + into * 4.06, 11, z + 3, 0.3, 4, 3, '#3a4468');
    // the monitor on its stand
    const mz = z + 11;
    v.box(x, 0, mz, 3, 0.6, 4, '#2a2e3e');
    v.box(x, 0.6, mz, 0.8, 6, 0.8, '#2a2e3e');
    v.box(x, 6, mz, 1.2, 8, 13, '#1a1e2e');
    glow.box(x + into * 0.62, 6.6, mz, 0.1, 6.8, 11.8, '#10304a');
    for (let i = 0; i < 6; i++) glow.box(x + into * 0.68, 7.4 + i, mz - 4 + (i % 3) * 2, 0.1, 0.2, 5 - (i % 3), i % 2 ? '#5ff0ff' : '#ff5ad8');
  },

  // The trojan horse: a big wooden horse on a wheeled platform, a hidden door in its belly and green
  // glowing virus lines running over it.
  trojanHorse(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    const WOOD = ['#b07a4a', '#a06c40', '#bc865a'], DARK = '#6a4426', CODE = '#4aff8a';
    v.box(x, 1.6, z, 9, 1.6, 22, DARK);                                    // the platform
    for (const s of [-1, 1]) for (const dz of [-8, 8]) {
      v.box(x + s * 4.8, 0.2, z + dz, 1.2, 3, 3, '#2a2a30', { rx: 0.785 });
      glow.box(x + s * 5.45, 1.3, z + dz, 0.2, 0.9, 0.9, CODE);
    }
    for (const s of [-1, 1]) for (const dz of [-7, 7]) v.box(x + s * 2, 3.2, z + dz, 2, 7, 2, WOOD[2]); // legs
    v.box(x, 10, z, 6.4, 6, 18, WOOD[0]);                                  // the body
    v.box(x, 9.6, z, 5.8, 0.6, 16, WOOD[1]);
    for (let i = -3; i <= 3; i++) v.box(x, 10, z + i * 2.6, 6.6, 6, 0.3, DARK); // the planks
    v.box(x, 13, z + 9.5, 4.4, 9, 4.4, WOOD[0], { rx: 0.45 });             // the neck
    v.box(x, 19.2, z + 12, 4.6, 4.4, 8, WOOD[2]);                          // the head
    v.box(x, 18.4, z + 15.2, 4, 3, 3, WOOD[1]);                            // the muzzle
    for (const s of [-1, 1]) {
      v.box(x + s * 1.4, 23.4, z + 10.4, 1, 2.4, 1, WOOD[1]);              // the ears
      glow.box(x + s * 2.35, 20.6, z + 13.4, 0.2, 1, 1, CODE);              // the eyes
    }
    for (let i = 0; i < 6; i++) v.box(x, 16 + i * 1.4, z + 8.6 + i * 0.6, 1.4, 1.8, 2, DARK); // the mane
    v.box(x, 9, z - 10.4, 1.6, 6, 1.6, DARK, { rx: -0.5 });                // the tail
    // the door in its belly and the virus lines
    v.box(x + into * 3.22, 10.4, z - 1, 0.1, 4, 5, DARK);
    glow.box(x + into * 3.26, 10.4, z - 1, 0.1, 0.3, 5.2, CODE);
    glow.box(x + into * 3.26, 14.2, z - 1, 0.1, 0.3, 5.2, CODE);
    for (const [y0, z0, len] of [[12, -8, 6], [14.5, 3, 5], [11.2, 4, 3.6]]) {
      glow.box(x + into * 3.26, y0, z + z0 + len / 2, 0.1, 0.3, len, CODE);
      glow.box(x + into * 3.26, y0, z + z0 + len, 0.1, 1.6, 0.3, CODE);
      glow.box(x + into * 3.26, y0 + 1.3, z + z0 + len, 0.1, 0.6, 0.6, CODE);
    }
    glow.box(x + into * 2.33, 19.8, z + 12, 0.1, 0.3, 6, CODE);
  },

  // A titan built from cardboard boxes: crate legs and arms, a big crate body with a glowing core,
  // a crate head with a glowing visor, taped seams.
  boxTitan(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    const BOX = ['#c8965a', '#b8864a', '#d4a46a'], TAPE = '#e8d4a4', EYE = '#5ff0ff';
    const crate = (cx, cy, cz, w, h, d, c, ry = 0) => {
      v.box(cx, cy, cz, w, h, d, c, { ry });
      v.box(cx, cy + h - 0.02, cz, w * 0.25, 0.1, d + 0.04, TAPE, { ry });
      v.box(cx, cy + h * 0.5 - 0.3, cz, w + 0.04, 0.6, d * 0.2, TAPE, { ry });
    };
    for (const s of [-1, 1]) {
      crate(x, 0, z + s * 3.4, 4.6, 5, 4.6, BOX[0]);
      crate(x, 5, z + s * 3.4, 4, 5, 4, BOX[1]);
      crate(x, 10, z + s * 3.4, 4.4, 4.4, 4.4, BOX[2]);
    }
    crate(x, 14.4, z, 9, 10, 12, BOX[0]);                                  // the body
    glow.box(x + into * 4.52, 18, z, 0.1, 3, 3, EYE, { rx: 0.785 });       // the core
    glow.box(x + into * 4.55, 18.8, z, 0.1, 1.4, 1.4, '#ffffff', { rx: 0.785 });
    for (const s of [-1, 1]) {
      crate(x, 22, z + s * 7.6, 5.4, 4.4, 5.4, BOX[2]);                    // shoulders
      crate(x + into * 1, 16.6, z + s * 8.2, 3.6, 5.4, 3.6, BOX[1]);       // arms
      crate(x + into * 2, 12, z + s * 8.4, 4.2, 4.6, 4.2, BOX[0]);         // fists
    }
    crate(x, 24.4, z, 6.6, 6, 6.6, BOX[1]);                                // the head
    v.box(x + into * 3.32, 26.4, z, 0.1, 2, 5, '#1a1e2e');
    glow.box(x + into * 3.36, 26.9, z, 0.1, 1, 4.4, EYE);
    v.box(x, 30.4, z, 0.6, 3, 0.6, '#5a5e6e');
    glow.box(x, 33.4, z, 1.2, 1.2, 1.2, '#ff5a5a');
  },

  // A little robot: a white body, a screen face with glowing eyes, an antenna, arms, treads.
  robot(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    for (const s of [-1, 1]) v.box(x, 0, z + s * 1.4, 3, 1.4, 1.2, '#3a3e4e');
    v.box(x, 1.4, z, 3.2, 4, 3.8, '#e8eef8');
    glow.box(x + into * 1.62, 2.8, z, 0.1, 1.4, 1.6, '#5ff0ff');
    v.box(x, 5.4, z, 3.4, 3, 3.6, '#f4f7fc');
    v.box(x + into * 1.72, 5.8, z, 0.1, 2.2, 2.8, '#1a2040');
    for (const s of [-1, 1]) glow.box(x + into * 1.76, 6.6, z + s * 0.7, 0.1, 0.7, 0.6, '#5ff0ff');
    glow.box(x + into * 1.76, 6.0, z, 0.1, 0.2, 1, '#5ff0ff');
    for (const s of [-1, 1]) {
      v.box(x, 3.6, z + s * 2.3, 1, 1, 0.8, '#c8d0e0');
      v.box(x + into * 0.6, 2, z + s * 2.6, 1, 2.2, 0.9, '#e8eef8', { rz: into * 0.3 });
    }
    v.box(x, 8.4, z, 0.3, 1.6, 0.3, '#8a90a0');
    glow.box(x, 10, z, 0.7, 0.7, 0.7, '#ff5ad8');
  },

  // A hologram stand: a pedestal with a glowing ring, a purple diamond and little cubes floating over it.
  holoPedestal(v, glow, t) {
    const { x, z } = t;
    v.box(x, 0, z, 4, 3.2, 4, '#d8def0');
    v.box(x, 3.2, z, 4.6, 0.5, 4.6, '#eef2fa');
    glow.box(x, 3.7, z, 3.6, 0.15, 3.6, '#c86aff');
    glow.box(x, 6.6, z, 2.4, 2.4, 2.4, '#c86aff', { rx: 0.785, rz: 0.615 });
    glow.box(x, 7.2, z, 1.2, 1.2, 1.2, '#f0d0ff', { rx: 0.785, rz: 0.615 });
    for (const [dx, dy, dz] of [[1.8, 9, 1.4], [-1.6, 10, -1], [0.6, 11, -1.8]]) glow.box(x + dx, dy, z + dz, 0.6, 0.6, 0.6, '#5ff0ff', { ry: 0.5 });
  },

  // A tall city building's front on the wall: dark glass with rows of lit windows, neon stripes up
  // its edges and a vertical neon sign.
  towerFacade(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const { z } = t;
    const W = t.w || 34, H = t.h || 70;
    const face = wallDraw(v, t, 0.4, 0.8), lit = wallDraw(glow, t, 0.9, 0.3);
    face.strip(0, z - W / 2, z + W / 2, H, '#141a3e');
    for (let y = 6; y < H - 4; y += 4) {
      for (let k = 0; k < Math.floor((W - 4) / 3.4); k++) {
        const wz = z - W / 2 + 3 + k * 3.4;
        if (rnd() < 0.62) lit.strip(y, wz, wz + 2.2, 2, pick(['#5ff0ff', '#9af8ff', '#ffd84a', '#ff9ae8', '#c8a0ff']));
      }
    }
    for (const s2 of [-1, 1]) lit.strip(0, z + s2 * W / 2 - 0.4, z + s2 * W / 2 + 0.4, H, s2 < 0 ? '#ff5ad8' : '#5ff0ff');
    lit.strip(H - 0.6, z - W / 2, z + W / 2, 0.6, '#5ff0ff');
    // the vertical sign standing out from it
    const sz = z + W / 2 - 5;
    const sign = wallDraw(v, t, 2.2, 1.2), neon = wallDraw(glow, t, 2.9, 0.3);
    sign.strip(H * 0.35, sz - 2.4, sz + 2.4, 24, '#1a1030');
    neon.strip(H * 0.35, sz - 2.6, sz - 2.2, 24, '#ff5ad8');
    neon.strip(H * 0.35, sz + 2.2, sz + 2.6, 24, '#ff5ad8');
    for (let i = 0; i < 5; i++) neon.strip(H * 0.35 + 2 + i * 4.4, sz - 1.4, sz + 1.4, 2.4, '#ffffff');
    // a door and an awning at the bottom
    face.strip(0, z - 4, z + 4, 9, '#0c1028');
    lit.strip(9, z - 6, z + 6, 0.6, '#5ff0ff');
  },

  // (t.dojo: the same front as a ninja dojo, in dark wood with red trim and grey roofs)
  // A tea house's front on the wall: pale plaster, red pillars, two teal roofs stepping out, lattice
  // windows, a round window, a door with a blue curtain and two red lanterns glowing by it.
  teaHouse(v, glow, t) {
    const into = intoOf(t), { z } = t;
    const C = t.dojo ? DOJO : TEA_HOUSE;
    const W = t.w || 48;
    const face = wallDraw(v, t, 0.4, 0.8);
    face.strip(0, z - W / 2, z + W / 2, 38, C.plaster);
    const wx = t.x - into * 0.5;
    for (let k = 0; k <= 4; k++) v.box(wx + into * 1.2, 0, z - W / 2 + (k * W) / 4, 1.6, 34, 1.6, '#c8323a');
    for (const [y, out] of [[16, 7], [34, 8]]) {
      for (let r = 0; r < 4; r++) v.box(wx + into * (out / 2 - r * 0.9), y + r * 0.9, z, out - r * 1.8, 0.9, W + 6 - r * 2, r % 2 ? C.roof[0] : C.roof[1]);
      v.box(wx + into * (out - 0.2), y - 0.4, z, 0.8, 0.7, W + 6.4, C.trim);
      for (const s2 of [-1, 1]) v.box(wx + into * (out - 0.5), y + 0.4, z + s2 * (W / 2 + 3.4), 1.2, 1.2, 1.6, C.ridge, { rx: s2 * -0.5 });
    }
    v.box(wx + into * 1, 37.6, z, 2.2, 1.4, W + 2, C.ridge);
    // windows upstairs, the door below
    for (const dz of [-W / 3, W / 3]) {
      const win = wallDraw(glow, { x: t.x, flip: t.flip, z }, 0.9, 0.3);
      win.strip(21, z + dz - 5, z + dz + 5, 9, '#f8f0d8');
      const bars = wallDraw(v, { x: t.x, flip: t.flip }, 1.2, 0.3);
      for (let k = 0; k <= 5; k++) bars.strip(21, z + dz - 5 + k * 2 - 0.15, z + dz - 5 + k * 2 + 0.15, 9, '#7a5a3a');
      for (let k = 0; k <= 3; k++) bars.strip(21 + k * 3 - 0.15, z + dz - 5, z + dz + 5, 0.3, '#7a5a3a');
    }
    const rw = wallDraw(glow, t, 0.9, 0.3), rf = wallDraw(v, t, 1.2, 0.5);
    rw.disc(25.5, z, 4, '#cfeef4');
    rf.ring(25.5, z, 4.2, 0.8, '#3a8a8a');
    face.strip(0, z - 4.5, z + 4.5, 11, '#3a2a22');
    const curtain = wallDraw(v, t, 1.0, 0.3);
    for (let k = 0; k < 3; k++) curtain.strip(6.4, z - 4.2 + k * 2.9, z - 4.2 + k * 2.9 + 2.6, 4.4, C.curtain);
    for (const s2 of [-1, 1]) {
      const lx = wx + into * 2.6, lz = z + s2 * 7.5;
      v.box(lx, 13.6, lz, 0.2, 1, 0.2, '#2a2020');
      for (const [dy, w] of [[-1.8, 1.6], [-1, 2.4], [0, 2.6], [1, 2.4], [1.8, 1.6]]) glow.box(lx, 11 + dy, lz, w, 0.9, w, '#ff6a5a');
      v.box(lx, 12.9, lz, 1.4, 0.4, 1.4, '#2a2020');
      v.box(lx, 8.9, lz, 1.4, 0.4, 1.4, '#2a2020');
    }
  },

  // ---------------------------------------------------------------- stage 9: japan town
  // A stone lantern: a base, a post, a box of light with windows, a wide flared roof and a knob.
  stoneLantern(v, glow, t) {
    const { x, z } = t;
    const S = ['#d8dcdc', '#c8cece', '#e2e6e6'];
    v.box(x, 0, z, 4.4, 1, 4.4, S[1]);
    v.box(x, 1, z, 2.8, 0.8, 2.8, S[0]);
    v.box(x, 1.8, z, 1.4, 4.4, 1.4, S[2]);
    v.box(x, 6.2, z, 3.6, 0.8, 3.6, S[1]);
    v.box(x, 7, z, 3, 2.8, 3, S[0]);
    glow.box(x, 7.4, z, 3.06, 1.8, 1.4, '#ffe6a8');
    glow.box(x, 7.4, z, 1.4, 1.8, 3.06, '#ffe6a8');
    v.box(x, 9.8, z, 5.2, 0.7, 5.2, S[1]);
    v.box(x, 10.5, z, 3.6, 0.8, 3.6, S[2]);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) v.box(x + sx * 2.5, 10.1, z + sz * 2.5, 0.8, 0.6, 0.8, S[2]);
    v.box(x, 11.3, z, 1, 1, 1, S[0], { ry: 0.785 });
  },

  // A red arched bridge over the canal (it crosses along x): a wooden deck rising in an arch, red
  // rails on both sides with posts capped in gold.
  redBridge(v, glow, t) {
    const { x, z } = t;
    const SPAN = 30, W = 8, RISE = 5;
    const arc = (u) => Math.sin(Math.PI * u) * RISE;
    const n = 15;
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const x0 = x - SPAN / 2 + u0 * SPAN, x1 = x - SPAN / 2 + u1 * SPAN;
      const y0 = arc(u0), y1 = arc(u1);
      const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
      v.box((x0 + x1) / 2, (y0 + y1) / 2, z, len + 0.1, 0.8, W, i % 2 ? '#d8c4a0' : '#ccb894', { rz: ang });
      for (const s of [-1, 1]) {
        v.box((x0 + x1) / 2, (y0 + y1) / 2 + 3.2, z + s * (W / 2 - 0.3), len + 0.1, 0.5, 0.5, '#d8323a', { rz: ang });
        v.box((x0 + x1) / 2, (y0 + y1) / 2 + 1.7, z + s * (W / 2 - 0.3), len + 0.1, 0.35, 0.35, '#c42a32', { rz: ang });
      }
    }
    v.box(x, -0.2, z, SPAN * 0.9, 0.6, W - 1, '#8a6a4a'); // (under the deck, at the water)
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, px = x - SPAN / 2 + u * SPAN, py = arc(u);
      for (const s of [-1, 1]) {
        v.box(px, py - 0.4, z + s * (W / 2 - 0.3), 0.8, 4.2, 0.8, '#d8323a');
        glow.box(px, py + 3.8, z + s * (W / 2 - 0.3), 0.9, 0.7, 0.9, '#ffd27a');
      }
    }
  },

  // A tea house's walkway roof against the wall: pale posts, a teal tiled roof sloping out from the
  // wall over the walkway, a darker ridge, white trim and little lamps hanging under it.
  pavilion(v, glow, t) {
    const into = intoOf(t), { z } = t;
    const len = t.len || 80;
    const wx = t.x - into * 0.5;
    const at = (d) => wx + into * d;
    for (let dz = -len / 2; dz <= len / 2; dz += 13) {
      v.box(at(8), 0, z + dz, 1.2, 14, 1.2, '#cfe6e6');
      v.box(at(8), 0, z + dz, 1.8, 1, 1.8, '#9ab8b8');
      glow.box(at(8), 11.6, z + dz + 6.5, 1.2, 1.6, 1.2, '#fff0c8');
      v.box(at(8), 13.2, z + dz + 6.5, 0.2, 0.4, 0.2, '#5a4030');
    }
    v.box(at(5), 13.6, z, 10.4, 0.8, len + 4, '#e8f4f4');                   // the beam and ceiling
    for (let k = 0; k < 5; k++) {
      const d = 2 + k * 2.3;
      v.box(at(d), 14.4 + (4 - k) * 0.9, z, 2.6, 0.9, len + 6, k % 2 ? '#4aa8a8' : '#5ab8b8');
    }
    v.box(at(11.6), 14.2, z, 1, 0.6, len + 7, '#ffffff');                    // the white edge
    v.box(at(1.4), 18.8, z, 2.4, 1.2, len + 6, '#2e7a7a');                   // the ridge
    for (const s of [-1, 1]) v.box(at(11.8), 14.6, z + s * (len / 2 + 3.4), 1.4, 1.2, 1.4, '#2e7a7a', { rx: s * -0.5 });
  },

  // A paper lantern hanging from a bracket on the wall: white with red bands, glowing.
  paperLantern(v, glow, t) {
    const into = intoOf(t), y = t.lift || 24, { z } = t;
    const x0 = t.x - into * 0.5;
    v.box(x0 + into * 2, y + 4, z, 4, 0.6, 0.6, '#4a3424');
    v.box(x0 + into * 0.4, y + 2, z, 0.6, 3, 0.6, '#4a3424', { rz: into * 0.6 });
    const lx = x0 + into * 3.6;
    v.box(lx, y + 3, z, 0.2, 1, 0.2, '#2a2020');
    for (const [dy, w] of [[-2.4, 1.8], [-1.6, 2.6], [-0.6, 3], [0.4, 3], [1.4, 2.6], [2.2, 1.8]]) glow.box(lx, y + dy, z, w, 1, w, '#fff0d8');
    v.box(lx, y + 2.9, z, 1.6, 0.4, 1.6, '#c42a32');
    v.box(lx, y - 2.8, z, 1.6, 0.4, 1.6, '#c42a32');
    for (const dy of [-0.9, 1.1]) v.box(lx, y + dy, z, 3.08, 0.3, 3.08, '#d8323a');
    v.box(lx, y - 4, z, 0.3, 1.2, 0.3, '#d8323a');
  },

  // A round window in the wall: a dark teal frame, a lattice inside, pale blue glass.
  roundWindow(v, glow, t) {
    const y = t.lift || 22, { z } = t;
    const glass = wallDraw(glow, t, 0.2, 0.3), frame = wallDraw(v, t, 0.4, 0.6);
    glass.disc(y, z, 5, '#cfeef4');
    frame.ring(y, z, 5.2, 0.9, '#3a8a8a');
    frame.strip(y - 0.25, z - 5, z + 5, 0.5, '#3a8a8a');
    frame.strip(y - 5, z - 0.25, z + 0.25, 10, '#3a8a8a');
    for (const d of [-2.5, 2.5]) {
      frame.strip(y + d - 0.15, z - 4.3, z + 4.3, 0.3, '#4a9a9a');
      frame.strip(y - 4.3, z + d - 0.15, z + d + 0.15, 8.6, '#4a9a9a');
    }
  },

  // A square lattice window: a wooden frame and a grid of thin bars over pale paper.
  latticeWindow(v, glow, t) {
    const y = t.lift || 14, { z } = t;
    const paper = wallDraw(glow, t, 0.2, 0.3), frame = wallDraw(v, t, 0.4, 0.6);
    paper.strip(y, z - 6, z + 6, 12, '#f4f0e0');
    for (const d of [-6.3, 6]) frame.strip(y + d, z - 6.6, z + 6.6, 0.8, '#7a5a3a');
    for (const d of [-6.3, 6.3]) frame.strip(y - 0.3, z + d - 0.4, z + d + 0.4, 13, '#7a5a3a');
    for (let k = 1; k < 6; k++) {
      frame.strip(y + k * 2 - 0.15, z - 6, z + 6, 0.3, '#8a6a4a');
      frame.strip(y, z - 6 + k * 2 - 0.15, z - 6 + k * 2 + 0.15, 12, '#8a6a4a');
    }
  },

  // A small blossom tree on the walkway: a bent trunk and clouds of pink flowers.
  blossomTree(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const into = intoOf(t), { x, z } = t;
    let px = x, py = 0;
    for (let i = 0; i < 6; i++) {
      const lean = into * (i < 3 ? 0.35 : -0.15);
      v.box(px, py, z, 1.4 - i * 0.12, 2.6, 1.4 - i * 0.12, i % 2 ? '#5a3a2a' : '#6a4632', { rz: -lean });
      px += lean * 1.4;
      py += 2.4;
    }
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 4.4;
      v.box(px + Math.cos(a) * r, py - 1 + rnd() * 3.4, z + Math.sin(a) * r, 2.4 + rnd() * 1.4, 1.6 + rnd(), 2.4 + rnd() * 1.4, pick(['#ffb8d8', '#ff9ac8', '#ffd0e4', '#ffc4dc']), { ry: rnd() * 3 });
    }
  },

  // ---------------------------------------------------------------- stage 10: ninja dojo
  // A ninja crest on the wall: a red circle in a black ring with a white throwing star in it.
  wallEmblem(v, glow, t) {
    const y = t.lift || 40, { z } = t;
    const back = wallDraw(v, t, 0.3, 0.6), mid = wallDraw(v, t, 0.6, 0.5), top = wallDraw(glow, t, 0.9, 0.4);
    back.disc(y, z, 10, '#1a1416');
    mid.disc(y, z, 8.6, '#c8202a');
    // the throwing star: four straight points (squares turned on their corners, getting smaller
    // towards each tip), pointing up, down and to each side, with a dark hole in the middle
    for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let k = 0; k < 7; k++) {
        const d = 1.2 + k * 0.95, size = 2.6 - k * 0.34;
        top.dot(y + dy * d - size / 2, z + dz * d, size, '#f4f4f8', 0.785);
      }
    }
    top.disc(y, z, 2.2, '#f4f4f8');
    wallDraw(v, t, 1.1, 0.4).disc(y, z, 0.9, '#1a1416');
    // two streamers hanging under it
    for (const s of [-1, 1]) back.strip(y - 17, z + s * 4 - 0.8, z + s * 4 + 0.8, 7, '#c8202a');
  },

  // A bonsai: a low stone pot with a gold rim, a trunk bent out and back, flat pads of leaves at the
  // ends of its branches (leaves fall from it, see addLateStageFx), moss on the soil.
  bonsai(v, glow, t) {
    const rnd = seededFrom(t.id), pick = pickOf(rnd);
    const into = intoOf(t), { x, z } = t;
    v.box(x, 0, z, 9, 2.6, 7, '#3a3438');
    v.box(x, 2.6, z, 9.6, 0.5, 7.6, '#c8a04a');
    v.box(x, 3.1, z, 8.4, 0.4, 6.4, '#4a8a3a');
    const LEAF = ['#3f8a4a', '#4a9a52', '#5aac5a', '#e86a3a', '#4a9a52'];
    let px = x, py = 3.4, pz = z;
    const bends = [[0.5, 0.1], [0.7, -0.2], [0.2, -0.4], [-0.5, -0.1], [-0.6, 0.3], [-0.2, 0.4], [0.4, 0.3]];
    const tips = [];
    bends.forEach(([bx, bz], i) => {
      const w = 2.4 - i * 0.22;
      v.box(px, py, pz, w, 2.6, w, i % 2 ? '#5a3a28' : '#6a4632', { rz: -bx * 0.5 * into, rx: bz * 0.4 });
      px += bx * 1.6 * into;
      pz += bz * 1.2;
      py += 2.2;
      if (i === 2 || i === 4) tips.push([px + into * 3, py - 0.6, pz - 2]);
    });
    tips.push([px, py, pz]);
    for (const [tx, ty, tz] of tips) {
      v.box((px + tx) / 2, ty - 0.6, (pz + tz) / 2, Math.abs(tx - px) + 1, 0.8, 0.8, '#5a3a28');
      for (let k = 0; k < 6; k++) {
        const a = rnd() * Math.PI * 2, r = rnd() * 3;
        v.box(tx + Math.cos(a) * r, ty + rnd() * 0.8, tz + Math.sin(a) * r, 3 + rnd() * 2, 1.2, 3 + rnd() * 2, pick(LEAF), { ry: rnd() * 3 });
      }
      v.box(tx, ty + 1.1, tz, 4.4, 0.8, 4.4, '#6abc5a', { ry: rnd() * 3 });
    }
  },

  // A weapon rack: a dark wooden frame holding three swords across it and two spears upright.
  weaponRack(v, glow, t) {
    const into = intoOf(t), { x, z } = t;
    for (const s of [-1, 1]) {
      v.box(x, 0, z + s * 4.4, 1, 9, 1, '#5a3420');
      v.box(x, 0, z + s * 4.4, 3, 0.8, 1.4, '#4a2a18');
    }
    v.box(x, 8.6, z, 1.2, 0.8, 10.2, '#6a4028');
    for (const dy of [3, 5, 7]) {
      v.box(x + into * 0.7, dy, z - 0.6, 0.5, 0.5, 8.6, '#1a1a20');            // the sheath
      v.box(x + into * 0.7, dy - 0.3, z + 3.9, 0.6, 1.1, 0.3, '#d8a840');       // the guard
      v.box(x + into * 0.7, dy, z + 5, 0.4, 0.45, 2, '#c8202a');                // the hilt
    }
    for (const dz of [-2.6, 2.6]) {
      v.box(x - into * 0.8, 0, z + dz, 0.3, 13, 0.3, '#7a5030');
      v.box(x - into * 0.8, 13, z + dz, 0.5, 1.8, 0.5, '#c8ccd4', { rx: 0.785 });
      v.box(x - into * 0.8, 12.4, z + dz, 0.7, 0.4, 0.7, '#c8202a');
    }
  },

  // A training dummy: a post wrapped in straw with rope bands, two arms sticking out.
  trainingDummy(v, glow, t) {
    const { x, z } = t;
    v.box(x, 0, z, 3, 0.8, 3, '#5a3a24');
    v.box(x, 0.8, z, 1.2, 4, 1.2, '#6a4428');
    for (let i = 0; i < 4; i++) v.box(x, 4.8 + i * 1.4, z, 2.6, 1.4, 2.6, i % 2 ? '#d8b878' : '#e4c888', { ry: i * 0.3 });
    for (const dy of [5.8, 8.6]) v.box(x, dy, z, 2.7, 0.3, 2.7, '#8a5a30');
    for (const s of [-1, 1]) v.box(x, 8, z + s * 2.6, 0.7, 0.7, 3, '#6a4428');
    v.box(x, 10.4, z, 2, 2, 2, '#e4c888');
    v.box(x, 11, z, 2.1, 0.5, 2.1, '#c8202a');
  },

  // A bamboo fence along the wall: tall poles side by side, tied with dark rope.
  fenceRun(v, glow, t) {
    const into = intoOf(t), { z } = t;
    const len = t.len || 100, x = t.x - into * 0.2;
    for (let dz = -len / 2; dz <= len / 2; dz += 1.1) {
      const h = 9 + Math.sin(dz * 1.7) * 0.6;
      v.box(x, 0, z + dz, 1, h, 1, Math.round(dz) % 2 ? '#a8b85a' : '#98a84a');
      v.box(x, h - 0.1, z + dz, 1.06, 0.2, 1.06, '#c8d47a');
    }
    for (const dy of [3, 6.4]) v.box(x + into * 0.55, dy, z, 0.3, 0.5, len + 1, '#3a2a1a');
  },
};

// The PC tower's fans: their heights (the fans themselves spin in addLateStageFx).
const PC_FANS = [5, 9.6, 14.2];

// Builds a late-stage landmark if this is one; returns false otherwise.
export function addLateLandmark(v, glow, t) {
  const build = LATE_BUILD[t.type];
  if (!build) return false;
  build(v, glow, t);
  return true;
}

// ------------------------------------------------------------------ small things by the walls
export function dreamBit(v, glow, x, z, rnd) {
  if (rnd() < 0.4) return;
  const k = rnd();
  if (k < 0.5) glow.box(x, 0.4, z, 0.8, 0.8, 0.8, pickOf(rnd)(STARS), { rx: 0.785, ry: 0.785 });
  else if (k < 0.8) cloudHeap(v, x, 0, z, 0.3, rnd);
  else v.box(x, 0, z, 2.4, 0.15, 2.4, '#5a6ac0', { ry: rnd() * 3 });
}
export function cyberBit(v, glow, x, z, rnd) {
  if (rnd() < 0.4) return;
  const k = rnd();
  if (k < 0.45) { const len = 4 + rnd() * 8; glow.box(x, 0.04, z, 0.35, 0.06, len, '#5ff0ff'); glow.box(x, 0.04, z + len / 2, 1, 0.08, 1, '#5ff0ff'); }
  else if (k < 0.7) { v.box(x, 0, z, 1.6, 1.6, 1.6, '#3a4468', { ry: rnd() * 3 }); glow.box(x, 1.6, z, 1.2, 0.1, 1.2, '#ff5ad8', { ry: rnd() * 3 }); }
  else v.box(x, 0, z, 2, 0.4, 1.2, '#e8eef8', { ry: rnd() * 3 });
}
// lily pads and koi on the canals
export function japanBit(v, glow, x, z, rnd) {
  if (rnd() < 0.45) return;
  if (rnd() < 0.6) { v.box(x, 0.12, z, 2.4, 0.1, 2.4, '#4aa85a', { ry: rnd() * 3 }); if (rnd() < 0.4) v.box(x + 0.4, 0.2, z, 0.8, 0.5, 0.8, '#ffb8d8'); }
  else { const ry = rnd() * 3; v.box(x, 0.1, z, 0.8, 0.2, 2, '#ff8a3a', { ry }); v.box(x, 0.12, z, 0.82, 0.2, 0.6, '#ffffff', { ry }); }
}
// little round bushes and pebbles along the walls
export function ninjaBit(v, glow, x, z, rnd) {
  if (rnd() < 0.35) return;
  const k = rnd();
  if (k < 0.55) {
    const s = 1 + rnd() * 1.2;
    v.box(x, 0, z, 2.6 * s, 1.6 * s, 2.6 * s, pickOf(rnd)(['#3f8a4a', '#4a9a52', '#367a40']), { ry: rnd() * 3 });
    v.box(x, 1.2 * s, z, 1.8 * s, 1 * s, 1.8 * s, '#5aac5a', { ry: rnd() * 3 });
  } else if (k < 0.85) {
    for (let i = 0; i < 3; i++) v.box(x + (rnd() - 0.5) * 3, 0, z + (rnd() - 0.5) * 3, 0.8 + rnd(), 0.5 + rnd() * 0.5, 0.8 + rnd(), pickOf(rnd)(['#8a8a90', '#a0a0a6', '#76767c']), { ry: rnd() * 3 });
  } else v.box(x, 0, z, 1.4, 0.1, 0.8, '#e86a3a', { ry: rnd() * 3 }); // a fallen leaf
}

// ------------------------------------------------------------------ the canals (stage 9's floor)
export const CANAL = { inner: 116, outer: 140 };
// Water along both walls of every stage with zone.canals: stone kerbs, a pale walkway by the wall.
export function addCanals(v) {
  for (const zone of ZONES.filter((zn) => zn.canals)) {
    const len = zone.maxZ - zone.minZ, cz = (zone.maxZ + zone.minZ) / 2;
    for (const side of [-1, 1]) {
      const mid = side * (CANAL.inner + CANAL.outer) / 2, w = CANAL.outer - CANAL.inner;
      v.box(mid, 0.02, cz, w, 0.06, len, '#5ab8e0');
      for (let z = zone.minZ + 6; z < zone.maxZ - 6; z += 14) v.box(mid + ((z * 7) % 9 - 4) * 1.4, 0.07, z, 5 + (z % 3), 0.02, 0.6, '#a8e4f4');
      for (const ex of [CANAL.inner, CANAL.outer]) v.box(side * ex, 0, cz, 1.6, 0.9, len, '#eef4f4');
      v.box(side * (CANAL.outer + 5), 0.03, cz, 9.6, 0.06, len, '#d4e2e4'); // the walkway
    }
  }
}

// ------------------------------------------------------------------ what moves
// The PC fans spin, mist drifts along the canals, leaves fall from the bonsai trees and the giant
// winged ninja dumpling on the end wall beats its wings. Each part is only drawn near the player.
// Returns update(time, dt, playerZ).
export function addLateStageFx(scene, { wallTop }) {
  const parts = [];

  // the fans: a hub and four blades, turning about the axis out of the glass
  const bladeGeo = new THREE.BoxGeometry(0.15, 0.7, 2);
  const fanMats = ['#9af8ff', '#ff9ae8', '#c8a0ff'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  for (const t of DECOR_TREES.filter((d) => d.type === 'pcTower')) {
    const into = t.flip ? -1 : 1;
    const group = new THREE.Group();
    const fans = PC_FANS.map((fy, i) => {
      const fan = new THREE.Group();
      const g = t.grow || 1;
      fan.position.set(t.x + into * 4.25 * g, fy * g, t.z - 2 * g);
      fan.scale.setScalar(g);
      for (let k = 0; k < 4; k++) {
        const blade = new THREE.Mesh(bladeGeo, fanMats[i % 3]);
        const a = (k / 4) * Math.PI * 2;
        blade.position.set(0, Math.sin(a) * 1.1, Math.cos(a) * 1.1);
        blade.rotation.x = -a;
        blade.rotation.y = 0.4;
        fan.add(blade);
      }
      group.add(fan);
      return fan;
    });
    scene.add(group);
    parts.push({ group, z: t.z, range: 450, update: (time) => { for (const f of fans) f.rotation.x = time * 9; } });
  }

  // the mist: soft white puffs drifting slowly along the canals
  const mistMat = new THREE.SpriteMaterial({ map: glowMap(), color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false });
  for (const zone of ZONES.filter((zn) => zn.canals)) {
    const group = new THREE.Group();
    const puffs = [];
    for (const side of [-1, 1]) {
      for (let z = zone.minZ + 6; z < zone.maxZ - 6; z += 11) {
        const s = new THREE.Sprite(mistMat);
        const d = { x: side * (CANAL.inner + Math.random() * (CANAL.outer - CANAL.inner)), y: 1.5 + Math.random() * 5, z, phase: Math.random() * 10, size: 34 + Math.random() * 20 };
        s.scale.set(d.size, d.size * 0.45, 1);
        s.position.set(d.x, d.y, d.z);
        s.userData = d;
        group.add(s);
        puffs.push(s);
      }
    }
    scene.add(group);
    const len = zone.maxZ - zone.minZ;
    parts.push({
      group, z: (zone.maxZ + zone.minZ) / 2, range: len / 2 + 400,
      update: (time) => {
        for (const p of puffs) {
          const d = p.userData;
          p.position.z = zone.minZ + ((d.z - zone.minZ + time * 2.4) % len);
          p.position.y = d.y + Math.sin(time * 0.5 + d.phase) * 0.8;
          p.position.x = d.x + Math.sin(time * 0.3 + d.phase) * 2;
        }
      },
    });
  }

  // falling leaves: each bonsai drops a few leaves that flutter down and start again at the top
  const leafGeo = new THREE.PlaneGeometry(0.9, 0.6);
  const leafMats = ['#5aac5a', '#e86a3a', '#f2a03a', '#4a9a52'].map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
  for (const t of DECOR_TREES.filter((d) => d.type === 'bonsai')) {
    const group = new THREE.Group();
    const leaves = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(leafGeo, leafMats[i % leafMats.length]);
      m.userData = { phase: Math.random(), a: Math.random() * Math.PI * 2, r: 1 + Math.random() * 5, speed: 0.08 + Math.random() * 0.06 };
      group.add(m);
      leaves.push(m);
    }
    scene.add(group);
    const g = t.grow || 1;
    const top = 17 * g;
    parts.push({
      group, z: t.z, range: 380,
      update: (time) => {
        for (const m of leaves) {
          const d = m.userData;
          const k = (time * d.speed + d.phase) % 1;
          m.position.set(t.x + Math.cos(d.a + k * 4) * d.r * g, top * (1 - k), t.z + Math.sin(d.a + k * 4) * d.r * g);
          m.rotation.set(time * 2 + d.phase * 9, time * 1.4, Math.sin(time * 3 + d.a));
        }
      },
    });
  }

  // the giant winged ninja dumpling standing on top of the wall at the end of the track
  const giant = giantNinja();
  giant.group.position.set(0, wallTop, WORLD.northZ - 4);
  giant.group.scale.setScalar(7.5);
  scene.add(giant.group);
  parts.push({ group: giant.group, z: WORLD.northZ, range: 1400, update: (time) => giant.update(time) });

  return (time, dt, playerZ) => {
    for (const p of parts) {
      const near = Math.abs(playerZ - p.z) < p.range;
      p.group.visible = near;
      if (near) p.update(time);
    }
  };
}

// Stage 8's floor: long glowing circuit lines running down it, turning corners, dots where they end.
export function addCircuitFloor(glow) {
  for (const zone of ZONES.filter((zn) => zn.circuits)) {
    const rnd = seededFrom(zone.id);
    for (let k = 0; k < 14; k++) {
      let x = -WORLD.halfX + 12 + rnd() * (WORLD.halfX * 2 - 24);
      let z = zone.maxZ - 10 - rnd() * 60;
      const c = rnd() < 0.75 ? '#5ff0ff' : '#ff8ae8';
      glow.box(x, 0.03, z, 1.2, 0.08, 1.2, c);
      while (z > zone.minZ + 20) {
        const len = 30 + rnd() * 110;
        const nz = Math.max(zone.minZ + 10, z - len);
        glow.box(x, 0.03, (z + nz) / 2, 0.4, 0.06, z - nz, c);
        z = nz;
        const jog = (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 18);
        const nx = Math.max(-WORLD.halfX + 8, Math.min(WORLD.halfX - 8, x + jog));
        glow.box((x + nx) / 2, 0.03, z, Math.abs(nx - x) + 0.4, 0.06, 0.4, c);
        x = nx;
      }
      glow.box(x, 0.03, z, 1.2, 0.08, 1.2, c);
    }
  }
}
