// The treadmill in front of every frame, and the frame's six big corner pillars, both built for the
// frame's level (1..6): the treadmill starts as a plain wooden one and is upgraded 5 times.
//   1  wood          a wooden treadmill with blue-grey iron fittings, a wooden tower at its head with
//                    a shield on it and two lanterns hanging either side
//   2..6 electric    a navy deck in a bright frame, glowing rails and hex studs, tesla pylons along the
//                    sides, a console tower of two glowing coils round a big live screen and a
//                    lightning badge, two lantern posts by the way on, and a dark storm swirling round
//                    it (open at the back, where you step on) throwing lightning in the level's colour:
//                    2 yellow, 3 dark blue, 4 red, 5 green, 6 purple
// Every level is bigger (TREAD_SIZE), its tower and screen taller, with more pylons and coils.
// Built in plot units with the treadmill's middle at the origin, the console at -z.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { beltTexture } from '../util/textures.js';
import { TREADMILL_BELT } from '../../shared/gameData.js';
import { createGlow } from './Effects.js';

const BELT_WIDTH = TREADMILL_BELT.halfX * 2;
const WIDTH = BELT_WIDTH + 1.4; // across the belt (local x)
const LENGTH = 13;              // along the belt (local z); the console is at -z
export const BELT_TOP = 1.23;
export const TREAD_LEVELS = 6;

// main = the frame colour, dark = the deck, accent = the second colour mixed in, glow = the light
// strips, thunder = the lightning and the storm's glow, belt = the belt's tint
export const TREAD_LOOKS = [
  { main: '#e0a860', dark: '#a8743a', accent: '#5a6a8a', glow: '#ffe2a0', thunder: '#ffd06a', belt: '#a07058', name: 'Wooden Treadmill', wood: true },
  { main: '#ffd21f', dark: '#1c2a5a', accent: '#35c8ff', glow: '#6ff0ff', thunder: '#ffe84a', belt: '#8aa8e8', name: 'Volt Treadmill' },
  { main: '#3a62e8', dark: '#121a3e', accent: '#c8d4ff', glow: '#8ab4ff', thunder: '#3a6aff', belt: '#7a8ad8', name: 'Storm Treadmill' },
  { main: '#ff3a2a', dark: '#2a1218', accent: '#ffb02a', glow: '#ff8a3a', thunder: '#ff2a1a', belt: '#e88a7a', name: 'Inferno Treadmill' },
  { main: '#36dc5a', dark: '#0e2e22', accent: '#d8ff4a', glow: '#b8ff5a', thunder: '#2aff6a', belt: '#8ae0a0', name: 'Toxic Treadmill' },
  { main: '#a64aff', dark: '#1a1030', accent: '#ff6ad8', glow: '#ff8ae8', thunder: '#b45aff', belt: '#c8a0ff', name: 'Void Treadmill' },
];
export const lookOf = (level) => TREAD_LOOKS[Math.min(TREAD_LEVELS - 1, Math.max(0, level - 1))];
const STORM_DARK = '#140e1e';

// A seeded random, so a level always looks the same.
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// A hexagon outline lying flat (six thin boxes), like the glowing studs on the electric belt's edges.
function hexRing(g, x, y, z, r, color) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.box(x + Math.cos(a) * r * 0.866, y, z + Math.sin(a) * r * 0.866, 0.14, 0.08, r, color, { ry: -a });
  }
}

