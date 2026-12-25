import {json} from "../../../lib/auth.js";
import {db} from "../../../lib/orders.js";
import {pushKeys, goodEndpoint, alertOwners} from "../../../lib/push.js";

// Owners: the public key a phone needs before it can ask for alerts
export async function onRequestGet({env}) { const d = await db(env); return d ? json({key: (await pushKeys(d)).pub}) : json({error: "The orders database is not set up yet."}, 503); }

// Owners: {endpoint, action: "on" | "off" | "check" | "test"} for the phone in their hand
export async function onRequestPost({env, request}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read the request."}, 400); }
  const d = await db(env);
  if (!d) return json({error: "The orders database is not set up yet."}, 503);
  if (!goodEndpoint(b.endpoint)) return json({error: "This browser cannot get alerts. Use Chrome on Android, or Safari on iPhone."}, 400);
  if (b.action === "on") {
    await d.batch([d.prepare("INSERT OR REPLACE INTO alerts (endpoint, at) VALUES (?1, ?2)").bind(b.endpoint, Date.now()),
      d.prepare("DELETE FROM alerts WHERE endpoint NOT IN (SELECT endpoint FROM alerts ORDER BY at DESC LIMIT 10)")]);
  } else if (b.action === "off") await d.prepare("DELETE FROM alerts WHERE endpoint = ?1").bind(b.endpoint).run();
  else if (b.action === "test") {
    const [status] = await alertOwners(d, request, b.endpoint);
    if (!(status >= 200 && status < 300)) return json({error: "The test alert could not be sent. Turn alerts off and on again."}, 502);
  } else if (b.action !== "check") return json({error: "Unknown action."}, 400);
  return json({on: !!await d.prepare("SELECT 1 FROM alerts WHERE endpoint = ?1").bind(b.endpoint).first()});
}
