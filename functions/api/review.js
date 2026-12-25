import {json} from "../../lib/auth.js";
import {readPending, writePending} from "../../lib/reviews.js";

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// Public: a customer sends a review. It is stored as pending; owners approve it in the owner panel.
export async function onRequestPost({env, request}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read your review. Try again."}, 400); }
  if (b.website) return json({ok: true}); // hidden field: only bots fill it in
  const name = clean(b.name, 60), place = clean(b.place, 60), text = clean(b.text, 500);
  const rating = Math.round(Number(b.rating));
  if (!name) return json({error: "Enter your name."}, 400);
  if (!(rating >= 1 && rating <= 5)) return json({error: "Choose how many stars."}, 400);
  if (text.length < 5) return json({error: "Write a few words about your order."}, 400);

  // At most 3 reviews per hour from one connection
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const rlKey = `rl:review:${ip}`;
  const count = Number(await env.STORE.get(rlKey)) || 0;
  if (count >= 3) return json({error: "Thanks! You've already sent a few reviews. Please try again later."}, 429);
  await env.STORE.put(rlKey, String(count + 1), {expirationTtl: 3600});

  const list = await readPending(env);
  list.push({id: "r-" + crypto.randomUUID().slice(0, 8), name, place, rating, text, at: new Date().toISOString()});
  await writePending(env, list);
  return json({ok: true});
}
