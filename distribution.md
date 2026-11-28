# Distribution: finding vendors and getting Brixx installed

_Started 20 Nov 2026. Where the plan stands: no vendors yet, the founder sells alone (a helper may start today), and we start in Accra. This file is about getting vendors. `plan.md` stays the source of truth for the product, and anything here that is also a Phase 0 or Phase 4 item is ticked in both._

## The approach in one paragraph

For the first 10 vendors, distribution is **a person standing in a chop bar**, not marketing. We pick one part of Accra and one kind of vendor, visit them, set up their menu and the tablet with them, stay for a busy service, and come back the next day. Everything online (the website, WhatsApp, ads) comes later, once we know what a vendor says yes to and why. The measure is **vendors still taking orders after 4 weeks**, not sign-ups.

## 1. Who we go after first

One segment, one area, so the pitch, the demo and the word of mouth all stay the same.

- **Who:** a small, mostly-cash food vendor with one counter and 2–6 staff: chop bar, waakye or jollof spot, small restaurant, bakery. Takes walk-ins and phone calls today, writes it in a notebook.
- **Best fits:** a vendor who already loses track of money (cash short at close, notebook arguments with staff), or already gets orders on WhatsApp and calls.
- **Poor fits for now:** street stalls with no fixed counter, big chains (they have a system), and anyone who wants Bolt Food or Chowdeck orders in the app (not built yet).
- **Where:** pick **one** neighbourhood to start, ideally one where a food street or market makes 15–20 prospects walkable in an afternoon. Choose it so the founder and the helper can be there in minutes, because the first weeks need quick visits.

**To decide (founder):** which neighbourhood, and which food type. Everything below assumes one of each.

## 2. The offer, said in plain words

What we say at the counter, in one breath:

> Brixx replaces your notebook. Every order in one place, even when the internet is down, your cash counted at close, and you see what you really made. Customers can order and pay from your own link.

- Free for the pilot. **Never name the 2%** (see the Fee not public rule); say "a small fee later" and only the Terms state it.
- Lead with **money you can see** (drawer count, today's sales), because that is what a notebook can't do. The online store link is the second hook, not the first.
- Always **leave something working**: the vendor's menu on the tablet and their store link, before we walk out.

## 3. How we find them

In order of effort and payoff. Do 1 and 2 now, 3 and 4 once there are two happy vendors, 5 later.

1. **Walk-ins on a food street.** Visit at an **off-peak** time (mid-afternoon), never at lunch rush. Ask for the owner, show the tablet taking an order in 20 seconds, offer a free setup. Target: 15 visits a day between two people, aiming for 3 real conversations and 1 booked setup per day.
2. **Our own circle.** Friends, family, and anyone who eats at vendors every week. A warm introduction beats a cold walk-in. Ask each person for two vendors they know by name.
3. **Vendor to vendor.** After the first vendors are live, ask each for two neighbours. Vendors on the same street watch each other. Give the referrer a month of the future plan free (decide later; no code needed).
4. **Their own customers.** The store link and QR code (dashboard → Online store) goes on the counter, the packaging and their WhatsApp status. Each customer who orders sees "Powered by Brixx" (the storefront already has a footer). This costs nothing and reaches vendors we have never met.
5. **Associations and suppliers (later).** Caterers' and market associations, and the shops that sell vendors their gas, oil and packaging. Needs a trusted introduction, so wait for case studies from vendors 1–5.

Not yet: paid ads, influencers, and a launch campaign. They make noise before we can serve the people who answer.

## 4. The visit, step by step

**Visit 1 (15–20 minutes): the pitch.** Demo on our own tablet. Ask what they use now, who counts the cash, whether they take calls or WhatsApp orders, and whether they have a tablet. Book the setup day. Write down what they said in their own words.

**Setup day (2–3 hours, off-peak).** Done together, in this order:

1. Create their business on the dashboard (or have the owner sign up; it then waits as `PENDING` until we approve it on the admin console, and our visit is when we approve it).
2. Enter their menu from what they sell, with prices and a few photos of the best sellers.
3. Install the app on their tablet (section 5), register it, add the owner's and staff's PINs.
4. Take 3 practice orders with the staff, including one cash order and one hold.
5. Set up the storefront (colour, hours, delivery zones if they deliver) and print or show the QR code.
6. If they want payment links: help them open their own Moolre merchant account (section 6). **Cash-first vendors can start without it** and add Moolre later.

**First service (we stay).** Be there for their first busy period. Fix what we see, but don't take over the counter. Note every place they hesitated.

**Next-day check.** Visit or call. Look at the admin console first: did orders come in, did the drawer close, did anything fail to sync. Fix, and say what we fixed.

**Week 1 and week 4 check-ins.** A short call, then a visit at week 4 to ask what they'd miss if Brixx went away.

## 5. Getting the app onto their tablet

The Play Store isn't ready (no Play Console account yet, which needs a D-U-N-S number, and closed testing isn't set up). So install in two stages:

