// Owner page: orders, items with prices and bags left, shop details, gallery, videos, reviews
import {compress, toBlob, CARD_W, CARD_H} from "/admin/photos.js";
import {ABOUT} from "/js/about.js";
import {pair, toTelugu} from "/admin/telugu.js";
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const rupee = n => "₹" + Number(n).toLocaleString("en-IN");
const icon = n => `<svg class="ic" aria-hidden="true"><use href="/assets/icons.svg#${n}"/></svg>`;
const newBags = c => { c.products.forEach(p => { p.photos = p.photos.map(s => s.replace(/^\/assets\/bags\//, "/assets/sacks/")); }); return c; };   // the first bag drawings showed wheat
const newId = s => (String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item") + "-" + Math.random().toString(36).slice(2, 6);
const MAX_PHOTOS = 6, BAGS = ["lakshmi", "lotus", "paddy", "kumkuma", "hmt", "sona", "nellore", "hmtpremium", "hmtdaily", "kolam", "bpt"].map(n => `/assets/sacks/${n}.webp`);
let cat = null, pending = [], draft = {}, book = {on: false, orders: [], stock: []};

/* ---------- talking to the server ---------- */
let toastT;
function toast(msg, bad) { const t = $("#toast"); t.textContent = msg; t.classList.toggle("bad", !!bad); t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), bad ? 6000 : 2200); }
async function api(method, url, body) {
  let r;
  try { r = await fetch(url, {method, credentials: "same-origin", headers: {"X-Owner-Request": "1", ...(body ? {"Content-Type": "application/json"} : {})}, body: body && JSON.stringify(body)}); }
  catch { throw new Error("No internet connection. Your change is not saved yet."); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && url.startsWith("/api/admin/") && !url.endsWith("/me")) { showLogin(); throw new Error("Your login has ended. Log in again."); }
  if (!r.ok) throw new Error(d.error || "Something went wrong. Try again.");
  return d;
}
const upload = (blob, onProgress) => new Promise((ok, no) => { // XHR, because fetch cannot report progress
  const x = new XMLHttpRequest(); x.open("POST", "/api/admin/upload"); x.setRequestHeader("Content-Type", blob.type); x.setRequestHeader("X-Owner-Request", "1");
  x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total);
  x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch { /* no body */ } x.status < 300 && d.src ? ok(d.src) : no(new Error(d.error || "The upload failed. Try again.")); };
  x.onerror = () => no(new Error("The upload failed. Check your internet and try again.")); x.send(blob);
});
const forget = src => { if (src?.startsWith("/media/")) api("DELETE", "/api/admin/upload?src=" + encodeURIComponent(src)).catch(() => {}); };
const media = c => new Set([...c.products.flatMap(p => p.photos), ...c.gallery.map(g => g.src), ...c.videos.map(v => v.src)].filter(s => s?.startsWith("/media/")));
// Every change goes through here, one at a time: copy, change, save, then show what the server kept.
let queue = Promise.resolve();
function commit(change, msg) {
  const run = async () => {
    const next = structuredClone(cat); change(next);
    const saved = await api("PUT", "/api/admin/catalog", next), before = media(cat); cat = saved;
    const now = media(cat); before.forEach(s => now.has(s) || forget(s)); // uploads nobody uses any more
    render(); toast(msg);
  };
  return (queue = queue.catch(() => {}).then(run));
}
const quick = (change, msg) => commit(change, msg).catch(x => { render(); toast(x.message, true); });
const swap = (list, i, d) => { [list[i], list[i + d]] = [list[i + d], list[i]]; };

/* ---------- login ---------- */
function showLogin() { $$("dialog[open]").forEach(d => d.close()); $("#app-view").hidden = true; $("#login-view").hidden = false; }
async function start() {
  try {
    $("#who").textContent = (await api("GET", "/api/admin/me")).email;
    [cat, pending, book] = await Promise.all([api("GET", "/api/admin/catalog").then(newBags), api("GET", "/api/admin/reviews").catch(() => []), api("GET", "/api/admin/orders").catch(() => book)]);
    $("#login-view").hidden = true; $("#app-view").hidden = false; render(); fillShop(); startAlerts();
    if (waiting().length) openTab($("#t-orders"));
  } catch { showLogin(); }
}
$("#show-pw").onchange = e => { $("#pw").type = e.target.checked ? "text" : "password"; };
$("#login-form").onsubmit = async e => {
  e.preventDefault(); const f = e.target.elements, err = $("#login-error"), b = $("[type=submit]", e.target);
  if (!f.email.value.trim() || !f.password.value) { err.textContent = "Enter your email and password."; return; }
  err.textContent = ""; b.disabled = true;
  try { await api("POST", "/api/login", {email: f.email.value, password: f.password.value}); e.target.reset(); $("#pw").type = "password"; await start(); } catch (x) { err.textContent = x.message; }
  b.disabled = false;
};
$("#logout").onclick = async () => { if (Object.keys(draft).length && !confirm("You changed something but did not save it. Log out anyway?")) return; draft = {}; await api("POST", "/api/logout").catch(() => {}); showLogin(); };
addEventListener("beforeunload", e => { if (Object.keys(draft).length || $("#editor").open) e.preventDefault(); });

/* ---------- tabs ---------- */
const tabs = $$("[role=tab]");
const openTab = t => tabs.forEach(x => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $("#" + x.getAttribute("aria-controls")).hidden = !on; });
tabs.forEach((t, i) => { t.onclick = () => openTab(t); t.onkeydown = e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; openTab(n); n.focus(); } }; });
openTab($("#t-items"));
function render() { renderOrders(); renderItems(); renderTiles("gallery"); renderTiles("videos"); renderReviews(); }

