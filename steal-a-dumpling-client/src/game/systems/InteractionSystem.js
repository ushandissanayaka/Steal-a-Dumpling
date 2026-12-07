// Works out what the player can do right now, and turns E and Q into server messages. Nothing is
// hit: giant eggs on the stages are stolen by holding E beside them.

import * as THREE from 'three';
import { INVITE_RADIUS } from '../entities/InviteSpot.js';
import {
  EGGS, PETS, PLOT, PLOTS, RANGE, RULES, SHOPS, TREES, TREE_TYPES, ZONES, stealRange, inFrame, inPen, plotToWorld, zoneAt,
} from '../../shared/gameData.js';
import { itemPet } from '../entities/Egg.js';
import { TREAD_RUN_SECONDS } from '../../shared/progression.js';

// The egg a giant egg spot grows (the most likely egg of its old tree type).
const nodeEgg = (def) => TREE_TYPES[def.type].eggs.reduce((best, e) => (e[1] > best[1] ? e : best))[0];

// The shops the guide walks a new player through, in order: [shop, objective, next step].
const SHOP_TOUR = {
  sellShop: ['sell', 'VISIT THE SELL SHOP!', 'trailsShop'],
  trailsShop: ['trails', 'VISIT THE TRAILS SHOP!', 'treadRun'],
};

const NEAR_EGG_HINT = 34;
// The Starting Place shops: walking up to one opens its popup, walking away closes it.
const SHOP_POPUPS = [['sell', 'Sell Shop'], ['trails', 'Trails Shop'], ['spin', 'Lucky Wheel', 26]];
const SHOP_OPEN_RANGE = 22;
const FREE_PAD_RADIUS = 13;
const GLOW_MARGIN = 4;      // the giant egg glows green this little bit before it is in reach
const _v = new THREE.Vector3();

const distance = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const HOLD_KINDS = new Set(['pick', 'pad', 'steal']); // actions done by holding E until the prompt fills
const HOLD_MS = { steal: RULES.stealHoldMs }; // how long each is held (default RULES.pickHoldMs)

export class InteractionSystem {
  constructor(game) {
    this.game = game;
    this.action = null;    // { kind, verb, title, at: Vector3, run }
    this.tree = null;      // the nearest giant egg still in its nest: { def, inReach, near }
    this.done = new Set(); // guide steps done this session (the server keeps them too)
    this.hold = null;      // { id, start, sent } while E is held on an egg
    this.holdFill = 0;     // 0..1, shown in the prompt
  }

  // A JSON field decoded only when it changes (these are read every frame).
  cached(name, json) {
    this.decoded ??= {};
    const c = this.decoded[name];
    if (c && c.json === json) return c.value;
    const value = JSON.parse(json || '[]');
    this.decoded[name] = { json, value };
    return value;
  }

  // E (or the gamepad X button) is down right now
  holdingE() {
    const input = this.game.input;
    return input.keys.has('KeyE') || !!input.pad.buttons[2] || !!input.touchHold; // touch: the Action button
  }

  // Giant eggs are stolen, eggs picked up and pets placed in your frame by holding E until the prompt fills.
  updateHold() {
    const a = this.action;
    if (!HOLD_KINDS.has(a?.kind) || !this.holdingE()) {
      this.hold = null;
      this.holdFill = 0;
      return;
    }
    const now = performance.now();
    if (this.hold?.id !== a.id) this.hold = { id: a.id, start: now, sent: false };
    this.holdFill = Math.min(1, (now - this.hold.start) / (HOLD_MS[a.kind] || RULES.pickHoldMs));
    if (this.holdFill >= 1 && !this.hold.sent) {
      this.hold.sent = true;
      a.run();
    }
  }

