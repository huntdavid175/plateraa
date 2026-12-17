# Database (`@brixx/db`)

Neon Postgres 18.6 (AWS eu-central-1), drizzle-orm 0.45.2 with `casing: 'snake_case'`. Three Neon branches: `test` (the automated tests only), `dev` (Render, the tablet and the laptop during development) and `production` (untouched, kept for the pilot; Render moves to it before R1a). No branch per PR yet.

## Layout

- `src/schema/*.ts`: the tables, re-exported from `src/schema/index.ts`. Shared column helpers are in `columns.ts`. `approvals.ts` is unused (approvals are a future feature; the table stays).
- `src/client.ts`: `createDatabase`, `withTenant(db, tenantId, fn)`, `withPlatform(db, fn)`.
- `src/sync.ts`: `changedSince`, `nextSyncCursor` for the xid8 sync cursor, and `anythingChangedSince` — one EXISTS probe per table, so a pull with nothing to send answers from the `(tenant_id, sync_xid)` indexes instead of reading every table (16 Sep; see `apps/api/AGENTS.md`).
- `src/index.ts` also re-exports the drizzle operators, so apps never import `drizzle-orm` directly (`notInArray` joined them on 16 Sep).
- `0012_storefront` (13 Sep): the online store's settings on `tenant_settings`, `staff_members.system` (the hidden "Online store" member, one per business), and `orders.pay_on_collection` / `orders.track_token`.
- `0013_store_photos` (13 Sep): `tenant_settings.storefront_cover_key` / `storefront_logo_key`, the photo storage names of the store's cover picture and logo (item photos use `items.photo_key`, there from the start).
- `0015_business_requests` (24 Oct): `tenant_status` gains `PENDING` (a business that has asked to join), and `tenants` gets `contact_phone`, `area`, `order_ways` and `approved_at`.
- `0014_store_hours` (16 Sep): `tenant_settings.storefront_hours` becomes a `jsonb` week of opening times (`StoreHours` in `@brixx/shared`), replacing the free-text line, which can't be turned into JSON — the old column is dropped and every store starts on 8am–8pm, seven days.
- `0016_platform_admin` (27 Oct): `platform_staff` (a login's Brixx role, Admin or Customer service; not tenant-scoped, like the Better Auth tables), `business_notes` (the team's notes on a business, RLS like any tenant table), `tenant_status` gains `DECLINED`, and `tenants` gets `status_reason` and `status_changed_at`.
- `0017_store_visits` (28 Nov): `store_visits` (one row per visit to an online store, with its source; server only, no `sync_xid`) and `orders.visit_id`, the visit an online order came from (no foreign key; left out of the sync pull).
- `0018_old_gressill` (1 Dec): `modifiers.cost_price`, what an extra costs to make (nullable; left out of the sync pull, like the items' cost prices). Each order line's `modifiers` JSON keeps it as `unitCost` when sold.
- `0019_order_prep_minutes` (10 Dec): `orders.prep_minutes`, the prep time chosen when an order from outside is accepted. `0020_menufinder` and `0021_ryno` (11 Dec): two more `order_source` values.
- `0022_delivery_apps` (12 Dec): `delivery_app_links`, a business's link with each delivery app (the store's name or ID on it, `REQUESTED` until Brixx marks it `CONNECTED`; enum `delivery_app_status`). Server only, no `sync_xid`.
- `0023_tablet_removed` (15 Dec): `devices.removed_at`, a signed-out tablet taken off the dashboard's list. The row stays, so its orders, drawer closes and audit trail still name it and its letter isn't reused.
- `0024_delivery_details` (17 Dec): the delivery details a customer gives on the order page. On `orders`: `delivery_details_status` (`WAITING` / `CONFIRMED`, null for every other order), `delivery_area` (an area not in the zones), `delivery_fee_pending`, and the text's `delivery_link_sent_at` / `_failure` / `_attempts` / `_claimed_at`, with the partial index `orders_delivery_link_due` for the sender.
- `migrations/`: `0000`–`0024`. `production` gets them all with `db:migrate:production` when it's set up for the pilot.
- `0011_dine_in` (13 Sep): order types are `DINE_IN` / `PICKUP` / `DELIVERY` (walk-ins became pickups), and `tenant_settings.offers_dine_in`, on for chop bars, fast food places and cafés (`DINE_IN_VENDOR_TYPES` in `@brixx/shared`).
- `daily_reports` (0009) keeps finished days' report figures. It's server only: no `sync_xid`, never pulled. `expenses` has a `sync_xid` although it never syncs, so the kept reports can tell a day's money out has changed.

## Tenant isolation (don't break it)

- Every tenant table has `tenant_id`, `ENABLE` + `FORCE ROW LEVEL SECURITY` and a `tenant_isolation` policy on `current_setting('app.tenant_id', true)`. With no tenant set, queries return zero rows.
- `withTenant()` runs `set_config('role', 'app_user', true)` and `set_config('app.tenant_id', …, true)` in the transaction. `app_user` is `NOLOGIN NOBYPASSRLS`; `neondb_owner` acts as the owner for now.
- Syncable tables carry `sync_xid xid8`, set to `pg_current_xact_id()` by trigger, with a `(tenant_id, sync_xid)` index.
- **Any migration that adds tables must end with `SELECT secure_tenant_tables();`**, which applies RLS, FORCE, the policy and the sync trigger. The catalogue test in `src/rls.test.ts` fails if a table is left unprotected.

## Migrations

- `pnpm --filter @brixx/db db:generate`, review the SQL, then `pnpm --filter @brixx/db db:migrate`. Both read `DATABASE_URL_DIRECT` (unpooled) from the repo-root `.env`, which on the laptop is the `dev` branch.
- Once Render uses the `production` branch, also run `pnpm --filter @brixx/db db:migrate:production` before pushing code that needs the migration. It migrates `PRODUCTION_DATABASE_URL_DIRECT` (via `scripts/migrate-production.mjs`) and prints which host it's migrating.
- drizzle-kit asks interactively when it suspects a rename, and an agent shell can't answer. Split it into two generates (drop, then add) or write the SQL by hand.
- Changing a Postgres enum means recreating it in SQL (see `0005_tablet_decisions.sql`).

## Tests

`src/rls.test.ts` (7 tests) runs against the `test` branch (`TEST_DATABASE_URL_DIRECT`) and skips itself when that isn't set, as in CI. `src/testing/global-setup.ts` brings the branch up to the latest migration first (`migrateDatabase` in `src/migrate.ts`). `testDatabaseUrl` refuses a test database that is really `dev` or `production`. Run it locally after any schema change.
