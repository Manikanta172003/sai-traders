import {json} from "../../../lib/auth.js";
import {db, listOrders, readStock, setStatus, setBags, markAsked, dropOrder} from "../../../lib/orders.js";

const all = async d => { const [orders, stock] = await Promise.all([listOrders(d), readStock(d)]); return json({on: true, now: Date.now(), orders, stock}); };

// Owners: every order, and how many bags are left
export async function onRequestGet({env}) { const d = await db(env); return d ? all(d) : json({on: false, now: Date.now(), orders: [], stock: []}); }

// Owners: {id, action: "bought" | "not" | "waiting" | "asked" | "delete"} for an order, or {item, bags} to set the count (null: stop counting)
export async function onRequestPost({env, request}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read the request."}, 400); }
  const d = await db(env);
  if (!d) return json({error: "The orders database is not set up yet."}, 503);
  if (typeof b.item === "string") {
    if (!/^[a-z0-9-]{1,60}$/.test(b.item) || !(b.bags === null || (Number.isInteger(b.bags) && b.bags >= 0 && b.bags <= 100000))) return json({error: "Type how many bags are left, using digits only."}, 400);
    await setBags(d, b.item, b.bags); return all(d);
  }
  if (!Number.isInteger(b.id) || !await d.prepare("SELECT 1 FROM orders WHERE id = ?1").bind(b.id).first()) return json({error: "That order is no longer in the list. Reload the page."}, 404);
  if (["bought", "not", "waiting"].includes(b.action)) await setStatus(d, b.id, b.action);
  else if (b.action === "asked") await markAsked(d, b.id);
  else if (b.action === "delete") await dropOrder(d, b.id);
  else return json({error: "Unknown action."}, 400);
  return all(d);
}
