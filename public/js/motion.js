// Moving backgrounds: the slow camera on the opening photo (in the css), the rice pour (pour.js), the paddy field and the journey (journey.js).
// They run only while on screen, a link in the footer stops all of them, and they stay still for people who ask for less motion.
import {$, $$, store, t, onLang} from "./base.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)"), net = navigator.connection;
const slowNet = !!net && (net.saveData || /(^|-)[23]g$/.test(net.effectiveType || ""));
let on = store.get("moving", null) ?? !calm.matches;   // what the visitor chose wins over the phone setting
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

/* ---------- one quiet link at the foot of the page, nothing on the pictures ---------- */
const link = $("[data-motion]");
const label = () => { if (link) { link.textContent = on ? t("Stop moving pictures", "కదిలే చిత్రాలు ఆపండి") : t("Show moving pictures", "కదిలే చిత్రాలు చూపండి"); link.hidden = false; } };
function setMotion(v, keep) { on = v; if (keep) store.set("moving", v); label(); syncAll(); }
link?.addEventListener("click", () => setMotion(!on, true));
calm.addEventListener("change", () => { if (store.get("moving", null) === null) setMotion(!calm.matches); });
document.addEventListener("visibilitychange", () => parts.forEach(sync));
onLang(label); label(); syncAll();
export {add, on, slowNet};
