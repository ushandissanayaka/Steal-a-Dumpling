// 3D pictures for the shop popups, drawn by petArt's idle queue (so they never stall the game) and
// cached: a glossy blocky runner with its flowing trail for each trail ("trail:<id>"), and a model
// for each Lucky Wheel prize ("prize:<id>"). Shiny Phong materials and soft rounded blocks give them
// the toy-like 3D look of the shop cards.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TRAILS } from '../../shared/progression.js';
import { registerArt, petThumb } from './petArt.js';
import { createDumplingModel } from '../entities/DumplingPets.js';

const glossy = (color, extra = {}) => new THREE.MeshPhongMaterial({ color, specular: '#ffffff', shininess: 90, ...extra });

function block(w, h, d, material, r = 0.12) {
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), material);
}

// ------------------------------------------------------------------ trails

// A ribbon swirling up behind the runner: a strip along a curve, its colour running through the
// trail's colours from the tail to the shoulders.
function ribbon(colors, width = 0.9) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.3, 2.9, -0.4), new THREE.Vector3(-1.6, 3.4, -0.9), new THREE.Vector3(-3.0, 3.0, -0.6),
    new THREE.Vector3(-3.6, 2.0, 0.2), new THREE.Vector3(-3.0, 1.2, 0.8), new THREE.Vector3(-4.2, 0.9, 0.4),
  ]);
  const steps = 60;
  const pos = [], col = [], idx = [];
  const palette = colors.map((c) => new THREE.Color(c));
  const up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const w = width * (1 - t * 0.75); // thins out towards the tail
    pos.push(p.x - side.x * w / 2, p.y - side.y * w / 2, p.z - side.z * w / 2, p.x + side.x * w / 2, p.y + side.y * w / 2, p.z + side.z * w / 2);
    const k = t * (palette.length - 1);
    const c = palette[Math.floor(k)].clone().lerp(palette[Math.min(palette.length - 1, Math.floor(k) + 1)], k % 1);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, specular: '#ffffff', shininess: 140, transparent: true, opacity: 0.92 }));
}

// A blocky runner mid-stride, in the trail's main colour.
function runner(color) {
  const m = glossy(color);
  const group = new THREE.Group();
  const head = block(1.1, 1.1, 1.1, m, 0.28); head.position.set(0, 3.55, 0);
  const torso = block(1.4, 1.5, 0.75, m, 0.18); torso.position.set(0, 2.35, 0); torso.rotation.z = -0.12;
  const limb = (x, y, z, rz, rx = 0) => { const l = block(0.55, 1.5, 0.55, m, 0.16); l.position.set(x, y, z); l.rotation.set(rx, 0, rz); group.add(l); };
  limb(0.9, 2.5, 0, 0.9);            // arm forward
  limb(-0.9, 2.3, 0, -0.7);          // arm back
  limb(0.45, 0.85, 0, 0.55);         // leg forward
  limb(-0.45, 0.95, 0, -0.75);       // leg back
  group.add(head, torso);
  return group;
}

registerArt('trail', (id) => {
  const trail = TRAILS.find((t) => t.id === id) || TRAILS[0];
  const group = new THREE.Group();
  const main = trail.colors[Math.floor(trail.colors.length / 2)];
  group.add(runner(main), ribbon(trail.colors.length > 1 ? trail.colors : [trail.colors[0], '#ffffff']));
  return { object: group, turn: 0.35, view: [0.15, 0.18, 1.25] };
});

// ------------------------------------------------------------------ Lucky Wheel prizes

function cashStack() {
  const g = new THREE.Group();
  const bill = glossy('#3fcf4b'), band = glossy('#ffd21f'), dark = glossy('#2a9a38');
  for (let i = 0; i < 4; i++) {
    const b = block(3.2, 0.45, 1.7, i % 2 ? bill : dark, 0.08);
    b.position.set(i * 0.06, i * 0.47, -i * 0.05);
    b.rotation.y = (i - 1.5) * 0.06;
    g.add(b);
  }
  const strap = block(0.7, 1.95, 1.78, band, 0.06); strap.position.set(0.1, 0.72, -0.08); g.add(strap);
  return { object: g, turn: 0.6, view: [0.25, 0.6, 1.4] };
}