/* ---------- orders ---------- */
const HOUR = 3600e3, waiting = () => book.orders.filter(o => o.status === "waiting"), stockOf = id => book.stock.find(s => s.item === id);
const bagsText = n => n === 1 ? "1 bag" : `${n} bags`, free = s => Math.max(0, s.bags - s.held);
const when = ms => { const d = new Date(ms), day = x => x.toLocaleDateString("en-IN", {day: "numeric", month: "long"}), time = d.toLocaleTimeString("en-IN", {hour: "numeric", minute: "2-digit"}), now = new Date(book.now || Date.now()), y = new Date(now - 24 * HOUR); return `${day(d) === day(now) ? "Today" : day(d) === day(y) ? "Yesterday" : day(d)}, ${time}`; };
const nice = p => `${p.slice(0, 5)} ${p.slice(5)}`;
function askText(o) {
  const te = id => cat.products.find(p => p.id === id)?.nameTe, list = f => o.lines.map(f).join(", ");
  return `Hello ${o.name}, this is Sai Traders, Kadapa. Did you buy the rice in order ${o.code} (${list(l => `${bagsText(l.qty)} of ${l.name}`)})? Please reply Yes or No.\n\nనమస్తే ${o.name}, ఆర్డర్ ${o.code} లోని బియ్యం (${list(l => `${te(l.item) || l.name}, ${l.qty} ${l.qty === 1 ? "బస్తా" : "బస్తాలు"}`)}) మీరు కొన్నారా? అవును లేదా లేదు అని చెప్పండి.`;
}
function orderHtml(o) {
  const open = o.status === "waiting", late = open && book.now - o.at >= HOUR, rs = o.lines.reduce((a, l) => a + (l.price || 0) * l.qty, 0), ask = o.lines.some(l => !l.price);
  const tag = o.status === "bought" ? '<span class="tag green">Purchased</span>' : o.status === "not" ? '<span class="tag red">Not purchased</span>' : late ? `<span class="tag red">${o.asked ? "Asked, no answer yet" : "1 hour is over, ask them"}</span>` : '<span class="tag">New</span>';
  return `<li class="sale${late ? " late" : ""}" data-order="${o.id}"><div class="order-top"><h3>Order ${esc(o.code)}</h3>${tag}${o.buyer ? `<span class="tag ${o.buyer === "yes" ? "green" : "red"}">Buyer says ${o.buyer === "yes" ? "bought" : "not bought"}</span>` : ""}<span class="time">${when(o.at)}</span></div>
    <ul class="order-lines">${o.lines.map(l => `<li><span><b>${bagsText(l.qty)}</b> ${esc(l.name)}</span><span>${l.price ? rupee(l.price * l.qty) : "Price not set"}</span></li>`).join("")}</ul>
    <p class="order-sum"><b>${rupee(rs)}</b>${ask ? " and items to be priced" : ""}${o.ship ? `<span>Courier estimate shown: ${rupee(o.ship)} a bag to ${esc(o.town)}</span>` : ""}</p>
    <address><b>${esc(o.name)}</b>, <a href="tel:+91${esc(o.phone)}">${nice(esc(o.phone))}</a><br>${o.how === "collect" ? "<b>Collects from the shop</b>" : `${esc(o.address).replace(/\n/g, "<br>")}, ${esc(o.pin)}`}</address>
    <div class="acts print"><a class="btn ${o.status === "bought" ? "btn-wa" : "btn-line"} sm" href="/admin/print?order=${o.id}" target="_blank">${o.status === "bought" ? icon("whatsapp-logo-fill") : ""}Receipt and bill</a>${o.how === "collect" ? "" : `<a class="btn btn-line sm" href="/admin/print?order=${o.id}&amp;as=label" target="_blank">Print courier label</a>`}</div>
    <div class="acts">${open ? `<button class="btn btn-main sm" type="button" data-set="bought">Purchased</button><button class="btn btn-line sm" type="button" data-set="not">Not purchased</button><a class="btn ${late ? "btn-wa" : "btn-line"} sm" data-set="asked" href="https://wa.me/91${esc(o.phone)}?text=${encodeURIComponent(askText(o))}" target="_blank" rel="noopener">${icon("whatsapp-logo-fill")}Ask if they bought it</a>`
      : `<button class="btn btn-line sm" type="button" data-set="waiting">Change the answer</button><button class="btn btn-line sm danger" type="button" data-set="delete">Delete</button>`}</div></li>`;
}
function renderOrders() {
  const w = waiting(), done = book.orders.filter(o => o.status !== "waiting");
  $("#waiting-n").hidden = !w.length; $("#waiting-n").textContent = w.length; $("#orders-off").hidden = book.on;
  $("#orders-waiting").innerHTML = w.map(orderHtml).join("") || '<li class="empty">No orders are waiting.</li>';
  $("#orders-done").innerHTML = done.map(orderHtml).join("") || '<li class="empty">Orders you have answered will be listed here.</li>';
  $("#left-list").innerHTML = cat.products.map(p => { const s = stockOf(p.id); return `<li class="${s && free(s) <= 5 ? "low" : ""}"><span>${esc(p.name)}${s?.held ? `<small>${bagsText(s.held)} kept for waiting orders</small>` : ""}</span><b>${s ? s.bags : "Not counted"}</b></li>`; }).join("");
}
async function orderAct(body, msg) { try { book = await api("POST", "/api/admin/orders", body); renderOrders(); if (!Object.keys(draft).length) renderItems(); if (msg) toast(msg); return true; } catch (x) { toast(x.message, true); return false; } }
$("#p-orders").addEventListener("click", async e => {
  const b = e.target.closest("[data-set]"); if (!b) return;
  const id = +b.closest("[data-order]").dataset.order, action = b.dataset.set, o = book.orders.find(x => x.id === id);
  if (action === "delete" && !confirm(`Delete order ${o.code} with the buyer's name and address? This cannot be undone.`)) return;
  if (action !== "asked") b.disabled = true;
  const said = {bought: "Purchased. The bags are out of your count.", not: "Not purchased. The bags are back.", waiting: "Moved back to waiting.", delete: "Order deleted."}[action];
  if (!await orderAct({id, action}, said) && action !== "asked") b.disabled = false;
});
// New orders show up by themselves: once a minute, and whenever the owner comes back to this page
async function refresh() {
  if (document.hidden || $("#app-view").hidden || $("dialog[open]")) return;
  try { const n = waiting().length; book = await api("GET", "/api/admin/orders"); renderOrders(); if (!Object.keys(draft).length && !$("#items").contains(document.activeElement)) renderItems(); if (waiting().length > n) toast("A new order has come."); } catch { /* next time */ }
}
setInterval(refresh, 60000); document.addEventListener("visibilitychange", refresh);

