// The giant forest animals. They wander around, show their mood above their head, and charge
// at anyone carrying eggs: "!" while they notice you, an angry face while they chase,
// and a smug face while they carry your egg home.

import * as THREE from 'three';
import { ANIMALS, DIFFICULTY_COLOR, ZONES, animalSize } from '../../shared/gameData.js';
import { canvasTexture, drawOutlinedText, FONT_UI } from '../util/canvasText.js';
import { createPetMesh } from './PetDisplay.js';
import { createItemMesh } from './Egg.js';
import { SLAM_AT, animateRig, createRig, hasRig } from './GuardRigs.js';
import { glowMap } from './Effects.js';

// The protectors' jelly hops (AnimalView.updateJellyHop)
const JELLY_CHASE_HOPS = 1.9;  // hops a second while chasing
const JELLY_WALK_HOPS = 1.5;   // ...and while just walking about
const JELLY_GROUND = 0.22;     // the part of each hop spent on the ground
const JELLY_STIFFNESS = 300;   // how quickly the jelly wobbles
const JELLY_DAMPING = 9;       // how quickly the wobble settles

// Fire breathed from a guard's mouths (the three-headed dragon): puffs born at each mouth, shooting
// out the way the head points, spreading and rising, yellow to orange to dark red, fading by alpha
// (ordinary blending, so they stay orange against a bright sky). Breathes now and then while calm,
// all the time while chasing.
const FIRE_PER_MOUTH = 34;
const FIRE_LIFE = 0.9;
const FIRE_EVERY = 6, FIRE_BURST = 1.8;
const FIRE_STOPS = [[0, [1, 0.92, 0.4, 0.95]], [0.25, [1, 0.6, 0.1, 0.95]], [0.55, [0.95, 0.28, 0.04, 0.75]], [0.85, [0.5, 0.08, 0.03, 0.3]], [1, [0.2, 0.05, 0.03, 0]]];
const _fireAt = new THREE.Vector3();
const _fireDir = new THREE.Vector3();
function fireColor(k, out, i, on) {
  let a = FIRE_STOPS[0], b = FIRE_STOPS[FIRE_STOPS.length - 1];
  for (let s = 0; s < FIRE_STOPS.length - 1; s++) if (k >= FIRE_STOPS[s][0] && k <= FIRE_STOPS[s + 1][0]) { a = FIRE_STOPS[s]; b = FIRE_STOPS[s + 1]; break; }
  const t = (k - a[0]) / (b[0] - a[0] || 1);
  for (let c = 0; c < 4; c++) out[i * 4 + c] = a[1][c] + (b[1][c] - a[1][c]) * t;
  out[i * 4 + 3] *= on;
}
// Thunder balls (the Void Dragon): a few made once and reused, each a crackling violet glow with a
// white core, flying through the air (see AnimalView.updateThunder).
const THUNDER_BALLS = 4;
const THUNDER_EVERY = 4.5, THUNDER_EVERY_ANGRY = 1.6;  // seconds between spits
const THUNDER_UP = 75, THUNDER_FORWARD = 38, THUNDER_GRAVITY = 42; // world units / s
function createThunder(scene, scale) {
  const size = 1.6 * scale;
  const balls = Array.from({ length: THUNDER_BALLS }, () => {
    const group = new THREE.Group();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#b86aff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    group.add(glow, core);
    group.visible = false;
    scene.add(group);
    return { group, glow, core, pos: new THREE.Vector3(), vel: new THREE.Vector3(), live: false, age: 0 };
  });
  return { balls, size, next: 2 };
}

function createFire(scene, mouths, size) {
  const count = mouths * FIRE_PER_MOUTH;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: glowMap(), size, vertexColors: true, transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  scene.add(points);
  const jitter = Float32Array.from({ length: count * 3 }, () => Math.random() * 2 - 1);
  return { points, positions, colors, geometry, jitter };
}

const DIFFICULTY = Object.fromEntries(ZONES.flatMap((z) => (z.animals || [z.animal]).map((a) => [a, z.difficulty])));
const LABEL_HEIGHT = 4.2;

