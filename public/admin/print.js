// Prints the bill or the courier label of one order
const $ = s => document.querySelector(s), esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const rupee = n => "₹" + Number(n).toLocaleString("en-IN"), nice = p => `${p.slice(0, 5)} ${p.slice(5)}`, kgs = n => String(Math.round(n * 100) / 100), num = v => { const n = Math.round(Number(String(v).replace(/[,\s₹]/g, ""))); return n >= 0 ? n : NaN; };
const ask = new URLSearchParams(location.search), id = Number(ask.get("order")), label = ask.get("as") === "label", form = $("#form");
const get = async u => { const r = await fetch(u, {credentials: "same-origin"}); if (r.status === 401) throw new Error("Log in on the owner page first, then open this again."); if (!r.ok) throw new Error("The order could not be opened. Check your internet and try again."); return r.json(); };
const box = (name, text, value, small = "") => `<label>${text}<input name="${name}" inputmode="numeric" maxlength="7" value="${esc(value)}">${small && `<small>${small}</small>`}</label>`;

let o, shop, items, note = ""; // note: the receipt as a WhatsApp message
const keep = `bill-${id}`, saved = (() => { try { return JSON.parse(localStorage.getItem(keep)) || {}; } catch { return {}; } })(); // what was typed for this bill, on this device
const from = () => `<b>${esc(shop.legalName || "Sai Traders")}</b>${shop.legalName && shop.legalName.toLowerCase() !== "sai traders" ? "<br>Sai Traders" : ""}<br>${esc(shop.address)}<br>Phone ${shop.phones.map(nice).join(", ")}`;

