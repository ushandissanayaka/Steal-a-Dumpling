// A long trail of bright yellow chevrons on the ground, flowing from the player along the way to
// what to do next (GuideRoute: through the gap in the wall, in at a frame's way in...). The trail
// turns where the path turns, each chevron easing round the corner, so a new player can always
// see where to go, however far it is. Each chevron has a dark outline and a soft glow so it stands
// out on any ground, and they pulse gently. All of them are drawn in three draw calls (instanced).

import * as THREE from 'three';
import { glowMap } from './Effects.js';
import { guideRoute } from '../systems/GuideRoute.js';

const MAX = 44;          // chevrons at most: the trail reaches about MAX * SPACING ahead
const SPACING = 9;
const START = 5;         // first chevron this far ahead of the player
const STOP_SHORT = 7;    // none this close to the goal
const SPEED = 8;         // units per second the chevrons flow
const HEIGHT = 0.35;
const SIZE = 1.45;
const TURN = 7;          // chevrons ease round a corner over this distance either side of it
const COLOR = '#fff23a';
const OUTLINE = '#3a2a00';

function chevronGeometry(grow = 0) {
  const s = new THREE.Shape();
  s.moveTo(0, 2 + grow * 1.6);
  s.lineTo(3 + grow, -1);
  s.lineTo(3 + grow, -2.7 - grow);
  s.lineTo(0, 0.3 - grow * 0.4);
  s.lineTo(-3 - grow, -2.7 - grow);
  s.lineTo(-3 - grow, -1);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2); // flat on the ground, pointing at -Z
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const headingOf = (dx, dz) => Math.atan2(-dx, -dz);
const lerpAngle = (a, b, t) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export class GuideArrows {
  constructor(scene) {
    const make = (geometry, material, y, order) => {
      const mesh = new THREE.InstancedMesh(geometry.translate(0, y, 0), material, MAX);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // the trail spans far: its bounds change every frame
      mesh.renderOrder = order; // glow, then outline, then the yellow on top
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.glow = make(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      map: glowMap(), color: COLOR, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }), -0.04, 1);
    this.outline = make(chevronGeometry(0.55), new THREE.MeshBasicMaterial({ color: OUTLINE, transparent: true, opacity: 0.85, depthWrite: false, fog: false }), -0.02, 2);
    this.arrow = make(chevronGeometry(), new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, depthWrite: false, fog: false }), 0, 3);
    this.meshes = [this.glow, this.outline, this.arrow];
    this.flow = 0;
    this.time = 0;
  }

  // target: { x, z } or null; groundAt(x, z): the floor height there
  update(dt, from, target, groundAt = null) {
    this.time += dt;
    this.flow = (this.flow + dt * SPEED) % SPACING;
    let count = 0;
    if (target) {
      // the path's legs, each with its length and heading
      const pts = guideRoute(from, target);
      const legs = [];
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i].x - pts[i - 1].x, dz = pts[i].z - pts[i - 1].z;
        const len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        legs.push({ x: pts[i - 1].x, z: pts[i - 1].z, ux: dx / len, uz: dz / len, len, at: total, heading: headingOf(dx, dz) });
        total += len;
      }
      const end = total - STOP_SHORT;
      const reach = START + MAX * SPACING;
      let leg = 0;
      for (let along = START + this.flow; along < end && count < MAX; along += SPACING) {
        while (leg < legs.length - 1 && along > legs[leg].at + legs[leg].len) leg++;
        const L = legs[leg];
        const s = along - L.at;
        const x = L.x + L.ux * s, z = L.z + L.uz * s;
        // ease round the corners: blend into the next leg's heading near its start, out of the last one's
        let heading = L.heading;
        if (leg < legs.length - 1 && L.len - s < TURN) heading = lerpAngle(L.heading, legs[leg + 1].heading, 0.5 * (1 - (L.len - s) / TURN));
        else if (leg > 0 && s < TURN) heading = lerpAngle(legs[leg - 1].heading, L.heading, 0.5 + 0.5 * (s / TURN));
        // grow in near the player, shrink away at the goal and at the far end of the trail
        const k = Math.max(0, Math.min(1, (along - START) / SPACING, (end - along) / SPACING, (reach - along) / (SPACING * 3)));
        if (k <= 0.02) continue;
        _p.set(x, HEIGHT + (groundAt ? groundAt(x, z) : 0), z);
        _q.setFromAxisAngle(_up, heading);
        _s.setScalar(SIZE * (0.35 + 0.65 * k));
        _m.compose(_p, _q, _s);
        for (const mesh of this.meshes) mesh.setMatrixAt(count, _m);
        count++;
      }
    }
    for (const mesh of this.meshes) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count) mesh.instanceMatrix.needsUpdate = true;
    }
    this.glow.material.opacity = 0.6 * (0.85 + Math.sin(this.time * 5) * 0.15);
  }
}
