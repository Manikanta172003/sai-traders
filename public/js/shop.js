// The shop page: items, cart, WhatsApp order, "did you buy it?", bag calculator
import {$, $$, esc, rupee, icon, store, niceKg, phoneText, waLink, t, isTe, onLang, shop, loadCatalog, hoursText, openState} from "/js/base.js";
import {ABOUT} from "/js/about.js";

const MAX = 200, BULK = 5, FEW = 5, HOUR = 3600e3;
let items = [], cat = null, filter = "", cart = store.get("cart", {}), sent = false;
const byId = id => items.find(p => p.id === id);
const most = p => Math.min(MAX, p.left ?? MAX); // "left" comes only for items that are running low
const few = p => p.stock && p.left <= FEW ? `<p class="few">${p.left === 1 ? t("Only 1 bag left", "ఒక్క బస్తానే ఉంది") : t(`Only ${p.left} bags left`, `${p.left} బస్తాలే ఉన్నాయి`)}</p>` : "";
const nm = p => t(p.name, p.nameTe), sub = p => isTe() ? p.name : p.nameTe;
// Whole percent, rounded down so a saving is never overstated. While the prices are samples there is nothing real to compare, so none is shown.
export const saving = p => !shop?.samplePrices && p.price && p.online > p.price ? {rs: p.online - p.price, pct: Math.floor((p.online - p.price) / p.online * 100)} : null;

/* ---------- prices ---------- */
function priceHtml(p) {
  if (!p.price) return `<a class="ask" href="${esc(waLink(shop?.whatsapp || "9440074215", t(`Hello Sai Traders, what is today's price of ${p.name}, ${niceKg(p.kg)} kg bag?`, `నమస్తే సాయి ట్రేడర్స్, ${p.nameTe || p.name} ${niceKg(p.kg)} కిలోల బస్తా ఈ రోజు ధర ఎంత?`)))}" target="_blank" rel="noopener">${icon("whatsapp-logo-fill")}<span>${t("Ask for today's price", "ఈ రోజు ధర అడగండి")}</span></a>`;
  const s = saving(p);
  return `<p class="price"><b>${rupee(p.price)}</b>${s ? ` <s><span class="vh">${t("Online price", "ఆన్‌లైన్ ధర")} </span>${rupee(p.online)}</s>` : ""}</p>
    <p class="under">${rupee(Math.round(p.price / p.kg * 10) / 10)} ${t("a kg", "కిలోకు")}${s && s.pct ? `<span class="save">${t(`${s.pct}% less than online`, `ఆన్‌లైన్ కంటే ${s.pct}% తక్కువ`)}</span>` : ""}</p>`;
}
const stepper = (n, label) => `<button type="button" data-step="-1" aria-label="${esc(t("One less", "ఒకటి తగ్గించు"))}">${icon("minus-bold")}</button><input type="text" inputmode="numeric" value="${n}" maxlength="3" aria-label="${esc(label)}"><button type="button" data-step="1" aria-label="${esc(t("One more", "ఒకటి పెంచు"))}">${icon("plus-bold")}</button>`;
function buyHtml(p) {
  if (!p.stock) return `<button class="btn btn-line wide" type="button" disabled>${t("Out of stock", "ప్రస్తుతం లేదు")}</button>`;
  const n = cart[p.id];
  return n ? `<span class="stepper" data-id="${p.id}" role="group">${stepper(n, t(`Bags of ${p.name}`, `${p.nameTe || p.name} బస్తాలు`))}</span>`
    : `<button class="btn btn-main wide" type="button" data-add="${p.id}"><span class="vh">${esc(nm(p))}: </span>${t("Add bag", "బస్తా కావాలి")}</button>`;
}

