// The dumpling boxes growing in a frame. A box brought home is set down at a random spot in the pen
// (it flies there from the owner's hands): a magic ring spreads over the floor round it, and it grows
// for RULES.boxGrowMs, breathing gently, its countdown above it. Grown, it glows gold, a beam of light
// rises from it and it hops on the spot; the owner holds E beside it and it bursts open, the dumpling
// jumping out into the pen (PetPen, from the spot it was opened at).
// Everything here is in the frame's own (plot) units: the frame's group carries the turn and scale.

import * as THREE from 'three';
import { PLOT_SCALE, RULES } from '../../shared/gameData.js';
import { FONT_TITLE, makeBillboard } from '../util/canvasText.js';
import { createLightBeam } from './Effects.js';
import { DUMPLING_BOX_HEIGHT, createDumplingBox } from './EggNodes.js';

const GROWN_HEIGHT = 5.2;   // a fully grown box (plot units: x1.5 in the world, taller than a player)
const START = 0.55;         // a box starts this much of its grown size
const RING_RADIUS = 8.5;
const FLY_SECONDS = 0.65;   // from the hands to its spot
const PULSE_SECONDS = 1.1;  // the ring spreading out as it lands
const OPEN_SECONDS = 0.45;  // swells, then bursts
const LABEL_HEIGHT = 2.6;

// The magic ring on the floor: a bright double circle with little stars round it, drawn once.
let ringTexture = null;
function magicRing() {
  if (ringTexture) return ringTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  const glow = (r, w, a) => {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.lineWidth = w;
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.stroke();
  };
  glow(112, 14, 0.18);
  glow(112, 5, 1);
  glow(88, 3, 0.9);
  glow(60, 2, 0.5);
  // stars and dots between the circles, like runes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.cos(a) * 100, y = Math.sin(a) * 100;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = '#ffffff';
    if (i % 2) {
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const r = k % 2 ? 3 : 8;
        const b = (k / 8) * Math.PI * 2;
        g.lineTo(Math.cos(b) * r, Math.sin(b) * r);
      }
      g.fill();
    } else g.fillRect(-2.5, -2.5, 5, 5);
    g.restore();
  }
  // a soft glow filling the middle
  const fill = g.createRadialGradient(0, 0, 0, 0, 0, 112);
  fill.addColorStop(0, 'rgba(255,255,255,0.28)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill;
  g.beginPath();
  g.arc(0, 0, 112, 0, Math.PI * 2);
  g.fill();
  ringTexture = new THREE.CanvasTexture(c);
  ringTexture.colorSpace = THREE.SRGBColorSpace;
  return ringTexture;
}

