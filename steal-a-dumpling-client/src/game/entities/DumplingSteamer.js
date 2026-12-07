// The Dumpling Steamer in the Starting Place: a huge round bamboo steamer (two woven baskets stacked
// on a red lacquered stand, a domed lid with a gold knob, a red band with gold trim), steaming gently
// all the time. Every STEAMER.everyMs the server sends a fresh batch: the lid jiggles over the last
// seconds, then pops up in a big puff of steam, the dumplings inside are seen for a moment, and they
// jump out to land round it (those are ground eggs: see Egg.js, src 'steamer'). Its sign says how
// long until the next batch, or how many dumplings are still lying there.

import * as THREE from 'three';
import { canvasTexture, FONT_TITLE } from '../util/canvasText.js';
import { glowMap } from './Effects.js';
import { addGlowRing } from './Shops.js';
import { liveLabel } from './WinterFusion.js';
import { STEAMER } from '../../shared/gameData.js';

const R = STEAMER.radius;      // the baskets' radius
const STAND_H = 1.6;           // the red stand under them
const TIER_H = 8.5;            // each basket's height
const TOP = STAND_H + TIER_H * 2;
const STEAM_PUFFS = 70;
const JIGGLE_SECONDS = 6;      // the lid starts rattling this long before a batch
const POP = { up: 0.22, hold: 1.4, down: 0.5 }; // the lid flying up, staying up, landing (seconds)

function bambooTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e2b56a';
  g.fillRect(0, 0, 512, 128);
  // the slats: a light middle, a dark seam between each
  for (let x = 0; x < 512; x += 16) {
    const grad = g.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#c99650');
    grad.addColorStop(0.3, '#f0c983');
    grad.addColorStop(0.7, '#e4b66c');
    grad.addColorStop(1, '#b98544');
    g.fillStyle = grad;
    g.fillRect(x, 0, 16, 128);
    g.fillStyle = '#8a5f2c';
    g.fillRect(x + 15, 0, 1.5, 128);
  }
  // the woven bands round the top and bottom
  for (const y of [8, 108]) {
    g.fillStyle = '#a8763a';
    g.fillRect(0, y, 512, 12);
    for (let x = 0; x < 512; x += 12) {
      g.fillStyle = (x / 12) % 2 ? '#c99650' : '#8f622c';
      g.fillRect(x, y + 2, 10, 8);
    }
  }
  const t = canvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(5, 1);
  return t;
}

function lidTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#dcae62';
  g.fillRect(0, 0, 256, 256);
  // a basket weave: little crossing strips in two shades
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const odd = ((x + y) / 16) % 2;
      g.fillStyle = odd ? '#f0c983' : '#c08a45';
      g.fillRect(x + 1, y + 1, odd ? 14 : 6, odd ? 6 : 14);
      g.fillStyle = odd ? '#b98544' : '#e8bd76';
      g.fillRect(x + (odd ? 1 : 8), y + (odd ? 8 : 1), odd ? 14 : 6, odd ? 6 : 14);
    }
  }
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 2);
  return t;
}

// The red band round the lower basket: gold trim, gold dots and little dumplings drawn in gold.
function bandTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#c8202c';
  g.fillRect(0, 0, 1024, 64);
  g.fillStyle = '#ffcf33';
  g.fillRect(0, 4, 1024, 5);
  g.fillRect(0, 55, 1024, 5);
  for (let i = 0; i < 8; i++) {
    const x = 64 + i * 128;
    // a dumpling: a round body with pleats on top
    g.beginPath();
    g.ellipse(x, 38, 22, 12, 0, Math.PI, 0);
    g.lineTo(x + 22, 40);
    g.lineTo(x - 22, 40);
    g.fill();
    for (let k = -2; k <= 2; k++) g.fillRect(x + k * 7 - 1.5, 22 + Math.abs(k) * 2, 3, 8);
    for (const dx of [-44, 44]) {
      g.beginPath();
      g.arc(x + dx, 32, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = canvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// A plump dumpling (for inside the steamer): a squashed white ball with pleats gathered on top.
function dumpling(scale) {
  const group = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: '#fbf4e4' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), skin);
  body.scale.set(1.25, 0.8, 1.25);
  body.position.y = 0.7;
  group.add(body);
  for (let i = 0; i < 6; i++) {
    const pleat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), skin);
    const a = (i / 6) * Math.PI * 2;
    pleat.position.set(Math.cos(a) * 0.25, 1.55, Math.sin(a) * 0.25);
    pleat.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    group.add(pleat);
  }
  group.scale.setScalar(scale);
  return group;
}