/* ---------- list ---------- */
const small = s => s.replace(/^(\/assets\/bags\/\w+)\.webp$/, "$1-s.webp");
const drawn = s => s.startsWith("/assets/bags/");
function drawChips() {
  const types = [...new Map(items.map(p => [p.type, p])).values()];
  if (filter && !types.some(p => p.type === filter)) filter = "";
  $("#chips").innerHTML = [["", t("All", "అన్నీ")], ...types.map(p => [p.type, t(p.type, p.typeTe)])]
    .map(([v, l]) => `<button type="button" data-type="${esc(v)}" aria-pressed="${v === filter}">${esc(l)}</button>`).join("");
}
function drawGrid() {
  const list = items.filter(p => !filter || p.type === filter);
  $("#grid").innerHTML = list.map(p => `<li class="card${p.stock ? "" : " out"}" data-card="${p.id}">
    <button class="pic${drawn(p.photos[0]) ? " drawn" : ""}" type="button" data-open="${p.id}" aria-label="${esc(t(`More about ${p.name}`, `${p.nameTe || p.name} వివరాలు`))}"><img src="${esc(small(p.photos[0]))}" alt="" width="450" height="540" loading="lazy"></button>
    <h3><span>${esc(nm(p))}</span>${sub(p) ? `<small lang="${isTe() ? "en" : "te"}">${esc(sub(p))}</small>` : ""}</h3>
    <p class="kg">${p.brand ? esc(p.brand) + ", " : ""}${t(`${niceKg(p.kg)} kg bag`, `${niceKg(p.kg)} కిలోల బస్తా`)}</p>
    ${priceHtml(p)}${few(p)}<div class="buy" data-buy="${p.id}">${buyHtml(p)}</div></li>`).join("")
    || `<li class="none">${t("The list could not be loaded. Call or message us and we will tell you today's prices.", "జాబితా రాలేదు. కాల్ చేయండి లేదా మెసేజ్ పంపండి, ఈ రోజు ధరలు చెప్తాము.")}</li>`;
}
function drawSafe() {
  const two = (shop?.phones || []).map(p => phoneText(p).replace(" ", "\u00a0"));
  $("#safe-list").innerHTML = [t("Pay only after we confirm your order on WhatsApp.", "వాట్సాప్‌లో మేము ఆర్డర్ ఖాయం చేశాకే డబ్బు కట్టండి."),
    two.length && t(`Our UPI details come only from ${two.join(" or ")}.`, `మా UPI వివరాలు ${two.join(" లేదా ")} నుండి మాత్రమే వస్తాయి.`),
    shop?.upiName && t(`The name on your UPI app must be <b>${esc(shop.upiName)}</b>.`, `మీ UPI యాప్‌లో పేరు <b>${esc(shop.upiName)}</b> అని కనిపించాలి.`),
    t("We never ask for your UPI PIN or an OTP.", "మీ UPI పిన్, OTP మేము ఎప్పుడూ అడగము.")].filter(Boolean).map(x => `<li>${icon("check-bold")}<span>${x}</span></li>`).join("");
}
function drawNotes() {
  drawSafe();
  $("#sample-note").hidden = !shop?.samplePrices;
  const at = shop?.pricesAt && new Date(shop.pricesAt);
  $("#fresh").textContent = at && !shop.samplePrices ? t("Prices changed on ", "ధరలు మార్చిన తేదీ: ") + at.toLocaleDateString(isTe() ? "te-IN-u-nu-latn" : "en-IN", {day: "numeric", month: "long", timeZone: "Asia/Kolkata"}) + "." : "";
}

/* ---------- item details ---------- */
let openId = "", shot = 0;
function drawItem() {
  const p = byId(openId); if (!p) return;
  const s = saving(p), desc = t(p.desc, p.descTe);
  const facts = [[t("Bag", "బస్తా"), t(`${niceKg(p.kg)} kg`, `${niceKg(p.kg)} కిలోలు`)], p.brand && [t("Brand", "బ్రాండ్"), p.brand], ...ABOUT.map(a => a.options[p[a.key]] && [t(...a.label), t(...a.options[p[a.key]])]),
    s && [t("You save on a bag", "ఒక బస్తాకు ఆదా"), rupee(s.rs)]].filter(Boolean);
  $("#item-in").innerHTML = `<button class="icon-btn over" type="button" data-close aria-label="${t("Close", "మూసివేయండి")}">${icon("x-bold")}</button>
    <div class="item-pic${drawn(p.photos[shot]) ? " drawn" : ""}"><img src="${esc(p.photos[shot])}" alt="${esc(nm(p))}" width="900" height="1080"></div>
    ${p.photos.length > 1 ? `<div class="thumbs">${p.photos.map((f, i) => `<button type="button" data-shot="${i}" aria-pressed="${i === shot}" aria-label="${t("Photo", "ఫోటో")} ${i + 1}"><img src="${esc(small(f))}" alt="" width="64" height="64"></button>`).join("")}</div>` : ""}
    <div class="item-body"><h2 class="t-h2" id="item-name">${esc(nm(p))}</h2>${sub(p) ? `<p class="alt-name" lang="${isTe() ? "en" : "te"}">${esc(sub(p))}</p>` : ""}
    ${desc ? `<p class="t-body">${esc(desc)}</p>` : ""}${priceHtml(p)}
    <dl class="facts-list">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${drawn(p.photos[shot]) ? `<p class="t-small">${t("Drawing of a typical bag. The real design can be different.", "ఇది మామూలు బస్తా బొమ్మ. అసలు డిజైన్ వేరుగా ఉండవచ్చు.")}</p>` : ""}
    ${few(p)}<div class="buy" data-buy="${p.id}">${buyHtml(p)}</div></div>`;
}
const show = d => { if (!d.open) { d.showModal(); document.documentElement.classList.add("locked"); } };
$$("dialog").forEach(d => {
  d.addEventListener("close", () => { if (!$("dialog[open]")) document.documentElement.classList.remove("locked"); });
  d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
});

