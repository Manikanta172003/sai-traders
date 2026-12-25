// Orders and the number of bags left live in a D1 database (binding DB): two people can order in the same second,
// and a database counts that correctly where the KV storage would not.
export const HOUR = 3600e3;
const HOLD = 24 * HOUR;       // an order nobody has answered keeps its bags aside for one day
const SHOW_UNDER = 50;        // the shop page is only told the exact number when it is below this

let made = false;
export async function db(env) {
  if (!env.DB) return null;   // database not set up yet: the shop still takes orders on WhatsApp
  if (!made) {
    await env.DB.batch([
      "CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT, okey TEXT UNIQUE, at INTEGER, status TEXT DEFAULT 'waiting', done INTEGER, buyer TEXT, asked INTEGER, name TEXT, phone TEXT, address TEXT, pin TEXT)",
      "CREATE TABLE IF NOT EXISTS order_lines (ord INTEGER, item TEXT, name TEXT, kg REAL, qty INTEGER, price INTEGER, took INTEGER DEFAULT 0)",
      "CREATE TABLE IF NOT EXISTS stock (item TEXT PRIMARY KEY, bags INTEGER)",
      "CREATE INDEX IF NOT EXISTS lines_ord ON order_lines (ord)",
      "CREATE INDEX IF NOT EXISTS orders_status ON orders (status, at)",
      "CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)",
      "CREATE TABLE IF NOT EXISTS alerts (endpoint TEXT PRIMARY KEY, at INTEGER)",
      "CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, n INTEGER, till INTEGER)"
    ].map(q => env.DB.prepare(q)));
    // Columns added after the first version. how: courier or collect. town, ship: the courier estimate the buyer saw for one bag.
    const {results} = await env.DB.prepare("SELECT name FROM pragma_table_info('orders')").all(), have = new Set(results.map(r => r.name));
    for (const [col, type] of [["how", "TEXT DEFAULT 'courier'"], ["town", "TEXT"], ["ship", "INTEGER"]])
      if (!have.has(col)) try { await env.DB.prepare(`ALTER TABLE orders ADD COLUMN ${col} ${type}`).run(); } catch (e) { if (!/duplicate column/i.test(e.message)) throw e; }
    made = true;
  }
  return env.DB;
}

// bags: how many are in the shop. held: how many of those are kept aside for orders still waiting for an answer.
export async function readStock(d) {
  const {results} = await d.prepare(`SELECT s.item, s.bags, COALESCE((SELECT SUM(l.qty) FROM order_lines l JOIN orders o ON o.id = l.ord
    WHERE l.item = s.item AND o.status = 'waiting' AND (o.at > ?1 OR o.buyer = 'yes')), 0) AS held FROM stock s`).bind(Date.now() - HOLD).all();
  return results;
}

// For the shop page: {itemId: bags that can still be ordered}, only for items that are running low
export async function lowStock(env) {
  try {
    const d = await db(env); if (!d) return {};
    return Object.fromEntries((await readStock(d)).map(s => [s.item, Math.max(0, s.bags - s.held)]).filter(([, n]) => n < SHOW_UNDER));
  } catch (e) { console.error("stock could not be read", e); return {}; } // the price list must still open
}

export async function setBags(d, item, bags) {
  if (bags === null) await d.prepare("DELETE FROM stock WHERE item = ?1").bind(item).run();
  else await d.prepare("INSERT INTO stock (item, bags) VALUES (?1, ?2) ON CONFLICT (item) DO UPDATE SET bags = ?2").bind(item, bags).run();
}

