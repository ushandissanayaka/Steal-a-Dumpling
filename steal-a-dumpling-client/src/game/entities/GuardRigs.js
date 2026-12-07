// The stage guards, built with joints so they move like animals: legs swing from the hip, arms from
// the shoulder, wings flap, claws pinch, the cobra's body ripples. Each rig is a body (one mesh) plus
// limbs; a limb is its own mesh hanging from a pivot (its joint), drawn in the pivot's own space.
// Built in the same units as the pet models (the guard's size is set by AnimalView).

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import {
  DRAGON_HEAD_PIVOT, DUMPLING_TOP, bookBody, bookTome, cyberBody, cyberPixels, dragonBody, dragonHead, dreamBody, dreamWisps, dumplingBody, dumplingSprout,
  gemBody, lavaBody, lavaSteam, ninjaBody, ninjaTails, oceanBody, oceanCrest, skyBody, skyBolts, skyClouds, sleepyZzz,
} from './DumplingGuard.js';

const WHITE = '#ffffff', BLACK = '#17181c';

// limb kinds and how they move (see animateRig):
//   swing  - rotates about x (forward/back), like a leg or arm walking: amp, phase
//   flap   - rotates about z (out/in), like a wing: amp, side (+1 / -1)
//   pinch  - rotates about y, like a claw opening: amp, side
//   scuttle- a crab leg: lifts (z) and steps (y): amp, phase, side
//   wave   - a snake body piece: slides sideways in a travelling wave: amp, phase
//   sway   - a raised snake neck / head: turns a little side to side: amp
//   wag    - a tail: turns about y: amp

// When a trunk-slamming guard (the mammoth) brings its trunk down, in seconds after it noticed the thief.
export const SLAM_AT = 0.8;