/* ---------- cart ---------- */
let how = store.get("how", "courier"), town = store.get("town", "");
const towns = () => shop?.courierOn && shop.courier || [];
// What the courier may cost for these bags: only for a town on our list, and not for bulk, which is arranged separately
const estimate = T => { const c = how === "courier" && T.bags < BULK && towns().find(x => x.place === town); return c ? {...c, rs: c.rs * T.bags, name: t(c.place, c.placeTe)} : null; };
const lines = () => Object.entries(cart).map(([id, n]) => ({p: byId(id), n})).filter(l => l.p && l.p.stock);
function totals() {
  const l = lines();
  return {l, bags: l.reduce((a, x) => a + x.n, 0), kg: l.reduce((a, x) => a + x.n * x.p.kg, 0), rs: l.reduce((a, x) => a + x.n * (x.p.price || 0), 0), ask: l.some(x => !x.p.price)};
}
const bagWord = n => t(n === 1 ? "1 bag" : `${n} bags`, n === 1 ? "1 బస్తా" : `${n} బస్తాలు`);
function setQty(id, n) {
  const p = byId(id), top = p ? most(p) : MAX; n = Math.max(0, Math.floor(n) || 0);
  if (n > top) { n = top; toast(top === MAX ? t(`For more than ${MAX} bags, ask us on WhatsApp`, `${MAX} బస్తాల కంటే ఎక్కువ కావాలంటే వాట్సాప్‌లో అడగండి`) : t(`We have ${bagWord(top)} of this rice now`, `ఈ బియ్యం ఇప్పుడు ${bagWord(top)} మాత్రమే ఉంది`)); }
  if (n) cart[id] = n; else delete cart[id];
  store.set("cart", cart); sent = false; drawCartBits(id);
}
function drawCartBits(id) {
  const p = byId(id), had = document.activeElement?.closest?.("[data-buy],[data-line]"), step = document.activeElement?.dataset?.step;
  if (p) $$(`[data-buy="${id}"]`).forEach(el => {
    el.innerHTML = buyHtml(p);
    if (had === el) (step && $(`[data-step="${step}"]`, el) || $("[data-step='1'],[data-add]", el))?.focus({preventScroll: true});
  });
  drawCart();
  if (had?.dataset.line) ($(`[data-line="${had.dataset.line}"] [data-step="${step || 1}"]`) || $("#cart [data-close]"))?.focus({preventScroll: true});
}
function drawCart() {
  const T = totals(), money = T.rs ? rupee(T.rs) : "";
  $$("[data-cart-n]").forEach(el => { el.hidden = !T.bags; el.textContent = T.bags; });
  $("#bar").hidden = !T.bags; document.body.classList.toggle("has-bar", !!T.bags);
  $("#bar-text").innerHTML = `<b>${bagWord(T.bags)}</b>${money}`;
  $("#quick").hidden = !!T.bags; $("#safe").hidden = !T.bags;
  $("#details").hidden = !T.bags || sent; drawHow(T); drawAgain(); drawChat(T);
  if (sent) {
    $("#cart-in").innerHTML = `<div class="sent"><p class="t-lead">${t("WhatsApp is open with your order typed in. Press send there to reach us.", "మీ ఆర్డర్‌తో వాట్సాప్ తెరుచుకుంది. అక్కడ సెండ్ నొక్కితే మాకు అందుతుంది.")}</p><p>${t(`Your order number is <b>${order.code}</b>.`, `మీ ఆర్డర్ నంబర్ <b>${order.code}</b>.`)}</p>
      <p>${shop ? t(`We reply during shop hours, ${hoursText()}.`, `పని వేళల్లో జవాబిస్తాము: ${hoursText()}.`) + (openState().open ? "" : " " + t("The shop is closed now, so the reply can take a little time.", "ఇప్పుడు దుకాణం మూసి ఉంది, జవాబుకు కొంచెం సమయం పట్టవచ్చు.")) : ""}</p>
      <a class="btn btn-wa wide" href="${esc(orderLink())}" target="_blank" rel="noopener">${icon("whatsapp-logo-fill")}${t("Open WhatsApp again", "మళ్ళీ వాట్సాప్ తెరవండి")}</a>
      <button class="btn btn-line wide" type="button" data-clear>${t("I sent it, clear this order", "పంపాను, ఈ ఆర్డర్ తీసేయండి")}</button></div>`; return;
  }
  if (!T.bags) { $("#cart-in").innerHTML = `<div class="sent"><p class="t-lead">${t("No bags added yet.", "ఇంకా బస్తాలు ఎంచుకోలేదు.")}</p><button class="btn btn-main wide" type="button" data-close>${t("Choose rice", "బియ్యం ఎంచుకోండి")}</button></div>`; return; }
  const est = estimate(T), collect = how === "collect";
  $("#cart-in").innerHTML = `<ul class="lines">${T.l.map(({p, n}) => `<li data-line="${p.id}"><img class="${drawn(p.photos[0]) ? "drawn" : ""}" src="${esc(small(p.photos[0]))}" alt="" width="64" height="77">
      <div><b>${esc(nm(p))}</b><span>${p.price ? `${rupee(p.price)} ${t("a bag", "బస్తాకు")}` : t("Price on WhatsApp", "ధర వాట్సాప్‌లో")}</span>
      <span class="stepper" data-id="${p.id}" role="group">${stepper(n, t(`Bags of ${p.name}`, `${p.nameTe || p.name} బస్తాలు`))}</span></div>
      <strong>${p.price ? rupee(p.price * n) : ""}</strong></li>`).join("")}</ul>
    <dl class="sum"><div><dt>${t("Total weight", "మొత్తం బరువు")}</dt><dd>${niceKg(T.kg)} ${t("kg", "కిలోలు")}</dd></div>
      <div><dt>${t("Courier", "కొరియర్")}</dt><dd>${collect ? t("None, you collect it", "లేదు, మీరే తీసుకుంటారు") : est ? t(`About ${rupee(est.rs)} to ${est.name}`, `${est.name}: సుమారు ${rupee(est.rs)}`) : t("Told on WhatsApp", "వాట్సాప్‌లో చెప్తాము")}</dd></div>
      <div class="big"><dt>${t("Price of bags", "బస్తాల ధర")}</dt><dd>${money || t("On WhatsApp", "వాట్సాప్‌లో")}${money && T.ask ? ` + ${t("items to be priced", "ధర చెప్పాల్సినవి")}` : ""}</dd></div>
      ${est && money && !T.ask ? `<div><dt>${t("With courier", "కొరియర్‌తో కలిపి")}</dt><dd>${t(`About ${rupee(T.rs + est.rs)}`, `సుమారు ${rupee(T.rs + est.rs)}`)}</dd></div>` : ""}</dl>
    ${T.bags >= BULK ? `<p class="notice">${t("For bulk orders we take an advance and arrange delivery with you on WhatsApp.", "ఎక్కువ బస్తాలకు అడ్వాన్స్ తీసుకుని, డెలివరీ గురించి వాట్సాప్‌లో మాట్లాడతాము.")}</p>` : ""}`;
}