/* ---------- alerts on this phone when an order comes ---------- */
let worker = null, sub = null, alertKey = "";
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const soon = (job, s) => Promise.race([job, new Promise((_, no) => setTimeout(no, s * 1000, new Error("slow")))]);
const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function drawAlerts(on, title, text) {
  $("#alerts").hidden = false; $("#alerts-title").textContent = title; $("#alerts-text").textContent = text;
  for (const b of $$("[data-alert]")) b.hidden = on === null || (b.dataset.alert === "on") === on;
}
const alertsOff = () => drawAlerts(false, "Get an alert when an order comes", "This phone will ring like a WhatsApp message, even when this page is closed. Turn it on once on each phone.");
const alertsOn = () => drawAlerts(true, "Order alerts are on for this phone", "You get an alert for every new order, even when this page is closed.");
async function startAlerts() {
  if (!book.on) return;
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return drawAlerts(null, "Get an alert when an order comes",
    apple ? "On iPhone: open this page in Safari, press Share, choose Add to Home Screen, then open Sai orders from the Home Screen and turn alerts on there." : "This browser cannot give alerts. Open this page in Chrome.");
  try {
    alertKey = (await api("GET", "/api/admin/push")).key; await navigator.serviceWorker.register("/admin/sw.js", {scope: "/admin/"}); worker = await navigator.serviceWorker.ready; sub = await worker.pushManager.getSubscription();
    sub && (await api("POST", "/api/admin/push", {endpoint: sub.endpoint, action: "check"})).on ? alertsOn() : alertsOff();
  } catch { alertsOff(); }
}
$("#alerts").addEventListener("click", async e => {
  const b = e.target.closest("[data-alert]"); if (!b) return; const does = b.dataset.alert; b.disabled = true;
  try {
    if (does === "on") {
      if (await Notification.requestPermission() !== "granted") throw new Error("Alerts are blocked for this website. Allow notifications in the browser's site settings, then try again.");
      const key = bytes(alertKey), old = sub && new Uint8Array(sub.options.applicationServerKey || []); if (sub && !(old.length === key.length && old.every((v, i) => v === key[i]))) { await sub.unsubscribe(); sub = null; }
      toast("Turning alerts on. This can take a few seconds.");
      try { sub ??= await soon(worker.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: key}), 30); } catch (x) { throw new Error(x.message === "slow" ? "The alert service did not answer. Check the internet and try again." : "This browser could not turn alerts on. Use Chrome on Android, or the Home Screen app on iPhone."); }
      await api("POST", "/api/admin/push", {endpoint: sub.endpoint, action: "on"}); alertsOn(); toast("Alerts are on. Press Send a test to see one.");
    } else if (!sub) alertsOff();
    else if (does === "test") { await api("POST", "/api/admin/push", {endpoint: sub.endpoint, action: "test"}); toast("Sent. The alert comes in a few seconds."); }
    else { await api("POST", "/api/admin/push", {endpoint: sub.endpoint, action: "off"}); await sub.unsubscribe(); sub = null; alertsOff(); toast("Alerts are off for this phone."); }
  } catch (x) { toast(x.message, true); }
  b.disabled = false;
});
navigator.serviceWorker?.addEventListener("message", () => refresh()); // an alert came while this page is open