// ------------------------------------------------------------------ level 1: the wooden treadmill
function buildWooden(v, g, P) {
  const half = WIDTH / 2, consoleZ = -LENGTH / 2 + 0.8;
  const IRON = P.accent, IRON_DARK = '#3a465e', PLANK = '#7a4a34';
  // two log feet across the ends
  for (const z of [-LENGTH / 2 + 1, LENGTH / 2 - 1]) v.box(0, 0, z, WIDTH + 2.4, 0.7, 1.3, P.dark);
  // the deck: dark planks between thick tan side beams with iron brackets and bolts
  v.box(0, 0.4, 0, WIDTH - 1.2, 0.7, LENGTH, PLANK);
  for (const side of [-1, 1]) {
    v.box(side * (half - 0.3), 0, 0.3, 1, 1.75, LENGTH + 1.2, P.main);
    v.box(side * (half - 0.3), 1.75, 0.3, 1.1, 0.15, LENGTH + 1.2, '#f0c078');
    for (let z = -LENGTH / 2 + 1.6; z < LENGTH / 2; z += 3) {
      v.box(side * (half + 0.22), 0.4, z, 0.12, 1.1, 0.9, IRON);
      v.box(side * (half - 0.3), 1.9, z, 1.2, 0.18, 0.7, IRON_DARK);
      v.box(side * (half + 0.3), 0.85, z, 0.1, 0.25, 0.25, '#d8dce6');
    }
  }
  v.box(0, 0, LENGTH / 2 + 0.4, WIDTH, 1.3, 0.9, P.main); // the roller beam at the back
  // the tower at its head: two banded posts, cross beams, a roof with crossed sticks
  const TH = 15;
  for (const side of [-1, 1]) {
    const x = side * (half - 0.3);
    v.box(x, 0, consoleZ, 1.6, TH, 1.6, P.main);
    for (const y of [2, 6.5, 11]) v.box(x, y, consoleZ, 1.8, 0.7, 1.8, IRON);
    v.box(x, TH, consoleZ, 2.2, 0.6, 2.2, P.dark);
    // the handle rail running back along the side
    v.box(x, 5.2, consoleZ + 2.4, 0.6, 0.6, 4.4, P.main);
    v.box(x, 4.2, consoleZ + 4.5, 0.6, 1.6, 0.6, P.main);
    // a lantern hanging from an iron arm outside each post
    v.box(x + side * 1.4, 11.6, consoleZ, 2.2, 0.3, 0.3, IRON_DARK);
    v.box(x + side * 2.4, 10.2, consoleZ, 0.12, 1.4, 0.12, IRON_DARK);
    v.box(x + side * 2.4, 8.2, consoleZ, 1.5, 0.3, 1.5, IRON_DARK);
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) v.box(x + side * 2.4 + lx * 0.55, 8.5, consoleZ + lz * 0.55, 0.2, 1.7, 0.2, IRON_DARK);
    g.box(x + side * 2.4, 8.5, consoleZ, 0.95, 1.6, 0.95, P.glow);
    v.box(x + side * 2.4, 10.2, consoleZ, 1.6, 0.35, 1.6, IRON_DARK);
  }
  v.box(0, 3.4, consoleZ, WIDTH - 1, 1, 1.2, P.dark);
  v.box(0, TH - 1.6, consoleZ, WIDTH + 0.6, 1.2, 1.4, P.dark);
  v.box(0, 4.4, consoleZ - 0.1, WIDTH - 1.6, 8.6, 0.5, '#c8904e'); // the board between the posts
  // the shield: a brown plate with an iron rim and a tan cross on it
  const sy = 5.2;
  v.box(0, sy, consoleZ + 0.2, 3.6, 3.4, 0.4, IRON);
  v.box(0, sy - 0.9, consoleZ + 0.2, 2.5, 2.5, 0.4, IRON, { rz: 0.785 });
  v.box(0, sy + 0.25, consoleZ + 0.35, 3, 2.9, 0.4, '#8a3a2a');
  v.box(0, sy - 0.6, consoleZ + 0.35, 2, 2, 0.4, '#8a3a2a', { rz: 0.785 });
  for (const r of [0.7, -0.7]) v.box(0, sy - 0.3, consoleZ + 0.55, 0.4, 3, 0.2, '#e8c890', { rz: r });
  // crossed sticks on the roof
  for (const side of [-1, 1]) for (const r of [0.6, -0.6]) v.box(side * (half - 0.3), TH + 0.6, consoleZ, 0.35, 2.6, 0.35, '#e8e8f0', { rz: r });
  // the screen above the shield
  const sw = 5, sh = 2.6;
  v.box(0, 9.3, consoleZ + 0.1, sw + 0.6, sh + 0.6, 0.6, P.dark);
  const lamps = [-1, 1].map((side) => new THREE.Vector3(side * (half - 0.3 + 2.4), 9.3, consoleZ));
  return { screen: { x: 0, y: 9.6 + sh / 2, z: consoleZ + 0.42, w: sw, h: sh }, top: TH + 2, lamps };
}