// Save a new order, or the changed version of one the buyer already sent. Returns "new", "changed", or "" when the owner has already closed it.
export async function saveOrder(d, o) {
  const old = await d.prepare("SELECT status FROM orders WHERE okey = ?1").bind(o.key).first();
  if (old && old.status !== "waiting") return "";
  await d.batch([
    d.prepare(`INSERT INTO orders (code, okey, at, name, phone, address, pin, how, town, ship) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT (okey) DO UPDATE SET name = ?4, phone = ?5, address = ?6, pin = ?7, how = ?8, town = ?9, ship = ?10`).bind(o.code, o.key, Date.now(), o.name, o.phone, o.address, o.pin, o.how, o.town, o.ship),
    d.prepare("DELETE FROM order_lines WHERE ord = (SELECT id FROM orders WHERE okey = ?1)").bind(o.key),
    ...o.lines.map(l => d.prepare("INSERT INTO order_lines (ord, item, name, kg, qty, price) SELECT id, ?2, ?3, ?4, ?5, ?6 FROM orders WHERE okey = ?1").bind(o.key, l.item, l.name, l.kg, l.qty, l.price))
  ]);
  return old ? "changed" : "new";
}

// One row for each kind of rice in each order, oldest first: the Excel download
export const orderRows = async d => (await d.prepare(`SELECT o.id, o.code, o.at, o.status, o.buyer, o.name, o.phone, o.how, o.address, o.pin, o.town, l.name AS item, l.kg, l.qty, l.price
  FROM orders o JOIN order_lines l ON l.ord = o.id ORDER BY o.at, o.id`).all()).results;

export async function listOrders(d) {
  const {results: orders} = await d.prepare(`SELECT id, code, at, status, done, buyer, asked, name, phone, address, pin, how, town, ship FROM orders
    ORDER BY status = 'waiting' DESC, at DESC LIMIT 300`).all();
  const {results: lines} = await d.prepare(`SELECT ord, item, name, kg, qty, price FROM order_lines WHERE ord IN
    (SELECT id FROM orders ORDER BY status = 'waiting' DESC, at DESC LIMIT 300)`).all();
  const by = {}; for (const {ord, ...l} of lines) (by[ord] ??= []).push(l);
  return orders.map(o => ({...o, lines: by[o.id] || []}));
}

// Purchased takes the bags out of the shop count, anything else puts them back. All steps run together or not at all.
export async function setStatus(d, id, status) {
  const now = "(SELECT status FROM orders WHERE id = ?1)", mine = "(SELECT item FROM order_lines WHERE ord = ?1)", took = "COALESCE((SELECT took FROM order_lines WHERE ord = ?1 AND item = stock.item), 0)";
  await d.batch([
    ...(status === "bought" ? [
      `UPDATE order_lines SET took = MIN(qty, MAX(0, COALESCE((SELECT bags FROM stock WHERE stock.item = order_lines.item), 0))) WHERE ord = ?1 AND ${now} <> 'bought'`,
      `UPDATE stock SET bags = bags - ${took} WHERE item IN ${mine} AND ${now} <> 'bought'`
    ] : [
      `UPDATE stock SET bags = bags + ${took} WHERE item IN ${mine} AND ${now} = 'bought'`,
      "UPDATE order_lines SET took = 0 WHERE ord = ?1"
    ]).map(q => d.prepare(q).bind(id)),
    d.prepare("UPDATE orders SET status = ?2, done = ?3 WHERE id = ?1").bind(id, status, status === "waiting" ? null : Date.now())
  ]);
}

export const markAsked = (d, id) => d.prepare("UPDATE orders SET asked = ?2 WHERE id = ?1").bind(id, Date.now()).run();
export const dropOrder = (d, id) => d.batch([d.prepare("DELETE FROM order_lines WHERE ord = ?1").bind(id), d.prepare("DELETE FROM orders WHERE id = ?1").bind(id)]);

// The buyer answers "did you buy it?". No puts the bags back at once. Yes is only a note: the owner checks the payment first.
export async function buyerSays(d, key, answer) {
  const o = await d.prepare("SELECT id, status FROM orders WHERE okey = ?1").bind(key).first();
  if (!o) return null;
  if (answer && o.status === "waiting") {
    await d.prepare("UPDATE orders SET buyer = ?2 WHERE id = ?1").bind(o.id, answer).run();
    if (answer === "no") { await setStatus(d, o.id, "not"); o.status = "not"; }
  }
  return o.status;
}
