// Owner login: signed session cookie. Settings come from Cloudflare secrets:
//   ADMIN_EMAILS   comma-separated emails allowed to log in
//   ADMIN_PASSWORD shared owner password
//   SESSION_SECRET long random string used to sign the cookie
const enc = new TextEncoder();
const COOKIE = "sai_owner";
const DAY = 86400;

export const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

// Constant-time compare via hashing both sides
export async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([a, b].map(v => crypto.subtle.digest("SHA-256", enc.encode(String(v)))));
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export function configured(env) {
  return !!(env.ADMIN_EMAILS && env.ADMIN_PASSWORD && env.SESSION_SECRET && env.SESSION_SECRET.length >= 32);
}

export function allowedEmail(env, email) {
  const list = String(env.ADMIN_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(String(email || "").trim().toLowerCase());
}

export async function makeCookie(env, email, secure) {
  const exp = Math.floor(Date.now() / 1000) + 7 * DAY;
  const payload = `${email.toLowerCase()}|${exp}`;
  const value = `${btoa(payload)}.${await hmac(env.SESSION_SECRET, payload)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${7 * DAY}${secure ? "; Secure" : ""}`;
}

export function clearCookie(secure) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? "; Secure" : ""}`;
}

export async function sessionEmail(env, request) {
  if (!configured(env)) return null;
  const m = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [p64, sig] = m[1].split(".");
  let payload;
  try { payload = atob(p64); } catch { return null; }
  if (!(await safeEqual(sig || "", await hmac(env.SESSION_SECRET, payload)))) return null;
  const [email, exp] = payload.split("|");
  if (!(Number(exp) > Date.now() / 1000) || !allowedEmail(env, email)) return null;
  return email;
}

// Password guessing: 8 wrong tries from one connection, then a wait of 15 minutes. Only a scrambled form of the address is kept.
const MAX_TRIES = 8, WAIT = 15 * 60e3;
export async function whoTries(env, request) {
  const ip = request.headers.get("CF-Connecting-IP") || "local", net = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  return (await hmac(env.SESSION_SECRET, `try|${net}`)).slice(0, 24);
}
// Counts this try first, so many tries sent at once are all counted. true = may go on.
export async function mayTry(d, who, now = Date.now()) {
  await d.prepare("DELETE FROM tries WHERE till < ?1").bind(now).run();
  const r = await d.prepare("INSERT INTO tries (who, n, till) VALUES (?1, 1, ?2) ON CONFLICT(who) DO UPDATE SET n = n + 1 RETURNING n").bind(who, now + WAIT).first();
  return r.n <= MAX_TRIES;
}
export const clearTries = (d, who) => d.prepare("DELETE FROM tries WHERE who = ?1").bind(who).run();

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {status, headers: {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers}});