export function addDumplingSteamer(scene, physics, x, z) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  scene.add(root);

  const lacquer = new THREE.MeshLambertMaterial({ color: '#b8202c' });
  const gold = new THREE.MeshLambertMaterial({ color: '#ffcf33' });
  const rimMat = new THREE.MeshLambertMaterial({ color: '#b07a3c' });
  const bamboo = new THREE.MeshLambertMaterial({ map: bambooTexture() });
  const cyl = (r1, r2, h, mat, y, open = false, segs = 56) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, segs, 1, open), mat);
    m.position.y = y + h / 2;
    root.add(m);
    return m;
  };

  // the round red stand with a gold edge, and a soft round shadow of steam-warmed ground
  cyl(R + 4, R + 4.6, STAND_H, lacquer, 0);
  cyl(R + 4.2, R + 4.2, 0.35, gold, STAND_H - 0.2);
  // four little gold feet poking out of the stand
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 2.4), gold);
    foot.position.set(Math.cos(a) * (R + 4.4), 0.6, Math.sin(a) * (R + 4.4));
    foot.rotation.y = -a;
    root.add(foot);
  }

  // two stacked bamboo baskets, each with thick rims top and bottom
  for (let t = 0; t < 2; t++) {
    const y = STAND_H + t * TIER_H;
    cyl(R, R, TIER_H, bamboo, y);
    cyl(R + 0.55, R + 0.55, 1.1, rimMat, y);
    cyl(R + 0.55, R + 0.55, 1.1, rimMat, y + TIER_H - 1.1);
  }
  // the red band with gold dumplings round the lower basket
  const band = cyl(R + 0.2, R + 0.2, 2.6, new THREE.MeshLambertMaterial({ map: bandTexture() }), STAND_H + TIER_H * 0.5 - 1.3, true, 72);
  band.material.side = THREE.DoubleSide;

  // inside the top basket (seen when the lid flies up): a slatted floor and a few dumplings
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R - 0.3, 48), new THREE.MeshLambertMaterial({ color: '#d9a85e' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = TOP - 3;
  root.add(floor);
  const inside = new THREE.Group();
  inside.position.y = TOP - 3;
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2;
    const d = dumpling(2.1);
    if (i < 6) d.position.set(Math.cos(a) * 7.5, 0, Math.sin(a) * 7.5);
    d.rotation.y = a;
    inside.add(d);
  }
  inside.visible = false;
  root.add(inside);

  // the domed woven lid, its rim and a red-and-gold knob
  const lid = new THREE.Group();
  lid.position.y = TOP;
  root.add(lid);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.6, 56, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshLambertMaterial({ map: lidTexture() }));
  dome.scale.y = 0.42;
  lid.add(dome);
  const lidRim = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.9, R + 0.9, 1.4, 56), rimMat);
  lidRim.position.y = 0.3;
  lid.add(lidRim);
  const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.2, 24), lacquer);
  knobBase.position.y = (R + 0.6) * 0.42 + 0.4;
  lid.add(knobBase);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 14), gold);
  knob.position.y = knobBase.position.y + 1.9;
  lid.add(knob);

  const ring = addGlowRing(scene, x, z, R + 5, '#ffd27a');
  physics.addCircle(x, z, R + 4.5);

  // steam: soft white puffs rising from under the lid, drifting and growing as they fade
  const positions = new Float32Array(STEAM_PUFFS * 3);
  const puffs = Array.from({ length: STEAM_PUFFS }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0 }));
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const steamMat = new THREE.PointsMaterial({ map: glowMap(), size: 9, color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
  const steam = new THREE.Points(steamGeo, steamMat);
  steam.frustumCulled = false;
  root.add(steam);
  let emitCarry = 0;
  const emit = (n, strong = false) => {
    for (let k = 0; k < n; k++) {
      const p = puffs.find((q) => q.life <= 0);
      if (!p) return;
      const a = Math.random() * Math.PI * 2;
      const r = strong ? Math.random() * R : R * (0.6 + Math.random() * 0.4);
      p.x = Math.cos(a) * r;
      p.z = Math.sin(a) * r;
      p.y = TOP + (strong ? 2 : 1 + Math.random() * 3);
      p.vx = Math.cos(a) * (strong ? 6 : 1.2);
      p.vz = Math.sin(a) * (strong ? 6 : 1.2);
      p.vy = strong ? 14 + Math.random() * 10 : 4 + Math.random() * 3;
      p.max = p.life = strong ? 1.6 + Math.random() * 0.8 : 2.2 + Math.random() * 1.4;
    }
  };

  const label = liveLabel(scene, 900, 300, 13);
  label.sprite.position.set(x, TOP + 22, z);

  let popT = Infinity; // seconds since the lid last popped
  return {
    // a fresh batch: the lid flies up, a big puff of steam
    burst() {
      popT = 0;
      emit(40, true);
    },
    // left: seconds to the next batch; ready: dumplings of the last batch still lying there
    update(dt, time, { left = 0, ready = 0 } = {}) {
      ring(time);
      popT += dt;
      // the lid: rattling just before a batch, flying up and dropping back with a bounce after one
      let lift = 0, tilt = 0, rattle = 0;
      if (popT < POP.up) {
        const k = popT / POP.up;
        lift = 9 * (1 - (1 - k) ** 2);
        tilt = 0.45 * k;
      } else if (popT < POP.up + POP.hold) {
        lift = 9 + Math.sin((popT - POP.up) * 6) * 0.4;
        tilt = 0.45;
      } else if (popT < POP.up + POP.hold + POP.down) {
        const k = (popT - POP.up - POP.hold) / POP.down;
        lift = 9 * (1 - k * k) + Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k) * 1.2;
        tilt = 0.45 * (1 - k);
      } else if (left > 0 && left <= JIGGLE_SECONDS) {
        rattle = 1 - (left - 1) / JIGGLE_SECONDS;
      }
      lid.position.y = TOP + lift + (rattle ? Math.abs(Math.sin(time * 38)) * 0.6 * rattle : 0);
      lid.rotation.x = tilt + (rattle ? Math.sin(time * 31) * 0.035 * rattle : 0);
      lid.rotation.z = rattle ? Math.sin(time * 27) * 0.03 * rattle : 0;
      inside.visible = popT < POP.up + POP.hold + POP.down * 0.6;

      // steam: a gentle stream, thicker while the lid rattles
      emitCarry += dt * (6 + rattle * 22);
      while (emitCarry >= 1) { emitCarry -= 1; emit(1); }
      for (let i = 0; i < STEAM_PUFFS; i++) {
        const p = puffs[i];
        if (p.life > 0) {
          p.life -= dt;
          p.x += (p.vx + Math.sin(time * 0.7 + i) * 1.5) * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vy *= 1 - dt * 0.4;
          positions[i * 3] = p.x;
          positions[i * 3 + 1] = p.y;
          positions[i * 3 + 2] = p.z;
        } else positions[i * 3 + 1] = -999;
      }
      steamGeo.attributes.position.needsUpdate = true;
      steamMat.size = 9 + rattle * 4;

      const two = (n) => String(n).padStart(2, '0');
      label.draw([
        { text: 'DUMPLING STEAMER', size: 92, fill: { gradient: [[0, '#fff27a'], [1, '#ffa21f']] }, font: FONT_TITLE },
        ready > 0
          ? { text: `${ready} dumpling${ready > 1 ? 's' : ''} ready!`, size: 70, fill: '#7dff3f' }
          : { text: left > 0 ? `Next batch in ${Math.floor(left / 60)}:${two(left % 60)}` : 'Steaming...', size: 70, fill: '#ffffff' },
        { text: `${STEAMER.count} fresh dumplings every ${Math.round(STEAMER.everyMs / 60_000)} min`, size: 44, fill: '#ffd8a8' },
      ]);
    },
  };
}
