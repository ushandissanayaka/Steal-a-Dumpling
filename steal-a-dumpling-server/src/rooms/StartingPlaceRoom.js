// The main room. The server owns the giant eggs on the stages (stolen, not hit: hold E beside one to
// take it), eggs on the ground, the stage protectors, cash and speed. Clients only ask for an
// action, and every action is checked against the player's position.

import colyseus from 'colyseus';
import { authenticateClient } from '../auth/legionAuth.js';
import { loadProfile, getProfile, holdProfile, releaseProfile, carryGuestProgress, markDirty, liveTop } from '../game/profiles.js';
import { hatchFromEggNode, hatchResult, shredResult } from '../game/economy.js';
import {
  ANIMALS, ANIMAL_SPAWNS, EGGS, MAX_CLIENTS, PETS, PLOT, PLOTS, RANGE, RULES, SHOPS, STAGE_MS, STEAMER, TREES, WORLD,
  PLOT_SCALE, RUN_PER_GAIN, ZONES, DECOR_TREES, penBoxSpot, animalRadius, animalSize, halfWidthAt, stealRange, inPen, onTreadmill, petIncome, plotToWorld, runGain, treadmillGain, treeHp, treeReward, walkSpeed, zoneAt,
} from '../shared/gameData.js';
import { AnimalState, GroundEgg, PlayerState, StartingPlaceState, TreeState } from './schema.js';
import * as progress from '../game/progress.js';
import {
  PASSIVE_CASH, WEATHER_PERKS, frameCash, treadStep, EGG_RAIN_EVERY_MS, SERVER_BOOSTS, SERVER_BOOST_MAX_MS, SERVER_BOOST_MS, friendCashMult, serverBoostPrice, snowflakesForHatch,
} from '../shared/progression.js';
import { WEATHER, pickWeighted, rollLuck, rollPet, TREE_TYPES, eggSize } from '../shared/gameData.js';
import { reportAdd, reportBest } from '../game/leaderboardReporter.js';
import { saveFeedback } from '../game/feedback.js';

const { Room } = colyseus;
const TICK_MS = 100;
const MAX_AVATAR_JSON = 4096;
const MAX_GROUND_EGGS = 220;
const REACH_MARGIN = 4; // positions arrive 10x a second, so allow for a little lag
const ANIMAL = {
  detect: 34,        // sees a player carrying eggs this close
  alertMs: 800,      // the "!" before it charges
  wanderSpeed: 7,     // (only to step back home, if ever pushed off it)
  leash: 160,        // gives up this far from home
  graceMs: 4500,     // after a catch, no animal can catch the same player again for this long (they lie knocked down 3 s)
  returnSpeed: 0.6,  // of its own speed (ANIMALS[type].speed), walking back home
  trailSpeed: 0.85,  // chasing a player fast enough for its stage: at most this much of their run speed
  catchSpeed: 1.2,   // chasing a player too slow for its stage: at least this much faster than them
  stopped: 0.35,     // moving slower than this much of their run speed: standing still, and caught
};

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const jsonField = (v) => {
  const text = JSON.stringify(v ?? {});
  return text.length <= MAX_AVATAR_JSON ? text : '{}';
};
const near = (p, x, z, range) => Math.hypot(p.x - x, p.z - z) <= range + REACH_MARGIN;
const treeById = new Map(TREES.map((t) => [t.id, t]));
// a steal is E held for RULES.stealHoldMs; the server allows one a little faster than that (lag)
const STEAL_GAP_MS = RULES.stealHoldMs * 0.75;

// Older saves kept pets as plain ids (and had scythes, which are gone: nothing is hit any more).
function normalizeProfile(profile) {
  profile.pets = (profile.pets || []).map((p) => (typeof p === 'string' ? (PETS[p] ? { id: p, cash: 2 } : null) : p)).filter((p) => p && PETS[p.id]);
  delete profile.ownedAxes;
  delete profile.axe;
  if (!finite(profile.cash)) profile.cash = 0;
  if (!finite(profile.speed) || profile.speed < 5) profile.speed = 5;
  progress.normalizeProgress(profile);
}

const LEADERS_EVERY_MS = 10_000;