/* ---------- items, prices and bags left ---------- */
const num = v => { const s = String(v).replace(/[,\s₹]/g, ""); return s === "" ? null : Math.round(Number(s)); };
// Same rule as the shop page: whole percent, rounded down
function gain(price, online) {
  if (Number.isNaN(price) || Number.isNaN(online)) return ["Use digits only.", 0];
  if (price === null) return ["Customers see \"Ask for today's price\".", 0];
  if (online === null) return ["No online price, so no saving is shown.", 0];
  if (online <= price) return ["The online price is not higher than ours, so no saving is shown.", 0];
  return [`Customers save ${rupee(online - price)}, ${Math.floor((online - price) / online * 100)}% less than online.`, 1];
}
const kept = p => ({price: p.price, online: p.online, bags: stockOf(p.id)?.bags ?? null}), priceOf = p => ({...kept(p), ...draft[p.id]});
const bagsLine = p => { const s = stockOf(p.id); return !s ? "" : s.held ? `${bagsText(s.held)} kept for waiting orders, ${free(s)} can still be ordered.` : s.bags ? "" : "No bags left, so the shop shows Out of stock."; };
const mvBtns = (i, n, side) => [[-1, "earlier", side ? "lf" : "up", !i], [1, "later", side ? "rt" : "dn", i >= n - 1]].map(([d, w, c, off]) => `<button class="mv ${c}" type="button" data-mv="${d}" aria-label="Move ${w}" ${off ? "disabled" : ""}>${icon("arrow-up-bold")}</button>`).join("");
function renderItems() {
  $("#items").innerHTML = cat.products.map((p, i) => { const v = priceOf(p), [g, good] = gain(v.price, v.online), d = draft[p.id] || {}, s = stockOf(p.id), gone = !p.stock || (s && !free(s));
    return `<li class="item${p.hidden || gone ? " off" : ""}" data-id="${p.id}"><img src="${esc(p.photos[0])}" alt="" loading="lazy">
      <div><h2>${esc(p.name)}<small lang="te">${esc(p.nameTe)}</small></h2><span class="tag">${p.kg} kg</span>${gone ? '<span class="tag red">Out of stock</span>' : ""}${p.hidden ? '<span class="tag red">Hidden</span>' : ""}</div>
      <div class="prices"><label>Our price<input data-k="price" inputmode="numeric" maxlength="9" value="${v.price ?? ""}" class="${"price" in d ? "dirty" : ""}"></label><label>Online price<input data-k="online" inputmode="numeric" maxlength="9" value="${v.online ?? ""}" class="${"online" in d ? "dirty" : ""}"></label><label>Bags left<input data-k="bags" inputmode="numeric" maxlength="6" value="${v.bags ?? ""}" class="${"bags" in d ? "dirty" : ""}"></label><p class="gain${good ? "" : " warn"}">${esc(g)}</p><p class="held">${bagsLine(p)}</p></div>
      <div class="acts"><button class="btn btn-line sm" type="button" data-do="edit">Edit</button><button class="btn btn-line sm" type="button" data-do="stock">${p.stock ? "Mark out of stock" : "Back in stock"}</button><button class="btn btn-line sm danger" type="button" data-do="del">Delete</button>${mvBtns(i, cat.products.length)}</div></li>`;
  }).join("") || '<li class="empty">No items yet. Press "Add an item".</li>';
  $("#sample-hint").hidden = !cat.shop.samplePrices;
  drawSaveBar();
}
function drawSaveBar() { const n = Object.keys(draft).length; $("#savebar").hidden = !n; $("#savebar-text").textContent = n === 1 ? "1 item changed" : `${n} items changed`; }
$("#items").addEventListener("input", e => {
  const inp = e.target.closest("[data-k]"); if (!inp) return;
  const li = inp.closest("li"), p = cat.products.find(x => x.id === li.dataset.id), k = inp.dataset.k, v = num(inp.value), d = draft[p.id] ??= {};
  if (Object.is(v, kept(p)[k])) delete d[k]; else d[k] = v;
  if (!Object.keys(d).length) delete draft[p.id];
  inp.classList.toggle("dirty", !!draft[p.id] && k in draft[p.id]);
  const now = priceOf(p), [g, good] = gain(now.price, now.online), el = $(".gain", li); el.textContent = g; el.classList.toggle("warn", !good); drawSaveBar();
});
$("#undo-prices").onclick = () => { draft = {}; renderItems(); };
$("#save-prices").onclick = async e => {
  const bad = cat.products.find(p => ["price", "online"].some(k => { const v = draft[p.id]?.[k] ?? null; return v !== null && !(v > 0 && v <= 1000000); }));
  if (bad) return toast(`Check the price of ${bad.name}. Use digits only.`, true);
  const badN = cat.products.find(p => !okBags(draft[p.id]?.bags ?? null)); if (badN) return toast(`Check the bags left of ${badN.name}. Use digits only.`, true);
  const d = draft; e.target.disabled = true;
  try {
    for (const [id, {bags}] of Object.entries(d)) if (bags !== undefined) { book = await api("POST", "/api/admin/orders", {item: id, bags}); delete d[id].bags; }
    const money = Object.values(d).some(x => Object.keys(x).length); draft = {};
    if (money) await commit(c => { c.products.forEach(p => Object.assign(p, d[p.id])); }, "Saved. The shop shows it within a minute."); else { render(); toast("Bags left saved."); }
  } catch (x) { draft = Object.fromEntries(Object.entries(d).filter(([, v]) => Object.keys(v).length)); renderItems(); toast(x.message, true); }
  e.target.disabled = false;
};
$("#items").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const id = b.closest("li").dataset.id, p = cat.products.find(x => x.id === id), at = c => c.products.findIndex(x => x.id === id);
  if (b.dataset.mv) return quick(c => { const i = at(c), d = +b.dataset.mv; if (c.products[i + d]) swap(c.products, i, d); }, "Order saved.");
  if (b.dataset.do === "edit") openEditor(p);
  if (b.dataset.do === "stock") quick(c => { const x = c.products[at(c)]; x.stock = !x.stock; }, p.stock ? "Marked out of stock." : "Back in stock.");
  if (b.dataset.do === "del" && confirm(`Delete ${p.name}? This cannot be undone. To remove it for a while, press Edit and tick "Hide from the website".`)) { delete draft[id]; quick(c => { c.products.splice(at(c), 1); }, "Item deleted."); }
});

$("#sample-off").onclick = () => { if (Object.keys(draft).length) return toast("Save the prices you typed first.", true); if (confirm("Are all the prices, and the online prices beside them, real? Buyers will see them as today's prices.")) quick(c => { c.shop.samplePrices = false; }, "Done. Buyers now see the online price and the saving.").then(() => { S.samplePrices.checked = cat.shop.samplePrices; }); };
const okBags = v => v === null || (Number.isInteger(v) && v >= 0 && v <= 100000);