- **Now: a direct APK.** Each EAS build produces a downloadable APK. Install by opening a download link or scanning a QR code on the tablet, once "install unknown apps" is allowed for the browser. Keep the **latest APK on one stable link** (so a printed card never goes stale), and note the version in the admin console so we know who is on what.
- **Soon: Play closed testing.** Add the vendors' Google accounts as testers. Updates then arrive on their own, which matters once we can't visit every tablet.
- **Later: Play Store listing**, once the product has been used in real life for a while.

**The tablet itself is a real barrier.** Many vendors will not own one. The plan's survey (Phase 0) asks about it. Options, cheapest first: use a tablet or phone they already own, bring one of the 2–3 recommended budget models with a price list so they can buy it from a named shop, or a bundle later. Decide this after the first five conversations, not before.

**Offline first matters for the pitch.** Show the demo with Wi-Fi turned off.

## 6. The Moolre hurdle

Payment links need the vendor's own Moolre merchant account, which has its own sign-up (Ghana Card, maybe business registration; the written answers are still open in Phase 0). That is slow and it is **not ours to speed up**. So:

- **Start vendors cash-first.** Cash orders, drawer, stock and reports work with no Moolre account. Payment links and online payments are the second step.
- Sit with the vendor while they apply for Moolre, the same day if possible.
- Track how many cash-first vendors turn on payment links, and how long it takes.

## 7. What we measure

All of this is already visible on the admin console (Home, Analytics, Health) or in the orders table. Write the first vendor's numbers down by hand if the console doesn't show a figure yet.

| Stage                                 | What it tells us                 |
| ------------------------------------- | -------------------------------- |
| Visits made, conversations had        | Whether the pitch gets a hearing |
| Setup days booked, setups done        | Whether the offer is wanted      |
| First order taken on Brixx            | Whether setup worked             |
| Drawer closed for 3 days running      | Whether staff really use it      |
| First payment link paid / store order | Whether the money side works     |
| Still taking orders after 4 weeks     | **The number that matters**      |
| Vendors referred by another vendor    | Whether it can spread            |

Keep a one-line note per vendor, in the founder's own words: what they said they wanted, and why they kept or dropped it.

## 8. Roles, today onward

- **Founder:** the setups, the first-service visits, and the Moolre sit-downs. These need someone who can fix the product on the spot.
- **Helper (starting today):** a good first job is walking the chosen food street and **booking visit 1s**: a list of vendors, who owns each, what they sell, whether they want a demo. Teach the demo and the one-breath pitch before sending them out. Decide how they're paid (flat, per booked setup, or per vendor still active at 4 weeks; the last one rewards real use).

## 9. Work items

### Founder (no code)

- [ ] Pick the neighbourhood and the food type to start with
- [ ] Walk the area and list 30 vendors (name, owner, phone, what they sell, tablet or not)
- [ ] Make a demo tablet ready (menu loaded, a test business, a charged battery)
- [ ] A printed one-page leaflet: the pitch in plain words, a QR code to the sign-up, a phone number to call
- [ ] Decide what the helper does and how they're paid
- [ ] Ask Moolre, in writing, how long a vendor's merchant approval takes (Phase 0)
- [ ] Book the first 5 setups
- [ ] Create the Play Console organisation account (D-U-N-S) so closed testing is possible

### Product (what we can build)

