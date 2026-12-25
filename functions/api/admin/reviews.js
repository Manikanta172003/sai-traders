import {json} from "../../../lib/auth.js";
import {readCatalog, cleanCatalog, CATALOG_KEY} from "../../../lib/catalog.js";
import {readPending, writePending} from "../../../lib/reviews.js";

// Owners: list reviews waiting for approval
export const onRequestGet = async ({env}) => json(await readPending(env));

// Owners: approve (publish) or delete a waiting review. Body: {id, action: "approve" | "delete"}
export async function onRequestPost({env, request}) {
  let b;
  try { b = await request.json(); } catch { return json({error: "Couldn't read the request."}, 400); }
  const list = await readPending(env);
  const r = list.find(x => x.id === b.id);
  if (!r) return json({error: "That review was already handled. Reload the page."}, 404);
  if (b.action === "approve") {
    const cat = await readCatalog(env, request);
    cat.reviews = [{id: r.id, name: r.name, place: r.place, rating: r.rating, text: r.text}, ...(cat.reviews || [])];
    const {catalog, error} = cleanCatalog(cat);
    if (error) return json({error}, 400);
    await env.STORE.put(CATALOG_KEY, JSON.stringify(catalog));
    await writePending(env, list.filter(x => x.id !== r.id));
    return json({catalog, pending: list.filter(x => x.id !== r.id)});
  }
  if (b.action === "delete") {
    const rest = list.filter(x => x.id !== r.id);
    await writePending(env, rest);
    return json({pending: rest});
  }
  return json({error: "Unknown action."}, 400);
}
