// Keeps the game smooth on every device and connection.
//
// It measures frame times and the ping to the server, reads what the browser says about the device
// and network, and picks a quality tier. A drop happens fast (as soon as frames get slow), a rise
// only after a long smooth stretch, and a tier that caused a drop is not tried again for a while,
// so the quality never flip-flops. The player's Bloxity "graphics_quality" setting caps the tier.

export const TIERS = ['low', 'medium', 'high', 'ultra'];

// What each tier turns on. Game, Effects and the world read these.
// The game is never blurry: pixelRatio never goes BELOW 1 (the screen's own sharpness on a normal
// screen), and on sharp (high-DPI) screens the higher tiers use more of it. Weaker devices save their
// time on the expensive extras instead: shadows (drawn every frame a second time), how far you see,
// the sky decorations, sparkles and particles.
//   shadowEvery: redraw the shadows every N frames (2 = half the shadow cost; they are on the ground,
//                so the difference is hard to see)
//   floaters:    (unused: the candy islands and sky sweets were removed)
//   sparkles:    the magic dust around eggs on the ground and the giant trees
//   otherTrails: other players' trails (your own always shows; on every tier now: one small mesh each)
//   night:       the extra light in snow and rain (dark weather), so it looks good but never lags:
//                rings = how much brighter the glowing rings get, halo = how big the lamp halos grow,
//                lines = the frames' white edges glow, dustEvery = seconds between puffs of magic dust
//                drifting around the player (0 = none)
//   shadowStrength: how dark the shadows are (0..1): light on Medium, full on High and Ultra
//   farAnimEvery: things far from the player (guards, trees, other players, frames) animate every
//                N frames, with the time saved up so they never slow down; near the player always every frame
//   maxPixels:   the most pixels drawn per frame from the extra sharpness of sharp screens (the game
//                never draws FEWER than the screen's own pixels, see Game.updateResolution)
export const QUALITY = {
  low: {
    label: 'Low', pixelRatio: 1, maxPixels: Infinity, shadows: false, shadowStrength: 0, shadowSize: 0, shadowRange: 0, shadowEvery: 1,
    drawDistance: 170, particles: 0.3, smoke: false, dust: false, floaters: false, cameraShake: false, petLabels: false,
    farAnimEvery: 3, sparkles: false, otherTrails: true, night: { rings: 0.6, halo: 0.4, lines: false, dustEvery: 0 },
  },
  medium: {
    label: 'Medium', pixelRatio: 1.25, maxPixels: 3.2e6, shadows: true, shadowStrength: 0.45, shadowSize: 1024, shadowRange: 100, shadowEvery: 2,
    drawDistance: 360, particles: 0.6, smoke: true, dust: false, floaters: true, cameraShake: false, petLabels: true,
    farAnimEvery: 2, sparkles: true, otherTrails: true, night: { rings: 0.85, halo: 0.7, lines: true, dustEvery: 0.7 },
  },
  high: {
    label: 'High', pixelRatio: 1.75, maxPixels: 4.6e6, shadows: true, shadowStrength: 0.8, shadowSize: 2048, shadowRange: 200, shadowEvery: 1,
    drawDistance: 560, particles: 1, smoke: true, dust: true, floaters: true, cameraShake: true, petLabels: true,
    farAnimEvery: 1, sparkles: true, otherTrails: true, night: { rings: 1, halo: 1, lines: true, dustEvery: 0.35 },
  },
  ultra: {
    label: 'Ultra', pixelRatio: 2, maxPixels: 7.5e6, shadows: true, shadowStrength: 0.9, shadowSize: 4096, shadowRange: 280, shadowEvery: 1,
    drawDistance: Infinity, particles: 1.5, smoke: true, dust: true, floaters: true, cameraShake: true, petLabels: true,
    farAnimEvery: 1, sparkles: true, otherTrails: true, night: { rings: 1, halo: 1.2, lines: true, dustEvery: 0.22 },
  },
};

