// The Lucky Wheel in the Starting Place: a big prize wheel standing on a round white-and-gold
// pedestal, held up by a dark frame ringed with chasing light bulbs. Its slices are SPIN.prizes, in
// order, clockwise from the top; a red pointer at the top flicks as each peg goes past. It turns
// slowly while it waits; when anyone in the server spins (the server picks the prize), it whirls and
// slows down to stop with that slice under the pointer. Walking up to it opens the spin popup.

import * as THREE from 'three';
import { canvasTexture, drawOutlinedText, FONT_TITLE, RAINBOW } from '../util/canvasText.js';
import { glowMap } from './Effects.js';
import { addGlowRing } from './Shops.js';
import { liveLabel } from './WinterFusion.js';
import { SPIN } from '../../shared/progression.js';

const R = 12.5;          // the wheel's radius
const HUB_Y = 21;        // the height of its middle
const SLICES = SPIN.prizes.length;
const SLICE = (Math.PI * 2) / SLICES;
const BULBS = 28;
const IDLE_TURN = 0.22;  // radians a second while nobody spins
const TURNS = 6;         // whole turns before it stops

// The face: the slices with their prize written along each one, white lines between them.
export function wheelFaceCanvas(size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const m = size / 2, r = size / 2 - 4;
  SPIN.prizes.forEach((p, i) => {
    // canvas angles start at +x and go clockwise; ours start at the top
    const a0 = i * SLICE - Math.PI / 2, a1 = a0 + SLICE;
    const grad = g.createRadialGradient(m, m, r * 0.1, m, m, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.18, p.color);
    grad.addColorStop(1, p.color);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(m, m);
    g.arc(m, m, r, a0, a1);
    g.closePath();
    g.fill();
    // a lighter stripe along the middle of the slice
    g.save();
    g.globalAlpha = 0.16;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(m, m);
    g.arc(m, m, r, a0 + SLICE * 0.35, a1 - SLICE * 0.35);
    g.closePath();
    g.fill();
    g.restore();
    // the prize, written outwards along the slice
    g.save();
    g.translate(m, m);
    g.rotate(a0 + SLICE / 2);
    const text = p.label;
    const sizePx = Math.min(64, Math.round(size * 0.34 / Math.max(5, text.length) * 1.7));
    drawOutlinedText(g, text, r * 0.6, 0, { size: sizePx, fill: p.id === 'jackpot' ? '#fff27a' : '#ffffff', font: FONT_TITLE, stroke: '#1a1020', strokeWidth: sizePx * 0.14 });
    g.restore();
  });
  // the lines between the slices
  g.strokeStyle = '#ffffff';
  g.lineWidth = size * 0.012;
  for (let i = 0; i < SLICES; i++) {
    const a = i * SLICE - Math.PI / 2;
    g.beginPath();
    g.moveTo(m, m);
    g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
    g.stroke();
  }
  return c;
}

function hubTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 110, 10, 128, 128, 128);
  grad.addColorStop(0, '#fff6b0');
  grad.addColorStop(0.6, '#ffcf33');
  grad.addColorStop(1, '#d69a12');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  // a star
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? 40 : 92;
    g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  return canvasTexture(c);
}