/* ---------- WhatsApp order ---------- */
// Every order has a number the buyer and the shop can both read, and a secret key only this phone knows.
const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)), h = [...b].map(x => x.toString(16).padStart(2, "0")).join(""); return h.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-"); };
const newOrder = () => ({key: uuid(), code: String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000)});
let order = store.get("order", null) || newOrder(), asks = store.get("asks", []);
const keepOrder = () => { store.set("order", order); store.set("asks", asks); };
// The shop gets its own copy while WhatsApp opens. If this fails the order is still in the WhatsApp message.
async function saveCopy(d, again) {
  const items = Object.fromEntries(lines().map(l => [l.p.id, l.n]));
  try {
    const r = await fetch("/api/order", {method: "POST", keepalive: true, headers: {"Content-Type": "application/json"}, body: JSON.stringify({key: order.key, code: order.code, ...d, items, website: form.elements.website.value})});
    if (r.status === 409 && !again) { asks = asks.filter(a => a.key !== order.key); order = {...order, key: uuid(), at: Date.now()}; asks.push(order); keepOrder(); await saveCopy(d, true); } // the shop has already closed the earlier one
  } catch { /* no internet for a moment */ }
}
const form = $("#details"), F = ["name", "phone", "address", "pin"];
// Collecting needs only a name and a phone number. The courier also needs the address.
function drawHow(T = totals()) {
  const collect = how === "collect", list = towns(), sel = form.elements.town, est = estimate(T), bulk = T.bags >= BULK;
  form.elements.how.value = how; $("#where").hidden = collect; $("#pickup").hidden = !collect; $("#town-box").hidden = !list.length || bulk;
  if (list.length) { sel.innerHTML = `<option value="">${t("Choose your town", "మీ ఊరు ఎంచుకోండి")}</option>${list.map(c => `<option value="${esc(c.place)}">${esc(t(c.place, c.placeTe))}</option>`).join("")}<option value="+">${t("Another town", "వేరే ఊరు")}</option>`; sel.value = town; if (sel.selectedIndex < 0) sel.value = ""; }
  $("#town-note").textContent = est ? t(`About ${rupee(est.rs)} by RTC bus parcel, before GST and insurance. Courier to your door can cost more. We tell you the exact cost before you pay.`, `RTC బస్ పార్శిల్‌లో సుమారు ${rupee(est.rs)}, GST, ఇన్సూరెన్స్ వేరు. ఇంటి వరకు కొరియర్‌కు ఎక్కువ అవ్వవచ్చు. డబ్బు కట్టే ముందే ఖచ్చితమైన ఖర్చు చెప్తాము.`)
    : town === "+" ? t("We check your PIN code and tell you the cost on WhatsApp before you pay.", "మీ పిన్ కోడ్ చూసి, డబ్బు కట్టే ముందే ఖర్చు వాట్సాప్‌లో చెప్తాము.") : "";
}
function message(T = totals(), d = store.get("details", {})) {
  const line = "━━━━━━━━━━", collect = how === "collect", est = estimate(T);
  return [t("*New order, Sai Traders*", "*కొత్త ఆర్డర్, సాయి ట్రేడర్స్*"), `${t("Order number", "ఆర్డర్ నంబర్")}: ${order.code}`, line,
    ...T.l.flatMap(({p, n}, i) => [`*${i + 1}. ${nm(p)}*${sub(p) ? ` (${sub(p)})` : ""}`, `• ${bagWord(n)} x ${niceKg(p.kg)} ${t("kg", "కిలోలు")}`, `• ${p.price ? `${t(`${rupee(p.price)} each`, `ఒక్కోటి ${rupee(p.price)}`)} = ${rupee(p.price * n)}` : t("Please tell me the price", "ధర చెప్పండి")}`, ""]),
    line, `*${t("Bags", "బస్తాలు")}: ${T.bags}* (${niceKg(T.kg)} ${t("kg", "కిలోలు")})`, T.rs ? `*${t("Price of bags", "బస్తాల ధర")}: ${rupee(T.rs)}*${T.ask ? ` + ${t("items to be priced", "ధర చెప్పాల్సినవి")}` : ""}` : t("*Price: please tell me*", "*ధర: చెప్పండి*"),
    ...(collect ? ["", t("*I will collect it from the shop*", "*దుకాణానికి వచ్చి తీసుకుంటాను*"), d.name, d.phone, "", t("Please confirm the price, UPI details and when I can come.", "ధర, UPI వివరాలు, ఎప్పుడు రావచ్చో చెప్పండి.")]
      : [est ? t(`_Courier estimate shown: about ${rupee(est.rs)} to ${est.name}_`, `_వెబ్‌సైట్‌లో చూపిన కొరియర్ అంచనా: సుమారు ${rupee(est.rs)} (${est.name})_`) : t("_Courier charge is extra_", "_కొరియర్ ఖర్చు వేరు_"), "",
        t("*Send to*", "*పంపాల్సిన చిరునామా*"), d.name, d.phone, d.address, `PIN ${d.pin}`, "", t("Please confirm the price, courier charge and UPI details.", "ధర, కొరియర్ ఖర్చు, UPI వివరాలు చెప్పండి.")])].join("\n");
}
// The same message, shown beside the three steps: the visitor's own order, or an example while it is empty
function drawChat(T) {
  if (!items.length) return;
  const own = T.bags > 0, p = items.find(x => x.price && x.stock), saved = store.get("details", {});
  if (!own && !p) { $(".chat").hidden = true; return; }
  const d = {name: saved.name || t("Your name", "మీ పేరు"), phone: saved.phone || t("Your phone number", "మీ ఫోన్ నంబర్"), address: saved.address || t("Your address", "మీ చిరునామా"), pin: saved.pin || t("code", "కోడ్")};
  $(".chat").hidden = false; $("#bubble").lang = isTe() ? "te" : "en";
  $("#chat-cap").textContent = own ? t("Your order so far. This is what opens in WhatsApp.", "ఇప్పటి వరకు మీ ఆర్డర్. వాట్సాప్‌లో ఇదే తెరుచుకుంటుంది.") : t("Example of the message that opens in WhatsApp", "వాట్సాప్‌లో తెరుచుకునే మెసేజ్ ఇలా ఉంటుంది (ఉదాహరణ)");
  $("#bubble").innerHTML = esc(message(own ? T : {l: [{p, n: 1}], bags: 1, kg: p.kg, rs: p.price, ask: false}, d)).replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/_([^_\n]+)_/g, "$1");
}
const orderLink = () => waLink(shop?.whatsapp || "9440074215", message());
F.forEach(k => { form.elements[k].value = store.get("details", {})[k] || ""; });
form.addEventListener("input", e => { e.target.removeAttribute("aria-invalid"); $("#details-error").textContent = ""; store.set("details", Object.fromEntries(F.map(k => [k, form.elements[k].value]))); });
form.addEventListener("change", e => {
  if (e.target.name === "how") { how = form.elements.how.value; store.set("how", how); } else if (e.target.name === "town") { town = e.target.value; store.set("town", town); } else return;
  sent = false; drawCart();
});
form.addEventListener("submit", e => {
  e.preventDefault();
  const v = Object.fromEntries(F.map(k => [k, form.elements[k].value.replace(/[ \t]+/g, " ").trim()]));
  v.phone = v.phone.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
  const bad = !v.name ? ["name", t("Enter your name.", "మీ పేరు రాయండి.")]
    : !/^[6-9]\d{9}$/.test(v.phone) ? ["phone", t("Enter a 10 digit mobile number.", "10 అంకెల మొబైల్ నంబర్ రాయండి.")]
    : how === "collect" ? null
    : v.address.length < 8 ? ["address", t("Enter your full address: house, street and town.", "పూర్తి చిరునామా రాయండి: ఇంటి నంబర్, వీధి, ఊరు.")]
    : !/^[1-9]\d{5}$/.test(v.pin) ? ["pin", t("Enter the 6 digit PIN code.", "6 అంకెల పిన్ కోడ్ రాయండి.")] : null;
  if (bad) { $("#details-error").textContent = bad[1]; const f = form.elements[bad[0]]; f.setAttribute("aria-invalid", "true"); f.focus(); return; }
  store.set("details", v);
  if (order.at && Date.now() - order.at > HOUR) order = newOrder(); // the same cart sent again later is a new order
  order.at ??= Date.now(); asks = [...asks.filter(a => a.key !== order.key), order].slice(-5); keepOrder();
  window.open(orderLink(), "_blank", "noopener"); saveCopy({...v, how, town});
  store.set("last", {items: Object.fromEntries(lines().map(l => [l.p.id, l.n]))}); // for "Order again", kept only on this phone
  sent = true; drawCart(); $("#cart").scrollTop = 0;
});

