// The stage guards that are dumplings, all the same smooth round shape (not blocks):
// Stage 1's Giant Dumpling: a smooth, round, shiny gold dumpling (not blocks), its pleats
// gathered and twisted together on top, a sleepy face, tree roots wrapped down its sides into the
// ground, and a small tree growing out of its top. Built in the same units as the other guard rigs
// (about 7 across and 5.5 tall before AnimalView scales it); the front is +z.
// Stage 2's Ocean Dumpling: pearly white, a glowing band round its bottom, glowing sea-plant fronds
// and gold shells on top holding a glowing pearl, a fish tail. Stage 3's Gem Dumpling: icy white with
// gem plates on its sides and a gold crown set with glowing gems and a tall crystal. Stage 4's Storm
// Dumpling: pearly white with a pastel shimmer, a glowing rainbow arching over its head from two
// clouds, a ring of clouds turning round its bottom and lightning flashing round it. Stage 5's Lava
// Dumpling: glossy teal marbled with white swirls and crackling streaks, three hot cups on its top
// with steam rising out of them. Stage 6's Spellbook Dumpling: see-through glowing purple, a crescent
// on its forehead, a gold seal on its side and a long open spell book floating over its head.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowMap } from './Effects.js';

// The dumpling's outline from the bottom middle to the top: [radius, height].
const PROFILE = [
  [0, 0], [2.6, 0], [3.15, 0.22], [3.48, 0.75], [3.62, 1.5], [3.55, 2.35], [3.25, 3.2],
  [2.7, 3.95], [2.0, 4.55], [1.3, 4.98], [0.7, 5.26], [0.3, 5.42], [0, 5.48],
];
const TOP = PROFILE[PROFILE.length - 1][1];
const PLEATS = 11;

// The body's radius at a height (straight lines between the outline's points).
function radiusAt(y) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r1, y1] = PROFILE[i], [r0, y0] = PROFILE[i - 1];
    if (y <= y1) return r0 + (r1 - r0) * ((y - y0) / Math.max(1e-6, y1 - y0));
  }
  return 0;
}

const GOLD = new THREE.MeshPhongMaterial({
  color: '#ffc62e', specular: '#fff4c4', shininess: 70, emissive: '#6a4400', emissiveIntensity: 0.6,
});
const ROOT = new THREE.MeshLambertMaterial({ color: '#4a2c16' });
const LEAF = new THREE.MeshLambertMaterial({ color: '#4caf50', flatShading: true });
const LEAF_LIGHT = new THREE.MeshLambertMaterial({ color: '#6ccb52', flatShading: true });
const INK = new THREE.MeshBasicMaterial({ color: '#2a1606' });
const BLUSH = new THREE.MeshBasicMaterial({ color: '#ff8fa8', transparent: true, opacity: 0.75, depthWrite: false });
const EYE_WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const ANGRY_RED = new THREE.MeshBasicMaterial({ color: '#e8202e' });

// The round body: the outline turned round, then the top pushed in and out into pleats that twist
// a little as they climb to the knot.
function bodyGeometry() {
  const points = [];
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i + 1];
    for (let k = 0; k < 4; k++) points.push(new THREE.Vector2(r0 + (r1 - r0) * (k / 4), y0 + (y1 - y0) * (k / 4)));
  }
  points.push(new THREE.Vector2(0, TOP));
  let geo = new THREE.LatheGeometry(points, 96);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo, 1e-4); // one smooth surface, no seam
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = y / TOP;
    const s = THREE.MathUtils.smoothstep(h, 0.42, 0.95); // pleats only on the upper part
    if (s <= 0) continue;
    const a = Math.atan2(z, x) + h * 0.7;                 // the twist
    const bulge = 1 + s * 0.09 * Math.cos(a * PLEATS);
    pos.setX(i, x * bulge);
    pos.setZ(i, z * bulge);
    pos.setY(i, y + s * 0.06 * Math.cos(a * PLEATS));
  }
  geo.computeVertexNormals();
  return geo;
}

// A tube along a curve, thick at its start and thin at its end (a root, a branch).
function taperedTube(points, from, to, material) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 24, radial = 8;
  const geo = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = geo.attributes.position;
  const c = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    const r = from + (to - from) * (i / segs);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

// A root starting under the little tree and winding down the side at angle a into the ground.
function root(a, spiral) {
  const pts = [];
  for (let k = 0; k <= 10; k++) {
    const h = 0.97 - k * 0.097;          // from near the top to the ground
    const y = Math.max(0.15, h * TOP);
    const ang = a + spiral * (1 - h);
    const r = radiusAt(y) + 0.12;
    pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
  }
  const end = a + spiral * 1.05;
  pts.push(new THREE.Vector3(Math.cos(end) * 4.6, 0.12, Math.sin(end) * 4.6)); // spreading out over the ground
  return { mesh: taperedTube(pts, 0.34, 0.1, ROOT), pts };
}

function leaf(x, y, z, s, material = LEAF) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 6, 4), material);
  m.scale.set(1.6, 0.35, 0.9);
  m.position.set(x, y, z);
  m.rotation.set(Math.random() * 0.6, Math.random() * Math.PI * 2, Math.random() * 0.6);
  return m;
}

// Puts a thin curved piece on the front of the body at (x, y), facing out.
function onFace(mesh, x, y) {
  const r = radiusAt(y);
  const z = Math.sqrt(Math.max(0, r * r - x * x)) + 0.03;
  mesh.position.set(x, y, z);
  mesh.lookAt(x * 2.2, y + (y - 1.8) * 0.25, z * 2.2);
  return mesh;
}

let BODY_GEO = null; // shared by every dumpling guard

