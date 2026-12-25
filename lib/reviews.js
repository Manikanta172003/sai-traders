// Reviews customers send from /review wait here until an owner approves them.
export const PENDING_KEY = "pending-reviews.json";
export const readPending = async env => (await env.STORE.get(PENDING_KEY, "json")) || [];
export const writePending = (env, list) => env.STORE.put(PENDING_KEY, JSON.stringify(list.slice(-100)));