const RIGS = {
  // ---------------------------------------------------------------- stage 1: the giant dumpling
  // A smooth shiny gold dumpling with roots wrapped round it and a little tree on top that sways
  // (built from real meshes, see DumplingGuard.js; it has no legs: it bobs along).
  dumpling: {
    body() {},
    object: dumplingBody,
    limbs: [{ kind: 'sway', pivot: [0, DUMPLING_TOP - 0.05, 0], amp: 0.12, build() {}, object: dumplingSprout }],
  },
  // stage 2: the pearly Ocean Dumpling; its glowing fronds and pearl on top sway
  oceanDumpling: {
    body() {},
    object: oceanBody,
    limbs: [{ kind: 'sway', pivot: [0, DUMPLING_TOP - 0.1, 0], amp: 0.1, build() {}, object: oceanCrest }],
  },
  // stage 3: the Gem Dumpling with its crown of gems
  gemDumpling: {
    body() {},
    object: gemBody,
    limbs: [],
  },

  // stage 4: the Storm Dumpling: a rainbow over its head, clouds turning round it, lightning flashing
  skyDumpling: {
    body() {},
    object: skyBody,
    limbs: [
      { kind: 'spin', pivot: [0, 0, 0], amp: 0.35, build() {}, object: skyClouds },
      { kind: 'zap', pivot: [0, 0, 0], build() {}, object: skyBolts },
    ],
  },

  // stage 5: the Lava Dumpling: three hot cups on top, steam rising out of them
  lavaDumpling: {
    body() {},
    object: lavaBody,
    limbs: [{ kind: 'steam', pivot: [0, 0, 0], build() {}, object: lavaSteam }],
  },
  // stage 6: the Spellbook Dumpling: its open book floats and turns over its head
  bookDumpling: {
    body() {},
    object: bookBody,
    limbs: [{ kind: 'hover', pivot: [0, DUMPLING_TOP + 1.9, 0], amp: 0.3, build() {}, object: bookTome }],
  },
  // stage 7: the Dream Dumpling: its wisps sway like slow flames, Zzz rise as it sleeps
  dreamDumpling: {
    body() {},
    object: dreamBody,
    limbs: [
      { kind: 'sway', pivot: [0, DUMPLING_TOP - 0.2, 0], amp: 0.14, build() {}, object: dreamWisps },
      { kind: 'steam', pivot: [0, 0, 0], build() {}, object: () => sleepyZzz('#d8c8ff') },
    ],
  },
  // stage 8: the Cyber Dumpling: pixel cubes drift off its back, Zzz
  cyberDumpling: {
    body() {},
    object: cyberBody,
    limbs: [
      { kind: 'steam', pivot: [0, 0, 0], build() {}, object: cyberPixels },
      { kind: 'steam', pivot: [0, 0, 0], build() {}, object: () => sleepyZzz('#bfe8ff') },
    ],
  },
  // stage 9: the Dragon Dumpling: the white dragon's head sways over it, lightning crackles round it
  dragonDumpling: {
    body() {},
    object: dragonBody,
    limbs: [
      { kind: 'sway', pivot: DRAGON_HEAD_PIVOT.toArray(), amp: 0.16, build() {}, object: dragonHead },
      { kind: 'zap', pivot: [0, 0, 0], build() {}, object: skyBolts },
    ],
  },
  // stage 10: the Ninja Dumpling: its headband's tails flutter behind it
  ninjaDumpling: {
    body() {},
    object: () => ninjaBody(),
    limbs: [{ kind: 'sway', pivot: [0, 3.9, -3.3], amp: 0.3, build() {}, object: () => ninjaTails() }],
  },

  // ---------------------------------------------------------------- the giant chicken (no longer a guard)
  chicken: {
    body(v) {
      const SHADE = '#e9ecef', ORANGE = '#f5a21a', RED = '#d8233a';
      v.box(0, 0.7, 0, 3, 4.2, 2.8, WHITE);                                   // body and head
      v.box(0, 0.7, -1.2, 2.7, 3.2, 0.6, SHADE);                              // back, a shade darker
      v.box(0, 3.1, 1.75, 1.8, 0.75, 0.9, ORANGE);                            // beak
      v.box(0, 2.35, 1.5, 0.75, 0.85, 0.35, RED);                             // wattle
      v.box(0, 4.9, 0.4, 0.5, 0.7, 1.3, RED);                                 // comb
      for (const side of [-1, 1]) v.box(side * 0.75, 3.75, 1.42, 0.62, 0.78, 0.1, BLACK); // eyes
    },
    limbs: [-1, 1].flatMap((side) => [
      {
        kind: 'swing', pivot: [side * 0.7, 0.75, 0.2], amp: 0.7, phase: side > 0 ? 0 : Math.PI,
        build(v) { v.box(0, -0.75, 0, 0.35, 0.8, 0.35, '#f5a21a'); v.box(0, -0.75, 0.35, 0.8, 0.22, 1, '#f5a21a'); },
      },
      {
        kind: 'flap', pivot: [side * 1.5, 3, -0.1], amp: 0.5, side,
        build(v) { v.box(side * 0.12, -1.4, 0, 0.35, 1.4, 1.8, '#e9ecef'); },
      },
    ]),
  },

  // ---------------------------------------------------------------- stage 2: the lion
  lion: {
    body(v) {
      const FUR = '#d9a45a', FUR_DARK = '#c08844', FACE = '#e8c08a', BLUE = '#2a4fa8', GOLD = '#f2c23a';
      v.box(0, 2, -0.2, 3.4, 2.6, 5.2, FUR);
      v.box(0, 2.1, -0.2, 3.5, 0.9, 4.6, FUR_DARK);
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) v.box(side * 1.75, 1.5 + i * 0.6, 2.9, 0.7, 0.6, 1.8, i % 2 ? GOLD : BLUE);
      for (let i = 0; i < 5; i++) v.box(-1.6 + i * 0.8, 5.1, 2.9, 0.8, 0.9, 2, i % 2 ? GOLD : BLUE);
      v.box(0, 5.9, 2.9, 3, 0.5, 1.8, BLUE);
      v.box(0, 2.7, 3.4, 2.8, 2.6, 1.4, FACE);
      v.box(0, 2.9, 4.2, 1.3, 1, 0.6, FUR);
      v.box(0, 3.4, 4.52, 0.6, 0.4, 0.12, BLACK);
      v.box(0, 2.75, 4.5, 0.7, 0.12, 0.1, '#7a3a1a');
      for (const side of [-1, 1]) {
        v.box(side * 0.36, 3.95, 4.11, 0.45, 0.38, 0.06, WHITE);
        v.box(side * 0.36, 3.95, 4.15, 0.22, 0.24, 0.06, BLACK);
      }
    },
    limbs: [
      // a diagonal walk: front-left with back-right, front-right with back-left
      ...[[-1, 1.6, 0], [1, 1.6, Math.PI], [-1, -1.8, Math.PI], [1, -1.8, 0]].map(([side, z, phase]) => ({
        kind: 'swing', pivot: [side * 1.15, 2.1, z], amp: 0.55, phase,
        build(v) { v.box(0, -2.1, 0, 1.15, 2.2, 1.15, '#c08844'); v.box(0, -2.1, 0.25, 1.3, 0.5, 1.6, '#d9a45a'); },
      })),
      {
        kind: 'wag', pivot: [0, 3.6, -2.7], amp: 0.5,
        build(v) { v.box(0, -0.2, -1.2, 0.45, 0.45, 2.4, '#d9a45a', { rx: -0.6 }); v.box(0, 1, -2.1, 0.9, 0.9, 0.9, '#6a3a1e'); },
      },
    ],
  },

  // ---------------------------------------------------------------- stage 3: the yeti
  yeti: {
    body(v) {
      const FUR = '#f4f8fc', SHADE = '#dfe8f2', FACE = '#1f2a5a', ICE = '#8fe3ff', GLOW = '#5ff4ff';
      v.box(0, 3, 0, 4.6, 3.8, 3.2, FUR);                                     // torso
      v.box(0, 3.2, 1.5, 3.2, 2.6, 0.4, SHADE);                               // chest fur
      v.box(0, 6.6, 0.2, 3.4, 2.8, 2.9, FUR);                                 // head
      v.box(0, 6.9, 1.62, 2.4, 1.8, 0.2, FACE);                               // dark face
      for (const side of [-1, 1]) v.box(side * 0.55, 7.75, 1.74, 0.6, 0.4, 0.06, GLOW); // glowing eyes
      for (let i = 0; i < 4; i++) v.box(-0.6 + i * 0.4, 7.05, 1.74, 0.22, 0.3, 0.06, WHITE); // teeth
      v.box(0, 7.95, 1.6, 1.8, 0.2, 0.3, ICE);                                // ice brow
      // ice spikes on the head and shoulders
      // ice spikes standing straight up on the head, and angled out on the shoulders
      for (const [x, z, h] of [[-1.1, 0, 1.6], [-0.35, -0.2, 2], [0.4, -0.2, 1.8], [1.15, 0, 1.5]]) v.box(x, 8, z, 0.45, h, 0.45, ICE);
      for (const [x, r] of [[-2.2, -0.5], [2.2, 0.5]]) v.box(x, 6.8, -0.3, 0.45, 1.4, 0.45, ICE, { rz: r });
    },
    limbs: [
      // legs: the thigh swings from the hip, the shin bends back at the knee while the leg lifts
      ...[-1, 1].map((side) => ({
        kind: 'swing', pivot: [side * 1.15, 3.1, 0], amp: 0.6, phase: side > 0 ? 0 : Math.PI,
        build(v) { v.box(0, -1.6, 0, 1.8, 1.7, 1.9, '#f4f8fc'); },
        lower: {
          pivot: [0, -1.5, 0], bend: -0.9, // knee bends backwards
          build(v) { v.box(0, -1.6, 0, 1.6, 1.7, 1.7, '#1f2a5a'); v.box(0, -1.6, 0.35, 1.9, 0.6, 2.3, '#16204a'); },
        },
      })),
      // arms: the upper arm swings from the shoulder, the forearm bends forward at the elbow
      ...[-1, 1].map((side) => ({
        kind: 'swing', pivot: [side * 2.85, 6.4, 0], amp: 0.75, phase: side > 0 ? Math.PI : 0, // against the legs
        build(v) { v.box(0, -1.9, 0, 1.5, 2, 1.6, '#f4f8fc'); },
        lower: {
          pivot: [0, -1.8, 0], bend: 0.9, base: 0.25, // elbow bends forwards, a little bent even when still
          build(v) { v.box(0, -1.9, 0, 1.4, 1.9, 1.5, '#f4f8fc'); v.box(0, -2.8, 0.1, 1.6, 1.1, 1.7, '#1f2a5a'); },
        },
      })),
    ],
  },

  // ---------------------------------------------------------------- stage 4: the giant crab
  crab: {
    body(v) {
      const SHELL = '#e8241c', DARK = '#b8160e', LIGHT = '#ff6a4a';
      v.box(0, 1, 0, 5.2, 1.8, 4, SHELL);
      v.box(0, 2.8, 0, 4.4, 0.6, 3.4, DARK);
      v.box(0, 1, 2.02, 4.2, 0.9, 0.1, LIGHT);                                // the mouth edge
      for (const side of [-1, 1]) {
        v.box(side * 0.9, 2.8, 1.4, 0.35, 1.3, 0.35, DARK);                   // eye stalks
        v.box(side * 0.9, 4.1, 1.4, 1.2, 1, 0.9, WHITE);                      // big eyes
        v.box(side * 0.9, 4.25, 1.86, 0.55, 0.6, 0.06, BLACK);
      }
    },
    limbs: [
      ...[-1, 1].flatMap((side) => [-1.2, 0, 1.2].map((z, i) => ({
        kind: 'scuttle', pivot: [side * 2.4, 1.6, z], amp: 0.35, phase: i * 2.1 + (side > 0 ? 0 : Math.PI), side,
        build(v) {
          v.box(side * 1.1, -0.25, 0, 2.2, 0.5, 0.5, '#c81c12', { rz: side * -0.35 });
          v.box(side * 2.3, -1.6, 0, 0.45, 1.8, 0.45, '#b8160e', { rz: side * 0.25 });
        },
      }))),
      ...[-1, 1].map((side) => ({
        kind: 'pinch', pivot: [side * 2.2, 1.6, 2.1], amp: 0.35, side,
        build(v) {
          v.box(side * 0.7, -0.4, 0.8, 1, 0.9, 1.8, '#e8241c', { ry: side * 0.4 });
          v.box(side * 1.2, -0.7, 2.4, 2, 1.8, 1.8, '#e8241c');               // the claw
          v.box(side * 1.2, 0.6, 3, 1.4, 0.6, 1.4, '#b8160e');                // its pincer
        },
      })),
    ],
  },

  // ---------------------------------------------------------------- stage 6: the mammoth
  // A realistic woolly mammoth: high domed head, shoulders higher than the hips, long shaggy
  // red-brown fur hanging under its belly, small furry ears, and two long ivory tusks that sweep
  // forward, out and curve UP. Its trunk is a chain of pieces that sways; when someone steals an egg
  // it rears up, curls its trunk high and slams it down on the ground (see the 'trunk' limb).
  mammoth: {
    body(v) {
      const C = { fur: '#5e2618', fur2: '#4c1d12', fur3: '#6e3220', hair: '#3a140c', hair2: '#2e0f08', skin: '#3a1e18', tusk: '#efe6cf', tusk2: '#ddd0b2' };
      // the torso: big, with the back sloping down from the high shoulders to the hips
      v.box(0, 4.2, -0.6, 6.2, 4.6, 8.4, C.fur);
      v.box(0, 8.6, 1.4, 5.4, 1.6, 4.2, C.fur2);                               // the shoulder hump
      v.box(0, 10.2, 1.6, 4.2, 1, 2.8, C.hair);
      v.box(0, 8.6, -2.4, 5.4, 0.9, 3, C.fur);                                 // back
      v.box(0, 8.4, -4.2, 5, 0.6, 1.6, C.fur3);                                // hips
      // long shaggy hair hanging from the belly and the sides, in uneven strands
      for (let i = 0; i < 10; i++) {
        const x = -2.9 + i * 0.64;
        const hang = 1.1 + (i % 3) * 0.45;
        v.box(x, 4.2 - hang, -0.6, 0.6, hang + 0.3, 7.6 - (i % 2) * 0.8, i % 2 ? C.hair : C.hair2);
      }
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
        v.box(s * 3.15, 3.6 - (k % 2) * 0.5, -3.8 + k * 1.3, 0.3, 2.4 + (k % 2) * 0.6, 1.2, k % 2 ? C.hair : C.fur2); // side fringe
      }
      v.box(0, 5.4, -5, 0.5, 2.6, 0.5, C.hair, { rx: 0.35 });                  // tail
      v.box(0, 4.6, -5.5, 0.8, 1, 0.8, C.hair2);
      // the head: a high dome of hair on top
      v.box(0, 6.4, 4.2, 4.2, 4.2, 3.2, C.fur);
      v.box(0, 10.6, 4, 3.6, 1.4, 2.8, C.hair);
      v.box(0, 12, 3.9, 2.6, 0.9, 2, C.hair2);
      v.box(0, 6.6, 5.85, 3.4, 3.6, 0.3, C.fur3);                              // the face
      v.box(0, 5.4, 5.3, 1.8, 0.7, 1.2, C.skin);                               // mouth, under the trunk
      for (const s of [-1, 1]) {
        v.box(s * 1.3, 8.4, 5.98, 0.5, 0.45, 0.1, '#0d0806');                 // small dark eyes
        v.box(s * 1.3, 8.9, 5.95, 1, 0.3, 0.3, C.hair);                        // heavy brows
        v.box(s * 2.25, 7.6, 3.4, 0.5, 2, 1.7, C.hair);                        // small furry ears
        // the tusk: sampled along a curve (forward and down out of the jaw, out to the side, then
        // sweeping up and back in), as a run of small blocks so it bends smoothly
        const pts = [[1.1, 6.2, 5.5], [1.5, 5.2, 6.9], [2.1, 4.7, 8.4], [2.4, 5.1, 9.8], [2.2, 6.2, 10.9], [1.6, 7.6, 11.5], [0.9, 8.9, 11.5]];
        let made = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const [ax, ay, az] = pts[k], [bx, by, bz] = pts[k + 1];
          const steps = Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.3);
          for (let j = 0; j < steps; j++, made++) {
            const t = j / steps;
            const size = Math.max(0.32, 0.8 - made * 0.0125);
            v.box(s * (ax + (bx - ax) * t), ay + (by - ay) * t - size / 2, az + (bz - az) * t, size, size, size, made % 6 < 3 ? C.tusk : C.tusk2);
          }
        }
      }
    },
    limbs: [
      // four thick legs, wrapped in hair, with toenails
      ...[[-1, 2.6, 0], [1, 2.6, Math.PI], [-1, -3.4, Math.PI], [1, -3.4, 0]].map(([side, z, phase]) => ({
        kind: 'swing', pivot: [side * 1.8, 4.4, z], amp: 0.4, phase,
        build(v) { v.box(0, -2.2, 0, 2.1, 2.4, 2.1, '#5e2618'); v.box(side * 0.3, -2.4, 0, 1.8, 1.6, 2.3, '#3a140c'); },
        lower: {
          pivot: [0, -2.1, 0], bend: -0.5,
          build(v) {
            v.box(0, -2.2, 0, 1.9, 2.3, 1.9, '#4c1d12');
            v.box(0, -2.25, 0, 2.3, 0.5, 2.3, '#2e1a14');                          // the foot
            for (const t of [-0.6, 0, 0.6]) v.box(t, -2.25, 1.15, 0.45, 0.35, 0.2, '#d8ccb0'); // toenails
          },
        },
      })),
      {
        // the trunk: a chain of pieces hanging from between the eyes, thinner towards the tip
        kind: 'trunk', pivot: [0, 7.4, 6], amp: 0,
        build() {},
        chain: Array.from({ length: 6 }, (_, i) => {
          const w = 1.5 - i * 0.16;
          return {
            offset: i === 0 ? [0, 0, 0] : [0, -1.15, 0],
            build(v) {
              v.box(0, -1.2, 0, w, 1.25, w, i % 2 ? '#4c1d12' : '#5a2418');
              v.box(0, -1.2, w / 2 - 0.05, w * 0.7, 1.2, 0.12, '#3a1e18');      // the wrinkled underside
              if (i === 5) v.box(0, -1.55, 0.1, w * 1.2, 0.45, w * 1.25, '#3a1e18'); // the tip
            },
          };
        }),
      },
    ],
  },

  // ---------------------------------------------------------------- stage 7: the sabre-tooth tiger
  tiger: {
    // A realistic sabre-tooth tiger: an orange coat with black stripes wrapping round it, a white
    // belly, chest, muzzle and cheek ruffs, heavy shoulders, amber eyes, and two long sabre fangs
    // reaching down from both sides of the upper jaw, past the chin. When angry it snarls, its jaw
    // dropping open under the fangs, and lunges; its striped, black-tipped tail lashes.
    body(v) {
      const C = {"fur":"#e07a26","fur2":"#c9661c","stripe":"#1c1410","white":"#f4ede0","cream":"#f2dcb8","nose":"#c8786a","eye":"#f2b21f","pupil":"#120c08","fang":"#f6f0dc","mouth":"#8a2a30","tongue":"#c0485a"};
      // the body: high, heavy shoulders, a long middle, the hips a little lower
      v.box(0, 2.6, -0.4, 3.4, 2.6, 6.4, C.fur);
      v.box(0, 2.8, 2.2, 3.8, 2.8, 2.4, C.fur);
      v.box(0, 2.4, -0.4, 2.6, 0.3, 6, C.white);                                // white belly
      v.box(0, 2.9, 3.42, 2.4, 2.2, 0.1, C.white);                              // white chest
      v.box(0, 3.9, 3.6, 2.5, 1.9, 1.5, C.fur);                                 // neck
      // stripes: across the back and down each side, slanting, closer together towards the hips
      for (let i = 0; i < 10; i++) {
        const z = -3.3 + i * 0.68;
        const top = z > 1 ? 5.6 : 5.2, half = z > 1 ? 1.9 : 1.7;
        v.box(0, top - 0.02, z, 1.6 + (i % 2) * 0.8, 0.08, 0.26, C.stripe);
        for (const s of [-1, 1]) {
          v.box(s * (half + 0.01), top - 1.7 - (i % 3) * 0.2, z + (i % 2 ? 0.15 : -0.1), 0.08, 1.6 + (i % 2) * 0.3, 0.24, C.stripe, { rx: 0.28 * s });
        }
      }
      for (const s of [-1, 1]) v.box(s * 1.91, 4.2, 2.6, 0.06, 0.9, 1.4, C.fur2);   // shoulder muscle shading
    },
    limbs: [
      // legs: thick and muscular, the front ones heavier, striped, with big paws and claws
      ...[[-1, 2.3, 0, 1.45], [1, 2.3, Math.PI, 1.45], [-1, -2.9, Math.PI, 1.25], [1, -2.9, 0, 1.25]].map(([side, z, phase, w]) => ({
        kind: 'swing', pivot: [side * 1.15, 2.8, z], amp: 0.65, phase,
        build(v) {
          v.box(0, -1.45, 0, w, 1.6, w + 0.1, '#e07a26');
          v.box(side * (w / 2 + 0.01), -1.1, 0, 0.06, 0.25, w * 0.8, '#1c1410');
          v.box(0, -1.45, w / 2 + 0.05, w * 0.6, 1.2, 0.08, '#f4ede0');           // pale inner leg
        },
        lower: {
          pivot: [0, -1.4, 0], bend: z > 0 ? 0.8 : -0.8,
          build(v) {
            v.box(0, -1.3, 0, w - 0.25, 1.35, w - 0.15, '#c9661c');
            v.box(side * ((w - 0.25) / 2 + 0.01), -0.8, 0, 0.06, 0.22, w * 0.6, '#1c1410');
            v.box(0, -1.45, 0.3, w + 0.05, 0.55, w + 0.45, '#e07a26');                // the paw
            for (const t of [-0.4, 0, 0.4]) v.box(t * w, -1.45, 0.55 + w / 2, 0.16, 0.22, 0.3, '#ece6d6'); // claws
          },
        },
      })),
      // the head: sways and lunges, its jaw drops open in a snarl when angry
      {
        kind: 'sway', pivot: [0, 4.7, 4.1], amp: 0.12, strike: 0.25,
        build(v) {
          const C = {"fur":"#e07a26","fur2":"#c9661c","stripe":"#1c1410","white":"#f4ede0","cream":"#f2dcb8","nose":"#c8786a","eye":"#f2b21f","pupil":"#120c08","fang":"#f6f0dc","mouth":"#8a2a30","tongue":"#c0485a"};
          v.box(0, -1.2, 1.1, 2.9, 2.4, 2.5, C.fur);                               // the head
          v.box(0, 1.2, 1, 2.3, 0.35, 2, C.fur2);                                  // top of the head
          for (const s of [-1, 1]) {
            v.box(s * 1.5, -1.3, 0.9, 0.55, 1.7, 1.8, C.white);                    // cheek ruffs
            v.box(s * 1.55, -0.6, 1.3, 0.5, 0.18, 0.9, C.stripe);                  // cheek stripes
            v.box(s * 1, 1.1, 0.5, 0.75, 0.75, 0.3, C.fur);                        // ears
            v.box(s * 1, 1.15, 0.67, 0.42, 0.45, 0.06, C.white);
            v.box(s * 1, 1.1, 0.33, 0.6, 0.6, 0.06, C.stripe);                     // black backs of the ears
            v.box(s * 0.68, 0.12, 2.36, 0.55, 0.36, 0.06, C.eye);                  // amber eyes
            v.box(s * 0.68, 0.12, 2.4, 0.14, 0.34, 0.03, C.pupil);
            v.box(s * 0.72, 0.6, 2.36, 0.75, 0.14, 0.06, C.stripe, { rz: s * -0.25 }); // a frowning brow
            v.box(s * 0.48, -1.32, 2.92, 0.72, 0.62, 0.2, C.white);                // whisker pads
            for (let k = 0; k < 3; k++) v.box(s * 0.72, -1.15 - k * 0.15, 3.03, 0.5, 0.04, 0.04, '#6a5a50'); // whisker spots
          }
          for (let k = 0; k < 3; k++) v.box(0, 0.75 + k * 0.17, 2.34 - k * 0.05, 0.9 - k * 0.25, 0.08, 0.06, C.stripe); // forehead stripes
          v.box(0, -0.85, 2.45, 1.1, 0.95, 1.1, C.fur);                            // the bridge of the nose
          v.box(0, -0.35, 2.98, 0.62, 0.38, 0.14, C.nose);                          // nose
          v.box(0, -1.45, 2.5, 1.5, 0.35, 1.2, C.white);                            // upper lip
          v.box(0, -1.55, 1.9, 1.3, 0.12, 1.4, C.mouth);                            // inside the mouth
          // the sabre fangs: long, curving a little back, reaching well below the chin
          for (const s of [-1, 1]) {
            const pts = [[0.55, -1.45, 2.8], [0.6, -2.3, 2.85], [0.62, -3.05, 2.7], [0.6, -3.7, 2.45]];
            let made = 0;
            for (let k = 0; k < pts.length - 1; k++) {
              const [ax, ay, az] = pts[k], [bx, by, bz] = pts[k + 1];
              const steps = Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.16);
              for (let j = 0; j < steps; j++, made++) {
                const t = j / steps;
                const size = Math.max(0.12, 0.36 - made * 0.015);
                v.box(s * (ax + (bx - ax) * t), ay + (by - ay) * t - size / 2, az + (bz - az) * t, size, size, size * 1.2, C.fang);
              }
            }
          }
        },
        lower: {
          pivot: [0, -1.6, 1.1], mode: 'jaw', open: 0.55,
          build(v) {
            const C = {"fur":"#e07a26","fur2":"#c9661c","stripe":"#1c1410","white":"#f4ede0","cream":"#f2dcb8","nose":"#c8786a","eye":"#f2b21f","pupil":"#120c08","fang":"#f6f0dc","mouth":"#8a2a30","tongue":"#c0485a"};
            v.box(0, -0.6, 0.85, 1.35, 0.55, 1.7, C.white);                         // the chin
            v.box(0, -0.06, 0.85, 1.1, 0.1, 1.5, C.tongue);
            for (const s of [-1, 1]) v.box(s * 0.45, 0, 1.55, 0.14, 0.24, 0.14, C.fang); // small lower teeth
          },
        },
      },
      // the tail: a chain of pieces, ringed in black with a black tip, hanging then curling up
      {
        kind: 'tail', pivot: [0, 4.7, -3.5], amp: 0.15,
        build() {},
        chain: Array.from({ length: 8 }, (_, i) => ({
          offset: i === 0 ? [0, 0, 0] : [0, 0, -0.85],
          build(v) {
            const w = 0.52 - i * 0.025;
            v.box(0, -w / 2, -0.45, w, w, 0.95, i === 7 || i % 2 ? '#1c1410' : '#e07a26');
          },
        })),
      },
    ],
  },

  // ---------------------------------------------------------------- stage 8: the three-headed dragon
  // A three-headed dragon: a heavy scaled body with a pale plated belly and spines down its back,
  // big bat wings, a long tail ending in a spade, and three long necks rising from its shoulders, each
  // with its own dragon head (purple, red, green) with horns, a frill, teeth and a jaw that opens. Each
  // head breathes fire from its mouth (mouth: where the flames come out, see AnimalView).
  hydra: {
    body(v) {
      const S = '#3a2a6a', S2 = '#4a3480', PL = '#a898cc', D = '#22183e';
      v.box(0, 3.2, -0.8, 4.8, 3.6, 6.6, S);                                   // the body
      v.box(0, 3.4, 2.3, 4.2, 3.4, 1.8, S2);                                   // chest
      v.box(0, 5.6, 2.2, 5, 1.6, 2.2, S);                                      // shoulders, where the necks rise
      for (let i = 0; i < 6; i++) v.box(0, 2.9 + i * 0.55, 3.22, 2.8 - Math.abs(i - 2.5) * 0.2, 0.5, 0.14, i % 2 ? PL : '#bcaedc'); // belly plates
      v.box(0, 2.9, -0.8, 3, 0.3, 6, PL);
      for (let i = 0; i < 8; i++) v.box(0, 6.6 - (i > 4 ? (i - 4) * 0.3 : 0), -3.6 + i * 0.85, 0.45, 1 - i * 0.04, 0.8, D, { rx: -0.5 }); // spines
      for (const s of [-1, 1]) v.box(s * 2.42, 3.6, -0.8, 0.06, 2.4, 5.4, S2);    // scale shading on the flanks
    },
    limbs: (() => {
      const S = '#3a2a6a', D = '#22183e', CLAW = '#e8e0d0';
      const parts = [];
      // four heavy legs with claws
      for (const [side, z, phase] of [[-1, 1.8, 0], [1, 1.8, Math.PI], [-1, -2.8, Math.PI], [1, -2.8, 0]]) {
        parts.push({
          kind: 'swing', pivot: [side * 1.8, 3.4, z], amp: 0.5, phase,
          build(v) { v.box(0, -1.5, 0, 1.7, 1.9, 1.8, S); },
          lower: {
            pivot: [0, -1.5, 0], bend: -0.7,
            build(v) {
              v.box(0, -1.6, 0, 1.4, 1.7, 1.4, '#2e2258');
              v.box(0, -1.9, 0.35, 1.8, 0.5, 2.1, D);
              for (const t of [-0.55, 0, 0.55]) v.box(t, -1.9, 1.5, 0.3, 0.3, 0.6, CLAW, { rx: 0.4 });
            },
          },
        });
      }
      // the wings: bone arms with long fingers and the skin between them, beating slowly
      for (const side of [-1, 1]) {
        parts.push({
          kind: 'flap', pivot: [side * 2.3, 6.2, -0.6], amp: 0.5, side,
          build(v) {
            v.box(side * 2.4, 0, 0, 4.8, 0.7, 0.7, D, { rz: side * 0.5 });
            v.box(side * 5.8, 2.2, 0, 3.4, 0.55, 0.55, D, { rz: side * 0.15 });
            v.box(side * 7.6, 2.4, 0, 0.5, 1.1, 0.5, CLAW);
            for (const [ang, len, i] of [[-0.45, 2.8, 0], [0.2, 3.8, 1], [0.75, 4.2, 2], [1.2, 4, 3]]) {
              v.box(side * (7.5 + Math.cos(ang) * len / 2), 2.4 - Math.sin(ang) * len / 2, -0.1 - i * 0.12, len, 0.32, 0.32, D, { rz: side * -ang });
            }
            for (let i = 0; i < 9; i++) {
              const drop = 1.5 + i * 0.5, along = 1.2 + i * 0.8;
              v.box(side * along, 2.3 - drop - (i < 3 ? 1.4 - i * 0.45 : 0), -0.2, 0.85, drop + (i < 3 ? 1.4 - i * 0.45 : 0), 0.14, i < 3 ? '#2a1a4a' : i % 2 ? '#4a2a7a' : '#5a3a8a');
            }
          },
        });
      }
      // the tail: a chain of pieces with spines and a spade at the tip
      parts.push({
        kind: 'tail', pivot: [0, 4.2, -4], amp: 0.12,
        build() {},
        chain: Array.from({ length: 8 }, (_, i) => ({
          offset: i === 0 ? [0, 0, 0] : [0, 0, -1.05],
          build(v) {
            const w = 1.6 - i * 0.15;
            v.box(0, -w / 2, -0.55, w, w * 0.85, 1.15, i % 2 ? S : '#2e2258');
            v.box(0, w * 0.35, -0.55, 0.3, 0.5, 0.5, D, { rx: -0.5 });
            if (i === 7) { v.box(0, -0.3, -1.6, 1.8, 0.3, 1.4, D, { ry: Math.PI / 4 }); }
          },
        })),
      });
      // the three necks and heads: each rises from the shoulders, curving forward, its head looking out
      [[-1, '#5a3a9a', '#3e2470', 0], [0, '#8a2a3a', '#5a1424', 1.8], [1, '#3a6a3a', '#244a24', 3.6]].forEach(([side, C, CD, phase]) => {
        const x0 = side * 1.6;
        const hx = side * 3.2, hy = 7.4, hz = 2.6;  // where the head sits (limb coordinates)
        parts.push({
          kind: 'sway', pivot: [x0, 6.2, 2.4], amp: 0.22, strike: 0.22, phase,
          build(v) {
            // the neck: pieces rising and leaning out to the side, then forward
            for (let i = 0; i < 7; i++) {
              const t = i / 6;
              const w = 1.5 - t * 0.35;
              v.box(side * (Math.sin(t * 1.4) * 3.2 * 0.9), t * 6.6, Math.sin(t * Math.PI) * -0.6 + t * 1.4, w, 1.15, w, i % 2 ? C : CD);
              v.box(side * (Math.sin(t * 1.4) * 3.2 * 0.9), t * 6.6 + 0.1, Math.sin(t * Math.PI) * -0.6 + t * 1.4 + w / 2, w * 0.6, 1, 0.1, '#bcaedc'); // throat plates
            }
            // the head: skull, brow ridges, long snout, nostrils, horns and a frill
            v.box(hx, hy - 1.1, hz, 2, 1.8, 2.4, C);
            v.box(hx, hy - 1.05, hz + 1.9, 1.5, 1, 1.6, C);                      // the snout
            v.box(hx, hy - 0.1, hz + 1.6, 1.2, 0.3, 1.8, CD);
            for (const s of [-1, 1]) {
              v.box(hx + s * 0.65, hy + 0.05, hz + 0.9, 0.7, 0.3, 0.9, CD, { rz: s * -0.3 }); // brows
              v.box(hx + s * 1.02, hy - 0.35, hz + 0.9, 0.1, 0.35, 0.55, '#ffd21f');          // eyes
              v.box(hx + s * 1.05, hy - 0.35, hz + 0.9, 0.08, 0.35, 0.14, '#1a0a00');         // slit pupils
              v.box(hx + s * 0.35, hy - 0.4, hz + 2.72, 0.2, 0.16, 0.06, '#120a14');          // nostrils
              v.box(hx + s * 0.7, hy + 0.4, hz - 0.6, 0.4, 0.4, 2, CLAW, { rx: 0.55, ry: s * -0.2 }); // horns, swept back
              v.box(hx + s * 0.8, hy + 1.1, hz - 1.6, 0.3, 0.3, 0.9, CLAW, { rx: -0.2 });
              v.box(hx + s * 1.15, hy - 1, hz - 0.5, 0.15, 1.4, 1.2, CD, { ry: s * 0.4 }); // the frill
              for (let k = 0; k < 4; k++) v.box(hx + s * 0.55, hy - 1.35, hz + 1.3 + k * 0.4, 0.14, 0.32, 0.14, CLAW); // upper teeth
            }
            v.box(hx, hy - 1.15, hz + 1.5, 1.2, 0.1, 2, '#6a1424');              // inside the mouth
          },
          // the lower jaw, hinged at the back of the head
          lower: {
            pivot: [hx, hy - 1.2, hz - 0.2], mode: 'jaw', open: 0.6,
            build(v) {
              v.box(0, -0.55, 1.6, 1.3, 0.5, 2.6, C);
              v.box(0, -0.06, 1.6, 1.1, 0.08, 2.4, '#8a2a3a');
              for (const s of [-1, 1]) for (let k = 0; k < 3; k++) v.box(s * 0.5, 0, 1.8 + k * 0.5, 0.12, 0.28, 0.12, CLAW);
            },
          },
          mouth: [hx, hy - 1.15, hz + 2.75],
        });
      });
      return parts;
    })(),
  },

  // ---------------------------------------------------------------- the final boss: the void dragon
  // The Void Dragon, the final stage's protector: a realistic dragon in black scales with deep purple
  // shading and glowing violet accents, standing on four clawed legs, with HUGE bat wings, a long tail
  // with a blade at its tip, a horned head with glowing purple eyes, and a jaw that opens. It spits
  // balls of thunder from its mouth (breath: 'thunder', see AnimalView) that fly up into the sky and
  // crash down onto the ground as lightning.
  voidDragon: {
    body(v) {
      const S = '#16111f', S2 = '#221a30', PL = '#3a2a52', GLOW = '#b04aff';
      v.box(0, 3.4, -0.8, 4.6, 3.6, 7.2, S);                                   // the body
      v.box(0, 3.6, 2.6, 4.2, 3.6, 1.8, S2);                                   // chest
      v.box(0, 5.8, 2.2, 4.4, 1.4, 2.4, S);                                    // shoulders
      for (let i = 0; i < 7; i++) v.box(0, 3.1 + i * 0.52, 3.52, 2.8 - Math.abs(i - 3) * 0.2, 0.46, 0.14, i % 2 ? PL : '#4a3666'); // belly plates
      v.box(0, 3.1, -0.8, 3, 0.3, 6.6, PL);
      for (let i = 0; i < 9; i++) {                                              // spines down the back, tipped with violet
        const z = -4 + i * 0.85, y = 7 - (i < 3 ? (3 - i) * 0.25 : 0);
        v.box(0, y, z, 0.5, 1.1, 0.8, S2, { rx: -0.5 });
        v.box(0, y + 0.9, z - 0.45, 0.3, 0.4, 0.3, GLOW, { rx: -0.5 });
      }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) v.box(s * 2.32, 3.8 + i * 0.7, -2.6 + i * 1.2, 0.06, 0.25, 1.8, GLOW); // glowing scale lines
    },
    limbs: (() => {
      const S = '#16111f', S2 = '#221a30', GLOW = '#b04aff', CLAW = '#d8d0e8';
      const parts = [];
      // four powerful legs with long claws
      for (const [side, z, phase] of [[-1, 2, 0], [1, 2, Math.PI], [-1, -3, Math.PI], [1, -3, 0]]) {
        parts.push({
          kind: 'swing', pivot: [side * 1.9, 3.6, z], amp: 0.5, phase,
          build(v) { v.box(0, -1.6, 0, 1.8, 2, 1.9, S); v.box(side * 0.92, -1.2, 0, 0.06, 0.3, 1.2, GLOW); },
          lower: {
            pivot: [0, -1.6, 0], bend: -0.7,
            build(v) {
              v.box(0, -1.7, 0, 1.5, 1.8, 1.5, S2);
              v.box(0, -2, 0.4, 1.9, 0.5, 2.2, S);
              for (const t of [-0.6, 0, 0.6]) v.box(t, -2, 1.6, 0.3, 0.32, 0.8, CLAW, { rx: 0.45 });
            },
          },
        });
      }
      // HUGE wings: a bone arm reaching up and out, five long fingers fanning from the wrist, the
      // skin stretched between them (dark, with violet edges); they beat slowly, hard when it chases
      for (const side of [-1, 1]) {
        parts.push({
          kind: 'flap', pivot: [side * 2.2, 6.6, -0.4], amp: 0.55, side,
          build(v) {
            v.box(side * 3.6, 0.4, 0, 7.2, 0.9, 0.9, S2, { rz: side * 0.55 });    // upper arm, rising
            v.box(side * 8.8, 3.6, 0, 5.6, 0.75, 0.75, S2, { rz: side * 0.12 }); // forearm
            v.box(side * 11.6, 4, 0, 0.7, 1.6, 0.7, CLAW);                       // the wrist claw
            const fingers = [[-0.55, 4.5], [0.05, 6.6], [0.55, 7.6], [1, 7.4], [1.4, 6]];
            fingers.forEach(([ang, len], i) => {
              v.box(side * (11.4 + Math.cos(ang) * len / 2), 3.9 - Math.sin(ang) * len / 2, -0.15 - i * 0.12, len, 0.42, 0.42, S, { rz: side * -ang });
            });
            // the skin: strips from the arm down to the finger tips, hanging lower further out
            for (let i = 0; i < 15; i++) {
              const along = 1.2 + i * 1.05;
              const base = along < 7 ? 0.4 + along * 0.45 : 3.6;
              const drop = 2 + i * 0.62;
              v.box(side * along, base - drop, -0.3, 1.1, drop, 0.16, i % 2 ? '#241838' : '#2c1e44');
              v.box(side * along, base - drop, -0.25, 1.1, 0.3, 0.18, i % 3 === 0 ? GLOW : '#5a2a8a'); // the violet trailing edge
            }
          },
        });
      }
      // the tail: a long chain of pieces with glowing spines, ending in a blade
      parts.push({
        kind: 'tail', pivot: [0, 4.4, -4.4], amp: 0.14,
        build() {},
        chain: Array.from({ length: 10 }, (_, i) => ({
          offset: i === 0 ? [0, 0, 0] : [0, 0, -1.05],
          build(v) {
            const w = 1.7 - i * 0.13;
            v.box(0, -w / 2, -0.55, w, w * 0.85, 1.15, i % 2 ? S : S2);
            v.box(0, w * 0.35, -0.55, 0.25, 0.45, 0.4, GLOW, { rx: -0.5 });
            if (i === 9) v.box(0, -0.25, -1.7, 2.2, 0.3, 1.6, CLAW, { ry: Math.PI / 4 });
          },
        })),
      });
      // the neck and head: a long neck rising from the shoulders, the head held forward
      const hx = 0, hy = 6.6, hz = 4.4;
      parts.push({
        kind: 'sway', pivot: [0, 6.2, 2.6], amp: 0.16, strike: 0.2,
        build(v) {
          for (let i = 0; i < 6; i++) {
            const t = i / 5, w = 2.3 - t * 0.5;
            v.box(0, t * 5.6, t * 3.2 - Math.sin(t * Math.PI) * 0.6, w, 1.2, w, i % 2 ? S : S2);
            v.box(0, t * 5.6 + 0.1, t * 3.2 - Math.sin(t * Math.PI) * 0.6 + w / 2, w * 0.6, 1.05, 0.12, '#3a2a52'); // throat plates
            v.box(0, t * 5.6 + 0.5, t * 3.2 - Math.sin(t * Math.PI) * 0.6 - w / 2 - 0.2, 0.3, 0.7, 0.5, GLOW, { rx: -0.6 }); // neck spines
          }
          // the head
          v.box(hx, hy - 1.2, hz, 2.6, 2.2, 2.8, S);
          v.box(hx, hy - 1.15, hz + 2.2, 1.9, 1.2, 2, S);                          // long snout
          v.box(hx, hy - 0.05, hz + 2, 1.5, 0.3, 2, S2);
          for (const s of [-1, 1]) {
            v.box(hx + s * 0.85, hy + 0.05, hz + 1.1, 0.9, 0.35, 1.1, S2, { rz: s * -0.3 }); // heavy brows
            v.box(hx + s * 1.32, hy - 0.4, hz + 1.1, 0.1, 0.45, 0.75, '#d890ff');            // glowing PURPLE eyes
            v.box(hx + s * 1.35, hy - 0.4, hz + 1.1, 0.08, 0.45, 0.16, '#3a0a5a');           // slit pupils
            v.box(hx + s * 0.45, hy - 0.4, hz + 3.22, 0.22, 0.18, 0.06, '#0a0612');          // nostrils
            // horns: two big ones swept back and curving up, and smaller ones along the jaw
            v.box(hx + s * 0.9, hy + 0.5, hz - 0.8, 0.55, 0.55, 2.4, CLAW, { rx: 0.5, ry: s * -0.25 });
            v.box(hx + s * 1.1, hy + 1.4, hz - 2.2, 0.42, 0.42, 1.4, CLAW, { rx: -0.1, ry: s * -0.3 });
            v.box(hx + s * 1.2, hy + 1.6, hz - 3, 0.3, 0.3, 0.8, GLOW, { rx: -0.5 });
            for (let k = 0; k < 3; k++) v.box(hx + s * 1.35, hy - 1.7, hz - 0.2 + k * 0.6, 0.3, 0.3, 0.5, CLAW, { rz: s * 0.6 });
            for (let k = 0; k < 5; k++) v.box(hx + s * 0.7, hy - 1.75, hz + 1.4 + k * 0.42, 0.14, 0.36, 0.14, CLAW); // upper teeth
          }
          v.box(hx, hy - 1.7, hz + 1.6, 1.5, 0.1, 2.6, '#4a1a5a');                    // the glow inside the mouth
        },
        lower: {
          pivot: [hx, hy - 1.75, hz - 0.2], mode: 'jaw', open: 0.6,
          build(v) {
            v.box(0, -0.6, 1.8, 1.6, 0.55, 3, S);
            v.box(0, -0.06, 1.8, 1.3, 0.08, 2.8, '#6a2a8a');
            for (const s of [-1, 1]) for (let k = 0; k < 4; k++) v.box(s * 0.62, 0, 1.9 + k * 0.5, 0.12, 0.3, 0.12, CLAW);
          },
        },
        mouth: [hx, hy - 1.7, hz + 3.3],
        breath: 'thunder',
      });
      return parts;
    })(),
  },

  // ---------------------------------------------------------------- stage 9: the giant scorpion
  scorpion: {
    body(v) {
      const SHELL = '#16121a', RED = '#c8141e', GLOW = '#ff2a3a';
      v.box(0, 1.4, 0, 3.8, 1.4, 4.4, SHELL);                                 // body
      for (let i = 0; i < 3; i++) v.box(0, 2.8, -1.4 + i * 1.4, 3.4, 0.35, 1, i % 2 ? RED : SHELL); // banded back
      v.box(0, 1.3, 2.9, 2.6, 1.2, 1.6, SHELL);                               // head
      for (const s of [-1, 1]) v.box(s * 0.6, 2.2, 3.5, 0.4, 0.4, 0.1, GLOW); // red eyes
    },
    limbs: [
      // four legs each side, walking in a ripple
      ...[-1, 1].flatMap((side) => [-1.5, -0.5, 0.5, 1.5].map((z, i) => ({
        kind: 'scuttle', pivot: [side * 1.9, 1.8, z], amp: 0.35, phase: i * 1.6 + (side > 0 ? 0 : Math.PI), side,
        build(v) {
          v.box(side * 1, -0.2, 0, 2, 0.45, 0.45, '#16121a', { rz: side * -0.45 });
          v.box(side * 2.1, -1.2, 0, 0.4, 1.6, 0.4, '#c8141e', { rz: side * 0.25 });
        },
      }))),
      // the pincers, open and close
      ...[-1, 1].map((side) => ({
        kind: 'pinch', pivot: [side * 1.5, 1.6, 3.4], amp: 0.4, side,
        build(v) {
          v.box(side * 0.6, -0.2, 0.9, 0.8, 0.8, 1.8, '#16121a', { ry: side * 0.4 });
          v.box(side * 1, -0.3, 2.4, 1.8, 1.3, 1.6, '#c8141e');
          v.box(side * 0.6, 0.2, 3.5, 0.5, 0.5, 1.4, '#16121a');
          v.box(side * 1.4, -0.5, 3.5, 0.5, 0.5, 1.4, '#16121a');
        },
      })),
      // the tail: curls up and over the back, striking forward when angry
      {
        kind: 'sting', pivot: [0, 2, -2.2], amp: 0.35,
        build(v) {
          const segs = [[0, 0.4, -1, 0.3], [0, 1.6, -2, 0.8], [0, 3.2, -2.3, 1.4], [0, 4.8, -1.8, 2], [0, 6, -0.6, 2.6]];
          segs.forEach(([x, y, z, r], i) => v.box(x, y, z, 1.4 - i * 0.12, 1.3, 1.3, i % 2 ? '#c8141e' : '#16121a', { rx: r }));
          v.box(0, 6.2, 0.6, 0.6, 0.6, 1.6, '#ff2a3a', { rx: 2.6 });                 // the sting
        },
      },
    ],
  },

  // ---------------------------------------------------------------- stage 5: the king cobra
  // A realistic king cobra: dark olive-black scales crossed by pale yellow chevron bands, a cream
  // belly, rearing up with its wide hood spread. Its head has heavy brows over yellow slit eyes, and
  // when it is angry it gapes to show its fangs, flicks its black forked tongue and lunges forward.
  cobra: {
    body() {},                                     // all of it is jointed pieces
    limbs: (() => {
      const C = {
        body: '#26261a', body2: '#323222', dark: '#16160e', band: '#d6c46a', belly: '#e8dba0', bellyLine: '#c9b87a',
        hoodIn: '#d8c47c', hoodIn2: '#c4ae62', eye: '#ffcc00', pupil: '#0a0a06', mouth: '#b8283e', mouthDark: '#7a1426', fang: '#fffbea', tongue: '#151010',
      };
      const parts = [];
      // the body lying on the ground in an S-curve behind the raised neck, thinning to the tail; each
      // piece slides sideways in a travelling wave, so the coils ripple
      const pieces = 15;
      for (let i = 0; i < pieces; i++) {
        const w = 2.4 - i * 0.12;
        const x = Math.sin(i * 0.4) * 2.4; // a gentle S along the ground (pieces close enough to touch)
        const ry = Math.atan2(Math.cos(i * 0.4) * 0.4 * 2.4, 1.35);  // turned along the curve
        parts.push({
          kind: 'wave', pivot: [x, 0, -1.2 - i * 1.35], amp: 0.18 + i * 0.035, phase: i * 0.4, // small steps, so the pieces stay joined
          build(v) {
            v.box(0, 0, 0, w, w * 0.82, 2.3, i % 2 ? C.body : C.body2, { ry });
            v.box(0, -0.01, 0, w * 0.7, 0.14, 2.25, C.belly, { ry });
            if (i % 3 === 1) v.box(0, w * 0.82 - 0.05, 0, w * 0.9, 0.12, 0.45, C.band, { ry });      // a pale band across the back
            if (i % 3 === 1) for (const s of [-1, 1]) v.box(s * w * 0.48, 0.1, 0, 0.08, w * 0.7, 0.45, C.band, { ry });
          },
        });
      }
      // the raised neck, hood and head, swaying together (and lunging when angry); the lower jaw
      // opens on its own hinge
      parts.push({
        kind: 'sway', pivot: [0, 0, 0], amp: 0.2, strike: 0.32,
        build(v) {
          // the neck: rising from the ground, leaning back a little, then forward to the head
          for (let i = 0; i < 8; i++) {
            const y = i * 1.12, z = -0.5 - Math.sin((i / 7) * Math.PI) * 0.7 + i * 0.12;
            const w = 2.4 - i * 0.05;
            v.box(0, y, z, w, 1.2, w * 0.85, i % 2 ? C.body : C.body2);
            v.box(0, y + 0.05, z + w * 0.42, w * 0.62, 1.1, 0.12, C.belly);                      // belly plates
            v.box(0, y + 1.1, z + w * 0.43, w * 0.62, 0.08, 0.14, C.bellyLine);
            if (i % 2) v.box(0, y + 0.3, z - w * 0.43, w * 0.92, 0.4, 0.12, C.band);              // bands down the back
          }
          // the hood: a wide flat shield, dark behind with pale chevrons, cream in front, black rim
          const rows = [[5.4, 2.8], [6.2, 4.4], [7.0, 5.4], [7.8, 5.6], [8.6, 5], [9.3, 3.8], [9.9, 2.6]];
          for (const [y, w] of rows) {
            v.box(0, y, 0.15, w + 0.3, 0.82, 0.55, C.dark);                                     // rim
            v.box(0, y, 0.05, w, 0.82, 0.6, C.body);                                             // back of the hood
            v.box(0, y + 0.05, 0.42, w - 1.1, 0.75, 0.12, y > 6 && y < 9.5 ? C.hoodIn : C.hoodIn2); // front
          }
          for (let k = 0; k < 3; k++) {
            for (const s of [-1, 1]) v.box(s * (0.9 + k * 0.2), 6.2 + k * 1.2, -0.27, 1.8, 0.35, 0.1, C.band, { rz: s * 0.55 }); // chevrons
          }
          for (const s of [-1, 1]) v.box(s * 1.6, 7.4, 0.5, 0.18, 1.8, 0.08, C.hoodIn2);         // the hood's ribs
          // the head: long and flat, big plates on top, heavy brows giving an angry stare
          v.box(0, 9.7, 1.2, 2.3, 1.2, 3, C.body);
          v.box(0, 10.85, 1.1, 2, 0.25, 2.6, C.body2);                                          // crown plates
          v.box(0, 10.9, 1.9, 0.08, 0.2, 1.6, C.dark);
          v.box(0, 9.75, 2.75, 1.7, 0.95, 0.6, C.body2);                                        // the snout
          for (const s of [-1, 1]) {
            v.box(s * 0.95, 10.55, 1.75, 0.75, 0.32, 1.2, C.dark, { rz: s * -0.35 });           // brow ridge
            v.box(s * 1.17, 10.05, 1.85, 0.12, 0.55, 0.62, C.eye);                              // eye
            v.box(s * 1.2, 10.05, 1.85, 0.1, 0.55, 0.14, C.pupil);                              // slit pupil
            v.box(s * 0.4, 10.3, 3.06, 0.18, 0.14, 0.06, C.dark);                               // nostril
          }
          // inside the upper jaw: the pink mouth and the two long fangs hanging down
          v.box(0, 9.55, 1.6, 1.8, 0.16, 2.4, C.mouth);
          v.box(0, 9.6, 1.0, 1.4, 0.16, 1, C.mouthDark);
          for (const s of [-1, 1]) v.box(s * 0.55, 8.95, 2.65, 0.2, 0.65, 0.2, C.fang);
        },
        // the lower jaw, hinged at the back of the head
        lower: {
          pivot: [0, 9.6, 0.4], mode: 'jaw', open: 0.75,
          build(v) {
            v.box(0, -0.5, 1.2, 2, 0.5, 2.6, C.body2);
            v.box(0, -0.06, 1.2, 1.6, 0.12, 2.3, C.mouth);
            v.box(0, -0.58, 1.2, 1.5, 0.12, 2.4, C.belly);
            for (const s of [-1, 1]) for (let k = 0; k < 3; k++) v.box(s * 0.65, 0.05, 1.3 + k * 0.5, 0.1, 0.22, 0.1, C.fang); // small teeth
          },
        },
      });
      // the forked tongue, flicking out of the mouth (it sways with the head)
      parts.push({
        kind: 'sway', pivot: [0, 0, 0], amp: 0.2, strike: 0.32,
        build() {},
        lower: {
          pivot: [0, 9.45, 2.9], mode: 'flick',
          build(v) {
            v.box(0, 0, 0.6, 0.16, 0.1, 1.3, C.tongue);
            for (const s of [-1, 1]) v.box(s * 0.16, 0, 1.45, 0.1, 0.08, 0.6, C.tongue, { ry: s * 0.45 });
          },
        },
      });
      return parts;
    })(),
  },
};