/* ---------- order again: the last order, at today's price ---------- */
function lastLines() { const l = store.get("last", null)?.items || {}; return Object.entries(l).map(([id, n]) => ({p: byId(id), n: Math.floor(n)})).filter(x => x.p?.stock && x.n > 0).map(x => ({...x, n: Math.min(x.n, most(x.p))})); }
function drawAgain() {
  const l = lastLines(), show = l.length > 0 && !totals().bags, rs = l.reduce((a, x) => a + x.n * (x.p.price || 0), 0), ask = l.some(x => !x.p.price);
  $("#again").hidden = !show; if (!show) return;
  $("#again-list").textContent = l.map(x => t(`${bagWord(x.n)} of ${nm(x.p)}`, `${nm(x.p)} ${bagWord(x.n)}`)).join(", ") + (ask ? "." : t(`, ${rupee(rs)} today.`, `, ఈ రోజు ${rupee(rs)}.`));
}

/* ---------- one hour later: did you buy the rice? ---------- */
const box = $("#bought"); let asking = null;
const answer = async (key, a) => { const r = await fetch("/api/answer", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({key, answer: a})}); return r.ok ? (await r.json()).status : r.status === 404 ? "gone" : ""; };
const forget = key => { asks = asks.filter(a => a.key !== key); if (order.key === key) order = newOrder(); keepOrder(); };
function drawAsk() { if (asking) $("#bought-q").textContent = t(`Did you buy the rice in order ${asking.code}?`, `ఆర్డర్ ${asking.code} లోని బియ్యం కొన్నారా?`); }
async function askLater() {
  if (asking || document.hidden) return;
  const a = asks.find(x => Date.now() - x.at >= HOUR && !(x.later > Date.now())); if (!a) return;
  try { const s = await answer(a.key); if (s === "waiting") { asking = a; $("#bought-ask").hidden = false; $("#bought-done").hidden = true; drawAsk(); box.hidden = false; } else if (s) forget(a.key); } catch { /* next minute */ }
}
box.addEventListener("click", async e => {
  const b = e.target.closest("[data-bought]"); if (!b) return;
  const a = b.dataset.bought;
  if (a === "close") { box.hidden = true; asking = null; return; }
  if (a === "later") { asks = asks.map(x => x.key === asking.key ? {...x, later: Date.now() + 6 * HOUR} : x); keepOrder(); box.hidden = true; asking = null; return; }
  b.disabled = true;
  try { if (await answer(asking.key, a)) { forget(asking.key); $("#bought-ask").hidden = true; $("#bought-done").hidden = false; $("#bought-yes").hidden = a !== "yes"; $("#bought-no").hidden = a !== "no"; $("#bought-done [data-bought]").focus(); } } catch { toast(t("Could not send. Check your internet and try again.", "పంపలేకపోయాము. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి.")); }
  b.disabled = false;
});
onLang(drawAsk); setInterval(askLater, 60000); document.addEventListener("visibilitychange", askLater);

