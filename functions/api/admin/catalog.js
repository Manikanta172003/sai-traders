import {readCatalog, cleanCatalog, stampPrices, CATALOG_KEY} from "../../../lib/catalog.js";
import {json} from "../../../lib/auth.js";

export const onRequestGet = async ({env, request}) => json(await readCatalog(env, request));

export async function onRequestPut({env, request}) {
  let input;
  try { input = await request.json(); } catch { return json({error: "Couldn't read the changes. Reload the page and try again."}, 400); }
  const before = await readCatalog(env, request);
  // Two owners editing at once: never overwrite newer changes silently
  if ((before.updated || "") > (input?.updated || "")) return json({error: "Someone else changed the shop just now. Reload the page, then make your change again."}, 409);
  const {catalog, error} = cleanCatalog(input);
  if (error) return json({error}, 400);
  await env.STORE.put(CATALOG_KEY, JSON.stringify(stampPrices(before, catalog)));
  return json(catalog);
}