// A round emoji-style face drawn on a canvas. kind: happy | neutral | worried | angry | smug
function drawFace(g, cx, cy, r, color, kind) {
  g.fillStyle = color;
  g.strokeStyle = '#2a1608';
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#2a1608';
  const eyeY = cy - r * 0.18;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + side * r * 0.36, eyeY, r * 0.11, r * 0.17, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = r * 0.1;
  g.lineCap = 'round';
  g.beginPath();
  if (kind === 'angry') {
    for (const side of [-1, 1]) {
      g.moveTo(cx + side * r * 0.6, eyeY - r * 0.42);
      g.lineTo(cx + side * r * 0.15, eyeY - r * 0.2);
    }
    g.moveTo(cx - r * 0.38, cy + r * 0.52);
    g.quadraticCurveTo(cx, cy + r * 0.2, cx + r * 0.38, cy + r * 0.52);
  } else if (kind === 'neutral') {
    g.moveTo(cx - r * 0.35, cy + r * 0.42);
    g.lineTo(cx + r * 0.35, cy + r * 0.42);
  } else if (kind === 'worried') {
    g.moveTo(cx - r * 0.35, cy + r * 0.5);
    g.quadraticCurveTo(cx, cy + r * 0.3, cx + r * 0.35, cy + r * 0.5);
  } else {
    g.moveTo(cx - r * 0.42, cy + r * 0.28);
    g.quadraticCurveTo(cx, cy + r * (kind === 'smug' ? 0.55 : 0.75), cx + r * 0.42, cy + r * 0.28);
  }
  g.stroke();
}

// ------------------------------------------------------------------ the difficulty badge
// A glossy rounded-square face and a big label above each animal, saying how hard its stage is
// (how fast its protector runs). Shown when the player comes near (see AnimalView.update).

