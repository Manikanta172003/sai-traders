import {json} from "../../../lib/auth.js";
import {db, orderRows} from "../../../lib/orders.js";

const STATUS = {waiting: "Waiting", bought: "Purchased", not: "Not purchased"};
// Quotes for Excel. A cell that starts like a formula gets a ' in front, so text typed by a buyer can never run in Excel.
const cell = v => { let s = String(v ?? "").replace(/\s*\n\s*/g, ", "); if (typeof v !== "number" && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

// Owners: every order as a file that opens in Excel
export async function onRequestGet({env}) {
  const d = await db(env);
  if (!d) return json({error: "The orders database is not set up yet."}, 503);
  const ist = ms => new Date(ms + 330 * 60000).toISOString().slice(0, 16).replace("T", " ");
  const rows = (await orderRows(d)).map(r => [r.id, r.code, ist(r.at), STATUS[r.status] || r.status, r.buyer === "yes" ? "Bought" : r.buyer === "no" ? "Not bought" : "", r.name, r.phone, r.how === "collect" ? "Collect from shop" : "Courier", r.address, r.pin, r.town, r.item, r.kg, r.qty, r.price, r.price ? r.price * r.qty : ""]);
  const head = ["Bill number", "Order number", "Date and time", "Status", "Buyer says", "Name", "Phone", "How", "Address", "PIN code", "Town", "Rice", "Kg in a bag", "Bags", "Price of a bag", "Amount"];
  return new Response("\ufeff" + [head, ...rows].map(r => r.map(cell).join(",")).join("\r\n") + "\r\n", {headers: {
    "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sai-traders-orders-${ist(Date.now()).slice(0, 10)}.csv"`, "Cache-Control": "no-store"}});
}
