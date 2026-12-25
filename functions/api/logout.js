import {clearCookie, json} from "../../lib/auth.js";

export async function onRequestPost({request}) {
  return json({ok: true}, 200, {"Set-Cookie": clearCookie(new URL(request.url).protocol === "https:")});
}
