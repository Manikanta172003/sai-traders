import {sessionEmail, json} from "../../../lib/auth.js";

// Every /api/admin/* request must come from a logged-in owner
export async function onRequest(ctx) {
  const email = await sessionEmail(ctx.env, ctx.request);
  if (!email) return json({error: "Please log in again."}, 401);
  // Changes must come from the admin page itself (blocks cross-site form posts)
  if (ctx.request.method !== "GET" && ctx.request.headers.get("X-Owner-Request") !== "1") return json({error: "Request blocked."}, 403);
  ctx.data.email = email;
  return ctx.next();
}