/* ---------- item editor ---------- */
const ed = $("#editor"), form = $("#item-form"), F = form.elements;
let editing = null, photos = [], fresh = new Set(), originals = new Map(), busy = 0;
$("#about").innerHTML = ABOUT.map(a => `<label>${a.ask}<select name="${a.key}"><option value="">Not shown</option>${Object.entries(a.options).map(([v, l]) => `<option value="${v}">${l[0]}</option>`).join("")}</select></label>`).join("");
const OWN = "+other", telugu = [pair(F.name, F.nameTe, api), pair(F.type, F.typeTe, api), pair(F.desc, F.descTe, api)];
const TEXT = ["name", "nameTe", "type", "typeTe", "brand", "desc", "descTe", ...ABOUT.map(a => a.key)];
function openEditor(p) {
  editing = p?.id || null; photos = [...(p?.photos || [BAGS[0]])]; fresh = new Set(); originals = new Map();
  $("#ed-title").textContent = p ? `Edit ${p.name}` : "Add an item"; $("#ed-error").textContent = "";
  TEXT.forEach(k => { F[k].value = p?.[k] || ""; }); const v = p ? priceOf(p) : {price: null, online: null, bags: null};
  F.price.value = v.price ?? ""; F.online.value = v.online ?? ""; F.kg.value = p?.kg ?? 26; F.stock.checked = p ? p.stock : true; F.hidden.checked = !!p?.hidden;
  const types = [...new Set(cat.products.map(x => x.type))]; F.pick.innerHTML = `${p ? "" : '<option value="">Choose the type</option>'}${types.map(t => `<option>${esc(t)}</option>`).join("")}<option value="${OWN}">Other (type my own)</option>`;
  F.pick.value = p?.type || ""; $("#own-type").hidden = true; telugu.forEach(t => t.reset());
  F.bags.value = v.bags ?? ""; F.bags.disabled = !book.on; $("#bags-note").textContent = book.on ? "How many bags are in the shop now. It goes down when you mark an order as purchased. Leave it empty if you do not want to count." : "Counting starts once the orders database is set up.";
  drawPhotos(); drawSee(); ed.showModal(); ed.scrollTop = 0; F.name.focus({preventScroll: true});
}
$("#add-item").onclick = () => openEditor(null);
function drawSee() {
  const p = num(F.price.value), o = num(F.online.value), [g, good] = gain(p, o);
  $("#see").innerHTML = (p > 0 ? `${rupee(p)} ${good ? `<s>${rupee(o)}</s> ` : ""}` : "") + (good ? `<em>${esc(g)}</em>` : esc(g));
}
const sameType = v => cat.products.find(p => p.type.toLowerCase() === v.trim().toLowerCase());
form.addEventListener("input", drawSee);
F.pick.onchange = () => { // one from the list, or "Other", which opens a box to type a new one
  const own = F.pick.value === OWN; $("#own-type").hidden = !own; F.type.value = own ? "" : F.pick.value; F.typeTe.value = own ? "" : sameType(F.type.value)?.typeTe || "";
  telugu[1].reset(); if (own) F.type.focus();
};
function drawPhotos() {
  $("#pics").innerHTML = photos.map((s, i) => `<li data-i="${i}"><img src="${esc(s)}" alt="Picture ${i + 1}">${i ? '<button type="button" data-p="first">Make it the main one</button>' : "<b>Main picture</b>"}${s.startsWith("/media/") ? '<button type="button" data-p="adjust">Adjust</button>' : ""}<button type="button" data-p="remove" class="danger">Remove</button></li>`).join("");
  $("#bags").innerHTML = BAGS.map(s => `<button type="button" data-bag="${s}" aria-pressed="${photos.includes(s)}" aria-label="${s.match(/(\w+)\.webp/)[1]} bag"><img src="${s.replace(".webp", "-s.webp")}" alt="" width="450" height="540"></button>`).join("");
}
$("#pics").onclick = e => {
  const b = e.target.closest("[data-p]"); if (!b) return; const i = +b.closest("li").dataset.i;
  if (b.dataset.p === "remove") photos.splice(i, 1); if (b.dataset.p === "first") photos.unshift(photos.splice(i, 1)[0]);
  if (b.dataset.p === "adjust") return openAdjust(i); drawPhotos();
};
$("#bags").onclick = e => {
  const s = e.target.closest("[data-bag]")?.dataset.bag; if (!s) return;
  if (photos.includes(s)) photos = photos.filter(x => x !== s);
  else if (photos.length === 1 && BAGS.includes(photos[0])) photos = [s]; // swapping one drawn bag for another
  else if (photos.length < MAX_PHOTOS) photos.push(s); drawPhotos();
};
const setBusy = d => { busy += d; $("#pics-busy").hidden = !busy; $("#ed-save").disabled = !!busy; };
async function addPhoto(blob, original) { const src = await upload(blob); fresh.add(src); originals.set(src, original); return src; }
$("#add-photos").onchange = async e => {
  const files = [...e.target.files]; e.target.value = ""; $("#ed-error").textContent = ""; setBusy(1);
  for (const f of files) {
    if (photos.length >= MAX_PHOTOS) { $("#ed-error").textContent = `An item can have ${MAX_PHOTOS} pictures at most.`; break; }
    try { const src = await addPhoto(await compress(f, "product"), f); if (photos.length === 1 && BAGS.includes(photos[0])) photos = [src]; else photos.push(src); drawPhotos(); }
    catch (x) { $("#ed-error").textContent = `${f.name}: ${x.message}`; }
  }
  setBusy(-1);
};
const dropFresh = keep => { fresh.forEach(s => keep.has(s) || forget(s)); fresh.clear(); };
form.onsubmit = async e => {
  e.preventDefault(); const err = $("#ed-error"), kg = Number(F.kg.value.trim()), price = num(F.price.value), online = num(F.online.value), bags = num(F.bags.value), money = v => v === null || (v > 0 && v <= 1000000);
  const bad = !F.name.value.trim() ? ["name", "Enter the name of the rice."] : !F.type.value.trim() ? [F.pick.value === OWN ? "type" : "pick", F.pick.value === OWN ? "Type the kind of rice, for example Kurnool Sona." : "Choose the type of rice."] : !money(price) ? ["price", "Our price must be digits only, for example 2125."] : !money(online) ? ["online", "The online price must be digits only."] : !(kg > 0 && kg <= 200) ? ["kg", "Enter the bag weight in kg, for example 26."] : !okBags(bags) ? ["bags", "Bags left must be digits only, for example 40."] : !photos.length ? [null, "Add a picture, or choose a drawn bag."] : null;
  if (bad) { err.textContent = bad[1]; if (bad[0]) F[bad[0]].focus(); return; }
  err.textContent = ""; $("#ed-save").disabled = true; const known = sameType(F.type.value); if (known) F.type.value = known.type; // "hmt" joins HMT, not a second button
  await Promise.all(telugu.map(t => t.settle()));
  const item = {...Object.fromEntries(TEXT.map(k => [k, F[k].value.trim()])), price, online, kg, photos: [...photos], stock: F.stock.checked, hidden: F.hidden.checked}, id = editing, key = id || newId(item.name), old = draft[id];
  try {
    if (book.on && bags !== (stockOf(key)?.bags ?? null)) book = await api("POST", "/api/admin/orders", {item: key, bags});
    await commit(c => { if (id) { delete draft[id]; Object.assign(c.products.find(p => p.id === id), item); } else c.products.push({id: key, ...item}); }, id ? "Item saved." : "Item added.");
    dropFresh(media(cat)); ed.close();
  } catch (x) { if (old) draft[id] = old; err.textContent = x.message; }
  $("#ed-save").disabled = false;
};
const cancelEdit = () => { if (busy) return; dropFresh(new Set()); ed.close(); };
$("#ed-cancel").onclick = cancelEdit; ed.addEventListener("cancel", e => { e.preventDefault(); if (confirm("Close without saving this item?")) cancelEdit(); });