// The round body, the knot on top and the sleepy face. mouth: 'smile' or 'o' (a little round mouth).
function baseBody(material, mouth = 'smile', face = true) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(BODY_GEO ??= bodyGeometry(), material);
  body.castShadow = true;
  group.add(body);
  // the knot where the pleats meet
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), material);
  knot.scale.set(1, 0.7, 1);
  knot.position.y = TOP - 0.1;
  group.add(knot);
  if (!face) return group; // (the ninja: only its eyes show, drawn by itself)
  // the sleepy face: closed eyes curving down, a small mouth, pink cheeks
  const arc = (r, t) => new THREE.TorusGeometry(r, t, 8, 20, Math.PI);
  const sleepy = new THREE.Group();
  sleepy.userData.face = 'sleepy';
  group.add(sleepy);
  for (const s of [-1, 1]) {
    const eye = onFace(new THREE.Mesh(arc(0.42, 0.085), INK), s * 1.05, 3.05);
    eye.rotateZ(Math.PI); // the arc hangs down: a closed eye
    sleepy.add(eye);
    group.add(onFace(new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), BLUSH), s * 1.8, 2.5));
  }
  if (mouth === 'o') sleepy.add(onFace(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 8, 16), INK), 0, 2.4));
  else {
    const smile = onFace(new THREE.Mesh(arc(0.3, 0.07), INK), 0, 2.45);
    smile.rotateZ(Math.PI);
    sleepy.add(smile);
  }
  // the angry face, shown while it chases a thief (AnimalView): eyes wide open with small red
  // pupils glaring, brows slanting down to the middle, a frown. Hidden until then (and never baked
  // into the pets: hidden parts are left out)
  const angry = new THREE.Group();
  angry.userData.face = 'angry';
  angry.visible = false;
  group.add(angry);
  for (const s of [-1, 1]) {
    angry.add(onFace(new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), EYE_WHITE), s * 1.05, 3.0));
    const ring = onFace(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), INK), s * 1.05, 3.0);
    angry.add(ring);
    const pupil = onFace(new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), ANGRY_RED), s * 0.92, 2.95);
    pupil.translateZ(0.02);
    angry.add(pupil);
    const dot = onFace(new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), INK), s * 0.92, 2.95);
    dot.translateZ(0.03);
    angry.add(dot);
    const brow = onFace(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.2, 0.12), INK), s * 1.0, 3.72);
    brow.rotateZ(s * 0.42); // the inner ends low: a scowl
    angry.add(brow);
  }
  angry.add(onFace(new THREE.Mesh(arc(0.32, 0.08), INK), 0, 2.3)); // the frown (the arc bulges up)
  return group;
}

// A point on the body's surface at height y, angle a round it (0 = +x, PI / 2 = the front), lifted out.
function onBody(y, a, lift = 0) {
  const r = radiusAt(y) + lift;
  return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
}

// A soft glow (a sprite) for pearls and crystals.
function halo(color, size) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sprite.scale.set(size, size, 1);
  return sprite;
}

// Stage 1: the gold dumpling with roots (the little tree on top is a separate swaying part).
export function dumplingBody() {
  const group = baseBody(GOLD);

  // the roots, kept clear of the face (the front is +z, i.e. angle PI / 2)
  for (const [a, spiral] of [[0.3, -0.5], [2.85, 0.5], [3.8, 0.35], [4.75, -0.3], [5.65, -0.45]]) {
    const { mesh, pts } = root(a, spiral);
    group.add(mesh);
    // a couple of leaves sprouting from it
    const p = pts[4], q = pts[7];
    group.add(leaf(p.x * 1.06, p.y + 0.2, p.z * 1.06, 1));
    if (a > 3) group.add(leaf(q.x * 1.07, q.y + 0.15, q.z * 1.07, 0.8, LEAF_LIGHT));
  }
  return group;
}

// The little tree growing out of the top: a crooked trunk, two branches, low-poly leaf clumps.
// Its base is at (0, 0, 0): it hangs from a pivot on top of the knot.
export function dumplingSprout() {
  const group = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  group.add(taperedTube([V(0, -0.3, 0), V(0.15, 0.8, 0.05), V(-0.1, 1.7, 0), V(0.2, 2.6, -0.05)], 0.36, 0.16, ROOT));
  group.add(taperedTube([V(0, 1.4, 0), V(0.6, 1.9, 0.1), V(1.2, 2.2, 0.15)], 0.15, 0.07, ROOT));
  group.add(taperedTube([V(0.05, 1.9, 0), V(-0.6, 2.3, -0.1), V(-1.1, 2.7, -0.1)], 0.13, 0.06, ROOT));
  for (const [x, y, z, s, m] of [[0.2, 3.1, 0, 1.1, LEAF], [1.3, 2.55, 0.2, 0.75, LEAF_LIGHT], [-1.15, 3.0, -0.1, 0.8, LEAF], [-0.3, 3.55, 0.35, 0.6, LEAF_LIGHT]]) {
    const clump = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), m);
    clump.position.set(x, y, z);
    clump.scale.set(1, 0.75, 1);
    clump.rotation.set(0.3, x, 0.2);
    clump.castShadow = true;
    group.add(clump);
  }
  return group;
}

// ---------------------------------------------------------------- stage 2: the Ocean Dumpling
const PEARL = new THREE.MeshPhongMaterial({ color: '#e9f1fb', specular: '#ffffff', shininess: 90, emissive: '#24465c', emissiveIntensity: 0.4 });
const SEA_GLOW = new THREE.MeshBasicMaterial({ color: '#6ff6ff' });
const SEA_GLOW_SOFT = new THREE.MeshBasicMaterial({ color: '#c8fcff' });
const SHELL_GOLD = new THREE.MeshPhongMaterial({ color: '#e8b84a', specular: '#fff2c0', shininess: 80, emissive: '#4a3000', emissiveIntensity: 0.4, side: THREE.DoubleSide });
const TAIL = new THREE.MeshPhongMaterial({ color: '#3ab8d0', specular: '#c8fcff', shininess: 60, emissive: '#0a4a5a', emissiveIntensity: 0.5 });

// A scallop shell: a ribbed half disc.
function scallop(size) {
  const g = new THREE.Group();
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(size, size, 0.14, 14, 1, false, -Math.PI / 2, Math.PI), SHELL_GOLD);
  fan.rotation.x = Math.PI / 2;
  g.add(fan);
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, size * 0.95, 0.2), SHELL_GOLD);
    const a = -Math.PI / 2 + ((i + 0.5) / 5) * Math.PI;
    rib.position.set(Math.sin(a) * size * 0.47, Math.cos(a) * size * 0.47, 0.05);
    rib.rotation.z = -a;
    g.add(rib);
  }
  return g;
}