export class StartingPlaceRoom extends Room {
  onCreate() {
    this.maxClients = MAX_CLIENTS;
    this.setState(new StartingPlaceState());
    this.eggSeq = 0;
    this.emoteSeq = 0;
    this.lastSteal = new Map();   // sessionId -> time of the last giant egg stolen
    this.stageEnds = new Map();   // sessionId -> when the current plot stage ends
    this.treeRespawn = new Map(); // tree id -> when it grows back
    this.eggExpiry = new Map();   // ground egg id -> when it disappears
    this.grace = new Map();       // sessionId -> no steals before this time
    this.lastMove = new Map();    // sessionId -> time of the last position update
    this.brains = new Map();      // animal id -> { home, wanderTo, waitUntil, alertUntil }
    this.chasers = new Map();     // sessionId -> the egg protector chasing THIS player (only they see it)
    this.metaKeys = new Map();    // sessionId -> metaKey when meta was last sent
    this.runDistance = new Map(); // sessionId -> distance walked towards the next speed gain
    this.sidOf = new Map();       // PlayerState -> sessionId (fast lookup)
    this.friendIds = new Map();   // sessionId -> Set of the player's Bloxity friend ids (sent by their client)
    this.serverBoosts = {};       // server boost id -> when it ends (everyone in this server gets it)
    this.lastRain = 0;
    this.steamerAt = Date.now() + STEAMER.firstMs; // the Dumpling Steamer's next batch
    this.steamerEggs = new Set();                  // ground egg ids from its last batch
    this.weatherAt = Date.now();  // when the weather last changed
    this.lastSecond = Date.now();
    this.lastTick = Date.now();

    for (const t of TREES) this.state.trees.set(t.id, new TreeState(treeHp(t)));
    ANIMAL_SPAWNS.forEach((spawn, i) => {
      const id = `a${i}`;
      const animal = new AnimalState(spawn.type, spawn.x, spawn.z);
      // it faces the road and the way players come in (towards the start)
      const homeRy = Math.atan2(-Math.sign(spawn.x || 1), 1);
      animal.ry = homeRy;
      this.state.animals.set(id, animal);
      this.brains.set(id, { home: { x: spawn.x, z: spawn.z }, homeRy, zone: ZONES.find((z) => z.id === spawn.zone), wanderTo: null, waitUntil: 0, alertUntil: 0 });
    });

    this.setSimulationInterval(() => this.tick(), TICK_MS);
    this.setPatchRate(TICK_MS); // send state as often as it changes (10/s), not 20/s

    const on = (type, fn) => this.onMessage(type, (client, m = {}) => {
      const p = this.state.players.get(client.sessionId);
      if (p) fn(client, p, m || {});
    });

    this.onMessage('ping', (client, m = {}) => client.send('pong', { t: m?.t }));

    on('move', (client, p, m) => {
      if (![m.x, m.y, m.z, m.ry].every(finite)) return;
      const z = clamp(m.z, WORLD.northZ, WORLD.southZ);
      // while the day / night change closes the track, nobody can be out on it
      if (this.state.curfew && z < WORLD.lineZ + 1) return;
      const x = clamp(m.x, -halfWidthAt(z), halfWidthAt(z));
      this.countRun(client.sessionId, p, x, z);
      p.x = x;
      p.y = clamp(m.y, 0, 200);
      p.z = z;
      p.ry = m.ry;
      if (typeof m.anim === 'string') p.anim = m.anim.slice(0, 24);
    });
    on('steal', (client, p, m) => this.steal(client, p, m.id));
    on('pick', (_client, p, m) => this.pick(p, m.id));
    on('drop', (_client, p) => this.dropCarried(p));
    on('pad', (_client, p) => this.fillPad(p));
    on('openBox', (_client, p, m) => this.openBox(p, Number(m.id)));
    on('lever', (client, p) => this.pullLever(client, p));
    on('hatch', (client, p) => this.hatch(client, p));

    // shop, pets, index, rebirth and the free gift: all paid with (or paying out) cash
    const str = (v) => (typeof v === 'string' ? v.slice(0, 24) : '');
    // the shop: { kind, id, to } - to = another player's session id to gift it to them
    on('buy', (client, p, m) => this.buy(client, p, str(m.kind), typeof m.id === 'number' ? String(m.id) : str(m.id), str(m.to)));
    on('serverBoost', (client, p, m) => this.buyServerBoost(client, p, str(m.id)));
    on('claimFree', (client, p, m) => this.act(client, p, (pr, now) => progress.claimFree(pr, m.which === 'boost' ? 'boost' : 'gift', now)));
    on('snowflake', (client, p) => this.act(client, p, (pr, now) => progress.catchSnowflake(pr, now)));
    // the Lucky Wheel: the server picks the prize; everyone here sees the wheel turn to it
    on('spin', (client, p) => {
      const result = this.act(client, p, (pr, now) => progress.spinWheel(pr, now));
      if (!result.ok) return;
      client.send('spun', { index: result.index, prize: result.prize });
      this.broadcast('wheelSpin', { index: result.index, by: client.sessionId });
      if (result.jackpot) this.broadcast('notice', { text: `${p.name} hit the JACKPOT on the Lucky Wheel!`, ok: true }, { except: client });
    });
    on('claimAllIndex', (client, p) => this.act(client, p, (pr) => progress.claimAllIndex(pr)));
    // Winter Fusion: three pets of the same kind -> one Winter pet
    on('fuse', (client, p, m) => {
      const uids = Array.isArray(m.uids) ? m.uids.map(Number).filter(Number.isInteger).slice(0, 10) : [];
      const result = this.act(client, p, (pr) => progress.fusePets(pr, uids, !!m.winter));
      if (result.ok) client.send('opened', { pets: result.pets.map(({ id, cash, mut }) => ({ id, cash, mut })) });
    });
    // the Feedback mailbox: messages are kept in data/feedback.jsonl
    on('feedback', (client, p, m) => {
      const result = this.act(client, p, (pr, now) => progress.sendFeedback(pr, m.text, now));
      if (result.ok) saveFeedback({ at: new Date().toISOString(), user: p.userId, name: p.name, text: result.message });
    });
    // the Watch Ad board on the front wall
    on('adCash', (client, p) => {
      const result = this.act(client, p, (pr, now) => progress.claimAdCash(pr, now));
      if (result.ok) client.send('gift', { amount: result.amount });
    });
    on('equipPet', (client, p, m) => this.act(client, p, (pr) => progress.equipPet(pr, Number(m.uid))));
    on('unequipPet', (client, p, m) => this.act(client, p, (pr) => progress.unequipPet(pr, Number(m.uid))));
    on('equipBest', (client, p) => this.act(client, p, (pr) => progress.equipBest(pr)));
    on('buySlots', (client, p) => this.buy(client, p, 'slot', '', ''));
    on('claimIndex', (client, p, m) => this.act(client, p, (pr) => progress.claimIndex(pr, str(m.id))));
    on('rebirth', (client, p) => this.act(client, p, (pr) => progress.rebirth(pr)));
    // the player's friends (ids from the Bloxity SDK): each one in this server boosts cash
    on('friends', (_client, p, m) => {
      const ids = (Array.isArray(m.ids) ? m.ids : []).slice(0, 500).filter((id) => typeof id === 'string' || typeof id === 'number').map(String);
      this.friendIds.set(this.sessionOf(p), new Set(ids));
      this.refreshAll();
    });

    // an emote from Boxity's picker: replicated so everyone sees it (ids are 24-char catalogue ids)
    on('emote', (_client, p, m) => {
      if (typeof m.id !== 'string' || !/^[a-f0-9]{24}$/.test(m.id)) return;
      p.emote = `${m.id}:${++this.emoteSeq}`;
    });

    // the new-player guide moving on (treadmill done, a shop visited)
    on('tutorial', (client, p, m) => this.act(client, p, (pr) => progress.advanceTutorial(pr, str(m.step))));
    on('guideDone', (client, p, m) => this.act(client, p, (pr) => progress.markGuideDone(pr, typeof m.key === 'string' ? m.key.slice(0, 40) : '')));

    // Trails Shop and Sell Shop
    on('buyTrail', (client, p, m) => this.act(client, p, (pr) => progress.buyTrail(pr, str(m.id))));
    on('equipTrail', (client, p, m) => this.act(client, p, (pr) => progress.equipTrail(pr, str(m.id))));
    on('lockPet', (client, p, m) => this.act(client, p, (pr) => progress.toggleLock(pr, Number(m.uid))));
    on('sellPets', (client, p, m) => {
      const uids = Array.isArray(m.uids) ? m.uids.map(Number).filter(Number.isInteger) : [];
      const result = this.act(client, p, (pr) => progress.sellPets(pr, uids));
      if (result.ok) client.send('gift', { amount: result.amount });
    });

    // offline cash: the client asks once it is listening, then claims x1 or (paying) x3
    on('offlineCheck', (client, p) => {
      const info = progress.offlineInfo(getProfile(p.userId));
      if (info) client.send('offline', info);
    });
    on('claimOffline', (client, p, m) => {
      const result = this.act(client, p, (pr) => progress.claimOffline(pr, !!m.triple));
      if (result.ok) client.send('gift', { amount: result.amount });
    });
  }