// How often positions are sent, and how smoothly others move, for each network grade.
export const NETWORK = {
  good: { label: 'Good', sendInterval: 0.1, smoothing: 12 },
  fair: { label: 'Fair', sendInterval: 0.14, smoothing: 8 },
  poor: { label: 'Poor', sendInterval: 0.2, smoothing: 5 },
  // the ping jumps around a lot or answers go missing: the signal can't be trusted, so the game
  // runs on Low (the least work for the device) until it has been steady for a while
  unstable: { label: 'Unstable', sendInterval: 0.2, smoothing: 4 },
};
// The most the graphics may use for each signal: a good signal allows everything (the device's
// frame rate decides), a fair one up to Medium, a poor or unstable one Low. Whatever the tier, the
// picture stays sharp (see Game.updateResolution): only shadows, distance and extras change.
const NETWORK_CAP = { good: 3, fair: 1, poor: 0, unstable: 0 };
const JITTER_UNSTABLE = 90;    // ms: average jump between pings above this = unstable
const LOST_AFTER = 4000;       // ms: a ping with no answer by then counts as lost
const STEADY_FOR = 20;         // seconds of steady signal before an unstable grade is lifted

const WINDOW_SECONDS = 2;      // frame times looked at for each decision
const SLOW_FPS = 42;           // below this (or long frame spikes) the tier drops
const SMOOTH_FPS = 56;         // at or above this for a while the tier may rise
const SPIKE_MS = 45;           // the slowest 5% of frames must stay under this
const DROP_AFTER = 0.8;        // seconds of slow frames before dropping (quickly: a slow stretch is lag the player feels)
const RISE_AFTER = 10;         // seconds of smooth frames before rising
const BLOCK_RISE_SECONDS = 90; // a tier that was too heavy is not retried for this long
const PING_EVERY = 2;          // seconds
const SETTING_CAP = { Low: 'low', Medium: 'medium', High: 'ultra' };

const clampTier = (i) => Math.max(0, Math.min(TIERS.length - 1, i));

// Graphics chips built into the processor (laptops, phones, tablets): good, but not for the
// heaviest settings, so the game starts lower on them and only rises if frames stay smooth.
const SHARED_GPU = /intel|iris|uhd|hd graphics|mali|adreno|powervr|apple gpu|videocore|swiftshader|llvmpipe|microsoft basic/i;

// A first guess from the hardware, before any frame is measured.
function guessTier(gpu = '') {
  if (SHARED_GPU.test(gpu)) {
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
    return mobile || /swiftshader|llvmpipe|basic/i.test(gpu) ? 'low' : 'medium';
  }
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
  if (navigator.connection?.saveData) return 'low';
  if (mobile) return memory >= 6 && cores >= 8 ? 'medium' : 'low';
  if (cores >= 8 && memory >= 8) return 'high';
  return 'medium';
}

function connectionGrade() {
  const c = navigator.connection;
  if (!c) return null;
  if (c.saveData || c.effectiveType === 'slow-2g' || c.effectiveType === '2g') return 'poor';
  if (c.effectiveType === '3g' || (c.downlink && c.downlink < 1.5)) return 'fair';
  return null; // unknown or fine: let the ping decide
}

export class QualityManager {
  // gpu: the graphics chip's name (WEBGL_debug_renderer_info), to pick a safe first tier
  constructor({ onTier, onNetwork, gpu = '' }) {
    this.onTier = onTier;
    this.onNetwork = onNetwork;
    this.cap = TIERS.length - 1;
    this.tierIndex = TIERS.indexOf(guessTier(gpu));
    this.frames = [];          // recent frame times in ms
    this.slowFor = 0;
    this.smoothFor = 0;
    this.blockedAbove = {};    // tier index -> time until which rising into it is blocked
    this.clock = 0;
    this.fps = 60;
    this.ping = null;
    this.network = 'good';
    this.pingTimer = 0;
    this.decideTimer = 0;
    this.jitter = 0;           // average change between one ping and the next (ms)
    this.pending = [];         // pings sent and not yet answered (send times)
    this.lost = 0;             // recent lost pings (fades out)
    this.unstableUntil = 0;
    this.onConnection = () => this.updateNetwork();
    navigator.connection?.addEventListener?.('change', this.onConnection);
  }

  get tier() {
    return TIERS[this.tierIndex];
  }

  get settings() {
    return QUALITY[this.tier];
  }

  start() {
    this.onTier(this.tier, QUALITY[this.tier]);
    this.updateNetwork();
  }

  // The Bloxity graphics setting is the most the auto quality may use.
  setCap(setting) {
    this.cap = TIERS.indexOf(SETTING_CAP[setting] || 'ultra');
    if (this.tierIndex > this.cap) this.setTier(this.cap);
  }

  // the most this device may use right now: the player's setting and the signal
  get limit() {
    return Math.min(this.cap, NETWORK_CAP[this.network] ?? 3);
  }

