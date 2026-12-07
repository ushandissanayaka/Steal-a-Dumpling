// Owns the renderer, the scene and the main loop, and mirrors the room's state into the world.

import * as THREE from 'three';
import { avatarPfpUrl, bloxity } from '../bloxity/bloxity.js';
import { connect, reloadGame, startedFine } from '../net/connection.js';
import { ZONES as ZONES_LIST, ANIMALS, EGGS, PETS, PLOT, PLOTS, RULES, SHOPS, TREES, WORLD, formatNumber, inFrame, plotToWorld, walkSpeed, zoneAt } from '../shared/gameData.js';
import { AnimalView } from './entities/Animals.js';
import { RING_NIGHT } from './entities/Shops.js';
import { VoidStorm } from './entities/VoidStorm.js';
import { setFrameNight } from './entities/PlayerBase.js';
import { GuideArrows } from './entities/GuideArrows.js';
import { QualityManager } from './systems/QualityManager.js';
import { Sky } from './entities/Sky.js';
import { Weather } from './entities/Weather.js';
import { CurfewWall } from './entities/CurfewWall.js';
import { SPIN } from '../shared/progression.js';
import { Effects } from './entities/Effects.js';
import { GroundEggView } from './entities/Egg.js';
import { EggNodeView } from './entities/EggNodes.js';
import { InviteSpot } from './entities/InviteSpot.js';
import { LocalPlayer, RemotePlayer } from './entities/Player.js';
import { preloadAvatar } from './entities/BloxityAvatar.js';
import { loadEmotes } from '../bloxity/emotes.js';
import { prewarmPetThumbs } from './util/petArt.js';
import { AudioManager } from './audio/AudioManager.js';
import { MusicPlayer } from './audio/MusicPlayer.js';
import { buildStartingPlace } from './scenes/StartingPlace.js';
import { CameraController } from './systems/CameraController.js';
import { InputSystem } from './systems/InputSystem.js';
import { InteractionSystem } from './systems/InteractionSystem.js';
import { PhysicsWorld } from './systems/PhysicsWorld.js';
import { loadFonts } from './util/canvasText.js';

const CULL_EVERY = 0.25;      // seconds between draw-distance checks
const BASE_FOV = 62;          // the camera's vertical view angle on ordinary (wide) screens
const MIN_H_FOV = 60;         // at least this much fits across, even on an upright phone
const MAX_FOV = 92;
const SHAKE_SECONDS = 0.35;
const SHARP_MIN = 1.25; // the least sharpness on high-DPI screens, whatever the quality tier
const TIP_SECONDS = 5; // how long each new-player tip stays at the bottom of the screen
const SHATTER_FREEZE = RULES.caughtMs / 1000; // seconds a caught player lies knocked down (can't move) before getting up
const PETS_SHOWN_FRAMES = 2; // the pets of only this many frames (the nearest ones) are drawn
const WARM_EVERY = 6; // seconds between background shader warm-ups (for things added to the world since)
const CLICK_MOVE_LIMIT = 6;
const NEAR_ANIM = 90; // within this distance of the player, everything animates every frame (smooth, on any tier)
const SHADOW_RANGE = 170;
const SUN_OFFSET = new THREE.Vector3(175, 425, 225);
const AVATAR_HIP = 2.6;
const CAMERA_TRUNK_MARGIN = 0.8;
const FRAME_DUST_CLEAR = 40; // magic dust keeps this far (world units) from every frame (its steps included)
const SPARKLE_STEP = 3.5; // a puff of magic sparkles every this many units run
const _sparkleAt = new THREE.Vector3();
// A light mist in the distance, always: far-away things soften into it, and as you walk closer they
// come out of it clear (nothing pops in or vanishes, and things right by the player are never misted).
// How far the mist starts depends on the device (quality tier); a lower frame rate or a worse ping
// pulls it in closer (so less is drawn and the game keeps running smoothly) and it eases back out
// again when they get better. It moves slowly, so it never jumps.
// near = where the mist starts, far = where it is complete (and beyond which nothing is drawn).
const FOG_COLOR = new THREE.Color('#cfe4f7'); // a pale sky blue, the same as the sky's horizon
const STORM_FOG = new THREE.Color('#7a8290');  // the grey mist of a rain storm
const SNOW_FOG = new THREE.Color('#9aa6b4');   // the cold grey-blue mist of a snowy day
const NIGHT_FOG = new THREE.Color('#1b2350');  // the deep blue of night
const NIGHT_GLOOM = 0.9;   // how dark night is (1 = as dark as it gets)
const VOID_FOG = new THREE.Color('#2c1d40');   // the final stage: a dark purple haze under the storm clouds
const VOID_ZONE = null;                         // (no stage has the dark purple storm any more)
const SKY_ZONE = 'snow';                       // stage 4's id (Sky Storm): always raining, thunder every 3 s
const SKY_CLOUD_Y = 140;                       // where its bolts come down from (under the storm cloud)
const VOID_APPROACH = 500;                     // the purple storm sky starts this far before the final stage
const VOID_BOLT_EVERY = [2.2, 5.5];            // seconds between lightning strikes there (random in this range)
const SNOW_GLOOM = 0.85;   // snow clouds are nearly as dark as a rain storm's
const GLOOM_DARK = 0.34;   // how dark the screen gets under the full storm clouds
const _fog = new THREE.Color();
const FOG = {
  low: { near: 160, far: 520 },
  medium: { near: 280, far: 850 },
  high: { near: 500, far: 1400 },
  ultra: { near: 650, far: 1800 },
};
const FOG_MIN_FAR = 260;       // however bad things get, at least this far is always visible
const FOG_NEAR_KEEP = 90;      // and the mist never starts nearer than this to the camera
const FOG_EASE = 0.6;          // how fast the mist moves to a new distance (slow, so it never jumps)
const CULL_MARGIN = 1.04;      // things are hidden only once they're fully inside the mist
// Live adjustment on top of the tier, from the measured frame rate and ping:
const FOG_FPS = { good: 55, bad: 30, min: 0.55 };   // at 55+ FPS no mist change; at 30 FPS 55% of the distance
const FOG_PING = { good: 110, bad: 320, min: 0.5 }; // at 110 ms or less no change; at 320 ms half the distance
const lerpFactor = (value, good, bad, min) => {
  const k = Math.max(0, Math.min(1, (value - good) / (bad - good)));
  return 1 - k * (1 - min);
};

function safeParse(json) {
  try { return JSON.parse(json); } catch { return {}; }
}

export class Game {
  constructor(container, store) {
    this.container = container;
    this.store = store;
    this.clock = new THREE.Clock();
    this.time = 0;
    this.sendTimer = 0;
    this.lastSent = '';
    this.remotes = new Map();
    this.groundEggs = new Map();
    this.animals = new Map();
    this.eggsSynced = false;
    this.zoneId = null;
    this.lastSpeed = null;
    this.sendInterval = 0.1;
    this.cullTimer = 0;
    this.shakeLeft = 0;
    this.me = null;
    this.running = false;
    this.focus = new THREE.Vector3();
  }

  // One loading stage: tells Boxity and our loading page, then lets the browser draw the bar before
  // the next (possibly heavy) stage runs.
  async loadingStep(text, progress) {
    bloxity.loadingStep(text);
    this.store.set({ loading: { text, progress } });
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }

  async start() {
    // sound: starts on the player's first touch / key (browsers block it before that), even while loading
    this.audio = new AudioManager();
    this.music = new MusicPlayer(this.audio);
    this.audio.onStart = () => this.music.start();
    bloxity.loadingStart(); // Bloxity shows its loading page until loadingEnd
    bloxity.adScreen('lobby'); // banners only while loading
    await this.loadingStep('Loading fonts', 0.08);
    await loadFonts();
    this.setupRenderer();

    await this.loadingStep('Building the world', 0.22);
    this.physics = new PhysicsWorld();
    this.effects = new Effects(this.scene);
    this.world = buildStartingPlace(this.scene, this.physics, this.effects);
    this.curfewWall = new CurfewWall(this.scene, this.physics); // closes the track before day / night changes
    this.guideArrows = new GuideArrows(this.scene);
    this.voidStorm = new VoidStorm(this.scene); // lightning in the final stage
    this.skyStorm = new VoidStorm(this.scene, { outer: '#9ec8ff', core: '#ffffff', glow: '#d8ecff' }); // and in the sky stage
    this.inviteSpot = new InviteSpot(this.scene, SHOPS.invite.x, SHOPS.invite.z);
    this.sky = new Sky();
    this.scene.add(this.sky.mesh);
    // snow or a rain storm, every 5 minutes (the server says which)
    this.weather = new Weather(this.scene, 'high');
    this.weather.onThunder = (delay, loud) => {
      this.audio.thunder(delay, loud);
      if (this.inSkyStorm) this.skyStrike(); // in the sky stage each thunder comes with a bolt you can see
    };
    // the storm's darkness and the lightning's white flash, laid over the whole picture (most of the
    // world is unlit, so dimming the lights alone would not darken it)
    this.stormTint = document.createElement('div');
    this.stormTint.className = 'storm-tint';
    this.container.appendChild(this.stormTint);

    await this.loadingStep('Loading your avatar', 0.62);
    await preloadAvatar();

    await this.loadingStep('Joining a server', 0.75);
    this.room = await connect({
      token: bloxity.token(),
      guestKey: bloxity.guestKey(),
      guestName: bloxity.displayName(),
      avatar: bloxity.equipped,
      props: bloxity.proportions,
    });
    // listen for the first state straight away: on a slow device it can arrive while the loading
    // page is still redrawing, and waiting only after that would wait forever
    const firstState = new Promise((resolve) => {
      if (this.room.state?.players?.get?.(this.room.sessionId)) return resolve();
      this.room.onStateChange.once(resolve);
    });
    await this.loadingStep('Getting ready', 0.92);
    await firstState;
    bloxity.updateRoom(this.room.roomId);

    this.me = this.room.state.players.get(this.room.sessionId);
    this.player = new LocalPlayer({
      name: bloxity.displayName(),
      equipped: bloxity.equipped,
      proportions: bloxity.proportions,
      skinUrl: bloxity.skinTextureUrl(),
      x: this.me.x,
      z: this.me.z,
    });
    this.scene.add(this.player.root, this.player.trail.mesh);

    this.setupInput();
    this.listen();
    this.setupQuality();
    this.setupPlatform();
    this.showMyBase();
    this.room.send('offlineCheck'); // "you earned while away" popup, once we are listening
    // tips for a new player, one after the other at the bottom of the screen (each shown only once)
    this.tip('start', 'Walk to the track and hold E beside a giant dumpling to steal it!');
    this.tip('treadmill', 'Stand on your treadmill to get faster and reach new stages.');
    await this.loadingStep('Preparing the world', 0.96);
    // my avatar (and its clothes) first, so its shaders are made ready too (at most a few seconds)
    await Promise.race([this.player.avatar.ready, new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
    this.prewarm();

    this.running = true;
    setTimeout(() => this.warmShaders(), 500); // things that finished loading during the warm-up (the avatar)
    this.store.set({ loading: { text: 'Ready!', progress: 1 } });
    bloxity.loadingEnd();
    bloxity.adScreen('gameplay'); // playing: no banners from here on
    bloxity.gameplayStart();
    this.store.set({ phase: 'playing' });
    startedFine();
    // pet pictures for the popups, drawn in idle moments (on Low quality only when a popup needs them)
    if (this.quality?.tier !== 'low') prewarmPetThumbs(Object.keys(PETS));
    if (import.meta.env.DEV) window.__game = this;
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // Gets the GPU ready for everything in the world while the loading page still shows: every shader
  // compiled and every model and texture sent to the graphics card now. Otherwise each is done the
  // first time it comes into view, and walking somewhere new froze the game for a moment (up to a
  // tenth of a second). Everything is drawn once into a 1x1 picture, hidden and off-screen things
  // included, then put back as it was.
  prewarm() {
    try {
      this.syncAnimals();     // the guards and eggs that already exist, so they are warmed up too
      this.syncGroundEggs();
      this.syncPlayers();
      const changed = [];
      this.scene.traverse((o) => {
        if (!o.visible) { changed.push([o, 'visible', false]); o.visible = true; }
        if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.frustumCulled) { changed.push([o, 'frustumCulled', true]); o.frustumCulled = false; }
      });
      // twice: with the sun's shadows on and off. Quality tiers switch shadows on and off, and each
      // way needs its own version of every shader; with both ready, changing tier never freezes.
      const target = new THREE.WebGLRenderTarget(1, 1);
      const shadows = this.sun.castShadow;
      for (const on of [shadows, !shadows]) {
        this.sun.castShadow = on;
        // compiled for the SCREEN (not the 1x1 target, whose colour space would give other shaders)
        this.renderer.setRenderTarget(null);
        this.renderer.compile(this.scene, this.camera);
        this.renderer.setRenderTarget(target);
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
      }
      this.sun.castShadow = shadows;
      this.renderer.setRenderTarget(null);
      target.dispose();
      for (const [o, key, value] of changed) o[key] = value;
      this.cullTimer = CULL_EVERY; // re-check what is in view on the first frame
    } catch (err) {
      console.warn('[game] prewarm skipped', err);
    }
  }

  // Compiles, in the background, the shaders for everything in the world (hidden and off-screen things
  // too) as they are now: with and without the sun's shadows. The graphics card compiles them in
  // parallel (compileAsync), so the game keeps running smoothly meanwhile and nothing has to be
  // compiled later, the moment it first comes into view. Run after a quality tier change (which
  // needs new versions of some shaders) and now and then for things added since (new eggs, pets,
  // other players' frames).
  warmShaders() {
    if (this.warming || !this.renderer.compileAsync) return;
    const changed = [];
    this.scene.traverse((o) => { if (!o.visible) { changed.push(o); o.visible = true; } });
    const shadows = this.sun.castShadow;
    const jobs = [];
    try {
      for (const on of [shadows, !shadows]) {
        this.sun.castShadow = on;
        jobs.push(this.renderer.compileAsync(this.scene, this.camera)); // the program list is made now; compiling goes on in the background
      }
    } catch (err) {
      console.warn('[game] shader warm-up skipped', err);
    }
    this.sun.castShadow = shadows;
    for (const o of changed) o.visible = false;
    this.warming = true;
    // (three.js never settles a warm-up if a material in it is disposed meanwhile - a chaser going
    // home, a label redrawn - so after a while the next warm-up is allowed anyway)
    const done = () => { this.warming = false; };
    Promise.race([Promise.allSettled(jobs), new Promise((r) => setTimeout(r, 8000))]).then(done);
  }

  setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = FOG_COLOR.clone(); // fallback behind the sky dome, never black
    // The mist and draw distance follow the quality tier and the connection (see updateFogTarget).
    this.scene.fog = new THREE.Fog(FOG_COLOR, FOG.ultra.near, FOG.ultra.far);
    this.fogTarget = { near: FOG.ultra.near, far: FOG.ultra.far };
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.5, 6000);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#b8d8a0', 1.7);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff4e0', 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -SHADOW_RANGE;
    c.right = SHADOW_RANGE;
    c.top = SHADOW_RANGE;
    c.bottom = -SHADOW_RANGE;
    c.near = 1;
    c.far = 1000;
    this.sun.shadow.bias = -0.001;
    this.sun.shadow.normalBias = 0.4;
    this.scene.add(this.sun, this.sun.target);

    // Any change of size (window, rotation, Bloxity's frame, browser zoom, another monitor) is
    // handled once per frame at most: dragging a window edge fires dozens of events, and rebuilding
    // the picture for each of them made the game stutter.
    this.onResize = () => {
      if (this.resizeQueued) return;
      this.resizeQueued = true;
      requestAnimationFrame(() => { this.resizeQueued = false; this.updateResolution(); });
    };
    window.addEventListener('resize', this.onResize);
    this.resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(this.onResize) : null;
    this.resizeObserver?.observe(this.container);
    this.watchSharpness();
    this.updateResolution();
  }

