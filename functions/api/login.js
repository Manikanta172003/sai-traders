import {configured, allowedEmail, safeEqual, makeCookie, json, whoTries, mayTry, clearTries} from "../../lib/auth.js";
import {db} from "../../lib/orders.js";

export async function onRequestPost({env, request}) {
  if (!configured(env)) return json({error: "Owner login is not set up yet. Add ADMIN_EMAILS, ADMIN_PASSWORD and SESSION_SECRET in Cloudflare."}, 503);
  let body;
  try { body = await request.json(); } catch { return json({error: "Enter your email and password."}, 400); }
  const email = String(body.email || "").trim(), password = String(body.password || "");
  const d = await db(env).catch(() => null), who = await whoTries(env, request);
  if (d && !(await mayTry(d, who))) return json({error: "Too many wrong tries. Wait 15 minutes, then try again."}, 429);
  const emailOk = allowedEmail(env, email), passOk = await safeEqual(password, env.ADMIN_PASSWORD);
  const ok = emailOk && passOk;
  if (!ok) {
    await new Promise(r => setTimeout(r, 900)); // slow down password guessing
    return json({error: "That email and password don't match. Try again."}, 401);
  }
  if (d) await clearTries(d, who);
  const secure = new URL(request.url).protocol === "https:";
  return json({email: email.toLowerCase()}, 200, {"Set-Cookie": await makeCookie(env, email, secure)});
}