/* ---------- adjust one photo: zoom, move, turn ---------- */
const ad = $("#adjust"), stage = $("#stage"), sg = stage.getContext("2d");
let A = null;
const loadImg = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("That photo could not be opened.")); im.src = src; });
const sides = () => A.turn % 2 ? [A.h, A.w] : [A.w, A.h], whole = () => { const [w, h] = sides(); return Math.min(CARD_W / w, CARD_H / h); }, fill = () => { const [w, h] = sides(); return Math.max(CARD_W / w, CARD_H / h); };
function drawStage() {
  const [w, h] = sides(), mx = (w * A.s + CARD_W) / 2 - 60, my = (h * A.s + CARD_H) / 2 - 60;
  A.x = Math.max(-mx, Math.min(mx, A.x)); A.y = Math.max(-my, Math.min(my, A.y)); // never lose the photo outside the frame
  sg.setTransform(1, 0, 0, 1, 0, 0); sg.fillStyle = "#fff"; sg.fillRect(0, 0, CARD_W, CARD_H); sg.imageSmoothingQuality = "high";
  sg.translate(CARD_W / 2 + A.x, CARD_H / 2 + A.y); sg.rotate(A.turn * Math.PI / 2); sg.scale(A.s, A.s); sg.drawImage(A.im, -A.w / 2, -A.h / 2);
  $("#zoom").value = Math.log(A.s / (whole() * .5)) / Math.log(12) * 100;
}
const setStage = (im, w, h) => { A = {...A, im, w, h, x: 0, y: 0, turn: 0}; A.s = fill(); drawStage(); };
async function openAdjust(i) {
  A = {i}; $("#ad-error").textContent = "";
  try { const f = originals.get(photos[i]), im = f ? await createImageBitmap(f, {imageOrientation: "from-image"}) : await loadImg(photos[i]); A.file = f; setStage(im, im.width, im.height); ad.showModal(); stage.focus(); }
  catch (x) { $("#ed-error").textContent = x.message; }
}
$("#zoom").oninput = e => { const s = whole() * .5 * 12 ** (e.target.value / 100), k = s / A.s; A.x *= k; A.y *= k; A.s = s; drawStage(); };
$("#ad-fill").onclick = () => { A.s = fill(); A.x = A.y = 0; drawStage(); }; $("#ad-whole").onclick = () => { A.s = whole(); A.x = A.y = 0; drawStage(); };
$("#ad-turn").onclick = () => { const k = A.s / fill(); A.turn = (A.turn + 1) % 4; A.s = fill() * k; [A.x, A.y] = [-A.y, A.x]; drawStage(); };
$("#ad-auto").onclick = async () => { try { const b = await compress(A.file || await (await fetch(photos[A.i])).blob(), "product"), im = await createImageBitmap(b); setStage(im, im.width, im.height); } catch (x) { $("#ad-error").textContent = x.message; } };
let grab = null;
stage.onpointerdown = e => { stage.setPointerCapture(e.pointerId); grab = [e.clientX, e.clientY]; };
stage.onpointermove = e => { if (!grab) return; const k = CARD_W / stage.getBoundingClientRect().width; A.x += (e.clientX - grab[0]) * k; A.y += (e.clientY - grab[1]) * k; grab = [e.clientX, e.clientY]; drawStage(); };
stage.onpointerup = stage.onpointercancel = () => { grab = null; };
stage.onkeydown = e => { const m = {ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20]}[e.key]; if (m) { e.preventDefault(); A.x += m[0]; A.y += m[1]; drawStage(); } };
$("#ad-cancel").onclick = () => ad.close();
$("#ad-save").onclick = async e => {
  e.target.disabled = true; const old = photos[A.i];
  try { photos[A.i] = await addPhoto(await toBlob(stage), A.file); if (!A.file) originals.delete(photos[A.i]); if (fresh.delete(old)) forget(old); drawPhotos(); ad.close(); } catch (x) { $("#ad-error").textContent = x.message; }
  e.target.disabled = false;
};

