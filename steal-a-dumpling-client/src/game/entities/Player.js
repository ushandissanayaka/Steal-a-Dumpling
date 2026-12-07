import * as THREE from 'three';
import { BloxityAvatar } from './BloxityAvatar.js';
import { createNameTag } from './NameTag.js';
import { PET_ITEM_SCALE } from './Egg.js';
import { TrailRibbon } from './Trail.js';
import { trailById } from '../../shared/progression.js';
import { zoneAt } from '../../shared/gameData.js';
import { DUMPLING_BOX_HEIGHT, createDumplingBox } from './EggNodes.js';

const KNOCKBACK_SECONDS = 0.45;
const JUMP_VELOCITY = 38;
const TAG_HEIGHT = 5.9;
const TREADMILL_JOG_SPEED = 22; // running on the belt (legs at a full run, not a jog)
// The stolen dumpling box is held up over the head in both hands (the character faces +Z).
const HELD_EGG = new THREE.Vector3(0, 6.1, 0.15); // on the raised hands, over the head
const HELD_BOX_WIDTH = 2.9;  // the box's height over the head (world units)
const TAG_LIFT = 3.4;        // the name tag rises over the box while one is carried
const HELD_EGG_SCALE = 1.05;
const LIFT_SECONDS = 0.35; // the egg rises from the ground into the hands
const SHATTER_SECONDS = 1.4; // hidden while the pieces fly, then...
const POP_SECONDS = 0.35;    // ...pops back together over this long
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

class Character {
  constructor({ name, equipped, proportions, skinUrl }) {
    this.avatar = new BloxityAvatar({ equipped, proportions, skinUrl });
    this.root = new THREE.Group();
    this.root.add(this.avatar.root);
    this.carriedGroup = new THREE.Group();
    this.carriedGroup.position.copy(HELD_EGG);
    this.root.add(this.carriedGroup);
    this.carriedKey = '';
    this.liftT = LIFT_SECONDS;
    this.trail = new TrailRibbon(); // added to the scene by Game
    this.setName(name);
  }

  setName(name) {
    if (this.tag && this.name === name) return;
    if (this.tag) this.root.remove(this.tag);
    this.name = name;
    this.tag = createNameTag(name);
    this.tag.position.y = TAG_HEIGHT;
    this.root.add(this.tag);
  }

  // A grabbed pet (or egg) is held up in both hands, arms out in front.
  setCarried(json) {
    if (json === this.carriedKey) return;
    const previous = JSON.parse(this.carriedKey || '[]');
    const before = previous.length;
    this.carriedKey = json;
    const eggs = JSON.parse(json || '[]');
    if (eggs.length < before) {
      // let go of: remember where it was held (a frame places it from the hands, growing)
      this.root.updateMatrixWorld(true);
      const item = previous[previous.length - 1];
      this.dropped = {
        at: performance.now(),
        pos: this.carriedGroup.getWorldPosition(new THREE.Vector3()),
        scale: HELD_EGG_SCALE * Math.min(1.4, item?.size || 1) * PET_ITEM_SCALE,
      };
    }
    this.carriedGroup.clear();
    eggs.forEach((egg, i) => {
      // the stolen dumpling's box, in the colours of the stage it was taken from
      const mesh = createDumplingBox(Number.isFinite(egg.fz) ? zoneAt(egg.fz)?.id : 'forest');
      mesh.scale.setScalar((HELD_BOX_WIDTH * Math.min(1.25, egg.size || 1)) / DUMPLING_BOX_HEIGHT);
      mesh.position.set((i - (eggs.length - 1) / 2) * 1.4, 0, 0);
      this.carriedGroup.add(mesh);
    });
    this.avatar.holding = eggs.length > 0;
    if (this.tag) this.tag.position.y = TAG_HEIGHT + (eggs.length ? TAG_LIFT : 0);
    if (eggs.length > before) this.liftT = 0; // held E on it: it rises from the ground into the hands
  }

  updateCarried(dt) {
    this.liftT = Math.min(LIFT_SECONDS, this.liftT + dt);
    const k = this.liftT / LIFT_SECONDS;
    const ease = 1 - (1 - k) ** 3;
    // from the ground in front of the feet up onto the hands, with a little hop at the end
    this.carriedGroup.position.set(
      HELD_EGG.x,
      0.4 + (HELD_EGG.y - 0.4) * ease + Math.sin(k * Math.PI) * 0.6,
      HELD_EGG.z + 0.8 * (1 - ease),
    );
  }

  setTrail(id) {
    this.trail.setStyle(trailById(id));
  }

