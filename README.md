# Sai Traders website

Website of Sai Traders, a rice shop in Kadapa, Andhra Pradesh. Shop page in English and Telugu, WhatsApp ordering, and an owner page for prices, bags left, orders, photos and reviews.

## Open it on this computer

```powershell
npm.cmd run dev
```

Keep this folder in a short place such as `Downloads\Shop\sai-traders`. Windows cannot open files whose full path is longer than 260 letters, so in a very deep folder the prices do not load. Prices changed here are kept in the hidden `.wrangler` folder.

- Shop: http://localhost:8790
- Owner page: http://localhost:8790/admin/ (the test email and password are in the file `OWNER-LOGIN.txt`; if you change them, change `.dev.vars` too)

The first time, run `npm.cmd install`, then make a file named `.dev.vars` with three lines: `ADMIN_EMAILS=...`, `ADMIN_PASSWORD=...` and `SESSION_SECRET=...`. It is for this computer only and never goes to GitHub.

## Orders and bags left

1. In the owner page, open **Items and prices**, type how many bags are in the shop in **Bags left**, and press **Save**. An empty box means the bags are not counted.
2. When a buyer presses the order button, WhatsApp opens with the order and the same order appears in **Orders** with its number, name, phone and address. Its bags are kept aside, so the shop page shows fewer bags left.
3. When the money comes, press **Purchased**: the bags leave the count. If they did not buy, press **Not purchased**: the bags come back.
4. After one hour the order is marked, and **Ask if they bought it** opens WhatsApp with the question typed in both languages. The shop page also asks the buyer when they are on it.
5. An order nobody answers stops keeping its bags after one day.

The shop page says "Only 5 bags left" at five or fewer, and "Out of stock" at zero.

## Automatic Telugu

In the owner page, type the English and the Telugu box fills in by itself. Read it once and change it if needed: Telugu that you typed yourself is never replaced. Common rice words come from a list in `public/admin/telugu.js`. Other sentences go to Cloudflare's translator (IndicTrans2) when it is turned on, or to the free MyMemory service. Buyers' details are never sent there.

## Moving pictures

Four parts of the home page move: a slow camera on the opening photo, rice pouring beside the red heading, the bullock cart journey from the field to the home, and paddy in the wind at the end. A small button on each one stops them all. The journey is drawn (SVG), about 15 KB in all, and loads only when a visitor comes near it.

They stay still for anyone whose phone or computer has animations turned off, until that person presses "Play motion". On Windows the setting is in Settings, Accessibility, Visual effects, Animation effects.

## Before you publish

1. In the owner page, put in the real rice list, prices and photos. For each rice you can also choose the grain, the age and what it is best for. Leave them empty if you are not sure, and the shop page will not show them.
2. In Shop details, paste the Google Maps link and untick "These are sample prices".
3. Ask someone who reads Telugu well to read the shop page once.

## Publish on Cloudflare (free plan)

Run these one at a time in this folder. The first one opens a browser so you can log in to Cloudflare.

```powershell
npx wrangler login
```

```powershell
npx wrangler kv namespace create STORE
```

```powershell
npx wrangler d1 create sai-traders
```

Copy the two ids they print into `wrangler.toml`, in place of `local-only-until-published`: the first one under `kv_namespaces`, the second one as `database_id`. In the same file, remove the `#` before `[ai]` and `binding = "AI"` to turn on the better Telugu translator. Then:

```powershell
npx wrangler pages project create sai-traders --production-branch main
```

```powershell
npx wrangler pages secret put ADMIN_EMAILS --project-name sai-traders
```

```powershell
npx wrangler pages secret put ADMIN_PASSWORD --project-name sai-traders
```

```powershell
npx wrangler pages secret put SESSION_SECRET --project-name sai-traders
```

```powershell
npm run deploy
```

- `ADMIN_EMAILS`: the owner emails, with commas between them.
- `ADMIN_PASSWORD`: a new strong password. Do not reuse the test one.
- `SESSION_SECRET`: any random text of 32 characters or more.
- Prices and photos added on this computer do not go online with the site. Add them again in the online owner page.
- Once the web address is known, change `og:image` in `public/index.html` to the full address, so WhatsApp shows the picture when someone shares the link.

## Where things are

| Folder | What is in it |
|---|---|
| `public/` | Shop page, policies, review page, owner page, pictures |
| `functions/` | Login, prices, orders, bags left, Telugu, photo upload, reviews |
| `lib/` | Rules shared by the functions |
| `design/` | Posters: one for WhatsApp, one for A4 printing |
| `PLAN.md` | The design and build plan |

Photos and the two short films are from Pexels (films 34721961 and 39647637, free licence), icons are Phosphor (MIT licence), and the font is Anek Telugu (SIL Open Font Licence). The bags, logo, posters and the journey were drawn for this site.