  async onAuth(client, options) {
    const auth = await authenticateClient(client, options);
    await loadProfile(auth.userId, auth.displayName);
    holdProfile(auth.userId);
    if (!auth.guest) await carryGuestProgress(auth.userId, auth.carriedFrom, auth.localGuestId);
    return auth;
  }

  onJoin(client, options = {}, auth) {
    const profile = getProfile(auth.userId, auth.displayName);
    normalizeProfile(profile);
    progress.startOffline(profile, Date.now());
    const used = new Set([...this.state.players.values()].map((p) => p.plot));
    const plot = PLOTS.findIndex((_, i) => !used.has(i));
    const spawn = { x: SHOPS.spawn.x + (Math.random() - 0.5) * 8, z: SHOPS.spawn.z + (Math.random() - 0.5) * 8 }; // everyone appears in the middle
    const p = new PlayerState();
    p.userId = auth.userId;
    p.name = auth.displayName;
    p.avatar = jsonField(options.avatar);
    p.props = jsonField(options.props);
    p.plot = plot;
    p.x = spawn.x;
    p.z = spawn.z;
    p.cash = profile.cash;
    p.speed = profile.speed;
    this.state.players.set(client.sessionId, p);
    this.sidOf.set(p, client.sessionId);
    this.restoreMachine(client.sessionId, p, profile);
    this.refreshAll();
  }

  async onLeave(client) {
    const p = this.state.players.get(client.sessionId);
    if (p) this.saveMachine(client.sessionId, p); // before its timers are cleared below
    if (p) this.sidOf.delete(p);
    this.state.players.delete(client.sessionId);
    this.lastSteal.delete(client.sessionId);
    this.stageEnds.delete(client.sessionId);
    this.grace.delete(client.sessionId);
    this.chasers.delete(client.sessionId);
    this.lastMove.delete(client.sessionId);
    this.metaKeys.delete(client.sessionId);
    this.runDistance.delete(client.sessionId);
    this.friendIds.delete(client.sessionId);
    this.refreshAll();
    if (p) {
      getProfile(p.userId).lastSeen = Date.now(); // offline cash counts from here
      markDirty();
      await releaseProfile(p.userId);
    }
  }

  // Eggs in progress are part of the save: the egg in your hands, the eggs on your drop pad and the
  // egg in the machine (with how long it still had to grow) come back next time you play.
  saveMachine(sessionId, p) {
    const profile = getProfile(p.userId);
    const ends = this.stageEnds.get(sessionId);
    profile.machine = {
      carried: JSON.parse(p.carried),
      pad: JSON.parse(p.pad),
      stage: p.stage,
      eggType: p.eggType,
      eggLuck: p.eggLuck,
      leftMs: ends ? Math.max(0, ends - Date.now()) : 0,
    };
    markDirty();
  }

  restoreMachine(sessionId, p, profile) {
    const m = profile.machine;
    delete profile.machine;
    if (!m || typeof m !== 'object') return;
    const eggs = (list, max) => (Array.isArray(list) ? list : []).filter((e) => e && EGGS[e.type]).slice(0, max)
      .map((e) => ({
        type: e.type, luck: Number(e.luck) || 1, size: Number(e.size) || 1, pet: typeof e.pet === 'string' ? e.pet : '',
        ...(Number.isFinite(e.fx) && Number.isFinite(e.fz) ? { fx: e.fx, fz: e.fz } : {}),
      }));
    p.carried = JSON.stringify(eggs(m.carried, RULES.carryCap));
    p.pad = JSON.stringify(eggs(m.pad, progress.perksOf(profile).padCap));
    if (EGGS[m.eggType] && ['shredding', 'launch', 'growing', 'ready', 'hatching'].includes(m.stage)) {
      p.eggType = m.eggType;
      p.eggLuck = Number(m.eggLuck) || 1;
      if (m.stage === 'ready' || m.stage === 'hatching') this.setStage(sessionId, p, 'ready');
      else {
        // carry on growing for the time it had left (a little at least, so you see it grow)
        this.setStage(sessionId, p, 'growing');
        this.stageEnds.set(sessionId, Date.now() + Math.max(1500, Number(m.leftMs) || 0));
      }
    }
  }

  // The equipped pets walk in the pen and earn; boosts multiply what they earn. Also refreshes
  // everything the popups show (meta).
  refreshPets(p, profile) {
    const now = Date.now();
    const equipped = progress.equippedPets(profile);
    p.pets = JSON.stringify(equipped);
    p.allPets = progress.allPetsJson(profile);
    const friends = this.friendsHere(p);
    const serverOn = this.serverOn(now);
    p.income = Math.round(petIncome(equipped) * frameCash(profile.frameLevel) * progress.perksOf(profile, now, serverOn).cash * friendCashMult(friends));
    profile.income = p.income; // (saved: the Most Cash/s leaderboard)
    p.cash = profile.cash;
    p.speed = profile.speed;
    p.trail = profile.trail || ''; // everyone sees your trail
    p.tread = (profile.treadLevel || 0) + 1; // everyone sees your treadmill level
    p.frame = (profile.frameLevel || 0) + 1; // and your frame level
    this.syncBoxes(p, profile, now);
    const sessionId = this.sessionOf(p);
    const ends = this.stageEnds.get(sessionId);
    p.meta = progress.metaOf(profile, now, ends && p.stage === 'growing' ? ends - now : 0, { friendsHere: friends, serverOn, server: this.serverLeft(now) });
    this.metaKeys.set(sessionId, this.metaKey(profile, now));
  }

  // How many of this player's friends are playing in this server right now.
  friendsHere(p) {
    const ids = this.friendIds.get(this.sessionOf(p));
    if (!ids?.size) return 0;
    let n = 0;
    this.state.players.forEach((other) => {
      if (other !== p && (ids.has(other.userId) || ids.has(other.userId.replace(/^[a-z]+_/, '')))) n++;
    });
    return n;
  }

  // Someone joined, left or sent their friends: everyone's friend boost may change.
  refreshAll() {
    this.state.players.forEach((p) => this.refreshPets(p, getProfile(p.userId)));
  }