/* ---------- clicks ---------- */
let toastT;
function toast(m) { const el = $("#toast"); el.textContent = m; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 1800); }
document.addEventListener("click", e => {
  const q = s => e.target.closest(s); let b;
  if (b = q("[data-add]")) { setQty(b.dataset.add, 1); toast(t("Added to your order", "మీ ఆర్డర్‌కు జోడించాము")); }
  else if (b = q(".stepper[data-id] [data-step]")) { const id = b.closest(".stepper").dataset.id; setQty(id, (cart[id] || 0) + Number(b.dataset.step)); }
  else if (b = q("[data-open]")) { openId = b.dataset.open; shot = 0; drawItem(); show($("#item")); $("#item").scrollTop = 0; }
  else if (b = q("[data-shot]")) { shot = +b.dataset.shot; drawItem(); $(`[data-shot="${shot}"]`).focus(); }
  else if (b = q("[data-type]")) { filter = b.dataset.type; drawChips(); drawGrid(); $(`[data-type="${CSS.escape(filter)}"]`)?.focus(); }
  else if (q("[data-open-cart]")) { sent = false; drawCart(); show($("#cart")); }
  else if (q("[data-again]")) { cart = Object.fromEntries(lastLines().map(x => [x.p.id, x.n])); store.set("cart", cart); sent = false; drawGrid(); drawCart(); show($("#cart")); $("#cart").scrollTop = 0; }
  else if (q("[data-forget]")) { store.set("last", null); drawAgain(); toast(t("Your last order is removed from this phone", "మీ పాత ఆర్డర్ ఈ ఫోన్ నుండి తీసేశాము")); }
  else if (q("[data-clear]")) { cart = {}; store.set("cart", cart); sent = false; order = newOrder(); keepOrder(); drawGrid(); drawCart(); $("#cart").close(); }
  else if (b = q("[data-play]")) b.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.play}?autoplay=1" title="${esc(b.dataset.title)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
});
document.addEventListener("change", e => { const s = e.target.closest(".stepper[data-id]"); if (s) setQty(s.dataset.id, parseInt(e.target.value.replace(/\D/g, ""), 10)); });

