// The trail bought in the Trails Shop: a thick glowing band streaming behind the player as they move,
// fading out at its tail. Lives in world space (added to the scene, not to the player).
//
// It is two ribbons crossing along the path: one standing up and one lying flat, wide, at waist
// height. A single upright ribbon is seen edge-on from behind (where the camera is), as a thin line;
// with the flat one it reads as a thick band from every side. Still one small mesh per player, with
// its buffers made once and only refilled each frame, so it costs next to nothing.

import * as THREE from 'three';

const MAX_POINTS = 36;
const LIFE = 0.8;          // seconds a point of the ribbon lasts (a longer trail)
const MIN_STEP = 0.35;     // world units moved before a new point is added
const BOTTOM = 0.3, TOP = 3.8;   // the upright ribbon, from the ground up
const MID = 1.9;                 // the flat ribbon's height
const HALF_WIDTH = 1.5;          // and its half width

export class TrailRibbon {
  constructor() {
    this.points = []; // { x, y, z, age }
    this.style = null;
    this.colors = [];
    const geometry = new THREE.BufferGeometry();
    // 4 vertices a point: upright bottom, upright top, flat left, flat right
    this.positions = new Float32Array(MAX_POINTS * 4 * 3);
    this.vertexColors = new Float32Array(MAX_POINTS * 4 * 4);
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.vertexColors, 4));
    const index = [];
    for (let i = 0; i < MAX_POINTS - 1; i++) {
      const a = i * 4, b = a + 4;
      index.push(a, a + 1, b, a + 1, b + 1, b);             // the upright ribbon
      index.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); // the flat ribbon
    }
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  // style: a TRAILS entry, or null for none
  setStyle(style) {
    if (style?.id === this.style?.id) return;
    this.style = style;
    this.colors = (style?.colors || []).map((c) => new THREE.Color(c));
    this.points.length = 0;
    this.mesh.visible = !!style;
  }

  update(dt, pos) {
    if (!this.style) return;
    for (const p of this.points) p.age += dt;
    while (this.points.length && this.points[0].age > LIFE) this.points.shift();
    const last = this.points[this.points.length - 1];
    if (!last || Math.hypot(pos.x - last.x, pos.z - last.z, pos.y - last.y) > MIN_STEP) {
      this.points.push({ x: pos.x, y: pos.y, z: pos.z, age: 0 });
      if (this.points.length > MAX_POINTS) this.points.shift();
    } else {
      last.x = pos.x; last.y = pos.y; last.z = pos.z; // the head follows the player
    }
    this.build();
  }

  build() {
    const n = this.points.length;
    const g = this.mesh.geometry;
    const zebra = this.style.id === 'zebra';
    const count = this.colors.length;
    for (let i = 0; i < MAX_POINTS; i++) {
      const p = this.points[Math.min(i, n - 1)] || { x: 0, y: -999, z: 0, age: LIFE };
      // the flat ribbon spreads sideways, across the way the trail runs here
      const a = this.points[Math.max(0, Math.min(i, n - 1) - 1)] || p;
      const b = this.points[Math.min(n - 1, i + 1)] || p;
      let dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      // t: 0 at the tail .. 1 at the head; the band narrows towards the tail
      const t = n > 1 ? Math.min(1, i / (n - 1)) : 1;
      const w = HALF_WIDTH * (0.35 + 0.65 * t);
      const k = i * 12;
      this.positions.set([
        p.x, p.y + BOTTOM, p.z,
        p.x, p.y + TOP, p.z,
        p.x - dz * w, p.y + MID, p.z + dx * w,
        p.x + dz * w, p.y + MID, p.z - dx * w,
      ], k);
      // colour along the ribbon (stripes for zebra, a blend for the others), fading at the tail.
      // Clamped: the unused slots past the newest point (i >= n) must not give a negative colour index.
      const c = zebra
        ? this.colors[Math.floor(i / 2) % 2]
        : this.colors[Math.max(0, Math.min(count - 1, Math.floor((1 - t) * count)))];
      const alpha = i < n ? Math.max(0, 1 - p.age / LIFE) * 0.9 * Math.min(1, t * 1.5 + 0.2) : 0;
      const ck = i * 16;
      const shades = [alpha, alpha * 0.55, alpha * 0.8, alpha * 0.8]; // the upright one lighter at its top edge
      for (let v = 0; v < 4; v++) {
        this.vertexColors[ck + v * 4] = c.r;
        this.vertexColors[ck + v * 4 + 1] = c.g;
        this.vertexColors[ck + v * 4 + 2] = c.b;
        this.vertexColors[ck + v * 4 + 3] = shades[v];
      }
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