const BADGE = {
  Easy: { face: '#ffd21f', expr: 'happy' },
  Medium: { face: '#ff9a1f', expr: 'grumpy' },
  Hard: { face: '#ffd21f', expr: 'sweat' },
  'Extra Hard': { face: '#ff3b3b', expr: 'furious' },
  'Super Hard': { face: '#4ab8ff', expr: 'furious', spikes: true },
  Insane: { face: '#f4f2ee', expr: 'skull' },
  Nightmare: { face: '#7de83a', expr: 'dizzy' },
  Impossible: { face: '#b84aff', expr: 'furious', spikes: true },
  Mythical: { face: '#2fe6b8', expr: 'sweat' },
  Godly: { face: '#ffd21f', expr: 'happy', halo: true },
};
const BADGE_NEAR = 75;      // the badge shows within this distance of the player
const BADGE_HEIGHT = 8.5;   // world units

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawBadgeFace(g, cx, cy, s, difficulty) {
  const { face, expr, spikes, halo } = BADGE[difficulty] || BADGE.Easy;
  if (halo) {
    // a golden halo floating over the head
    g.lineWidth = s * 0.06;
    g.strokeStyle = '#14141a';
    g.beginPath();
    g.ellipse(cx, cy - s * 0.56, s * 0.36, s * 0.08, 0, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = s * 0.035;
    g.strokeStyle = '#ffe14a';
    g.stroke();
  }
  const x = cx - s / 2, y = cy - s / 2;
  // body: dark outline, colour, darker bottom, glossy top
  roundRect(g, x - 9, y - 9, s + 18, s + 18, s * 0.3);
  g.fillStyle = '#14141a';
  g.fill();
  const grad = g.createLinearGradient(0, y, 0, y + s);
  grad.addColorStop(0, face);
  grad.addColorStop(1, shade(face, -0.25));
  roundRect(g, x, y, s, s, s * 0.24);
  g.fillStyle = grad;
  g.fill();
  if (spikes) {
    // icy spikes across the top of the head
    g.fillStyle = '#e8f8ff';
    g.strokeStyle = '#14141a';
    g.lineWidth = s * 0.03;
    g.beginPath();
    g.moveTo(x + s * 0.12, y + s * 0.2);
    for (let i = 0; i < 6; i++) {
      const sx = x + s * 0.12 + (i + 0.5) * (s * 0.76 / 6);
      g.lineTo(sx, y + s * (i % 2 ? 0.02 : 0.08));
      g.lineTo(sx + s * 0.063, y + s * 0.2);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  roundRect(g, x + s * 0.12, y + s * 0.06, s * 0.76, s * 0.22, s * 0.1);
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.fill();
  if (expr === 'skull' || expr === 'dizzy') return drawSpecialFace(g, cx, cy, s, expr);
  // blush
  g.fillStyle = 'rgba(255,90,110,0.45)';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + side * s * 0.3, cy + s * 0.14, s * 0.1, s * 0.06, 0, 0, Math.PI * 2);
    g.fill();
  }
  // eyes (big and shiny when happy, narrowed when angry)
  const eyeY = cy - s * 0.06;
  g.fillStyle = '#14141a';
  for (const side of [-1, 1]) {
    g.beginPath();
    const tall = expr === 'happy' ? 0.12 : 0.08;
    g.ellipse(cx + side * s * 0.18, eyeY, s * 0.06, s * tall, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(cx + side * s * 0.18 - s * 0.015, eyeY - s * 0.04, s * 0.022, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#14141a';
  }
  g.strokeStyle = '#14141a';
  g.lineCap = 'round';
  g.lineWidth = s * 0.05;
  // brows
  if (expr === 'grumpy' || expr === 'furious' || expr === 'sweat') {
    g.beginPath();
    for (const side of [-1, 1]) {
      const inner = expr === 'sweat' ? -0.04 : 0.06; // worried brows tilt the other way
      g.moveTo(cx + side * s * 0.3, eyeY - s * 0.2 + (expr === 'sweat' ? s * 0.05 : 0));
      g.lineTo(cx + side * s * 0.08, eyeY - s * 0.14 + s * inner);
    }
    g.stroke();
  }
  // mouth
  g.beginPath();
  const my = cy + s * 0.24;
  if (expr === 'happy') {
    g.fillStyle = '#c8203a';
    g.moveTo(cx - s * 0.16, my - s * 0.04);
    g.quadraticCurveTo(cx, my + s * 0.22, cx + s * 0.16, my - s * 0.04);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (expr === 'grumpy') {
    g.moveTo(cx - s * 0.12, my + s * 0.04);
    g.quadraticCurveTo(cx, my - s * 0.08, cx + s * 0.12, my + s * 0.04);
    g.stroke();
  } else if (expr === 'sweat') {
    g.moveTo(cx - s * 0.12, my);
    g.quadraticCurveTo(cx - s * 0.06, my - s * 0.06, cx, my);
    g.quadraticCurveTo(cx + s * 0.06, my + s * 0.06, cx + s * 0.12, my);
    g.stroke();
    // a drop of sweat
    g.fillStyle = '#4ac8ff';
    g.beginPath();
    g.moveTo(cx + s * 0.4, y + s * 0.12);
    g.quadraticCurveTo(cx + s * 0.48, y + s * 0.3, cx + s * 0.4, y + s * 0.33);
    g.quadraticCurveTo(cx + s * 0.32, y + s * 0.3, cx + s * 0.4, y + s * 0.12);
    g.fill();
    g.lineWidth = s * 0.02;
    g.stroke();
  } else {
    // gritted teeth
    roundRect(g, cx - s * 0.17, my - s * 0.07, s * 0.34, s * 0.14, s * 0.04);
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = s * 0.03;
    g.stroke();
    g.beginPath();
    for (let i = 1; i < 4; i++) {
      g.moveTo(cx - s * 0.17 + i * s * 0.085, my - s * 0.07);
      g.lineTo(cx - s * 0.17 + i * s * 0.085, my + s * 0.07);
    }
    g.moveTo(cx - s * 0.17, my);
    g.lineTo(cx + s * 0.17, my);
    g.stroke();
  }
}

// Insane: a skull with glowing orange eyes. Nightmare: a dizzy face with X eyes, stars and a tongue.
function drawSpecialFace(g, cx, cy, s, expr) {
  g.lineCap = 'round';
  if (expr === 'skull') {
    g.fillStyle = '#14141a';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + side * s * 0.19, cy - s * 0.06, s * 0.13, s * 0.14, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#ff8a1a';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.arc(cx + side * s * 0.19, cy - s * 0.05, s * 0.045, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#14141a';
    g.beginPath(); // the nose
    g.moveTo(cx, cy + s * 0.07);
    g.lineTo(cx - s * 0.05, cy + s * 0.15);
    g.lineTo(cx + s * 0.05, cy + s * 0.15);
    g.closePath();
    g.fill();
    for (let i = 0; i < 4; i++) roundRect(g, cx - s * 0.18 + i * s * 0.095, cy + s * 0.22, s * 0.07, s * 0.12, s * 0.015);
    g.fill(); // the teeth
    return;
  }
  // dizzy
  g.strokeStyle = '#14141a';
  g.lineWidth = s * 0.05;
  g.beginPath();
  for (const side of [-1, 1]) {
    const ex = cx + side * s * 0.19, ey = cy - s * 0.06, k = s * 0.08;
    g.moveTo(ex - k, ey - k); g.lineTo(ex + k, ey + k);
    g.moveTo(ex + k, ey - k); g.lineTo(ex - k, ey + k);
  }
  g.stroke();
  g.fillStyle = 'rgba(255,120,120,0.5)';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + side * s * 0.3, cy + s * 0.14, s * 0.09, s * 0.055, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath(); // grin with a tongue
  g.fillStyle = '#14141a';
  g.moveTo(cx - s * 0.14, cy + s * 0.18);
  g.quadraticCurveTo(cx, cy + s * 0.38, cx + s * 0.14, cy + s * 0.18);
  g.closePath();
  g.fill();
  g.fillStyle = '#ff6a8a';
  g.beginPath();
  g.ellipse(cx, cy + s * 0.27, s * 0.06, s * 0.045, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffe14a'; // little stars spinning round the head
  for (const [sx, sy] of [[-0.36, -0.36], [0.38, -0.34]]) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.025 : s * 0.06, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(cx + sx * s + Math.cos(a) * r, cy + sy * s + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.lineWidth = s * 0.012;
    g.stroke();
  }
}

function shade(hex, amount) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return `#${c.getHexString()}`;
}

const badgeTextures = new Map();
function difficultyBadge(difficulty) {
  if (!badgeTextures.has(difficulty)) {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 420;
    const g = c.getContext('2d');
    drawBadgeFace(g, 320, 120, 190, difficulty);
    const text = difficulty.includes(' ') || difficulty.length > 8 ? difficulty.toUpperCase() : difficulty;
    const big = Math.min(118, Math.floor(960 / text.length)); // long words get smaller so they fit
    drawOutlinedText(g, text, 320, 340, {
      size: big, weight: 800, fill: DIFFICULTY_COLOR[difficulty], stroke: '#14141a', strokeWidth: 16, font: FONT_UI, skewX: -0.2,
    });
    badgeTextures.set(difficulty, canvasTexture(c));
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTextures.get(difficulty), transparent: true, depthWrite: false }));
  sprite.scale.set(BADGE_HEIGHT * (640 / 420), BADGE_HEIGHT, 1);
  sprite.renderOrder = 6;
  sprite.userData.badge = true;
  return sprite;
}

function moodSprite(type, mood) {
  if (mood !== 'alert' && mood !== 'chase' && mood !== 'carry') return difficultyBadge(DIFFICULTY[type] || 'Easy');
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (mood === 'alert') {
    drawOutlinedText(g, '!', 128, 120, { size: 200, fill: '#ffd21f', stroke: '#2a1608', strokeWidth: 16, font: FONT_UI });
  } else if (mood === 'chase') {
    drawFace(g, 128, 96, 70, '#ff3b3b', 'angry');
    drawOutlinedText(g, '!!', 128, 210, { size: 76, fill: '#ff3b3b', stroke: '#2a1608', strokeWidth: 8, font: FONT_UI });
  } else {
    drawFace(g, 128, 96, 70, '#ffd21f', 'smug');
    drawOutlinedText(g, 'Mine!', 128, 210, { size: 58, fill: '#ffffff', stroke: '#2a1608', strokeWidth: 7, font: FONT_UI });
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(c), transparent: true, depthWrite: false }));
  sprite.scale.setScalar(LABEL_HEIGHT);
  sprite.renderOrder = 6;
  return sprite;
}