  // Changes when a potion runs out or the free gift becomes ready, so meta is refreshed then.
  metaKey(profile, now) {
    return `${Object.keys(profile.boosts).filter((id) => profile.boosts[id] > now).join()}|${now >= profile.giftAt}|${now >= profile.freeBoostAt}|${now >= (profile.adAt || 0)}|${now >= (profile.spinAt || 0)}|${Object.keys(this.serverOn(now)).join()}`;
  }

  // A shop / pets / index / rebirth action: run it, tell the player, sync what changed.
  // ------------------------------------------------------------------ the shop

  // server boosts running now: { id: true }, and how long each has left
  serverOn(now = Date.now()) {
    const on = {};
    for (const id in this.serverBoosts) if (this.serverBoosts[id] > now) on[id] = true;
    return on;
  }
  serverLeft(now = Date.now()) {
    const left = {};
    for (const id in this.serverBoosts) if (this.serverBoosts[id] > now) left[id] = this.serverBoosts[id] - now;
    return left;
  }

  buy(client, p, kind, id, to) {
    const now = Date.now();
    const buyer = getProfile(p.userId);
    const target = to && to !== client.sessionId ? this.state.players.get(to) : null;
    if (to && to !== client.sessionId && !target) return client.send('notice', { text: 'That player has left', ok: false });
    const recipient = target ? getProfile(target.userId) : buyer;
    const result = progress.buy(buyer, recipient, kind, id, { now, server: this.serverOn(now) });
    if (result.text) client.send('notice', { text: result.text, ok: result.ok });
    if (!result.ok) return;
    markDirty();
    this.refreshPets(p, buyer);
    if (target) {
      this.refreshPets(target, recipient);
      this.clients.getById(to)?.send('notice', { text: `${p.name} sent you a gift!`, ok: true });
    }
    const opener = target ? this.clients.getById(to) : client;
    if (result.pets?.length) opener?.send('opened', { pets: result.pets.map(({ id: petId, cash, mut }) => ({ id: petId, cash, mut })) });
    if (result.amount) client.send('gift', { amount: result.amount });
  }

  // A server boost: everyone in this server gets it for 15 more minutes.
  buyServerBoost(client, p, id) {
    const boost = SERVER_BOOSTS[id];
    if (!boost) return;
    const now = Date.now();
    const profile = getProfile(p.userId);
    const ends = Math.max(now, this.serverBoosts[id] || 0);
    if (ends - now > SERVER_BOOST_MAX_MS - SERVER_BOOST_MS) return client.send('notice', { text: 'That boost is already full', ok: false });
    const price = serverBoostPrice(id, progress.baseIncome(profile));
    if (profile.cash < price) return client.send('notice', { text: 'Not enough cash', ok: false });
    profile.cash -= price;
    this.serverBoosts[id] = ends + SERVER_BOOST_MS;
    markDirty();
    this.broadcast('notice', { text: `${p.name} started ${boost.name.replace('!', '')} for everyone!`, ok: true });
    this.refreshAll();
  }

  // Day, then night, then day... each for WEATHER.switchMs. Everyone sees the same. Just before each
  // change (WEATHER.freezeAt seconds) everyone out on the track is sent back to the Starting Place
  // (dropping what they carry) and the track stays closed until the change (curfew).
  updateWeather(now) {
    const switchMs = Number(process.env.WEATHER_SWITCH_MS) || WEATHER.switchMs; // (a shorter cycle can be set for testing)
    if (now - this.weatherAt >= switchMs) {
      this.weatherAt = now;
      const i = WEATHER.kinds.indexOf(this.state.weather);
      this.state.weather = WEATHER.kinds[(i + 1) % WEATHER.kinds.length];
    }
    const left = Math.ceil((switchMs - (now - this.weatherAt)) / 1000);
    this.state.weatherLeft = left;
    const curfew = left <= WEATHER.wallAt ? 2 : left <= WEATHER.freezeAt ? 1 : 0;
    if (curfew && !this.state.curfew) this.sendEveryoneHome();
    this.state.curfew = curfew;
  }

  sendEveryoneHome() {
    this.state.players.forEach((p, sessionId) => {
      if (p.z >= WORLD.lineZ) return;
      this.dropCarried(p);
      const x = SHOPS.spawn.x + (Math.random() - 0.5) * 16, z = SHOPS.spawn.z + (Math.random() - 0.5) * 16;
      p.x = x;
      p.z = z;
      p.y = 0;
      this.clients.find((c) => c.sessionId === sessionId)?.send('curfewHome', { x, z });
    });
  }

  // Lucky Egg Rain: every few seconds a lucky pet lands near each player out in the stages.
  eggRain(now) {
    if (!this.serverBoosts.eggRain || this.serverBoosts.eggRain <= now || now - this.lastRain < EGG_RAIN_EVERY_MS) return;
    this.lastRain = now;
    this.state.players.forEach((p) => {
      const zone = zoneAt(p.z);
      if (!zone) return;
      const tree = TREES.find((t) => zoneAt(t.z) === zone);
      if (!tree) return;
      const type = pickWeighted(TREE_TYPES[tree.type].eggs);
      const luck = rollLuck(type) * 3;
      const pet = rollPet(type, luck);
      const a = Math.random() * Math.PI * 2;
      this.spawnGroundEgg({
        type, luck, size: eggSize(tree), pet: JSON.stringify(pet),
        x: clamp(p.x + Math.cos(a) * 14, -WORLD.halfX + 3, WORLD.halfX - 3), z: clamp(p.z + Math.sin(a) * 14, WORLD.northZ + 3, WORLD.lineZ - 3),
        ox: p.x, oz: p.z,
      });
    });
  }

  act(client, p, run) {
    const profile = getProfile(p.userId);
    const result = run(profile, Date.now());
    if (result.text) client.send('notice', { text: result.text, ok: result.ok });
    if (!result.ok) return result;
    markDirty();
    this.refreshPets(p, profile);
    return result;
  }

  tick() {
    const now = Date.now();
    const dt = Math.min(0.25, (now - this.lastTick) / 1000);
    this.lastTick = now;

    for (const [sessionId, ends] of this.stageEnds) {
      if (now >= ends) this.advanceStage(sessionId);
    }
    for (const [id, at] of this.treeRespawn) {
      if (now < at) continue;
      this.treeRespawn.delete(id);
      const tree = this.state.trees.get(id);
      tree.hp = treeHp(treeById.get(id));
      tree.back = 0;
    }
    for (const [id, at] of this.eggExpiry) {
      if (now < at) continue;
      this.eggExpiry.delete(id);
      this.state.eggs.delete(id);
    }
    this.updateAnimals(now, dt);
    this.updateChasers(now, dt);
    if (now - this.lastSecond >= 1000) {
      this.lastSecond += 1000;
      if (now - this.lastSecond > 3000) this.lastSecond = now;
      this.everySecond();
    }
  }