// The receipt the buyer gets on WhatsApp: one set of amounts, the words in English and Telugu
function receipt(rows, date, {ship, all, paid}) {
  const plain = v => String(v ?? "").replace(/[*_~`\s]+/g, " ").trim(), day = date.toLocaleDateString("en-IN", {day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata"}), left = all - paid;
  return [`*Sai Traders, Kadapa*\n*సాయి ట్రేడర్స్, కడప*`,
    `*Receipt / రసీదు*\nOrder / ఆర్డర్: ${o.code}\nBill / బిల్లు: ${o.id}\nDate / తేదీ: ${day}\nName / పేరు: ${plain(o.name)}`,
    rows.map(r => `${plain(r.name)}${items[r.item]?.nameTe ? ` / ${plain(items[r.item].nameTe)}` : ""}\n${r.qty} × ${rupee(r.each)} = ${rupee(r.each * r.qty)} (${kgs(r.kg * r.qty)} kg)`).join("\n\n"),
    [ship ? `Courier / కొరియర్: ${rupee(ship)}` : "", `*Total / మొత్తం: ${rupee(all)}*`, `*Received by UPI / UPI ద్వారా అందింది: ${rupee(paid)}*`, left ? `*Still to pay / ఇంకా కట్టాల్సింది: ${rupee(left)}*` : "Paid in full / పూర్తిగా చెల్లించారు"].filter(Boolean).join("\n"),
    "If a bag is torn or the rice is poor, send clear photos here straight away and we replace it. Photograph the bag before you open it.",
    "బస్తా చిరిగి వచ్చినా, బియ్యం బాగోలేకపోయినా వెంటనే స్పష్టమైన ఫోటోలు ఇక్కడ పంపండి, మార్చి ఇస్తాము. బస్తా తెరవక ముందే ఫోటో తీయండి.",
    [shop.legalName && plain(shop.legalName), shop.gst && `GSTIN ${shop.gst}`, shop.fssai && `FSSAI ${shop.fssai}`].filter(Boolean).join("\n"),
    "Thank you / ధన్యవాదాలు"].filter(Boolean).join("\n\n");
}

function drawBill() {
  const v = k => num(form.elements[k].value), bad = [...form.elements].some(e => Number.isNaN(num(e.value))), none = o.lines.find((l, i) => !v(`p${i}`)), date = new Date(o.done && o.status === "bought" ? o.done : Date.now());
  $("#say").textContent = bad ? "Use digits only in the boxes." : none ? `Type the price of ${none.name} first.` : "Check the amounts, then send the receipt or press Print. For a PDF, choose Save as PDF as the printer."; $("#print").disabled = $("#send").disabled = bad || !!none; $("#full").hidden = $("#send-note").hidden = bad || !!none; if (bad) return;
  const rows = o.lines.map((l, i) => ({...l, each: v(`p${i}`)})), bags = rows.reduce((a, r) => a + r.qty, 0), goods = rows.reduce((a, r) => a + r.qty * r.each, 0), ship = v("ship"), all = goods + ship, paid = Math.min(v("paid"), all);
  $("#full").textContent = `They paid the full ${rupee(all)}`; $("#full").value = all; $("#full").hidden ||= paid === all;
  $("#send").disabled ||= !paid; // a receipt is for money that has come
  $("#send-note").textContent = !paid ? "To send the receipt, first type the money received." : `The receipt says ${rupee(paid)} received, ${paid === all ? "paid in full" : `${rupee(all - paid)} still to pay`}.${o.how !== "collect" && !ship ? " The courier charge is empty." : ""}${shop.samplePrices ? " The shop still has sample prices, so check the price of each bag." : ""} WhatsApp opens with it written, and you press send there.`;
  note = receipt(rows, date, {ship, all, paid});
  $("#paper").innerHTML = `<article class="sheet-a4"><header class="b-head"><div class="b-shop"><div><img src="/assets/brand/board-en.svg" alt="Sai Traders" width="200" height="56"><p>${shop.legalName ? esc(shop.legalName) + "<br>" : ""}${esc(shop.address)}<br>Phone ${shop.phones.map(nice).join(", ")}${shop.gst ? `<br>GSTIN ${esc(shop.gst)}` : ""}${shop.fssai ? `<br>FSSAI ${shop.fssai[0] === "2" ? "registration" : "licence"} ${esc(shop.fssai)}` : ""}</p></div></div>
    <div><p class="b-title">Bill</p><dl><div><dt>Bill number</dt><dd>${o.id}</dd></div><div><dt>Order number</dt><dd>${esc(o.code)}</dd></div><div><dt>Date</dt><dd>${date.toLocaleDateString("en-IN", {day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata"})}</dd></div></dl></div></header>
    <div class="b-to"><span>Bill to</span><b>${esc(o.name)}</b>, ${nice(esc(o.phone))}<br>${o.how === "collect" ? "Collected from the shop" : `${esc(o.address).replace(/\s*\n\s*/g, ", ")}, ${esc(o.pin)}`}</div>
    <table><thead><tr><th>Rice</th><th>Bags</th><th>Weight</th><th>Price of a bag</th><th>Amount</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name)}${items[r.item]?.nameTe ? `<small lang="te">${esc(items[r.item].nameTe)}</small>` : ""}</td><td>${r.qty}</td><td>${kgs(r.kg * r.qty)} kg</td><td>${rupee(r.each)}</td><td>${rupee(r.each * r.qty)}</td></tr>`).join("")}</tbody>
      <tfoot>${ship ? `<tr><td colspan="4">${bags} ${bags === 1 ? "bag" : "bags"}</td><td>${rupee(goods)}</td></tr><tr><td colspan="4">Courier</td><td>${rupee(ship)}</td></tr>` : ""}<tr class="all"><td colspan="4">Total</td><td>${rupee(all)}</td></tr>${paid ? paid === all ? '<tr><td colspan="5">Paid in full by UPI</td></tr>' : `<tr><td colspan="4">Paid by UPI</td><td>${rupee(paid)}</td></tr><tr><td colspan="4"><b>Still to pay</b></td><td><b>${rupee(all - paid)}</b></td></tr>` : ""}</tfoot></table>
    <p class="b-foot">If a bag reaches you torn or the rice is poor, send clear photos on WhatsApp straight away and we replace it. Photograph the bag before you open it.</p></article>`;
}
function drawLabels() {
  const total = o.lines.reduce((a, l) => a + l.qty, 0), n = Math.min(num(form.elements.count.value) || 0, 200), kg = kgs(o.lines[0].kg), same = o.lines.every(l => l.kg === o.lines[0].kg);
  $("#print").disabled = !n; $("#say").textContent = n ? "One label for each bag, two on a page. Paste it flat on the bag." : "Type how many labels you need.";
  $("#paper").innerHTML = Array.from({length: n}, (_, i) => `<article class="tag-a5"><div class="which"><span>Order ${esc(o.code)}</span><span>${n === total ? `Bag ${i + 1} of ${total}` : ""}${same ? ` (${kg} kg rice)` : ""}</span></div>
    <div class="to">To<b>${esc(o.name)}</b>${esc(o.address).replace(/\s*\n\s*/g, "<br>")}<div class="pin">${esc(o.pin)}</div>Phone ${nice(esc(o.phone))}</div><div class="from">From ${from()}</div></article>`).join("");
}
try {
  const [book, cat] = await Promise.all([get("/api/admin/orders"), get("/api/admin/catalog")]);
  o = book.orders.find(x => x.id === id); shop = cat.shop; items = Object.fromEntries(cat.products.map(p => [p.id, p]));
  if (!o || (label && o.how === "collect")) throw new Error("That order is no longer in the list.");
  document.title = `${label ? "Label" : "Bill"} ${o.code} Sai Traders`; $("#title").textContent = `${label ? "Courier label" : "Receipt and bill"} for order ${o.code}`;
  form.innerHTML = label ? `<div class="two">${box("count", "Number of labels", o.lines.reduce((a, l) => a + l.qty, 0))}</div>`
    : `<div class="two">${o.lines.map((l, i) => box(`p${i}`, `Price of a bag, ${esc(l.name)} (₹)`, saved[`p${i}`] ?? l.price ?? 0)).join("")}${o.how === "collect" ? '<input type="hidden" name="ship" value="0">' : box("ship", "Courier charge (₹)", saved.ship ?? 0, o.ship ? `The buyer saw about ${rupee(o.ship)} a bag to ${esc(o.town)}.` : "")}${box("paid", "Money received (₹)", saved.paid ?? 0)}</div><div class="acts"><button class="btn btn-line sm" type="button" id="full"></button></div>${shop.gst ? "<small>Ask your accountant to check this bill once before you use it for GST.</small>" : "<small>Your GST and FSSAI numbers are printed here once you save them in Shop details.</small>"}`;
  form.hidden = $("#print").hidden = false; $("#send").hidden = $("#send-note").hidden = label; if (label) $("#print").className = "btn btn-main"; const draw = label ? drawLabels : drawBill; draw();
  const other = $("#other"); if (o.how !== "collect") { other.hidden = false; other.href = `/admin/print?order=${id}${label ? "" : "&as=label"}`; other.textContent = label ? "Open the bill" : "Open the courier label"; }
  form.oninput = () => { if (!label) try { localStorage.setItem(keep, JSON.stringify(Object.fromEntries(new FormData(form)))); } catch { /* private mode */ } draw(); };
  form.onsubmit = e => { e.preventDefault(); if (label) $("#print").click(); else document.activeElement?.blur(); }; // on the bill, the Go key only closes the keyboard
  if (!label) { $("#full").onclick = e => { form.elements.paid.value = e.currentTarget.value; form.oninput(); }; $("#send").onclick = () => window.open(`https://wa.me/91${o.phone}?text=${encodeURIComponent(note)}`, "_blank", "noopener"); }
  $("#print").onclick = () => window.print();
} catch (x) { $("#say").textContent = x.message; }