  update() {
    const { game } = this;
    const me = game.me;
    if (!me) return;
    const pos = game.player.body.pos;
    const plot = PLOTS[me.plot];
    const carried = this.cached('carried', me.carried);
    const pad = this.cached('pad', me.pad);
    const stage = me.stage;
    const spot = (local) => plotToWorld(plot, local.x, local.z);

    this.action = null;
    this.updateTree(pos);
    const offer = (kind, verb, title, x, y, z, run) => {
      this.action = { kind, verb, title, at: new THREE.Vector3(x, y, z), run };
    };

    const eggSpot = spot(PLOT.eggSpot);
    const padSpot = spot(PLOT.pad);
    const penSpot = spot({ x: (PLOT.penMinX + PLOT.penMaxX) / 2, z: 0 }); // the middle of the pen

    let nearestEgg = null;
    let nearestDist = Infinity;
    game.room.state.eggs.forEach((egg, id) => {
      const d = distance(pos, egg.x, egg.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestEgg = { id, egg };
      }
    });

    if (stage === 'ready' && distance(pos, eggSpot.x, eggSpot.z) < RANGE.hatch) {
      offer('hatch', 'Open', EGGS[me.eggType]?.name || 'Dumpling', eggSpot.x, 9, eggSpot.z, () => game.room.send('hatch'));
    } else if (carried.length && inPen(plot, pos.x, pos.z)) {
      // inside your own frame: hold E and the pet in your hands grows and is placed in it
      offer('pad', 'Hold E to Place', 'Place in Frame', pos.x, pos.y + 9, pos.z, () => game.room.send('pad'));
      this.action.id = 'pad';
    } else if (nearestEgg && nearestDist < RANGE.pick && carried.length < RULES.carryCap) {
      const { id, egg } = nearestEgg;
      offer('pick', 'Hold to Grab', PETS[itemPet(egg)?.id]?.name || EGGS[egg.type].name, egg.x, 6 * (egg.size || 1), egg.z, () => game.room.send('pick', { id }));
      this.action.id = id;
    } else if (this.tree?.inReach && carried.length < RULES.carryCap) {
      // beside a giant egg on a stage: hold E to steal it (its pet comes out into your hands)
      const { def } = this.tree;
      offer('steal', 'Hold E to Steal', `Giant ${EGGS[nodeEgg(def)].name}`, def.x, 9 + 7 * def.scale, def.z, () => game.room.send('steal', { id: def.id }));
      this.action.id = `steal:${def.id}`;
    }
    // no "Press E" for the shops: walking up to one opens its popup straight away
    this.autoOpenShop(pos);
    this.walkOnPads(pos);

    this.updateHold();
    this.updateGuide({ me, carried, pad, stage, nearestEgg, nearestDist, padSpot, penSpot, eggSpot, pos, plot });
  }

  // The nearest giant egg still in its nest, close enough to glow (and, closer, to steal).
  updateTree(pos) {
    let best = null;
    let bestDist = Infinity;
    for (const def of TREES) {
      const d = distance(pos, def.x, def.z);
      const reach = stealRange(def);
      if (d >= bestDist || d >= reach + GLOW_MARGIN) continue;
      if ((this.game.room.state.trees.get(def.id)?.hp ?? 0) <= 0) continue;
      best = { def, inReach: d < reach, near: true };
      bestDist = d;
    }
    this.tree = best;
  }

  // The guide: the goal message at the bottom and the arrows on the ground. Each step has a key and
  // is only shown until the player has done it once ('steal', 'pick', 'pad', 'hatch', the shop tour,
  // 'zone:autumn'...). Done steps are kept on the server.
  updateGuide({ me, carried, pad, stage, nearestEgg, nearestDist, padSpot, penSpot, eggSpot, pos, plot }) {
    const nearEgg = nearestEgg && nearestDist < NEAR_EGG_HINT;

    // what the player did just now ticks steps off
    if (carried.length) { this.markDone('pick'); this.markDone('steal'); }
    if (pad.length) this.markDone('pad');

    let step;
    if (stage === 'shredding' || stage === 'launch') step = { key: 'hatch', text: 'HERE COMES YOUR NEW DUMPLING!', guide: null };
    else if (stage === 'growing' || stage === 'hatching') step = { key: 'hatch', text: 'WATCH YOUR DUMPLING GROW!', guide: null };
    else if (stage === 'ready') step = { key: 'hatch', text: 'PRESS E TO OPEN YOUR DUMPLING!', guide: eggSpot };
    else if (carried.length) {
      // a pet is placed only INSIDE the pen: the arrows lead into it (not just to the frame)
      const home = inPen(plot, pos.x, pos.z);
      const atFrame = !home && inFrame(plot, pos.x, pos.z, 30);
      // the egg protector catches anyone slower than its stage's speed; with that speed you get away
      const zone = zoneAt(pos.z);
      let text = 'RUN HOME TO YOUR FRAME!';
      if (home) text = 'HOLD E TO PLACE THE DUMPLING IN YOUR FRAME!';
      else if (atFrame) text = 'GO INSIDE THE FENCE TO PLACE YOUR DUMPLING!';
      else if (zone && me.speed < zone.speed) text = `TOO SLOW! THE PROTECTOR WILL CATCH YOU (${zone.speed.toLocaleString('en-US')} SPEED NEEDED)`;
      else if (zone) text = 'RUN HOME TO YOUR FRAME! THE PROTECTOR CAN\'T CATCH YOU!';
      step = { key: 'pad', text, guide: home ? null : penSpot };
    } else if (nearEgg) {
      step = { key: 'pick', text: 'HOLD E TO GRAB THE DUMPLING!', guide: nearestEgg.egg };
    } else if (this.tree?.inReach) {
      step = { key: 'steal', text: 'HOLD E TO STEAL THE GIANT DUMPLING!', guide: null };
    } else step = this.nextTask(me, pos, plot) || this.stealStep(me, pos);

    // the guide never goes quiet: there is always a goal and (when it is somewhere) arrows to it
    this.guide = step.guide || null;
    this.game.store.set({ objective: step.text, carried: carried.length });
  }