export function oceanBody() {
  const group = baseBody(PEARL, 'o');
  // the glowing band round its bottom
  const band = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(0.6) + 0.02, 0.13, 8, 72), SEA_GLOW);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.6;
  group.add(band);
  // glowing puffs down both sides
  for (const a of [0.05, Math.PI - 0.05]) {
    for (let i = 0; i < 6; i++) {
      const p = onBody(1.0 + i * 0.6, a, 0.05);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42 - i * 0.03, 12, 8), SEA_GLOW_SOFT);
      puff.position.copy(p);
      puff.scale.set(0.7, 1, 1);
      group.add(puff);
    }
  }
  // gold shells on the shoulders, facing out
  for (const a of [0.55, Math.PI - 0.55, -Math.PI / 2]) {
    const shell = scallop(0.75);
    const p = onBody(4.05, a, 0.05);
    shell.position.copy(p);
    shell.lookAt(p.x * 2, p.y + 1.2, p.z * 2);
    group.add(shell);
  }
  // a fish tail curling up behind it
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const side of [-1, 1]) {
    group.add(taperedTube([V(0, 1.6, -3.2), V(side * 0.6, 2.0, -4.4), V(side * 1.3, 3.0, -4.9), V(side * 1.5, 3.9, -4.3)], 0.55, 0.12, TAIL));
    group.add(taperedTube([V(0, 1.7, -3.3), V(side * 0.7, 2.15, -4.5), V(side * 1.35, 3.1, -4.95), V(side * 1.55, 3.95, -4.35)], 0.12, 0.05, SEA_GLOW));
  }
  return group;
}

// On top: four glowing sea-plant fronds waving up and out, a gold cup and the glowing pearl.
export function oceanCrest() {
  const group = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const [sx, sz, h] of [[1, 0.35, 1], [-1, 0.35, 1], [0.7, -0.8, 0.85], [-0.7, -0.8, 0.85]]) {
    const pts = [V(0, 0, 0), V(sx * 0.9, 0.9 * h, sz * 0.4), V(sx * 1.4, 2.0 * h, sz * 0.7), V(sx * 2.4, 2.6 * h, sz * 0.9), V(sx * 2.6, 3.6 * h, sz * 1.1)];
    group.add(taperedTube(pts, 0.32, 0.06, SEA_GLOW));
    group.add(taperedTube(pts.map((p) => p.clone().add(V(sx * 0.25, -0.15, 0))), 0.14, 0.03, SEA_GLOW_SOFT));
  }
  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), SHELL_GOLD);
  cup.position.y = 0.55;
  group.add(cup);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  pearl.position.y = 0.75;
  group.add(pearl);
  const glow = halo('#bff8ff', 4);
  glow.position.y = 0.75;
  group.add(glow);
  return group;
}

// ---------------------------------------------------------------- stage 3: the Gem Dumpling
const ICE = new THREE.MeshPhongMaterial({ color: '#e8eefc', specular: '#ffffff', shininess: 100, emissive: '#2e2a5a', emissiveIntensity: 0.35 });
const GEM_PLATE = new THREE.MeshPhongMaterial({ color: '#bfe4ff', specular: '#ffffff', shininess: 120, emissive: '#3a5a9a', emissiveIntensity: 0.5, transparent: true, opacity: 0.85, flatShading: true });
const CROWN_GOLD = new THREE.MeshPhongMaterial({ color: '#e8bc52', specular: '#fff4c8', shininess: 90, emissive: '#503400', emissiveIntensity: 0.45 });
const GEM_PINK = new THREE.MeshBasicMaterial({ color: '#ff8ae8' });
const GEM_TEAL = new THREE.MeshBasicMaterial({ color: '#7ff8f0' });
const PEARL_BEAD = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 100, emissive: '#5a5a6a', emissiveIntensity: 0.4 });

function gem(material, size, tall = 1.5) {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), material);
  m.scale.set(1, tall, 1);
  return m;
}

export function gemBody() {
  const group = baseBody(ICE, 'o');
  // gem plates set into its sides and back, each with a thin gold rim
  for (const [y, a, s] of [[2.6, 0.15, 1.1], [1.7, -0.5, 0.9], [2.8, Math.PI - 0.15, 1.1], [1.7, Math.PI + 0.5, 0.9], [2.5, -Math.PI / 2, 1.2], [3.6, -1.2, 0.8]]) {
    const p = onBody(y, a, -0.05); // set into the body, not floating
    const plate = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), GEM_PLATE);
    plate.scale.set(1, 1.25, 0.32);
    plate.position.copy(p);
    plate.lookAt(p.x * 2, p.y, p.z * 2);
    group.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(s * 0.95, 0.05, 6, 4), CROWN_GOLD);
    rim.position.copy(onBody(y, a, 0.06));
    rim.lookAt(p.x * 2, p.y, p.z * 2);
    rim.rotateZ(Math.PI / 4);
    rim.scale.set(1, 1.25, 1);
    group.add(rim);
  }
  // a teal gem on a gold clasp at the front, under its mouth
  const clasp = gem(GEM_TEAL, 0.32, 1.3);
  clasp.position.copy(onBody(1.35, Math.PI / 2, 0.15));
  group.add(clasp);

  // the crown: a gold band with pearls, gold spikes topped with glowing gems, a tall crystal
  const crownY = 4.45, crownR = radiusAt(crownY) + 0.05;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(crownR, 0.14, 8, 48), CROWN_GOLD);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = crownY;
  group.add(ring);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), PEARL_BEAD);
    bead.position.set(Math.cos(a) * (crownR + 0.1), crownY, Math.sin(a) * (crownR + 0.1));
    group.add(bead);
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
    const c = Math.cos(a), sn = Math.sin(a);
    const tip = V(c * crownR * 1.08, crownY + 1.3, sn * crownR * 1.08);
    group.add(taperedTube([V(c * crownR, crownY, sn * crownR), V(c * crownR * 1.1, crownY + 0.7, sn * crownR * 1.1), tip], 0.13, 0.06, CROWN_GOLD));
    const g = gem(i % 2 ? GEM_TEAL : GEM_PINK, 0.32, 1.6);
    g.position.copy(tip).add(V(0, 0.35, 0));
    group.add(g);
  }
  const crystal = gem(new THREE.MeshBasicMaterial({ color: '#aaf8ff', transparent: true, opacity: 0.9 }), 0.6, 2.4);
  crystal.position.y = TOP + 1.5; // standing on the knot, in the middle of the crown
  group.add(crystal);
  const glow = halo('#aaf4ff', 4.5);
  glow.position.y = crystal.position.y;
  group.add(glow);
  return group;
}

