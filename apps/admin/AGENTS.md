# Admin console (`@brixx/admin`)

Brixx's own console for running the business (27 Oct, user request), never seen by vendors. Vite 8, React 19, React Router 7, TanStack Query 5 and Tailwind 4, like the dashboard, against the same API's `/api/platform/*` (see `apps/api/AGENTS.md`, Platform). Product truth is in `PRODUCT.md` here.

## Roles

Two, from `PLATFORM_ROLES` in `@brixx/shared` (`platform.ts`), held in `platform_staff`:

- **Customer service** (`SUPPORT`): sees everything, approves or declines sign-ups, resets a staff PIN, signs a tablet out, writes notes on a business.
- **Admin** (`ADMIN`): all of that, plus suspending and restoring a business, downloading the audit log and managing the team.

The server checks every permission (`@Platform(...)`); the console only hides what someone can't use (`useCan()` in `lib/query.ts`). The first Admin is added with `pnpm --filter @brixx/api admin:grant <email> ADMIN "Their name"`, which makes the login itself and asks for its password in the terminal; after that, Admins add people on the Team page, which makes their logins too.

**The team and vendors never share a login** (27 Oct, user decision: an Admin had shown up as a vendor). A team login can't ask for a business (the API refuses it), and an email that already belongs to a business can't join the team. Nobody on the team goes through the vendor sign-up.

## Screens