  // Nothing else to do: steal giant eggs, in the furthest stage you are fast enough for.
  stealStep(me, pos) {
    const zone = this.bestZone(me);
    const inBest = zoneAt(pos.z)?.id === zone.id;
    // the arrows lead to that stage; only if every egg there was just stolen do they show the
    // nearest egg anywhere
    const guide = this.nearestStandingTree(pos, zone.id) || this.nearestStandingTree(pos);
    let text;
    if (this.game.meta?.tutorial === 'basics') text = 'STEAL A GIANT DUMPLING FROM THE TRACK!';
    else if (inBest) text = 'STEAL GIANT DUMPLINGS AND RUN HOME!';
    else text = `STEAL GIANT DUMPLINGS IN ${zone.name.toUpperCase()}!`;
    return { key: 'steal', text, guide };
  }

  isDone(key) {
    return this.done.has(key) || (this.game.meta?.guideDone || []).includes(key);
  }

  markDone(key) {
    if (this.isDone(key)) return;
    this.done.add(key);
    this.game.room.send('guideDone', { key });
  }

  // ---------------------------------------------------------------- the guide

  // The guide's step once nothing about eggs needs doing (null: the plain "steal an egg" step).
  nextTask(me, pos, plot) {
    const { game } = this;
    const step = game.meta?.tutorial || 'done';
    if (step === 'basics') return null;

    // a save still on the old treadmill step goes on to the shops
    if (step === 'treadmill') this.advance('sellShop', null);
    const tour = SHOP_TOUR[step === 'treadmill' ? 'sellShop' : step];
    if (tour) {
      const shop = SHOPS[tour[0]];
      // reaching the shop (its popup opens) is enough: nothing has to be bought to go on
      const visited = distance(pos, shop.x, shop.z) < SHOP_OPEN_RANGE || this.game.store.get().popup === tour[0];
      if (visited) this.advance(tour[2], null);
      return { key: step, text: tour[1], guide: shop };
    }

    // then: stand on your own treadmill for TREAD_RUN_SECONDS (the timer counts only while on it)
    if (step === 'treadRun') {
      if (game.player.onTreadmill) this.treadTime = (this.treadTime || 0) + (this.lastGuideAt ? (performance.now() - this.lastGuideAt) / 1000 : 0);
      this.lastGuideAt = performance.now();
      const left = Math.ceil(TREAD_RUN_SECONDS - (this.treadTime || 0));
      if (left <= 0) {
        this.advance('done', 'You got faster! Now steal giant dumplings in the stage that matches your speed!');
        return null;
      }
      const tread = plotToWorld(plot, PLOT.treadmill.x, PLOT.treadmill.z);
      return game.player.onTreadmill
        ? { key: step, text: `KEEP RUNNING ON YOUR TREADMILL! ${left}s`, guide: null }
        : { key: step, text: 'GO TO YOUR TREADMILL TO GET FASTER!', guide: tread };
    }

    // done: back to the eggs - each new stage your speed reaches
    const zone = this.bestZone(me);
    const key = `zone:${zone.id}`;
    if (zoneAt(pos.z)?.id === zone.id) this.markDone(key);
    if (this.isDone(key)) return null; // then the usual "steal giant eggs" goal
    return { key, text: `GO TO ${zone.name.toUpperCase()}!`, guide: this.nearestStandingTree(pos, zone.id) };
  }