// ------------------------------------------------------------------ levels 2..6: the electric treadmill
function buildElectric(v, g, P, L, rnd) {
  const half = WIDTH / 2, consoleZ = -LENGTH / 2 + 0.6;
  const up = L - 2; // 0..4: how far past the first upgrade
  const plateW = WIDTH + 3, plateL = LENGTH + 2.4;
  // the base plate: dark, a frame-coloured lip and a glowing edge
  v.box(0, -0.02, 0.3, plateW, 0.35, plateL, P.dark);
  for (const sz of [-1, 1]) {
    v.box(0, 0.33, 0.3 + sz * (plateL / 2 - 0.3), plateW, 0.25, 0.6, P.main);
    g.box(0, 0.58, 0.3 + sz * (plateL / 2 - 0.3), plateW - 1, 0.06, 0.2, P.glow);
  }
  for (const sx of [-1, 1]) v.box(sx * (plateW / 2 - 0.3), 0.33, 0.3, 0.6, 0.25, plateL, P.main);
  // the deck: dark sides capped in the frame colour, a glowing strip along each rail
  v.box(0, 0, 0, WIDTH, 1, LENGTH, P.dark);
  for (const side of [-1, 1]) {
    v.box(side * (half - 0.35), 0, 0, 0.9, 1.75, LENGTH, P.dark);
    v.box(side * (half - 0.35), 1.75, 0, 1, 0.2, LENGTH, P.main);
    g.box(side * (half + 0.12), 0.6, 0, 0.06, 0.4, LENGTH - 1, P.glow);
    // glowing slots down the outside
    for (let z = -LENGTH / 2 + 1.4; z < LENGTH / 2 - 0.5; z += 2.2) g.box(side * (half + 0.13), 1.1, z, 0.06, 0.25, 1.2, P.accent);
  }
  v.box(0, 0, LENGTH / 2 - 0.3, WIDTH + 0.4, 1.5, 1, P.main); // the back roller cap
  g.box(0, 1.5, LENGTH / 2 - 0.3, WIDTH - 1, 0.06, 0.3, P.glow);
  // hexagon studs glowing along the belt's edges
  for (let z = -LENGTH / 2 + 2; z < LENGTH / 2 - 1; z += 2.8) for (const side of [-1, 1]) hexRing(g, side * (BELT_WIDTH / 2 - 0.8), BELT_TOP + 0.03, z + (side > 0 ? 1.4 : 0), 0.7, P.main);

  // tesla pylons along both sides: stacked dark rings with frame-coloured bands, a glowing top
  const pylons = 2 + Math.min(2, Math.floor((up + 1) / 2));
  const pylonH = 4 + up * 0.7;
  const lamps = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < pylons; i++) {
      const z = -LENGTH / 2 + 2.5 + (i * (LENGTH - 3.5)) / Math.max(1, pylons - 1);
      const x = side * (half + 1.3);
      v.box(x, 0.3, z, 1.6, 0.6, 1.6, P.main);
      const rings = Math.round(pylonH / 0.7);
      for (let k = 0; k < rings; k++) v.box(x, 0.9 + k * 0.7, z, k % 2 ? 0.8 : 1.15, 0.7, k % 2 ? 0.8 : 1.15, k % 2 ? P.dark : P.accent);
      for (let k = 1; k < rings; k += 2) g.box(x, 0.9 + k * 0.7 + 0.25, z, 1.2, 0.18, 1.2, P.glow);
      v.box(x, 0.9 + pylonH, z, 1.3, 0.3, 1.3, P.main);
      g.box(x, 1.2 + pylonH, z, 0.9, 0.9, 0.9, P.thunder, { ry: 0.785 });
      g.box(x, 1.35 + pylonH, z, 1.2, 0.5, 0.5, '#ffffff', { ry: 0.785 });
      lamps.push(new THREE.Vector3(x, 1.6 + pylonH, z));
    }
  }

  // the console tower: two big coils either side of a panel with a big screen and a lightning badge
  const TH = 12 + up * 1.8;
  const coilR = 1.5 + up * 0.15;
  for (const side of [-1, 1]) {
    const x = side * (half - 0.2);
    v.box(x, 0, consoleZ - 0.6, coilR * 2 + 0.8, 1.4, coilR * 2 + 0.8, P.main); // its foot
    v.box(x, 1.4, consoleZ - 0.6, coilR * 1.1, TH - 2.4, coilR * 1.1, P.dark);   // the core
    // the coil: glowing rings round a dark core, closer together on higher levels
    const gap = 0.85 - up * 0.06;
    for (let y = 2.2; y < TH - 2; y += gap) {
      v.box(x, y, consoleZ - 0.6, coilR * 2, 0.32, coilR * 2, P.dark);
      g.box(x, y + 0.32, consoleZ - 0.6, coilR * 2 - 0.1, 0.12, coilR * 2 - 0.1, P.glow);
    }
    v.box(x, TH - 1.2, consoleZ - 0.6, coilR * 2 + 0.6, 1, coilR * 2 + 0.6, P.main);   // the cap
    g.box(x, TH - 0.2, consoleZ - 0.6, 0.9, 0.9, 0.9, P.accent, { ry: 0.785 });
    v.box(x + side * 0.4, TH - 0.6, consoleZ + coilR - 0.2, 0.7, 0.7, 0.7, P.accent);
    // a frame-coloured cable from the coil down to the deck
    v.box(x + side * 0.6, 3, consoleZ + 2.4, 0.45, 0.45, 3.4, P.main, { rx: 0.7 });
    v.box(x + side * 0.6, 1.6, consoleZ + 3.9, 0.45, 0.45, 1.6, P.main);
  }
  // the panel between the coils, framed in the frame colour
  const pw = WIDTH - coilR * 2 - 0.4;
  v.box(0, 1, consoleZ - 0.2, pw + 0.8, TH - 1.6, 1.2, P.main);
  v.box(0, 1.6, consoleZ + 0.15, pw - 0.4, TH - 3, 0.6, P.dark);
  // the lightning badge low on the panel
  const by = 3.2;
  v.box(0, by, consoleZ + 0.5, pw * 0.7, 3.2, 0.3, '#2a3450');
  for (const [dx, dy, h, r] of [[0.35, 1.7, 1.6, -0.5], [0, 1.15, 0.5, 1.2], [-0.3, 0.2, 1.6, -0.5]]) g.box(dx, by + dy, consoleZ + 0.7, 0.55, h, 0.1, P.main, { rz: r });
  // a grille of glowing slats under the screen
  for (let i = 0; i < 7; i++) g.box(-pw * 0.3 + (i * pw * 0.6) / 6, 6.9, consoleZ + 0.5, 0.18, 0.9, 0.1, P.glow);
  // the screen: bigger every level (its picture is a live display, see TreadmillDisplay)
  const sw = pw - 0.8, sh = Math.min(TH - 9.5, 2.6 + up * 0.9);
  v.box(0, 8, consoleZ + 0.3, sw + 0.6, sh + 0.6, 0.7, P.accent);
  const screen = { x: 0, y: 8.3 + sh / 2, z: consoleZ + 0.67, w: sw, h: sh };
  v.box(0, TH - 0.6, consoleZ - 0.2, WIDTH + 1.2, 0.8, 1.6, P.dark);                 // the top beam
  g.box(0, TH - 0.55, consoleZ + 0.62, WIDTH, 0.12, 0.06, P.glow);
  // higher levels: a crown of glowing spikes on the beam and side fins on the coils
  if (up >= 2) for (let i = -2; i <= 2; i++) g.box(i * 1.6, TH + 0.2, consoleZ - 0.2, 0.5, 1.2 + (2 - Math.abs(i)) * 0.7, 0.5, P.thunder, { ry: 0.785 });
  if (up >= 3) for (const side of [-1, 1]) v.box(side * (half + coilR + 0.2), 3, consoleZ - 0.6, 0.4, TH - 6, 2.6, P.main, { rz: side * -0.25 });

  // two lantern posts by the way on (the back of the treadmill), either side
  const postH = 8 + up;
  for (const side of [-1, 1]) {
    const x = side * (plateW / 2 + 1.8), z = LENGTH / 2 + 0.2;
    v.box(x, 0, z, 1.8, 0.8, 1.8, P.main);
    for (let k = 0; k < 4; k++) v.box(x, 0.8 + k * ((postH - 0.8) / 4), z, k % 2 ? 0.8 : 0.95, (postH - 0.8) / 4 + 0.01, k % 2 ? 0.8 : 0.95, k % 2 ? P.accent : P.dark);
    v.box(x, postH, z, 1.6, 0.3, 1.6, P.main);
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) v.box(x + lx * 0.6, postH + 0.3, z + lz * 0.6, 0.22, 1.9, 0.22, P.dark);
    g.box(x, postH + 0.35, z, 1, 1.8, 1, P.glow);
    g.box(x, postH + 0.7, z, 0.5, 1.1, 0.5, '#ffffff');
    v.box(x, postH + 2.2, z, 1.9, 0.4, 1.9, P.main);
    g.box(x, postH + 2.6, z, 0.5, 0.8, 0.5, P.thunder, { ry: 0.785 });
    lamps.push(new THREE.Vector3(x, postH + 1.2, z));
  }
  return { screen, top: TH + 2, lamps, plate: { w: plateW, l: plateL, z: 0.3 } };
}

