# Brixx: full brief for writing a pitch deck

You're writing a pitch deck for **Brixx**. This brief is everything known about the product, the business and where it stands, as of **26 October 2026**. It was written from the codebase, the build plan and the founder's own decisions.

## 0. Rules for whoever writes the deck

1. **Don't invent numbers, customers or quotes.** Brixx has no paying customers, revenue, user counts or testimonials yet. Where a slide needs a figure the founder must supply (market size, the raise, pilot results), put a clearly marked placeholder like `[FOUNDER: …]`. Market figures you research yourself must name their source.
2. **Use plain words.** The counter device is a **tablet**, never a "phone". Say "orders", "sales", "money", "cash", "mobile money / MoMo", "profit", "store link". Avoid POS jargon (SKU, modifiers) and buzzwords ("solution", "leverage", "seamless", "revolutionise").
3. **Brixx never holds the vendor's money.** Don't word anything as if it does: no "Brixx wallet", "we pay you out", "your Brixx balance".
4. **On the fee:** the public website never names the rate; it says "a small fee only when a customer pays you online". An **investor** deck can and should state the 2% take rate. If the deck is for vendors or partners instead, say "a small fee".
5. **Delivery apps are "coming soon".** Bolt Food and Chowdeck orders, and booking delivery riders, are not built yet. Name the apps but don't use their logos, and don't name any delivery partner.
6. **Don't show real product screens publicly** unless the founder agrees. The website uses abstract fragments (an order chip "W12 · Pickup · GH₵85.00", a "Paid by MoMo" note, a "Sold out" tag). A private investor deck may use real screenshots, which the founder must provide.
7. Money is shown as **GH₵ 35.00** (Ghana cedis; 100 pesewas = 1 cedi).

---

## 1. One line, and the short pitch

**One line:** Brixx makes ordering easy for customers and managing orders easy for food businesses in Ghana. Customers order and pay from the vendor's own store link, and every order lands in one list on the counter tablet.

**Website headline:** "Make ordering easy for your customers and your kitchen."
**Pricing line:** "Start free, and pay only when it pays you."

**The short pitch:** Small food businesses in Ghana take orders at the counter, by phone, on WhatsApp and Instagram, and from delivery apps, mostly paid in cash, and they track it all in a notebook. Brixx gives them:

- one order list for every channel;
- an online store link customers order and pay from by mobile money;
- one record of the money;
- a clear view of profit.

It runs on the cheap Android tablet they already own, keeps working when the internet drops, and is free to use. Brixx earns a small share only when a customer pays the vendor online. That money goes straight into the vendor's own payment account; Brixx never touches it.

