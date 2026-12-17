import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  json,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users Table (Customer / Merchant / Admin Accounts)
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    name: text('name'),
    phone: text('phone'),
    role: text('role').default('customer').notNull(), // 'customer' | 'merchant' | 'admin'
    passwordHash: text('password_hash'),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [
    index('idx_users_email').on(t.email),
    index('idx_users_phone').on(t.phone),
    index('idx_users_role').on(t.role),
  ]
);

// 2. Merchants Table
export const merchants = pgTable(
  'merchants',
  {
    id: text('id').primaryKey(),
    storeName: text('store_name').notNull(),
    ownerName: text('owner_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    status: text('status').default('APPROVED').notNull(), // 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED'
    tier: text('tier').default('Verified Merchant').notNull(),
    rating: real('rating').default(5.0).notNull(),
    commissionRate: real('commission_rate').default(0.08).notNull(),
    totalSalesEtb: real('total_sales_etb').default(0).notNull(),
    pendingPayoutEtb: real('pending_payout_etb').default(0).notNull(),
    balance: real('balance').default(0).notNull(),
    passwordHash: text('password_hash'),
    kycStatus: text('kyc_status').default('APPROVED').notNull(), // 'NOT_SUBMITTED' | 'PENDING_VERIFICATION' | 'APPROVED'
    kycDocument: text('kyc_document'),
    telegramUsername: text('telegram_username'),
    telegramChatId: text('telegram_chat_id'),
    telegramNotificationsEnabled: boolean('telegram_notifications_enabled').default(true),
    payoutHistory: json('payout_history').$type<any[]>().default([]),
    payouts: json('payouts').$type<any[]>().default([]),
    savedBankAccounts: json('saved_bank_accounts').$type<any[]>().default([]),
    kyc: json('kyc').$type<any>(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [
    index('idx_merchants_status').on(t.status),
    index('idx_merchants_kyc_status').on(t.kycStatus),
    index('idx_merchants_email').on(t.email),
  ]
);

// 3. Products Table
export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    nameEn: text('name_en').notNull(),
    nameAm: text('name_am').notNull(),
    category: text('category').notNull(),
    priceEtb: real('price_etb').notNull(),
    brand: text('brand').notNull(),
    status: text('status').default('APPROVED').notNull(), // 'APPROVED' | 'PENDING' | 'REJECTED'
    inStock: boolean('in_stock').default(true).notNull(),
    rating: real('rating').default(4.8).notNull(),
    reviewsCount: integer('reviews_count').default(0).notNull(),
    merchantId: text('merchant_id').default('MERCH-001').notNull(),
    merchantName: text('merchant_name').default('Kasma Express Tech').notNull(),
    descriptionEn: text('description_en').notNull(),
    descriptionAm: text('description_am').notNull(),
    image: text('image').notNull(),
    sku: text('sku').notNull(),
    reorderThreshold: integer('reorder_threshold').default(5).notNull(),
    condition: text('condition').default('SEALED').notNull(),
    conditionTextEn: text('condition_text_en').default('Factory Sealed'),
    conditionTextAm: text('condition_text_am').default('በፋብሪካው የታሸገ'),
    warrantyMonths: integer('warranty_months').default(12).notNull(),
    warrantyTextEn: text('warranty_text_en').default('12 Months Official Warranty'),
    warrantyTextAm: text('warranty_text_am').default('የ12 ወራት ኦፊሴላዊ ዋስትና'),
    specifications: json('specifications').$type<Record<string, string>>().default({}),
    variants: json('variants').$type<any[]>().default([]),
    reviews: json('reviews').$type<any[]>().default([]),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [
    index('idx_products_merchant_id').on(t.merchantId),
    index('idx_products_category').on(t.category),
    index('idx_products_status').on(t.status),
    index('idx_products_cat_status').on(t.category, t.status),
  ]
);

// 4. Normalized Product Variants Table (1:N with products)
export const productVariants = pgTable(
  'product_variants',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    name: text('name').default('Standard').notNull(),
    color: text('color'),
    storage: text('storage'),
    priceEtb: real('price_etb').notNull(),
    onHand: integer('on_hand').default(0).notNull(),
    reserved: integer('reserved').default(0).notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_product_variants_prod_sku').on(t.productId, t.sku),
    index('idx_product_variants_sku').on(t.sku),
  ]
);

// 5. Normalized Product Reviews Table (1:N with products)
export const productReviews = pgTable(
  'product_reviews',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    orderId: text('order_id'),
    reviewerName: text('reviewer_name').notNull(),
    reviewerPhone: text('reviewer_phone'),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    verifiedPurchase: boolean('verified_purchase').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [
    index('idx_product_reviews_product_id').on(t.productId),
    index('idx_product_reviews_rating').on(t.rating),
  ]
);

// 6. Orders Table
export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    customerId: text('customer_id'),
    customerUid: text('customer_uid'),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    customerCity: text('customer_city').default('Addis Ababa').notNull(),
    subCity: text('sub_city'),
    landmark: text('landmark'),
    shippingAddress: text('shipping_address').notNull(),
    items: json('items').$type<any[]>().notNull(),
    subtotal: real('subtotal').default(0).notNull(),
    shippingFee: real('shipping_fee').default(0).notNull(),
    totalAmountEtb: real('total_amount_etb').notNull(),
    paymentMethod: text('payment_method').notNull(), // 'TELEBIRR' | 'CBE_BIRR' | 'CHAPA' | 'COD' | 'BANK'
    paymentStatus: text('payment_status').default('COMPLETED').notNull(),
    orderStatus: text('order_status').default('PROCESSING').notNull(),
    txRef: text('tx_ref').notNull(),
    channel: text('channel').default('WEB').notNull(), // 'WEB' | 'TELEGRAM_MINI_APP' | 'MOBILE'
    telegramUserId: bigint('telegram_user_id', { mode: 'number' }),
    telegramUsername: text('telegram_username'),
    discountCode: text('discount_code'),
    discountAmount: real('discount_amount').default(0),
    paymentReceipt: text('payment_receipt'),
    paymentReference: text('payment_reference'),
    bankName: text('bank_name'),
    merchantTelegramConfirmed: boolean('merchant_telegram_confirmed'),
    handoverPin: text('handover_pin'),
    deliveryPersonnel: json('delivery_personnel').$type<any>(),
    fulfillment: json('fulfillment').$type<any>(),
    deliveryDelay: json('delivery_delay').$type<any>(),
    courierId: text('courier_id'),
    courierName: text('courier_name'),
    courierPhone: text('courier_phone'),
    verifiedAt: text('verified_at'),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [
    index('idx_orders_tx_ref').on(t.txRef),
    index('idx_orders_customer_phone').on(t.customerPhone),
    index('idx_orders_customer_uid').on(t.customerUid),
    index('idx_orders_status_created').on(t.orderStatus, t.createdAt),
  ]
);

