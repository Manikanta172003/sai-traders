// "From the field to your home": the cart stays still, the drawn places slide past, and the wheels turn exactly as far as the road moves.
import {$, $$} from "./base.js";
import {add, on} from "./motion.js";

const STAY = 3600, LONG = 9000, EASE = "cubic-bezier(.45,.05,.35,1)";
const LOAD = [0, 1, 2, 2, ""];                       // sheaves, dry paddy, bags, bags, delivered
const LOOK = [.81, .89, 1, .61, .89];                 // on phones: which part of each picture to show, 0 left, 1 right
const stage = $(".stage"), track = $(".track"), cart = $(".bandi"), wheel = $(".bandi .wheel"), scenes = $$(".scene"), stops = $$("[data-stop]"), N = stops.length;
let i = 0, x = 0, angle = 0, moving = [], timer = 0, stay = STAY, running = false;

const spot = k => { const w = scenes[0].offsetWidth; return -(k * w + LOOK[k % N] * (w - stage.clientWidth)); };
const put = v => { x = v; track.style.transform = `translate3d(${v}px,0,0)`; };
const mark = () => { stops.forEach((b, k) => k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")); scenes.forEach((s, k) => s.classList.toggle("now", k % N === i)); };
const wait = ms => { clearTimeout(timer); timer = running ? setTimeout(() => go(i + 1), ms) : 0; };
const settle = () => { moving.forEach(a => a.cancel()); moving = []; cart.classList.remove("go"); };

async function go(k, ms = 2800) {
  if (moving.length) { put(new DOMMatrix(getComputedStyle(track).transform).m41); settle(); }
  if (k < 0) { put(spot(N)); k = N - 1; }             // back from the first place to the last one
  const to = spot(k), turn = (x - to) / (wheel.offsetWidth / 2) * 180 / Math.PI, from = x, was = angle;
  i = k % N; mark(); clearTimeout(timer); angle = (was + turn) % 360; put(to); wheel.style.transform = `rotate(${angle}deg)`;
  if (on) {
    const how = {duration: ms, easing: EASE}; cart.classList.add("go");
    moving = [track.animate([{transform: `translate3d(${from}px,0,0)`}, {transform: `translate3d(${to}px,0,0)`}], how), wheel.animate([{transform: `rotate(${was}deg)`}, {transform: `rotate(${was + turn}deg)`}], how)];
    try { await moving[0].finished; } catch { return; } // another place was chosen on the way
    settle();
  }
  if (k === N) put(spot(0));                          // the sixth picture is the first one again
  cart.dataset.load = LOAD[i]; wait(stay); stay = STAY;
}
const choose = k => { stay = LONG; go(k, 1400); };    // stay longer where the visitor asked to stop

stops.forEach((b, k) => b.addEventListener("click", () => { if (k !== i) choose(k); else wait(LONG); }));
let down = null;
stage.addEventListener("pointerdown", e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
stage.addEventListener("pointerup", e => { if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null; if (Math.abs(dx) > 40 * (+document.documentElement.style.zoom || 1) && Math.abs(dx) > Math.abs(dy)) choose(i + (dx < 0 ? 1 : -1)); });
stage.addEventListener("pointercancel", () => { down = null; });
new ResizeObserver(() => { if (moving.length) { settle(); wait(STAY); } put(spot(i)); }).observe(stage);

new IntersectionObserver(([e], seen) => { if (e.isIntersecting) { $$("img", stage).forEach(m => { m.loading = "eager"; }); seen.disconnect(); } }, {rootMargin: "600px"}).observe(stage);
mark(); put(spot(0));
add(stage, () => { running = true; if (!moving.length) wait(STAY / 2); }, () => { running = false; clearTimeout(timer); if (!on) moving.forEach(a => a.finish()); }, "-20% 0px");
