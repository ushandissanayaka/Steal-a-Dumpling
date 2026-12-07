import * as THREE from 'three';
import { studTexture } from './textures.js';

let voxel = null;

// Shared by every Voxels mesh: vertex colors over the stud pattern.
export function voxelMaterial() {
  if (!voxel) {
    const map = studTexture();
    // the ground and every block seen at a slant (the floor round the player) stays sharp: mipmaps and
    // anisotropic filtering (cheap on every GPU; the renderer caps it at what the device supports)
    map.anisotropy = 8;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    voxel = new THREE.MeshLambertMaterial({ vertexColors: true, map });
  }
  return voxel;
}

export const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