  // Pets earn cash; running on your own treadmill earns speed.
  // The two leaderboards on the front wall: worked out every LEADERS_EVERY_MS and sent to everyone
  // when they changed; anyone who just came in gets them at once.
  updateLeaders(now) {
    if (!this.leaders || now - this.leadersAt >= LEADERS_EVERY_MS) {
      this.leadersAt = now;
      const next = JSON.stringify({ income: liveTop('income'), stolen: liveTop('eggsStolen') });
      if (next !== this.leaders) {
        this.leaders = next;
        this.leadersTo = new Set();
      }
    }
    for (const client of this.clients) {
      if (this.leadersTo.has(client.sessionId)) continue;
      this.leadersTo.add(client.sessionId);
      client.send('leaders', JSON.parse(this.leaders));
    }
  }

  everySecond() {
    const now = Date.now();
    // the boxes growing in the frames count down (only sent when a number changes)
    this.state.players.forEach((p) => { if (p.boxes !== '[]') this.syncBoxes(p, getProfile(p.userId), now); });
    this.eggRain(now);
    this.updateWeather(now);
    this.updateSteamer(now);
    this.updateLeaders(now);
    // the countdown shown in each empty nest until its new egg appears
    for (const [id, at] of this.treeRespawn) this.state.trees.get(id).back = Math.max(1, Math.ceil((at - now) / 1000));
    // everyone's playing cash: PASSIVE_CASH.amount every PASSIVE_CASH.everyMs
    const payday = now - (this.passiveAt ?? 0) >= PASSIVE_CASH.everyMs - 100;
    if (payday) this.passiveAt = now;
    this.state.players.forEach((p, sessionId) => {
      const profile = getProfile(p.userId);
      profile.lastSeen = now; // for offline cash next time (also right if the server stops suddenly)
      reportBest('cash_per_sec', p.userId, p.income);   // leaderboards (only the highest is sent)
      reportBest('top_speed', p.userId, profile.speed);
      // a potion ran out or the free gift is ready: refresh income and what the popups show
      if (this.metaKeys.get(sessionId) !== this.metaKey(profile, now)) this.refreshPets(p, profile);
      let changed = false;
      if (p.income > 0) {
        profile.cash += p.income;
        changed = true;
      }
      if (payday) {
        profile.cash += PASSIVE_CASH.amount;
        changed = true;
      }
      if (onTreadmill(PLOTS[p.plot], p.x, p.y, p.z, p.tread)) {
        profile.speed += Math.round(treadStep(p.tread, profile.speed) * progress.perksOf(profile, now).treadmill);
        p.speed = profile.speed;
        changed = true;
      }
      if (changed) {
        p.cash = profile.cash;
        markDirty();
      }
    });
  }

  // Walking about earns a little speed: RUN_GAIN for every RUN_PER_GAIN units (the treadmill gives
  // far more, see everySecond). Each step counts at most as far as the player could really walk since
  // their last update, so teleports or fake moves earn nothing extra.
  countRun(sessionId, p, x, z) {
    const now = Date.now();
    const last = this.lastMove.get(sessionId) || now;
    this.lastMove.set(sessionId, now);
    if (onTreadmill(PLOTS[p.plot], p.x, p.y, p.z, p.tread)) return;
    const seconds = Math.min(0.5, (now - last) / 1000);
    const profile = getProfile(p.userId);
    const k = progress.perksOf(profile, now);
    const step = Math.min(Math.hypot(x - p.x, z - p.z), walkSpeed(p.speed) * k.walk * seconds * 1.3 + 0.5);
    if (step < 0.05) return;
    const run = (this.runDistance.get(sessionId) || 0) + step;
    if (run < RUN_PER_GAIN) return void this.runDistance.set(sessionId, run);
    this.runDistance.set(sessionId, run - RUN_PER_GAIN);
    profile.speed += runGain(profile.speed);
    p.speed = profile.speed;
    markDirty();
  }

  // ------------------------------------------------------------------ animals

  // The protectors everyone sees stay where they are, at home in the middle of their ring of dumpling
  // boxes (they do not wander about). When a player steals a pet, a
  // copy of that stage's protector comes after THAT player only (updateChasers): every thief has
  // their own chase, and other players never see a protector chasing someone else.
  updateAnimals(now, dt) {
    // forests nobody is in: their animals rest (no movement, so nothing to send to players)
    const busy = new Set();
    this.state.players.forEach((p) => { const z = zoneAt(p.z); if (z) busy.add(z.id); });
    this.state.animals.forEach((a, id) => {
      const brain = this.brains.get(id);
      if (!busy.has(brain.zone?.id)) return;
      if (a.mood !== 'idle' || a.carrying || a.target) { a.mood = 'idle'; a.carrying = ''; a.target = ''; }
      if (Math.hypot(a.x - brain.home.x, a.z - brain.home.z) > 0.5) this.moveToward(a, brain.home.x, brain.home.z, ANIMAL.wanderSpeed, dt);
      else if (a.ry !== brain.homeRy) a.ry = brain.homeRy;
    });
  }

  // A thief's own protector: it notices them (alert: it roars, the mammoth slams the ground), then
  // chases them through its stage. A player with the stage's speed (or more) always gets away (it
  // follows behind but never catches up); a slower one is caught: they burst into pieces where they
  // stand and pop back there, and the pet flies back to where it was taken from. It gives up when
  // they leave its stage (the safe zone, another stage) or stop carrying, and walks home. Only that
  // player is told where it is ('chaser' messages, 10 a second).
  startChase(sessionId, p, now) {
    const zone = zoneAt(p.z);
    if (!zone || this.chasers.has(sessionId)) return;
    let guard = null;
    this.state.animals.forEach((a, id) => { if (!guard && this.brains.get(id).zone?.id === zone.id) guard = { a, id, brain: this.brains.get(id) }; });
    if (!guard) return;
    const { a, id, brain } = guard;
    // it sets off after the thief the moment the pet is in their hands; only a protector with a
    // move of its own first (the mammoth's trunk slam: ANIMALS[type].alertMs) stops for it
    const pause = ANIMALS[a.type].alertMs || 0;
    this.chasers.set(sessionId, {
      guardId: id, type: a.type, x: a.x, z: a.z, ry: Math.atan2(p.x - a.x, p.z - a.z), mood: pause ? 'alert' : 'chase',
      zone, home: brain.home, alertUntil: now + pause, giveUpAt: 0,
    });
  }

