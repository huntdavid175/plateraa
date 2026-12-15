# WhatsApp for vendors (draft, 28 Oct 2026)

How a vendor connects their WhatsApp number to Brixx from the dashboard, through Gupshup, with Brixx's one wallet paying for every message, and what we do with it once connected. A draft: nothing here is built, and nothing is in `plan.md` yet.

**What it's for (user decision, 28 Oct):** three things, all on the vendor's own number:

1. **Order updates**: order received, ready, out for delivery, payment links.
2. **Marketing**: the owner sends specials and news to customers who agreed to hear from them.
3. **Ordering**: customers tap through the vendor's menu inside WhatsApp (buttons and a WhatsApp Flow, no AI, nothing typed becomes an order), and the order lands on the tablet like an online order. Guided rather than open-ended since 15 Dec (user decision).

This reverses the settled decision of 13 Sep that WhatsApp isn't an order source.

Sources read on 28 Oct:

- Gupshup, [partner-hosted onboarding](https://partner-docs.gupshup.io/docs/partner-hosted-onboarding) (marked **beta, select partners only**).
- Meta, [Embedded Signup implementation](https://developers.facebook.com/docs/whatsapp/embedded-signup/implementation) and [onboarding WhatsApp Business app users](https://developers.facebook.com/docs/whatsapp/embedded-signup/custom-flows/onboarding-business-app-users) (coexistence).
- Gupshup's email of 28 Oct (Yatin): one wallet, Ghana prices, templates through the API.

## How it fits together

Three pieces take part:

- **Meta's signup popup** (Embedded Signup v4) opens from a button on our dashboard. The vendor signs in with Facebook, picks or creates their WhatsApp business account and confirms their number. Meta then tells our page the account ID (`waba_id`) and number ID (`phone_number_id`). Gupshup's doc doesn't cover this part; Meta's does.
- **Gupshup** takes that account ID and number, registers the number and makes a Gupshup "app" for the vendor (`appId`). From then on everything (templates, sending, webhooks, billing to our wallet) goes through Gupshup with that `appId`.
- **Our API** links the two, stores the vendor's `appId`, and shows the vendor where things stand.

Vendors never see Gupshup, never add a card, and never leave the dashboard except for Meta's popup.

## What Brixx sets up once (founder tasks, before any code works)

These take days to weeks, mostly waiting on Meta. They belong in `plan.md` Phase 0.

**There's no way round the Meta process** (Gupshup's [Get a Solution ID from Meta](https://partner-docs.gupshup.io/docs/get-solution-id-from-meta), read 28 Oct). Signing up as a Gupshup partner asks for a Meta Solution ID, and the partner portal's other tabs stay locked until Gupshup accepts it. Getting one means becoming a Meta Tech Provider. Meta's signup popup on our dashboard needs the same app. (Twilio is the same: its docs call the Tech Provider Program "the only officially supported path by Meta" for platforms onboarding their customers.)

1. **Meta Business account for Brixx** with accurate details (address, website, email). At most two per person.
2. **A Meta Business app**, linked to that account, with the "connect with customers through WhatsApp" use case, choosing "work with a solution partner" if offered.
3. **Tech Provider sign-up**: App Dashboard → Use cases → Customize for WhatsApp → Continue → accept the Tech Provider terms (Start Onboarding).
4. **Business verification** of Brixx (documents if Meta can't find the business). App review can't start until this is done.
5. **App review:**
   - privacy policy and terms URLs in App Settings, category Messaging. **The landing page has both but isn't deployed yet**, so it needs to go live first, ideally on Brixx's own domain, with the privacy policy covering WhatsApp chats and orders;
   - **two screen recordings**: a message sent from our app arriving in WhatsApp (a recording of a test send through Gupshup's API to a test number is accepted), and a message template being created (a recording in WhatsApp Manager is accepted);
   - request **advanced access** to `whatsapp_business_messaging` and `whatsapp_business_management`, then Begin App Review.
6. **Access verification.** Meta warns that skipping it can break the solution later.
7. **Wait until every item shows complete**, then **switch the app from Dev to Live mode**.
8. **Partner solution with Gupshup**: App Dashboard → Partner Solutions:
   - name: `Brixx Gupshup OD` (our Tech Provider name + "Gupshup OD", no special characters);
   - partner app ID **`340384197887925`** (shows as "OneDirect", Gupshup's partner licence);
   - send messages permission: **"Only my partner"**. Choosing "only me" can't be undone and means starting a new solution.
   - _The partner-hosted onboarding page gives a different Gupshup app ID (`2281283925530161`). Ask Gupshup which one to use._
9. **Sign up at [partner.gupshup.io](https://partner.gupshup.io) as an ISV** and enter the Solution ID and name. Gupshup checks it on Meta's side and marks it Active, which unlocks the rest of the portal. Add the wallet and top it up by card through Stripe.
10. **Facebook Login for Business configuration** with the WhatsApp Embedded Signup variation, tied to the joint solution. That gives the `config_id`. Under Client OAuth settings switch on the six options Meta lists, and add `https://brixxrestaurantdashboard.vercel.app` to both _Allowed domains_ and _Valid OAuth redirect URIs_. **HTTPS only**: `http://localhost:5173` won't work, so testing on the laptop needs an HTTPS tunnel or a Vercel preview address added to the list.
11. **Ask Gupshup to switch partner-hosted onboarding on for us** (it's beta, "select partners").
12. **One test onboarding end to end**, with a spare number, before any vendor.

Gupshup's order for each number matters: the app is created, **linked to our partner ID**, then goes live. Only then is our Solution ID registered with Meta for that number. Our link call (`POST /partner/tpp/app`) does this; a number connected any other way wouldn't count as ours.

Meta's rules for this setup:

- Embedded Signup v2 and v3 were switched off on 15 Oct 2026, so we build on **v4**.
- Neither we nor the vendor call Meta's number-registration API or set two-step verification. Gupshup registers the number when we link it.

## What the vendor sees

In the dashboard, **Settings → WhatsApp** (Owner only; a Manager sees the status but can't connect or disconnect).

**1. Not connected.** One short explanation and a choice:

> **Take orders and send updates on WhatsApp**
> Customers order from your menu by chatting with your number, get "order received", "ready for pickup" and payment links there, and hear about your specials.
>
> - **Use the number I already have on WhatsApp Business**: you keep using the app on your phone.
> - **Use a different number**: a number that isn't on WhatsApp yet.
>
> [Connect WhatsApp]

**2. Meta's popup.** The vendor signs in with Facebook and follows Meta's screens. With the first choice, Meta shows a code; the vendor opens WhatsApp Business on their phone, accepts the message from Meta, taps Connect, agrees to share chat history, and types the code into the popup. With the second, Meta texts or calls the new number with a code.

**3. Setting up (a minute or two).** "Connecting your number… you can leave this page." We poll Gupshup and show each step. The dashboard says when it's done.

**4. Connected.** The number, its display name, "Connected on 3 Nov", the message templates and whether Meta approved them, and messages sent this month. **Disconnect** is behind a confirmation.

**If it fails**, say what to do in plain words:

- _Cancelled_: "You closed the WhatsApp window before finishing. Try again when you're ready."
- _Number not eligible to keep the app_: "WhatsApp can't link this number to Brixx while keeping the app yet. It usually needs to have been on WhatsApp Business for about 3 months, with regular chats. You can use a different number now, or try again later."
- _Anything else_: "Something went wrong on WhatsApp's side. Try again, or message Brixx support." The error code goes to the request and the admin console, not to the vendor.

## Behind the scenes

### In the browser (dashboard)

1. Load `https://connect.facebook.net/en_US/sdk.js` and call `FB.init({ appId: <Brixx Meta app ID>, version: 'v26.0', autoLogAppEvents: true, xfbml: true })`. The app ID and `config_id` come from the API's settings endpoint, not hard-coded.
2. Listen for `message` events whose `event.origin` ends with `facebook.com` and whose data parses to `type === 'WA_EMBEDDED_SIGNUP'`:
   - `FINISH` or `FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING` → keep `data.waba_id`, `data.phone_number_id`, `data.business_id`, and which of the two it was;
   - `CANCEL` → keep `data.current_step`, plus `error_code` / `error_message` if present (Meta sometimes reports errors as `CANCEL`);
   - `ERROR` → keep the error fields.
3. `FB.login(callback, { config_id, response_type: 'code', override_default_response_type: true, extras: { setup: {}, featureType: <see below>, sessionInfoVersion: '3' } })`:
   - **Keep the app (coexistence):** `featureType: 'whatsapp_business_app_onboarding'`.
   - **Different number:** leave `featureType` out.
4. The callback gets `authResponse.code`, which **expires in 30 seconds**. Send it at once, together with the IDs from step 2, to `POST /api/whatsapp/connect`.

### In the API (`apps/api/src/whatsapp`, new)

`POST /api/whatsapp/connect` (Owner, in `withTenant()`):

1. **Exchange the code** for the vendor's business token with Meta (`GET https://graph.facebook.com/v26.0/oauth/access_token?client_id=…&client_secret=…&code=…`). We use it only to read the number (`GET /{phone_number_id}?fields=display_phone_number,verified_name`), because Gupshup's link call wants the phone number and Meta's popup gives only its ID. _To confirm with Gupshup: whether we need the token at all, or should keep it._ Until they answer, we don't store it.
2. **Link the app at Gupshup**: `POST {PARTNER_URL}/partner/tpp/app`, form body `name` (`brixx<tenant short id>`: 6–150 characters, no special characters, unique), `wabaId`, `phone`, `callbackUrl` (our Gupshup webhook). Header `Authorization: <PARTNER_TOKEN>`, the partner login token (a short-lived JWT; the API logs in and refreshes it itself). We get back `appId`.
3. **Get the app's token**: `GET {PARTNER_URL}/partner/app/{appId}/token` → `token`. Seal it with `SECRETS_KEY` (`sealSecret`, as for Moolre keys) and store it.
4. Save the row as `CONNECTING`, write the audit entry (an access change), and answer the dashboard straight away. The rest happens in the background.

In the background (the same kind of loop as the payment-link sender, only where `RUN_WHATSAPP=true`, so on Render and never on the laptop):

5. **Poll** `GET {PARTNER_URL}/partner/app/{appId}/pipeline` (header: the app token). It answers 200 even on failure, so read `whatsapp.creationStage` (`WHATSAPP_PROVISIONING_DONE`, or `ERROR`) and `whatsappVerificationStatus`. Gupshup retries three times before giving up.
6. **Or hear it first**: Gupshup posts an `onboarding-event` to our callback with `payload.payload.status === "live"` (and `appId`, `phone`, `waId`). Either one marks the row `LIVE`.
7. **Subscribe to message events** only once live: `POST {PARTNER_URL}/partner/app/{appId}/subscription` with `modes` (delivered, read, sent, failed, incoming: _the doc's own example uses values its list doesn't allow, so check the exact names_), a unique `tag`, our `url`, and `version` 3.
8. **Submit our templates** for the vendor (`POST /partner/app/{appId}/templates`): order received, ready for pickup, out for delivery, payment link. Gupshup tells us by webhook when Meta approves or rejects each one.
9. **Coexistence only, within 24 hours:** ask for the contact sync and, if we want it, the chat-history sync (Meta's `smb_app_data` with `sync_type` `smb_app_state_sync`, then `history`). Each can be done **once**; miss the 24 hours and the vendor has to disconnect and start again. _To confirm with Gupshup: whether they run these for us or expose them._ If we don't show chats in Brixx, we can skip history.

### Data (`packages/db`, new migration)

`whatsapp_accounts`, one row per business, RLS like every tenant table:

| Column                                                       | Notes                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `tenant_id`                                                  | unique: one WhatsApp number per business for now                        |
| `status`                                                     | `CONNECTING`, `LIVE`, `FAILED`, `DISCONNECTED`                          |
| `mode`                                                       | `COEXISTENCE` (keeps the app) or `CLOUD_ONLY` (different number)        |
| `waba_id`, `phone_number_id`, `meta_business_id`             | from Meta's popup                                                       |
| `phone`, `display_name`                                      | for the dashboard                                                       |
| `gupshup_app_id`                                             |                                                                         |
| `gupshup_app_token`                                          | sealed with `SECRETS_KEY`; never shown anywhere, admin console included |
| `failure_code`, `failure_step`                               | for support, not shown to the vendor as is                              |
| `connected_by`, `connected_at`, `live_at`, `disconnected_at` |                                                                         |

`whatsapp_templates` (tenant, our template key, Gupshup template id, status, rejection reason) and, later, a message log for counting what each vendor costs us.

### Admin console

On a business's page: WhatsApp status, number, mode, the failure step if any, and templates. Customer service can **retry** a failed connection; only an Admin can **disconnect**. Both ask why and are audited. Home's queues get "WhatsApp stuck connecting for over an hour". Health shows the wallet balance, with a warning under a set amount: **if the wallet runs dry, every vendor's messages stop at once.**

## Order updates

Utility templates, submitted for each vendor when they connect (step 8 above): order received, ready for pickup, out for delivery, payment link, refund on its way. Sent by the same kind of background loop as payment links, from order events the server already records. About **$0.005 each**, and Meta waives its part when the customer's 24-hour chat window is open (always the case for orders placed on WhatsApp), leaving Gupshup's $0.001.

- A customer without WhatsApp gets the payment link by Moolre SMS, as now. When a WhatsApp message fails as "not on WhatsApp", fall back to SMS.
- Walk-in and storefront orders get updates only if the customer gave a number. Order updates count as part of the service, so they don't need marketing consent.

## Marketing

The owner (or a Manager with a new `marketing.send` capability) writes a message on a new dashboard page, **Customers → Send a message**:

- Pick a kind: _Today's special_, _New on the menu_, _We're open_, _Offer_. Each is a marketing template Brixx wrote and Meta approved for that vendor, with blanks for the item, price, date and an optional photo, and a button to the storefront (or "Order on WhatsApp", which opens a chat with the "Order food" button).
- Pick who: everyone who agreed, or a group (ordered in the last 30 days, ordered more than 3 times, hasn't ordered in 60 days). The Customers pages already hold who ordered what.
- See the count and the cost before sending: "Send to 184 customers".

Rules that come with it:

- **Consent first.** Meta only allows marketing to people who agreed. We collect it in three places: a box at storefront checkout ("Send me offers from Auntie Ama's on WhatsApp", unticked), a yes/no button once after a first WhatsApp order, and customers who message the number and say yes. We store when and where each customer agreed.
- **Stop means stop.** A "STOP" reply, or tapping the template's stop button, takes the customer off at once, for that vendor only.
- Meta caps how many marketing messages one person gets from all businesses, so some won't be delivered; the dashboard reports sent, delivered and read, not just sent.
- With coexistence, the app's broadcast lists stop working, so this page takes their place. Worth saying when a vendor connects.

**Cost:** about **$0.0235 per message** ($0.0225 Meta + $0.001 Gupshup). 200 customers is about $4.70, roughly GH₵55, and Brixx's wallet pays it. A free monthly allowance per vendor and paid top-ups after that keep one busy vendor from emptying the wallet (see Decisions).

## Ordering on WhatsApp (guided, no AI)

**Decision (15 Dec, user):** ordering on WhatsApp isn't open-ended. Customers tap through the vendor's menu, and nothing they type ever becomes an order. There's no AI. This replaces the AI chatbot ordering decided on 28 Oct.

### What the customer sees

1. **The customer messages the number** (anything: "hi", "do you have jollof?"). The same reply comes back every time:

   > **Auntie Ama's Kitchen** · Open until 8:00 pm
   > [Order food] [Track my order] [Talk to us]

2. **"Order food" opens the menu inside WhatsApp** as a WhatsApp Flow, Meta's form screens that open within the chat. Our server fills each screen from the live menu, so it always shows what's sold out and what everything costs right now:
   - **Items:** by category, with + / − for quantity;
   - **Extras:** for any item that has them, with the same rules as the storefront's item sheet;
   - **Pickup or Delivery:** only the order types the vendor offers. Delivery asks for the area (from the vendor's delivery zones, with its fee) and a landmark;
   - **Check:** the lines and the total, priced by the server, then **Place order**.
3. **The order is placed** and lands on the tablet with the online-order chime, the same as a storefront order. The chat gets "Order received" with the payment link, or "Pay cash on pickup" where the vendor allows it.
4. **Updates arrive in the same chat:** paid, ready for pickup, out for delivery.

Other cases:

- **"Track my order"** shows where the customer's latest order stands.
- **"Talk to us"** turns off the automatic replies in that chat and sends the vendor a note on the tablet and the dashboard. The automatic replies come back after a few hours of quiet, or when the vendor ends the chat.
- **Anything typed** gets the three buttons again, unless someone from the vendor is handling the chat. Nothing typed is read as an order.
- **Closed:** the reply says when the store opens next (`opensWords`), and "Order food" is left out until then.
- **The customer's WhatsApp can't open the Flow** (an old version, or a computer): "Order food" sends the storefront link with `?from=whatsapp` instead.

### How it works

1. Incoming messages arrive through Gupshup's webhook (`modes` includes incoming messages) at `POST /api/whatsapp/webhook`. The webhook checks the message really came from Gupshup and answers at once. The work happens in a job.
2. The job looks only at what the customer tapped: a button, a submitted Flow, or something typed (which always gets the buttons back). No text is interpreted.
3. **The Flow's screens come from our server** (WhatsApp Flows' data endpoint, `POST /api/whatsapp/flow`): the menu, the extras, the delivery zones and the priced total, each from the same code the storefront uses. Meta encrypts these requests with a key we register, so the endpoint decrypts and encrypts. _To confirm with Gupshup: whether Flows are created and sent through their partner API for each vendor's number._
4. **Placing the order** goes through **the same service the storefront uses.** The server prices it (`priceOrder`), numbers it, applies pay before prep and the vendor's Accept setting, and sends the Moolre payment link. Nothing in the Flow sets a price; the screens only show what the server worked out.
5. The order's source is `WHATSAPP` (removed in migration 0005, comes back), so Reports and Today show it as its own channel.
6. **Every chat is kept with its order**, for support.

Rules:

- **Our messages never say an order is paid** until Moolre's status check confirms it, as for every payment link. Nothing on WhatsApp gives discounts or refunds.
- **When the vendor replies themselves, the automatic replies stop** in that chat for a few hours. With coexistence we see the vendor's replies from the app (`smb_message_echoes`); with a different number, the vendor replies from Brixx (below).

### Where the vendor sees the chats

- **Kept their number (coexistence):** they see every chat in the WhatsApp Business app as usual, our automatic replies included, and can jump in from their phone.
- **Different number:** that number has no app, so Brixx needs a simple **chat inbox** (dashboard first, tablet later) to read chats and reply after "Talk to us". This is the biggest extra piece of work.

### If Flows aren't available

Two fallbacks, both weaker:

- **Lists and buttons only:** one message per step (category, item, quantity, extras, pickup or delivery). A list message holds at most 10 rows and a message at most 3 reply buttons, so a bigger menu means a lot of back-and-forth, and more messages to pay for.
- **"Order food" opens the storefront:** almost no new work, but the customer leaves WhatsApp to order.

### Cost per WhatsApp order

About 3 messages in (the first message, the submitted Flow, perhaps a tap) and 4 out (the buttons, order received with the link, paid, ready):

- Gupshup: 7 × $0.001 = **$0.007**;
- Meta: our replies are inside the customer's 24-hour window, service messages at $0.004 each after the first 1,000 a month: up to **$0.016**;
- no AI cost.

So about **$0.02 an order**, around GH₵0.25, against Brixx's 2% of maybe GH₵1 on a GH₵50 order.

## What coexistence changes for the vendor

Worth telling vendors before they connect:

- They keep chatting from the WhatsApp Business app on their phone, and its messages stay free. Our messages are paid by Brixx.
- **Broadcast lists stop working** (existing ones become read-only), and disappearing messages, view-once, live location, calls and the app's catalogue/business tools are off for that number.
- **All linked devices are signed out** at connection (WhatsApp Web, a second phone). Up to four can be linked again, but **not WhatsApp for Windows**.
- They need WhatsApp Business **2.24.17 or newer**.
- Meta decides eligibility in the popup; we can't check beforehand. Gupshup says the account usually needs to be about **3 months old with regular chats**.

## Still to ask Gupshup

1. Is partner-hosted onboarding open to us now, and what do we do to get on it? Which Gupshup app ID goes in the partner solution: `340384197887925` (the Solution ID guide) or `2281283925530161` (the partner-hosted onboarding page)?
2. After the popup, do we need to exchange Meta's code ourselves, or does the joint solution give Gupshup access without it? Is there a Gupshup call that gives the phone number from `phone_number_id`?
3. With coexistence, who runs the contact and history sync inside the 24 hours: Gupshup or us, and through which call?
4. The exact `modes` values for the subscription call (the example uses ENQUEUED and MESSAGE, which its own list doesn't allow).
5. The real rate limits (the page says 10 per minute in one place, 10 per second in another).
6. Are the 1,000 free service messages per vendor account or across our partner account, and per month? Is there auto-recharge or a low-balance alert on the wallet?
7. How does a vendor disconnect cleanly, and can the number then go back to being app-only?
8. Do incoming messages and coexistence echoes (`smb_message_echoes`) come through the partner subscription, and in which mode?
9. Can we send interactive list and button messages through the partner API, and is there an opt-out button for marketing templates?
10. Can we create, publish and send **WhatsApp Flows** for each vendor's number through the partner API, with our own data endpoint (and its encryption key) behind them? Ordering is built on Flows.

## Decisions for you

- ~~Which messages we send~~: order updates, marketing and ordering (28 Oct).
- ~~How ordering works~~: guided, with buttons and a WhatsApp Flow; no AI, nothing typed becomes an order (15 Dec).
- **Who pays for marketing.** Suggested: a free allowance each month (say 200 messages), then the vendor buys more through Moolre. Without a cap, Brixx pays for every campaign.
- **Payment links on WhatsApp instead of Moolre SMS** for customers on WhatsApp, SMS as the fallback. Suggested: yes.
- **Is WhatsApp ordering on for every vendor or a paid extra?** At about GH₵0.25 an order it can be on for everyone; the paid plan could hold marketing instead.
- **Build order.** Suggested: connecting and order updates first, then guided ordering with "Talk to us" (and the chat inbox for vendors on a different number), then marketing. Consent collection at storefront checkout should ship with the first step, so there's an audience by the time marketing arrives.
- **When:** after R1b. The founder tasks above can start now, since Meta's review is the slow part.