// ---------------------------------------------------------------- stage 4: the Storm Dumpling
const SKY_PEARL = new THREE.MeshPhongMaterial({ color: '#faf4ff', specular: '#ffffff', shininess: 110, emissive: '#5c5280', emissiveIntensity: 0.38 });
const CLOUD_WHITE = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8a96b0', emissiveIntensity: 0.35 });
const BOW = ['#ff6a7a', '#ffa04a', '#ffe45a', '#72e47a', '#5ac0ff', '#8a84ff', '#c88aff'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
const SHIMMER = ['#ffc8f0', '#c8e8ff', '#fff4b8', '#d8c8ff'].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8 }));
const BOLT = new THREE.MeshBasicMaterial({ color: '#fff7b0' });
const BOLT_CORE = new THREE.MeshBasicMaterial({ color: '#ffffff' });

// a soft round cloud of a few white balls, s = its size
function cloud(s) {
  const group = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0.35, 0, 0.62], [0.62, 0.2, 0.1, 0.46], [-0.6, 0.22, -0.05, 0.48], [0.22, 0.65, -0.1, 0.42], [-0.25, 0.1, 0.35, 0.4]]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r * s, 14, 10), CLOUD_WHITE);
    ball.position.set(x * s, y * s, z * s);
    group.add(ball);
  }
  return group;
}

export function skyBody() {
  const group = baseBody(SKY_PEARL);
  // a pastel shimmer on its skin: small soft diamonds of pink, blue, yellow and lilac
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.25, y = 0.9 + ((i * 7) % 10) * 0.33;
    if (Math.abs(a - Math.PI / 2) < 0.55 && y > 1.9) continue; // not over the face
    const p = onBody(y, a, 0.02);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.22 + (i % 3) * 0.07, 4), SHIMMER[i % SHIMMER.length]);
    d.position.copy(p);
    d.lookAt(p.x * 2, p.y, p.z * 2);
    group.add(d);
  }
  // the rainbow over its head, standing a little behind the face, its ends in two clouds
  const bowY = 2.0;
  BOW.forEach((material, i) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(6.0 - i * 0.26, 0.14, 8, 56, Math.PI), material);
    arc.position.set(0, bowY, -0.6);
    group.add(arc);
  });
  const shine = halo('#fff2fa', 9);
  shine.position.set(0, bowY + 4.6, -0.8);
  group.add(shine);
  for (const side of [-1, 1]) {
    const c = cloud(1.9);
    c.position.set(side * 5.3, bowY - 0.9, -0.5);
    group.add(c);
  }
  return group;
}

// The ring of clouds round its bottom (turned slowly by the rig).
export function skyClouds() {
  const group = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = cloud(1.1 + (i % 3) * 0.25);
    c.position.set(Math.cos(a) * 4.1, -0.1 + (i % 2) * 0.25, Math.sin(a) * 4.1);
    group.add(c);
  }
  return group;
}

// Lightning round it: jagged glowing bolts from above its head down into the clouds (the rig flashes
// them every few seconds, see 'zap' in GuardRigs).
export function skyBolts() {
  const group = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + 0.4;
    const r = 5.2 + (b % 2) * 0.8;
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, zig = k % 2 ? 0.6 : -0.6;
      const ra = a + zig * 0.12 * (1 - t * 0.3);
      pts.push(V(Math.cos(ra) * (r - t * 0.8), 8.5 - t * 8, Math.sin(ra) * (r - t * 0.8)));
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const len = pts[k].distanceTo(pts[k + 1]);
      for (const [mat, w] of [[BOLT, 0.26], [BOLT_CORE, 0.12]]) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), mat);
        seg.position.copy(pts[k]).lerp(pts[k + 1], 0.5);
        seg.lookAt(pts[k + 1]);
        group.add(seg);
      }
    }
    const spark = halo('#fff4a0', 3.2);
    spark.position.copy(pts[pts.length - 1]);
    group.add(spark);
  }
  const flash = halo('#e8f0ff', 16);
  flash.position.y = 4;
  group.add(flash);
  return group; // (the rig shows it in flashes)
}

// ---------------------------------------------------------------- stage 5: the Lava Dumpling
const TEAL = new THREE.MeshPhongMaterial({ color: '#58d2e2', specular: '#ffffff', shininess: 110, emissive: '#0e4a5a', emissiveIntensity: 0.45 });
const SWIRL = new THREE.MeshPhongMaterial({ color: '#f2fdff', specular: '#ffffff', shininess: 90, emissive: '#5a9aa8', emissiveIntensity: 0.4 });
const CRACKLE = new THREE.MeshBasicMaterial({ color: '#e8ffff' });
const CHINA = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 80, emissive: '#6a7a88', emissiveIntensity: 0.3 });
const TEA = new THREE.MeshBasicMaterial({ color: '#6ff0ff' });

// where its three cups sit (angle round the top: two at the front corners, one at the back)
const CUPS = [Math.PI / 2 + 0.95, Math.PI / 2 - 0.95, -Math.PI / 2].map((a) => {
  const p = onBody(4.35, a, -0.05);
  return { a, x: p.x, y: p.y, z: p.z };
});
const CUP_TILT = 0.38;