// ------------------------------------------------------------------ the storm round the electric treadmill

// The swirling smoke: soft streaks on a see-through strip (scrolled along it, so it spins).
let swirlTex = null;
function swirlTexture() {
  if (swirlTex) return swirlTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const rnd = seeded(902);
  for (let i = 0; i < 80; i++) {
    const x = rnd() * 300 - 20, y = 6 + rnd() * 52, len = 40 + rnd() * 90, w = 3 + rnd() * 9;
    const grad = g.createLinearGradient(x, 0, x + len, 0);
    const a = 0.45 + rnd() * 0.55;
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, `rgba(255,255,255,${a})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = grad;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y - 10 + rnd() * 20, x + len, y - 6 + rnd() * 12);
    g.stroke();
    // the copy wrapped round, so the strip repeats without a seam
    g.save(); g.translate(-256, 0); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y, x + len, y); g.stroke(); g.restore();
  }
  // fade out at the top and bottom
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.25, 'rgba(0,0,0,1)');
  fade.addColorStop(0.8, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 64);
  swirlTex = new THREE.CanvasTexture(c);
  swirlTex.wrapS = THREE.RepeatWrapping;
  return swirlTex;
}

// Points round the treadmill's outline (a rounded rectangle), leaving a gap at the back (+z) where
// you step on. Each point: { x, z, nx, nz (outwards), d (distance along) }.
function stormPath(hw, hl, cz, r, gap) {
  const pts = [];
  const add = (x, z, nx, nz) => {
    const last = pts[pts.length - 1];
    const d = last ? last.d + Math.hypot(x - last.x, z - last.z) : 0;
    pts.push({ x, z: cz + z, nx, nz, d });
  };
  const line = (x0, z0, x1, z1, nx, nz) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6));
    for (let i = 0; i <= n; i++) add(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, nx, nz);
  };
  const arc = (cx, czz, a0, a1) => {
    for (let i = 1; i <= 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8;
      add(cx + Math.cos(a) * r, czz + Math.sin(a) * r, Math.cos(a), Math.sin(a));
    }
  };
  line(gap, hl, hw - r, hl, 0, 1);
  arc(hw - r, hl - r, Math.PI / 2, 0);
  line(hw, hl - r, hw, -hl + r, 1, 0);
  arc(hw - r, -hl + r, 0, -Math.PI / 2);
  line(hw - r, -hl, -hw + r, -hl, 0, -1);
  arc(-hw + r, -hl + r, -Math.PI / 2, -Math.PI);
  line(-hw, -hl + r, -hw, hl - r, -1, 0);
  arc(-hw + r, hl - r, Math.PI, Math.PI / 2);
  line(-hw + r, hl, -gap, hl, 0, 1);
  return pts;
}

// A strip standing along the path from y0 to y1, leaning out at the top; u runs along it.
function stripGeometry(pts, y0, y1, lean, uScale) {
  const pos = [], uv = [], col = [], idx = [];
  const total = pts[pts.length - 1].d;
  pts.forEach((p, i) => {
    const end = Math.min(1, Math.min(p.d, total - p.d) / 2.5); // fades out at the gap
    pos.push(p.x, y0, p.z, p.x + p.nx * lean, y1, p.z + p.nz * lean);
    uv.push(p.d / uScale, 0, p.d / uScale, 1);
    col.push(1, 1, 1, end, 1, 1, 1, end);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  return geo;
}

const BOLT_SEGMENTS = 7;
const boltBox = new THREE.BoxGeometry(1, 1, 1);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const Z_AXIS = new THREE.Vector3(0, 0, 1);

// The storm: dark smoke swirling round the treadmill, a glow in the level's colour inside it, and
// lightning crackling out of it and across the belt. update(dt) spins it and fires the bolts.
class TreadmillStorm {
  constructor(parent, P, plate, L) {
    const up = L - 2;
    this.group = new THREE.Group();
    const hw = plate.w / 2 + 1.1, hl = plate.l / 2 + 1.1;
    this.path = stormPath(hw, hl, plate.z, 2.6, BELT_WIDTH / 2 + 1);
    const tex = swirlTexture();
    const H = 4.6 + up * 0.7;
    this.layers = [];
    // dark smoke (two strips scrolling at different speeds), then the coloured glow inside
    for (const [y0, y1, lean, color, opacity, speed, additive] of [
      [0.1, 0.25, 3.2, STORM_DARK, 0.9, 0.5, false],   // a dark ring of smoke on the ground
      [0.2, H, 1.6, STORM_DARK, 1, 0.7, false],
      [0.3, H * 0.85, 1.0, '#2a2238', 0.9, 1.15, false],
      [0.5, H * 0.95, 0.4, STORM_DARK, 0.7, 1.6, false],
      [0.3, H * 0.75, 0.6, P.thunder, 0.8, 0.9, true],  // the level's colour glowing through it
    ]) {
      const t = tex.clone();
      t.needsUpdate = true;
      const mat = new THREE.MeshBasicMaterial({
        map: t, color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(stripGeometry(this.path, y0, y1, lean, 7), mat);
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.layers.push({ tex: t, speed: speed * (1 + up * 0.15) });
    }
    // the lightning: a few bolts made once and reused
    const outer = new THREE.MeshBasicMaterial({ color: P.thunder, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const core = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    this.bolts = Array.from({ length: 3 + Math.min(2, up) }, () => {
      const bolt = { group: new THREE.Group(), segs: [], life: 0 };
      for (let i = 0; i < BOLT_SEGMENTS; i++) {
        const o = new THREE.Mesh(boltBox, outer), c = new THREE.Mesh(boltBox, core);
        bolt.group.add(o, c);
        bolt.segs.push([o, c]);
      }
      bolt.group.visible = false;
      this.group.add(bolt.group);
      return bolt;
    });
    this.glow = createGlow(P.thunder, 10 + up * 2);
    this.glow.position.set(0, 3, plate.z);
    this.glow.material.opacity = 0.35;
    this.group.add(this.glow);
    this.H = H;
    this.next = 0.3;
    this.rate = 0.55 - up * 0.07; // more lightning on higher levels
    parent.add(this.group);
  }

  // a jagged bolt through the given points (a start, an end, and a bend height)
  fire(from, to, lift, width) {
    const bolt = this.bolts.find((b) => !b.group.visible) || this.bolts[0];
    let px = from.x, py = from.y, pz = from.z;
    for (let i = 0; i < BOLT_SEGMENTS; i++) {
      const t = (i + 1) / BOLT_SEGMENTS;
      const last = i === BOLT_SEGMENTS - 1;
      const bend = Math.sin(t * Math.PI) * lift;
      const jit = last ? 0 : 0.6;
      const nx = from.x + (to.x - from.x) * t + (Math.random() - 0.5) * jit;
      const ny = from.y + (to.y - from.y) * t + bend + (Math.random() - 0.5) * jit;
      const nz = from.z + (to.z - from.z) * t + (Math.random() - 0.5) * jit;
      _a.set(px, py, pz);
      _b.set(nx, ny, nz);
      const len = _a.distanceTo(_b);
      const [o, c] = bolt.segs[i];
      for (const [m, w] of [[o, width * 2.4], [c, width]]) {
        m.position.copy(_a).lerp(_b, 0.5);
        m.scale.set(w, w, len + w * 0.5);
        m.quaternion.setFromUnitVectors(Z_AXIS, _dir.copy(_b).sub(_a).normalize()); // (in the treadmill's own space)
      }
      px = nx; py = ny; pz = nz;
    }
    bolt.group.visible = true;
    bolt.life = 0.16 + Math.random() * 0.12;
  }

  update(dt) {
    for (const l of this.layers) l.tex.offset.x -= dt * l.speed * 0.25;
    for (const b of this.bolts) {
      if (!b.group.visible) continue;
      b.life -= dt;
      if (b.life <= 0) b.group.visible = false;
      else b.group.children.forEach((c, i) => { c.visible = i % 2 === 0 || b.life > 0.06; }); // a flicker as it dies
    }
    this.glow.material.opacity = 0.3 + Math.random() * 0.06;
    this.next -= dt;
    if (this.next > 0) return;
    this.next = this.rate * (0.4 + Math.random());
    const P = this.path;
    const a = P[Math.floor(Math.random() * P.length)];
    const k = Math.random();
    if (k < 0.45) {
      // an arc jumping along the storm from one point to another
      const b = P[Math.min(P.length - 1, Math.max(0, P.indexOf(a) + (Math.random() < 0.5 ? -1 : 1) * (6 + Math.floor(Math.random() * 14))))];
      this.fire({ x: a.x, y: 0.8 + Math.random() * this.H * 0.6, z: a.z }, { x: b.x, y: 0.8 + Math.random() * this.H * 0.6, z: b.z }, 1.5 + Math.random() * 2, 0.16);
    } else if (k < 0.75) {
      // a bolt shooting up out of the storm
      this.fire({ x: a.x, y: this.H, z: a.z }, { x: a.x + a.nx * 2 + (Math.random() - 0.5) * 2, y: this.H + 3 + Math.random() * 3, z: a.z + a.nz * 2 }, 0.4, 0.14);
    } else {
      // an arc crackling across the belt
      const z = -LENGTH / 2 + 2 + Math.random() * (LENGTH - 3);
      this.fire({ x: -BELT_WIDTH / 2 + 0.5, y: BELT_TOP + 0.3, z }, { x: BELT_WIDTH / 2 - 0.5, y: BELT_TOP + 0.3, z: z + (Math.random() - 0.5) * 4 }, 0.5, 0.12);
    }
  }
}

// Returns { group, belt: { texture }, screen, look, level, storm, top }: lit blocks, glowing (unlit)
// blocks, the moving belt and (from level 2) the storm round it.
export function buildTreadmill(level) {
  const L = Math.min(TREAD_LEVELS, Math.max(1, level));
  const P = lookOf(L);
  const v = new Voxels();
  const g = new Voxels();
  const rnd = seeded(77 + L);
  const built = P.wood ? buildWooden(v, g, P) : buildElectric(v, g, P, L, rnd);
  const group = new THREE.Group();
  const lit = v.mesh();
  lit.castShadow = true;
  group.add(lit);
  if (g.positions.length) group.add(new THREE.Mesh(g.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const texture = beltTexture();
  texture.repeat.set(1, 2);
  const belt = new THREE.Mesh(
    new THREE.PlaneGeometry(BELT_WIDTH - 0.2, LENGTH - 1.4),
    new THREE.MeshLambertMaterial({ map: texture, color: P.belt, emissive: P.wood ? '#000000' : P.dark, emissiveIntensity: P.wood ? 0 : 0.6 }),
  );
  belt.rotation.x = -Math.PI / 2;
  belt.position.set(0, BELT_TOP, 0);
  belt.receiveShadow = true;
  group.add(belt);
  const storm = P.wood ? null : new TreadmillStorm(group, P, built.plate, L);
  // soft glows round the lanterns (shown at night, see PlayerBase)
  const halos = built.lamps.map((p) => {
    const h = createGlow(P.glow, 3.2);
    h.position.copy(p);
    h.visible = false;
    group.add(h);
    return h;
  });
  return { group, belt: { texture }, screen: built.screen, look: P, level: L, storm, top: built.top, halos };
}


// The treadmill's screen: a little live display in the level's colours, showing the level, the speed
// each step gives and speed bars that bounce while it runs. One small canvas per treadmill, redrawn a
// few times a second (only while it is near enough to be seen), so it costs next to nothing.
export class TreadmillDisplay {
  constructor(parent, screen, look, level, step) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = Math.round(256 * screen.h / screen.w);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(screen.w, screen.h), new THREE.MeshBasicMaterial({ map: this.texture }));
    this.mesh.position.set(screen.x, screen.y, screen.z);
    parent.add(this.mesh);
    this.look = look;
    this.level = level;
    this.step = step;
    this.t = 0;
    this.draw();
  }

  setStep(step) {
    if (step === this.step) return;
    this.step = step;
    this.draw();
  }

  update(dt) {
    this.t += dt;
    this.wait = (this.wait || 0) - dt;
    if (this.wait > 0) return;
    this.wait = 0.2;
    this.draw();
  }

  draw() {
    const g = this.canvas.getContext('2d');
    const W = this.canvas.width, H = this.canvas.height;
    g.fillStyle = '#0a0c14';
    g.fillRect(0, 0, W, H);
    g.fillStyle = this.look.glow;
    g.globalAlpha = 0.12;
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2);                      // scan lines
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${Math.round(H * 0.18)}px Fredoka, sans-serif`;
    g.fillStyle = this.look.accent === '#ffffff' ? '#ffd21f' : this.look.accent;
    g.fillText(`LEVEL ${this.level}`, W / 2, H * 0.18);
    g.font = `800 ${Math.round(H * 0.3)}px Fredoka, sans-serif`;
    g.fillStyle = '#ffffff';
    g.fillText(`+${formatShort(this.step)} SPEED/s`, W / 2, H * 0.48, W - 24); // (squeezed to fit)
    // bouncing speed bars
    const bars = 12, bw = (W - 40) / bars;
    for (let i = 0; i < bars; i++) {
      const k = 0.35 + 0.65 * Math.abs(Math.sin(this.t * 3 + i * 0.7));
      const bh = H * 0.22 * k;
      g.fillStyle = i / bars < 0.5 ? this.look.glow : this.look.accent === '#ffffff' ? this.look.glow : this.look.accent;
      g.fillRect(20 + i * bw + 2, H * 0.95 - bh, bw - 4, bh);
    }
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}

const formatShort = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n));


