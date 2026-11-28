import { date, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { id, tenantId } from './columns.js';

/**
 * Visits to a business's online store (28 Nov, user request: where customers come from). One row
 * per visit: the storefront starts a new one when a browser opens the store after 30 minutes away,
 * or arrives through a different tagged link. `source` is where it came from (`STORE_SOURCES` in
 * `@brixx/shared`), worked out from the link's `?from=`, the page that sent it and the app it was
 * opened in. Nothing about the person is kept. An online order placed during a visit carries its
 * id (`orders.visit_id`), so sales can be put down to where they came from.
 *
 * Server only: never synced to the tablets.
 */
export const storeVisits = pgTable(
  'store_visits',
  {
    /** Made by the storefront, so a visit recorded twice is kept once. */
    id: id(),
    tenantId: tenantId(),
    /** The trading day it happened on, in the business's timezone. */
    businessDate: date({ mode: 'string' }).notNull(),
    source: text().notNull(),
    /** The site that sent it ("l.instagram.com"), when the browser said; for checking only. */
    referrerHost: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('store_visits_business_date').on(t.tenantId, t.businessDate)],
);