// x, z: where it stands; face: the direction its front looks (radians about y, 0 = +z).
export function addLuckyWheel(scene, physics, x, z, face) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = face;
  scene.add(root);

  const lambert = (color) => new THREE.MeshLambertMaterial({ color });
  const white = lambert('#f4f6fa'), gold = lambert('#ffcf33'), dark = lambert('#262a38'), darker = lambert('#171a24');
  const add = (geo, mat, px, py, pz, parent = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    parent.add(m);
    return m;
  };

  // the round pedestal: two white steps with gold edges
  add(new THREE.CylinderGeometry(11.5, 12, 1.4, 48), white, 0, 0.7, 0);
  add(new THREE.CylinderGeometry(11.7, 11.7, 0.3, 48), gold, 0, 1.35, 0);
  add(new THREE.CylinderGeometry(8.5, 9, 1.4, 48), white, 0, 2.1, 0);
  add(new THREE.CylinderGeometry(8.7, 8.7, 0.3, 48), gold, 0, 2.75, 0);

  // the frame: two legs leaning in to the axle, behind the wheel, and a back plate round it
  for (const s of [-1, 1]) {
    const leg = add(new THREE.BoxGeometry(1.8, HUB_Y, 1.8), dark, s * 4.2, 2.8 + (HUB_Y - 2.8) / 2, -1.8);
    leg.rotation.z = s * 0.22; // the top leans in to the axle
  }
  add(new THREE.CylinderGeometry(1.2, 1.2, 4.2, 16), gold, 0, HUB_Y, -1.2).rotation.x = Math.PI / 2; // the axle
  const back = add(new THREE.CylinderGeometry(R + 1.6, R + 1.6, 1, 64), darker, 0, HUB_Y, -1.4);
  back.rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(R + 1.6, 0.6, 10, 80), dark, 0, HUB_Y, -0.6);

  // the wheel: a thick disc, the printed face, a gold rim, pegs and the star hub; it turns as one
  const wheel = new THREE.Group();
  wheel.position.set(0, HUB_Y, 0);
  root.add(wheel);
  const body = add(new THREE.CylinderGeometry(R, R, 1.4, 72), lambert('#1e2230'), 0, 0, 0, wheel);
  body.rotation.x = Math.PI / 2;
  const faceTex = canvasTexture(wheelFaceCanvas());
  add(new THREE.CircleGeometry(R - 0.5, 72), new THREE.MeshBasicMaterial({ map: faceTex }), 0, 0, 0.72, wheel);
  add(new THREE.TorusGeometry(R - 0.2, 0.55, 10, 90), gold, 0, 0, 0.6, wheel);
  for (let i = 0; i < SLICES; i++) {
    const a = Math.PI / 2 - i * SLICE; // the edge between slices (counted clockwise from the top)
    const peg = add(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 10), gold, Math.cos(a) * (R - 0.9), Math.sin(a) * (R - 0.9), 1.1, wheel);
    peg.rotation.x = Math.PI / 2;
  }
  const hub = add(new THREE.CylinderGeometry(2.6, 2.6, 1, 32), [gold, new THREE.MeshBasicMaterial({ map: hubTexture() }), gold], 0, 0, 1.1, wheel);
  hub.rotation.x = Math.PI / 2;

  // the pointer at the top: a red arrow head on a gold mount, hinged so it flicks over the pegs
  const pointer = new THREE.Group();
  pointer.position.set(0, HUB_Y + R + 1.4, 1.2);
  root.add(pointer);
  const tip = add(new THREE.ConeGeometry(1.4, 3.6, 4), lambert('#e8202e'), 0, -1.6, 0, pointer);
  tip.rotation.z = Math.PI;
  add(new THREE.SphereGeometry(1, 16, 10), gold, 0, 0.3, 0, pointer);

  // light bulbs round the frame, chasing; brighter and faster while it spins
  const bulbPos = new Float32Array(BULBS * 3);
  const bulbCol = new Float32Array(BULBS * 3);
  const tints = RAINBOW.map((c) => new THREE.Color(c));
  for (let i = 0; i < BULBS; i++) {
    const a = (i / BULBS) * Math.PI * 2;
    bulbPos[i * 3] = Math.cos(a) * (R + 1.6);
    bulbPos[i * 3 + 1] = HUB_Y + Math.sin(a) * (R + 1.6);
    bulbPos[i * 3 + 2] = 0.2;
  }
  const bulbGeo = new THREE.BufferGeometry();
  bulbGeo.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
  bulbGeo.setAttribute('color', new THREE.BufferAttribute(bulbCol, 3));
  root.add(new THREE.Points(bulbGeo, new THREE.PointsMaterial({
    map: glowMap(), size: 3.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  const ring = addGlowRing(scene, x, z, 12, '#ff8fe0');
  physics.addCircle(x, z, 11.5);
  const label = liveLabel(scene, 900, 260, 11);
  label.sprite.position.set(x, HUB_Y + R + 13, z);

  let angle = 0;          // the wheel's turn (rotation.z): clockwise as it goes down
  let spin = null;        // { from, to, t } while a spin plays
  let flick = 0;          // the pointer's kick, dies away
  let lastPeg = 0;
  return {
    // someone spun: whirl round and stop with slice `index` under the pointer (a little off its
    // middle, at random, so it does not look mechanical)
    spin(index) {
      const target = (index + 0.5 + (Math.random() - 0.5) * 0.6) * SLICE;
      const base = target + Math.PI * 2 * Math.floor((angle - target) / (Math.PI * 2));
      spin = { from: angle, to: base - Math.PI * 2 * TURNS, t: 0 };
    },
    get spinning() { return !!spin; },
    // ready: a free spin waiting for this player; left: ms until their next one
    update(dt, time, { ready = false, left = 0 } = {}) {
      ring(time);
      let speed = IDLE_TURN;
      if (spin) {
        spin.t += dt;
        const k = Math.min(1, spin.t / (SPIN.spinMs / 1000));
        const ease = 1 - (1 - k) ** 4;
        const next = spin.from + (spin.to - spin.from) * ease;
        speed = Math.abs(next - angle) / Math.max(dt, 1e-3);
        angle = next;
        if (k >= 1) spin = null;
      } else angle -= IDLE_TURN * dt;
      wheel.rotation.z = angle;
      // a peg passed the pointer: kick it
      const peg = Math.floor(angle / SLICE);
      if (peg !== lastPeg) flick = Math.min(0.6, 0.25 + speed * 0.02);
      lastPeg = peg;
      flick = Math.max(0, flick - dt * 3.2);
      pointer.rotation.z = flick;

      const fast = spin ? 3 : 1;
      for (let i = 0; i < BULBS; i++) {
        const tint = tints[i % tints.length];
        const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(i * 0.9 - time * 5 * fast)) ** 3;
        bulbCol[i * 3] = tint.r * glow;
        bulbCol[i * 3 + 1] = tint.g * glow;
        bulbCol[i * 3 + 2] = tint.b * glow;
      }
      bulbGeo.attributes.color.needsUpdate = true;

      const s = Math.ceil(left / 1000);
      label.draw([
        { text: 'LUCKY WHEEL', size: 96, fill: RAINBOW, font: FONT_TITLE },
        ready
          ? { text: 'FREE SPIN READY!', size: 68, fill: '#7dff3f' }
          : { text: `Next spin in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, size: 64, fill: '#ffffff' },
      ]);
    },
  };
}
