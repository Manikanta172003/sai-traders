import {json} from "../../lib/auth.js";
import {db, buyerSays} from "../../lib/orders.js";

// Public: the buyer's own phone holds a secret key for the order. With it the shop page can ask "did you buy the rice?" and send the answer.
export async function onRequestPost({env, request}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read the answer."}, 400); }
  if (!/^[0-9a-f-]{36}$/.test(String(b.key)) || ![undefined, "yes", "no"].includes(b.answer)) return json({error: "Couldn't read the answer."}, 400);
  const d = await db(env), status = d && await buyerSays(d, b.key, b.answer);
  return status ? json({status}) : json({error: "That order was not found."}, 404);
}