/* ---------- shop details ---------- */
const sf = $("#shop-form"), S = sf.elements, DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
$("#days").innerHTML = DAYS.map((d, i) => `<label class="check"><input type="checkbox" name="day" value="${i}">${d}</label>`).join("");
const shopTelugu = [pair(S.address, S.addressTe, api), pair(S.notice, S.noticeTe, api)];
const PLAIN = ["address", "addressTe", "mapUrl", "gst", "fssai", "legalName", "care", "upiName", "notice", "noticeTe"];
const townRow = c => `<li><label>Town<input data-t="place" maxlength="40" value="${esc(c.place)}"></label><label>In Telugu<input data-t="placeTe" lang="te" maxlength="40" value="${esc(c.placeTe)}"></label><label>₹ for a bag<input data-t="rs" inputmode="numeric" maxlength="6" value="${esc(c.rs)}"></label><button class="icon-btn" type="button" data-t="remove" aria-label="Remove ${esc(c.place) || "this town"}">${icon("trash-bold")}</button></li>`;
const townsNow = () => $$("#towns li").map(li => Object.fromEntries($$("input", li).map(i => [i.dataset.t, i.value.trim()]))).map(c => ({...c, rs: num(c.rs)})), countTowns = () => { $("#towns-n").textContent = $$("#towns li").length; };
$("#add-town").onclick = () => { $("#towns").insertAdjacentHTML("beforeend", townRow({place: "", placeTe: "", rs: ""})); countTowns(); $("#towns li:last-child input").focus(); };
$("#towns").addEventListener("click", e => { const b = e.target.closest("[data-t=remove]"); if (b) { b.closest("li").remove(); countTowns(); } });
$("#towns").addEventListener("change", async e => { if (e.target.dataset.t !== "place") return; const te = $("[data-t=placeTe]", e.target.closest("li")); if (!te.value.trim()) te.value = await toTelugu(e.target.value, api); });
const digits = v => v.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
function fillWa(keep) { const list = [...new Set([S.phone1.value, S.phone2.value].map(digits).filter(d => d.length === 10))]; S.whatsapp.innerHTML = list.map(p => `<option value="${p}">${p.slice(0, 5)} ${p.slice(5)}</option>`).join(""); if (list.includes(keep)) S.whatsapp.value = keep; }
function fillShop() {
  const s = cat.shop; S.phone1.value = s.phones[0] || ""; S.phone2.value = s.phones[1] || ""; fillWa(s.whatsapp);
  [S.o1.value, S.c1.value] = s.hours[0] || ["", ""]; [S.o2.value, S.c2.value] = s.hours[1] || ["", ""];
  $$("[name=day]", sf).forEach(c => { c.checked = s.closedDays.includes(+c.value); });
  PLAIN.forEach(k => { S[k].value = s[k] || ""; }); S.samplePrices.checked = s.samplePrices; S.courierOn.checked = s.courierOn; $("#towns").innerHTML = (s.courier || []).map(townRow).join(""); countTowns(); shopTelugu.forEach(t => t.reset());
}
S.phone1.oninput = S.phone2.oninput = () => fillWa(S.whatsapp.value);
sf.onsubmit = async e => {
  e.preventDefault(); const err = $("#shop-error"), b = $("[type=submit]", sf); err.textContent = ""; b.disabled = true;
  await Promise.all(shopTelugu.map(t => t.settle()));
  const hours = [[S.o1.value, S.c1.value], [S.o2.value, S.c2.value]].filter(h => h[0] || h[1]);
  const shop = {phones: [S.phone1.value, S.phone2.value].map(v => v.trim()).filter(Boolean), whatsapp: S.whatsapp.value, hours, closedDays: $$("[name=day]:checked", sf).map(c => +c.value), samplePrices: S.samplePrices.checked, courierOn: S.courierOn.checked, courier: townsNow()};
  PLAIN.forEach(k => { shop[k] = S[k].value.trim(); });
  b.disabled = true; try { await commit(c => { Object.assign(c.shop, shop); }, "Shop details saved."); fillShop(); } catch (x) { err.textContent = x.message; } b.disabled = false;
};

