// The wall that closes the track just before day turns to night (or night to day): a huge dark
// see-through wall slides down across the track's start, counting down the last seconds with a moon
// (night is coming) or a sun (day is coming) on both faces. While it is down nobody can walk through
// it (a physics box). It lifts again the moment the change comes.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { canvasTexture, drawOutlinedText, FONT_TITLE } from '../util/canvasText.js';

const W = WORLD.openingHalf * 2 + 8; // across the whole track opening
const H = WORLD.wallHeight;          // up to the beam the STEAL ZONE board hangs from
const Z = WORLD.lineZ - 1.5;         // just inside the track, at its start
const DROP_S = 0.9;                  // seconds to slide down (and up again)
const CANVAS = { w: 1024, h: 512 };

function drawMoon(g, cx, cy, r) {
  g.save();
  g.shadowColor = 'rgba(190, 210, 255, 0.9)';
  g.shadowBlur = 40;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = '#e8eeff';
  g.fill();
  g.restore();
  // the bite out of it: a dark circle, then the outline
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(cx + r * 0.5, cy - r * 0.32, r * 0.84, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = 'rgba(160, 175, 215, 0.8)';
  for (const [dx, dy, s] of [[-0.45, 0.2, 0.16], [-0.2, 0.55, 0.11], [-0.62, -0.25, 0.09]]) {
    g.beginPath();
    g.arc(cx + dx * r, cy + dy * r, s * r, 0, Math.PI * 2);
    g.fill();
  }
}

function drawSun(g, cx, cy, r) {
  g.save();
  g.shadowColor = 'rgba(255, 200, 60, 0.95)';
  g.shadowBlur = 40;
  g.fillStyle = '#ffb21f';
  for (let i = 0; i < 12; i++) {
    g.save();
    g.translate(cx, cy);
    g.rotate((i / 12) * Math.PI * 2);
    g.beginPath();
    g.moveTo(-r * 0.16, -r * 1.05);
    g.lineTo(0, -r * 1.5);
    g.lineTo(r * 0.16, -r * 1.05);
    g.fill();
    g.restore();
  }
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = '#ffd84a';
  g.fill();
  g.restore();
}

// The face: the icon, "NIGHT IN" / "DAY IN" and the seconds left.
function drawFace(canvas, coming, seconds) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, CANVAS.w, CANVAS.h);
  if (coming === 'night') drawMoon(g, 250, 256, 120);
  else drawSun(g, 250, 256, 100);
  const color = coming === 'night' ? '#cfdcff' : '#ffd84a';
  drawOutlinedText(g, coming === 'night' ? 'NIGHT IN' : 'DAY IN', 700, 150, { size: 92, fill: color, stroke: '#0a0d1a', strokeWidth: 12, font: FONT_TITLE });
  drawOutlinedText(g, String(Math.max(0, seconds)), 700, 345, { size: 230, fill: '#ffffff', stroke: '#0a0d1a', strokeWidth: 16, font: FONT_TITLE });
}

export class CurfewWall {
  constructor(scene, physics) {
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    // the dark glassy wall, with a faint glowing edge along its bottom and sides
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({
      color: '#0b1024', transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, fog: false,
    }));
    this.glass.position.set(0, H / 2, Z);
    this.group.add(this.glass);
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#6a7cff', transparent: true, opacity: 0.85, fog: false });
    for (const [x, y, w, h] of [[0, 0.4, W, 0.8], [-W / 2, H / 2, 0.8, H], [W / 2, H / 2, 0.8, H]]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), edgeMat);
      edge.position.set(x, y, Z);
      this.group.add(edge);
    }
    this.edgeMat = edgeMat;
    // the countdown, on both faces (the back one turned round so it reads right from the track too)
    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS.w;
    this.canvas.height = CANVAS.h;
    this.texture = canvasTexture(this.canvas);
    const faceMat = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, fog: false });
    // low enough to stay clear of the STEAL ZONE board hanging over the opening
    const faceH = H * 0.44, faceW = faceH * (CANVAS.w / CANVAS.h);
    for (const side of [1, -1]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceH), faceMat);
      face.position.set(0, faceH / 2 + 2, Z + side * 0.4);
      if (side < 0) face.rotation.y = Math.PI;
      face.renderOrder = 3;
      this.group.add(face);
    }
    this.box = { minX: -W / 2, maxX: W / 2, minZ: Z - 1.2, maxZ: Z + 1.2, top: Infinity };
    this.down = 0;      // 0 = up and hidden, 1 = all the way down
    this.blocking = false;
    this.faceKey = '';
  }

  // closed: should it be down; coming: 'night' | 'day' (what the change brings); seconds: left.
  update(dt, time, { closed, coming, seconds }) {
    this.down = Math.max(0, Math.min(1, this.down + (closed ? dt : -dt) / DROP_S));
    const visible = this.down > 0.001;
    this.group.visible = visible;
    // walls block walking while they are (mostly) down
    const block = closed && this.down > 0.3;
    if (block !== this.blocking) {
      this.blocking = block;
      const boxes = this.physics.boxes;
      if (block) boxes.push(this.box);
      else boxes.splice(boxes.indexOf(this.box), 1);
    }
    if (!visible) return;
    const ease = 1 - (1 - this.down) ** 3; // it falls fast and settles
    this.group.position.y = (1 - ease) * H;
    this.edgeMat.opacity = 0.55 + Math.sin(time * 4) * 0.3;
    const key = `${coming}|${seconds}`;
    if (key !== this.faceKey) {
      this.faceKey = key;
      drawFace(this.canvas, coming, seconds);
      this.texture.needsUpdate = true;
    }
  }
}
