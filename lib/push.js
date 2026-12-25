// Alerts on the owners' phones when an order comes (Web Push). The alert carries no details:
// the phone only learns that there is something new, so buyers' names never pass through Google or Apple.
import {b64url} from "./auth.js";

const part = v => b64url(new TextEncoder().encode(JSON.stringify(v)));
const SERVICE = /(^|\.)(googleapis\.com|google\.com|mozilla\.com|push\.apple\.com|notify\.windows\.com)$/; // the only places an alert may be sent to
export const goodEndpoint = v => { try { const u = new URL(v); return u.protocol === "https:" && !u.port && String(v).length <= 1000 && SERVICE.test(u.hostname); } catch { return false; } };

// The shop signs its alerts with a key pair of its own. It is made once, the first time an owner opens the alerts box, and stays in the database.
export async function pushKeys(d) {
  const read = async () => { const r = await d.prepare("SELECT v FROM settings WHERE k = 'push'").first(); return r && JSON.parse(r.v); };
  const have = await read(); if (have) return have;
  const pair = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign", "verify"]);
  const made = {jwk: await crypto.subtle.exportKey("jwk", pair.privateKey), pub: b64url(await crypto.subtle.exportKey("raw", pair.publicKey))};
  await d.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('push', ?1)").bind(JSON.stringify(made)).run();
  return read(); // two owners at the same moment both get the pair that was saved first
}

export async function sendAlert(keys, endpoint, site) {
  const key = await crypto.subtle.importKey("jwk", keys.jwk, {name: "ECDSA", namedCurve: "P-256"}, false, ["sign"]);
  const text = `${part({typ: "JWT", alg: "ES256"})}.${part({aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: site})}`;
  const sign = b64url(await crypto.subtle.sign({name: "ECDSA", hash: "SHA-256"}, key, new TextEncoder().encode(text)));
  const r = await fetch(endpoint, {method: "POST", headers: {TTL: "43200", Urgency: "high", Authorization: `vapid t=${text}.${sign}, k=${keys.pub}`}});
  return r.status;
}

export const siteOf = request => "https://" + new URL(request.url).host;

export async function alertOwners(d, request, only) {
  const {results} = only ? {results: [{endpoint: only}]} : await d.prepare("SELECT endpoint FROM alerts").all(); if (!results.length) return [];
  const keys = await pushKeys(d);
  return Promise.all(results.map(async ({endpoint}) => {
    let status = 0; try { status = await sendAlert(keys, endpoint, siteOf(request)); } catch (e) { console.error("alert not sent", e.message); }
    if (status === 404 || status === 410) await d.prepare("DELETE FROM alerts WHERE endpoint = ?1").bind(endpoint).run(); // alerts were turned off on that phone
    return status;
  }));
}