  advance(step, message) {
    if (this.sentStep === step) return;
    this.sentStep = step;
    this.game.room.send('tutorial', { step });
    if (message) this.game.toast(message, '#7dff3f');
  }

  // The furthest stage whose recommended speed you have: its protector can't catch you there. Says
  // so when you become fast enough for a new one.
  bestZone(me) {
    let best = 0;
    ZONES.forEach((zone, i) => {
      if (me.speed >= zone.speed) best = i; // the furthest stage your speed matches
    });
    if (this.bestZoneIndex !== undefined && best > this.bestZoneIndex) {
      this.game.toast(`You're fast enough for ${ZONES[best].name}! Follow the arrows!`, '#ffd21f');
    }
    this.bestZoneIndex = best;
    return ZONES[best];
  }

  nearestStandingTree(pos, zoneId = null) {
    let best = null;
    let bestDist = Infinity;
    for (const def of TREES) {
      if (zoneId && (def.zone !== zoneId || def.giant)) continue;
      const d = distance(pos, def.x, def.z);
      if (d >= bestDist || (this.game.room.state.trees.get(def.id)?.hp ?? 0) <= 0) continue;
      best = def;
      bestDist = d;
    }
    return best;
  }

  openShop(id = 'sell') {
    this.game.store.set({ popup: id });
  }

  // Stepping onto the Invite Friend pad opens the invite popup; stepping onto the FREE pad claims
  // the free gift (or says how long until it is ready). Once per visit to each pad.
  walkOnPads(pos) {
    const { game } = this;
    const onInvite = distance(pos, SHOPS.invite.x, SHOPS.invite.z) < INVITE_RADIUS;
    if (onInvite && !this.onInvite && !game.store.get().popup) game.store.set({ popup: 'invite' });
    this.onInvite = onInvite;

    const onFree = distance(pos, SHOPS.free.x, SHOPS.free.z) < FREE_PAD_RADIUS;
    if (onFree && !this.onFree) {
      const meta = game.store.get().meta;
      const left = meta ? meta.giftIn - (performance.now() - meta.at) : Infinity;
      if (left <= 0) game.room.send('claimGift');
      else if (meta) game.toast(`Free gift in ${Math.floor(left / 60000)}m ${String(Math.ceil(left / 1000) % 60).padStart(2, '0')}s!`, '#ffd21f');
    }
    this.onFree = onFree;
  }

  // Opens a shop's popup on walking up to it (once per visit), and closes it on walking away.
  autoOpenShop(pos) {
    const inside = SHOP_POPUPS.find(([id, , range]) => distance(pos, SHOPS[id].x, SHOPS[id].z) < (range || SHOP_OPEN_RANGE))?.[0] || null;
    if (inside === this.shopInside) return;
    const { store } = this.game;
    const open = store.get().popup;
    if (inside && !open) store.set({ popup: inside });
    else if (!inside && open === this.shopInside) store.set({ popup: null });
    this.shopInside = inside;
  }

  interact() {
    if (HOLD_KINDS.has(this.action?.kind)) return; // stealing / picking / placing needs E held down (updateHold)
    this.action?.run();
  }

  dropEggs() {
    this.game.room.send('drop');
  }

  // Screen position (CSS pixels) of a world point, or null when it is behind the camera.
  project(point) {
    const { camera, renderer } = this.game;
    _v.copy(point).project(camera);
    if (_v.z > 1) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: Math.round(((_v.x + 1) / 2) * rect.width / 4) * 4, y: Math.round(((1 - _v.y) / 2) * rect.height / 4) * 4 };
  }

  publish() {
    const { store } = this.game;
    const a = this.action;
    const at = a && this.project(a.at);
    const fill = HOLD_KINDS.has(a?.kind) ? Math.round(this.holdFill * 50) / 50 : null;
    store.set({ prompt: a && at ? { verb: a.verb, title: a.title, x: at.x, y: at.y, fill } : null });
  }
}
