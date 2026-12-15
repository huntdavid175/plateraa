import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { id, syncColumns, tenantId, timestamps } from './columns.js';
import { staffRole } from './enums.js';
import { locations } from './tenancy.js';

/**
 * Everyone who works at a vendor. Every order, payment, refund and cash movement points here.
 * Owners and managers link to an email login (user_id); staff and riders have only a PIN.
 */
export const staffMembers = pgTable(
  'staff_members',
  {
    id: id(),
    tenantId: tenantId(),
    /** Better Auth user, for Owner/Manager email logins. */
    userId: text().references(() => user.id, { onDelete: 'set null' }),
    displayName: text().notNull(),
    role: staffRole().notNull(),
    /** Argon2id hash, checked by the server when online. */
    pinHash: text(),
    /** Salted PBKDF2 check sent only to registered devices, for offline unlock. */
    pinVerifier: text(),
    pinFailedAttempts: integer().notNull().default(0),
    pinLockedUntil: timestamp({ withTimezone: true }),
    /** Per-person revenue visibility; null means "use the role setting". */
    revenueVisibilityOverride: boolean(),
    /** Encrypted secret for offline approval codes (Owner/Manager only). */
    approvalSecret: text(),
    active: boolean().notNull().default(true),
    /**
     * The "Online store" member that online orders, their links and payments are recorded under.
     * Never active, so it can't sign in or unlock a tablet, and it isn't listed as staff.
     */
    system: boolean().notNull().default(false),
    ...timestamps(),
    ...syncColumns(),
  },
  (t) => [
    uniqueIndex('staff_members_one_per_user_per_tenant').on(t.tenantId, t.userId),
    // One "Online store" member per business, even when two first online orders race.
    uniqueIndex('staff_members_one_system_per_tenant')
      .on(t.tenantId)
      .where(sql`${t.system}`),
    index('staff_members_sync').on(t.tenantId, t.syncXid),
  ],
);

export const devices = pgTable(
  'devices',
  {
    id: id(),
    tenantId: tenantId(),
    locationId: text()
      .notNull()
      .references(() => locations.id),
    name: text().notNull(),
    /** Letter prefixed to order numbers if a vendor ever runs more than one device. */
    code: text().notNull().default('A'),
    /** SHA-256 of the device token; the token itself only lives on the phone. */
    tokenHash: text().notNull().unique(),
    registeredBy: text()
      .notNull()
      .references(() => staffMembers.id),
    platform: text(),
    appVersion: text(),
    lastSeenAt: timestamp({ withTimezone: true }),
    /** Changes the tablet said were waiting to upload, sent with each sync request. */
    pendingChanges: integer().notNull().default(0),
    /** When the oldest of those was made, by the tablet's clock. Null when nothing waits. */
    oldestPendingAt: timestamp({ withTimezone: true }),
    /** When it last finished a sync: everything uploaded and the server's changes brought in. */
    lastSyncedAt: timestamp({ withTimezone: true }),
    /** Uploads since that finished sync. Many in a row means it's online but stuck. */
    pushesSinceSync: integer().notNull().default(0),
    revokedAt: timestamp({ withTimezone: true }),
    /**
     * Removed from the dashboard's list once it's no longer used (signed out first). The row stays:
     * its orders, drawer closes and audit trail still name it, and its letter isn't reused.
     */
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps(),
  },
  (t) => [index('devices_tenant').on(t.tenantId)],
);