function shoe(color) {
  const g = new THREE.Group();
  const sole = block(3, 0.5, 1.3, glossy('#ffffff'), 0.2); sole.position.y = 0.25;
  const body = block(2.4, 1.1, 1.2, glossy(color), 0.4); body.position.set(-0.2, 0.95, 0);
  const toe = block(1.1, 0.8, 1.2, glossy(color), 0.38); toe.position.set(1.0, 0.75, 0);
  const lace = block(1, 0.2, 1.24, glossy('#ffffff'), 0.08); lace.position.set(0.3, 1.32, 0);
  const swoosh = block(1.4, 0.22, 1.25, glossy('#ffffff'), 0.08); swoosh.position.set(-0.4, 0.85, 0); swoosh.rotation.z = 0.3;
  g.add(sole, body, toe, lace, swoosh);
  return { object: g, turn: 0.4, view: [0.2, 0.5, 1.35] };
}

function snowflake() {
  const g = new THREE.Group();
  const m = glossy('#bfefff', { emissive: '#2a6a9a', emissiveIntensity: 0.4 });
  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 6) * Math.PI * 2;
    const stem = block(0.35, 2.2, 0.35, m, 0.1); stem.position.y = 1.1;
    const b1 = block(0.25, 0.8, 0.25, m, 0.08); b1.position.set(0.3, 1.5, 0); b1.rotation.z = -0.8;
    const b2 = block(0.25, 0.8, 0.25, m, 0.08); b2.position.set(-0.3, 1.5, 0); b2.rotation.z = 0.8;
    arm.add(stem, b1, b2);
    g.add(arm);
  }
  return { object: g, turn: 0.3, view: [0.1, 0.1, 1.3] };
}

function treadmill() {
  const g = new THREE.Group();
  const base = block(3.4, 0.5, 1.6, glossy('#ff7a1a'), 0.15); base.position.y = 0.25;
  const belt = block(3.1, 0.12, 1.3, glossy('#2a2a30'), 0.04); belt.position.y = 0.55;
  const post = (z) => { const p = block(0.25, 2, 0.25, glossy('#c8ccd4'), 0.08); p.position.set(1.4, 1.5, z); g.add(p); };
  post(-0.65); post(0.65);
  const bar = block(0.3, 0.3, 1.6, glossy('#ffd21f'), 0.1); bar.position.set(1.4, 2.5, 0);
  const screen = block(0.2, 0.6, 1, glossy('#4ab8ff', { emissive: '#1a4a7a', emissiveIntensity: 0.6 }), 0.06); screen.position.set(1.45, 2.85, 0);
  g.add(base, belt, bar, screen);
  return { object: g, turn: -0.6, view: [0.3, 0.45, 1.3] };
}

function bag(color, stars = false) {
  const g = new THREE.Group();
  const m = glossy(color);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 24), m); body.scale.set(1, 1.05, 1); body.position.y = 1.3;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 0.6, 24), m); neck.position.y = 2.7;
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.12, 12, 24), glossy('#ffd21f')); tie.rotation.x = Math.PI / 2; tie.position.y = 2.55;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.6, 24), m); top.position.y = 3.2; top.rotation.x = Math.PI;
  g.add(body, neck, tie, top);
  const spark = glossy('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 });
  const n = stars ? 7 : 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(stars ? 0.28 : 0.2), spark);
    s.position.set(Math.cos(a) * 1.35, 0.9 + (i % 3) * 0.45, Math.sin(a) * 1.35);
    g.add(s);
  }
  return { object: g, turn: 0.3, view: [0.2, 0.35, 1.35] };
}

