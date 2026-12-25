import {json} from "../../../lib/auth.js";

// Owners: English to Telugu. Cloudflare's own translation model (IndicTrans2) is used when the AI binding is there,
// otherwise the free MyMemory service. Only shop text comes here, never a customer's details.
async function cloudflare(env, texts) {
  if (!env.AI) return [];
  try { return (await env.AI.run("@cf/ai4bharat/indictrans2-en-indic-1B", {text: texts, target_language: "tel_Telu"}))?.translations || []; }
  catch (e) { console.error("Workers AI translation failed", e); return []; }
}
async function myMemory(text) {
  try {
    const r = await fetch("https://api.mymemory.translated.net/get?" + new URLSearchParams({q: text, langpair: "en|te"}), {signal: AbortSignal.timeout(7000)});
    const d = await r.json();
    return r.ok && Number(d.responseStatus) === 200 ? d.responseData.translatedText : "";
  } catch { return ""; }
}
// Machine translators call raw rice "ముడి బియ్యం" (unprocessed). Every shop in Andhra says "పచ్చి బియ్యం".
const fix = s => String(s || "").replace(/ముడి బియ్య/g, "పచ్చి బియ్య").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
const telugu = s => /[\u0C00-\u0C7F]/.test(s);

export async function onRequestPost({env, request}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read the text."}, 400); }
  const texts = (Array.isArray(b.texts) ? b.texts : []).slice(0, 8).map(t => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, 400));
  if (!texts.length || texts.some(t => !t)) return json({error: "There is no text to translate."}, 400);
  const first = (await cloudflare(env, texts)).map(fix);
  const te = await Promise.all(texts.map(async (t, i) => { if (telugu(first[i])) return first[i]; const s = fix(await myMemory(t)); return telugu(s) ? s : ""; }));
  return json({te});
}