  // How many pixels the game draws, from the screen's size, its sharpness (devicePixelRatio, which
  // browser zoom and moving to another monitor change) and the quality tier:
  //   never blurry: never fewer pixels than the screen really has (1 per CSS pixel, or the screen's
  //                 own pixels when zoomed out);
  //   never laggy:  on sharp screens the extra sharpness stops at the tier's pixel budget, so a big
  //                 (or fullscreen 4K) window does not suddenly cost twice as much to draw.
  updateResolution() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    const dpr = window.devicePixelRatio || 1;
    const q = this.q;
    const wanted = Math.min(dpr, q ? q.pixelRatio : 1, Math.sqrt((q?.maxPixels || Infinity) / (w * h)));
    // never blurry, on any tier and connection: at least the screen's own pixels, and on sharp (high-DPI)
    // phone and laptop screens at least SHARP_MIN of them, so the player and what is round them stay crisp
    const ratio = Math.round(Math.max(wanted, Math.min(SHARP_MIN, dpr)) * 100) / 100;
    if (w === this.viewW && h === this.viewH && ratio === this.renderer.getPixelRatio()) return;
    this.viewW = w;
    this.viewH = h;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // on tall (upright phone) screens the view would be very narrow: widen it so at least
    // MIN_H_FOV degrees fit across, whatever the shape of the screen
    const wide = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(MIN_H_FOV) / 2) / this.camera.aspect);
    this.camera.fov = Math.min(MAX_FOV, Math.max(BASE_FOV, THREE.MathUtils.radToDeg(wide)));
    this.camera.updateProjectionMatrix();
    this.quality?.settle(); // the frame that rebuilt the picture is not a sign of a slow device
  }

  // devicePixelRatio has no event of its own: a media query for the current value tells when it changes.
  watchSharpness() {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const changed = () => { this.sharpnessOff?.(); this.onResize(); this.watchSharpness(); };
    mq.addEventListener?.('change', changed);
    this.sharpnessOff = () => mq.removeEventListener?.('change', changed);
  }

  setupInput() {
    this.input = new InputSystem();
    this.camController = new CameraController(this.camera, this.renderer.domElement);
    this.camController.focus.copy(this.player.body.pos);
    this.interaction = new InteractionSystem(this);

    this.input.onKey((code) => {
      if (code === 'KeyE') this.interaction.interact();
      else if (code === 'KeyQ') this.interaction.dropEggs();
      else if (code === 'Escape') {
        // close what is open; with nothing open, Escape opens Boxity's menu (the game draws no menu of its own)
        const ui = this.store.get();
        if (ui.giftFor) this.store.set({ giftFor: null });
        else if (ui.popup || ui.opened || ui.shop) this.store.set({ shop: false, popup: null, opened: null });
        else bloxity.showMenu();
      }
    });

    const dom = this.renderer.domElement;
    let press = null;
    this.onPointerDown = (e) => {
      press = e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    };
    this.onPointerUp = (e) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < CLICK_MOVE_LIMIT) {
        const mine = this.world.plots[this.me?.plot];
        if (this.clickedMesh(e, mine?.boards?.treadmill)) this.room.send('buy', { kind: 'treadmill' }); // my Upgrade Treadmill board
        else if (this.clickedMesh(e, mine?.boards?.frame)) this.room.send('buy', { kind: 'frame' }); // my Upgrade Frame board
      }
      press = null;
    };
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);

    this.unsubscribeSettings = bloxity.onSettings((s) => {
      this.camController.sensitivity = Number(s.camera_sensitivity) || 1;
      this.audio.setVolumes(s); // master / music volume (and the profile card's speaker)
      this.quality?.setCap(s.graphics_quality);
    });
  }

  listen() {
    // someone stole a giant egg off its stage: it cracks open and its pet comes out into their hands
    this.room.onMessage('taken', ({ id, by, reward }) => {
      const view = this.world.trees.get(id);
      if (!view) return;
      const far = Math.hypot(this.player.body.pos.x - view.tree.x, this.player.body.pos.z - view.tree.z);
      const level = 1 - far / 140; // quieter the further away it is
      this.audio.timber(level);
      clearTimeout(this.hatchOutTimer);
      this.hatchOutTimer = setTimeout(() => this.audio.hatchOut(level), 450);
      const { x, z, scale } = view.tree;
      const top = view.topHeight;
      const shellColor = EGGS[view.type]?.color || '#fff1dc';
      this.effects.burst(new THREE.Vector3(x, top * 0.4, z), shellColor, 30, 22);
      this.effects.burst(new THREE.Vector3(x, top * 0.5, z), '#ffffff', 18, 18);
      this.effects.magicDust(new THREE.Vector3(x, 4 * scale, z), 36, 5 * scale, 12);
      this.effects.floatText('STOLEN!', new THREE.Vector3(x, top + 2, z), '#ffd21f', 2.2);
      if (by === this.room.sessionId) {
        this.interaction.markDone('steal'); // the guide's first step is done
        if (reward) this.effects.floatText(`+${formatNumber(reward)}`, new THREE.Vector3(x, 10 * scale, z), '#7dff3f', 1.6);
      }
      const d = this.player.body.pos.distanceTo(new THREE.Vector3(x, 0, z));
      if (d < 60) this.shake(0.5 * (1 - d / 60));
    });
    this.room.onMessage('stolen', ({ animal, from, x, z }) => {
      this.effects.burst(new THREE.Vector3(x, 4, z), '#fff3b0', 18, 16);
      // the protector whacked them: they fall flat and get up again 3 seconds later
      if (from !== this.room.sessionId) {
        const remote = this.remotes.get(from);
        if (remote?.root.visible) remote.knockDown(SHATTER_FREEZE);
        return;
      }
      // caught: I burst into pieces and pop back together on the very spot (not thrown anywhere);
      // the pet flies back to where I took it from
      // whacked by the protector: thrown back, flat on the ground for 3 seconds, then up again right there
      const guard = this.chaser?.root?.position;
      if (guard) this.player.knock(guard.x, guard.z);
      this.audio.shatter();
      this.player.knockDown(SHATTER_FREEZE);
      this.player.knockback = SHATTER_FREEZE;
      this.shake(0.8);
      this.toast('Caught! The dumpling went back to its box!', '#ff5a5a');
    });
    // the egg protector chasing ME (only I am told about it; nobody else sees it chase me)
    this.room.onMessage('chaser', (m) => this.onChaser(m));
    // the two leaderboards on the front wall (the server sends them when they change)
    this.room.onMessage('leaders', ({ income = [], stolen = [] }) => {
      const me = this.me?.name || '';
      const [cash, eggs] = this.world.leaderBoards || [];
      cash?.draw(income.map((r) => ({ name: r.name, value: `${formatNumber(r.value)}/s` })), me);
      eggs?.draw(stolen.map((r) => ({ name: r.name, value: formatNumber(r.value) })), me);
    });
    this.room.onMessage('bought', ({ name }) => { this.toast(`You got the ${name}!`, '#7dff3f'); this.audio.coins(); });
    // shop / pets / index / rebirth results
    this.room.onMessage('notice', ({ text, ok }) => {
      this.toast(text, ok ? '#7dff3f' : '#ff5a5a');
      if (ok) this.audio.coin(); else this.audio.error();
    });
    // the Lucky Wheel: everyone sees it turn; the one who spun gets the prize shown when it stops
    this.room.onMessage('curfewHome', ({ x, z }) => {
      this.player.freeze(2);
      setTimeout(() => {
        this.sendHome({ x, z });
        this.player.freeze(1.1); // still standing still for the rest of the two seconds
      }, 900);
    });
    this.room.onMessage('wheelSpin', ({ index }) => this.world.wheel?.spin(index));
    this.room.onMessage('spun', ({ index, prize }) => {
      this.store.set({ spinResult: { index, prize, at: performance.now() } });
      clearTimeout(this.spinTimer);
      this.spinTimer = setTimeout(() => {
        this.toast(prize, '#ffd21f');
        this.audio.coin(true);
        const p = this.player.body.pos;
        this.effects.magicDust(new THREE.Vector3(p.x, p.y + 4, p.z), 30, 4, 10);
      }, SPIN.spinMs);
    });
    // the Dumpling Steamer's lid pops: a fresh batch is out
    this.room.onMessage('steamer', ({ count }) => {
      this.world.steamer?.burst();
      const p = this.player.body.pos;
      const d = Math.hypot(p.x - SHOPS.steamer.x, p.z - SHOPS.steamer.z);
      if (d < 700) this.toast(`${count} fresh dumplings at the Dumpling Steamer!`, '#ffd8a8');
      if (d < 200) this.audio.pop();
    });
    this.room.onMessage('opened', ({ pets }) => this.store.set({ opened: { pets, at: performance.now() } }));
    this.room.onMessage('offline', (info) => this.store.set({ offline: info }));
    this.room.onMessage('gift', ({ amount }) => {
      this.audio.coin(true);
      const p = this.player.body.pos;
      this.effects.floatText(`+$${formatNumber(amount)}`, new THREE.Vector3(p.x, p.y + 8, p.z), '#7dff3f', 1.8);
      this.effects.magicDust(new THREE.Vector3(p.x, p.y + 4, p.z), 30, 4, 10);
    });
    this.room.onMessage('hatched', (result) => {
      this.interaction.markDone('hatch');
      this.audio.hatch();
      this.store.set({ reveal: { ...result, at: performance.now() } });
      if (result.bonus > 0) {
        clearTimeout(this.bonusTimer);
        this.bonusTimer = setTimeout(() => this.toast(`+${formatNumber(result.bonus)} Starter Cash!`, '#7dff3f'), 3300);
      }
      clearTimeout(this.revealTimer);
      this.revealTimer = setTimeout(() => this.store.set({ reveal: null }), 3200);
    });
    this.room.onLeave(() => {
      if (this.disposed) return; // we left on purpose
      this.connectionLost();
    });
  }

  // The connection dropped (bad signal, the phone slept, the server restarted...). No dead end: the
  // loading page comes back (ours and Bloxity's), we wait for the internet if it is gone, then load
  // the game again in the same room. Progress is kept on the server, eggs in progress included.
  connectionLost() {
    if (this.reconnecting) return;
    this.reconnecting = true;
    this.running = false;
    this.renderer.setAnimationLoop(null);
    this.music?.stop();
    const roomId = this.room?.roomId;
    const step = (text, progress) => {
      bloxity.loadingStep(text);
      this.store.set({ phase: 'reconnecting', loading: { text, progress } });
    };
    bloxity.gameplayEnd();
    bloxity.loadingStart();
    step('Connection lost. Reconnecting', 0.1);
    const go = () => {
      if (!navigator.onLine) { step('Waiting for the internet', 0.1); return; }
      window.removeEventListener('online', go);
      clearInterval(this.onlineTimer);
      step('Reconnecting', 0.4);
      setTimeout(() => reloadGame(roomId), 900);
    };
    window.addEventListener('online', go);
    this.onlineTimer = setInterval(go, 2000);
    go();
  }

  // A guard (the mammoth) slammed its trunk on the ground: the ground shakes for everyone near, a
  // ring of dust and rocks bursts out of the spot and a deep boom rolls out (quieter further away).
  onGuardSlam(x, z) {
    const far = Math.hypot(this.player.body.pos.x - x, this.player.body.pos.z - z);
    const near = Math.max(0, 1 - far / 220);
    if (near <= 0) return;
    this.audio.stomp(near);
    // the ground shakes on every device (moving the camera a little costs nothing)
    this.shakeLeft = SHAKE_SECONDS * 1.6;
    this.shakeStrength = 1.6 * near;
    const at = new THREE.Vector3(x, 1, z);
    this.effects.burst(at, '#6a5a4a', 34, 26);
    this.effects.burst(at, '#3a3a40', 22, 20);
    this.effects.burst(at, '#ff8a3a', 10, 16); // embers kicked up off the lava ground
  }

  setupQuality() {
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || '') : '';
    this.quality = new QualityManager({
      gpu,
      onTier: (tier, q) => this.applyQuality(tier, q),
      onNetwork: (grade, n) => {
        this.sendInterval = n.sendInterval;
        RemotePlayer.smoothing = n.smoothing;
        AnimalView.smoothing = n.smoothing - 2;
        this.network = grade;
        this.applyShadowLevel();
        this.updateFogTarget();
        this.effects.setMagicLevel(this.tier, grade);
      },
    });
    this.quality.setCap(bloxity.settings.graphics_quality);
    this.quality.start();
    this.room.onMessage('pong', ({ t }) => { if (typeof t === 'number') this.quality.pong(t); });
  }

  // Shadows follow the device AND the connection: a smooth device on a good connection gets full
  // shadows (High, Ultra), a middling one light shadows (Medium, or a fair connection makes them
  // lighter still), and a weak device or a poor connection none at all. Changing how dark they are
  // costs nothing (a uniform); switching them on or off uses shaders made ready in advance (warmShaders).
  applyShadowLevel() {
    const q = this.q;
    if (!q || !this.sun) return;
    // Shadows are never switched off for real: that makes every material pick another shader, a
    // visible hitch. "Off" is a shadow of strength 0 whose map is no longer drawn (the shadow pass,
    // the expensive part, stops); "on" draws it again.
    const weak = this.network === 'poor' || this.network === 'unstable';
    const on = q.shadows && !weak;
    this.shadowsOn = on;
    this.sun.castShadow = true;
    this.sun.shadow.intensity = on ? (q.shadowStrength ?? 1) * (this.network === 'fair' ? 0.7 : 1) : 0;
    this.renderer.shadowMap.autoUpdate = on && (q.shadowEvery ?? 1) <= 1;
    this.renderer.shadowMap.needsUpdate = on;
  }

  // Turns the heavy things up or down for the chosen tier.
  applyQuality(tier, q) {
    this.q = q;
    this.updateResolution(); // sharpness for this tier (never blurry, see updateResolution)
    const sun = this.sun;
    this.applyShadowLevel();
    if (q.shadows) {
      if (sun.shadow.mapSize.x !== q.shadowSize) {
        sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      const c = sun.shadow.camera;
      c.left = c.bottom = -q.shadowRange;
      c.right = c.top = q.shadowRange;
      c.updateProjectionMatrix();
    }
    // (shadows: redrawn every frame, every 2nd frame on Medium, or not at all when off - applyShadowLevel)
    // the extras weaker devices skip
    GroundEggView.sparkles = q.sparkles;
    EggNodeView.sparkles = q.sparkles;
    RemotePlayer.trails = q.otherTrails;
    this.weather?.setTier(this.quality.tier); // less snow and rain on weaker devices
    this.effects.particles = q.particles;
    this.world.smoke.mesh.visible = q.smoke;
    // the camera sees the whole world: the mist and cull decide what is drawn, so there is never a hard edge
    this.camera.far = 6000;
    this.camera.updateProjectionMatrix();
    const changedTier = this.tier && this.tier !== tier;
    this.tier = tier;
    if (changedTier) setTimeout(() => this.warmShaders(), 0); // the new tier's shaders, before they are needed
    this.updateFogTarget();
    this.effects.setMagicLevel(tier, this.network);
    this.cullTimer = CULL_EVERY; // re-check what is in view now
    this.store.set({ perf: { ...this.store.get().perf, tier: q.label } });
  }

  // How far you see. High/Ultra with a smooth frame rate and a good ping: no mist at all. When the
  // FPS drops or the ping rises, the mist comes in (the worse, the closer); Low and Medium (a weak
  // device or a bad connection) always have some. Re-checked every second (publishPerf) and
  // whenever the tier or connection grade changes.
  updateFogTarget() {
    const q = this.quality;
    const fps = q ? lerpFactor(-q.fps, -FOG_FPS.good, -FOG_FPS.bad, FOG_FPS.min) : 1; // lower FPS -> closer mist
    const ping = q?.ping == null ? 1 : lerpFactor(q.ping, FOG_PING.good, FOG_PING.bad, FOG_PING.min);
    const net = this.network === 'unstable' ? 0.6 : this.network === 'poor' ? 0.65 : 1; // a poor connection grade pulls it in too
    const k = Math.min(fps, ping, net);              // whichever is worst decides
    const base = FOG[this.tier] || FOG.medium;
    const far = Math.max(FOG_MIN_FAR, base.far * k);
    // a wide soft band between near and far, so things fade in gradually
    this.fogTarget = { near: Math.max(FOG_NEAR_KEEP, Math.min(base.near * k, far * 0.4)), far };
  }

  // The mist eases towards its target distance. The sky's horizon gets a matching haze: faint when
  // the mist is far away, a little stronger when it has come in close.
  updateFog(dt) {
    const fog = this.scene.fog;
    const t = Math.min(1, dt * FOG_EASE);
    fog.near += (this.fogTarget.near - fog.near) * t;
    fog.far += (this.fogTarget.far - fog.far) * t;
    const close = 1 - (fog.far - FOG_MIN_FAR) / (FOG.ultra.far - FOG_MIN_FAR);
    // Rain and snow both bring dark clouds over the sky, turn the mist grey and dim the light (so the
    // lamps' glow shows); snow a little less than a rain storm. Lightning lights everything up for a moment.
    const rain = this.weather?.rainK || 0;
    // the final stage is always under its own dark purple storm
    // it builds up as you come near: from VOID_APPROACH before the stage's start the sky turns
    // purple bit by bit, so the storm over the final stage blends into the sky with no hard line
    const voidZone = this.voidZone ??= ZONES_LIST.find((z) => z.id === VOID_ZONE);
    const ahead = voidZone ? this.player.body.pos.z - voidZone.maxZ : Infinity; // > 0: still before the final stage
    const inVoid = ahead <= 0 ? 1 : Math.max(0, 1 - ahead / VOID_APPROACH) ** 1.5;
    this.voidK = (this.voidK || 0) + (inVoid - (this.voidK || 0)) * Math.min(1, dt * 0.9);
    const voidK = this.voidK;
    const night = this.room.state.weather === 'night' ? 1 : 0;
    this.nightK = (this.nightK || 0) + (night - (this.nightK || 0)) * Math.min(1, dt * 0.6); // dusk and dawn take a few seconds
    const nightK = this.nightK;
    const weatherGloom = Math.max(rain, (this.weather?.snowK || 0) * SNOW_GLOOM, nightK * NIGHT_GLOOM);
    const gloom = Math.max(weatherGloom, voidK * 0.95);
    this.voidFlash = Math.max(0, (this.voidFlash || 0) - dt * 3);
    const flash = Math.max(this.weather?.flash || 0, this.voidFlash);
    _fog.copy(FOG_COLOR).lerp(nightK * NIGHT_GLOOM >= weatherGloom - 0.001 ? NIGHT_FOG : rain >= weatherGloom ? STORM_FOG : SNOW_FOG, weatherGloom).lerp(VOID_FOG, voidK);
    fog.color.copy(_fog);
    this.scene.background.copy(_fog);
    this.sky.setFog(_fog, Math.max(0.25, Math.min(0.85, 0.25 + close * 0.6)) + gloom * 0.1);
    this.sky.setStorm(weatherGloom * (1 - voidK), flash);
    this.sky.setVoid(voidK);
    this.hemi.intensity = 1.7 * (1 - 0.32 * gloom) * (1 - 0.45 * nightK) + flash * 1.6; // night is darker still
    this.sun.intensity = 2.5 * (1 - 0.55 * gloom) * (1 - 0.7 * nightK) + flash * 0.8;
    const dark = GLOOM_DARK * gloom * (1 - flash); // darker, but you can still see well
    // the darkness leaves a lit circle round the player, so what is near you is always easy to see
    // (a CSS gradient: costs nothing, on every device)
    const d = dark.toFixed(3), edge = (dark * 0.25).toFixed(3);
    const tint = flash > 0.02 ? `rgba(235, 240, 255, ${(flash * 0.45).toFixed(3)})`
      : dark < 0.005 ? 'transparent'
      : `radial-gradient(ellipse 46% 52% at 50% 60%, rgba(12, 16, 30, ${edge}) 0%, rgba(12, 16, 30, ${edge}) 35%, rgba(12, 16, 30, ${d}) 100%)`;
    if (tint !== this.tintNow) { this.tintNow = tint; this.stormTint.style.background = tint; }
  }

  // Hides trees, animals and other players beyond the draw distance (checked a few times a second).
  cull(dt) {
    this.cullTimer += dt;
    if (this.cullTimer < CULL_EVERY) return;
    this.cullTimer = 0;
    // only things fully inside the mist are skipped, so nothing pops in or out of sight
    const far = Math.max(this.scene.fog.far, this.fogTarget.far) * CULL_MARGIN;
    const p = this.player.body.pos;
    const near = (x, z, margin = 0) => Math.hypot(x - p.x, z - p.z) < far + margin;
    for (const tree of this.world.trees.values()) tree.group.visible = near(tree.tree.x, tree.tree.z, 30 * tree.tree.scale);
    for (const [id, animal] of this.animals) {
      animal.visible = near(animal.target.x, animal.target.z, 20) && id !== this.chaserGuard;
      animal.root.visible = animal.visible;
    }
    for (const remote of this.remotes.values()) remote.root.visible = near(remote.target.x, remote.target.z, 40);
    this.showNearestPets(p);
    for (const egg of this.groundEggs.values()) egg.group.visible = near(egg.x, egg.z, 10);
    // world chunks (ground, walls, decor) further along the road than that are not drawn
    for (const chunk of this.world.chunks) {
      const c = chunk.userData.chunk;
      if (c) chunk.visible = Math.abs(c.z - p.z) - c.half < far + 80;
    }
  }

  // Snow and rain make it dark: the lamps light up, the glowing rings round the shops and the frames'
  // white edges shine, and magic dust drifts round the player. How much of it depends on the quality
  // tier (QUALITY[tier].night), which follows the device's frame rate and the connection, so it never
  // makes the game lag; Effects also caps the dust by the tier and the connection.
  nightGlow(dt) {
    const lit = this.lampsLit || 0;
    const night = this.q?.night || { rings: 0.6, halo: 0.4, lines: false, dustEvery: 0 };
    RING_NIGHT.value = lit * night.rings;
    setFrameNight(lit, night.lines);
    if (!night.dustEvery || lit < 0.3) return;
    this.dustT = (this.dustT || 0) + dt;
    if (this.dustT < night.dustEvery) return;
    this.dustT = 0;
    // a puff somewhere round the player (in front more often, where the camera looks)
    const p = this.player.body.pos;
    const a = this.camController.yaw + Math.PI + (Math.random() - 0.5) * 2.6;
    const r = 8 + Math.random() * 34;
    _sparkleAt.set(p.x + Math.sin(a) * r, p.y + 1 + Math.random() * 5, p.z + Math.cos(a) * r);
    // never on or round the frames (their stages stay clear)
    if (PLOTS.some((plot) => inFrame(plot, _sparkleAt.x, _sparkleAt.z, FRAME_DUST_CLEAR))) return;
    this.effects.magicDust(_sparkleAt, 10, 5, 6);
  }

  // Multiplayer: every frame can be full of pets. Only the frames nearest the player (the two
  // closest, wherever you walk) draw and move their pets; the others show theirs once you come near.
  // Saves drawing and animating a lot of animals nobody is looking at.
  showNearestPets(p) {
    const plots = this.world.plots;
    const centres = this.plotCentres ??= plots.map((plot) => plotToWorld(plot.plot, (PLOT.penMinX + PLOT.penMaxX) / 2, 0));
    const order = plots.map((_, i) => i).sort((a, b) => Math.hypot(centres[a].x - p.x, centres[a].z - p.z) - Math.hypot(centres[b].x - p.x, centres[b].z - p.z));
    const shown = new Set(order.slice(0, PETS_SHOWN_FRAMES));
    plots.forEach((plot, i) => plot.pens.setShown(shown.has(i)));
  }

  // Lightning in the final stage: every few seconds a bolt strikes somewhere ahead of the player,
  // the sky flashes purple and thunder rolls in after it (later and quieter the further away).
  voidLightning(dt) {
    this.voidStorm.update(dt);
    if ((this.voidK || 0) < 0.6 || zoneAt(this.player.body.pos.z)?.id !== VOID_ZONE) { this.voidBoltIn = 1.5; return; }
    this.voidBoltIn = (this.voidBoltIn ?? 1.5) - dt;
    if (this.voidBoltIn > 0) return;
    this.voidBoltIn = VOID_BOLT_EVERY[0] + Math.random() * (VOID_BOLT_EVERY[1] - VOID_BOLT_EVERY[0]);
    const p = this.player.body.pos;
    const a = this.camController.yaw + Math.PI + (Math.random() - 0.5) * 2.2; // mostly where the camera looks
    const r = 70 + Math.random() * 200;
    const x = Math.max(-WORLD.halfX + 10, Math.min(WORLD.halfX - 10, p.x + Math.sin(a) * r));
    const z = Math.max(WORLD.northZ + 15, p.z + Math.cos(a) * r);
    this.voidStrikeAt(x, z, 260, 2.4);
  }

  // A lightning bolt down onto (x, z): flash, sparks where it hits and thunder (also used where the
  // Void Dragon's thunder balls land).
  voidStrikeAt(x, z, height, thickness) {
    this.voidStorm.strike(x, z, height, thickness);
    const far = Math.hypot(this.player.body.pos.x - x, this.player.body.pos.z - z);
    const near = Math.max(0, 1 - far / 400);
    this.voidFlash = Math.max(this.voidFlash || 0, 0.35 + 0.5 * near);
    this.audio.zap(far / 340, 0.3 + 0.7 * near); // a crackle, not thunder: thunder is only heard in a rain storm
    const at = new THREE.Vector3(x, 2, z);
    this.effects.burst(at, '#c88aff', 18, 18);
    this.effects.burst(at, '#ffffff', 8, 14);
    if (far < 60) this.shake(0.6 * (1 - far / 60));
  }

  // A lightning bolt out of the sky stage's storm cloud, somewhere ahead of the player where the
  // camera looks, with sparks where it lands.
  skyStrike() {
    const zone = this.skyZone ??= ZONES_LIST.find((z) => z.id === SKY_ZONE);
    const p = this.player.body.pos;
    const a = this.camController.yaw + Math.PI + (Math.random() - 0.5) * 1.8;
    const r = 40 + Math.random() * 110;
    const x = Math.max(-WORLD.halfX + 10, Math.min(WORLD.halfX - 10, p.x + Math.sin(a) * r));
    const z = Math.max(zone.minZ + 10, Math.min(zone.maxZ - 10, p.z + Math.cos(a) * r));
    this.skyStorm.strike(x, z, SKY_CLOUD_Y, 1.8);
    const at = new THREE.Vector3(x, 2, z);
    this.effects.burst(at, '#cfe8ff', 16, 16);
    this.effects.burst(at, '#ffffff', 8, 12);
  }

  shake(strength) {
    if (!this.q?.cameraShake) return;
    this.shakeLeft = SHAKE_SECONDS;
    this.shakeStrength = strength;
  }

  // A trunk between the player and the camera pulls the camera in front of it.
  keepCameraOutOfTrunks() {
    const f = this.focus, c = this.camera.position;
    const dx = c.x - f.x, dz = c.z - f.z;
    const a = dx * dx + dz * dz;
    if (a < 1e-4) return;
    let nearest = 1;
    for (const circle of this.physics.circles) {
      if (!circle.active) continue;
      const r = circle.r + CAMERA_TRUNK_MARGIN;
      const fx = f.x - circle.x, fz = f.z - circle.z;
      const b = 2 * (fx * dx + fz * dz);
      const cc = fx * fx + fz * fz - r * r;
      if (cc < 0) continue; // the player is up against it
      const disc = b * b - 4 * a * cc;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t < 0 || t >= nearest) continue;
      if (f.y + (c.y - f.y) * t > (circle.top ?? Infinity)) continue;
      nearest = t;
    }
    if (nearest >= 1) return;
    c.set(f.x + dx * nearest, f.y + (c.y - f.y) * nearest, f.z + dz * nearest);
    this.camera.lookAt(f);
  }

  // The giant egg you are close enough to steal glows see-through green.
  highlightNearTree() {
    const t = this.interaction.tree;
    const view = t?.near ? this.world.trees.get(t.def.id) : null;
    if (view !== this.glowTree) {
      this.glowTree?.setHighlight(false);
      this.glowTree = view;
    }
    view?.setHighlight(true);
  }

  // The player's Bloxity friends: for the invite popup, and sent to the server for the friend cash boost.
  // Called on joining, on sign-in and every time the Invite popup opens (so the list is fresh).
  async loadFriends() {
    if (!this.room) return;
    if (!bloxity.user) {
      this.store.set({ friends: [], friendsLoading: false, roomId: this.room.roomId });
      return;
    }
    this.store.set({ friendsLoading: true });
    const res = await bloxity.friends();
    const list = Array.isArray(res) ? res : res?.friends || res?.data || [];
    const friends = list.map((f) => ({
      id: String(f.id ?? f.userId ?? f._id ?? ''),
      name: f.displayName || f.username || f.name || 'Friend',
      online: !!(f.online ?? f.isOnline ?? (f.status === 'online' || f.status === 'in_game')),
      avatar: f.avatarUrl || f.pfp || f.avatar?.headshot || null,
    })).filter((f) => f.id);
    this.store.set({ friends, friendsLoading: false, roomId: this.room.roomId });
    this.room.send('friends', { ids: friends.map((f) => f.id) });
  }

  // Running leaves a trail of magic sparkles: a small puff at the feet every few steps. Few particles
  // each, and Effects caps how many are alive, so it never makes the game lag.
  runSparkles() {
    const p = this.player.body.pos;
    const last = this.lastSparkleAt;
    this.lastSparkleAt = last || p.clone();
    if (!last || !this.player.body.grounded || this.player.onTreadmill) {
      if (last) last.copy(p);
      return;
    }
    const moved = Math.hypot(p.x - last.x, p.z - last.z);
    const step = Math.max(SPARKLE_STEP, this.player.walkSpeed * 0.13); // faster runners: puffs further apart
    if (moved > step * 4) return void last.copy(p); // a jump in position (respawn, knockback)
    if (moved < step) return;
    last.copy(p);
    if (PLOTS.some((plot) => inFrame(plot, p.x, p.z, FRAME_DUST_CLEAR))) return; // no dust on the frames' stages
    _sparkleAt.set(p.x, p.y + 0.3, p.z);
    this.effects.magicDust(_sparkleAt, 4, 0.9, 4);
  }

  // ---------------------------------------------------------------- Boxity platform hooks

  setupPlatform() {
    loadEmotes(); // the emote catalogue, so emotes from Boxity's picker can play
    this.platformOff = [
      bloxity.onAdBreak((on) => { this.adBreak = on; this.audio.setPaused(on); if (!on) this.clock.getDelta(); }),
      // a popup opening
      this.store.subscribe(() => {
        const popup = this.store.get().popup;
        if (popup && popup !== this.lastPopup) this.audio.pop();
        if (popup === 'invite' && this.lastPopup !== 'invite') this.loadFriends();
        this.lastPopup = popup;
      }),
      bloxity.onPlayerEvent(({ event, data }) => {
        if (event === 'respawn_request') this.sendHome(); // Boxity menu: Reset Character (instant)
        else if (event === 'play_emote' && typeof data === 'string') {
          this.player.avatar.playEmote(data);
          this.room.send('emote', { id: data }); // everyone else sees it too
        }
      }),
      // chat: Boxity draws the chat; the game shows each message over the sender's head
      bloxity.onChat((m) => {
        const who = m.isLocalPlayer ? this.player : this.remoteByUser(m.userId);
        if (!who) return;
        who.bubble?.parent?.remove(who.bubble);
        who.bubble = bloxity.attachBubble(THREE, who.root, m);
      }),
    ];
    // the top-right card: name + picture (the account when signed in, the Boxity guest otherwise),
    // the speaker (Boxity master volume) and the Gems balance
    this.platformOff.push(
      bloxity.onUser(() => { this.refreshProfile(); this.loadFriends(); }),
      bloxity.onSettings(() => this.refreshProfile(false)),
      bloxity.onAvatar(() => this.refreshProfile(false)), // a new look: a new picture
    );
    this.store.set({ embedded: bloxity.embedded });
    this.gemsTimer = setInterval(() => this.refreshProfile(), 30_000);
  }

  async refreshProfile(withGems = true) {
    if (withGems) this.gems = bloxity.user ? (await bloxity.gemsBalance()) ?? this.gems ?? 0 : 0;
    this.store.set({
      profile: { name: bloxity.displayName(), pfp: bloxity.pfp(), gems: this.gems ?? 0, muted: bloxity.settings.master_volume === '0' },
    });
  }

  remoteByUser(userId) {
    const id = String(userId || '');
    for (const [sessionId, remote] of this.remotes) {
      const p = this.room.state.players.get(sessionId);
      if (p && (p.userId === id || p.userId.replace(/^[a-z]+_/, '') === id)) return remote;
    }
    return null;
  }

  // back to your own base, popping back into view
  sendHome(to = null) {
    const at = to || { x: SHOPS.spawn.x + (Math.random() - 0.5) * 8, z: SHOPS.spawn.z + (Math.random() - 0.5) * 8 }; // the shared spawn
    this.player.body.pos.set(at.x, 0, at.z);
    this.player.body.vel.set(0, 0, 0);
    this.player.knockback = 0;
    this.player.root.visible = true;
    this.player.shatter();
    this.player.shatterT = 0.35; // just the pop back
  }

  // A short tip at the bottom of the screen for new players, each shown only once ever (this browser).
  tip(key, text) {
    const id = `gse_tip_${key}`;
    try { if (localStorage.getItem(id)) return; localStorage.setItem(id, '1'); } catch { if ((this.tipsShown ??= new Set()).has(key)) return; this.tipsShown.add(key); }
    this.tipQueue = [...(this.tipQueue || []), text];
    if (!this.tipTimer) this.nextTip();
  }

  nextTip() {
    const text = this.tipQueue?.shift();
    if (!text) { this.tipTimer = null; this.store.set({ tip: null }); return; }
    this.store.set({ tip: { text, at: performance.now() } });
    this.tipTimer = setTimeout(() => this.nextTip(), TIP_SECONDS * 1000);
  }

  toast(text, color) {
    this.store.set({ toast: { text, color, at: performance.now() } });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.store.set({ toast: null }), 2000);
  }

  // My own chaser: a copy of the stage's protector, moved by the server, drawn only for me. While it
  // is out, the shared protector of that stage is hidden (in my view it has left home to chase me).
  onChaser(m) {
    if (m.end) {
      this.chaser?.dispose();
      this.chaser = null;
      this.chaserGuard = null;
      this.cullTimer = CULL_EVERY; // show the protector at home again
      return;
    }
    if (!this.chaser || this.chaser.type !== m.type) {
      this.chaser?.dispose();
      this.chaser = new AnimalView({ type: m.type, x: m.x, z: m.z, ry: m.ry, mood: 'idle', carrying: '', target: '' }, this.scene);
      this.chaserGuard = m.guard;
      this.animals.get(m.guard)?.root && (this.animals.get(m.guard).root.visible = false);
    }
    const was = this.chaser.mood;
    this.chaser.setState({ type: m.type, x: m.x, z: m.z, ry: m.ry, mood: m.mood, carrying: '', target: this.room.sessionId });
    if ((m.mood === 'alert' || m.mood === 'chase') && was !== 'alert' && was !== 'chase') this.audio.roar(1); // it is after me
  }

  syncAnimals() {
    const animals = this.room.state.animals;
    let chased = false;
    animals.forEach((a, id) => {
      let view = this.animals.get(id);
      if (!view) {
        view = new AnimalView(a, this.scene);
        this.animals.set(id, view);
      }
      const was = view.mood;
      view.setState(a);
      // an egg protector turning angry (someone took an egg from its stage) roars, loudest at me
      if (a.mood === 'alert' && was !== undefined && was !== 'alert' && was !== 'chase') {
        const far = Math.hypot(this.player.body.pos.x - a.x, this.player.body.pos.z - a.z);
        this.audio.roar(a.target === this.room.sessionId ? 1 : 1 - far / 160);
      }
    });
    const mine = this.chaser?.mood;
    chased = mine === 'chase' || mine === 'alert';
    this.wasChased = chased;
    if (chased !== this.store.get().chased) this.store.set({ chased });
    // the protector growls all through the chase, louder as it closes in (a few updates a second:
    // each one also nudges the growl's pitch, so it keeps snarling instead of holding one note)
    const now = performance.now();
    if (chased || this.growling) {
      if (!this.growlAt || now - this.growlAt > 450 || !chased) {
        this.growlAt = now;
        const c = this.chaser?.root?.position, p = this.player.body.pos;
        const near = c ? 1 - Math.min(1, Math.hypot(p.x - c.x, p.z - c.z) / 140) : 0;
        this.audio.setGrowl(chased ? 0.45 + 0.55 * near : 0);
        this.growling = chased;
      }
    }
  }

  // sounds for what changed on me since last frame: an egg picked up, dropped on the pad, the lever
  // pulled (the machine starting) and the new egg launching
  eventSounds(me) {
    const carried = me.carried === '[]' ? 0 : (me.carried.match(/"type"/g) || []).length;
    const pad = this.padCount(me);
    if (this.soundState) {
      const was = this.soundState;
      if (carried > was.carried) {
      this.audio.pickup();
      this.tip('carry', "Run home! Hold E inside your frame's fence to place your dumpling.");
    }
      if (pad > was.pad) this.audio.plop();
      if (me.stage !== was.stage) {
        if (me.stage === 'shredding') this.audio.lever();
        else if (me.stage === 'launch') this.audio.whoosh();
      }
    }
    this.soundState = { carried, pad, stage: me.stage };
  }

  padCount(me) {
    if (me.pad !== this.padJson) {
      this.padJson = me.pad;
      this.padLength = JSON.parse(me.pad || '[]').length;
    }
    return this.padLength;
  }

  // My cash and speed, the zone I am in, and speed gained on the treadmill.
  publishPerf() {
    const now = performance.now();
    if (now - (this.perfAt || 0) < 1000) return;
    this.perfAt = now;
    if ((this.warmCount = (this.warmCount || 0) + 1) % WARM_EVERY === 0) this.warmShaders(); // things added since
    this.updateFogTarget(); // follow the live frame rate and ping
    const q = this.quality;
    this.store.set({ perf: { tier: q.settings.label, fps: Math.round(q.fps), ping: q.ping === null ? null : Math.round(q.ping), network: this.network } });
    // the Dumpling Steamer's countdown and how many of its dumplings are still lying there (Steamer panel)
    const st = this.room.state;
    const steamer = this.store.get().steamer;
    if (!steamer || steamer.left !== (st.steamerLeft || 0) || steamer.ready !== (st.steamerReady || 0)) this.store.set({ steamer: { left: st.steamerLeft || 0, ready: st.steamerReady || 0 } });
  }

  syncMe() {
    const me = this.me;
    this.eventSounds(me);
    // passes, potions, pets, index and rebirths (only re-read when the server changes them)
    if (me.meta !== this.metaJson) {
      this.metaJson = me.meta;
      this.meta = safeParse(me.meta);
      this.store.set({ meta: { ...this.meta, at: performance.now() } });
    }
    if (me.allPets !== this.allPetsJson) {
      this.allPetsJson = me.allPets;
      this.store.set({ allPets: JSON.parse(me.allPets || '[]') });
    }
    this.player.walkSpeed = walkSpeed(me.speed) * (this.meta?.walk || 1) * (this.store.get().slowMode ? 0.5 : 1); // Walk potion, Slow Mode
    this.player.setTrail(me.trail);
    this.store.set({
      stats: {
        cash: me.cash, income: me.income, speed: me.speed,
        stage: me.stage, eggType: me.eggType, eggLuck: me.eggLuck, pad: this.padCount(me),
      },
    });
    if (this.lastSpeed !== null && me.speed > this.lastSpeed) {
      const p = this.player.body.pos;
      this.effects.floatText(`+${formatNumber(me.speed - this.lastSpeed)} Speed`, new THREE.Vector3(p.x, p.y + 7, p.z), '#35b8ff');
      // the first speed earned on the treadmill explains how it works
      if (this.player.onTreadmill && !this.runHintShown) {
        this.runHintShown = true;
        this.toast('Your treadmill makes you faster! Upgrade it to reach new stages!', '#35b8ff');
      }
    }
    this.lastSpeed = me.speed;
    // my frame and its treadmill went up a level
    if (this.lastTread !== undefined && me.tread > this.lastTread) this.audio.upgrade();
    this.lastTread = me.tread;
    if (this.lastFrame !== undefined && me.frame > this.lastFrame) this.audio.upgrade();
    this.lastFrame = me.frame;

    const zone = zoneAt(this.player.body.pos.z);
    const id = zone?.id || null;
    if (id !== this.zoneId) {
      if (zone && this.zoneId !== undefined) this.audio.zone(); // a new forest
      this.zoneId = id;
      clearTimeout(this.zoneTimer);
      this.store.set({ zone: zone ? { name: zone.name, difficulty: zone.difficulty, speed: zone.speed } : null });
      if (zone) this.zoneTimer = setTimeout(() => this.store.set({ zone: null }), 4000);
    }
  }

  pfpOf(p) {
    const key = p.avatar + p.props;
    if (!this.pfps) this.pfps = new Map();
    if (!this.pfps.has(key)) this.pfps.set(key, avatarPfpUrl(safeParse(p.avatar), safeParse(p.props)));
    return this.pfps.get(key);
  }

  // On joining: look at your own frame and say which one it is.
  showMyBase() {
    // facing the road into the forest (where the track starts), with the camera behind the player
    const p = this.player.body.pos;
    const dx = 0 - p.x, dz = WORLD.lineZ - p.z;
    this.player.ry = Math.atan2(dx, dz);
    this.camController.yaw = this.player.ry + Math.PI;
    this.camController.pitch = 0.22;
    this.camController.distance = this.camController.targetDistance = 36;
    this.toast('Welcome! Your base is the one with your name on it.', '#46e24a');
  }

  syncTrees() {
    const trees = this.room.state.trees;
    for (const def of TREES) {
      const state = trees.get(def.id);
      if (!state) continue;
      const view = this.world.trees.get(def.id);
      if (view.hp !== state.hp) view.setHp(state.hp); // only eggs just stolen or back (most frames: none)
      if (view.group.visible) view.setRespawn(state.hp > 0 ? 0 : state.back); // the countdown in an empty nest
    }
  }

  syncGroundEggs() {
    const eggs = this.room.state.eggs;
    eggs.forEach((egg, id) => {
      if (!this.groundEggs.has(id)) this.groundEggs.set(id, new GroundEggView(id, egg, this.scene, { fly: this.eggsSynced, effects: this.effects }));
    });
    this.eggsSynced = true;
    for (const [id, view] of this.groundEggs) {
      if (eggs.has(id)) continue;
      view.dispose();
      this.groundEggs.delete(id);
    }
  }

  // The Dumpling Steamer (its countdown and dumplings left, from the server) and the Lucky Wheel
  // (this player's next free spin): only drawn moving while near enough to be seen.
  updatePlazaToys(dt) {
    const p = this.player.body.pos;
    const near = (spot) => Math.hypot(p.x - spot.x, p.z - spot.z) < 420;
    const state = this.room.state;
    if (near(SHOPS.steamer)) this.world.steamer?.update(dt, this.time, { left: state.steamerLeft || 0, ready: state.steamerReady || 0 });
    if (near(SHOPS.spin) || this.world.wheel?.spinning) {
      const meta = this.store.get().meta;
      const left = meta ? Math.max(0, (meta.spinIn || 0) - (performance.now() - (meta.at || performance.now()))) : 0;
      this.world.wheel?.update(dt, this.time, { ready: !!meta && left <= 0, left });
    }
  }

  // Did this click land on a board (its face, while it is shown)?
  clickedMesh(e, board) {
    if (!board?.group.visible) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return ray.intersectObject(board.face).length > 0;
  }

  // Twice a second: the players here (for gifts).
  publishLists() {
    const now = performance.now();
    if (now - (this.listsAt || 0) < 500) return;
    this.listsAt = now;
    const players = [];
    this.room.state.players.forEach((p, id) => players.push({ id, name: p.name, me: id === this.room.sessionId }));
    const pkey = players.map((p) => p.id + p.name).join('|');
    if (pkey !== this.playersKey) {
      this.playersKey = pkey;
      this.store.set({ players: players.map((p) => ({ ...p, pfp: p.me ? '' : this.pfpOf(this.room.state.players.get(p.id)) })) });
    }
  }

  syncPlayers() {
    const players = this.room.state.players;
    const owners = new Map();
    players.forEach((p, sessionId) => {
      owners.set(p.plot, { p, sessionId });
      if (sessionId === this.room.sessionId) return;
      let remote = this.remotes.get(sessionId);
      if (!remote) {
        remote = new RemotePlayer({
          name: p.name, x: p.x, y: p.y, z: p.z, ry: p.ry,
          equipped: safeParse(p.avatar), proportions: safeParse(p.props),
        });
        this.remotes.set(sessionId, remote);
        this.scene.add(remote.root, remote.trail.mesh);
        bloxity.playerJoined(p.name);
      }
      remote.setState(p);
    });
    for (const [sessionId, remote] of this.remotes) {
      if (players.has(sessionId)) continue;
      remote.dispose();
      this.remotes.delete(sessionId);
    }
    // before the frames: a pet just let go of is placed into the frame from its owner's hands
    this.player.setCarried(this.me.carried);
    this.world.plots.forEach((plot, i) => {
      const owner = owners.get(i);
      const mine = owner?.sessionId === this.room.sessionId;
      const sign = owner ? { name: owner.p.name, mine, pfp: mine ? bloxity.pfp() : this.pfpOf(owner.p) } : null;
      const character = owner ? (mine ? this.player : this.remotes.get(owner.sessionId)) : null;
      plot.sync(owner?.p || null, mine, sign, character);
    });
  }

  sendPosition(dt) {
    this.sendTimer += dt;
    if (this.sendTimer < this.sendInterval) return;
    this.sendTimer = 0;
    const p = this.player.body.pos;
    const message = { x: p.x, y: p.y, z: p.z, ry: this.player.ry, anim: this.player.anim };
    const key = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)},${this.player.ry.toFixed(2)},${this.player.anim}`;
    if (key === this.lastSent) return;
    this.lastSent = key;
    this.room.send('move', message);
  }

  frame() {
    const rawDt = this.clock.getDelta();
    if (this.adBreak) return; // a Boxity ad break: everything stands still until it ends
    const dt = Math.min(0.05, rawDt);
    // Every part of the frame runs on its own (safe): if one part ever throws, the rest of the game
    // still moves, updates and draws, instead of the whole frame stopping (which looks like a freeze).
    const safe = this.safe;
    safe('quality', () => this.quality.frame(rawDt, (t) => this.room.send('ping', { t })));
    safe('cull', () => this.cull(dt));
    this.time += dt;

    safe('player', () => {
      this.input.update();
      this.player.update(dt, this.input, this.camController.yaw, this.physics);
      if (this.player.justJumped) { this.player.justJumped = false; this.audio.jump(); }
      if (this.player.justLanded) {
        this.effects.magicRings(this.player.body.pos, this.player.justLanded);
        this.player.justLanded = 0;
      }
    });
    safe('sparkles', () => this.runSparkles());
    safe('camera', () => {
      this.focus.copy(this.player.body.pos).setY(this.player.body.pos.y + AVATAR_HIP);
      this.camController.update(dt, this.focus, this.input.cameraTurn(false), this.input.cameraPitch());
      this.keepCameraOutOfTrunks();
      if (this.shakeLeft > 0) {
        this.shakeLeft = Math.max(0, this.shakeLeft - dt);
        const k = this.shakeStrength * (this.shakeLeft / SHAKE_SECONDS);
        this.camera.position.x += (Math.random() - 0.5) * k * 2;
        this.camera.position.y += (Math.random() - 0.5) * k * 2;
      }
    });

    safe('syncTrees', () => this.syncTrees());
    safe('syncEggs', () => this.syncGroundEggs());
    safe('syncPlayers', () => this.syncPlayers());
    safe('syncAnimals', () => this.syncAnimals());
    safe('syncMe', () => this.syncMe());
    safe('perf', () => this.publishPerf());
    safe('lists', () => this.publishLists());
    AnimalView.viewer = this.player.body.pos; // difficulty badges show near the player
    AnimalView.onSlam ??= (_view, x, z) => this.onGuardSlam(x, z);
    AnimalView.onBolt ??= (x, z) => this.voidStrikeAt(x, z, 70, 1.3); // a thunder ball landed
    // one broken thing (an animal, a tree, another player...) never stops the others
    this.animFrame = (this.animFrame || 0) + 1;
    let n = 0;
    for (const animal of this.animals.values()) if (animal.visible !== false) this.animate(animal, n++, dt, (t) => safe('animal', () => animal.update(t)));
    if (this.chaser) safe('chaser', () => this.chaser.update(dt));
    for (const tree of this.world.trees.values()) if (tree.group.visible) this.animate(tree, n++, dt, (t) => safe('tree', () => tree.update(t))); // only trees in view
    for (const egg of this.groundEggs.values()) safe('egg', () => egg.update(dt));
    for (const remote of this.remotes.values()) if (remote.root.visible) this.animate(remote, n++, dt, (t) => safe('remote', () => remote.update(t)));
    for (const plot of this.world.plots) this.animate(plot, n++, dt, (t) => safe('plot', () => plot.update(t, this.lampsLit || 0)));
    safe('effects', () => this.effects.update(dt));
    if (this.q.smoke) safe('smoke', () => this.world.smoke.update(dt, this.camera));
    for (const glow of this.world.boardGlows) glow.uTime.value = this.time;
    // the dancing invite character only when it can be seen
    if (Math.hypot(this.player.body.pos.x - SHOPS.invite.x, this.player.body.pos.z - SHOPS.invite.z) < 260) safe('invite', () => this.inviteSpot.update(dt, this.time));
    for (const update of this.world.shine) safe('shine', () => update(this.time));
    safe('lateFx', () => this.world.lateFx?.(this.time, dt, this.player.body.pos.z));
    safe('plazaToys', () => this.updatePlazaToys(dt));

    safe('voidStorm', () => this.voidLightning(dt));
    safe('skyStorm', () => this.skyStorm.update(dt));
    safe('sky', () => {
      this.sun.position.copy(this.player.body.pos).add(SUN_OFFSET);
      this.sun.target.position.copy(this.player.body.pos);
      this.updateFog(dt);
      this.sky.update(dt, this.camera.position);
      const weather = this.room.state.weather || 'day';
      // at night the glowing rings and the frames' edges light up
      this.lampsLit = (this.lampsLit || 0) + ((weather === 'night' ? 1 : 0) - (this.lampsLit || 0)) * Math.min(1, dt * 0.8);
      this.nightGlow(dt);
      // the sky stage is always under its storm: rain from the clouds over it, thunder every 3 seconds
      this.inSkyStorm = zoneAt(this.player.body.pos.z)?.id === SKY_ZONE;
      this.weather.set(this.inSkyStorm ? 'rain' : weather);
      this.weather.update(dt, this.camera);
      // (no rain hiss: a storm is heard by its thunder, every 3 seconds; see Weather)
      if (weather !== this.weatherNow) {
        const say = { night: ['Night has fallen!', '#b8c8ff'], day: ['The sun is up!', '#ffd84a'] }[weather];
        if (this.weatherNow && say) this.toast(say[0], say[1]);
        this.weatherNow = weather;
      }
      const left = this.room.state.weatherLeft || 0;
      // just before day / night changes: everyone stops (and is sent home, see curfewHome), then the
      // wall closes the track and counts down
      const curfew = this.room.state.curfew || 0;
      const coming = weather === 'night' ? 'day' : 'night';
      if (curfew && !this.curfewNow) {
        this.player.freeze(2);
        this.toast(coming === 'night' ? 'Night is coming! Back to the Starting Place!' : 'Day is coming! Back to the Starting Place!', coming === 'night' ? '#b8c8ff' : '#ffd84a');
      }
      this.curfewNow = curfew;
      this.curfewWall.update(dt, this.time, { closed: curfew === 2, coming, seconds: left });
      // (in case the server's message was missed: nobody stays on the track behind the wall)
      if (curfew === 2 && this.player.body.pos.z < WORLD.lineZ - 3) this.sendHome();
      if (weather !== this.store.get().weather?.kind || Math.abs(left - (this.store.get().weather?.left || 0)) >= 1) this.store.set({ weather: { kind: weather, left } });
    });

    safe('interaction', () => {
      this.interaction.update();
      this.highlightNearTree();
      this.interaction.publish();
    });
    safe('arrows', () => this.guideArrows.update(dt, this.player.body.pos, this.interaction.guide, (x, z) => this.physics.groundAt(x, z)));
    safe('network', () => this.sendPosition(dt));
    safe('render', () => {
      if (this.shadowsOn && !this.renderer.shadowMap.autoUpdate && (this.shadowFrame = (this.shadowFrame || 0) + 1) % this.q.shadowEvery === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.renderer.render(this.scene, this.camera);
    });
  }

  // Animates one thing: near the player every frame; far away, on weaker tiers, every few frames
  // (spread over different frames, so no frame gets all the work) with the skipped time added on.
  animate(obj, index, dt, run) {
    const every = this.q?.farAnimEvery || 1;
    const node = obj.root || obj.group;
    if (every > 1 && node) {
      const p = this.player.body.pos;
      const far = (node.position.x - p.x) ** 2 + (node.position.z - p.z) ** 2 > NEAR_ANIM * NEAR_ANIM;
      if (far && (this.animFrame + index) % every !== 0) { obj.animSaved = (obj.animSaved || 0) + dt; return; }
    }
    const t = dt + (obj.animSaved || 0);
    obj.animSaved = 0;
    run(Math.min(t, 0.2));
  }

  // Runs one part of the frame; an error is logged once per part (not 60 times a second) and the
  // game carries on.
  safe = (name, fn) => {
    try {
      fn();
    } catch (err) {
      this.frameErrors ??= new Set();
      if (!this.frameErrors.has(name)) {
        this.frameErrors.add(name);
        console.error(`[game] ${name} failed (the game keeps running):`, err);
      }
    }
  };

  dispose() {
    this.running = false;
    this.renderer?.setAnimationLoop(null);
    this.unsubscribeSettings?.();
    this.music?.stop();
    this.audio?.dispose();
    this.platformOff?.forEach((off) => off?.());
    clearInterval(this.gemsTimer);
    this.input?.dispose();
    clearTimeout(this.revealTimer);
    clearTimeout(this.bonusTimer);
    clearTimeout(this.toastTimer);
    clearTimeout(this.zoneTimer);
    clearTimeout(this.hatchOutTimer);
    this.quality?.dispose();
    this.disposed = true;
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.sharpnessOff?.();
    this.room?.leave();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