export function lavaBody() {
  const group = baseBody(TEAL);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // white marble swirls winding over its skin (kept off the face)
  for (const [a0, y0, len, turn] of [[-1.1, 1.0, 2.6, 0.6], [3.0, 0.9, 2.4, -0.6], [3.6, 1.6, 2.2, 0.7], [-1.6, 1.2, 3, -1], [-0.7, 3.3, 1.4, 0.4], [3.4, 3.4, 1.4, -0.5], [-2.4, 3.2, 1.6, 0.8]]) {
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, y = y0 + t * len * 0.6, a = a0 + Math.sin(t * Math.PI) * turn + t * 0.4;
      pts.push(onBody(Math.min(4.6, y), a, 0.02));
    }
    group.add(taperedTube(pts, 0.16, 0.04, SWIRL));
  }
  // bright crackling streaks, like the swirls charged up
  for (const [a, y] of [[0.35, 2.2], [2.75, 2.6], [-1.2, 2.0]]) {
    const pts = [0, 1, 2, 3, 4].map((k) => onBody(y + k * 0.35, a + (k % 2 ? 0.12 : -0.12), 0.04));
    for (let k = 0; k < pts.length - 1; k++) {
      const len = pts[k].distanceTo(pts[k + 1]);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), CRACKLE);
      seg.position.copy(pts[k]).lerp(pts[k + 1], 0.5);
      seg.lookAt(pts[k + 1]);
      group.add(seg);
    }
  }
  // the three hot cups, each on a saucer, tipped a little outwards, full of glowing tea
  for (const c of CUPS) {
    const cup = new THREE.Group();
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.62, 0.12, 24), CHINA);
    cup.add(saucer);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.42, 0.62, 24, 1, true), CHINA);
    body.position.y = 0.37;
    body.material.side = THREE.DoubleSide;
    cup.add(body);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), CHINA);
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.y = 0.07;
    cup.add(bottom);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24), TEA);
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.58;
    cup.add(tea);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 14), CHINA);
    handle.position.set(0.6, 0.38, 0);
    cup.add(handle);
    const glowTea = halo('#9ff8ff', 1.8);
    glowTea.position.y = 0.7;
    cup.add(glowTea);
    cup.position.set(c.x, c.y, c.z);
    cup.rotation.set(0, -c.a, 0);           // its local +x points out from the middle
    cup.rotateZ(-CUP_TILT);                 // tipped outwards
    cup.rotateY(Math.PI / 2);               // handle to the side
    group.add(cup);
  }
  return group;
}

// The steam rising from the cups: soft white puffs that drift up, grow and fade (the rig moves them,
// see 'steam' in GuardRigs).
export function lavaSteam() {
  const group = new THREE.Group();
  for (const c of CUPS) {
    const out = 0.3; // over the tipped cup's mouth
    const sx = c.x + Math.cos(c.a) * out, sz = c.z + Math.sin(c.a) * out;
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0.5, depthWrite: false }));
      puff.userData = { x: sx, y: c.y + 0.7, z: sz, phase: i / 6, a: c.a };
      group.add(puff);
    }
  }
  return group;
}

// ---------------------------------------------------------------- stage 6: the Spellbook Dumpling
const AMETHYST = new THREE.MeshPhongMaterial({ color: '#9a7cff', specular: '#ffffff', shininess: 130, emissive: '#3a2a9a', emissiveIntensity: 0.5, transparent: true, opacity: 0.9 });
const MOON = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const SEAL_GOLD = new THREE.MeshPhongMaterial({ color: '#e8bc52', specular: '#fff4c8', shininess: 90, emissive: '#503400', emissiveIntensity: 0.45 });
const SEAL_FACE = new THREE.MeshPhongMaterial({ color: '#3a2a6a', shininess: 40, emissive: '#1a1040', emissiveIntensity: 0.5 });
const COVER = new THREE.MeshPhongMaterial({ color: '#7a4a3a', shininess: 30, emissive: '#2a140a', emissiveIntensity: 0.3 });
const PAGE = new THREE.MeshLambertMaterial({ color: '#f8eed6', emissive: '#5a4a30', emissiveIntensity: 0.25 });
const SIGIL = new THREE.MeshBasicMaterial({ color: '#ff6ad0', transparent: true, opacity: 0.9 });
const RIBBON = new THREE.MeshLambertMaterial({ color: '#6a3a9a', side: THREE.DoubleSide });

export function bookBody() {
  const group = baseBody(AMETHYST);
  // a soft glow inside, so it looks lit from within
  const inner = halo('#c8a8ff', 7);
  inner.position.y = 2.4;
  group.add(inner);
  // the white crescent moon on its forehead
  const moon = onFace(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20, Math.PI * 1.15), MOON), 0.25, 3.85);
  moon.rotateZ(1.2);
  group.add(moon);
  // the gold seal on its side: a rim, a dark face, a five-pointed star, two ribbon tails
  const p = onBody(2.5, 0.25, 0.1);
  const seal = new THREE.Group();
  seal.add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 28), SEAL_GOLD));
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.2, 28), SEAL_FACE);
  seal.add(face);
  for (let i = 0; i < 5; i++) { // the star: five lines joining every other point
    const a0 = (i / 5) * Math.PI * 2, a1 = ((i + 2) / 5) * Math.PI * 2;
    const p0 = new THREE.Vector3(Math.sin(a0) * 0.55, 0.12, Math.cos(a0) * 0.55), p1 = new THREE.Vector3(Math.sin(a1) * 0.55, 0.12, Math.cos(a1) * 0.55);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, p0.distanceTo(p1)), SEAL_GOLD);
    line.position.copy(p0).lerp(p1, 0.5);
    line.lookAt(p1);
    seal.add(line);
  }
  for (const sd of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.3), RIBBON);
    tail.position.set(sd * 0.3, 0, 0.9);
    tail.rotation.set(-Math.PI / 2, 0, sd * 0.25);
    seal.add(tail);
  }
  seal.position.copy(p);
  seal.lookAt(p.x * 2, p.y, p.z * 2);
  seal.rotateX(Math.PI / 2); // the disc's flat face outwards
  group.add(seal);
  return group;
}

// The spell book floating over its head: wide open, the covers and pages bent up in a shallow V,
// glowing pink circles drawn on both pages, a ribbon hanging down (the rig floats and turns it).
export function bookTome() {
  const group = new THREE.Group();
  for (const sd of [-1, 1]) {
    const half = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 3.4), COVER);
    cover.position.x = sd * 1.35;
    half.add(cover);
    // the pages: a block, thicker at the spine, a little curl at the outer edge
    const pages = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.32, 3.2), PAGE);
    pages.position.set(sd * 1.3, 0.22, 0);
    half.add(pages);
    const curl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.2, 10), PAGE);
    curl.rotation.x = Math.PI / 2;
    curl.position.set(sd * 2.5, 0.42, 0);
    half.add(curl);
    // the sigil: a glowing ring with a star inside
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 28), SIGIL);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sd * 1.25, 0.4, 0);
    half.add(ring);
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * Math.PI * 2, a1 = ((i + 2) / 5) * Math.PI * 2;
      const p0 = new THREE.Vector3(sd * 1.25 + Math.sin(a0) * 0.6, 0.41, Math.cos(a0) * 0.6), p1 = new THREE.Vector3(sd * 1.25 + Math.sin(a1) * 0.6, 0.41, Math.cos(a1) * 0.6);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, p0.distanceTo(p1)), SIGIL);
      line.position.copy(p0).lerp(p1, 0.5);
      line.lookAt(p1);
      half.add(line);
    }
    half.rotation.z = sd * 0.2; // the V
    group.add(half);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.4, 10), COVER);
  spine.rotation.x = Math.PI / 2;
  spine.position.y = -0.08;
  group.add(spine);
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1), RIBBON); // the bookmark, hanging out of the front
  ribbon.position.set(0.25, -0.45, 1.72);
  ribbon.rotation.z = 0.15;
  group.add(ribbon);
  const glow = halo('#ffb8f0', 5);
  glow.position.y = 0.8;
  group.add(glow);
  group.rotation.x = 0.35; // tipped towards the front, so its pages show
  return group;
}

