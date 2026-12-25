// Shop details, items, gallery, videos and reviews are stored as one JSON value in Workers KV.
export const CATALOG_KEY = "catalog.json";
const MAX_PHOTOS = 6;

const defaults = async (env, request) => (await env.ASSETS.fetch(new URL("/data/catalog.json", request.url))).json();

export async function readCatalog(env, request) {
  const saved = env.STORE ? await env.STORE.get(CATALOG_KEY, "json") : null;
  if (!saved) return defaults(env, request); // nothing saved yet: use the list shipped with the site
  if (!Array.isArray(saved.shop?.courier)) { const {shop} = await defaults(env, request); saved.shop = {...saved.shop, courier: shop.courier, courierOn: shop.courierOn}; } // saved before courier costs existed
  return saved;
}

const str = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
const src = v => (typeof v === "string" && /^\/(?!\/)[\w\-./%]+$/.test(v) && !v.includes("..") && v.length <= 300) ? v : "";
const id = v => typeof v === "string" && /^[a-z0-9-]{1,60}$/.test(v) ? v : crypto.randomUUID().slice(0, 12);
const empty = v => v === null || v === undefined || v === "";
const list = (v, max) => (Array.isArray(v) ? v : []).filter(x => x && typeof x === "object").slice(0, max);
const phone = v => { const d = String(v ?? "").replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, ""); return /^[6-9]\d{9}$/.test(d) ? d : ""; };
const pick = v => typeof v === "string" && /^[a-z0-9]{1,12}$/.test(v) ? v : ""; // choices listed in public/js/about.js
const link = v => { try { const u = new URL(String(v)); return u.protocol === "https:" ? u.href.slice(0, 500) : ""; } catch { return ""; } };

// The last letter of a GST number is worked out from the other 14, so a typing mistake is caught here
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export function gstOk(g) {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(g)) return false;
  const sum = [...g.slice(0, 14)].reduce((a, c, i) => { const n = DIGITS.indexOf(c) * (i % 2 ? 2 : 1); return a + Math.floor(n / 36) + n % 36; }, 0);
  return g[14] === DIGITS[(36 - sum % 36) % 36];
}

function cleanShop(s = {}) {
  const phones = (Array.isArray(s.phones) ? s.phones : []).filter(p => !empty(p));
  if (!phones.length || phones.length > 3 || !phones.every(phone)) return {error: "Enter 10 digit mobile numbers."};
  if (!phone(s.whatsapp)) return {error: "Choose the WhatsApp number that receives orders."};
  const time = /^([01]\d|2[0-3]):[0-5]\d$/, hours = [];
  for (const h of (Array.isArray(s.hours) ? s.hours : []).slice(0, 3)) {
    if (!Array.isArray(h) || !time.test(h[0]) || !time.test(h[1]) || h[0] >= h[1]) return {error: "Check the opening hours. Closing time must be after opening time."};
    hours.push([h[0], h[1]]);
  }
  if (!hours.length) return {error: "Add at least one opening time."};
  if (!str(s.address, 300)) return {error: "Enter the shop address."};
  if (!empty(s.mapUrl) && !link(s.mapUrl)) return {error: "The map link must start with https://"};
  const gst = str(s.gst, 20).toUpperCase().replace(/\s/g, "");
  if (gst && !gstOk(gst)) return {error: "Check the GST number. It has 15 letters and digits, and one of these looks wrong."};
  const fssai = str(s.fssai, 20).replace(/\s/g, "");
  if (fssai && !/^[12]\d{13}$/.test(fssai)) return {error: "Check the FSSAI number. It has 14 digits."};
  const courier = [], towns = new Set();
  for (const c of list(s.courier, 80)) {
    const place = str(c.place, 40), rs = Math.round(Number(c.rs)); if (!place && empty(c.rs)) continue;
    if (!place) return {error: "Every courier charge needs a town."};
    if (empty(c.rs) || !(rs >= 0 && rs <= 100000)) return {error: `Check the courier charge for ${place}. Use digits only.`};
    if (towns.has(place.toLowerCase())) return {error: `${place} is in the courier list twice.`};
    towns.add(place.toLowerCase()); courier.push({place, placeTe: str(c.placeTe, 40), rs});
  }
  return {shop: {
    phones: phones.map(phone), whatsapp: phone(s.whatsapp), hours,
    closedDays: [...new Set((Array.isArray(s.closedDays) ? s.closedDays : []).map(Number).filter(d => d >= 0 && d <= 6))],
    address: str(s.address, 300), addressTe: str(s.addressTe, 300), mapUrl: link(s.mapUrl), gst, fssai,
    legalName: str(s.legalName, 80), care: str(s.care, 60), upiName: str(s.upiName, 60), courierOn: !!s.courierOn, courier,
    notice: str(s.notice, 200), noticeTe: str(s.noticeTe, 200), samplePrices: !!s.samplePrices, pricesAt: str(s.pricesAt, 30)
  }};
}