  // Hit by an animal: the character vanishes into flying pieces (Effects.shatter) and pops back
  // together a moment later.
  shatter() {
    this.shatterT = SHATTER_SECONDS;
    this.avatar.root.visible = false;
    this.carriedGroup.visible = false;
  }

  // Caught by a protector: thrown backwards head over heels with arms and legs flailing, landing flat
  // on the back and lying there limp like a ragdoll for a few seconds, then springing back up on
  // that very spot.
  knockDown(seconds) {
    this.downT = 0;
    this.downFor = seconds;
    this.downSeed = Math.random() * 6;
    this.avatar.ragdoll = { t: 0, total: seconds, seed: this.downSeed };
  }

  updateDown(dt) {
    if (this.downFor === undefined) return;
    this.downT += dt;
    const t = this.downT, total = this.downFor;
    const FLY = 0.62, RISE = 0.5;
    const root = this.avatar.root;
    const roll = this.downSeed > 3 ? 1 : -1;
    if (this.avatar.ragdoll) this.avatar.ragdoll.t = t;
    let tilt, spin = 0, lift = 0, twist = 0;
    if (t < FLY) {
      // a full backflip on the way down, tossed up and twisting a little
      const k = t / FLY, ease = 1 - (1 - k) ** 2;
      tilt = ease;
      spin = ease * Math.PI * 2;
      lift = Math.sin(k * Math.PI) * 2.2;
      twist = Math.sin(k * Math.PI) * 0.6 * roll;
    } else if (t < total - RISE) {
      // landed: a bounce, then lying still, rolled a bit onto one side
      const s = t - FLY;
      tilt = 1;
      lift = Math.abs(Math.sin(s * 10)) * Math.exp(-s * 6) * 0.9;
      twist = 0.22 * roll * Math.min(1, s * 4);
    } else {
      const k = (t - (total - RISE)) / RISE;
      tilt = Math.max(0, 1 - k);
      twist = 0.22 * roll * (1 - k);
    }
    root.rotation.x = -1.45 * tilt - spin;
    root.rotation.z = twist;
    root.position.y = Math.sin(tilt * Math.PI / 2) * 0.55 + lift; // (lying on the floor, not in it)
    const up = t > total - RISE ? (t - (total - RISE)) / RISE : 0;
    root.scale.setScalar(1 + Math.sin(up * Math.PI) * 0.12);       // a hop as they spring up
    if (t >= total) {
      root.rotation.x = 0;
      root.rotation.z = 0;
      root.position.y = 0;
      root.scale.setScalar(1);
      this.downFor = undefined;
      this.avatar.ragdoll = null;
    }
  }

  updateShatter(dt) {
    this.updateDown(dt);
    if (!this.shatterT) return;
    this.shatterT = Math.max(0, this.shatterT - dt);
    if (this.shatterT > POP_SECONDS) return;
    // pop back: grow from nothing with a little overshoot
    const k = 1 - this.shatterT / POP_SECONDS;
    this.avatar.root.visible = true;
    this.carriedGroup.visible = true;
    this.avatar.root.scale.setScalar(Math.max(0.01, k * (1 + Math.sin(k * Math.PI) * 0.25)));
    if (this.shatterT === 0) this.avatar.root.scale.setScalar(1);
  }
}

export class LocalPlayer extends Character {
  constructor(opts) {
    super(opts);
    this.body = { pos: new THREE.Vector3(opts.x, 0, opts.z), vel: new THREE.Vector3(), radius: 1.3, grounded: true };
    this.ry = Math.PI; // face north, towards the forest
    this.anim = 'idle';
    this.root.position.copy(this.body.pos);
    this.root.rotation.y = this.ry;
    this.walkSpeed = 30;
    this.knockback = 0;
  }

  // Caught: in pieces for a moment, unable to move, then back on the same spot.
  freeze(seconds) {
    this.body.vel.set(0, 0, 0);
    this.knockback = seconds; // (no input while it lasts)
  }

  // Hit by an animal: thrown away from it and up.
  knock(fromX, fromZ) {
    const dx = this.body.pos.x - fromX, dz = this.body.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    this.body.vel.set((dx / d) * 45, 30, (dz / d) * 45);
    this.body.grounded = false;
    this.knockback = KNOCKBACK_SECONDS;
  }

  update(dt, input, cameraYaw, physics) {
    const WALK_SPEED = this.walkSpeed;
    this.knockback = Math.max(0, this.knockback - dt);
    const move = this.knockback > 0 ? input.moveVector().set(0, 0) : input.moveVector();
    const fx = -Math.sin(cameraYaw), fz = -Math.cos(cameraYaw);
    const rx = Math.cos(cameraYaw), rz = -Math.sin(cameraYaw);
    let wx = fx * move.y + rx * move.x;
    let wz = fz * move.y + rz * move.x;
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }

