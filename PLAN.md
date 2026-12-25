# Sai Traders website: design and build plan

Written 25 December 2026, before any code. Follows the landing page design skill (elayadesign, MIT), the frontend design skill and the Karpathy coding guidelines (MIT).

## 1. Who it is for and what it must do

- **Shop:** Sai Traders, Old Market, Mandi Bazaar, Kadapa, Andhra Pradesh 516001. Raw rice in 26 kg bags only. Salt was removed on 25 December 2026; other items may be added later.
- **Visitor:** a family member buying the monthly rice bag, mostly on a phone, reading English or Telugu.
- **One main action:** put bags in the cart and send the order on WhatsApp.
- **Offer:** the same 26 kg bag for less than online and city shops, from a shop that has been in the market for 30+ years.

## 2. Design direction

**Idea: pasupu and kumkuma.** Turmeric yellow and kumkum red are what a rice bag already looks like in Andhra: yellow sack, Lakshmi in the middle, red print. They are also the real colours of paddy drying in the sun. So the brand is built from the bag and the drying yard, not from the usual organic green or beige.

| Name | Hex | Used for |
|---|---|---|
| Pasupu (turmeric) | `#F6B817` | Large flat areas, bag art, highlights |
| Kumkuma | `#A3123F` | Main buttons, logo, links |
| Deep kumkuma | `#3A0A1A` | Text, footer |
| Biyyam (rice white) | `#FFFFFF` | Page background |
| Paddy leaf | `#17663A` | WhatsApp button, savings, "open now" |
| Husk | `#F6F1EC` / `#E7DDD6` | Quiet panels and lines |

**Type:** one family, Anek Telugu (open licence, made in India). It has English and Telugu in the same file and a width control. Headings are set narrow and heavy, like print on a rice sack. Body text is normal width. Telugu lines get extra height so vowel signs are never cut.

**The one memorable thing:** the opening. A full screen gold paddy yard, one woman in a pink sari raking it, the headline sitting on the gold, and a row of rice bags standing at the bottom edge. Everything after it stays calm.

**Not doing:** beige with a serif font, purple gradients, glass effects, floating blobs, emoji, fake review stars, made up numbers, fade in on every section.

```
PHONE                          DESKTOP
+----------------------+      +------------------------------------------+
| logo   EN|తెలుగు  bag |      | logo   Rice  How  Questions   EN|తె  bag  |
| Good raw rice at a   |      |                 Good raw rice            |
| fair Kadapa price    |      |  [woman         at a fair Kadapa price   |
| [See rice and prices]|      |   raking]       [See prices] [Call]      |
|   [woman raking]     |      |                                          |
|  bag bag bag         |      |            bag  bag  bag  bag  bag       |
+----------------------+      +------------------------------------------+
| 30+ years | replaced if bad | one bag is enough | pay by UPI            |
+--------------------------------------------------------------------------+
| Rice and prices: filter chips, cards (2 per row phone, 4 desktop)        |
| Tagline on kumkuma with rice pouring, words light up while scrolling     |
| Raw rice in giant letters, then the drawn journey: field to home         |
| How long will one bag last? (people x meals, live answer)                |
| How to order: 3 steps          | Our promise: replaced with photo        |
| Gallery, videos, reviews (hidden until there is something real)          |
| Questions (11, from research)                                            |
| Visit: hours with live open/closed, address, map, both numbers           |
| Same button as the top, footer                                           |
+--------------------------------------------------------------------------+
```

**Motion:** the hero settles once on load, the tagline lights up on scroll, the cart opens and bags move when tapped. All of it stops when a phone asks for reduced motion.

**Version 2 (25 December 2026), after a design review and more research:** the colours stay. Added a slow camera on the opening photo, a real rice pour on kumkuma red, and a paddy field film at the end, each with a stop button. Falling grains over the opening were tried and removed, because they hid the words and looked like dirt on the photo. Each rice has its own named bag. The calculator is now maroon with 30 grains, one for each day. The order steps sit beside the WhatsApp message a buyer will send. Salt is gone, both numbers have WhatsApp, and the shop is open every day.