// Accept only known fields with sane limits; returns {catalog} or {error}
export function cleanCatalog(input) {
  if (!input || !Array.isArray(input.products)) return {error: "The items are missing."};
  if (input.products.length > 200) return {error: "Too many items (200 at most)."};
  const {shop, error} = cleanShop(input.shop);
  if (error) return {error};
  const products = [], seen = new Set();
  for (const p of input.products) {
    const name = str(p?.name, 80);
    if (!name) return {error: "Every item needs a name."};
    const kg = Math.round(Number(p.kg) * 100) / 100;
    if (!(kg > 0 && kg <= 200)) return {error: `Check the bag weight for "${name}".`};
    // Empty price: customers see "Ask for today's price". Empty online price: no saving is shown.
    const money = v => empty(v) ? null : Math.round(Number(v));
    const price = money(p.price), online = money(p.online);
    if (price !== null && !(price > 0 && price <= 1000000)) return {error: `Check our price for "${name}".`};
    if (online !== null && !(online > 0 && online <= 1000000)) return {error: `Check the online price for "${name}".`};
    const photos = [...new Set((Array.isArray(p.photos) ? p.photos : []).map(src).filter(Boolean))].slice(0, MAX_PHOTOS);
    if (!photos.length) return {error: `Add a picture for "${name}".`};
    let pid = id(p.id); if (seen.has(pid)) pid = crypto.randomUUID().slice(0, 12); seen.add(pid);
    products.push({id: pid, name, nameTe: str(p.nameTe, 80), type: str(p.type, 40) || "Other", typeTe: str(p.typeTe, 40), brand: str(p.brand, 60),
      desc: str(p.desc, 400), descTe: str(p.descTe, 400), grain: pick(p.grain), age: pick(p.age), use: pick(p.use), kg, price, online, stock: p.stock !== false, hidden: !!p.hidden, photos});
  }
  const gallery = list(input.gallery, 60).filter(g => src(g.src)).map(g => ({id: id(g.id), src: src(g.src), alt: str(g.alt, 140), altTe: str(g.altTe, 140)}));
  const yt = v => (typeof v === "string" && /^[\w-]{11}$/.test(v)) ? v : "";
  const videos = list(input.videos, 20).filter(v => src(v.src) || yt(v.youtube))
    .map(v => yt(v.youtube) ? {id: id(v.id), youtube: yt(v.youtube), wide: !!v.wide, title: str(v.title, 100), titleTe: str(v.titleTe, 100)}
                            : {id: id(v.id), src: src(v.src), title: str(v.title, 100), titleTe: str(v.titleTe, 100)});
  const reviews = list(input.reviews, 100)
    .map(r => ({id: id(r.id), name: str(r.name, 60), place: str(r.place, 60), rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))), text: str(r.text, 500)}))
    .filter(r => r.name && r.text);
  return {catalog: {shop, products, gallery, videos, reviews, updated: new Date().toISOString()}};
}

// Remember the day prices last changed, so customers can see how fresh they are
export function stampPrices(before, after) {
  const key = c => (c.products || []).map(p => `${p.id}:${p.price}`).sort().join();
  after.shop.pricesAt = key(before) === key(after) ? (before.shop?.pricesAt || "") : after.updated;
  return after;
}
