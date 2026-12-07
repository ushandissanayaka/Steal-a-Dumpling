// Stage 4 (the sky)'s whirlwinds: on each whirlwind's platform (built with the landmarks) a funnel of
// glowing white-blue wind spirals up, wider at the top, and spins; small islands fly round it.
// Built once from the landmark list; the returned update(time) turns them.

import * as THREE from 'three';
import { DECOR_TREES } from '../../shared/gameData.js';
import { Voxels } from '../util/bake.js';
import { floatingIsland } from './ForestLandmarks.js';
import { glowMap } from './Effects.js';

const FUNNEL_H = 46;          // how tall the funnel is
const FUNNEL_R = [3.5, 17];   // its radius at the bottom and the top
const TURNS = 2.4;            // how many times each band winds round
const BANDS = 3;
const SPIN = 1.4;             // radians a second
const ISLANDS = 4;

// see-through pale blue bands with a bright line along each (not additive: the stage is pale, so
// added light would turn them plain white)
const bandMaterial = new THREE.MeshBasicMaterial({
  color: '#8fd2ff', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide,
});
const coreMaterial = new THREE.MeshBasicMaterial({ color: '#e6faff', transparent: true, opacity: 0.9, depthWrite: false });

// One wind band: a flat ribbon winding up the funnel (wider as it climbs), and a bright thin line
// along its middle.
function band(phase) {
  const points = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const a = phase + t * TURNS * Math.PI * 2;
    const r = FUNNEL_R[0] + (FUNNEL_R[1] - FUNNEL_R[0]) * t ** 1.3;
    points.push(new THREE.Vector3(Math.cos(a) * r, 2 + t * FUNNEL_H, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const group = new THREE.Group();
  // the ribbon: a tube squashed flat so it reads as a sheet of wind
  const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 1.3, 6, false), bandMaterial);
  group.add(ribbon);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.22, 5, false), coreMaterial));
  return group;
}

function whirlwind(scene, t) {
  const root = new THREE.Group();
  root.position.set(t.x, 0, t.z);
  const funnel = new THREE.Group();
  for (let b = 0; b < BANDS; b++) funnel.add(band((b / BANDS) * Math.PI * 2));
  root.add(funnel);
  // a soft glow at its foot
  const foot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#bff4ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  foot.scale.set(26, 12, 1);
  foot.position.y = 4;
  root.add(foot);
  // islands flying round it, each at its own height and distance
  const orbit = new THREE.Group();
  let seed = Math.abs(Math.round(t.x * 13 + t.z * 7)) + 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const lit = new Voxels(), glow = new Voxels();
  const bobs = [];
  for (let i = 0; i < ISLANDS; i++) {
    const a = (i / ISLANDS) * Math.PI * 2;
    const h = 10 + i * 9 + rnd() * 4;
    const r = FUNNEL_R[0] + (FUNNEL_R[1] - FUNNEL_R[0]) * (h / FUNNEL_H) + 6;
    floatingIsland(lit, glow, Math.cos(a) * r, h, Math.sin(a) * r, 0.42 + rnd() * 0.2, rnd);
    bobs.push(rnd() * 6);
  }
  orbit.add(lit.mesh({ receiveShadow: false }));
  orbit.add(new THREE.Mesh(glow.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  root.add(orbit);
  scene.add(root);
  const dir = t.flip ? -1 : 1;
  return (time) => {
    funnel.rotation.y = time * SPIN * dir;
    orbit.rotation.y = time * SPIN * 0.3 * dir;
    orbit.position.y = Math.sin(time * 0.9 + bobs[0]) * 1.5;
    bandMaterial.opacity = 0.4 + Math.sin(time * 3) * 0.08;
    foot.material.opacity = 0.7 + Math.sin(time * 2.2) * 0.2;
  };
}

export function addWhirlwinds(scene) {
  const updates = DECOR_TREES.filter((t) => t.type === 'whirlwind').map((t) => whirlwind(scene, t));
  return (time) => { for (const u of updates) u(time); };
}
