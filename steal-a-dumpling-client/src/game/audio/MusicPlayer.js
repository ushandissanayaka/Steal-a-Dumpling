// The background music: the game's own tunes (songs.js), played live with the Web Audio API, one
// after the other. Notes are scheduled a little ahead of time on the audio clock, so the beat stays
// steady even when a frame is slow. Drums, a bouncy bass, offbeat chord stabs, the lead with an
// echo (a chiptune square, or a plucked marimba-like voice), and (every other loop) a sparkly bell
// part an octave up for variety.

import { SONGS } from './songs.js';
import { midiHz } from './AudioManager.js';

const LOOKAHEAD = 0.15;  // seconds scheduled ahead
const TICK_MS = 30;
const SONG_SECONDS = 5 * 60; // each tune plays for 5 minutes (it changes at the end of a loop after that)

export class MusicPlayer {
  constructor(audio) {
    this.audio = audio;
    this.songIndex = 0;
    this.song = SONGS[0];
    this.step = 0;        // step within the whole loop (bars * 16)
    this.loop = 0;
    this.timer = null;
  }

  start() {
    const { audio } = this;
    if (this.timer || !audio.ctx) return;
    const ctx = audio.ctx;
    // the lead's echo
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = (60 / this.song.bpm) * 0.75; // a dotted eighth
    this.feedback = ctx.createGain();
    this.feedback.gain.value = 0.28;
    this.delay.connect(this.feedback).connect(this.delay);
    this.delay.connect(audio.music);
    this.nextTime = ctx.currentTime + 0.1;
    this.songStart = this.nextTime;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  schedule() {
    const ctx = this.audio.ctx;
    if (!ctx || ctx.state !== 'running') {
      if (ctx) this.nextTime = ctx.currentTime + 0.1;
      return;
    }
    // after a stall (tab hidden), restart cleanly instead of playing everything missed at once
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const stepDur = 60 / this.song.bpm / 4; // per song: the tunes have their own tempo
      this.playStep(this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % (this.song.chords.length * 16);
      if (this.step === 0) {
        this.loop++;
        if (this.nextTime - this.songStart >= SONG_SECONDS) this.nextSong(); // after 5 minutes, at the end of a loop
      }
    }
  }

  // on to the next tune (its own tempo, so the echo follows it)
  nextSong() {
    this.songIndex = (this.songIndex + 1) % SONGS.length;
    this.song = SONGS[this.songIndex];
    this.songStart = this.nextTime;
    this.loop = 0;
    this.delay.delayTime.setValueAtTime((60 / this.song.bpm) * 0.75, this.nextTime);
  }

  playStep(step, t, stepDur) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const { chords, melody, drums } = this.song;
    const chord = chords[bar];

    // drums
    if (drums.k.includes(s)) this.kick(t);
    if (drums.s.includes(s)) this.snare(t);
    if (drums.h.includes(s)) this.hat(t, 0.035, 0.05);
    if (drums.o.includes(s)) this.hat(t, 0.11, 0.035);

    // bass: root on the beats, octave up on the offbeats (bouncy)
    if (s % 2 === 0) {
      const m = chord.root + (s % 4 === 2 ? 12 : 0);
      this.note(midiHz(m), t, stepDur * 1.6, 'triangle', 0.32);
    }
    // chord stabs on the offbeats
    if (s % 4 === 2) for (const m of chord.tones) this.note(midiHz(m), t, stepDur * 0.9, 'square', 0.035, 1400);

    // the lead melody (with echo)
    for (const [at, m, len] of melody[bar]) {
      if (at !== s) continue;
      if (this.song.lead === 'pluck') this.pluck(midiHz(m), t, stepDur * len);
      else this.note(midiHz(m), t, stepDur * len * 0.92, 'square', 0.07, 2600, true);
      // every other loop: a bell an octave up joins in
      if (this.loop % 2 === 1) this.note(midiHz(m + 12), t, stepDur * len * 0.8, 'sine', 0.035);
    }
  }

  note(freq, t, dur, type, vol, lowpass = 0, echo = false) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node = node.connect(f);
    }
    node.connect(g);
    g.connect(this.audio.music);
    if (echo) g.connect(this.delay);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // a marimba-like pluck: a soft triangle with a woody knock an octave and a fifth up, ringing out fast
  pluck(freq, t, len) {
    const ctx = this.audio.ctx;
    const ring = Math.min(0.9, 0.18 + len * 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    g.connect(this.audio.music);
    g.connect(this.delay);
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq, t);
    body.connect(g);
    const knock = ctx.createOscillator();
    const kg = ctx.createGain();
    knock.frequency.setValueAtTime(freq * 3, t);
    kg.gain.setValueAtTime(0.5, t);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    knock.connect(kg).connect(g);
    for (const o of [body, knock]) { o.start(t); o.stop(t + ring + 0.02); }
  }

  kick(t) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.85, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(this.audio.music);
    o.start(t);
    o.stop(t + 0.18);
  }

  snare(t) {
    this.noiseHit(t, 0.14, 'bandpass', 1900, 0.35);
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(200, t);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.audio.music);
    o.start(t);
    o.stop(t + 0.1);
  }

  hat(t, dur, vol) {
    this.noiseHit(t, dur, 'highpass', 7500, vol);
  }

  noiseHit(t, dur, type, freq, vol) {
    const ctx = this.audio.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.audio.music);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }
}
