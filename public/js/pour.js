// The rice pour. Every grain is a small photo of a real one, drawn at the full sharpness of the screen, so it is never blurred.
import {$} from "./base.js";
import {add, on} from "./motion.js";

const box = $(".pour"), air = $(".air"), heap = $(".heap"), CW = 112, CH = 44, COLS = 7, KINDS = 28, LEN = 104;   // the sheet: 7 x 4 grains, each 104 px long
const pen = air.getContext("2d"), R = Math.random, bell = () => (R() + R() + R() - 1.5) / 1.5;
const SHADE = [.5, .3, .13, 0];                      // back of the stream to the front
const MANY = [620, 380, 240, 240];                  // a slower phone gets fewer grains, then a little less sharpness, never a slower film
let tint = [], dark, k = 1, w = 0, h = 0, g = 21, grains = [], many = 0, clock = 0, last = 0, frame = 0, grown = 0, piled = "", late = 0, slow = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3 ? 1 : 0;

const sheet = (img, colour, a) => { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = img.width; c.height = img.height; x.drawImage(img, 0, 0); x.globalCompositeOperation = "source-atop"; x.globalAlpha = a; x.fillStyle = colour; x.fillRect(0, 0, c.width, c.height); return window.createImageBitmap ? createImageBitmap(c).catch(() => c) : c; };   // a bitmap draws several times faster than a canvas
const top = x => { const d = Math.abs(x - w / 2) / (heap.clientWidth * .235); return heap.clientHeight * .86 * Math.exp(-(d ** 1.55)); };
const ground = x => h - top(x) + heap.clientHeight * .64 * (1 - grown);
const flat = a => Math.hypot(Math.cos(a), .32 * Math.sin(a));       // a grain seen from its end looks short
function stamp(to, from, kind, x, y, turn, long, s) {
  const c = Math.cos(turn) * s, n = Math.sin(turn) * s; to.setTransform(c * long, n * long, -n, c, x * k, y * k);
  to.drawImage(from, kind % COLS * CW, (kind / COLS | 0) * CH, CW, CH, -CW / 2, -CH / 2, CW, CH);
}

/* ---------- the stream: slow motion, thick and close at the top, faster and thinner as it falls ---------- */
const FALL = 2.3, START = .42;
function drop(p, age) {
  const s = clock - age, stray = R() < .07;
  Object.assign(p, {age, hop: 0, kind: R() * KINDS | 0, mid: Math.sin(s * .9) * 5 + Math.sin(s * 2.3 + 1) * 3, off: stray ? (R() < .5 ? -1 : 1) * (.8 + R() * .7) : bell() * .78, wide: 1 + .16 * Math.sin(s * 1.7) + .1 * Math.sin(s * 4.1), turn: Math.PI / 2 + bell() * 1.3, spin: bell() * 3.2, tip: R() * 6.3, roll: bell() * 5, late: R() * .12, size: .88 + R() * .22});
}
function place(p) {
  const t = p.age / FALL - p.late, fast = START + (1 - START) * 2 * t, y = -g + (h + g) * (START * t + (1 - START) * t * t);
  p.x = w / 2 + p.mid + p.off * g * 1.75 * p.wide * Math.sqrt(START / Math.max(START, fast)); p.y = y;
}
function step(dt) {
  clock += dt; if (grown < 1) grown = Math.min(1, grown + dt / 14 * (1.6 - grown));
  for (let i = 0; i < many; i++) { const p = grains[i]; p.age += dt; p.turn += p.spin * dt; p.tip += p.roll * dt;
    if (p.hop) { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const f = ground(p.x) - 2; if (p.vy > 0 && p.y > f) { if (p.hop++ > 1) drop(p, 0); else { p.vy *= -.3; p.vx *= .8; p.y = f; p.spin *= .5; } } }
    else { place(p); if (p.y > ground(p.x) + 3) { if (R() < .3) { const side = p.x < w / 2 ? -1 : 1; p.hop = 1; p.y = ground(p.x); p.vx = side * (12 + R() * 78); p.vy = -40 - R() * 130; p.spin = side * (3 + R() * 7); } else drop(p, 0); } } }
}
function draw() {
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, air.width, air.height);
  for (let i = 0; i < many; i++) { const p = grains[i]; if (p.y > -g) stamp(pen, tint[i * 4 / many | 0], p.kind, p.x, p.y, p.turn, flat(p.tip), g * k / LEN * p.size); }
  heap.style.transform = `translate3d(0,${(64 * (1 - grown)).toFixed(2)}%,0)`;
}