export const hasRig = (type) => !!RIGS[type];

// Builds a guard: a group holding its body and its jointed limbs. Returns { group, limbs }.
export function createRig(type) {
  return buildRig(RIGS[type]);
}

// Builds any rig definition ({ body(v), limbs: [...] }): the guards here, and the pets (PetRigs.js).
export function buildRig(rig) {
  const group = new THREE.Group();
  const body = new Voxels();
  rig.body(body);
  if (body.positions.length) group.add(body.mesh({ receiveShadow: false }));
  if (rig.object) group.add(rig.object()); // smooth (non-block) parts
  const limbs = rig.limbs.map((limb) => {
    const v = new Voxels();
    limb.build(v);
    const pivot = new THREE.Group();
    pivot.position.set(...limb.pivot);
    if (v.positions.length) pivot.add(v.mesh({ receiveShadow: false })); // (a limb may be only a hinge for its lower part)
    if (limb.object) pivot.add(limb.object());
    group.add(pivot);
    let lower = null;
    if (limb.lower) {
      const lv = new Voxels();
      limb.lower.build(lv);
      lower = new THREE.Group();
      lower.position.set(...limb.lower.pivot);
      lower.add(lv.mesh({ receiveShadow: false }));
      pivot.add(lower);
    }
    // a chain: pieces each hinged on the end of the one before (a trunk, a tail)
    let chainNodes = null;
    if (limb.chain) {
      chainNodes = [];
      let parent = pivot;
      for (const piece of limb.chain) {
        const cv = new Voxels();
        piece.build(cv);
        const node = new THREE.Group();
        node.position.set(...piece.offset);
        if (cv.positions.length) node.add(cv.mesh({ receiveShadow: false }));
        parent.add(node);
        chainNodes.push(node);
        parent = node;
      }
    }
    // a mouth: where flames come out (it moves with the limb, i.e. with the head)
    let mouthNode = null;
    if (limb.mouth) {
      mouthNode = new THREE.Object3D();
      mouthNode.position.set(...limb.mouth);
      pivot.add(mouthNode);
    }
    return { ...limb, node: pivot, lowerNode: lower, chainNodes, mouthNode, rest: pivot.position.clone() };
  });
  return { group, limbs };
}