// ---------------------------------------------------------------- stage 7: the Dream Dumpling
// See-through lilac, glowing softly inside, little stars on its skin, wisps curling up off its top
// and back like slow flames, Zzz rising as it sleeps.
const DREAM = new THREE.MeshPhongMaterial({ color: '#d8c4ff', specular: '#ffffff', shininess: 120, emissive: '#5a3aa8', emissiveIntensity: 0.45, transparent: true, opacity: 0.9 });
const WISP = new THREE.MeshPhongMaterial({ color: '#f6eeff', specular: '#ffffff', shininess: 90, emissive: '#a88ae8', emissiveIntensity: 0.55, transparent: true, opacity: 0.85 });
const STAR_WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });

export function dreamBody() {
  const group = baseBody(DREAM);
  const inner = halo('#e0c8ff', 8);
  inner.position.y = 2.4;
  group.add(inner);
  // little stars on its skin
  for (const [y, a] of [[1.6, 0.9], [2.2, 2.4], [3.6, 0.5], [3.3, 2.7], [1.2, 1.9], [4.2, 1.2], [2.6, -0.6], [1.8, 3.8]]) {
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), STAR_WHITE);
    st.position.copy(onBody(y, a, 0.04));
    group.add(st);
  }
  // swirls drawn on its sides
  for (const a of [0.2, 2.9]) {
    const pts = [];
    for (let k = 0; k <= 12; k++) { const r = 0.15 + k * 0.05, ang = k * 0.6; pts.push(onBody(2.4 + Math.sin(ang) * r, a + Math.cos(ang) * r * 0.25, 0.04)); }
    group.add(taperedTube(pts, 0.06, 0.03, WISP));
  }
  // wisps flowing back off its sides
  for (const s of [-1, 1]) {
    const pts = [onBody(3.2, -Math.PI / 2 + s * 0.9, 0), new THREE.Vector3(s * 3.4, 3.8, -2.6), new THREE.Vector3(s * 3.6, 4.8, -3.8), new THREE.Vector3(s * 2.6, 5.4, -4.4)];
    group.add(taperedTube(pts, 0.55, 0.08, WISP));
  }
  return group;
}

// The wisps on its top: three plumes curling up and back like slow flames (they sway, see the rig).
export function dreamWisps() {
  const group = new THREE.Group();
  for (const [dx, h, back, w] of [[0, 3.4, 1.6, 0.6], [-0.7, 2.4, 1.1, 0.45], [0.7, 2.6, 1.3, 0.45]]) {
    const pts = [new THREE.Vector3(dx * 0.3, 0, 0), new THREE.Vector3(dx, h * 0.4, -back * 0.2), new THREE.Vector3(dx * 1.2, h * 0.8, -back * 0.6), new THREE.Vector3(dx * 0.8, h, -back), new THREE.Vector3(dx * 0.3, h * 0.92, -back * 1.35)];
    group.add(taperedTube(pts, w, 0.06, WISP));
  }
  const glow = halo('#f0e0ff', 4);
  glow.position.set(0, 2, -0.6);
  group.add(glow);
  return group;
}

// Zzz: three letter Zs that drift up from its head, grow and fade (moved like steam, see the rig).
export function sleepyZzz(color = '#bfe8ff') {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false });
    const z = new THREE.Group();
    for (const [y, rot, len] of [[0.5, 0, 1], [-0.5, 0, 1], [0, -0.9, 1.25]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.22), mat);
      bar.position.y = y;
      bar.rotation.z = rot;
      z.add(bar);
    }
    z.material = mat; // (the rig fades it)
    z.userData = { x: 1.2, y: TOP + 0.6, z: 0.6, phase: i / 3, a: 0.6 };
    group.add(z);
  }
  return group;
}

// ---------------------------------------------------------------- stage 8: the Cyber Dumpling
// A hologram: see-through glowing purple, scan lines running round it, a glowing data cube by its
// face, little pixel cubes drifting off its back, Zzz.
const HOLO = new THREE.MeshPhongMaterial({ color: '#b896ff', specular: '#ffffff', shininess: 140, emissive: '#5a2ae8', emissiveIntensity: 0.6, transparent: true, opacity: 0.72, depthWrite: false });
const SCAN = new THREE.MeshBasicMaterial({ color: '#efe0ff', transparent: true, opacity: 0.55 });
const CUBE_GLOW = new THREE.MeshBasicMaterial({ color: '#f4e8ff' });

export function cyberBody() {
  const group = baseBody(HOLO);
  const inner = halo('#c8a0ff', 9);
  inner.position.y = 2.4;
  group.add(inner);
  for (let y = 0.7; y < 4.8; y += 0.55) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(y) + 0.03, 0.03, 4, 64), SCAN);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }
  // the data cube by its face, in a glowing frame
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), CUBE_GLOW);
  cube.position.copy(onBody(1.6, Math.PI / 2 + 0.5, 0.5));
  cube.rotation.set(0.6, 0.7, 0.2);
  group.add(cube);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshBasicMaterial({ color: '#c86aff', wireframe: true }));
  frame.position.copy(cube.position);
  frame.rotation.copy(cube.rotation);
  group.add(frame);
  const spark = halo('#ffffff', 2.6);
  spark.position.copy(cube.position);
  group.add(spark);
  // fins of light streaming back off it
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 3.2 - k * 0.6), SCAN);
    fin.position.set(s * (2.6 - k * 0.3), 2 + k * 0.9, -3.2);
    fin.rotation.y = s * 0.25;
    group.add(fin);
  }
  return group;
}