function potion(color) {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#ffffff', shininess: 140, transparent: true, opacity: 0.35 });
  const liquid = glossy(color, { emissive: color, emissiveIntensity: 0.25 });
  const flask = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 24), glass); flask.position.y = 1.25;
  const fill = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 24, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), liquid); fill.position.y = 1.25;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.9, 20), glass); neck.position.y = 2.75;
  const cork = block(0.7, 0.45, 0.7, glossy('#a0602a'), 0.12); cork.position.y = 3.35;
  g.add(fill, flask, neck, cork);
  return { object: g, turn: 0, view: [0.15, 0.3, 1.35] };
}

registerArt('prize', (id) => {
  switch (id) {
    case 'cash': return cashStack();
    case 'walk': return shoe('#35a8ff');
    case 'flakes': return snowflake();
    case 'tread': return treadmill();
    case 'dust': return bag('#9a4ae0');
    case 'cash2': return potion('#ffcf33');
    case 'mega': return bag('#ff3fb4', true);
    case 'jackpot': return { object: createDumplingModel('dumpling', 2, '#ffd24a').group, turn: 0.4, view: [0.2, 0.3, 1.5] };
    case 'spin': { // a little rainbow wheel, for the spin pack buttons
      const g = new THREE.Group();
      const colors = ['#ff4a4a', '#ff9a1f', '#ffe14a', '#4adf5a', '#3aa8ff', '#9a5aff'];
      colors.forEach((c, i) => {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 24, 1, false, (i / 6) * Math.PI * 2, Math.PI / 3), glossy(c));
        g.add(s);
      });
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 16), glossy('#ffffff')); g.add(hub);
      g.rotation.x = Math.PI / 2;
      const holder = new THREE.Group(); holder.add(g);
      return { object: holder, turn: 0.25, view: [0.05, 0.1, 1.3] };
    }
    default: return cashStack();
  }
});

// '' until the picture is drawn (see petThumb / onThumbReady)
export const trailThumb = (id) => petThumb(`trail:${id}`);
export const prizeThumb = (id) => petThumb(`prize:${id}`);

// ------------------------------------------------------------------ shop, index and side-button pictures ("shop:<key>")

function stacks(n) {
  const g = new THREE.Group();
  const spots = [[0, 0], [-1.7, 0.6], [1.7, 0.6], [-0.9, -1.2], [0.9, -1.2], [0, 1.3]];
  for (let i = 0; i < n; i++) {
    const s = cashStack().object;
    s.position.set(spots[i][0], 0, spots[i][1]);
    s.rotation.y = (i % 3 - 1) * 0.35;
    s.scale.setScalar(0.85);
    g.add(s);
  }
  return { object: g, turn: 0.5, view: [0.25, 0.75, 1.35] };
}

function shoes(n, color = '#35a8ff') {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const s = shoe(i === 2 ? '#ffd21f' : color).object;
    s.position.set((i - (n - 1) / 2) * 1.2, i % 2 ? 1.3 : 0, i % 2 ? -0.6 : 0.4);
    s.rotation.y = (i - 1) * 0.3;
    g.add(s);
  }
  return { object: g, turn: 0.4, view: [0.2, 0.5, 1.35] };
}

function vault() {
  const g = new THREE.Group();
  const box = block(3.2, 3.2, 2.4, glossy('#5a6372'), 0.3); box.position.y = 1.6;
  const door = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 32), glossy('#9aa3b4'));
  door.rotation.x = Math.PI / 2; door.position.set(0, 1.6, 1.25);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 12, 24), glossy('#ffd21f')); wheel.position.set(0, 1.6, 1.45);
  const cash = cashStack().object; cash.scale.setScalar(0.7); cash.position.set(-1.9, 0, 1.4);
  const cash2 = cashStack().object; cash2.scale.setScalar(0.6); cash2.position.set(1.9, 0, 1.3); cash2.rotation.y = 0.6;
  g.add(box, door, wheel, cash, cash2);
  return { object: g, turn: 0.35, view: [0.15, 0.3, 1.4] };
}