/* ---------- how long a bag lasts ---------- */
const calc = store.get("calc", {people: 4, meals: 2}), LIM = {people: [1, 60], meals: [1, 3]};
function drawCalc() {
  for (const el of $$("[data-calc]")) { const k = el.dataset.calc;
    if (!el.firstChild) el.innerHTML = `<button type="button" data-c="-1">${icon("minus-bold")}</button><b></b><button type="button" data-c="1">${icon("plus-bold")}</button>`;
    $("b", el).textContent = calc[k]; const [l, r] = $$("button", el);
    l.setAttribute("aria-label", t("One less", "ఒకటి తగ్గించు")); r.setAttribute("aria-label", t("One more", "ఒకటి పెంచు")); l.disabled = calc[k] <= LIM[k][0]; r.disabled = calc[k] >= LIM[k][1]; }
  const days = Math.max(1, Math.round(26000 / (calc.people * calc.meals * 125))), bags = Math.ceil(30 / days);
  $("#calc-out").innerHTML = `<b>${t(days === 1 ? "About 1 day" : `About ${days} days`, days === 1 ? "సుమారు 1 రోజు" : `సుమారు ${days} రోజులు`)}</b><span>${days >= 30 ? t("One bag covers the month.", "నెలకు ఒక బస్తా సరిపోతుంది.") : t(`For a full month, order ${bagWord(bags)}.`, `నెల మొత్తానికి ${bagWord(bags)} కావాలి.`)}</span>`;
  const m = $("#month"); if (!m.firstChild) m.innerHTML = Array.from({length: 30}, (_, i) => `<i style="--i:${i}"></i>`).join("");
  [...m.children].forEach((g, i) => g.classList.toggle("on", i < days));
}
$("#calc").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (!b) return; const k = b.parentElement.dataset.calc; calc[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], calc[k] + Number(b.dataset.c))); store.set("calc", calc); drawCalc(); });