/* ---------- gallery and videos ---------- */
function renderTiles(kind) {
  const g = kind === "gallery", list = cat[kind];
  $("#" + kind).innerHTML = list.map((x, i) => `<li data-id="${esc(x.id)}">${x.youtube ? `<img src="https://i.ytimg.com/vi/${esc(x.youtube)}/hqdefault.jpg" alt="">` : g ? `<img src="${esc(x.src)}" alt="" loading="lazy">` : `<video src="${esc(x.src)}" controls playsinline preload="metadata"></video>`}
    <div><label>${g ? "What is in this photo?" : "Title"}<input data-f="${g ? "alt" : "title"}" maxlength="${g ? 140 : 100}" value="${esc(g ? x.alt : x.title)}"></label><label>In Telugu<input data-f="${g ? "altTe" : "titleTe"}" lang="te" maxlength="${g ? 140 : 100}" value="${esc(g ? x.altTe : x.titleTe)}"></label><div class="acts">${mvBtns(i, list.length, true)}<button class="btn btn-line sm danger" type="button" data-do="del">Delete</button></div></div></li>`).join("") || `<li class="empty">${g ? "No photos yet." : "No videos yet."}</li>`;
}
for (const kind of ["gallery", "videos"]) {
  const at = (c, id) => c[kind].findIndex(x => x.id === id), one = kind === "gallery" ? "photo" : "video";
  $("#" + kind).addEventListener("change", async e => { // new English words also bring new Telugu ones
    const id = e.target.closest("li").dataset.id, k = e.target.dataset.f, v = e.target.value, te = k.endsWith("Te") ? null : await toTelugu(v, api);
    quick(c => { const x = c[kind][at(c, id)]; if (!x) return; x[k] = v; if (te !== null) x[k + "Te"] = te; }, te ? "Saved, with the Telugu." : "Saved."); });
  $("#" + kind).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const id = b.closest("li").dataset.id;
    if (b.dataset.mv) quick(c => { const i = at(c, id), d = +b.dataset.mv; if (c[kind][i + d]) swap(c[kind], i, d); }, "Order saved.");
    else if (confirm(`Delete this ${one}? This cannot be undone.`)) quick(c => { c[kind].splice(at(c, id), 1); }, `The ${one} is deleted.`); });
}
$("#add-gallery").onchange = async e => {
  const files = [...e.target.files], add = [], bad = []; e.target.value = "";
  for (const [i, f] of files.entries()) { toast(`Uploading photo ${i + 1} of ${files.length}`); try { add.push({id: newId("photo"), src: await upload(await compress(f, "gallery")), alt: ""}); } catch (x) { bad.push(`${f.name}: ${x.message}`); } }
  if (add.length) await commit(c => { c.gallery.push(...add); }, "Photos added. Say what is in each one.").catch(x => { add.forEach(a => forget(a.src)); bad.push(x.message); });
  if (bad.length) toast(bad.join(" "), true);
};
$("#video-form").onsubmit = async e => {
  e.preventDefault(); const f = e.target.elements, err = $("#video-error"), b = $("[type=submit]", e.target), title = f.title.value.trim(), url = f.youtube.value.trim(), file = f.file.files[0]; err.textContent = "";
  if (!title) { err.textContent = "Give the video a title."; f.title.focus(); return; }
  const id = newId("video"); let item, bar;
  b.disabled = true;
  try {
    if (url) { const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/); if (!m) throw new Error("That is not a YouTube video link. Copy it from the Share button on YouTube."); item = {id, youtube: m[1], wide: !/shorts\//.test(url), title}; }
    else {
      const type = file?.type || {mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime"}[file?.name.split(".").pop().toLowerCase()];
      if (!file) throw new Error("Paste a YouTube link or choose a video file."); if (!/^video\/(mp4|webm|quicktime)$/.test(type)) throw new Error("Use an MP4, WebM or MOV video."); if (file.size > 24 * 1048576) throw new Error("That video is over 24 MB. Trim it, or put it on YouTube and paste the link.");
      bar = document.createElement("div"); bar.className = "bar-up"; bar.innerHTML = "<i></i>"; e.target.append(bar);
      item = {id, src: await upload(new Blob([file], {type}), p => { bar.firstChild.style.width = p * 100 + "%"; }), title};
    }
    item.titleTe = await toTelugu(title, api); await commit(c => { c.videos.push(item); }, "Video added."); e.target.reset();
  } catch (x) { if (item?.src) forget(item.src); err.textContent = x.message; }
  bar?.remove(); b.disabled = false;
};

/* ---------- reviews ---------- */
const link = location.origin + "/review"; $("#review-link").textContent = link;
$("#copy-link").onclick = async () => { try { await navigator.clipboard.writeText(link); toast("Link copied. Paste it in WhatsApp."); } catch { toast("Select the link below and copy it.", true); } };
const revHtml = (r, acts) => `<li class="rev" data-id="${esc(r.id)}"><div><b>${esc(r.name)}</b>${r.place ? `, ${esc(r.place)}` : ""} <span class="stars" role="img" aria-label="${r.rating} stars">${icon("star-fill").repeat(r.rating)}</span><p>${esc(r.text)}</p></div><div class="acts">${acts}</div></li>`;
function renderReviews() {
  $("#pending-n").hidden = !pending.length; $("#pending-n").textContent = pending.length;
  $("#pending").innerHTML = pending.map(r => revHtml(r, '<button class="btn btn-main sm" type="button" data-act="approve">Approve</button><button class="btn btn-line sm danger" type="button" data-act="delete">Delete</button>')).join("") || '<li class="empty">No new reviews.</li>';
  $("#reviews").innerHTML = cat.reviews.map((r, i) => revHtml(r, mvBtns(i, cat.reviews.length) + '<button class="btn btn-line sm danger" type="button" data-do="del">Delete</button>')).join("") || '<li class="empty">No reviews on the website yet.</li>';
}
$("#pending").onclick = async e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const id = b.closest("li").dataset.id, action = b.dataset.act;
  if (action === "delete" && !confirm("Delete this review? This cannot be undone.")) return;
  b.disabled = true; try { const d = await api("POST", "/api/admin/reviews", {id, action}); pending = d.pending; if (d.catalog) cat = d.catalog; render(); toast(action === "approve" ? "The review is on the website." : "Review deleted."); } catch (x) { b.disabled = false; toast(x.message, true); }
};
$("#reviews").onclick = e => { const b = e.target.closest("button"); if (!b) return; const id = b.closest("li").dataset.id, at = c => c.reviews.findIndex(r => r.id === id);
  if (b.dataset.mv) quick(c => { const i = at(c), d = +b.dataset.mv; if (c.reviews[i + d]) swap(c.reviews, i, d); }, "Order saved."); else if (confirm("Delete this review? This cannot be undone.")) quick(c => { c.reviews.splice(at(c), 1); }, "Review deleted."); };
$("#review-form").onsubmit = async e => {
  e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)), err = $("#review-error"); err.textContent = "";
  if (!v.name.trim() || !v.text.trim()) { err.textContent = "Enter the name and what they said."; return; }
  try { await commit(c => { c.reviews.unshift({id: newId("review"), ...v, rating: +v.rating}); }, "Review added."); e.target.reset(); } catch (x) { err.textContent = x.message; }
};

start();
