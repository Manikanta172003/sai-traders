// Moving backgrounds: the slow camera on the opening photo (in the css), the rice pour, the paddy field and the journey (journey.js).
// They run only while on screen, one button stops all of them, and they stay still for people who ask for less motion.
import {$$, store, t, onLang, icon} from "./base.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)"), net = navigator.connection;
const slowNet = !!net && (net.saveData || /(^|-)[23]g$/.test(net.effectiveType || ""));
let on = store.get("motion", null) ?? !calm.matches;   // what the visitor chose wins over the phone setting
const parts = [];                                   // {el, seen, run(), rest()}
const sync = p => (on && p.seen && !document.hidden ? p.run() : p.rest());
const syncAll = () => { document.documentElement.classList.toggle("moving", on); parts.forEach(sync); };
function add(el, run, rest, margin = "0px") {
  const p = {el, seen: false, run, rest}; parts.push(p);
  new IntersectionObserver(([e]) => { p.seen = e.isIntersecting; sync(p); }, {rootMargin: margin}).observe(el);
}

/* ---------- film loops: the still picture is always there, the film fades in over it ---------- */
for (const box of $$("[data-film]")) {
  let film;
  add(box, () => {
    if (slowNet) return;
    if (!film) {
      film = Object.assign(document.createElement("video"), {muted: true, loop: true, playsInline: true, src: matchMedia("(max-width: 599px), (max-device-width: 599px)").matches && box.dataset.filmSmall || box.dataset.film});
      film.setAttribute("aria-hidden", "true"); film.tabIndex = -1;
      film.addEventListener("playing", () => film.classList.add("on"), {once: true}); box.append(film);
    }
    film.play().catch(() => { /* battery saver: the still picture stays */ });
  }, () => film?.pause(), "200px 0px");
}

/* ---------- one button, shown on each moving section ---------- */
const buttons = $$("[data-motion]");
const label = () => { for (const b of buttons) {
  b.classList.toggle("off", !on); b.innerHTML = on ? icon("pause-fill") : icon("play-fill") + `<span>${t("Play motion", "కదలిక చూడండి")}</span>`;
  if (on) b.setAttribute("aria-label", t("Stop moving pictures", "కదిలే చిత్రాలు ఆపండి")); else b.removeAttribute("aria-label");
  b.hidden = false; } };
function setMotion(v, keep) { on = v; if (keep) store.set("motion", v); label(); syncAll(); }
for (const b of buttons) b.addEventListener("click", () => setMotion(!on, true));
calm.addEventListener("change", () => { if (store.get("motion", null) === null) setMotion(!calm.matches); });
document.addEventListener("visibilitychange", () => parts.forEach(sync));
onLang(label); label(); syncAll();
export {add, on, slowNet};