**What the positioning leads with** (founder's decision, 15 Oct 2026): easy ordering for customers and easy order management for the restaurant. Money tracking, the cash drawer and profit are **supporting** benefits, not the headline.

---

## 2. The problem

**Core problem:** Orders arrive from the counter, phone calls, WhatsApp, Instagram and delivery apps all at once. The money is tracked in a notebook, if at all. The owner can't tell what really came in, where it went, or whether the business made money.

**What it costs vendors:**

- lost and wrong orders during the rush;
- missing cash, and no way to tell whether staff are honest with the drawer;
- food that runs out mid-service, or goes to waste;
- big per-order commissions paid to delivery apps, which also own the customer relationship;
- payment chased by MoMo screenshot ("send me the screenshot") on WhatsApp;
- hours at night doing the books.

**What it feels like:** busy all day but not seeing profit; not knowing whether staff are honest with the money; fear of tech that breaks when the Wi-Fi or hotspot drops.

**It's hard for customers too:** they order by chatting on WhatsApp, wait for a reply, send mobile money to a personal number and then send a screenshot as proof. Brixx replaces that with a store link and a proper payment page.

**Why what exists today falls short:**

| Today's option                                              | Why it falls short                                                                                                     |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Notebook and calculator                                     | Slow, gets lost, can't add up, can't be checked from home                                                              |
| Big POS systems (Square-style tills, Loyverse and the like) | Built for restaurants abroad, priced in dollars, need card hardware and strong internet, not built around mobile money |
| Delivery apps (Bolt Food, Chowdeck)                         | Bring orders but take a large commission on each, and keep the customer                                                |
| WhatsApp ordering by hand                                   | Messages get missed; payment chased by screenshot                                                                      |

---

## 3. Who it's for

**Market:** food businesses in **Ghana**, starting in **Accra**.

**Business types named on the website:** quick service restaurants, pizzerias, cafés and bakeries, juice bars, bars and lounges, hotels, cloud kitchens and restaurants. (The product also works for chop bars, waakye spots and street stalls, where it began, but the founder took those off the website on 15 Oct. Leave them out of the deck's headline audience; a mention as "also works for" is fine if useful.)

**The original wedge** (from the build plan): small, informal, mostly-cash vendors who take orders from walk-ins, calls and delivery apps and track them in a notebook.

**People:**

| Person                                          | Cares about                                       | Struggles with                                               | What Brixx gives them                                        |
| ----------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| **Owner** (decides; often also cooks or serves) | Money adding up, not being cheated, growing sales | Can't be at the counter all day; the notebook doesn't add up | Every order and cedi from anywhere; their profit             |
| **Manager** (champion)                          | Smooth days, fewer arguments                      | Chasing paper, refunds, stock running out mid-service        | Refunds, payouts, stock and reports in one dashboard         |
| **Counter staff** (daily user)                  | Speed in the rush, not being blamed               | Orders from many places at once; mistakes at the drawer      | Fast order entry, their own PIN, a drawer that counts itself |
| **Customer**                                    | Ordering quickly and paying easily                | Chatting to order, sending MoMo screenshots                  | A store link with photos, prices and a real payment page     |

**Not for (anti-persona):** large multi-branch chains that need card terminals and table floor plans; businesses outside Ghana; vendors unwilling to open their own payment (Moolre) account.

---

## 4. The product: four parts

1. **The counter app**: an offline-first Android app on the vendor's own budget tablet (8–10", landscape, often Wi-Fi or a phone hotspot only).
2. **The online store**: one link per business, shared on WhatsApp status, Instagram bio and flyers, where customers order and pay.
3. **The dashboard**: a website for owners and managers, on a laptop or a phone, for the menu, staff, money and reports.
4. **The server**, which is the single source of truth for money and keeps every tablet, the store and the dashboard in step.

Plus **Brixx's own website** (marketing site: Home, Features, Who it's for, Pricing, Contact, Privacy, Terms).

### 4.1 The counter app (tablet)

**Taking orders**

- Every order is **Dine-in, Pickup or Delivery**, one tap. A phone call is typed in the same way. Dine-in shows only where the owner offers it.
- Big text tiles for the menu; a sheet for sizes and extras only when an item has them; one tap removes a line.
- Pay by **cash** (keypad, change worked out, a big card showing the order number and the change to give) or by **payment link** texted to the customer's phone.
- A delivery takes the address and a delivery zone, which fills in the fee.
- Target: a walk-in cash order in **15 seconds or less**.
- Orders can be put on hold, resumed, edited before cooking starts, and cancelled with a reason.
- Order numbers per tablet per day (A1, A2, …); online orders are W1, W2, ….

**The order list and the kitchen**

- One list for counter, phone and online orders, sorted by urgency, with tabs: Unpaid, Active, Held, Completed, Cancelled.
- **Pay before prep** (on by default, a setting per vendor): an unpaid order waits under "awaiting payment" and doesn't reach the kitchen. The moment it's paid, it moves to Preparing by itself, with no extra tap.
- A **kitchen screen** readable from 2 metres: order cards with timers that turn amber, then red, if an order runs late; tap to move it on (Ready, Handed over, Served, Out for delivery, Delivered); optional Kitchen and Drinks split.
- A bar across the top shows what's cooking and what's ready on every screen, so a one-tablet counter needn't leave the till.

**Online orders arrive at the counter**

- Within about 30 seconds, marked "Online · Pickup" or "Online · Delivery".
- The tablet **rings a chime** and shows a note for each new online order (only once it's paid, so an abandoned checkout stays quiet), even on the lock screen.
- The owner chooses whether paid online orders go straight to the kitchen or wait for staff to tap **Accept**.
- The tablet also notes each payment link texted, failed or expired, and chimes when one is paid.

**Cash drawer**

- The float is asked for at the start of the day.
- Staff record cash taken out (drops) and put in (pay-ins).
- **Blind count at close:** staff count the cash first, and only then see what the tablet expected and the difference ("Short by GH₵ 5.00").

**Stock**

- One tap marks an item **sold out** for the day, everywhere, including the online store.
- Optional portion counts: the morning count goes down with each sale, and the item sells out by itself at zero. Off by default, because cooked food is hard to count.

**Staff and security**

- Each person has their own **6-digit PIN**; obvious PINs are refused. They tap their name (each person has their own colour) and type it.
- Lockout after 5 wrong PINs (30 seconds, doubling), disabled at 10.
- The tablet locks itself after 3 idle minutes (the owner's setting).
- Owners and managers can add staff at the counter in under a minute.
- Anyone switched off on the dashboard is locked out at the next sync.

**Works offline**

- Orders, payments, the drawer and stock all keep working with no internet, and sync when the connection is back.
- A banner says when the tablet is offline, uploading or has a problem; orders not yet confirmed by the server say "Not synced yet".
- If the server refuses something, it goes to a "Needs attention" list, saying what, why, who and when.

**What the tablet deliberately can't do** (to stop cash going missing): refunds, payouts and discounts. Only a manager does those, on the dashboard. Anyone can cancel a paid order, which then shows **"refund owed"** until a manager records the refund.

**Owner's figures at the counter:** "Today's sales" for people the owner allows. It needs the PIN again, comes from the server, and is never stored on the tablet.

**Look and feel:** calm and spacious, two panes, one orange for the main action, dark mode, menus along the bottom (as on Square's POS).

### 4.2 The online store (for customers)

- One link per business, for WhatsApp, Instagram and flyers, with a downloadable **QR code**.
- Phone first; on a laptop, three columns (categories, menu, order).
- A full-width cover photo, the store's logo, and a row of facts: open or closed, pickup or delivery, how you can pay.
- **A photo for every menu item**, with sizes and extras, and a round + to add it.
- Category pills that stay pinned and follow the scroll.
- The cart and checkout on **one page**: items, a note for the kitchen, pickup or delivery with each zone's fee, the customer's details, how to pay, the total, one button ("Pay GH₵ x").
- **"People also add"**: the store's real best sellers of the last four weeks.
- **Pay online by mobile money** straight into the vendor's own account, or **cash on pickup** where the vendor allows it.
- An **order status page** that follows the order through the kitchen and confirms the payment.
- **"More info"**: today's hours, Call us, Where we are with directions, delivery zones and fees, how to pay, the week's hours.
- **Opening hours per day**: outside them, the menu can be browsed but not ordered from ("Closed · opens today at 5:00 pm").
- **Nine looks** (Classic, Jollof, Pepper, Hibiscus, Plum, Sky, Lagoon, Palm, Shea): the owner picks a colour, in light and dark mode, all checked for readable contrast.
- The server prices every order from the menu, never from the browser; sending the same order twice records it once; there are limits against abuse.

### 4.3 The dashboard (owners and managers)

Works on a laptop or a phone browser.

- **Home:** what needs attention first (refunds owed, tablet warnings), then **money in today** as the one big figure (cash vs mobile money), orders, profit, not yet collected, money out, orders by hour, the latest orders and open drawers. Any past day can be opened.
- **Every figure opens the orders or expenses behind it.**
- **Orders:** any day or range, filtered by type, paid or not, method, item or staff member; each order in full with its history of who did what.
- **Customers:** everyone whose number came with an order, what they ordered and spent, notes.
- **Menu:** categories, items, sizes, extras, photos, prep time, station, cost price and margin (for those allowed), one-tap sold out. Every price change is kept in a price history.
- **Stock:** key ingredients, a "low at" mark, counts that show shrinkage, a "running low" banner.
- **Online store:** switch it on, the link and QR code, taking orders now, cash on pickup, accept first, the look, cover and logo, opening hours, area and phone.
- **Expenses:** spending by date and kind; a stock purchase adds to an ingredient's count.
- **Refunds:** the "refunds owed" list; record a refund (full or partial, reason required).
- **Payouts** from a tablet's drawer (booked as an expense) and **discounts** on unpaid orders, both manager only.
- **Reports:** 7 days, this month, last month or any range up to 92 days, with:
  - totals and a simple profit-and-loss;
  - busy hours;
  - day by day;
  - by order type and payment method;
  - best sellers;
  - expenses by kind;
  - staff activity;
  - drawer closes with their shortfalls in red.
- **Staff:** add people, roles (owner, manager, staff), PINs, switch people off, and **who sees sales totals** (per role or per person).
- **Tablets:** each tablet's last sync, sign out a lost one, and warnings:
  - a tablet with an open drawer out of touch for 15 minutes;
  - changes waiting over 10 minutes;
  - a tablet stuck;
  - changes refused.
- **Settings:** business, light/dark, order settings (dine-in, pay before prep, portion counts, idle lock), delivery zones and fees, and connecting the payment account (checked live before saving, without charging anyone).
- **Joining and setup:**
  1. The owner signs up and requests to join (business name, kind, phone/WhatsApp, area, how they take orders today).
  2. Brixx approves the request and calls to help set up.
  3. A setup checklist on Home: menu, PIN, payment, tablet.
  - Setup itself: pick a **starter menu template** (chop bar, fast food, café/bakery, juice, cloud kitchen, food truck, or from scratch), fill a price grid, set PINs, connect payment, set up the tablet. The target is **under 20 minutes**.

### 4.4 How money works (the trust story)

- **Payments go through Moolre**, a Ghanaian payment provider, into **each vendor's own Moolre merchant account**, opened in the vendor's name. Brixx never holds, moves or pays out the vendor's money. (Public copy says "payment account"; the Terms name Moolre.)
- **Payment links:** staff tap once, and the server makes a link on the vendor's account and texts it to the customer by SMS ("Ama's Kitchen: pay GHS 45.00 for order A15: <link>"). Links last 60 minutes.
- **A payment counts only once Moolre confirms it.** Brixx checks every payment with Moolre's status check before it counts, and re-checks open links every few minutes in case a notice is missed.
- **Proven for real:** on 12 Sep 2026 a real phone order taken on the tablet was texted its link, paid with real money on live Moolre, confirmed, and moved to Preparing by itself.
- Only **cash** and **confirmed online payments** count as money in. Direct MoMo to a personal number can't be recorded, which keeps the books honest.
- Money paid on a cancelled order, or paid twice, shows as **"refund owed"**. A manager records the refund given back by hand.
- The vendor's payment key is stored encrypted (AES-256-GCM) and never sent to a tablet; only its last 4 digits are ever shown.
- **Every change to money, prices, stock or access is written to an audit log** at the same moment.
- **Staff never see total sales** unless the owner allows it. This is enforced on the server, and totals are never stored on the tablet.

---

## 5. Business model and pricing

- **Free to start and free to use.** No sign-up fee, no monthly fee, no hardware to buy.
- **Brixx takes 2% of money customers pay online through Brixx** (payment links and the online store). **Cash sales are free.**
- The payment provider (Moolre) charges its own transaction fee on top, separately.
- The public website says only "a small fee when a customer pays you online" (founder's decision, 24 Oct: competitors in Africa keep their rates vague). Only the Terms state 2%.
- **How the 2% is collected is not settled yet** ("the split"). Today customer money goes only into the vendor's own account, so Brixx doesn't earn on it until the split is built. It waits on written answers from Moolre and a legal opinion. Options in the plan: per-vendor wallets, a commission sweep, payouts, a double-entry ledger.
- An earlier idea, a prepaid 30-day pass paid by MoMo, is still in the plan as "R2: paid plan", but the current public pricing is free plus a small online fee.
- **Hardware:** the vendor's own ordinary Android tablet (8–10"). A 58mm Bluetooth receipt printer is optional.

**Why vendors will accept it:** nothing to pay up front, nothing to lose when the internet drops, and the money is always theirs. It's much cheaper than delivery-app commissions for orders that come through their own store link.

---

## 6. Why Brixx wins (differentiation)

1. **Works offline.** Orders keep going when the Wi-Fi or hotspot drops and catch up later. This is real engineering, tested hard (see section 7).
2. **Runs on the vendor's own budget Android tablet.** No card terminal, no special hardware.
3. **The vendor's money goes straight to the vendor**, into their own payment account. Brixx never holds it.
4. **One store link for WhatsApp and Instagram**, so customers stop chatting to order and sending screenshots, and vendors stop paying delivery-app commission on their own customers.
5. **One list for every order:** counter, phone and online now; Bolt Food and Chowdeck coming ("omnichannel ordering").
6. **Built in Ghana, for cedis, MoMo and how food vendors actually work:** cash first, Ghanaian phone numbers, delivery zones, starter menus for local food types.
7. **Built to stop cash going missing:** a PIN per person, blind drawer counts, refunds and discounts only by a manager, staff barred from total sales, a full audit log.
8. **Free until the vendor is paid online.**

**Competitors:**

- **Direct:** generic POS apps (Loyverse, Square-style tills): not built for mobile money or mixed-channel food vendors, often need constant internet or card hardware, priced in dollars.
- **Secondary:** delivery platforms (Bolt Food, Chowdeck): bring orders but take a big commission and keep the customer. Brixx plans to **plug into** them, not fight them, so their orders land in the same list.
- **Indirect:** the notebook and calculator; WhatsApp chats and MoMo screenshots.

[FOUNDER / RESEARCH: any Ghana-specific POS or online-ordering competitors to name, with sources.]

---

## 7. Technology (for a "why we can build this" or product-depth slide)

**Built by:** a solo founder with an AI coding agent. Work started **Thursday 10 September 2026**. In about six weeks all four products were built and deployed: tablet app, server, dashboard and online store, plus the marketing website.

**The stack:**

- **Tablet:** React Native (Expo) on Android, with an on-device SQLite database and its own native (Kotlin) modules for PIN checks and Bluetooth printing.
- **Server:** NestJS API on Postgres (Neon, Frankfurt), hosted on Render.
- **Dashboard:** React.
- **Online store:** Next.js on Vercel.
- **Photos:** Cloudflare R2.
- **Errors:** Sentry.
- One shared code library holds the money and order rules, so the tablet, the store and the server price an order the same way.

**Offline engine:** every action on the tablet is saved locally at once and queued, then uploaded in batches. The server records each action exactly once, even if it arrives twice. If the server refuses one, the tablet undoes it cleanly and shows it under "Needs attention".

**Stress-tested before the pilot** (13 Sep): the tablet's real sync engine was run against the real server under six punishing scenarios:

- a 100-order day with a third of it in airplane mode;
- answers lost after the server saved the upload;
- the app killed mid-sync;
- every upload sent twice, then the whole day again;
- 200 changes queued offline;
- random failures with restarts.

**All six passed on the first full run:** no lost or duplicated orders, the day's figures matched a hand tally, and the drawer balanced to zero.

**Light on data** (it matters on mobile data and hotspots):

- the first full sync of a 40-item menu with 25 orders is **9.4 KB** (the target was under 500 KB);
- an idle check-in is **206 bytes**, about 24 KB an hour;
- a sync after one sale is under 1 KB.

**Fast on budget hardware:**

- 2,000 database writes in 535 ms on a real budget tablet;
- the offline PIN check takes about 0.3 s.

**Security:**

- every business's data is walled off at the database level (row-level security on every table), with tests that fail if any table is left open;
- passwords hashed with Argon2id;
- tablet credentials stored hashed;
- payment keys encrypted;
- an audit log for money, price, stock and access changes;
- money stored as whole pesewas, never as decimals that drift.

**Monitoring:** the tablets report how far behind they are, and the owner is warned on the dashboard when one stops keeping up. Server errors go to Sentry.

---

## 8. Where things stand (traction, honestly)

**Built and working:**

- The tablet app: taking orders, Dine-in/Pickup/Delivery, cash, payment links, hold/edit/cancel, the kitchen screen, the drawer with blind count, sold out, staff and PINs, offline sync, dark mode. Tried on a real tablet.
- Payment links on live Moolre: a real payment made end to end on 12 Sep 2026.
- The online store with photos, nine looks, opening hours and online payment. Live on the web.
- The dashboard with Home, Orders, Customers, Menu, Stock, Online store, Expenses, Refunds, Reports, Staff, Settings and setup. Live on the web (deployed 24 Oct). Rebuilt in a new look from 9 Oct.
- The marketing website, built but not yet published.
- Joining is a request Brixx approves, with a setup checklist (24 Oct).

**Not done yet:**

- **No live vendors yet.** The plan aimed for a first pilot with 1–2 friendly, mostly-cash vendors on Thu 8 Oct 2026 (R1a), then 5–10 self-setup vendors on Thu 22 Oct (R1b). Both dates have passed without a vendor installed. [FOUNDER: current pilot status, names (with permission), dates and any early results or quotes.]
- No revenue, no published metrics, no testimonials.
- Receipt printing (waiting for a printer; the Bluetooth part is built).
- A performance check on a 2–3 GB budget tablet, and the app size.
- An admin console (businesses are approved from the command line for now).
- Bolt Food / Chowdeck connections and rider booking.
- A domain name (`brixx.com` is a placeholder and may be taken), Google Play listing, a data-protection lawyer and registration with Ghana's Data Protection Commission.
- The renamed brand still runs on some addresses with the old name, **Plateraa** (renamed to Brixx on 23 Oct 2026). Don't use "Plateraa" in the deck.

---

## 9. Roadmap

| Stage                               | What                                                                                                                                                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Now: pilot (R1a)**                | Install at 1–2 friendly, mostly-cash vendors in Accra; be on site for their first day                                                                                                                                                                           |
| **R1b**                             | 5–10 vendors who set themselves up; polish self-serve setup and measure time to first order; printing across printer models; Google Play testing track                                                                                                          |
| **R1.5: more payments**             | A MoMo prompt sent straight to the customer's phone from the tablet; instant payment confirmations; fee records per payment; a choice of who bears the provider's fee; daily reconciliation against Moolre; an admin console; **importing a menu from a photo** |
| **R2**                              | Paid plan option (prepaid 30-day MoMo passes)                                                                                                                                                                                                                   |
| **R3: marketing tools for vendors** | Customer segments, messages and templates, promo codes, attribution, opt-outs, spend caps                                                                                                                                                                       |
| **R4: delivery apps**               | Bolt Food connection (Brixx is applying as a Bolt Food POS integrator), then Chowdeck, so their orders land in the same list; booking a rider for any delivery order                                                                                            |
| **Later**                           | "The split" (how Brixx collects its 2%); approvals (the owner approves refunds or big discounts asked for at the counter, pushed to their phone); digital receipts (QR code, WhatsApp share); ringing for orders while the app is in the background             |

Ordering by chat on the store (an AI assistant that takes the order) was built as a test on 21 Oct and **switched off** on 22 Oct. Mention it only as an experiment, if at all.

---

## 10. Going to market

- **Start in Accra** with hands-on pilots: we set up the first vendors ourselves and are there on day one.
- **Joining is by request:** owners sign up on the website, Brixx approves them and calls to help set up. Setup aims for under 20 minutes.
- **The store link spreads Brixx:** every vendor shares their link on WhatsApp status, Instagram bio and flyers, so customers meet Brixx through the food they already buy. [FOUNDER: whether a "Powered by Brixx" mark is planned on stores.]
- **Free to join** removes the main objection; Brixx earns only as vendors' online sales grow, so it grows with them.
- **The website** (Toast-style, warm orange) sells to vendors, with sign-up straight into the dashboard.

**Objections and answers:**

| Vendor says                    | Answer                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| "It will cost me every month." | No monthly fee. Cash sales are free. A small fee only when a customer pays you online.        |
| "Our internet isn't reliable." | The tablet keeps taking orders offline and catches up later.                                  |
| "My staff won't manage it."    | Each person has a PIN; an order is a few taps; we help set it up.                             |
| "Will you hold my money?"      | No. It goes straight into your own payment account.                                           |
| "I need expensive equipment."  | It runs on an ordinary Android tablet. A printer is optional.                                 |
| "Do I need a Moolre account?"  | Yes, to take mobile money online. It's your own account; we help you connect it during setup. |

---

## 11. Team

- **Founder:** solo, GitHub `huntdavid175`. [FOUNDER: name, photo, background, why this problem, any food or fintech experience, location.]
- Builds with an AI coding agent, which is how one person shipped four products in about six weeks. That shows how cheaply the company can run and how fast it can move.
- **Advisers or partners:** [FOUNDER: Moolre relationship status, lawyer, any advisers.]

---

## 12. Risks and how they're handled

| Risk                                                                          | How Brixx handles it                                                                                                                        |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Bad internet                                                                  | Offline-first, stress-tested; tiny data use                                                                                                 |
| Cheap, slow tablets                                                           | Tested on a budget tablet; a full check on 2–3 GB tablets is planned before launch                                                          |
| Staff stealing or mistakes with cash                                          | PINs per person, blind counts, manager-only refunds, discounts and payouts, an audit log, staff barred from totals                          |
| Holding money brings licences and liability                                   | Brixx never holds it: payments go to the vendor's own account                                                                               |
| Relying on one payment provider (Moolre)                                      | Payments sit behind a provider interface in the code, so another provider can be added                                                      |
| Every vendor needs a Moolre account (paperwork, approval time)                | Help during setup; vendors can start with cash and connect payment later [FOUNDER: Moolre's account-opening requirements and approval time] |
| Collecting the 2% isn't built yet                                             | Waiting on Moolre's written answers and legal advice; the plan lists the options                                                            |
| Data protection law (Ghana's Data Protection Act, Act 843, and related rules) | A lawyer is to be engaged and the business registered with the Data Protection Commission; Privacy and Terms to be reviewed before launch   |
| Delivery-app integrations depend on their approval                            | Applying as a Bolt Food POS integrator; the store link works without them                                                                   |

---

## 13. Brand

- **Name:** Brixx (was Plateraa until 23 Oct 2026).
- **Logo:** an orange "B" mark with "brixx" beside it. App icons are a white B on an orange rounded square. The share picture is the orange B on black.
- **Colours:**
  - logo orange `#FE5701` / `#FC5102`;
  - deeper orange for buttons with white text `#C93F00` (website) / `#D44000` (dashboard);
  - deep brown-orange `#7A2A06`;
  - soft orange tint `#FFE9DC`;
  - ink `#1F1A17`;
  - cream `#F7F3EE`;
  - warm near-black for dark sections `#15110E`.
- **Website style:** Toast's warmth (orange on white and cream, large friendly headings, pill buttons, rounded photo cards, one highlighted word with a marker stroke), with Shopify-style full-bleed dark sections for the "works when things go wrong" story.
- **Fonts in the products:** DM Sans and DM Mono for money (tablet and store); Inter and Geist (dashboard).
- **Voice:** warm, confident, plain-spoken, like a trusted neighbour who knows business. Short and concrete, with local references (jollof, waakye, MoMo) without caricature. On the vendor's side, proud of Ghanaian food.
- **Photos:** the website uses Unsplash food and vendor photos. The people in them aren't Brixx customers, so never present them as such.

---

## 14. A suggested slide outline

1. **Title:** Brixx, and the one line.
2. **Problem:** orders from everywhere, money in a notebook (with the customer's side too).
3. **Who:** Ghana's food businesses, Accra first; the owner, manager, staff and customer.
4. **Solution:** the four parts in one picture: tablet, store link, dashboard, the vendor's own payment account.
5. **How an order flows:** a customer taps the store link, orders jollof for pickup and pays by MoMo; the tablet chimes; the kitchen cooks; the owner sees it from home.
6. **The counter:** fast orders, the kitchen, the drawer, sold out, offline.
7. **The online store:** photos, one-page checkout, MoMo, status page.
8. **The dashboard:** money in, profit, reports, every figure opens its orders.
9. **Trust:** the money goes straight to the vendor; only confirmed payments count; anti-theft controls.
10. **Why now / why us:** mobile money everywhere, delivery-app commission pain, cheap Android tablets [RESEARCH: cite MoMo adoption and food-delivery figures for Ghana].
11. **Market size** [RESEARCH / FOUNDER: number of food businesses in Ghana and Accra, online food-ordering value, with sources].
12. **Business model:** free, 2% of online payments, cash free; how it grows with vendors' online sales [FOUNDER: unit-economics assumptions].
13. **Competition:** the table from section 6.
14. **Technology and proof:** offline stress test, 9.4 KB first sync, real live payment.
15. **Traction:** what's built and live; pilot status [FOUNDER].
16. **Roadmap:** R1 → R1.5 → R2 → R3 → R4.
17. **Go to market.**
18. **Team** [FOUNDER].
19. **The ask and use of funds** [FOUNDER: amount, instrument, runway, what it buys: pilot vendors, tablets, Starter hosting, lawyer, Play Store, sales help].
20. **Close:** contact [FOUNDER: email, WhatsApp, website].

## 15. What the founder still needs to give you

- Who the deck is for (investors, an accelerator, Moolre or another partner, vendors) and the length wanted.
- Founder name, bio and photo; contact details.
- Pilot status and any results, names or quotes (with permission).
- The raise: amount, terms, use of funds, runway.
- Market figures they want used, or permission for you to research and cite them.
- Whether real screenshots may be shown, and the screenshots themselves.
- The domain name, if bought.