/* ---------- words that light up ---------- */
const tag = $("[data-words]");
function splitWords() { let i = 0; tag.setAttribute("aria-label", tag.textContent); tag.innerHTML = tag.textContent.split(/\s+/).map(w => `<span aria-hidden="true" style="--i:${i++}">${esc(w)}</span>`).join(" "); }
new IntersectionObserver((en, o) => { if (en[0].isIntersecting) { tag.classList.add("lit"); o.disconnect(); } }, {threshold: .7}).observe(tag);

/* ---------- call and WhatsApp bar: comes up once the opening, which has its own call button, has gone by ---------- */
new IntersectionObserver(([e]) => document.body.classList.toggle("past", !e.isIntersecting && e.boundingClientRect.bottom < innerHeight / 2)).observe($(".hero-text"));

/* ---------- gallery, videos, reviews: only when there is something real ---------- */
function drawMedia() {
  const g = cat?.gallery || [], v = cat?.videos || [], r = (cat?.reviews || []).slice(0, 6);
  $("#gallery").hidden = !g.length; $("#gallery-list").innerHTML = g.map(x => `<li><img src="${esc(x.src)}" alt="${esc(t(x.alt, x.altTe))}" loading="lazy"></li>`).join("");
  $("#videos").hidden = !v.length; $("#video-list").innerHTML = v.map(x => `<li class="${x.wide ? "wide" : ""}">${x.youtube ? `<button type="button" data-play="${esc(x.youtube)}" data-title="${esc(t(x.title, x.titleTe))}" aria-label="${esc(t("Play video", "వీడియో చూడండి"))}: ${esc(t(x.title, x.titleTe))}"><img src="https://i.ytimg.com/vi/${esc(x.youtube)}/hqdefault.jpg" alt="" loading="lazy">${icon("play-fill")}</button>` : `<video src="${esc(x.src)}#t=0.1" controls playsinline preload="metadata"></video>`}<p>${esc(t(x.title, x.titleTe))}</p></li>`).join("");
  $("#reviews").hidden = !r.length; $("#review-list").innerHTML = r.map(x => `<li><span class="stars" role="img" aria-label="${x.rating} / 5">${icon("star-fill").repeat(x.rating)}</span><p>${esc(x.text)}</p><b>${esc(x.name)}</b>${x.place ? `<span>${esc(x.place)}</span>` : ""}</li>`).join("");
}

/* ---------- start ---------- */
function drawAll() { splitWords(); drawCalc(); if (!cat) return; drawChips(); drawGrid(); drawNotes(); drawCart(); drawMedia(); if ($("#item").open) drawItem(); }
$("#grid").innerHTML = `<li class="ghost"></li>`.repeat(4);
onLang(drawAll); drawAll(); drawCart();
cat = await loadCatalog() || {products: []}; items = cat.products;
if (items.length) for (const id of Object.keys(cart)) { const p = byId(id); if (!p) delete cart[id]; else if (p.stock) cart[id] = Math.min(cart[id], most(p)); }
drawAll(); askLater();