function bolt() {
  const shape = new THREE.Shape();
  [[0.2, 2], [-1, -0.1], [-0.1, -0.1], [-0.5, -2], [1, 0.4], [0.1, 0.4], [0.6, 2]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 });
  geo.center();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, glossy('#ffd21f', { emissive: '#a06a00', emissiveIntensity: 0.3 })));
  return { object: g, turn: 0.3, view: [0.1, 0.1, 1.3] };
}

function book() {
  const g = new THREE.Group();
  const cover = block(2.6, 3.2, 0.7, glossy('#2a8fff'), 0.15); cover.position.y = 1.6;
  const pages = block(2.35, 2.95, 0.6, glossy('#fff6dc'), 0.06); pages.position.set(0.12, 1.6, 0.03);
  const spine = block(0.35, 3.25, 0.75, glossy('#1a5ac8'), 0.12); spine.position.set(-1.25, 1.6, 0);
  const d = createDumplingModel('dumpling', 0).group; d.scale.setScalar(1.4 / Math.max(0.01, new THREE.Box3().setFromObject(d).getSize(new THREE.Vector3()).y));
  d.position.set(0.1, 1.3, 0.5);
  g.add(cover, pages, spine, d);
  return { object: g, turn: 0.35, view: [0.1, 0.25, 1.35] };
}

function basket() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.25, 1.7, 24, 1, true), glossy('#ff9a2a', { side: THREE.DoubleSide }));
  body.position.y = 0.85;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.16, 12, 32), glossy('#ffd21f')); rim.rotation.x = Math.PI / 2; rim.position.y = 1.7;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 12, 32, Math.PI), glossy('#ffd21f')); handle.position.y = 1.7;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), glossy('#c86a10')); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.02;
  g.add(body, rim, handle, bottom);
  const fill = [['#3fcf4b', -0.6], ['#35a8ff', 0.5], ['#ff4a8a', 0]];
  fill.forEach(([c, x], i) => { const b = block(1, 1, 1, glossy(c), 0.3); b.position.set(x, 1.8 + (i === 2 ? 0.4 : 0), i === 2 ? -0.3 : 0.2); b.rotation.set(0.3, i, 0.2); g.add(b); });
  return { object: g, turn: 0.3, view: [0.1, 0.55, 1.35] };
}

function rebirth() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.38, 16, 40, Math.PI * 1.6), glossy('#b25aff', { emissive: '#4a1a8a', emissiveIntensity: 0.3 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 20), glossy('#b25aff', { emissive: '#4a1a8a', emissiveIntensity: 0.3 }));
  const a = Math.PI * 1.6;
  tip.position.set(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0);
  tip.rotation.z = a + Math.PI;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), glossy('#ffd21f', { emissive: '#a06a00', emissiveIntensity: 0.4 }));
  g.add(ring, tip, star);
  return { object: g, turn: 0.25, view: [0.05, 0.1, 1.3] };
}

function gift() {
  const g = new THREE.Group();
  const box = block(2.4, 2, 2.4, glossy('#ff4a8a'), 0.15); box.position.y = 1;
  const lid = block(2.6, 0.5, 2.6, glossy('#ff6aa0'), 0.12); lid.position.y = 2.2;
  const r1 = block(0.45, 2.55, 2.65, glossy('#ffd21f'), 0.06); r1.position.y = 1.25;
  const r2 = block(2.65, 2.55, 0.45, glossy('#ffd21f'), 0.06); r2.position.y = 1.25;
  const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.16, 10, 20), glossy('#ffd21f')); bow1.position.set(-0.4, 2.75, 0); bow1.rotation.y = 0.4;
  const bow2 = bow1.clone(); bow2.position.x = 0.4; bow2.rotation.y = -0.4;
  g.add(box, lid, r1, r2, bow1, bow2);
  return { object: g, turn: 0.5, view: [0.25, 0.45, 1.35] };
}