**Version 3 (25 December 2026), after the owner used version 2:** bags left for every item, orders saved with a number, a "did you buy it?" question after one hour, a type the owner can write in, and automatic Telugu in every owner box. On the shop page, the three photos of "What is raw rice?" became two sections: "Raw rice" in very large letters with a bag standing in front, and "From the field to your home", a drawn bullock cart journey through the field, drying yard, mill, shop and home. Both use only movement that phones draw smoothly, so the page does not lag.

**Version 4 (25 December 2026), after the owner looked at it on the phone:** the shop name now leads. The opening is a kumkuma panel with a zigzag edge, like the printed top of a rice bag, with the new logo, one line and one button; the photo sits below it with nothing written on it, and no phone number. New logo: a tied rice sack whose two gaps are rice grains, so the sack reads as an S for Sai, and the dot of the "i" is a grain. The rice pour is drawn grain by grain from photos of real rice, sharp on every screen, because the film looked blurred and like poha on a phone. All play and pause buttons are gone; one text link in the footer stops the moving pictures for people who need that.

**Version 5 (26 December 2026), after a designer's review and the owner's note that it still looked made by AI:** the shop name sits at the top left on every page, in a white header that never changes. The sack logo is gone. The new one is the name painted on a shop board, with no symbol. The photo comes first at full width with nothing written on it, and one plain line follows: "We have sold rice in Kadapa for over 30 years". Prices come sooner. Removed: the big "30+", the words that light up, the giant "Raw rice" letters and the film at the end. The rice pour now stands beside the words that explain raw rice. Each bag has its own picture and its own lettering, and the crop on them is drooping paddy, not wheat. Heavy narrow letters are kept for the opening line and the prices only; all other headings are calm. Still to come: real photos of the shop, which should replace the drawn journey.

## 3. Words

- **Hero:** "A meal is only as good as its rice" / "అన్నం బాగుండాలంటే, బియ్యం బాగుండాలి"
- **Sub:** "26 kg bags of HMT, Nellore, Sona Masoori and more. Choose here, confirm on WhatsApp, and we send it to your door."
- **Button (top and bottom):** "See rice and prices"
- **Benefits (only what the shop has told us):** 30+ years in the market; bad or damaged bags replaced with photos; no minimum order; delivery to any place by courier.

## 4. Questions buyers ask (from research)

Old rice or new rice; which rice for daily meals; what raw rice is; how long 26 kg lasts; insects and storage; how much delivery costs; how long it takes; what if the bag is torn or the rice is bad; how to pay; bulk and function orders; whether the bag will look like the picture.

## 5. Owner page

- Items: add, edit, hide, reorder, delete, mark out of stock, up to 6 photos each.
- Prices: type our price and the online price straight in the list. The saving in rupees and percent is worked out automatically.
- Photos: automatic fit to one size with a clean background, plus a manual zoom and move tool.
- Ready made bag pictures to pick when there is no photo yet.
- Gallery, videos, reviews with approval: same as before.
- Shop details: both numbers, hours, address, map link, GST number, notice line. No code needed to change them.

## 6. Hosting

Cloudflare Pages + Functions + Workers KV: website, admin and photo storage in one free place. Cloudinary only stores pictures, so it would still need a second service for the site and the login.

## 7. Checks before calling it done

1. Order flow: add, change, remove, send. The WhatsApp message has the right items, totals and number.
2. Prices and percentages match by hand calculation.
3. Admin: login, wrong password, add, edit, hide, delete, upload, reorder, reviews, shop details.
4. No access to admin data without login.
5. Phone 360 and 390 px, tablet, desktop. English and Telugu. Keyboard only.
6. Nothing invented is shown as fact. Sample prices carry a visible note.