// ------------------------------------------------------------------ the frame's corner pillars

// Six pillars on the frame's main corners, each with a lantern on top, in the treadmill's colours.
// Level 1 is wood with iron bands; from level 2 they are navy-cored towers banded in the level's two
// colours, with glowing coil rings and a thunder-coloured orb in the lantern, taller and heavier
// (buttresses, spikes, fins, crowns) every level. Returns { group, lamps, halos, light }: lamps is the
// lanterns' light material, which the plot lights up at night and in snow and rain.
export function buildPillars(level, spots) {
  const L = Math.min(TREAD_LEVELS, Math.max(1, level));
  const P = lookOf(L);
  const v = new Voxels();
  const g = new Voxels();
  const rnd = seeded(31 + L);
  const H = [7.5, 13, 16, 19, 22, 25][L - 1];
  const W = 1.8 + 0.4 * L;
  const lampAt = [];
  const wood = !!P.wood;
  const up = L - 1;
  for (const [x, z] of spots) {
    // a stepped base
    v.box(x, 0, z, W + 1.8, 0.8, W + 1.8, wood ? '#5a3a22' : P.dark);
    v.box(x, 0.8, z, W + 1.1, 0.8, W + 1.1, wood ? '#7a5030' : P.main);
    if (!wood) g.box(x, 1.55, z, W + 1.2, 0.12, W + 1.2, P.thunder);
    const bands = Math.max(2, Math.round(H / 3));
    const y0 = 1.6;
    for (let i = 0; i < bands; i++) {
      const y = y0 + (i * (H - y0)) / bands;
      const h = (H - y0) / bands;
      if (wood) {
        v.box(x, y, z, W, h + 0.01, W, i % 2 ? '#a8743a' : '#c08a4a');
        v.box(x, y + h - 0.35, z, W + 0.3, 0.35, W + 0.3, '#5a6a8a'); // iron band
      } else {
        // a navy core with bands alternating the level's two colours
        v.box(x, y, z, W - 0.3, h + 0.01, W - 0.3, P.dark);
        v.box(x, y, z, W, h * 0.3, W, i % 2 ? P.accent : P.main);
        // a glowing coil ring on every other band
        if (i % 2 === 0) g.box(x, y + h * 0.55, z, W - 0.1, 0.22, W - 0.1, P.glow);
      }
    }
    if (!wood) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // a thunder-coloured strip up each face
      g.box(x + sx * (W / 2 - 0.1), 2, z + sz * (W / 2 - 0.1), sz ? 0.4 : 0.08, H - 3, sx ? 0.4 : 0.08, P.thunder);
    }
    if (L >= 3) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // corner buttresses
      v.box(x + sx * (W / 2 + 0.3), 1.6, z + sz * (W / 2 + 0.3), 0.7, H * 0.45, 0.7, P.main);
      v.box(x + sx * (W / 2 + 0.15), 1.6 + H * 0.45, z + sz * (W / 2 + 0.15), 0.55, 1.4, 0.55, P.accent, { rx: sz * 0.3, rz: -sx * 0.3 });
    }
    if (L >= 4) for (let k = 0; k < 4; k++) {
      // spikes sticking out of the shaft
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4 + rnd() * 0.3;
      const y = H * (0.55 + rnd() * 0.25);
      v.box(x + Math.cos(a) * (W / 2 + 0.6), y, z + Math.sin(a) * (W / 2 + 0.6), 0.7, 2.4, 0.7, P.dark, { ry: -a, rz: 0.9 });
      g.box(x + Math.cos(a) * (W / 2 + 1.3), y + 0.9, z + Math.sin(a) * (W / 2 + 1.3), 0.35, 0.35, 0.35, P.thunder);
    }
    if (L >= 5) for (const side of [-1, 1]) for (const ax of [0, 1]) {
      // fins near the top
      const fx = ax ? 0 : side * (W / 2 + 0.6), fz = ax ? side * (W / 2 + 0.6) : 0;
      v.box(x + fx, H - 5, z + fz, ax ? 2.4 : 0.4, 4, ax ? 0.4 : 2.4, P.main, ax ? { rx: side * 0.35 } : { rz: side * -0.35 });
    }
    // the cap
    v.box(x, H, z, W + 1, 0.8, W + 1, wood ? '#5a3a22' : P.dark);
    if (!wood) g.box(x, H + 0.8, z, W + 1.05, 0.12, W + 1.05, P.glow);
    // the lantern: four corner posts round a glowing core, a roof and a finial
    const lw = W + 0.4, lh = 2.6 + L * 0.35;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(x + sx * (lw / 2 - 0.25), H + 0.8, z + sz * (lw / 2 - 0.25), 0.5, lh, 0.5, wood ? '#3a3f4a' : P.main);
    v.box(x, H + 0.8 + lh, z, lw + 0.8, 0.7, lw + 0.8, wood ? '#a8743a' : P.dark);
    v.box(x, H + 1.5 + lh, z, lw * 0.6, 0.8, lw * 0.6, wood ? '#5a6a8a' : P.main);
    lampAt.push({ x, y: H + 0.8 + lh / 2, z, w: lw - 0.7, h: lh - 0.1 });
    if (L >= 2) {
      // a thunder orb and a spire on top
      g.box(x, H + 2.3 + lh, z, 0.9, 0.9, 0.9, P.thunder, { ry: 0.78 });
      v.box(x, H + 3.2 + lh, z, 0.3, 1.2 + up * 0.4, 0.3, P.accent);
    }
    if (L >= 6) for (const s of [-1, 1]) for (const ax of [0, 1]) {
      // a crown of crystals
      g.box(x + (ax ? 0 : s * 0.9), H + 2.1 + lh, z + (ax ? s * 0.9 : 0), 0.5, 1.8, 0.5, P.accent, ax ? { rx: s * 0.45 } : { rz: s * -0.45 });
    }
  }
  const group = new THREE.Group();
  const lit = v.mesh();
  lit.castShadow = true;
  group.add(lit);
  if (g.positions.length) group.add(new THREE.Mesh(g.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  // the lantern cores: one material, coloured from "off" to the level's light colour
  const lamps = new THREE.MeshBasicMaterial({ color: wood ? '#a08a60' : P.dark });
  const halos = [];
  for (const p of lampAt) {
    const core = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.w), lamps);
    core.position.set(p.x, p.y, p.z);
    group.add(core);
    halos.push(new THREE.Vector3(p.x, p.y, p.z));
  }
  return { group, lamps, halos, light: wood ? '#ffe2a0' : P.thunder };
}
