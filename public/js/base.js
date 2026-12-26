// Shared by every page: language, shop details, opening hours, small helpers
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
export const rupee = n => "₹" + Number(n).toLocaleString("en-IN");
export const icon = n => `<svg class="ic" aria-hidden="true"><use href="/assets/icons.svg#${n}"/></svg>`;
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep going without saving */ } }
};
// The first set of bag drawings showed wheat. Saved lists still name those files, so they are pointed to the new set.
export const newBag = s => s.replace(/^\/assets\/bags\//, "/assets/sacks/");
export const niceKg = n => String(Math.round(n * 100) / 100);
export const phoneText = p => `${p.slice(0, 5)} ${p.slice(5)}`;
export const waLink = (p, text) => `https://wa.me/91${p}${text ? "?text=" + encodeURIComponent(text) : ""}`;

/* ---------- language ---------- */
const asked = new URLSearchParams(location.search).get("lang");
let lang = ["en", "te"].includes(asked) ? asked : store.get("lang", (navigator.language || "").startsWith("te") ? "te" : "en");
const watchers = [];
export const isTe = () => lang === "te";
export const t = (en, te) => (lang === "te" && te) || en;
export const onLang = f => { watchers.push(f); };
function applyLang() {
  document.documentElement.lang = lang;
  for (const el of $$("[data-te]")) { el.dataset.en ??= el.innerHTML; el.innerHTML = lang === "te" ? el.dataset.te : el.dataset.en; }
  for (const el of $$("[data-te-alt]")) { el.dataset.enAlt ??= el.alt; el.alt = lang === "te" ? el.dataset.teAlt : el.dataset.enAlt; }
  for (const el of $$("[data-te-label]")) { el.dataset.enLabel ??= el.getAttribute("aria-label") || ""; el.setAttribute("aria-label", lang === "te" ? el.dataset.teLabel : el.dataset.enLabel); }
  for (const b of $$("[data-lang]")) b.setAttribute("aria-pressed", b.dataset.lang === lang);
  watchers.forEach(f => f());
}
export function setLang(l) { lang = l; store.set("lang", l); applyLang(); }

/* ---------- shop details ---------- */
export let shop = null;
const mins = s => { const [h, m] = s.split(":"); return h * 60 + +m; };
const PARTS = [[4, "తెల్లవారుజామున"], [5, "ఉదయం"], [12, "మధ్యాహ్నం"], [16, "సాయంత్రం"], [19, "రాత్రి"]]; // how the hours are said in Telugu
export const clock = s => { const m = mins(s), h = Math.floor(m / 60), r = m % 60, n = `${h % 12 || 12}${r ? ":" + String(r).padStart(2, "0") : ""}`; return t(`${n} ${h < 12 ? "AM" : "PM"}`, `${PARTS.findLast(p => h >= p[0])?.[1] || "రాత్రి"} ${n}`); };
export const hoursText = () => shop.hours.map(h => t(`${clock(h[0])} to ${clock(h[1])}`, `${clock(h[0])} నుండి ${clock(h[1])} వరకు`).replace(/ (AM|PM)/g, "\u00a0$1")).join(t(" and ", ", "));
// Opening state in Indian time, whatever clock the visitor's phone uses
export function openState(s = shop, now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60000), day = ist.getUTCDay(), m = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const shut = d => s.closedDays.includes(d % 7), hours = [...s.hours].sort();
  if (!shut(day)) {
    const cur = hours.find(h => m >= mins(h[0]) && m < mins(h[1]));
    if (cur) return {open: true, at: cur[1]};
    const next = hours.find(h => m < mins(h[0]));
    if (next) return {open: false, at: next[0], days: 0};
  }
  for (let d = 1; d <= 7; d++) if (!shut(day + d)) return {open: false, at: hours[0][0], days: d, day: (day + d) % 7};
  return {open: false};
}
const DAYS = [["Sunday", "ఆదివారం"], ["Monday", "సోమవారం"], ["Tuesday", "మంగళవారం"], ["Wednesday", "బుధవారం"], ["Thursday", "గురువారం"], ["Friday", "శుక్రవారం"], ["Saturday", "శనివారం"]];
export function openText() {
  const o = openState(); if (!o.at) return t("Closed", "మూసి ఉంది");
  if (o.open) return t(`Open now, until ${clock(o.at)}`, `ఇప్పుడు తెరిచి ఉంది, ${clock(o.at)} వరకు`);
  const when = o.days === 0 ? "" : o.days === 1 ? t(" tomorrow", "రేపు ") : t(` on ${DAYS[o.day][0]}`, `${DAYS[o.day][1]} `);
  return t(`Closed now, opens at ${clock(o.at)}${when}`, `ఇప్పుడు మూసి ఉంది, ${when}${clock(o.at)}కు తెరుస్తాము`);
}
function applyShop() {
  if (!shop) return;
  const main = shop.phones[0], put = (k, f) => $$(`[data-shop="${k}"]`).forEach(f);
  put("call", a => { a.href = `tel:+91${main}`; });
  put("phone", el => { el.textContent = phoneText(main); });
  put("wa", a => { a.href = waLink(shop.whatsapp, t("Hello Sai Traders, I want to ask about rice.", "నమస్తే సాయి ట్రేడర్స్, బియ్యం గురించి అడగాలి.")); });
  put("phones", el => { el.innerHTML = shop.phones.map(p => `<span class="ph"><a href="tel:+91${p}">${phoneText(p)}</a><a class="wa" href="${waLink(p, t("Hello Sai Traders, I want to ask about rice.", "నమస్తే సాయి ట్రేడర్స్, బియ్యం గురించి అడగాలి."))}" target="_blank" rel="noopener" aria-label="${t("WhatsApp", "వాట్సాప్")} ${phoneText(p)}">${icon("whatsapp-logo-fill")}${t("WhatsApp", "వాట్సాప్")}</a></span>`).join(""); });
  put("address", el => { el.textContent = t(shop.address, shop.addressTe); });
  put("map", a => { a.href = shop.mapUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Mandi Bazaar, Old Market, Kadapa, Andhra Pradesh 516001"); });
  put("hours", el => { el.innerHTML = shop.hours.map(h => `<span>${t(`${clock(h[0])} to ${clock(h[1])}`, `${clock(h[0])} నుండి ${clock(h[1])} వరకు`)}</span>`).join("") + (shop.closedDays.length ? `<span>${t("Closed on ", "సెలవు: ")}${shop.closedDays.map(d => t(...DAYS[d])).join(", ")}</span>` : `<span>${t("Open every day", "ప్రతి రోజూ తెరిచి ఉంటుంది")}</span>`); });
  put("open", el => { el.textContent = openText(); el.classList.toggle("is-open", openState().open); });
  // an FSSAI number that starts with 2 is a registration, 1 is a licence
  const papers = [shop.legalName && [t("Registered name", "నమోదైన పేరు"), shop.legalName], shop.gst && [t("GST number", "GST నంబర్"), shop.gst], shop.fssai && [shop.fssai[0] === "2" ? t("FSSAI registration", "FSSAI రిజిస్ట్రేషన్") : t("FSSAI licence", "FSSAI లైసెన్స్"), shop.fssai]].filter(Boolean);
  put("papers", el => { el.hidden = !papers.length; }); // nothing is shown until the owner has filled a number in
  put("gst", el => { el.hidden = !papers.length; el.innerHTML = papers.map(([k, v]) => `<span>${k}: <b>${esc(v)}</b></span>`).join(""); });
  put("gst-check", a => { a.hidden = !shop.gst; });
  put("care", el => { el.hidden = !shop.care; el.textContent = t(`Ask for ${shop.care}, who looks after complaints.`, `ఫిర్యాదులు చూసేది: ${shop.care}.`); });
  put("courier", el => { el.hidden = !(shop.courierOn && shop.courier?.length); });
  const n = t(shop.notice, shop.noticeTe);
  put("notice", el => { el.hidden = !n; el.textContent = n; });
}
export async function loadCatalog() {
  let cat;
  for (const url of ["/api/catalog", "/data/catalog.json"]) {
    try { const r = await fetch(url); if (r.ok) { cat = await r.json(); break; } } catch { /* try the copy shipped with the site */ }
  }
  if (!cat) return null;
  cat.products = cat.products.filter(p => !p.hidden); shop = cat.shop;
  for (const p of cat.products) p.photos = p.photos.map(newBag); applyShop();
  return cat;
}

/* ---------- start ---------- */
document.addEventListener("click", e => { const b = e.target.closest("[data-lang]"); if (b) setLang(b.dataset.lang); });
onLang(applyShop); applyLang();
setInterval(applyShop, 60000);
$$("[data-year]").forEach(el => { el.textContent = new Date().getFullYear(); });
