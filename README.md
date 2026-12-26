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

### Courier or collect, and the courier estimate

The buyer chooses "Send by courier" or "Collect from the shop". Collecting needs only a name and a phone number. For a courier order they can choose a town and see about how much it costs. The towns and charges are in the owner page under **Shop details, Courier cost**. They start with the [APSRTC bus parcel rates](https://www.apsrtc.ap.gov.in/Logistics/Parceltariff.pdf) for one 26 kg bag (the 30 kg column, before GST and insurance) and the road distance from Kadapa. Change them to the real charges, or untick the box to hide them. The estimate is not shown for 5 bags or more.

### Alerts on the owner's phone

In **Orders**, press **Turn on alerts** once on each phone. The phone then shows "New rice order" even when the page is closed. On iPhone, first open the owner page in Safari, press Share, choose **Add to Home Screen**, and turn alerts on from there. The alert has no buyer details in it. The key that signs the alerts is made by itself and kept in the database.

### Bill, courier label, Excel

Each order has **Receipt and bill** and **Print courier label** (one label for each bag, two on a page). In **Receipt and bill**, type the courier charge and the money received, then press **Send receipt on WhatsApp**: the buyer's chat opens with the receipt written in English and Telugu, and you press send. It stays off until money received is typed. For a PDF, press **Print** and choose "Save as PDF" as the printer. **Download for Excel** saves every order as a file. Do this once a week: it is also your backup.

## GST, FSSAI, legal name and UPI name

These are in the owner page under **Shop details**. Each one shows to buyers as soon as it is saved, and is hidden while the box is empty. The last letter of the GST number is checked, so a typing mistake is refused. The UPI name shows in the cart under "Pay safely".

## Automatic Telugu

In the owner page, type the English and the Telugu box fills in by itself. Read it once and change it if needed: Telugu that you typed yourself is never replaced. Common rice words come from a list in `public/admin/telugu.js`. Other sentences go to Cloudflare's translator (IndicTrans2) when it is turned on, or to the free MyMemory service. Buyers' details are never sent there.

## Moving pictures

Four parts of the home page move: a slow camera on the opening photo, rice pouring beside the red heading, the bullock cart journey from the field to the home, and paddy in the wind at the end. A small button on each one stops them all. The journey is drawn (SVG), about 15 KB in all, and loads only when a visitor comes near it.

They stay still for anyone whose phone or computer has animations turned off, until that person presses "Play motion". On Windows the setting is in Settings, Accessibility, Visual effects, Animation effects.

## Phones: normal and desktop mode

A phone browser in "Desktop site" mode lays a page out about 980 px wide and shrinks it. `public/js/fit.js` puts the phone page back at its normal size, so both modes look the same. It does nothing on computers and tablets. In the css, write parts of the screen as `calc(30*var(--vw))`, `var(--svh)` or `var(--dvh)` instead of `30vw`, `svh` or `dvh`, so they follow it.

## The live website

The shop is at **https://sai-traders.pages.dev** and the owner page is at **https://sai-traders.pages.dev/admin/** (Cloudflare Pages, free plan). Prices, photos and orders added in the online owner page are kept online. The copy on this computer is only for testing and has its own data.

### Set or change the owner login

Run this in the project folder. It asks for the email, then the new password, then puts them online. After 8 wrong passwords from one connection the login waits 15 minutes.

```powershell
npm.cmd run owner
```

Several emails can log in: type them with commas between. Do not reuse the test password.

### Put code changes online

```powershell
npm.cmd run deploy
```

### Fill in first

1. Items and prices: the real rice list, prices and photos. For each rice you can also choose the grain, the age and what it is best for. Leave them empty if you are not sure, and the shop page will not show them.
2. When the prices are real, press **These are my real prices**. Until then the online prices and savings stay hidden from buyers.
3. Shop details: GST number, FSSAI number, legal name, UPI name, Google Maps link and the real courier charges.
4. Orders: press **Turn on alerts** on each phone.
5. Ask someone who reads Telugu well to read the shop page once.

### If you ever publish it again from the start

`npx wrangler login`, then `npx wrangler kv namespace create STORE` and `npx wrangler d1 create sai-traders`. Put the two ids in `wrangler.toml`, in the part for the live website. Then `npx wrangler pages project create sai-traders --production-branch main`, set the secret `SESSION_SECRET` (any random text of 32 characters or more) with `npx wrangler pages secret put SESSION_SECRET --project-name sai-traders`, and run `npm.cmd run owner`. If the web address changes, change it in the first lines of `public/index.html` too, so WhatsApp shows the picture when someone shares the link.

## Where things are

| Folder | What is in it |
|---|---|
| `public/` | Shop page, policies, review page, owner page, pictures |
| `functions/` | Login, prices, orders, bags left, Telugu, photo upload, reviews |
| `lib/` | Rules shared by the functions |
| `design/` | Posters: one for WhatsApp, one for A4 printing |
| `design/logo/` | The logo for any use: the painted shop board, English first or Telugu first (`board-…`), the name alone for small places (`name-…`), and a square one for the WhatsApp profile |
| `PLAN.md` | The design and build plan |

Photos are from Pexels (free licence), the grains in the rice pour are cut from a Pexels photo of real rice (7421207, free licence), icons are Phosphor (MIT licence), and the font is Anek Telugu. The logo letters were drawn starting from Rakkas (English) and Ponnala (Telugu), and the names on the bags use other open fonts. All the fonts have the SIL Open Font Licence. The bags, logo, posters and the journey were drawn for this site.