// Pixel cubes drifting up and back off it (moved like steam, see the rig).
export function cyberPixels() {
  const group = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? '#e8d0ff' : '#9a6aff', transparent: true, opacity: 0.8, depthWrite: false });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), mat);
    const a = -Math.PI / 2 + (i % 3 - 1) * 0.5;
    cube.userData = { x: Math.cos(a) * 2.4, y: 3 + (i % 4) * 0.4, z: Math.sin(a) * 2.4, phase: i / 8, a };
    group.add(cube);
  }
  return group;
}

// ---------------------------------------------------------------- stage 9: the Dragon Dumpling
// Lavender with a gold band, a long white dragon coiled round it from the ground up to its top, its
// head (a separate part) reaching forward over the dumpling's head, lightning crackling round them.
const LAVENDER = new THREE.MeshPhongMaterial({ color: '#c8b6f0', specular: '#ffffff', shininess: 100, emissive: '#4a3a8a', emissiveIntensity: 0.35 });
const DRAGON = new THREE.MeshPhongMaterial({ color: '#f6f8ff', specular: '#ffffff', shininess: 110, emissive: '#5a6a8a', emissiveIntensity: 0.3 });
const DRAGON_FIN = new THREE.MeshPhongMaterial({ color: '#a8d4ff', specular: '#ffffff', shininess: 90, emissive: '#2a5a9a', emissiveIntensity: 0.45 });
const HORN = new THREE.MeshPhongMaterial({ color: '#ffd27a', specular: '#fff4c8', shininess: 90, emissive: '#6a4a00', emissiveIntensity: 0.4 });
const DRAGON_EYE = new THREE.MeshBasicMaterial({ color: '#4ac8ff' });
const DRAGON_HEAD_AT = new THREE.Vector3(0, TOP + 0.9, -1.4); // where the coil ends and the head's pivot is

export function dragonBody() {
  const group = baseBody(LAVENDER);
  const band = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(0.5) + 0.05, 0.14, 8, 64), SHELL_GOLD);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.5;
  group.add(band);
  // the coil: one and a half turns from its tail on the ground, round behind and up to the top
  const pts = [];
  for (let k = 0; k <= 26; k++) {
    const t = k / 26;
    const y = 0.4 + t * (TOP - 0.2);
    const a = -Math.PI / 2 + 0.9 - t * Math.PI * 3.1;
    const r = radiusAt(Math.min(TOP - 0.3, y)) + 0.55 - t * 0.2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  pts.push(DRAGON_HEAD_AT.clone());
  group.add(taperedTube([new THREE.Vector3(4.4, 0.2, -2.6), ...pts], 0.12, 0.62, DRAGON));
  // the fins along its back
  for (let k = 2; k < pts.length - 1; k += 2) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 4), DRAGON_FIN);
    fin.position.copy(pts[k]).multiplyScalar(1.08);
    fin.position.y = pts[k].y + 0.45;
    group.add(fin);
  }
  // the tail fin and its claws gripping the dumpling
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 4), DRAGON_FIN);
  tail.position.set(4.6, 0.3, -2.8);
  tail.rotation.z = -1.2;
  group.add(tail);
  for (const k of [8, 15, 21]) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 5), HORN);
    claw.position.copy(pts[k]).multiplyScalar(0.93);
    claw.lookAt(0, pts[k].y, 0);
    claw.rotateX(Math.PI / 2);
    group.add(claw);
  }
  return group;
}

// The dragon's head, reaching forward over the top: a long snout, an open jaw, gold horns sweeping
// back, glowing blue eyes, a pale blue mane and long whiskers (it sways, see the rig).
export function dragonHead() {
  const group = new THREE.Group();
  const neck = taperedTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.7, 0.9), new THREE.Vector3(0, 0.9, 2.1)], 0.62, 0.55, DRAGON);
  group.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.9, 2.3);
  group.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), DRAGON);
  skull.scale.set(1, 0.85, 1.1);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 1.4), DRAGON);
  snout.position.set(0, 0.05, 1.05);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 0.4), DRAGON);
  nose.position.set(0, 0.22, 1.7);
  head.add(nose);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 1.3), DRAGON_FIN);
  jaw.position.set(0, -0.38, 0.95);
  jaw.rotation.x = 0.28;
  head.add(jaw);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), DRAGON_EYE);
    eye.position.set(s * 0.46, 0.3, 0.55);
    head.add(eye);
    const horn = taperedTube([new THREE.Vector3(s * 0.35, 0.45, -0.1), new THREE.Vector3(s * 0.6, 0.95, -0.7), new THREE.Vector3(s * 0.7, 1.15, -1.5)], 0.16, 0.03, HORN);
    head.add(horn);
    const whisker = taperedTube([new THREE.Vector3(s * 0.45, 0.1, 1.6), new THREE.Vector3(s * 1.2, -0.1, 2.0), new THREE.Vector3(s * 1.9, -0.6, 1.6), new THREE.Vector3(s * 2.3, -1.1, 1.9)], 0.06, 0.02, DRAGON);
    head.add(whisker);
    for (let k = 0; k < 3; k++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 5), DRAGON_FIN);
      tuft.position.set(s * (0.55 + k * 0.1), 0.2 - k * 0.15, -0.5 - k * 0.25);
      tuft.rotation.set(-1.2, 0, s * 0.8);
      head.add(tuft);
    }
  }
  const shine = halo('#bfe8ff', 3.4);
  shine.position.set(0, 0.2, 0.6);
  head.add(shine);
  return group;
}
export const DRAGON_HEAD_PIVOT = DRAGON_HEAD_AT;

// ---------------------------------------------------------------- stage 10: the Ninja Dumpling
// A round dumpling wrapped in a ninja suit: only its eyes show through a gap in the wrap; a headband
// with a gold plate (its tails flutter behind, see ninjaTails), white wraps across it, a gold belt
// and two swords crossed on its back. look: the colours (gold, blue and white by default).
const NINJA_LOOK = { suit: '#24306a', wrap: '#f0f4ff', band: '#3a7ad8', gold: '#e8bc52', skin: '#f8ead4', blade: '#1a2048', hilt: '#f0f4ff' };

