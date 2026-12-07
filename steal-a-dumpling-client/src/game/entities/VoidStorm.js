// The final stage's storm: lightning bolts striking the ground out of the purple clouds (and wherever
// the Void Dragon's thunder balls land). A few bolts are made once and reused, each a jagged chain of
// thin glowing boxes with a brighter core, drawn for a moment and flickering out; nothing is created
// while playing, so it never makes the game lag.

import * as THREE from 'three';
import { glowMap } from './Effects.js';

const SEGMENTS = 12;
const BOLTS = 3;
const LIFE = 0.32;          // seconds a bolt is seen
const box = new THREE.BoxGeometry(1, 1, 1);
// the bolts' colours: purple in the final stage; the sky stage's storm passes its own (white-blue)
const PURPLE = { outer: '#b86aff', core: '#f4e8ff', glow: '#c88aff' };
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

function makeBolt(scene, colors) {
  const outerMaterial = new THREE.MeshBasicMaterial({ color: colors.outer, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const coreMaterial = new THREE.MeshBasicMaterial({ color: colors.core, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const group = new THREE.Group();
  const outer = [], core = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const o = new THREE.Mesh(box, outerMaterial);
    const c = new THREE.Mesh(box, coreMaterial);
    o.frustumCulled = c.frustumCulled = false;
    group.add(o, c);
    outer.push(o);
    core.push(c);
  }
  // the glow where it hits the ground
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: colors.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  group.add(glow);
  group.visible = false;
  scene.add(group);
  return { group, outer, core, glow, life: 0 };
}

export class VoidStorm {
  constructor(scene, colors = PURPLE) {
    this.bolts = Array.from({ length: BOLTS }, () => makeBolt(scene, colors));
    this.next = 0;
  }

  // A bolt from `height` above (x, z) down to the ground there; thickness follows its size.
  strike(x, z, height = 260, thickness = 2.2) {
    const bolt = this.bolts[this.next];
    this.next = (this.next + 1) % this.bolts.length;
    let px = x + (Math.random() - 0.5) * height * 0.15, py = height, pz = z + (Math.random() - 0.5) * height * 0.15;
    for (let i = 0; i < SEGMENTS; i++) {
      const t = (i + 1) / SEGMENTS;
      // zig-zag down to exactly (x, 0, z) at the end
      const wob = (1 - t) * height * 0.08;
      const nx = i === SEGMENTS - 1 ? x : x + (Math.random() - 0.5) * wob * 2 + (px - x) * 0.3;
      const nz = i === SEGMENTS - 1 ? z : z + (Math.random() - 0.5) * wob * 2 + (pz - z) * 0.3;
      const ny = height * (1 - t);
      _a.set(px, py, pz);
      _b.set(nx, ny, nz);
      const len = _a.distanceTo(_b);
      for (const [mesh, w] of [[bolt.outer[i], thickness * 2.6], [bolt.core[i], thickness]]) {
        mesh.position.copy(_a).lerp(_b, 0.5);
        mesh.scale.set(w, w, len + w * 0.5);
        mesh.lookAt(_b);
      }
      px = nx; py = ny; pz = nz;
    }
    bolt.glow.position.set(x, 2, z);
    bolt.glow.scale.setScalar(thickness * 24);
    bolt.group.visible = true;
    bolt.life = LIFE;
    return bolt;
  }

  update(dt) {
    for (const bolt of this.bolts) {
      if (!bolt.group.visible) continue;
      bolt.life -= dt;
      if (bolt.life <= 0) { bolt.group.visible = false; continue; }
      // it flickers: on, a quick dip, on again, then fades
      const k = bolt.life / LIFE;
      const flicker = k > 0.55 && k < 0.7 ? 0.25 : 1;
      bolt.group.children.forEach((c) => { c.visible = flicker > 0.5 || c.isSprite; });
      bolt.glow.material.opacity = k;
    }
  }
}