  updateChasers(now, dt) {
    for (const [sessionId, c] of this.chasers) {
      const p = this.state.players.get(sessionId);
      const client = this.clients.getById(sessionId);
      if (!p || !client) { this.chasers.delete(sessionId); continue; }
      const def = ANIMALS[c.type];
      const thief = this.isThief(p, c, now);
      if (c.mood !== 'return' && !thief) { c.mood = 'return'; c.giveUpAt = now + 8000; }
      if (c.mood === 'alert') {
        c.ry = Math.atan2(p.x - c.x, p.z - c.z);
        if (now >= c.alertUntil) c.mood = 'chase';
      } else if (c.mood === 'chase') {
        const run = walkSpeed(p.speed) * progress.perksOf(getProfile(p.userId), now).walk;
        // how fast they really move (measured every half second): one who stands still or dawdles is
        // caught, however fast they could run
        if (!c.track) c.track = { x: p.x, z: p.z, at: now, moved: Infinity };
        else if (now - c.track.at >= 500) {
          c.track.moved = Math.hypot(p.x - c.track.x, p.z - c.track.z) / ((now - c.track.at) / 1000);
          c.track.x = p.x; c.track.z = p.z; c.track.at = now;
        }
        const stopped = c.track.moved < run * ANIMAL.stopped;
        const escapes = !stopped && p.speed >= (c.zone?.speed || 0);
        const speed = escapes ? Math.min(def.speed, run * ANIMAL.trailSpeed) : Math.max(def.speed, run * ANIMAL.catchSpeed);
        const d = this.moveToward(c, p.x, p.z, speed, dt);
        if (!escapes && d <= def.reach * Math.sqrt(animalSize(c.type))) this.catchThief(sessionId, p, c, now); // bigger animals reach further
      } else {
        const d = this.moveToward(c, c.home.x, c.home.z, def.speed * ANIMAL.returnSpeed, dt);
        if (d < 2 || now >= c.giveUpAt) {
          this.chasers.delete(sessionId);
          client.send('chaser', { end: true });
          continue;
        }
      }
      client.send('chaser', { guard: c.guardId, type: c.type, x: c.x, z: c.z, ry: c.ry, mood: c.mood });
    }
  }

  // Caught: the pet goes back to where it was taken from (it flies there from the thief), the thief
  // bursts into pieces and pops back on the same spot (everyone sees that), and the protector heads home.
  catchThief(sessionId, p, c, now) {
    const carried = JSON.parse(p.carried);
    const egg = carried.pop();
    p.carried = JSON.stringify(carried);
    if (egg) {
      const { fx, fz, tree, ...item } = egg;
      // a box taken from a stage is back on its own spot at once (if that spot is still empty);
      // anything else lands where it was picked up
      const spot = tree && this.treeRespawn.has(tree) && this.state.trees.get(tree);
      if (spot) {
        this.treeRespawn.delete(tree);
        spot.hp = treeHp(treeById.get(tree));
        spot.back = 0;
      } else this.spawnGroundEgg({ ...item, x: fx ?? c.home.x, z: fz ?? c.home.z, ox: p.x, oz: p.z });
    }
    c.mood = 'return';
    c.giveUpAt = now + 8000;
    this.grace.set(sessionId, now + ANIMAL.graceMs);
    this.broadcast('stolen', { from: sessionId, type: egg?.type, x: p.x, z: p.z });
  }

  isThief(p, brain, now) {
    if (!p || p.z > WORLD.lineZ) return false; // home free in the safe zone
    if (p.carried === '[]') return false; // not carrying (no JSON decode in this hot path)
    // a stage's protector chases you all the way to the safe zone (across the other stages too)
    if (!brain.zone && Math.hypot(p.x - brain.home.x, p.z - brain.home.z) > ANIMAL.leash) return false;
    return now >= (this.grace.get(this.sessionOf(p)) || 0);
  }

  sessionOf(p) {
    const id = this.sidOf.get(p);
    if (id) return id;
    for (const [sessionId, other] of this.state.players) if (other === p) return sessionId;
    return '';
  }

