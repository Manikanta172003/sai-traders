// Serves uploaded photos and videos from Workers KV, with byte ranges so videos can seek on phones
export async function onRequestGet({env, request, params}) {
  const key = "media/" + [].concat(params.path || []).join("/");
  if (!/^media\/[0-9a-f-]{36}\.(webp|jpg|png|mp4|webm|mov)$/.test(key)) return new Response("Not found", {status: 404});
  const {value, metadata} = await env.STORE.getWithMetadata(key, {type: "arrayBuffer", cacheTtl: 86400});
  if (!value) return new Response("Not found", {status: 404});
  const size = value.byteLength;
  const h = new Headers({
    "Content-Type": metadata?.type || "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "ETag": `"${key.slice(6, 42)}"`
  });
  if (request.headers.get("If-None-Match") === h.get("ETag")) return new Response(null, {status: 304, headers: h});
  const m = (request.headers.get("Range") || "").match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start, end;
    if (m[1]) { start = +m[1]; end = m[2] ? Math.min(+m[2], size - 1) : size - 1; }
    else { start = Math.max(0, size - +m[2]); end = size - 1; }
    if (start > end || start >= size) return new Response(null, {status: 416, headers: {"Content-Range": `bytes */${size}`}});
    h.set("Content-Range", `bytes ${start}-${end}/${size}`);
    h.set("Content-Length", String(end - start + 1));
    return new Response(value.slice(start, end + 1), {status: 206, headers: h});
  }
  h.set("Content-Length", String(size));
  return new Response(value, {headers: h});
}