- **Home** (`/`): today across Brixx, then four queues as figures (requests, tablets with a problem, failed payment links, gone quiet) and one "Needs someone" list, worst first, with orders by hour and the team's latest actions.
- **Requests** (`/requests`, `?open=<id>`): waiting requests beside the one being decided: call or WhatsApp them, Approve, or Decline with a reason. Declined ones stay 30 days and can be approved after all.
- **Businesses** (`/businesses`, `?filter=` and `?q=`) and one business (`/businesses/:id`): owner, phone, payment account, store, last 30 days, tablets (sign out), staff (new PIN), logins, orders, payment links, activity; Admins suspend or restore. **The team's notes sit in the page's margin** (below the header on narrower screens).
- **Support** (`/support?q=`): one box for anything a vendor says: a name, a phone number, an order number (last 7 days, any business; `14` finds `014`) or an owner's email. Ctrl+K (⌘K) in the sidebar jumps to it.
- **Gross revenue** (29 Nov, user request; called that, never "Brixx's 2%", by the user's decision): an estimate of Brixx's planned fee, 2% (`BRIXX_FEE_BPS` in `@brixx/shared`) of each confirmed Moolre payment (payment links and paid online orders; cash and delivery apps never count), by the day the money came in, and always labelled "not collected yet": the split isn't decided and Brixx holds none of it. It shows on Home as its own panel in the right-hand column, above Orders by hour (today and this month so far; a fifth card made the top row cramped), and on Analytics (a panel for the period against the one before, each day, and a column for each business).
- **Analytics** (`/analytics?days=7|30|90`): totals against the period before, orders per day, the sign-up-to-trading funnel, order types and sources, and each business with its trend (most orders, falling, growing).
- **Health** (`/health`): tablets (needing help, or all), payment links today, refused sync changes, failed links this week.
- **Audit log** (`/audit`, filters in the address): everyone's changes, newest first, with before and after; Admins download it as CSV.
- **Team** (`/team`).

## Design: the dashboard's look, in shadcn and Arc

**Same look and feel as the vendor dashboard** (27 Oct, user decision, after first trying a separate "counter notebook" world): the dashboard's tokens (`src/theme.css` and `src/index.css`, copied from `apps/dashboard`), shadcn's sidebar (`components/ui`) and **Arc** (uiarc.dev) for everything Arc has, installed as-is in `components/arc` (`npx shadcn@latest add @uiarc/<id>`; `components.json` has the registry). The rules in `apps/dashboard/AGENTS.md`, Design, hold here too.

- **Which Arc parts, where:**
  - `metric-card` for headline figures (Home, Analytics, a business's Overview);
  - `sortable-data-table` for every table, inside a `Panel` with `TableScroll`;
  - a ranking (Analytics' Top items, Areas and Kinds of business; 11 Dec, user request: "cleaner") is `RankedList` in `AnalyticsPage.tsx`, not a table: place, name, a quiet note, the figure and its worth, with a thin bar against the first row, as the dashboard's best sellers. Not Arc's `progress` either, which turns green when full and so read as "done" on the top row;
  - `timeline` for the team's actions, notes and the audit log, with `json-viewer` for before and after;
  - charts: `bar-chart` (orders by hour, a business's 30 days), `line-chart` (orders per day), `donut-chart` through `ShareDonut` (it hides Arc's legend and lists the parts itself, because Arc's squeezes labels to a letter in a half-width panel; hovering a row lights its part of the ring as the dashboard's legend does, and the ring is the dashboard's size, 200px with an 18px band, so the middle text fits), `progress` for the sign-up funnel;
  - `segmented-control` for filters and periods, `tabs` on one business (`?tab=`), `search-field`, `select`, `date-range-picker`, `switch`;
  - `badge` for every state, `alert`, `empty-state`, `skeleton`;
  - `dialog` (every change asks why: `ReasonDialog`), `copy-button`, `avatar`, `user-menu`, `toast-stack` (via `ui/Toast.tsx`);
  - the `command-palette` block, opened with Ctrl+K (⌘K) or "Find anything", over every page and business.
  - The `page-header` block was installed but isn't used: it's a demo without props.
- **Shared pieces:** `components/app/panel.tsx`, `bento.tsx`, `loading.tsx` and `ui/Page.tsx`, copied from the dashboard (`Page` gained `back`). Ours are in `components/app/admin.tsx`: `ReasonDialog`, `TabletBadge`, `LinkBadge`, `Loading`, `TableScroll`, `TrendLine` (a trend inside a table cell) and `ShareDonut`.
- **Sign-in** (28 Nov, user request; an orange panel with order tickets, then a map of Ghana, were tried first and turned down: "the orange is too much"): one card in the middle of a calm page, with the Brixx mark, "Sign in to Brixx Admin" and the form. Behind it, `components/app/square-field.tsx` spreads the loading screen's 5px squares over the whole page as a faint grid, clear around the card, and a few squares slowly light up (`.square-twinkle` in `index.css`), now and then one in orange. Decoration only, hidden from screen readers; reduced motion keeps just the still grid. Orange stays a touch here, never a panel.
- **A link that looks like a button is `ButtonLink`** (`components/app/admin.tsx`, 3 Nov): Arc's Button styles on a link (`to` inside the console, `href` out), so it matches the buttons beside it. Don't hand-style one.
- **A table in a panel has no frame of its own** (3 Nov, user request: no cards in cards). Always wrap Arc's `SortableDataTable` in `TableScroll`: `.panel-table` in `index.css` takes off the table's border and corners and lines its first and last columns up with the panel's heading.
- **No feed circle is empty** (19 Nov, as on the dashboard): every audited action gets its icon and colour from `actionMarker(action)` (`lib/activity.tsx`). The icon is the part of the business (Menu's book, Cash's coins, the same as the dashboard's sidebar), and the colour is the outcome: green when a business can go on (approved, restored, paid), amber for something to look at (flagged, refunded, sold out, a tablet signed out) and red when one is stopped (declined, suspended). Notes show a note, and call notes a phone. `--feed-tint` and `--feed-warning` in `theme.css` make the circles show on white. A new audited action needs words in `ACTIONS` (`lib/format.ts`) and, if its part isn't in `AREA_ICONS`, an icon.
- **A change reads in words, and repeats fold into one row** (19 Nov, user request). Every feed of audited rows (the audit log, Home, a business's Activity, a request's History) goes through `activityEvents(rows)` (`lib/activity.tsx`); don't map rows by hand. `changeLines(before, after)` (`lib/changes.ts`) compares the two sides and says what moved ("Store look: Kente → Classic"), with the dashboard's names for fields (`LABELS`), cedis for money (`MONEY`), and ids, photo keys and the hidden Bolt Food and Chowdeck prices left out. The grey line under a row is its first two changes, or only what changed when that runs past 80 characters. `groupRuns` folds the same action by the same person at the same business, each within 10 minutes of the last, into "changed store settings 9 times"; opened, it shows where it ended up overall and then each change with its time. The saved record is still there, folded under "Show the saved record". A new field in an audited change needs a label in `LABELS` (and its key in `MONEY` if it's pesewas). Tests: `pnpm --filter @brixx/admin test`.
- **Panels side by side end together** (11 Dec, user request: no uneven panels). Grids of panels never use `items-start`, so the two (or three) in a row stretch to one height. On Analytics, the three donuts share a row (`xl:grid-cols-3`; between `lg` and `xl` the third spans the row), Top items is full width with its ten in two columns of five (`RankedList split`), and Areas pairs with Kinds of business. On Health, each chart pairs with its donut in equal halves (it was 3/5 and 2/5, where the donut's ring sat above its list and ran far taller), and every row stacks full width below `xl`, where a half or a third is too narrow for a donut beside its list. `ShareDonut` and `RankedList` lay out by their panel's width (container queries), not the window's, so they hold in a third of the page as well as a half.
- **Every empty panel is the icon empty state**: `PanelEmpty` takes `icon` (`emptyIcon(Icon)`), a `title` and a `description` of what will show there. Never a bare line of text.
- **Arc's metric card trims a plain leading space** in `suffix`: use `NBSP` from `lib/format.ts` ("9 of 11").
- **Installing more Arc parts:** never let the CLI's `--overwrite` stand on `src/index.css`. On 27 Oct it wrote Arc's default tokens (a black accent) into it, and every colour went wrong; restore it from `apps/dashboard/src/index.css`. `command-palette.tsx` has six `!` added for this repo's `noUncheckedIndexedAccess`; put them back if it's reinstalled.

## Running

- `pnpm --filter @brixx/admin dev` serves http://localhost:5174 (5173 is the dashboard's). It uses the deployed API unless `VITE_API_URL` is set in the root `.env`.
- **The API only accepts browsers in `TRUSTED_ORIGINS`.** On Render it lists `https://brixxsuperadmin.vercel.app` and `http://localhost:5174` (27 Oct); add any new address of the console there, or signing in fails with "Can't reach Brixx". Deployed on Vercel at `https://brixxsuperadmin.vercel.app`.
- **Preview** (dev only): `?preview` (or `?preview=SUPPORT`) answers every API call with made-up sample data from `src/dev/preview.ts`, with no login, and a strip says so; `?live` turns it off. The build leaves it out. Screens are checked by screenshotting it with headless Chrome at 1440 and 500 wide, light (`--blink-settings=preferredColorScheme=1`) and dark (`=0`).
- `vercel.json` sends every address to `index.html`.
- **After each deploy, tabs left open ask for page files that are gone** (every page but sign-in and Home loads when first opened, from fingerprinted files). `components/app/route-error.tsx`, the routes' `errorElement`, spots that error and reloads once to get the new version (at most once a minute); any other crash shows "This page hit a problem" with the error, beside the sidebar, or on its own if the shell itself failed.