function steamer() {
  const g = new THREE.Group();
  const wood = glossy('#d8a060'), dark = glossy('#a8703a');
  for (let i = 0; i < 2; i++) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.9, 32, 1, true), wood); tier.position.y = 0.45 + i * 0.95;
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 8, 32), dark); band.rotation.x = Math.PI / 2; band.position.y = 0.9 + i * 0.95;
    g.add(tier, band);
  }
  const lid = new THREE.Mesh(new THREE.SphereGeometry(1.75, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), wood); lid.position.y = 1.85;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), dark); knob.position.y = 2.95;
  const puff = glossy('#ffffff', { transparent: true, opacity: 0.85 });
  [[-0.5, 3.6, 0.45], [0.4, 3.9, 0.4], [0, 4.4, 0.35]].forEach(([x, y, r]) => { const p = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), puff); p.position.set(x, y, 0.3); g.add(p); });
  g.add(lid, knob);
  return { object: g, turn: 0.2, view: [0.1, 0.4, 1.4] };
}

function pass(kind) {
  const g = new THREE.Group();
  if (kind === 'growth') { // a dumpling with a big green up-arrow
    const d = createDumplingModel('dumpling', 1).group;
    d.scale.setScalar(2.8 / Math.max(0.01, new THREE.Box3().setFromObject(d).getSize(new THREE.Vector3()).y));
    const arrow = new THREE.Group();
    const stem = block(0.6, 1.4, 0.5, glossy('#4adf5a'), 0.12); stem.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 4), glossy('#4adf5a')); head.position.y = 1.8; head.rotation.y = Math.PI / 4;
    arrow.add(stem, head); arrow.position.set(1.6, 0.6, 0.6);
    g.add(d, arrow);
  } else if (kind === 'vip') {
    const gold = glossy('#ffd21f', { emissive: '#7a5000', emissiveIntensity: 0.25 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.4, 0.9, 32, 1, true), gold); band.position.y = 0.45;
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.3, 12), gold); spike.position.set(Math.cos(a) * 1.4, 1.5, Math.sin(a) * 1.4);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glossy(['#ff3a5a', '#3aa8ff', '#4adf5a', '#b25aff', '#ff9a1f'][i])); gem.position.set(Math.cos(a) * 1.52, 0.5, Math.sin(a) * 1.52);
      g.add(spike, gem);
    }
  } else {
    return cashStack();
  }
  return { object: g, turn: 0.35, view: [0.15, 0.35, 1.35] };
}

registerArt('shop', (key) => {
  const [kind, arg] = key.split('-');
  switch (kind) {
    case 'cash': return stacks(Number(arg) || 1);
    case 'bag': return bag('#3fcf4b');
    case 'vault': return vault();
    case 'shoes': return shoes(Number(arg) || 1);
    case 'shoechest': { const s = shoes(3); s.object.add(gift().object.translateY(-0.5).translateZ(-1.5)); return s; }
    case 'potion': return potion(`#${arg || '3fcf4b'}`);
    case 'treadmill': return treadmill();
    case 'treadgold': { const t = treadmill(); t.object.traverse((o) => { if (o.material && o.material.color.getHexString() === 'ff7a1a') o.material = glossy('#ffd21f', { emissive: '#7a5000', emissiveIntensity: 0.3 }); }); return t; }
    case 'bolt': return bolt();
    case 'book': return book();
    case 'basket': return basket();
    case 'rebirth': return rebirth();
    case 'gift': return gift();
    case 'steamer': return steamer();
    case 'dust': return bag(`#${arg || '9a4ae0'}`, true);
    case 'pass': return pass(arg);
    case 'flakes': return snowflake();
    case 'dumpling': return { object: createDumplingModel('dumpling', Number(arg) || 0).group, turn: 0.4, view: [0.15, 0.3, 1.5] };
    default: return cashStack();
  }
});