  setTier(index) {
    index = clampTier(Math.min(index, this.limit));
    if (index === this.tierIndex) return;
    this.tierIndex = index;
    this.slowFor = 0;
    this.smoothFor = 0;
    this.frames.length = 0;
    this.onTier(this.tier, QUALITY[this.tier]);
  }

  // Call every frame with the real (unclamped) frame time in seconds.
  frame(dt, sendPing) {
    this.clock += dt;
    if (dt > 1) return; // the tab was hidden or the game was loading: not a real frame
    if (this.clock < (this.settleUntil || 0)) return; // just resized: those frames say nothing
    this.frames.push(Math.min(250, dt * 1000));
    const keep = Math.max(30, Math.round(WINDOW_SECONDS * 60));
    if (this.frames.length > keep) this.frames.splice(0, this.frames.length - keep);

    this.pingTimer += dt;
    if (this.pingTimer >= PING_EVERY) {
      this.pingTimer = 0;
      const now = performance.now();
      // pings never answered: lost
      while (this.pending.length && now - this.pending[0] > LOST_AFTER) {
        this.pending.shift();
        this.lost += 1;
        this.updateNetwork();
      }
      this.lost = Math.max(0, this.lost - 0.25); // slowly forgotten (about 8 pings)
      if (this.pending.length < 8) this.pending.push(now);
      sendPing(now);
    }

    this.decideTimer += dt;
    if (this.decideTimer < 0.5 || this.frames.length < 20) return;
    const step = this.decideTimer;
    this.decideTimer = 0;

    const sorted = [...this.frames].sort((a, b) => a - b);
    const average = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const spike = sorted[Math.floor(sorted.length * 0.95)];
    this.fps = 1000 / average;

    const slow = this.fps < SLOW_FPS || spike > SPIKE_MS;
    const smooth = this.fps >= SMOOTH_FPS && spike < SPIKE_MS * 0.6;
    this.slowFor = slow ? this.slowFor + step : 0;
    this.smoothFor = smooth ? this.smoothFor + step : 0;

    if (this.slowFor >= DROP_AFTER && this.tierIndex > 0) {
      this.blockedAbove[this.tierIndex] = this.clock + BLOCK_RISE_SECONDS;
      this.setTier(this.tierIndex - 1);
    } else if (this.smoothFor >= RISE_AFTER && this.tierIndex < this.limit) {
      const next = this.tierIndex + 1;
      if ((this.blockedAbove[next] || 0) < this.clock) this.setTier(next);
      else this.smoothFor = 0;
    }
  }

  // The picture was just rebuilt (new size or sharpness): ignore the next second of frames, so one
  // slow frame from the resize does not lower the quality (and block it from coming back).
  settle() {
    this.frames.length = 0;
    this.slowFor = 0;
    this.smoothFor = 0;
    this.settleUntil = this.clock + 1;
  }

  // The server answered our ping.
  pong(sentAt) {
    const rtt = performance.now() - sentAt;
    const i = this.pending.indexOf(sentAt);
    if (i >= 0) this.pending.splice(i, 1);
    if (this.ping !== null) this.jitter = this.jitter * 0.75 + Math.abs(rtt - this.ping) * 0.25;
    this.ping = this.ping === null ? rtt : this.ping * 0.7 + rtt * 0.3;
    this.updateNetwork();
  }

  updateNetwork() {
    const byPing = this.ping === null ? 'good' : this.ping > 260 ? 'poor' : this.ping > 130 ? 'fair' : 'good';
    const byConnection = connectionGrade();
    const order = ['good', 'fair', 'poor'];
    let grade = order[Math.max(order.indexOf(byPing), byConnection ? order.indexOf(byConnection) : 0)];
    // a shaky signal (big jumps, lost answers) is treated as unstable, and stays so until steady for a while
    if (this.jitter > JITTER_UNSTABLE || this.lost >= 2) this.unstableUntil = this.clock + STEADY_FOR;
    if (this.clock < this.unstableUntil) grade = 'unstable';
    if (grade !== this.network) {
      this.network = grade;
      // a worse signal lowers the graphics at once, so the device has more time for the network;
      // a better one lets the tier rise again (one step at a time, only while frames stay smooth)
      if (this.tierIndex > this.limit) this.setTier(this.limit);
      this.smoothFor = 0;
    }
    this.onNetwork(this.network, NETWORK[this.network]);
  }

  dispose() {
    navigator.connection?.removeEventListener?.('change', this.onConnection);
  }
}
