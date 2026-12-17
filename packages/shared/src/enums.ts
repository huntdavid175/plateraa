// Value lists shared by the database schema and every client, so they can never drift apart.

/**
 * PENDING: a business that has asked to join (24 Oct, user decision). Nothing works for it, not
 * the dashboard, the tablet or the store, until Brixx approves it and it becomes ACTIVE.
 */
export const TENANT_STATUSES = ['ACTIVE', 'SUSPENDED', 'PENDING', 'DECLINED'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

/** How a business takes orders before Brixx, asked when it requests to join. */
export const ORDER_WAYS = [
  'WALK_INS',
  'PHONE_CALLS',
  'WHATSAPP',
  'INSTAGRAM',
  'BOLT_FOOD',
  'CHOWDECK',
  'MENUFINDER',
  'RYNO',
] as const;
export type OrderWay = (typeof ORDER_WAYS)[number];

export const VENDOR_TYPES = [
  'CHOP_BAR',
  'FAST_FOOD',
  'CAFE_BAKERY',
  'JUICE',
  'CLOUD_KITCHEN',
  'FOOD_TRUCK',
  'OTHER',
] as const;
export type VendorType = (typeof VENDOR_TYPES)[number];

/** Where people usually sit down to eat: a new business of these types starts with dine-in on. */
export const DINE_IN_VENDOR_TYPES: readonly VendorType[] = ['CHOP_BAR', 'FAST_FOOD', 'CAFE_BAKERY'];

/**
 * Where an order came from. POS = typed in at the counter. No WhatsApp or Instagram: vendors put
 * their storefront link there, so those customers order on the storefront.
 */
export const ORDER_SOURCES = [
  'POS',
  'PHONE',
  'STOREFRONT',
  'BOLT_FOOD',
  'CHOWDECK',
  'MENUFINDER',
  'RYNO',
  'OTHER',
] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

/**
 * The delivery apps whose orders come in through their APIs (Menufinder and Ryno joined on 11 Dec). They
 * keep their customers' numbers to themselves, and their orders are paid on the platform.
 */
export const DELIVERY_PLATFORMS = ['BOLT_FOOD', 'CHOWDECK', 'MENUFINDER', 'RYNO'] as const;
export type DeliveryPlatform = (typeof DELIVERY_PLATFORMS)[number];

export const isDeliveryPlatform = (source: OrderSource): source is DeliveryPlatform =>
  (DELIVERY_PLATFORMS as readonly OrderSource[]).includes(source);

/**
 * Where a business stands with one delivery app (12 Dec): it asked Brixx to connect it, then
 * Brixx linked its store on the app's side and the app's orders reach the tablet. No row is "not
 * connected".
 */
export const DELIVERY_APP_STATUSES = ['REQUESTED', 'CONNECTED'] as const;
export type DeliveryAppStatus = (typeof DELIVERY_APP_STATUSES)[number];

export const STATIONS = ['KITCHEN', 'DRINKS'] as const;
export type Station = (typeof STATIONS)[number];

/**
 * CASH and PLATFORM are recorded by hand at the counter. LINK is a Moolre payment link paid into
 * the vendor's own Moolre account, recorded by the server once Moolre confirms it (plan.md §2.5).
 */
export const PAYMENT_METHODS = ['CASH', 'PLATFORM', 'LINK'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * A payment link's life: QUEUED (saved, not sent yet: offline, or waiting for the sender),
 * SENT (texted to the customer), PAID (confirmed with Moolre), FAILED (couldn't be sent),
 * EXPIRED (not paid in time). A new link can be sent for an order whose link failed or expired.
 */
export const PAYMENT_LINK_STATUSES = ['QUEUED', 'SENT', 'PAID', 'FAILED', 'EXPIRED'] as const;
export type PaymentLinkStatus = (typeof PAYMENT_LINK_STATUSES)[number];

export const PAYMENT_STATUSES = ['PENDING', 'CONFIRMED', 'FAILED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Who kept the delivery fee: if the rider kept it, it isn't the vendor's money in. */
export const DELIVERY_FEE_COLLECTORS = ['VENDOR', 'RIDER'] as const;
export type DeliveryFeeCollector = (typeof DELIVERY_FEE_COLLECTORS)[number];

/**
 * A delivery taken at the counter whose customer gives their own details on a Brixx page (17 Dec,
 * user decision): WAITING until they pick their area and confirm the address, then CONFIRMED and
 * locked (staff change it after a call). Null on every other order. The kitchen never sees one
 * that's WAITING, and it isn't a sale yet.
 */
export const DELIVERY_DETAILS_STATUSES = ['WAITING', 'CONFIRMED'] as const;
export type DeliveryDetailsStatus = (typeof DELIVERY_DETAILS_STATUSES)[number];

/**
 * How that customer pays for the food: a Moolre link from the same page once their details are
 * in, or cash to the rider. The delivery fee always goes to the rider, who keeps it.
 */
export const DELIVERY_DETAILS_PAYMENTS = ['LINK', 'CASH_ON_DELIVERY'] as const;
export type DeliveryDetailsPayment = (typeof DELIVERY_DETAILS_PAYMENTS)[number];

export const SHIFT_STATUSES = ['OPEN', 'CLOSED'] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];

/** Drawer movements other than sales and refunds (those come from payments and refunds). */
export const CASH_MOVEMENT_TYPES = ['PAYOUT', 'DROP', 'PAY_IN'] as const;
export type CashMovementType = (typeof CASH_MOVEMENT_TYPES)[number];

export const STOCK_KINDS = ['SELLABLE', 'RAW'] as const;
export type StockKind = (typeof STOCK_KINDS)[number];

export const STOCK_MOVEMENT_TYPES = ['PREP', 'SALE', 'PURCHASE', 'COUNT_ADJUST', 'WASTE'] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const EXPENSE_CATEGORIES = [
  'INGREDIENTS',
  'GAS',
  'PACKAGING',
  'TRANSPORT',
  'RENT',
  'ELECTRICITY',
  'WATER',
  'SALARIES',
  'AIRTIME_DATA',
  'RIDER_PAYMENTS',
  'MARKETING',
  'OTHER',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_METHODS = ['CASH_DRAWER', 'OWNER_CASH', 'MOMO', 'BANK', 'OTHER'] as const;
export type ExpenseMethod = (typeof EXPENSE_METHODS)[number];

export const APPROVAL_ACTIONS = ['REFUND', 'PAYOUT', 'DISCOUNT', 'PRICE_OVERRIDE'] as const;
export type ApprovalAction = (typeof APPROVAL_ACTIONS)[number];

export const APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'DENIED', 'EXPIRED'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const APPROVAL_METHODS = ['ON_SITE_PIN', 'PUSH', 'OFFLINE_CODE'] as const;
export type ApprovalMethod = (typeof APPROVAL_METHODS)[number];