// Moves the limbs. t = the walk clock (runs faster with speed), move = 0 standing .. 1 walking,
// angry = chasing (bigger, faster moves).
// alertT: seconds since it noticed a thief (null when it has not): the mammoth's trunk slam.
export function animateRig(limbs, t, move, angry, time, alertT = null) {
  const big = angry ? 1.35 : 1;
  for (const l of limbs) {
    const n = l.node;
    switch (l.kind) {
      case 'swing':
        n.rotation.x = Math.sin(t + l.phase) * l.amp * move * big;
        // the knee / elbow bends while the limb swings forward, and straightens as it swings back
        if (l.lowerNode) l.lowerNode.rotation.x = (l.lower.base || 0) * Math.sign(l.lower.bend) + Math.max(0, Math.sin(t + l.phase + 0.6)) * l.lower.bend * move * big;
        break;
      case 'flap': n.rotation.z = l.side * (0.15 + Math.abs(Math.sin(time * (angry ? 14 : 3))) * l.amp * (angry ? 1 : 0.4)); break;
      case 'pinch': n.rotation.y = l.side * Math.abs(Math.sin(time * (angry ? 7 : 2))) * l.amp * big; break;
      case 'scuttle':
        n.rotation.z = l.side * Math.max(0, Math.sin(t * 1.6 + l.phase)) * l.amp * move;
        n.rotation.y = Math.sin(t * 1.6 + l.phase) * l.amp * 0.8 * move;
        break;
      case 'wave': n.position.x = l.rest.x + Math.sin(time * (2 + move * 4) - l.phase) * l.amp * (0.4 + move); break;
      case 'sway': {
        n.rotation.y = Math.sin(time * 1.6 + (l.phase || 0)) * l.amp;
        n.rotation.z = Math.sin(time * 1.1 + (l.phase || 0)) * l.amp * 0.4;
        // a striking snake lunges forward again and again while it is angry
        n.rotation.x = l.strike && angry ? Math.max(0, Math.sin(time * 4.2)) ** 3 * l.strike : 0;
        const low = l.lowerNode;
        if (low && l.lower.mode === 'jaw') {
          // gaping wide while angry (widest as it lunges), barely parted otherwise
          low.rotation.x = angry ? l.lower.open * (0.7 + 0.3 * Math.max(0, Math.sin(time * 4.2))) : 0.06 + Math.max(0, Math.sin(time * 0.7)) * 0.1;
        } else if (low && l.lower.mode === 'flick') {
          // the tongue darts out and back: quick flicks, faster when angry
          const f = Math.max(0, Math.sin(time * (angry ? 16 : 7))) * Math.max(0, Math.sin(time * (angry ? 2.2 : 1.1)) + 0.2);
          low.scale.z = 0.05 + Math.min(1, f) * 1.1;
          low.visible = low.scale.z > 0.12;
        }
        break;
      }
      case 'trunk': {
        // calm: hanging and swaying. Noticing a thief: curls up high (0..SLAM_AT), then slams straight
        // down onto the ground in front. Chasing: held forward, swinging.
        const nodes = l.chainNodes || [];
        let base, curl, sway;
        if (alertT !== null) {
          const up = Math.min(1, alertT / SLAM_AT);
          const ease = up * up * (3 - 2 * up);
          const down = alertT > SLAM_AT ? Math.min(1, (alertT - SLAM_AT) / 0.1) : 0;
          base = -1.0 * ease * (1 - down) - 0.55 * down;
          curl = -0.42 * ease * (1 - down) + 0.04 * down;
          sway = 0.02;
        } else if (angry) {
          base = -0.55 + Math.sin(time * 5) * 0.25;
          curl = -0.16;
          sway = 0.1;
        } else {
          base = 0.04 + Math.sin(time * 1.1) * 0.06;
          curl = -0.05;
          sway = 0.06;
        }
        nodes.forEach((nd, i) => {
          nd.rotation.x = (i === 0 ? base : curl) + (i > 0 ? Math.sin(time * 1.6 - i * 0.5) * sway : 0);
          nd.rotation.z = Math.sin(time * 0.9 - i * 0.4) * sway * 0.6;
        });
        break;
      }
      case 'tail': {
        // a long tail: drooping from the hips, the end curling up; it swings in a wave down its length,
        // and lashes fast when angry
        const nodes = l.chainNodes || [];
        const speed = angry ? 7 : 2.2, swing = angry ? 0.32 : l.amp;
        nodes.forEach((nd, i) => {
          nd.rotation.x = i === 0 ? -0.75 + (angry ? 0.35 : 0) : 0.17;
          nd.rotation.y = Math.sin(time * speed - i * 0.55) * swing;
        });
        break;
      }
      case 'wag': n.rotation.y = Math.sin(time * (angry ? 9 : 3)) * l.amp; break;
      case 'spin': n.rotation.y = time * l.amp * (angry ? 3 : 1); break;
      case 'steam': {
        // each puff drifts up from its cup, leaning outwards, growing and fading, then starts again
        const speed = angry ? 0.9 : 0.4;
        n.puffs ??= (() => { const list = []; n.traverse((o) => { if (o.userData.phase !== undefined) list.push(o); }); return list; })();
        for (const puff of n.puffs) {
          const d = puff.userData;
          const k = (time * speed + d.phase) % 1;
          const lean = k * 0.9;
          puff.position.set(d.x + Math.cos(d.a) * lean + Math.sin(time * 2 + d.phase * 9) * 0.15, d.y + k * 3.2, d.z + Math.sin(d.a) * lean);
          puff.scale.setScalar(0.35 + k * 0.9);
          puff.material.opacity = 0.55 * Math.min(1, k * 6) * (1 - k);
        }
        break;
      }
      case 'hover':
        // floating up and down, slowly turning to and fro; it spins round while chasing
        n.position.y = l.rest.y + Math.sin(time * 1.6) * l.amp;
        n.rotation.y = angry ? time * 3 : Math.sin(time * 0.6) * 0.35;
        n.rotation.z = Math.sin(time * 1.1) * 0.06;
        break;
      case 'zap': {
        // lightning every 3 seconds (more often while it chases): a bright flash, a flicker, gone;
        // each strike turned a different way round
        const every = angry ? 1.2 : 3;
        const k = time % every, strike = Math.floor(time / every);
        n.visible = k < 0.12 || (k > 0.2 && k < 0.42);
        n.rotation.y = strike * 2.17;
        break;
      }
      case 'sting': n.rotation.x = (angry ? Math.max(0, Math.sin(time * 5)) : Math.sin(time * 1.4) * 0.3) * l.amp; break;
      default: break;
    }
  }
}
