// All the game's sound, made live with the Web Audio API (no sound files): sound effects here, the
// background music in MusicPlayer. Volumes follow Boxity's synced settings (master_volume,
// music_volume, the profile card's speaker), and everything goes quiet during an ad break.
// Browsers only allow sound after the player touches the page, so it starts on the first input.

const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = 1;
    this.musicLevel = 1;
    this.unlocked = false;
    const unlock = () => {
      if (this.disposed) return;
      this.start();
      if (this.ctx?.state === 'running') {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      }
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    this.unlock = unlock;
    // every button in the UI makes a little water-drop sound
    this.onButton = (e) => { if (e.target.closest?.('button')) this.drop(); };
    window.addEventListener('pointerdown', this.onButton, true);
  }

  start() {
    if (this.disposed) return; // a game that was closed never makes sound again (no second music)
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();            // master volume
      this.out.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();            // sound effects
      this.sfx.gain.value = 0.8;
      this.sfx.connect(this.out);
      this.music = this.ctx.createGain();          // music bus (MusicPlayer plays into it)
      this.music.connect(this.out);
      const n = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, n, n); // one second of white noise, reused
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      this.onStart?.();
    }
    if (this.ctx.state === 'suspended' && !this.paused) this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  // Boxity settings are strings "0".."100"
  setVolumes(settings) {
    this.master = Math.max(0, Math.min(1, Number(settings.master_volume ?? 80) / 100));
    this.musicLevel = Math.max(0, Math.min(1, Number(settings.music_volume ?? 80) / 100));
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(this.master, t, 0.05);
    this.music.gain.setTargetAtTime(this.musicLevel * 0.42, t, 0.05);
  }

  // ad breaks: silence everything until they end
  setPaused(paused) {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) this.ctx.suspend().catch(() => {});
    else this.ctx.resume().catch(() => {});
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  // ---------------------------------------------------------------- building blocks

  // a tone gliding from f to f2 with a quick attack and a decay
  tone(f, dur, { type = 'sine', vol = 0.3, f2 = f, at = 0, attack = 0.005, out = this.sfx, curve = 'exp' } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
      else o.frequency.linearRampToValueAtTime(f2, t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // filtered noise: crunches, whooshes, crashes
  noise(dur, { vol = 0.3, type = 'bandpass', freq = 1000, freq2 = freq, q = 1, at = 0, attack = 0.003, out = this.sfx } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + at;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (freq2 !== freq) filter.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------------- the game's sounds

  // a water drop falling into water (every button click): the "bloop" of a drop is a pure tone that
  // sweeps sharply UP as the little air bubble under it closes, with a soft splash tick before it
  // and a tiny second drop after
  drop() {
    const f = 380 + Math.random() * 140;
    this.noise(0.025, { type: 'highpass', freq: 5000, vol: 0.05 });                       // the touch on the surface
    this.tone(f, 0.13, { f2: f * 3.4, vol: 0.26, attack: 0.003, at: 0.008 });           // the bloop
    this.tone(f * 2.1, 0.07, { f2: f * 4.2, vol: 0.07, attack: 0.002, at: 0.1 });       // a smaller drop after it
  }

  // the giant egg cracking wide open (quieter the further away it is): a run of splitting cracks,
  // a big crack, then the shell pieces tinkling down
  timber(level = 1) {
    if (level <= 0.03) return;
    for (let i = 0; i < 6; i++) this.noise(0.03, { type: 'bandpass', freq: 1800 + i * 400, q: 3, vol: 0.18 * level, at: i * 0.045 });
    this.noise(0.35, { type: 'highpass', freq: 2200, freq2: 900, vol: 0.4 * level, at: 0.28 });
    this.tone(260, 0.3, { f2: 90, vol: 0.45 * level, at: 0.28 });
    for (let i = 0; i < 7; i++) {
      this.tone(2400 + Math.random() * 2600, 0.09, { type: 'triangle', vol: 0.05 * level, at: 0.45 + i * 0.06 + Math.random() * 0.04 });
    }
  }

  // an animal coming out of the egg: a bubbly "pop", a magic glissando up and a sparkly chord
  hatchOut(level = 1) {
    if (level <= 0.03) return;
    this.tone(180, 0.18, { f2: 720, vol: 0.4 * level });                                       // pop!
    this.noise(0.08, { type: 'bandpass', freq: 1200, q: 1.5, vol: 0.2 * level });
    [69, 72, 76, 79, 81, 84, 88].forEach((m, i) => this.tone(midiHz(m), 0.16, { type: 'triangle', vol: 0.11 * level, at: 0.12 + i * 0.045 }));
    [76, 81, 85, 88].forEach((m) => this.tone(midiHz(m), 1.1, { vol: 0.07 * level, at: 0.46, attack: 0.02 }));
    for (let i = 0; i < 8; i++) this.tone(3000 + Math.random() * 2500, 0.1, { vol: 0.035 * level, at: 0.5 + i * 0.07 });
  }

  // one coin landing in the pile: a bright metallic "ting" (two inharmonic partials, like real
  // metal) with a tiny clink of noise on top
  ting(at = 0, pitch = 1, vol = 1) {
    const f = 1975 * pitch;
    this.tone(f, 0.22, { type: 'sine', vol: 0.11 * vol, attack: 0.002, at });
    this.tone(f * 2.76, 0.12, { type: 'sine', vol: 0.05 * vol, attack: 0.002, at });
    this.tone(f * 0.5, 0.06, { type: 'square', vol: 0.025 * vol, attack: 0.002, at });
    this.noise(0.03, { type: 'highpass', freq: 6500, vol: 0.05 * vol, at });
  }

  // coins collected: a quick shower of coins pouring in, climbing in pitch, ending on a sparkle
  coins(count = 9) {
    for (let i = 0; i < count; i++) {
      const at = i * 0.055 + Math.random() * 0.02;
      this.ting(at, 0.92 + i * 0.035 + Math.random() * 0.06, 0.75 + Math.random() * 0.3);
    }
    const end = count * 0.055;
    [88, 93].forEach((m, i) => this.tone(midiHz(m), 0.35, { type: 'triangle', vol: 0.07, at: end + i * 0.07 }));
    this.noise(0.5, { type: 'bandpass', freq: 6000, freq2: 10000, q: 0.7, vol: 0.04, at: end, attack: 0.05 });
  }

  // an upgrade (the frame, the treadmill, speed): coins pouring in, then a bright "level up" chord
  upgrade() {
    this.coins(10);
    [72, 76, 79, 84].forEach((m, i) => this.tone(midiHz(m), 0.16, { type: 'square', vol: 0.045, at: 0.45 + i * 0.05 }));
    [76, 79, 84, 88].forEach((m) => this.tone(midiHz(m), 1.1, { type: 'triangle', vol: 0.08, at: 0.66, attack: 0.01 }));
    this.tone(midiHz(48), 0.8, { type: 'triangle', vol: 0.22, at: 0.66 });
  }

  // a protector chasing me: a low, rough growl that keeps rumbling while the chase lasts (level 0..1,
  // louder the closer it is; 0 fades it out). One looping voice: two detuned saws and breath noise,
  // rattled ~27 times a second, through a dark throat filter that slowly opens and closes as it snarls.
  setGrowl(level) {
    if (!this.ready) return;
    const ctx = this.ctx;
    if (!this.growl) {
      const out = ctx.createGain();
      out.gain.value = 0;
      const rattle = ctx.createGain();
      rattle.gain.value = 0.55;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 27;
      const depth = ctx.createGain();
      depth.gain.value = 0.45;
      lfo.connect(depth).connect(rattle.gain);
      const voices = [1, 1.49].map((d) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 64 * d;
        o.connect(rattle);
        return o;
      });
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const breath = ctx.createGain();
      breath.gain.value = 0.45;
      src.connect(breath).connect(rattle);
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.growlCurve ??= (() => {
        const c = new Float32Array(1024);
        for (let i = 0; i < c.length; i++) { const x = (i / 511.5) - 1; c[i] = Math.tanh(x * 4); }
        return c;
      })();
      const throat = ctx.createBiquadFilter();
      throat.type = 'lowpass';
      throat.Q.value = 5;
      throat.frequency.value = 420;
      // the snarl: the throat opens and closes, the swell comes and goes (a growl breathes)
      const snarl = ctx.createOscillator();
      snarl.frequency.value = 0.9;
      const snarlDepth = ctx.createGain();
      snarlDepth.gain.value = 260;
      snarl.connect(snarlDepth).connect(throat.frequency);
      const swell = ctx.createGain();
      swell.gain.value = 0.7;
      const swellDepth = ctx.createGain();
      swellDepth.gain.value = 0.3;
      snarl.connect(swellDepth).connect(swell.gain);
      rattle.connect(shaper).connect(throat).connect(swell).connect(out).connect(this.sfx);
      for (const o of [lfo, ...voices, snarl]) o.start();
      src.start();
      this.growl = { out, voices, lfo, nodes: [lfo, ...voices, snarl, src] };
    }
    const t = ctx.currentTime;
    const v = Math.max(0, Math.min(1, level));
    this.growl.out.gain.setTargetAtTime(0.26 * v, t, v > 0 ? 0.12 : 0.35);
    // a wandering pitch so it never sounds like a held note
    if (v > 0) {
      const base = 58 + Math.random() * 14;
      this.growl.voices.forEach((o, i) => o.frequency.setTargetAtTime(base * (i ? 1.49 : 1), t, 0.4));
      this.growl.lfo.frequency.setTargetAtTime(24 + Math.random() * 7, t, 0.3);
    }
  }

  // a dumpling protector growling and roaring (taking a box from its stage makes it angry): a deep,
  // rough, wavering growl that swells into a roar and fades (quieter the further away it is)
  roar(level = 1) {
    if (!this.ready || level <= 0.03) return;
    const ctx = this.ctx, t = ctx.currentTime, dur = 1.7;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.3 * level, t + 0.25);   // the growl...
    out.gain.exponentialRampToValueAtTime(0.5 * level, t + 0.6);    // ...swelling into the roar
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // the throat: rough and dark
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.growlCurve ??= (() => {
      const c = new Float32Array(1024);
      for (let i = 0; i < c.length; i++) { const x = (i / 511.5) - 1; c[i] = Math.tanh(x * 4); }
      return c;
    })();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(260, t);
    filter.frequency.exponentialRampToValueAtTime(1300, t + 0.6);   // the mouth opening
    filter.frequency.exponentialRampToValueAtTime(220, t + dur);
    // a rattle: the voice flutters ~28 times a second, like a growl
    const rattle = ctx.createGain();
    rattle.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26 + Math.random() * 6;
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    lfo.connect(depth).connect(rattle.gain);
    // the voice: two detuned saws, low, sagging in pitch
    const base = 62 + Math.random() * 14;
    for (const detune of [1, 1.51]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * detune * 0.8, t);
      o.frequency.linearRampToValueAtTime(base * detune * 1.15, t + 0.55);
      o.frequency.linearRampToValueAtTime(base * detune * 0.7, t + dur);
      o.connect(rattle);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    // breath: noise through the same throat
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const breath = ctx.createGain();
    breath.gain.value = 0.5;
    src.connect(breath).connect(rattle);
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur + 0.05);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
    rattle.connect(shaper).connect(filter).connect(out).connect(this.sfx);
  }

  // grabbing an egg: a bright little rising sparkle
  pickup() {
    [784, 988, 1319].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.18, at: i * 0.06 }));
    this.tone(2637, 0.22, { vol: 0.05, at: 0.18 });
  }

  // an egg landing on the drop pad: a soft pop
  plop() {
    this.tone(520, 0.14, { f2: 240, vol: 0.32 });
    this.noise(0.05, { type: 'highpass', freq: 3000, vol: 0.06 });
  }

  // pulling the lever: a clunk, then the machine whirring up
  lever() {
    this.tone(120, 0.07, { type: 'square', vol: 0.14 });
    this.noise(0.06, { type: 'bandpass', freq: 600, vol: 0.25 });
    this.tone(70, 0.9, { type: 'sawtooth', f2: 190, vol: 0.07, at: 0.08, curve: 'lin' });
  }

  // the new egg flying out of the machine
  whoosh() {
    this.noise(0.6, { type: 'bandpass', freq: 350, freq2: 2600, q: 1.4, vol: 0.28 });
  }

  // an egg hatching: a happy little fanfare with sparkles
  hatch() {
    [72, 76, 79, 84].forEach((m, i) => this.tone(midiHz(m), 0.22, { type: 'triangle', vol: 0.2, at: i * 0.09 }));
    [72, 76, 79].forEach((m) => this.tone(midiHz(m + 12), 0.7, { type: 'sine', vol: 0.08, at: 0.38 }));
    for (let i = 0; i < 5; i++) this.tone(2000 + Math.random() * 2000, 0.12, { vol: 0.04, at: 0.4 + i * 0.07 });
  }

  // an animal has spotted you: two sharp alarm beeps
  alert() {
    this.tone(880, 0.09, { type: 'square', vol: 0.1 });
    this.tone(1175, 0.12, { type: 'square', vol: 0.1, at: 0.11 });
  }

  // a huge animal slamming the ground: a deep boom, the crack of the impact and a long rumble
  stomp(level = 1) {
    if (level <= 0.03) return;
    this.tone(90, 0.7, { f2: 28, vol: 0.9 * level, attack: 0.004 });
    this.noise(0.12, { type: 'lowpass', freq: 1800, freq2: 400, vol: 0.5 * level });
    this.noise(1.6, { type: 'lowpass', freq: 300, freq2: 45, vol: 0.6 * level, attack: 0.05, at: 0.05 });
    for (let i = 0; i < 5; i++) this.noise(0.05, { type: 'bandpass', freq: 600 + Math.random() * 900, q: 2, vol: 0.12 * level, at: 0.15 + i * 0.09 + Math.random() * 0.05 }); // rocks landing
  }

  // caught: you burst into pieces
  shatter() {
    this.noise(0.4, { type: 'lowpass', freq: 3500, freq2: 300, vol: 0.55 });
    this.tone(620, 0.45, { type: 'square', f2: 110, vol: 0.1 });
    this.tone(110, 0.35, { f2: 40, vol: 0.6 });
  }

  // money: a coin ding (big = a fuller jingle)
  coin(big = false) {
    this.tone(988, 0.07, { type: 'square', vol: 0.08 });
    this.tone(1319, 0.25, { type: 'square', vol: 0.08, at: 0.07 });
    if (big) [1568, 2093].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.07, at: 0.16 + i * 0.07 }));
  }

  // something did not work (not enough cash...)
  error() {
    this.tone(196, 0.12, { type: 'square', vol: 0.07 });
    this.tone(165, 0.16, { type: 'square', vol: 0.07, at: 0.13 });
  }

  jump() {
    this.tone(280, 0.16, { f2: 640, vol: 0.12 });
  }

  // entering a new forest: a short bright chime
  zone() {
    [67, 72, 76].forEach((m, i) => this.tone(midiHz(m), 0.3, { type: 'triangle', vol: 0.12, at: i * 0.07 }));
  }

  // a popup opening
  // thunder, as heard close by in a storm, and short (about 1.6 s, so one a storm's 3-second beat
  // never runs into the next): the tearing crack of the bolt, a heavy boom right under it, then the
  // boom rolling away in a few uneven grumbles that drop lower and quieter
  thunder(at = 0, loud = 1) {
    this.noise(0.1, { type: 'highpass', freq: 3200, freq2: 900, vol: 0.45 * loud, attack: 0.002, at });                 // the crack
    this.noise(0.22, { type: 'bandpass', freq: 1400, freq2: 500, q: 0.7, vol: 0.4 * loud, attack: 0.004, at: at + 0.02 });
    this.noise(0.9, { type: 'lowpass', freq: 1100, freq2: 140, vol: 0.85 * loud, attack: 0.015, at: at + 0.06 });     // the boom
    this.tone(58, 0.8, { f2: 32, vol: 0.55 * loud, attack: 0.01, at: at + 0.06 });                                        // felt more than heard
    [[0.42, 0.55], [0.74, 0.38], [1.02, 0.22]].forEach(([t, v]) => {                                                       // rolling away
      this.noise(0.5, { type: 'lowpass', freq: 380 - t * 120, freq2: 70, vol: v * loud * (0.85 + Math.random() * 0.3), attack: 0.06, at: at + t + Math.random() * 0.05 });
    });
  }

  // lightning in the final stage (not a rain storm): a sharp electric zap and crackle, no thunder
  zap(at = 0, loud = 1) {
    this.noise(0.08, { type: 'highpass', freq: 4000, freq2: 1500, vol: 0.4 * loud, attack: 0.002, at });
    this.tone(1800, 0.18, { type: 'sawtooth', f2: 260, vol: 0.08 * loud, attack: 0.002, at });
    for (let i = 0; i < 4; i++) this.noise(0.03, { type: 'bandpass', freq: 2500 + Math.random() * 3500, q: 3, vol: 0.15 * loud, at: at + 0.05 + i * 0.05 });
  }

  // the steady hiss of rain while it storms (level 0..1), one looping sound faded up and down
  setRain(level) {
    if (!this.ready) return;
    if (!this.rainGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      filter.Q.value = 0.5;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      src.connect(filter).connect(this.rainGain).connect(this.sfx);
      src.start();
    }
    this.rainGain.gain.setTargetAtTime(0.09 * level, this.ctx.currentTime, 0.4);
  }

  pop() {
    this.tone(660, 0.08, { f2: 990, vol: 0.1 });
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener('pointerdown', this.onButton, true);
    window.removeEventListener('pointerdown', this.unlock, true);
    window.removeEventListener('keydown', this.unlock, true);
    this.ctx?.close().catch(() => {});
  }
}

export { midiHz };
