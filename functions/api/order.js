import {json} from "../../lib/auth.js";
import {readCatalog} from "../../lib/catalog.js";
import {db, saveOrder} from "../../lib/orders.js";
import {alertOwners} from "../../lib/push.js";

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, max);

// Public: the shop page saves a copy of the order while WhatsApp opens. Prices are taken from our own list, never from the visitor.
export async function onRequestPost({env, request, waitUntil}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read the order."}, 400); }
  if (b.website) return json({ok: true}); // hidden field: only bots fill it in
  const o = {key: String(b.key), code: String(b.code), name: clean(b.name, 60), phone: String(b.phone ?? "").replace(/\D/g, ""), address: clean(b.address, 300), pin: String(b.pin ?? ""), how: b.how === "collect" ? "collect" : "courier"};
  const collect = o.how === "collect"; if (collect) o.address = o.pin = ""; // nobody needs the address of a buyer who comes to the shop
  if (!/^[0-9a-f-]{36}$/.test(o.key) || !/^\d{5}$/.test(o.code)) return json({error: "Couldn't read the order."}, 400);
  if (!o.name || !/^[6-9]\d{9}$/.test(o.phone) || !collect && (o.address.length < 8 || !/^[1-9]\d{5}$/.test(o.pin))) return json({error: "Check the name, phone, address and PIN code."}, 400);
  const {shop, products} = await readCatalog(env, request), want = b.items && typeof b.items === "object" ? b.items : {};
  o.lines = products.filter(p => !p.hidden && p.stock).map(p => ({item: p.id, name: p.name, kg: p.kg, price: p.price, qty: Math.floor(Number(Object.hasOwn(want, p.id) ? want[p.id] : 0))})).filter(l => l.qty >= 1 && l.qty <= 200);
  const town = !collect && shop.courierOn ? shop.courier.find(c => c.place === b.town) : null;
  o.town = town?.place ?? null; o.ship = town?.rs ?? null;
  if (!o.lines.length) return json({error: "There are no bags in this order."}, 400);

  const d = await db(env);
  if (!d) return json({error: "Orders are not saved yet. The order still reaches us on WhatsApp."}, 503);
  // At most 10 orders per hour from one connection, so nobody can fill the list with false orders
  const rl = `rl:order:${request.headers.get("CF-Connecting-IP") || "local"}`, count = Number(await env.STORE.get(rl)) || 0;
  if (count >= 10) return json({error: "Too many orders from this connection. Send it on WhatsApp."}, 429);
  await env.STORE.put(rl, String(count + 1), {expirationTtl: 3600});
  const saved = await saveOrder(d, o);
  if (saved === "new") waitUntil(alertOwners(d, request).catch(e => console.error("alert not sent", e.message)));
  return saved ? json({ok: true}) : json({closed: true}, 409);
}
