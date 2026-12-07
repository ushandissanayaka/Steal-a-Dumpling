// The dumplings that live in the frames, ride in the boxes out on the track and sit in your hands
// (there are no animals: every pet is a dumpling). Each one is its stage protector's model (the
// sprouting gold dumpling, the pearly Ocean Dumpling, the Gem Dumpling with its crown of gems...),
// baked once into a handful of meshes (one per material) so a frame full of them stays cheap to draw.
// tier 1 (shiny) adds a glowing gold ring and sparkles round it, tier 2 (king) a gold crown too.
// Shop dumplings are tinted their own colour. The baked geometry is shared: dispose never frees it.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRig } from './GuardRigs.js';
import { PETS } from '../../shared/gameData.js';

export const isDumplingPet = (id) => !!PETS[id]?.look;

// limbs that only make sense moving (lightning flashes, rising steam / Zzz) are left out of the bake
const SKIP_KINDS = new Set(['zap', 'steam']);

const GOLD = new THREE.MeshPhongMaterial({ color: '#ffcf3a', specular: '#fff6c8', shininess: 90, emissive: '#6a4400', emissiveIntensity: 0.5, side: THREE.DoubleSide });
const RING_GLOW = new THREE.MeshBasicMaterial({ color: '#ffe27a' });
const SPARK = new THREE.MeshBasicMaterial({ color: '#fff8c0' });
const RUBY = new THREE.MeshBasicMaterial({ color: '#ff3a5a' });
const SAPPHIRE = new THREE.MeshBasicMaterial({ color: '#4ab8ff' });

const tinted = new Map(); // material uuid + tint -> tinted copy
function tintMaterial(material, tint) {
  const key = `${material.uuid}|${tint}`;
  if (!tinted.has(key)) {
    const m = material.clone();
    const t = new THREE.Color(tint);
    if (m.color) m.color.lerp(t, 0.55);
    if (m.emissive) m.emissive.lerp(t, 0.35);
    tinted.set(key, m);
  }
  return tinted.get(key);
}

// one attribute layout for every piece merged under one material
function prepared(geometry, matrix, material) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.applyMatrix4(matrix);
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  const keep = { position: g.attributes.position, normal: g.attributes.normal };
  if (material.vertexColors) keep.color = g.attributes.color || new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3);
  if (material.map || material.alphaMap) keep.uv = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2);
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(keep)) out.setAttribute(name, attr);
  if (g !== geometry) g.dispose();
  return out;
}

// The decorations of the shiny and king kinds, for a dumpling of this size (its bounding box).
function addTierParts(group, tier, box) {
  if (!tier) return;
  const size = box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.z) * 0.5;
  const h = size.y;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, h * 0.035, 8, 40), RING_GLOW);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = box.min.y + h * 0.06;
  group.add(ring);
  for (let i = 0; i < 6; i++) { // little sparkles round it
    const a = (i / 6) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(h * 0.045), SPARK);
    s.position.set(Math.cos(a) * r * 1.02, box.min.y + h * (0.3 + (i % 3) * 0.18), Math.sin(a) * r * 1.02);
    group.add(s);
  }
  if (tier < 2) return;
  // the king's crown: a gold band with five points, a jewel on each
  const cr = Math.min(r * 0.42, h * 0.3), ch = h * 0.12;
  const top = box.max.y - h * 0.04;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 0.92, ch, 20, 1, true), GOLD);
  band.position.y = top + ch / 2;
  group.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(cr * 0.26, ch * 1.2, 6), GOLD);
    spike.position.set(Math.cos(a) * cr * 0.95, top + ch + ch * 0.55, Math.sin(a) * cr * 0.95);
    group.add(spike);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(cr * 0.14), i % 2 ? SAPPHIRE : RUBY);
    jewel.position.set(Math.cos(a) * cr * 1.0, top + ch * 0.5, Math.sin(a) * cr * 1.0);
    group.add(jewel);
  }
}

// Builds the protector model and merges it, by material, into one mesh each.
function bake(look, tier, tint) {
  const rig = createRig(look);
  for (const limb of rig.limbs) if (SKIP_KINDS.has(limb.kind)) limb.node.parent?.remove(limb.node);
  const source = rig.group;
  addTierParts(source, tier, new THREE.Box3().setFromObject(source));
  source.updateMatrixWorld(true);
  const byMaterial = new Map();
  source.traverse((o) => {
    if (!o.isMesh || !o.visible || Array.isArray(o.material)) return;
    let p = o.parent, shown = true;
    while (p) { if (!p.visible) shown = false; p = p.parent; }
    if (!shown) return;
    const material = tint ? tintMaterial(o.material, tint) : o.material;
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    byMaterial.get(material).push(prepared(o.geometry, o.matrixWorld, material));
  });
  const group = new THREE.Group();
  for (const [material, list] of byMaterial) {
    const geometry = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (list.length > 1) list.forEach((g) => g.dispose());
    if (!geometry) continue;
    geometry.computeBoundingSphere();
    geometry.userData.shared = true;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    group.add(mesh);
  }
  source.traverse((o) => { if (o.isMesh) o.geometry?.dispose(); });
  const box = new THREE.Box3().setFromObject(group);
  return { group, box, height: box.max.y - box.min.y || 1 };
}

const baked = new Map();
function bakedFor(look, tier = 0, tint = '') {
  const key = `${look}|${tier}|${tint}`;
  if (!baked.has(key)) baked.set(key, bake(look, tier, tint));
  return baked.get(key);
}

// A dumpling model by look (a protector type), standing on y = 0. Returns { group, height }.
export function createDumplingModel(look, tier = 0, tint = '') {
  const b = bakedFor(look, tier, tint);
  const group = new THREE.Group();
  for (const m of b.group.children) {
    const mesh = new THREE.Mesh(m.geometry, m.material);
    mesh.castShadow = true;
    mesh.position.y = -b.box.min.y;
    group.add(mesh);
  }
  return { group, height: b.height, width: Math.max(b.box.max.x - b.box.min.x, b.box.max.z - b.box.min.z) };
}

// A pet's dumpling (by pet id). Returns { group, height }.
export function createDumplingPet(id) {
  const def = PETS[id];
  return createDumplingModel(def.look, def.tier || 0, def.tint || '');
}
