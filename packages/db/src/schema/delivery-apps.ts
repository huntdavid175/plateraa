import { index, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { id, tenantId, timestamps } from './columns.js';
import { deliveryAppStatus, orderSource } from './enums.js';
import { staffMembers } from './identity.js';

/**
 * A business's link with one delivery app (Bolt Food, Chowdeck, Menufinder, Ryno; 12 Dec, user
 * request). The owner asks for it on the dashboard with the store's name or ID on that app, and it
 * waits as `REQUESTED` until Brixx links the store on the app's side and marks it `CONNECTED`. No
 * row means not connected. Prices on each app are `item_channel_prices`, its cut
 * `channel_commissions`.
 *
 * Server only: never synced to the tablets.
 */
export const deliveryAppLinks = pgTable(
  'delivery_app_links',
  {
    id: id(),
    tenantId: tenantId(),
    platform: orderSource().notNull(),
    /** The store's name or ID on the app, as the owner typed it. */
    storeRef: text().notNull(),
    status: deliveryAppStatus().notNull().default('REQUESTED'),
    requestedBy: text().references(() => staffMembers.id),
    requestedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    connectedAt: timestamp({ withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('delivery_app_links_one_per_app').on(t.tenantId, t.platform),
    index('delivery_app_links_status').on(t.status),
  ],
);
