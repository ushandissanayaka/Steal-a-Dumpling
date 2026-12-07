// The way the guide arrows lead: not a straight line through fences and walls, but the path a
// player really has to walk. It turns through the gap in the north wall when the goal is on the
// other side of it (the track or the Starting Place), out through your frame's way in when you
// are inside a frame, and in through the way in of the frame the goal is in.

import { PLOT, PLOTS, WORLD, inPen, plotToWorld } from '../../shared/gameData.js';

const GATE_IN = 26;      // the gate points, this far either side of the wall's line
const GATE_SIDE = 30;    // and this far inside the gap's edges
const DOOR_OUT = 20;     // a frame's way in: a point this far outside its front fence (plot units)
const DOOR_IN = 10;      // ...and this far inside it

const penOf = (x, z) => {
  for (let i = 0; i < PLOTS.length; i++) if (inPen(PLOTS[i], x, z, 3)) return i;
  return -1;
};
const door = (i, local) => plotToWorld(PLOTS[i], PLOT.penMaxX + local, 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// A list of points from `from` to `target` (both { x, z }), turning where the player must turn.
export function guideRoute(from, target) {
  const pts = [{ x: from.x, z: from.z }];
  const fromPen = penOf(from.x, from.z), toPen = penOf(target.x, target.z);
  if (fromPen >= 0 && fromPen !== toPen) pts.push(door(fromPen, -DOOR_IN), door(fromPen, DOOR_OUT));
  const here = pts[pts.length - 1];
  const fromTrack = here.z < WORLD.lineZ, toTrack = target.z < WORLD.lineZ;
  if (fromTrack !== toTrack) {
    // through the gap in the wall, at the point of it closest to the straight way
    const edge = WORLD.openingHalf - GATE_SIDE;
    const t = Math.abs(target.z - here.z) > 1 ? (WORLD.lineZ - here.z) / (target.z - here.z) : 0.5;
    const gx = Math.max(-edge, Math.min(edge, here.x + (target.x - here.x) * t));
    const near = { x: gx, z: WORLD.lineZ + (fromTrack ? -GATE_IN : GATE_IN) };
    const far = { x: gx, z: WORLD.lineZ + (fromTrack ? GATE_IN : -GATE_IN) };
    pts.push(near, far);
  }
  if (toPen >= 0 && toPen !== fromPen) pts.push(door(toPen, DOOR_OUT), door(toPen, -DOOR_IN));
  pts.push({ x: target.x, z: target.z });
  // a turn point the player has already gone past (it is no nearer the next point than they are) is left out
  while (pts.length > 2 && dist(pts[0], pts[2]) <= dist(pts[1], pts[2]) && dist(pts[0], pts[1]) < 60) pts.splice(1, 1);
  return pts;
}
