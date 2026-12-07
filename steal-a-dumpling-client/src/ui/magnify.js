// Popups fit every screen size.
//
// --pop is a popup's size: each popup is laid out at its full design size and zoomed by --pop (see
// mobile.css), and its max sizes are written in those zoomed units (e.g. calc(92vh / var(--pop))).
//  1. The screen's --pop, on <html>, follows the window's size smoothly (no steps): smaller on
//     phones and small laptops, a little bigger on large monitors.
//  2. Every open popup is then checked against the room it has. If it would still poke out of the
//     screen (a short or narrow window, a wide shop with its side buttons), its own --pop is turned
//     down until it fits. The Lucky Wheel is grown or shrunk to fill the room it has.

const DESIGN_W = 1180; // wide screens: the widest popup (the shop with its side buttons) plus margins
const DESIGN_W_NARROW = 800; // 900px and narrower the popups switch to their one-column layouts
const DESIGN_H = 760;
const BASE_MIN = 0.45;
const BASE_MAX = 1.3;
const FIT_MIN = 0.28;
const FILL = '.wheel3d'; // popups that grow to fill the screen, not only shrink to fit it

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v) => Math.round(v * 1000) / 1000;

let base = 1;

function screenScale() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return round(clamp(Math.min(w / (w > 900 ? DESIGN_W : DESIGN_W_NARROW), h / DESIGN_H), BASE_MIN, BASE_MAX));
}

// how much an element is scaled by its own (pop-in) animation right now
function transformScale(el) {
  const t = getComputedStyle(el).transform;
  if (!t || t === 'none') return 1;
  const m = new DOMMatrixReadOnly(t);
  return Math.hypot(m.a, m.b) || 1;
}

function fit(el) {
  const back = el.parentElement;
  if (!back || !el.isConnected) return;
  const bs = getComputedStyle(back);
  const availW = back.clientWidth - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight) - 12;
  const availH = back.clientHeight - parseFloat(bs.paddingTop) - parseFloat(bs.paddingBottom) - 12;
  const own = parseFloat(el.style.getPropertyValue('--pop'));
  const z = own > 0 ? own : base;
  const r = el.getBoundingClientRect();
  const s = transformScale(el);
  const w = r.width / s / z; // the popup's size at zoom 1
  const h = r.height / s / z;
  if (!(w > 0 && h > 0 && availW > 0 && availH > 0)) return;
  const room = Math.min(availW / w, availH / h);
  const next = round(el.matches(FILL) ? clamp(room, FIT_MIN, BASE_MAX) : clamp(Math.min(base, room), FIT_MIN, base));
  if (Math.abs(next - z) < 0.01) return;
  if (next === base) el.style.removeProperty('--pop');
  else el.style.setProperty('--pop', String(next));
}

const pending = new Set();
let frame = 0;
function schedule(el) {
  pending.add(el);
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const els = [...pending];
    pending.clear();
    els.forEach(fit);
  });
}

const watched = new WeakSet();
const sizes = new ResizeObserver((entries) => entries.forEach((e) => schedule(e.target)));
const popups = () => document.querySelectorAll('.pop-backdrop > *');

function watchNew() {
  popups().forEach((el) => {
    if (watched.has(el)) return;
    watched.add(el);
    sizes.observe(el);
    // measured again once the pop-in animation has finished
    el.addEventListener('animationend', (e) => { if (e.target === el) schedule(el); });
    schedule(el);
  });
}

function onResize() {
  base = screenScale();
  document.documentElement.style.setProperty('--pop', String(base));
  popups().forEach(schedule);
}

export function startMagnify() {
  onResize();
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  new MutationObserver(watchNew).observe(document.body, { childList: true, subtree: true });
  watchNew();
}
