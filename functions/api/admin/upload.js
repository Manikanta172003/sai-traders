import {json} from "../../../lib/auth.js";

// Workers KV holds up to 25 MiB per file; keep a safety margin
const TYPES = {
  "image/webp": ["webp", 8], "image/jpeg": ["jpg", 8], "image/png": ["png", 8],
  "video/mp4": ["mp4", 24], "video/webm": ["webm", 24], "video/quicktime": ["mov", 24]
}; // type -> [extension, max MB]

// Upload one photo or video. Body is the raw file; Content-Type says what it is.
export async function onRequestPost({env, request}) {
  const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  const rule = TYPES[type];
  if (!rule) return json({error: "Use a JPG, PNG or WebP photo, or an MP4, WebM or MOV video."}, 415);
  const max = rule[1] * 1024 * 1024;
  const tooBig = json({error: `That file is too big. The limit is ${rule[1]} MB.${rule[0] === "jpg" || rule[0] === "png" || rule[0] === "webp" ? "" : " For longer videos, paste a YouTube link instead."}`}, 413);
  if (Number(request.headers.get("Content-Length") || 0) > max) return tooBig;
  const body = await request.arrayBuffer();
  if (!body.byteLength) return json({error: "The file is empty."}, 400);
  if (body.byteLength > max) return tooBig;
  const key = `media/${crypto.randomUUID()}.${rule[0]}`;
  await env.STORE.put(key, body, {metadata: {type, size: body.byteLength}});
  return json({src: `/${key}`});
}

// Delete a file that is no longer used
export async function onRequestDelete({env, request}) {
  const src = new URL(request.url).searchParams.get("src") || "";
  const m = src.match(/^\/(media\/[0-9a-f-]{36}\.(?:webp|jpg|png|mp4|webm|mov))$/);
  if (!m) return json({ok: true}); // built-in site photos are never deleted
  await env.STORE.delete(m[1]);
  return json({ok: true});
}