- [ ] A stable download link for the latest APK (one address that always serves the newest build), with a QR code, and a short "how to install" page for the tablet
- [ ] A **setup checklist for staff of ours** on the admin console: for each business, which setup steps are done (menu, staff PINs, tablet registered, first order, drawer closed, Moolre connected, store link shared). Owners already get a checklist on Home, and ours is the same data for the whole team
- [ ] "Created by" on a business: which of us signed it up and where it came from (walk-in, referral, store footer), so we can see which channel works. Probably a field on the business request, shown on the admin console
- [ ] A referral link: a vendor shares a link that pre-fills "referred by" on sign-up
- [ ] The storefront's "Powered by Brixx" footer: check it links to the landing page's sign-up and records where the visit came from
- [ ] Put the landing page live (it isn't deployed yet) with one clear sign-up or "book a visit" button, a phone number and WhatsApp link
- [ ] A sample menu per food type (chop bar, waakye, bakery) so setup starts with a menu to edit and not a blank page. `menu-templates.ts` in `@brixx/shared` already exists, so check what's in it first
- [ ] A per-vendor activation view on the admin console (days active, orders per day, last sync), to see at a glance who is slipping before they tell us

### Not now

- Paid ads, influencers, PR, and a Play Store listing
- Field-agent accounts and commissions (only once the founder's own setups are repeatable)
- WhatsApp as a channel (needs the Gupshup build; see `whatsapp.md`)

## 10. First two weeks

- **Days 1–3:** choose the area and food type, walk it, build the list of 30, ready the demo tablet and the leaflet. Brief the helper.
- **Days 4–7:** visit 1s with both of us, 10 conversations a day. Book setups. Write down every objection.
- **Week 2:** the first 2–3 setups, each with a first-service visit and a next-day check. Fix what the visits show before booking more.
- **End of week 2:** look at the numbers (section 7) and at the objections. Change the pitch, or the segment, before scaling.

## Open questions

- Which neighbourhood and food type? _(founder)_
- Do most vendors in that area already own a tablet? _(first 5 conversations)_
- Cash-first for everyone, or do we push Moolre from day one for vendors who already take MoMo? _(decide after the first 3 setups)_
- Referral reward, and the helper's pay. _(founder)_

---

## Appendix: setup-day checklist (print this)

### Before you go

- [ ] The demo tablet is charged and its menu is loaded
- [ ] The latest APK link and QR code are saved on your phone
- [ ] You have a power bank, a charger and your phone's hotspot
- [ ] The visit is booked for an off-peak time, mid-afternoon
- [ ] You know the owner's name and phone number
- [ ] You have the vendor's menu, or you will write it down on site

### 1. The business

- [ ] The owner signs up on the dashboard, or you do it with them
- [ ] You enter the business name, phone, area and how it takes orders today
- [ ] You approve the request on the admin console and it shows as active
- [ ] You check whether they take dine-in, and switch it on if they do

### 2. The menu

- [ ] Categories are in
- [ ] Items and prices are in, with sizes and extras where the vendor has them
- [ ] Photos are added for the 5–10 best sellers
- [ ] Anything sold out today is marked

### 3. The tablet

- [ ] The app is installed from the APK link, with "install unknown apps" allowed
- [ ] The tablet is registered to the business
- [ ] The owner's 6-digit PIN is set, and the owner has tried it
- [ ] Each staff member is added with their own PIN
- [ ] Sync works: the banner shows no warning
- [ ] Wi-Fi off, take an order, Wi-Fi on, and it syncs

### 4. Practice with their staff

- [ ] A cash order for a walk-in
- [ ] A held order that is finished later
- [ ] An edited order and a cancelled order
- [ ] The float is entered at the start of the day
- [ ] A drawer close with a blind count

### 5. The online store

- [ ] The store is switched on, with a colour, logo and cover picture
- [ ] Opening hours are set
- [ ] Delivery zones are set, if they deliver
- [ ] Cash on pickup is switched on or off, as the vendor wants
- [ ] You open the store link on a phone and place a test order
- [ ] You give them the QR code, printed or on screen

### 6. Money (can wait)

- [ ] They have a Moolre merchant account, or have started applying
- [ ] Their Moolre account is connected to the business
- [ ] A small real payment link is paid and the order moves to Preparing

### 7. Before you leave

- [ ] The owner can sign in to the dashboard on their own phone
- [ ] The owner knows that when the internet drops, they keep selling
- [ ] They have your number
- [ ] The next-day check is booked
- [ ] You note, in their own words, why they said yes and where they hesitated

### First service (you stay)

- [ ] Watch from the side and don't take over the counter
- [ ] Write down every place the staff hesitated or asked a question
- [ ] Check the admin console at the end: orders came in, the drawer closed, nothing is stuck syncing