/* ---------- the heap: drawn once ---------- */
function pile() {
  const W = heap.clientWidth, H = heap.clientHeight, to = heap.getContext("2d"), s = g * k / LEN, pts = [];
  heap.width = W * k; heap.height = H * k;
  const lift = x => H * .86 * Math.exp(-((Math.abs(x - W / 2) / (W * .235)) ** 1.55));
  for (let i = W * H / (g * g) * 13; i > 0; i--) { const x = R() * W, t = lift(x); if (t > 2) pts.push([R() * t, x, t]); }
  pts.sort((a, b) => b[0] - a[0]);
  to.fillStyle = "#A8958C"; to.beginPath(); to.moveTo(0, H * k); for (let x = 0; x <= W; x += 6) to.lineTo(x * k, (H - Math.max(0, lift(x) - g * .35)) * k); to.lineTo(W * k, H * k); to.fill();   // no gaps between the grains
  for (const [y, x, t] of pts) { const kind = R() * KINDS | 0, turn = bell() * .75 + (x < W / 2 ? -1 : 1) * .3, long = flat(R() * 3.1), edge = y / t > .93;
    to.globalAlpha = .42; stamp(to, dark, kind, x + .6, H - y + g * .1, turn, long, s * 1.06); to.globalAlpha = 1;
    stamp(to, tint[edge ? 2 : R() < .16 ? 1 : R() < .4 ? 2 : 3], kind, x, H - y, turn, long, s); }
}

function fit() {
  if (!tint.length || !box.clientWidth) return;
  const zoom = +document.documentElement.style.zoom || 1; k = Math.min(innerWidth < 900 || zoom > 1 ? 3 : 2, Math.max(1, devicePixelRatio * zoom)); if (slow > 2) k = Math.min(k, 2);
  w = air.clientWidth; h = air.clientHeight; g = w < 400 ? 21 : 30; air.width = w * k; air.height = h * k;
  const n = MANY[slow], old = grains.length;
  if (!old) { grains = Array.from({length: n}, () => ({})); for (const p of grains) drop(p, R() * FALL); }
  else if (old > n) grains = grains.filter((_, i) => i * n / old % 1 < n / old);                // thin out evenly, the rest keep falling
  many = grains.length; const size = [heap.clientWidth, heap.clientHeight, k].join(); if (size !== piled) { piled = size; pile(); }
  grains.forEach(p => { if (!p.hop) place(p); }); draw();
}
function tick(now) {
  frame = requestAnimationFrame(tick); const dt = (now - last) / 1000; last = now; if (dt > .25) return;   // back from another page: no jump
  if (dt > .034) { late += dt; if (late > .8 && slow < 3) { slow++; late = 0; fit(); } } else late = Math.max(0, late - dt / 2);
  step(dt); draw();
}

new IntersectionObserver(async ([e], io) => {
  if (!e.isIntersecting) return; io.disconnect();
  const img = new Image(); img.src = "/assets/motion/rice.webp"; try { await img.decode(); } catch { return; }
  [dark, ...tint] = await Promise.all([sheet(img, "#2A0610", 1), ...SHADE.map(a => sheet(img, "#4A1420", a))]); if (!on) grown = 1;
  let soon = 0; new ResizeObserver(() => { clearTimeout(soon); if (w) soon = setTimeout(fit, 150); else fit(); }).observe(box);
  add(box, () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }, () => { cancelAnimationFrame(frame); frame = 0; if (!on) { grown = 1; draw(); } }, "-200px 0px 0px");   // rests once only the heap is left on screen, so it never runs together with the journey below it
}, {rootMargin: "1800px"}).observe(box);