export function ninjaBody(look = NINJA_LOOK) {
  const mat = (c, extra = {}) => new THREE.MeshPhongMaterial({ color: c, specular: '#ffffff', shininess: 70, emissive: c, emissiveIntensity: 0.12, ...extra });
  const SUIT = mat(look.suit), WRAP = mat(look.wrap), BAND = mat(look.band), GOLDM = mat(look.gold, { shininess: 100, emissiveIntensity: 0.3 });
  const group = baseBody(SUIT, 'smile', false);
  // the gap in the wrap where its eyes show: a strip of skin round the front
  // (a cylinder's angle 0 is +z, the front: from -0.95 to +0.95 round it)
  const gap = new THREE.Mesh(new THREE.CylinderGeometry(radiusAt(3.52) + 0.22, radiusAt(2.58) + 0.22, 0.95, 32, 1, true, -0.95, 1.9), mat(look.skin, { side: THREE.DoubleSide }));
  gap.position.y = 3.05;
  group.add(gap);
  for (const s of [-1, 1]) {
    const eye = onFace(new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), INK), s * 0.95, 3.05);
    eye.position.z += 0.21; // on the skin band, which stands a little proud of the suit
    eye.scale.set(1, 1.25, 1);
    group.add(eye);
    const shine = onFace(new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })), s * 0.88, 3.18);
    shine.position.z += 0.23;
    group.add(shine);
    const brow = onFace(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.06), INK), s * 0.95, 3.45);
    brow.position.z += 0.22;
    brow.rotateZ(s * -0.3);
    group.add(brow);
  }
  // the headband and its gold plate
  const band = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(3.9) + 0.06, 0.16, 8, 64), BAND);
  band.rotation.x = Math.PI / 2;
  band.position.y = 3.9;
  group.add(band);
  const plate = onFace(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.08), GOLDM), 0, 3.9);
  plate.position.multiplyScalar(1.02);
  group.add(plate);
  // white wraps crossing its body, a gold belt with a white knot
  // (tilted to the sides, so they cross low on its front and never cover its eyes)
  for (const tilt of [0.3, -0.3]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(1.7) + 0.08, 0.12, 6, 64), WRAP);
    w.rotation.x = Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.y = 1.7;
    holder.rotation.z = tilt;
    holder.add(w);
    group.add(holder);
  }
  const belt = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(0.9) + 0.06, 0.18, 8, 64), GOLDM);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.9;
  group.add(belt);
  const knot = onFace(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.3), WRAP), 0.9, 0.95);
  group.add(knot);
  // two swords crossed on its back, their hilts up over its shoulders
  for (const s of [-1, 1]) {
    const sword = new THREE.Group();
    const sheath = new THREE.Mesh(new THREE.BoxGeometry(0.34, 6.2, 0.22), mat(look.blade));
    sword.add(sheath);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.26), GOLDM);
    tip.position.y = -3.1;
    sword.add(tip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.5), GOLDM);
    guard.position.y = 3.15;
    sword.add(guard);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.24), mat(look.hilt));
    hilt.position.y = 4;
    sword.add(hilt);
    for (let k = 0; k < 4; k++) {
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.12, 0.27), BAND);
      wrap.position.y = 3.5 + k * 0.32;
      wrap.rotation.z = 0.5;
      sword.add(wrap);
    }
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.3), GOLDM);
    pommel.position.y = 4.8;
    sword.add(pommel);
    sword.position.set(s * 0.6, 3.2, -radiusAt(3) - 0.35);
    sword.rotation.z = s * 0.62;
    group.add(sword);
  }
  return group;
}

// The headband's tails, fluttering behind its head (they sway, see the rig).
export function ninjaTails(look = NINJA_LOOK) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhongMaterial({ color: look.band, emissive: look.band, emissiveIntensity: 0.15, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 2.4), mat);
    tail.position.set(s * 0.3, -0.6, -1.1);
    tail.rotation.set(-1.0, s * 0.35, s * 0.25);
    group.add(tail);
  }
  return group;
}

// The giant on the wall at the end of the track: a huge ninja dumpling in red, orange and yellow,
// two swords crossed behind it and two great wings spread wide, beating slowly.
// Returns { group, update(time) }; its feet are at y 0, facing +z (down the track).
export function giantNinja() {
  const look = { suit: '#d8401a', wrap: '#ffd84a', band: '#ff8a1a', gold: '#ffd04a', skin: '#fff0d8', blade: '#7a1a10', hilt: '#ffe8a0' };
  const group = new THREE.Group();
  const body = ninjaBody(look);
  group.add(body);
  const tails = ninjaTails(look);
  tails.position.set(0, 3.9, -2);
  group.add(tails);
  const FEATHERS = ['#ffd84a', '#ffb02a', '#ff7a1a', '#e8401a', '#c82a1a'].map((c) => new THREE.MeshPhongMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, shininess: 40 }));
  const wings = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 1.6, 3.4, -2.6);
    for (let row = 0; row < 5; row++) {
      for (let k = 0; k < 7 - row; k++) {
        const len = 3.4 - row * 0.4 + (k === 0 ? 0.6 : 0);
        const f = new THREE.Mesh(new THREE.BoxGeometry(len, 0.8, 0.18), FEATHERS[Math.min(4, row + (k > 4 ? 1 : 0))]);
        const along = 0.8 + k * 1.05;
        f.position.set(s * along, 1.6 - row * 0.75 + Math.sin(k * 0.5) * 0.9 - k * 0.12, -row * 0.05);
        f.rotation.z = s * (0.3 - k * 0.12 - row * 0.15);
        pivot.add(f);
      }
    }
    group.add(pivot);
    return { pivot, s };
  });
  const aura = halo('#ffb02a', 16);
  aura.position.set(0, 3, -1);
  group.add(aura);
  return {
    group,
    update(time) {
      for (const w of wings) w.pivot.rotation.y = w.s * (-0.35 + Math.sin(time * 1.2) * 0.25);
      tails.rotation.y = Math.sin(time * 2.2) * 0.3;
      aura.material.opacity = 0.6 + Math.sin(time * 2) * 0.2;
    },
  };
}

export const DUMPLING_TOP = TOP;