// 7. Normalized Order Items Table (1:N with orders)
export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id').notNull(),
    merchantId: text('merchant_id').default('MERCH-001').notNull(),
    sku: text('sku').notNull(),
    productName: text('product_name').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceEtb: real('unit_price_etb').notNull(),
    lineTotalEtb: real('line_total_etb').notNull(),
  },
  (t) => [
    index('idx_order_items_order_id').on(t.orderId),
    index('idx_order_items_product_id').on(t.productId),
    index('idx_order_items_merchant_id').on(t.merchantId),
  ]
);

// 8. Digital Warranties Table
export const warranties = pgTable(
  'warranties',
  {
    id: text('id').primaryKey(),
    serialNumber: text('serial_number').notNull().unique(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id').notNull(),
    sku: text('sku').notNull(),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    warrantyMonths: integer('warranty_months').default(12).notNull(),
    status: text('status').default('ACTIVE').notNull(), // 'ACTIVE' | 'CLAIMED' | 'EXPIRED' | 'VOID'
    issuedAt: timestamp('issued_at').defaultNow(),
    expiresAt: timestamp('expires_at'),
  },
  (t) => [
    index('idx_warranties_order_id').on(t.orderId),
    index('idx_warranties_customer_phone').on(t.customerPhone),
  ]
);

// 9. Warranty Claims Table
export const warrantyClaims = pgTable(
  'warranty_claims',
  {
    id: text('id').primaryKey(),
    warrantyId: text('warranty_id')
      .notNull()
      .references(() => warranties.id, { onDelete: 'cascade' }),
    serialNumber: text('serial_number').notNull(),
    customerPhone: text('customer_phone').notNull(),
    issueDescription: text('issue_description').notNull(),
    status: text('status').default('OPEN').notNull(), // 'OPEN' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'RESOLVED'
    resolutionNotes: text('resolution_notes'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (t) => [
    index('idx_warranty_claims_warranty_id').on(t.warrantyId),
    index('idx_warranty_claims_status').on(t.status),
  ]
);

// 10. Promo Codes Table
export const promoCodes = pgTable(
  'promo_codes',
  {
    code: text('code').primaryKey(),
    discountPct: real('discount_pct').default(0).notNull(),
    discountEtb: real('discount_etb').default(0).notNull(),
    minOrderEtb: real('min_order_etb').default(0).notNull(),
    maxUses: integer('max_uses').default(1000).notNull(),
    usedCount: integer('used_count').default(0).notNull(),
    active: boolean('active').default(true).notNull(),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [index('idx_promo_codes_active').on(t.active)]
);

// 11. Merchant Payouts Ledger Table
export const merchantPayouts = pgTable(
  'merchant_payouts',
  {
    id: text('id').primaryKey(),
    merchantId: text('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    amountEtb: real('amount_etb').notNull(),
    bankName: text('bank_name').notNull(),
    accountNumber: text('account_number').notNull(),
    status: text('status').default('PENDING').notNull(), // 'PENDING' | 'PAID' | 'REJECTED'
    reference: text('reference'),
    requestedAt: timestamp('requested_at').defaultNow(),
    processedAt: timestamp('processed_at'),
  },
  (t) => [
    index('idx_merchant_payouts_merchant_id').on(t.merchantId),
    index('idx_merchant_payouts_status').on(t.status),
  ]
);

// 12. Customer Saved Addresses Table
export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    label: text('label').default('Home').notNull(),
    subCity: text('sub_city').notNull(),
    landmark: text('landmark').notNull(),
    phone: text('phone').notNull(),
    isDefault: boolean('is_default').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [index('idx_customer_addresses_uid').on(t.userUid)]
);

// 13. Stock Movement Logs Table
export const stockLogs = pgTable(
  'stock_logs',
  {
    id: text('id').primaryKey(),
    productId: text('product_id').notNull(),
    sku: text('sku').notNull(),
    change: integer('change').notNull(),
    previousQty: integer('previous_qty').notNull(),
    newQty: integer('new_qty').notNull(),
    reason: text('reason').notNull(),
    actor: text('actor').notNull(),
    timestamp: text('timestamp').notNull(),
  },
  (t) => [
    index('idx_stock_logs_product_sku').on(t.productId, t.sku),
    index('idx_stock_logs_timestamp').on(t.timestamp),
  ]
);

// 14. Audit Logs Table
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    details: text('details').notNull(),
    severity: text('severity').notNull(), // 'INFO' | 'WARNING' | 'CRITICAL'
    timestamp: text('timestamp').notNull(),
  },
  (t) => [
    index('idx_audit_logs_action').on(t.action),
    index('idx_audit_logs_severity').on(t.severity),
  ]
);

// 15. Telegram Alerts Table
export const telegramAlerts = pgTable(
  'telegram_alerts',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(),
    message: text('message').notNull(),
    timestamp: text('timestamp').notNull(),
    read: boolean('read').default(false).notNull(),
    orderId: text('order_id'),
    chatId: text('chat_id'),
  },
  (t) => [
    index('idx_telegram_alerts_order_id').on(t.orderId),
    index('idx_telegram_alerts_read').on(t.read),
  ]
);

// 16. Flash Deals Nominations Table
export const flashDeals = pgTable(
  'flash_deals',
  {
    id: text('id').primaryKey(),
    productId: text('product_id').notNull(),
    merchantId: text('merchant_id').notNull(),
    merchantName: text('merchant_name').notNull(),
    productNameEn: text('product_name_en').notNull(),
    productNameAm: text('product_name_am').notNull(),
    productImage: text('product_image').notNull(),
    category: text('category').notNull(),
    originalPrice: real('original_price').notNull(),
    discountPct: real('discount_pct').notNull(),
    flashPrice: real('flash_price').notNull(),
    dealStock: integer('deal_stock').notNull(),
    claimedStock: integer('claimed_stock').default(0).notNull(),
    durationHours: integer('duration_hours').default(48).notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    status: text('status').default('ACTIVE').notNull(), // 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'PENDING'
    bannerTag: text('banner_tag'),
    campaignTitle: text('campaign_title'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_flash_deals_product_id').on(t.productId),
    index('idx_flash_deals_status_end').on(t.status, t.endDate),
  ]
);

// Relationships
export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
}));

export const merchantsRelations = relations(merchants, ({ many }) => ({
  products: many(products),
  payouts: many(merchantPayouts),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  merchant: one(merchants, {
    fields: [products.merchantId],
    references: [merchants.id],
  }),
  variants: many(productVariants),
  reviews: many(productReviews),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const productReviewsRelations = relations(productReviews, ({ one }) => ({
  product: one(products, {
    fields: [productReviews.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  warranties: many(warranties),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));

export const warrantiesRelations = relations(warranties, ({ one, many }) => ({
  order: one(orders, {
    fields: [warranties.orderId],
    references: [orders.id],
  }),
  claims: many(warrantyClaims),
}));

export const warrantyClaimsRelations = relations(warrantyClaims, ({ one }) => ({
  warranty: one(warranties, {
    fields: [warrantyClaims.warrantyId],
    references: [warranties.id],
  }),
}));

export const merchantPayoutsRelations = relations(merchantPayouts, ({ one }) => ({
  merchant: one(merchants, {
    fields: [merchantPayouts.merchantId],
    references: [merchants.id],
  }),
}));