  moveToward(a, x, z, speed, dt) {
    const dx = x - a.x, dz = z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) return 0;
    const step = Math.min(d, speed * dt);
    const dir = this.steerRoundTrees(a, dx / d, dz / d, d);
    a.x += dir.x * step;
    a.z += dir.z * step;
    a.ry = Math.atan2(dir.x, dir.z);
    this.keepOutOfTrees(a);
    return d - step;
  }

  // Walking round trees: if a trunk stands on the way ahead (closer than the target), the guard
  // turns aside early, away from the side the trunk is on, so it goes round it instead of into it.
  steerRoundTrees(a, ux, uz, targetDist) {
    const own = animalRadius(a.type);
    const ahead = Math.min(targetDist, own * 4 + 30);
    let sx = 0, sz = 0;
    for (const t of DECOR_TREES) {
      if (t.r < 0.5) continue; // flat things (a tide pool) do not block
      const tx = t.x - a.x, tz = t.z - a.z;
      const along = tx * ux + tz * uz;              // how far ahead the trunk is
      if (along <= 0 || along > ahead) continue;
      const side = tx * -uz + tz * ux;              // how far to the side of the path (+ = left)
      const clear = t.r + own + 3;
      if (Math.abs(side) >= clear) continue;
      // push away from the trunk's side, harder the nearer and more in the way it is
      const k = (1 - Math.abs(side) / clear) * (1 - along / (ahead + 1)) * 2.2;
      const away = side >= 0 ? -1 : 1;
      sx += -uz * away * k;
      sz += ux * away * k;
    }
    const x = ux + sx, z = uz + sz;
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len };
  }

  // A guard can't walk through a tree: if it ends up inside a trunk it is pushed back out to the
  // trunk's edge, so it slides round the tree instead.
  keepOutOfTrees(a) {
    const own = animalRadius(a.type);
    for (const t of DECOR_TREES) {
      if (t.r < 0.5) continue; // flat things (a tide pool) do not block
      const dx = a.x - t.x, dz = a.z - t.z;
      const reach = t.r + own;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const d = Math.hypot(dx, dz);
      if (d >= reach) continue;
      const k = d < 1e-3 ? 1 : reach / d;
      a.x = t.x + (d < 1e-3 ? reach : dx * k);
      a.z = t.z + (d < 1e-3 ? 0 : dz * k);
    }
  }

  // ------------------------------------------------------------------ trees and eggs

  spawnGroundEgg(egg, lifeMs = RULES.groundEggMs) {
    if (this.state.eggs.size >= MAX_GROUND_EGGS) return null;
    const id = `e${++this.eggSeq}`;
    this.state.eggs.set(id, new GroundEgg(egg));
    this.eggExpiry.set(id, Date.now() + lifeMs);
    return id;
  }

  // ------------------------------------------------------------------ the Dumpling Steamer

  // Its countdown, how many of its dumplings are still lying there, and a fresh batch when it is time.
  updateSteamer(now) {
    if (now >= this.steamerAt) this.steamOut(now);
    for (const id of this.steamerEggs) if (!this.state.eggs.has(id)) this.steamerEggs.delete(id);
    this.state.steamerReady = this.steamerEggs.size;
    this.state.steamerLeft = Math.max(0, Math.ceil((this.steamerAt - now) / 1000));
  }

  // The lid pops: STEAMER.count dumplings jump out and land round the steamer, spread evenly (each
  // batch turned a little), for anyone to grab. Whatever is left of the last batch goes first.
  steamOut(now) {
    this.steamerAt = now + STEAMER.everyMs;
    for (const id of this.steamerEggs) {
      this.state.eggs.delete(id);
      this.eggExpiry.delete(id);
    }
    this.steamerEggs.clear();
    const { x, z } = SHOPS.steamer;
    const turn = Math.random() * Math.PI * 2;
    for (let i = 0; i < STEAMER.count; i++) {
      const type = pickWeighted(STEAMER.eggs);
      const luck = rollLuck(type) * STEAMER.luck;
      const a = turn + (i / STEAMER.count) * Math.PI * 2;
      const id = this.spawnGroundEgg({
        type, luck, size: STEAMER.size, pet: JSON.stringify(rollPet(type, luck)), src: 'steamer',
        x: x + Math.cos(a) * STEAMER.popRadius, z: z + Math.sin(a) * STEAMER.popRadius, ox: x, oz: z,
      }, STEAMER.stayMs);
      if (id) this.steamerEggs.add(id);
    }
    if (this.steamerEggs.size) this.broadcast('steamer', { count: this.steamerEggs.size });
  }

  // Stealing a giant egg: the client sends this once E has been held beside it for
  // RULES.stealHoldMs. The egg is taken whole (nothing is hit): its pet goes into the thief's hands,
  // they get the egg's cash, and the stage's protector comes after them.
  steal(client, p, id) {
    const tree = treeById.get(id);
    const state = this.state.trees.get(id);
    if (!tree || !state || state.hp <= 0) return;
    const now = Date.now();
    if (now - (this.lastSteal.get(client.sessionId) || 0) < STEAL_GAP_MS) return;
    if (!near(p, tree.x, tree.z, stealRange(tree))) return;
    if (JSON.parse(p.carried).length >= RULES.carryCap) return; // hands full: take it home first
    this.lastSteal.set(client.sessionId, now);
    state.hp = 0;
    const k = progress.perksOf(getProfile(p.userId), now, this.serverOn(now));
    const reward = Math.round(treeReward(tree) * k.cash * friendCashMult(this.friendsHere(p)));
    this.broadcast('taken', { id, by: client.sessionId, reward });
    const profile = getProfile(p.userId);
    profile.cash += reward;
    this.fell(client.sessionId, p, tree, now, true);
  }

  // A giant egg stolen: it hatches and its pet goes to the thief. Their luck (Super Lucky, Server
  // Luck, banked Lucky Dust) and mutation chances count; they also earn snowflakes.
  fell(sessionId, p, tree, now, touched) {
    const profile = getProfile(p.userId);
    const server = this.serverOn(now);
    const k = progress.perksOf(profile, now, server);
    const respawnMs = tree.giant ? RULES.giantRespawnMs : RULES.treeRespawnMs;
    this.treeRespawn.set(tree.id, now + respawnMs);
    this.state.trees.get(tree.id).back = Math.ceil(respawnMs / 1000);
    const egg = hatchFromEggNode(tree, k.luck * progress.useLuck(profile));
    const pet = progress.maybeMutate(profile, JSON.parse(egg.pet), { storm: !!server.mutationStorm, touch: touched });
    if (server.eggSize) pet.cash *= 2;
    egg.pet = JSON.stringify(pet);
    // the pet comes out of the egg straight into the thief's hands, and that stage's protector
    // comes after them at once (if their hands were somehow full it lands beside the egg)
    const carried = JSON.parse(p.carried);
    if (touched && carried.length < RULES.carryCap) {
      carried.push({ type: egg.type, luck: egg.luck, size: egg.size || 1, pet: egg.pet, fx: egg.x, fz: egg.z, tree: tree.id }); // tree: its spot on the stage
      p.carried = JSON.stringify(carried);
      profile.eggsStolen = (profile.eggsStolen || 0) + 1;
      reportAdd('eggs_stolen', p.userId, 1);
      this.startChase(sessionId, p, now);
    } else this.spawnGroundEgg(egg);
    profile.giantEggsStolen = (profile.giantEggsStolen ?? profile.treesChopped ?? 0) + 1;
    profile.snowflakes = (profile.snowflakes || 0) + snowflakesForHatch(ZONES.indexOf(zoneAt(tree.z))) * (this.state.weather === 'night' ? WEATHER_PERKS.snowFlakes : 1);
    p.cash = profile.cash;
    markDirty();
    this.refreshPets(p, profile);
  }

  pick(p, id) {
    const egg = this.state.eggs.get(id);
    if (!egg || !near(p, egg.x, egg.z, RANGE.pick)) return;
    const carried = JSON.parse(p.carried);
    if (carried.length >= RULES.carryCap) return;
    carried.push({ type: egg.type, luck: egg.luck, size: egg.size || 1, pet: egg.pet || '', fx: egg.x, fz: egg.z }); // fx/fz: where it was taken from
    p.carried = JSON.stringify(carried);
    this.state.eggs.delete(id);
    this.eggExpiry.delete(id);
    const profile = getProfile(p.userId);
    profile.eggsStolen = (profile.eggsStolen || 0) + 1;
    reportAdd('eggs_stolen', p.userId, 1);
    markDirty();
    this.startChase(this.sessionOf(p), p, Date.now()); // that stage's protector comes after this player
  }

  dropCarried(p) {
    const carried = JSON.parse(p.carried);
    if (!carried.length) return;
    carried.forEach(({ fx, fz, ...egg }, i) => this.spawnGroundEgg({ ...egg, x: p.x + (i ? 2.5 : -2.5), z: p.z + 2 }));
    p.carried = '[]';
  }

  // ------------------------------------------------------------------ the plot machine

  atOwnPlot(p, local, range) {
    const at = plotToWorld(PLOTS[p.plot], local.x, local.z);
    return near(p, at.x, at.z, range);
  }

  // Bringing what you carry to your own frame: a stolen pet goes straight into your pen (an old
  // plain egg, from before eggs hatched in the field, hatches there and then).
  // The box set down at a random spot in the pen: a magic ring spreads over the floor round it and it
  // grows for RULES.boxGrowMs; then its owner opens it (holding E beside it) and the dumpling comes out.
  fillPad(p) {
    // only inside your own frame's pen (not on its steps, the drop spot or anywhere else)
    if (!inPen(PLOTS[p.plot], p.x, p.z, REACH_MARGIN)) return;
    const carried = JSON.parse(p.carried);
    if (!carried.length) return;
    const profile = getProfile(p.userId);
    const now = Date.now();
    const client = this.clients.getById(this.sessionOf(p));
    while (carried.length) {
      if (profile.penBoxes.length >= RULES.penBoxes) {
        client?.send('notice', { text: 'Your frame is full! Open a grown box first.', ok: false });
        break;
      }
      const item = carried.shift();
      let pet = null;
      try { pet = item.pet ? JSON.parse(item.pet) : null; } catch { pet = null; }
      if (!pet || !PETS[pet.id]) pet = hatchResult(item.type, item.luck).pet;
      const spot = penBoxSpot([...profile.penBoxes, { lx: PLOT.eggSpot.x, lz: PLOT.eggSpot.z }]); // (clear of the frame's own egg spot)
      profile.penBoxes.push({
        id: ++profile.boxSeq, type: item.type, size: item.size || 1, pet: JSON.stringify(pet),
        zone: Number.isFinite(item.fz) ? zoneAt(item.fz)?.id || '' : '', ...spot, readyAt: now + RULES.boxGrowMs,
      });
    }
    p.carried = JSON.stringify(carried);
    if (profile.tutorial === 'basics') profile.tutorial = 'sellShop'; // first box home: on to the shop tour
    markDirty();
    this.syncBoxes(p, profile, now);
    this.refreshPets(p, profile); // (meta: the guide's new step)
  }

  // A grown box opened: the dumpling jumps out into the pen (and the reveal popup shows).
  openBox(p, id) {
    const profile = getProfile(p.userId);
    const i = profile.penBoxes.findIndex((b) => b.id === id);
    if (i < 0) return;
    const box = profile.penBoxes[i];
    const now = Date.now();
    if (now < box.readyAt) return;
    const at = plotToWorld(PLOTS[p.plot], box.lx, box.lz);
    if (!near(p, at.x, at.z, RANGE.openBox * PLOT_SCALE)) return;
    profile.penBoxes.splice(i, 1);
    let pet = null;
    try { pet = JSON.parse(box.pet); } catch { pet = null; }
    if (!pet || !PETS[pet.id]) pet = hatchResult(box.type, 1).pet;
    this.syncBoxes(p, profile, now);
    if (profile.tutorial === 'openBox') profile.tutorial = 'done'; // the guide's box opened: on to the stages
    this.givePet(this.sessionOf(p), p, pet, EGGS[box.type]?.name || 'Dumpling');
  }

  // What the frame's boxes look like to everyone (seconds left, not times: no clocks to agree on).
  syncBoxes(p, profile, now = Date.now()) {
    const json = JSON.stringify(profile.penBoxes.map((b) => ({
      id: b.id, type: b.type, zone: b.zone, lx: b.lx, lz: b.lz, size: b.size, left: Math.max(0, Math.ceil((b.readyAt - now) / 1000)),
    })));
    if (json !== p.boxes) p.boxes = json;
  }

  pullLever(client, p) {
    if (p.stage !== 'idle' || !this.atOwnPlot(p, PLOT.lever, RANGE.lever)) return;
    const pad = JSON.parse(p.pad);
    if (!pad.length) return;
    const { type, luck } = shredResult(pad);
    p.pad = '[]';
    p.eggType = type;
    p.eggLuck = luck;
    this.setStage(client.sessionId, p, 'shredding');
    const profile = getProfile(p.userId);
    profile.eggsShredded = (profile.eggsShredded || 0) + pad.length;
    markDirty();
  }

  hatch(client, p) {
    if (p.stage !== 'ready' || !this.atOwnPlot(p, PLOT.eggSpot, RANGE.hatch)) return;
    this.setStage(client.sessionId, p, 'hatching');
  }

  setStage(sessionId, p, stage) {
    p.stage = stage;
    const profile = getProfile(p.userId);
    let ms = STAGE_MS[stage];
    if (ms) this.stageEnds.set(sessionId, Date.now() + ms);
    else this.stageEnds.delete(sessionId);
    if (stage === 'growing' || stage === 'ready') this.refreshPets(p, profile); // the eggs panel's timer
  }

  advanceStage(sessionId) {
    const p = this.state.players.get(sessionId);
    if (!p) return void this.stageEnds.delete(sessionId);
    if (p.stage === 'shredding') this.setStage(sessionId, p, 'launch');
    else if (p.stage === 'launch') this.setStage(sessionId, p, 'growing');
    else if (p.stage === 'growing') this.setStage(sessionId, p, 'ready');
    else if (p.stage === 'hatching') this.finishHatch(sessionId, p);
  }

  finishHatch(sessionId, p) {
    const { pet, egg } = hatchResult(p.eggType, p.eggLuck);
    this.setStage(sessionId, p, 'idle');
    p.eggType = '';
    p.eggLuck = 1;
    this.givePet(sessionId, p, pet, egg);
  }

  // A new pet for the player's pen, with the reveal popup. The first one moves the new-player
  // guide on to the shops.
  givePet(sessionId, p, pet, egg) {
    const profile = getProfile(p.userId);
    progress.addPet(profile, pet);
    if (profile.tutorial === 'basics') profile.tutorial = 'sellShop'; // first pet: on to the shop tour
    const bonus = 0;
    markDirty();
    this.refreshPets(p, profile);
    const def = PETS[pet.id];
    this.clients.getById(sessionId)?.send('hatched', { pet: pet.id, cash: pet.cash, name: def.name, rarity: def.rarity, egg, bonus });
  }
}
