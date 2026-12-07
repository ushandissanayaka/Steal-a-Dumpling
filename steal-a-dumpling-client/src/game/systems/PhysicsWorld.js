import { PLOT_SCALE, WORLD, halfWidthAt } from '../../shared/gameData.js';

const GRAVITY = 110;
const EDGE = 2;
const STEP_UP = 2; // the highest ledge you walk straight up (a stair step); anything taller is a wall

// A plot's turn, for boxes and floors that stand at the frame's angle (the frames stand round a
// half circle, not at right angles). Same maths as plotToWorld / worldToPlot, in world units.
function plotFrame(plot) {
  return { x: plot.x, z: plot.z, c: Math.cos(plot.rot), s: Math.sin(plot.rot) };
}
const toLocal = (f, x, z) => {
  const dx = x - f.x, dz = z - f.z;
  return { x: dx * f.c - dz * f.s, z: dx * f.s + dz * f.c };
};
const toWorld = (f, lx, lz) => ({ x: f.x + lx * f.c + lz * f.s, z: f.z - lx * f.s + lz * f.c });

// bounds in plot units -> the same bounds in the frame's own (world-sized) units
const plotBounds = (minX, maxX, minZ, maxZ) => ({
  minX: Math.min(minX, maxX) * PLOT_SCALE, maxX: Math.max(minX, maxX) * PLOT_SCALE,
  minZ: Math.min(minZ, maxZ) * PLOT_SCALE, maxZ: Math.max(minZ, maxZ) * PLOT_SCALE,
});

const inside = (s, x, z) => {
  if (s.frame) ({ x, z } = toLocal(s.frame, x, z));
  return x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ;
};

// Flat ground with raised floors on it (frames, their steps, treadmill belts), and the player as a
// circle against boxes and tree trunks. A box or floor with a `frame` is turned with that frame:
// its bounds are in the frame's own axes.
export class PhysicsWorld {
  constructor() {
    this.boxes = [];   // { minX, maxX, minZ, maxZ, top, frame? }
    this.circles = []; // { x, z, r, active }
    this.surfaces = []; // { minX, maxX, minZ, maxZ, height, ry, belt, frame? }
  }

  addBox(minX, maxX, minZ, maxZ, top = Infinity) {
    this.boxes.push({
      minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), top,
    });
  }

  // A wall turned with a plot; bounds in plot units (like plotToWorld's).
  addPlotBox(plot, minX, maxX, minZ, maxZ, top = Infinity) {
    this.boxes.push({ ...plotBounds(minX, maxX, minZ, maxZ), top, frame: plotFrame(plot) });
  }

  addCircle(x, z, r) {
    const circle = { x, z, r, active: true };
    this.circles.push(circle);
    return circle;
  }

  // A raised floor the player can step onto, like a treadmill belt. ry = the way to face on it.
  addSurface(minX, maxX, minZ, maxZ, height, ry) {
    this.surfaces.push({
      minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), height, ry,
    });
  }

  // A raised floor turned with a plot; bounds in plot units. Returns it (its bounds can be changed
  // later with setPlotSurface).
  addPlotSurface(plot, minX, maxX, minZ, maxZ, height, ry, extra = {}) {
    const surface = { ...plotBounds(minX, maxX, minZ, maxZ), height, ry, frame: plotFrame(plot), ...extra };
    this.surfaces.push(surface);
    return surface;
  }

  setPlotSurface(surface, minX, maxX, minZ, maxZ, height) {
    Object.assign(surface, plotBounds(minX, maxX, minZ, maxZ), { height });
  }

  // the highest raised floor under this point (they can overlap: a treadmill belt on a frame's floor)
  surfaceAt(x, z) {
    let best = null;
    for (const s of this.surfaces) {
      if (inside(s, x, z) && (!best || s.height > best.height)) best = s;
    }
    return best;
  }

  groundAt(x, z) {
    return this.surfaceAt(x, z)?.height ?? 0;
  }

  step(body, dt) {
    const p = body.pos;
    const fromX = p.x, fromZ = p.z;
    body.vel.y -= GRAVITY * dt;
    p.x += body.vel.x * dt;
    p.y += body.vel.y * dt;
    p.z += body.vel.z * dt;

    // a ledge taller than a step is a wall: walk up stairs, not up the side of a raised floor
    // (unless you jump high enough to land on it)
    let ground = this.groundAt(p.x, p.z);
    if (ground > p.y + STEP_UP) {
      const xOk = this.groundAt(p.x, fromZ) <= p.y + STEP_UP;
      const zOk = this.groundAt(fromX, p.z) <= p.y + STEP_UP;
      // slide along the edge where you can
      if (xOk && !zOk) p.z = fromZ;
      else if (zOk && !xOk) p.x = fromX;
      else { p.x = fromX; p.z = fromZ; }
      ground = this.groundAt(p.x, p.z);
    }
    if (p.y <= ground) {
      p.y = ground;
      body.vel.y = 0;
      body.grounded = true;
    } else {
      body.grounded = false;
    }

    for (const b of this.boxes) {
      if (p.y >= b.top) continue;
      // a turned box: push out in its own axes, then back to the world
      const at = b.frame ? toLocal(b.frame, p.x, p.z) : { x: p.x, z: p.z };
      const nx = Math.max(b.minX, Math.min(b.maxX, at.x));
      const nz = Math.max(b.minZ, Math.min(b.maxZ, at.z));
      const dx = at.x - nx;
      const dz = at.z - nz;
      const d = Math.hypot(dx, dz);
      if (d >= body.radius) continue;
      if (d > 1e-5) {
        at.x = nx + (dx / d) * body.radius;
        at.z = nz + (dz / d) * body.radius;
      } else {
        // the center is inside the box: leave by the nearest side
        const left = at.x - b.minX, right = b.maxX - at.x, back = at.z - b.minZ, front = b.maxZ - at.z;
        const least = Math.min(left, right, back, front);
        if (least === left) at.x = b.minX - body.radius;
        else if (least === right) at.x = b.maxX + body.radius;
        else if (least === back) at.z = b.minZ - body.radius;
        else at.z = b.maxZ + body.radius;
      }
      const out = b.frame ? toWorld(b.frame, at.x, at.z) : at;
      p.x = out.x;
      p.z = out.z;
    }

    for (const c of this.circles) {
      if (!c.active) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      const reach = c.r + body.radius;
      const d = Math.hypot(dx, dz);
      if (d >= reach || d < 1e-5) continue;
      p.x = c.x + (dx / d) * reach;
      p.z = c.z + (dz / d) * reach;
    }

    p.z = Math.max(WORLD.northZ + EDGE, Math.min(WORLD.southZ - EDGE, p.z));
    const half = halfWidthAt(p.z);
    p.x = Math.max(-half + EDGE, Math.min(half - EDGE, p.x));
  }
}