    const k = 1 - Math.exp(-dt * (this.body.grounded ? 18 : 6));
    this.body.vel.x += (wx * WALK_SPEED - this.body.vel.x) * k;
    this.body.vel.z += (wz * WALK_SPEED - this.body.vel.z) * k;

    if (input.consumeJump() && this.body.grounded) {
      this.body.vel.y = JUMP_VELOCITY;
      this.justJumped = true; // Game plays the jump sound
      this.body.grounded = false;
    }

    const wasGrounded = this.body.grounded, fallSpeed = -this.body.vel.y;
    physics.step(this.body, dt);
    // came down onto the ground from a jump or a fall: Game shows magic rings on the spot
    if (!wasGrounded && this.body.grounded && fallSpeed > 12 && this.downFor === undefined) {
      this.justLanded = Math.min(1, fallSpeed / JUMP_VELOCITY);
    }
    if (len > 0.05) this.ry = lerpAngle(this.ry, Math.atan2(wx, wz), 1 - Math.exp(-dt * 14));

    let speed = Math.hypot(this.body.vel.x, this.body.vel.z);
    const belt = physics.surfaceAt(this.body.pos.x, this.body.pos.z);
    this.onTreadmill = !!belt?.belt && this.body.grounded && len <= 0.05; // (not the raised frame floors)

    if (!this.body.grounded) this.anim = this.body.vel.y > 0 ? 'jump' : 'fall';
    else this.anim = this.onTreadmill || (speed > 0.8 && len > 0) ? 'walk' : 'idle';

    // standing on a treadmill: face the console and run on the spot
    if (this.onTreadmill) {
      this.ry = lerpAngle(this.ry, belt.ry, 1 - Math.exp(-dt * 10));
      speed = TREADMILL_JOG_SPEED;
    }

    this.root.position.copy(this.body.pos);
    this.root.rotation.y = this.ry;
    this.avatar.anim = this.anim;
    this.avatar.speed = speed;
    this.avatar.update(dt);
    this.updateCarried(dt);
    this.updateShatter(dt);
    this.trail.update(dt, this.root.position);
  }
}

// How quickly others catch up with their latest position (lower = smoother on a slow connection).
export class RemotePlayer extends Character {
  static smoothing = 12;
  static trails = true; // other players' trails (off on Low quality; your own always shows)

  constructor(opts) {
    super(opts);
    this.target = new THREE.Vector3(opts.x, opts.y, opts.z);
    this.targetRy = opts.ry;
    this.anim = 'idle';
    this.root.position.copy(this.target);
  }

  setState(s) {
    this.target.set(s.x, s.y, s.z);
    this.targetRy = s.ry;
    this.anim = s.anim || 'idle';
    this.setName(s.name);
    this.setCarried(s.carried);
    this.setTrail(RemotePlayer.trails ? s.trail : '');
    if (s.emote && s.emote !== this.emoteKey) {
      const first = this.emoteKey === undefined; // joining: do not replay an old emote
      this.emoteKey = s.emote;
      if (!first) this.avatar.playEmote(s.emote.split(":")[0]);
    }
  }

  update(dt) {
    const before = this.root.position.clone();
    if (this.root.position.distanceTo(this.target) > 30) this.root.position.copy(this.target);
    else this.root.position.lerp(this.target, 1 - Math.exp(-dt * RemotePlayer.smoothing));
    this.root.rotation.y = lerpAngle(this.root.rotation.y, this.targetRy, 1 - Math.exp(-dt * RemotePlayer.smoothing));
    this.avatar.anim = this.anim;
    this.avatar.speed = dt > 0 ? before.distanceTo(this.root.position) / dt : 0;
    this.avatar.update(dt);
    this.updateCarried(dt);
    this.updateShatter(dt);
    this.trail.update(dt, this.root.position);
    // Other players never cast shadows (only your own character does). Their avatar parts,
    // accessories and held eggs load in at different times, so this is re-checked often.
    this.noShadowTimer = (this.noShadowTimer || 0) - dt;
    if (this.noShadowTimer <= 0) {
      this.noShadowTimer = 0.5;
      this.root.traverse((o) => { if (o.castShadow) o.castShadow = false; });
    }
  }

  dispose() {
    this.trail.dispose();
    this.root.parent?.remove(this.root);
    this.avatar.dispose();
  }
}