// The red line round an angry egg protector's body: every part drawn again from behind, pushed out
// along its normals, in red (shared by all protectors; its width pulses).
const outlineMaterial = new THREE.ShaderMaterial({
  uniforms: { uWidth: { value: 0.16 }, uColor: { value: new THREE.Color('#ff1e2d') } },
  vertexShader: 'uniform float uWidth; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uWidth, 1.0); }',
  fragmentShader: 'uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }',
  side: THREE.BackSide,
});
let outlineClock = 0;

function addOutline(object) {
  const meshes = [];
  object.traverse((o) => { if (o.isMesh && o.geometry?.attributes.normal) meshes.push(o); });
  return meshes.map((m) => {
    const line = new THREE.Mesh(m.geometry, outlineMaterial);
    line.visible = false;
    line.castShadow = false;
    m.add(line);
    return line;
  });
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class AnimalView {
  static smoothing = 10;
  static viewer = null; // the local player's position (set by Game), for showing the difficulty badge
  static onSlam = null; // (view, x, z): a guard's trunk hit the ground (Game shakes it and puffs dust)

  constructor(state, scene) {
    const def = ANIMALS[state.type];
    this.type = state.type;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    // the stage guards have joints (legs, arms, wings, claws move); anything else is one piece
    if (hasRig(state.type)) {
      const rig = createRig(state.type);
      this.mesh = rig.group;
      this.limbs = rig.limbs;
      this.slams = rig.limbs.some((l) => l.kind === 'trunk'); // rears up and slams its trunk down when it notices a thief
    } else this.mesh = createPetMesh(state.type);
    this.mesh.scale.setScalar(def.scale * animalSize(state.type)); // bigger in each forest further out
    this.body.add(this.mesh);
    this.root.add(this.body);
    this.height = new THREE.Box3().setFromObject(this.mesh).max.y;
    this.baseScale = this.mesh.scale.x;
    // fire-breathing mouths (the three-headed dragon)
    this.mouths = (this.limbs || []).filter((l) => l.mouthNode && l.breath !== 'thunder').map((l) => l.mouthNode);
    if (this.mouths.length) this.fire = createFire(scene, this.mouths.length, 2.6 * this.mesh.scale.x);
    // thunder-spitting mouths (the Void Dragon)
    this.thunderMouths = (this.limbs || []).filter((l) => l.mouthNode && l.breath === 'thunder').map((l) => l.mouthNode);
    if (this.thunderMouths.length) this.thunder = createThunder(scene, this.mesh.scale.x);
    this.outline = addOutline(this.mesh); // shown while it is after a player
    this.outlined = false;
    // a dumpling protector's two faces: asleep, and (while it chases) wide awake and angry
    this.faces = { sleepy: [], angry: [] };
    this.mesh.traverse((o) => { if (o.userData.face) this.faces[o.userData.face]?.push(o); });
    // a red glow round it while it is angry
    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ff2a2a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.aura.scale.setScalar(this.height * 2.2 || 10);
    this.aura.position.y = this.height * 0.45 || 4;
    this.aura.visible = false;
    this.body.add(this.aura);
    this.root.position.set(state.x, 0, state.z);
    this.root.rotation.y = state.ry;
    this.target = new THREE.Vector3(state.x, 0, state.z);
    this.targetRy = state.ry;
    this.labelKey = '';
    this.carryKey = '';
    this.t = Math.random() * 10;
    this.speed = 0;
    scene.add(this.root);
  }

  setState(s) {
    this.target.set(s.x, 0, s.z);
    this.targetRy = s.ry;
    if (s.mood === 'alert' && this.mood !== 'alert') { this.alertAt = performance.now(); this.slammed = false; }
    this.mood = s.mood;
    // a red line round its body while it is after someone; gone once it gives up (the safe zone)
    const angry = s.mood === 'alert' || s.mood === 'chase';
    if (angry !== this.outlined) {
      this.outlined = angry;
      for (const line of this.outline) line.visible = angry;
      for (const f of this.faces.sleepy) f.visible = !angry;
      for (const f of this.faces.angry) f.visible = angry;
      this.aura.visible = angry;
    }
    const label = s.carrying ? 'carry' : s.mood === 'return' ? 'idle' : s.mood;
    if (label !== this.labelKey) {
      this.labelKey = label;
      if (this.label) {
        this.root.remove(this.label);
        if (!this.label.userData.badge) this.label.material.map.dispose(); // badge images are shared
        this.label.material.dispose();
      }
      this.label = moodSprite(this.type, label);
      this.badgeK = 0;
      this.label.position.y = this.labelY();
      this.root.add(this.label);
    }
    if (s.carrying !== this.carryKey) {
      this.carryKey = s.carrying;
      if (this.egg) this.body.remove(this.egg);
      this.egg = null;
      if (s.carrying) {
        this.egg = createItemMesh(JSON.parse(s.carrying), 1.3); // the pet it took back
        this.egg.position.set(0, this.height * 0.75, -this.height * 0.15);
        this.body.add(this.egg);
      }
    }
  }

  // The protector goes along in springy hops: it shoots up stretched a little taller, rounds out at
  // the top of the hop and stretches again on the way down. It never squashes flat on the ground (it
  // keeps its normal shape there). Big bounds while chasing, small ones while walking.
  updateJellyHop(dt) {
    const chase = this.mood === 'chase';
    const amount = chase ? 1 : this.move * 0.55;    // how hard it bounces (0 = standing still)
    const rate = chase ? JELLY_CHASE_HOPS : JELLY_WALK_HOPS + Math.min(0.8, this.speed * 0.02);
    const before = this.hopP || 0;
    this.hopP = (before + dt * rate) % 1;
    const p = this.hopP;
    let height = 0, want;
    if (p < JELLY_GROUND) {
      want = 0; // on the ground: its normal shape, not squashed
    } else {
      // in the air: stretched while going fast up or down, round at the top
      const q = (p - JELLY_GROUND) / (1 - JELLY_GROUND);
      height = 4 * q * (1 - q);
      want = Math.abs(1 - 2 * q) * 0.24 * amount;
      if (q < 0.12 && amount > 0.15) this.jellyV = Math.max(this.jellyV || 0, 3.5 * amount); // boing off the floor
    }
    this.body.position.y = height * this.height * (chase ? 0.34 : 0.14) * amount;
    // the jelly spring chases that shape, overshooting into a wobble
    let s = this.jellyS || 0, v = this.jellyV || 0;
    const h = Math.min(dt, 1 / 30) / 2;
    for (let i = 0; i < 2; i++) {
      v += (-JELLY_STIFFNESS * (s - want) - JELLY_DAMPING * v) * h;
      s += v * h;
    }
    s = Math.max(0, Math.min(0.55, s)); // (stretched taller only, never flattened)
    if (s === 0 && v < 0) v = 0;
    this.jellyS = s;
    this.jellyV = v;
    const sy = 1 + s, sxz = 1 / Math.sqrt(sy); // (the same amount of jelly, just pushed about)
    this.mesh.scale.set(this.baseScale * sxz, this.baseScale * sy, this.baseScale * sxz);
  }

  update(dt) {
    const before = this.root.position.clone();
    if (this.root.position.distanceTo(this.target) > 40) this.root.position.copy(this.target);
    else this.root.position.lerp(this.target, 1 - Math.exp(-dt * AnimalView.smoothing));
    this.root.rotation.y = lerpAngle(this.root.rotation.y, this.targetRy, 1 - Math.exp(-dt * AnimalView.smoothing));
    this.speed = dt > 0 ? before.distanceTo(this.root.position) / dt : 0;

    // a walk cycle that runs faster with speed; jointed guards walk with their limbs and only bob a
    // little, the others hop
    this.t += dt * (2 + this.speed * 0.35);
    this.time = (this.time || 0) + dt;
    const moving = Math.min(1, this.speed / 6);
    this.move = (this.move || 0) + (moving - (this.move || 0)) * Math.min(1, dt * 6);
    const alertT = this.slams && this.mood === 'alert' ? (performance.now() - this.alertAt) / 1000 : null;
    if (this.limbs) animateRig(this.limbs, this.t, this.move, this.mood === 'chase', this.time, alertT);
    this.updateJellyHop(dt);
    this.body.rotation.x = this.mood === 'chase' ? 0.12 : 0;
    if (alertT !== null) {
      // rearing up as the trunk rises, then dropping forward as it slams down
      const up = Math.min(1, alertT / SLAM_AT);
      const ease = up * up * (3 - 2 * up);
      const down = alertT > SLAM_AT ? Math.min(1, (alertT - SLAM_AT) / 0.1) : 0;
      const settle = alertT > SLAM_AT + 0.1 ? Math.max(0, 1 - (alertT - SLAM_AT - 0.1) / 0.5) : 1;
      this.body.rotation.x = (-0.16 * ease * (1 - down) + 0.07 * down) * settle;
      this.body.position.y += 0.9 * ease * (1 - down) * this.mesh.scale.y * 0.1;
      if (!this.slammed && alertT >= SLAM_AT + 0.08) {
        this.slammed = true;
        // where the trunk hits: in front of it
        const reach = 7 * this.baseScale;
        const ry = this.root.rotation.y;
        AnimalView.onSlam?.(this, this.root.position.x + Math.sin(ry) * reach, this.root.position.z + Math.cos(ry) * reach);
      }
    }
    if (this.outlined) {
      this.aura.material.opacity = 0.35 + Math.abs(Math.sin(this.time * 5)) * 0.3;
      // the red line throbs (one shared material: advanced once per frame by whichever animal runs first)
      const now = performance.now();
      if (now - outlineClock > 8) {
        outlineClock = now;
        outlineMaterial.uniforms.uWidth.value = 0.14 + Math.abs(Math.sin(now / 180)) * 0.1;
      }
    }
    if (this.fire) this.updateFire();
    if (this.thunder) this.updateThunder(dt);
    if (!this.label) return;
    this.label.position.y = this.labelY() + (this.mood === 'alert' ? Math.abs(Math.sin(this.t * 3)) * 0.8 : 0);
    if (this.label.userData.badge) {
      // the difficulty badge pops in when the player comes near, and fades away again
      const v = AnimalView.viewer;
      const near = v ? Math.hypot(v.x - this.root.position.x, v.z - this.root.position.z) < BADGE_NEAR : false;
      this.badgeK += ((near ? 1 : 0) - this.badgeK) * Math.min(1, dt * 6);
      const k = this.badgeK;
      this.label.visible = k > 0.02;
      this.label.material.opacity = k;
      const pop = 0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.15;
      this.label.scale.set(BADGE_HEIGHT * (640 / 420) * pop, BADGE_HEIGHT * pop, 1);
    }
  }

  // the flames from every mouth, the way each head points (and a little up)
  updateFire() {
    const f = this.fire;
    const shown = this.root.visible !== false && this.visible !== false;
    f.points.visible = shown;
    if (!shown) return;
    const angry = this.mood === 'chase' || this.mood === 'alert';
    const time = this.time;
    const breathing = (t) => angry || t - Math.floor(t / FIRE_EVERY) * FIRE_EVERY < FIRE_BURST;
    const k = this.mesh.scale.x;
    this.root.updateMatrixWorld(true);
    this.mouths.forEach((mouth, m) => {
      mouth.getWorldPosition(_fireAt);
      mouth.getWorldDirection(_fireDir);   // the head's forward (+z) direction
      _fireDir.y += 0.12;
      _fireDir.normalize();
      for (let j = 0; j < FIRE_PER_MOUTH; j++) {
        const i = m * FIRE_PER_MOUTH + j;
        const age = ((time / FIRE_LIFE + j / FIRE_PER_MOUTH + m * 0.31) % 1) * FIRE_LIFE;
        const on = breathing(time - age) ? 1 : 0;
        const d = age * 12 * k, spread = age * 2.6 * k;
        f.positions[i * 3] = _fireAt.x + _fireDir.x * d + f.jitter[i * 3] * spread;
        f.positions[i * 3 + 1] = _fireAt.y + _fireDir.y * d + f.jitter[i * 3 + 1] * spread + age * age * 3 * k;
        f.positions[i * 3 + 2] = _fireAt.z + _fireDir.z * d + f.jitter[i * 3 + 2] * spread;
        fireColor(age / FIRE_LIFE, f.colors, i, on);
      }
    });
    f.geometry.attributes.position.needsUpdate = true;
    f.geometry.attributes.color.needsUpdate = true;
  }

  // Thunder balls: spat from the mouth up into the sky, they arc over and crash to the ground, where
  // lightning strikes (AnimalView.onBolt). Now and then while calm, often while it chases.
  updateThunder(dt) {
    const th = this.thunder;
    const shown = this.root.visible !== false && this.visible !== false;
    const angry = this.mood === 'chase' || this.mood === 'alert';
    th.next -= dt;
    if (shown && th.next <= 0) {
      th.next = angry ? THUNDER_EVERY_ANGRY : THUNDER_EVERY;
      const ball = th.balls.find((b) => !b.live);
      if (ball) {
        const mouth = this.thunderMouths[0];
        this.root.updateMatrixWorld(true);
        mouth.getWorldPosition(ball.pos);
        mouth.getWorldDirection(_fireDir);
        _fireDir.y = 0;
        _fireDir.normalize();
        const spread = (Math.random() - 0.5) * 0.8;
        const fx = _fireDir.x * Math.cos(spread) - _fireDir.z * Math.sin(spread);
        const fz = _fireDir.x * Math.sin(spread) + _fireDir.z * Math.cos(spread);
        const forward = THUNDER_FORWARD * (0.6 + Math.random() * 0.8);
        ball.vel.set(fx * forward, THUNDER_UP * (0.85 + Math.random() * 0.3), fz * forward);
        ball.live = true;
        ball.age = 0;
        this.jawOpenT = 0.5; // the jaw opens wide as it spits
      }
    }
    this.jawOpenT = Math.max(0, (this.jawOpenT || 0) - dt);
    if (this.jawOpenT > 0) {
      for (const l of this.limbs) {
        if (l.breath === 'thunder' && l.lowerNode) l.lowerNode.rotation.x = Math.max(l.lowerNode.rotation.x, l.lower.open * Math.min(1, this.jawOpenT * 4));
      }
    }
    for (const ball of th.balls) {
      if (!ball.live) { ball.group.visible = false; continue; }
      ball.age += dt;
      ball.vel.y -= THUNDER_GRAVITY * dt;
      ball.pos.addScaledVector(ball.vel, dt);
      ball.group.position.copy(ball.pos);
      ball.group.visible = shown;
      // it crackles: the glow pulses and jitters
      const pulse = 1 + Math.sin(ball.age * 40) * 0.15 + (Math.random() - 0.5) * 0.2;
      ball.glow.scale.setScalar(th.size * 2.4 * pulse);
      ball.core.scale.setScalar(th.size * pulse);
      if (ball.pos.y <= 0.5 || ball.age > 8) {
        ball.live = false;
        ball.group.visible = false;
        if (shown && ball.pos.y <= 0.5) AnimalView.onBolt?.(ball.pos.x, ball.pos.z);
      }
    }
  }

  // Taken out of the world (a player's own chaser that has gone home).
  dispose() {
    this.root.parent?.remove(this.root);
    this.root.traverse((o) => { if (o.isMesh && !o.material?.isShaderMaterial) o.geometry?.dispose?.(); });
    if (this.label && !this.label.userData.badge) { this.label.material.map?.dispose(); this.label.material.dispose(); }
    if (this.fire) { this.fire.points.parent?.remove(this.fire.points); this.fire.geometry.dispose(); }
    if (this.thunder) for (const b of this.thunder.balls) b.group.parent?.remove(b.group);
  }

  labelY() {
    return this.height + (this.label?.userData.badge ? BADGE_HEIGHT * 0.62 : LABEL_HEIGHT * 0.65);
  }
}