function ringMesh(color, opacity) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(RING_RADIUS * 2, RING_RADIUS * 2),
    new THREE.MeshBasicMaterial({ map: magicRing(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.08;
  mesh.renderOrder = 2;
  return mesh;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const easeOut = (k) => 1 - (1 - k) ** 3;

class PenBox {
  constructor(parent, data, from) {
    this.id = data.id;
    this.lx = data.lx;
    this.lz = data.lz;
    this.size = (GROWN_HEIGHT / DUMPLING_BOX_HEIGHT) * Math.min(1.25, Math.max(1, data.size || 1));
    this.root = new THREE.Group();
    this.root.position.set(data.lx, 0, data.lz);
    this.box = createDumplingBox(data.zone);
    this.box.rotation.y = Math.random() * Math.PI * 2;
    this.ring = ringMesh('#b77aff', 0.85);
    this.pulse = ringMesh('#ffffff', 1);
    this.pulse.visible = false;
    this.root.add(this.ring, this.pulse, this.box);
    parent.add(this.root);
    this.t = Math.random() * 10;
    this.setLeft(data.left);
    // flying in from the owner's hands, or (on joining, or someone else's frame) already standing there
    this.fly = from ? { from, t: 0 } : null;
    this.landed = !from;
    if (!from) this.ringK = 1;
    else this.ringK = 0;
  }

  setLeft(left) {
    const ends = performance.now() + left * 1000;
    // (only re-timed when it is clearly off: the seconds arrive rounded)
    if (this.endsAt === undefined || Math.abs(ends - this.endsAt) > 1500) this.endsAt = ends;
    this.left = left;
  }

  get ready() { return this.left <= 0 && performance.now() >= this.endsAt - 50; }

  // 0..1 how grown it is
  get grown() {
    const remaining = Math.max(0, this.endsAt - performance.now());
    return Math.min(1, Math.max(0, 1 - remaining / RULES.boxGrowMs));
  }

  label(text) {
    if (text === this.labelText) return;
    this.labelText = text;
    if (this.sign) {
      this.root.remove(this.sign);
      this.sign.material.map.dispose();
      this.sign.material.dispose();
    }
    const ready = text === 'ready';
    this.sign = makeBillboard(ready
      ? [{ text: 'READY!', size: 70, fill: { gradient: [[0, '#fff27a'], [1, '#ffb21f']] }, font: FONT_TITLE }, { text: 'Hold E to open', size: 40, fill: '#ffffff' }]
      : [{ text: 'Growing...', size: 44, fill: '#e2c8ff' }, { text, size: 64, fill: '#ffffff', font: FONT_TITLE }], LABEL_HEIGHT);
    this.root.add(this.sign);
  }

  update(dt, effects, group) {
    this.t += dt;
    const k = this.grown;
    let scale = this.size * (START + (1 - START) * easeOut(k));
    let y = 0;
    if (this.fly) {
      // up out of the hands and over in an arc, spinning, down onto its spot
      this.fly.t = Math.min(FLY_SECONDS, this.fly.t + dt);
      const f = this.fly.t / FLY_SECONDS;
      const { from } = this.fly;
      this.root.position.set(from.x + (this.lx - from.x) * f, 0, from.z + (this.lz - from.z) * f);
      y = from.y * (1 - f) + Math.sin(f * Math.PI) * 6;
      scale = from.scale + (scale - from.scale) * f;
      this.box.rotation.y += dt * 9;
      if (f >= 1) {
        this.fly = null;
        this.root.position.set(this.lx, 0, this.lz);
        this.land(effects, group);
      }
    }
    if (this.pulseT !== undefined) {
      // the ring spreading out over the floor as the box lands
      this.pulseT += dt;
      const p = Math.min(1, this.pulseT / PULSE_SECONDS);
      this.pulse.scale.setScalar(0.2 + p * 1.9);
      this.pulse.material.opacity = 1 - p;
      this.pulse.visible = p < 1;
      this.ringK = Math.min(1, p * 1.6);
      if (p >= 1) this.pulseT = undefined;
    }
    const ready = this.ready;
    if (this.landed && !this.fly && !this.opening) {
      if (ready) {
        // grown: it hops on the spot and wiggles, as if the dumpling inside wants out
        const hop = Math.abs(Math.sin(this.t * 4.2));
        y = hop * 0.9;
        this.box.rotation.z = Math.sin(this.t * 8.4) * 0.06;
        scale *= 1 + (1 - hop) * 0.05;
      } else {
        // growing: it breathes in and out
        scale *= 1 + Math.sin(this.t * 2.4) * 0.035;
        this.box.rotation.z = 0;
      }
    }
    if (this.opening !== undefined) {
      // swells up, then pops in a burst of sparkles
      this.opening += dt;
      const o = Math.min(1, this.opening / OPEN_SECONDS);
      scale *= 1 + o * 0.45;
      this.box.rotation.y += dt * 14;
      y = o * 1.5;
      if (o >= 1 && !this.burst) {
        this.burst = true;
        this.box.visible = false;
        effects?.burst(this.worldAt(group, 3), '#ffe27a', 26, 22);
        effects?.burst(this.worldAt(group, 3), '#d29aff', 16, 16);
      }
    }
    this.box.scale.setScalar(scale);
    this.box.position.y = y;
    // the ring: purple while it grows, turning gold when it is ready; it turns slowly
    this.ring.rotation.z += dt * (ready ? 1.4 : 0.5);
    this.ring.material.color.set(ready ? '#ffd23a' : '#b77aff');
    this.ring.material.opacity = (0.55 + Math.sin(this.t * 3) * 0.2) * (this.ringK ?? 1) * (this.burst ? Math.max(0, 1 - (this.opening - OPEN_SECONDS) * 2) : 1);
    this.ring.scale.setScalar((0.85 + 0.15 * k) * (1 + (ready ? Math.sin(this.t * 4.2) * 0.05 : 0)));
    if (ready && !this.beam && !this.opening) {
      this.beam = createLightBeam('#ffe27a', 1.6, 26, 0.45);
      this.root.add(this.beam);
    }
    if (this.beam) this.beam.visible = !this.opening;
    // the countdown above it
    if (this.landed && !this.opening) {
      this.label(ready ? 'ready' : clock(Math.ceil(Math.max(0, this.endsAt - performance.now()) / 1000)));
      this.sign.position.y = y + DUMPLING_BOX_HEIGHT * scale + 1.8 + (ready ? Math.abs(Math.sin(this.t * 4.2)) * 0.3 : 0);
      this.sign.visible = true;
    } else if (this.sign) this.sign.visible = false;
  }

  land(effects, group) {
    this.landed = true;
    this.pulseT = 0;
    this.pulse.visible = true;
    effects?.burst(this.worldAt(group, 1), '#d29aff', 18, 14);
  }

  worldAt(group, y) {
    return group.localToWorld(new THREE.Vector3(this.lx, y, this.lz));
  }

  open() {
    this.opening = 0;
  }

  get done() { return this.burst && this.opening > OPEN_SECONDS + 0.6; }

  dispose() {
    this.root.removeFromParent();
    for (const m of [this.ring, this.pulse]) m.material.dispose();
    this.ring.geometry.dispose();
    this.pulse.geometry.dispose();
    if (this.sign) { this.sign.material.map.dispose(); this.sign.material.dispose(); }
    if (this.beam) this.beam.material.dispose();
  }
}

export class PenBoxes {
  constructor(group, effects) {
    this.group = group;      // the frame's group (plot units)
    this.effects = effects;
    this.boxes = new Map();  // id -> PenBox
    this.closing = [];       // opened boxes still bursting
    this.key = null;
    this.opened = null;      // { x, z, at }: where the last box was opened (its dumpling pops out there)
  }

  // json: the frame owner's boxes; character: the owner (a box they just set down flies from their hands)
  sync(json, character = null) {
    if (json === this.key) return;
    const first = this.key === null;
    this.key = json;
    let list = [];
    try { list = JSON.parse(json || '[]'); } catch { list = []; }
    const seen = new Set();
    for (const data of list) {
      seen.add(data.id);
      const box = this.boxes.get(data.id);
      if (box) { box.setLeft(data.left); continue; }
      let from = null;
      const held = character?.dropped;
      if (!first && held && performance.now() - held.at < 2000) {
        const local = this.group.worldToLocal(held.pos.clone());
        from = { x: local.x, y: local.y, z: local.z, scale: (2.6 / PLOT_SCALE) / DUMPLING_BOX_HEIGHT };
        character.dropped = null;
      }
      this.boxes.set(data.id, new PenBox(this.group, data, from));
    }
    for (const [id, box] of this.boxes) {
      if (seen.has(id)) continue;
      this.boxes.delete(id);
      if (first) { box.dispose(); continue; }
      box.open();
      this.closing.push(box);
      this.opened = { x: box.lx, z: box.lz, at: performance.now() };
    }
  }

  update(dt) {
    for (const box of this.boxes.values()) box.update(dt, this.effects, this.group);
    for (let i = this.closing.length - 1; i >= 0; i--) {
      const box = this.closing[i];
      box.update(dt, this.effects, this.group);
      if (box.done) { box.dispose(); this.closing.splice(i, 1); }
    }
  }

  // the boxes in the world, for the E prompt: [{ id, x, z, top, ready, left }]
  list() {
    return [...this.boxes.values()].map((b) => ({ id: b.id, lx: b.lx, lz: b.lz, ready: b.ready, left: Math.ceil(Math.max(0, b.endsAt - performance.now()) / 1000), top: DUMPLING_BOX_HEIGHT * b.size }));
  }

  clear() {
    for (const box of this.boxes.values()) box.dispose();
    for (const box of this.closing) box.dispose();
    this.boxes.clear();
    this.closing = [];
    this.key = null;
  }
}

