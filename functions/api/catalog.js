import {readCatalog} from "../../lib/catalog.js";
import {json} from "../../lib/auth.js";
import {lowStock} from "../../lib/orders.js";

// Public: what the shop page needs. Hidden items are left out. "left" is added when few bags remain.
export async function onRequestGet({env, request}) {
  const [cat, low] = await Promise.all([readCatalog(env, request), lowStock(env)]);
  const products = cat.products.filter(p => !p.hidden).map(p => p.id in low ? {...p, left: low[p.id], stock: p.stock && low[p.id] > 0} : p);
  return json({...cat, products}, 200, {"Cache-Control": "no-cache"});
}
