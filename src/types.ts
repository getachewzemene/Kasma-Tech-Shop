export interface Product {
  id: string;
  nameEn: string;
  nameAm: string;
  descriptionEn: string;
  descriptionAm: string;
  price: number;
  category: string;
  brand: string;
  image: string;
  variants: Variant[];
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  lowStockThreshold: number;
  merchantId: string;
  merchantName: string;
  merchantTelegram?: string;
  rating?: number;
  reviewsCount?: number;
  featured?: boolean;
  createdAt?: string;
  reviews?: Review[];
  qaItems?: QAItem[];
  sellerRating?: number;
  sellerOrderCount?: number;
  sellerBadgeEn?: string;
  sellerBadgeAm?: string;
  condition?: 'SEALED' | 'BRAND_NEW' | 'OPEN_BOX' | 'CERTIFIED_REFURBISHED' | 'BRAND_NEW_SEALED';
  conditionTextEn?: string;
  conditionTextAm?: string;
  warrantyMonths?: number;
  warrantyTextEn?: string;
  warrantyTextAm?: string;
  specs?: TechSpecs;
  flashDeal?: FlashDealNomination;
}

export interface TechSpecs {
  ram?: string;
  cpu?: string;
  gpu?: string;
  battery?: string;
  storage?: string;
  display?: string;
  os?: string;
  weight?: string;
  camera?: string;
  charging?: string;
  connectivity?: string;
  ports?: string;
}

export interface Review {
  id: string;
  rating: number;
  comment: string;
  reviewerName: string;
  reviewerPhone?: string;
  orderId?: string;
  productId?: string;
  merchantId?: string;
  deliveryRating?: number;
  tags?: string[];
  photos?: string[];
  createdAt: string;
  verifiedPurchase?: boolean;
  verified?: boolean;
}

export interface QAItem {
  id: string;
  questionEn: string;
  questionAm: string;
  answerEn?: string;
  answerAm?: string;
  askedBy: string;
  answeredBy?: string;
  createdAt: string;
  verifiedAnswer?: boolean;
}

export interface Variant {
  sku: string;
  name: string;
  priceOffset: number;
  onHand: number;
  reserved: number;
}

export interface DigitalWarrantyPass {
  id: string; // e.g. "KASMA-WAR-84920"
  orderId: string;
  productId: string;
  productNameEn: string;
  productNameAm: string;
  brand: string;
  sku: string;
  variantName: string;
  serialNumber: string;
  imei?: string;
  customerName: string;
  customerPhone: string;
  merchantName: string;
  issueDate: string; // ISO date
  expiryDate: string; // ISO date
  warrantyMonths: number;
  status: 'ACTIVE' | 'EXPIRED' | 'CLAIM_PENDING' | 'REPLACED' | 'VOIDED';
  coverageType: 'FULL_HARDWARE_REPLACEMENT' | 'PARTS_AND_LABOR' | 'MANUFACTURER_WARRANTY';
  qrVerificationUrl: string;
  tamperProofHash: string;
}

export interface WarrantyClaim {
  id: string;
  warrantyId: string;
  orderId: string;
  productId: string;
  productName: string;
  serialNumber: string;
  customerName: string;
  customerPhone: string;
  issueType: 'SCREEN_DISPLAY' | 'BATTERY_CHARGING' | 'MOTHERBOARD_POWER' | 'AUDIO_SPEAKER' | 'ACCESSORY_DEFECT' | 'OTHER';
  description: string;
  serviceMethod: 'COURIER_PICKUP' | 'SERVICE_CENTER_WALKIN';
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'INSPECTION_SCHEDULED' | 'APPROVED_REPAIR' | 'APPROVED_REPLACEMENT' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  resolutionNotes?: string;
  technicianName?: string;
  replacementSerial?: string;
}

export interface CartItem {
  product: Product;
  sku: string;
  variantName: string;
  quantity: number;
  price: number;
  serialNumber?: string;
  imei?: string;
  warrantyCertificateId?: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: 'PENDING_PAYMENT' | 'PENDING_VERIFICATION' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
  paymentMethod: 'TELEBIRR' | 'CHAPA' | 'COD' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'BANK';
  paymentId?: string;
  paymentReceipt?: string;
  paymentReference?: string;
  shippingAddress: string;
  subCity?: string;
  landmark?: string;
  coordinates?: { lat: number; lng: number };
  gateNotes?: string;
  createdAt: string;
  channel: 'WEB' | 'TELEGRAM_MINI_APP' | 'MOBILE' | 'POS';
  telegramUserId?: number;
  telegramUsername?: string;
  discountCode?: string;
  discountAmount?: number;
  codVerificationPin?: string;
  codPhoneConfirmed?: boolean;
  chapaReference?: string;
  chapaMethod?: string;
  courierName?: string;
  courierPhone?: string;
  trackingNotes?: string;
  packedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  reviewed?: boolean;
  reviewedAt?: string;
  orderReviews?: { productId: string; rating: number; comment: string; createdAt: string }[];
  warranties?: DigitalWarrantyPass[];
  warrantyClaims?: WarrantyClaim[];
  deliveryInstructions?: string;
  handoverPin?: string;
  escrowStatus?: 'HELD_IN_ESCROW' | 'RELEASED_TO_MERCHANT' | 'REFUNDED_TO_BUYER';
  escrowReleasedAt?: string;
  deviceInspectionConfirmed?: boolean;
  dispatchRequested?: boolean;
  dispatchRequestedAt?: string;
  dispatchPickupCoordinates?: { lat: number; lng: number };
  dispatchPickupAddress?: string;
  paymentScreenshot?: string;
  bankName?: string;
  merchantTelegramConfirmed?: boolean;
  deliveryPersonnel?: {
    name: string;
    phone: string;
    vehicle: string;
    eta: string;
  };
}

export interface StockMovementLog {
  id: string;
  sku: string;
  productName: string;
  previousQty: number;
  newQty: number;
  difference: number;
  reason: string;
  actor: string;
  timestamp: string;
}

export interface SavedBankAccount {
  id: string;
  bankName: string; // e.g. 'Commercial Bank of Ethiopia (CBE)', 'Telebirr Merchant Wallet', 'Awash International Bank', 'Dashen Bank', 'Cooperative Bank of Oromia (Coop)'
  accountNumber: string; // 13-digit for CBE or 10-digit phone for Telebirr
  accountHolderName: string;
  isDefault?: boolean;
  createdAt?: string;
}

export interface FlashDealNomination {
  id: string;
  productId: string;
  merchantId: string;
  merchantName: string;
  productNameEn: string;
  productNameAm: string;
  productImage: string;
  category: string;
  originalPrice: number;
  discountPct: number; // e.g. 15 for 15% off
  flashPrice: number; // calculated originalPrice * (1 - discountPct / 100)
  dealStock: number; // allocated deal stock units
  claimedStock: number; // units claimed so far
  durationHours: number; // e.g. 24, 48, 72
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'PENDING_REVIEW' | 'EXPIRED' | 'CANCELLED';
  bannerTag?: string; // e.g. '15% OFF FLASH', 'MEGA DEAL', 'LIMITED DROP'
  campaignTitle?: string;
  notes?: string;
  createdAt: string;
}

export interface Merchant {
  id: string;
  storeName: string;
  ownerName: string;
  email: string;
  phone: string;
  password?: string;
  telegramUsername?: string;
  telegramChatId?: string;
  telegramNotificationsEnabled?: boolean;
  telegramLowStockAlerts?: boolean;
  lowStockThreshold?: number;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED';
  kycStatus: 'NOT_SUBMITTED' | 'PENDING_VERIFICATION' | 'APPROVED';
  kycDocument?: string;
  balance: number;
  payouts: Payout[];
  savedBankAccounts?: SavedBankAccount[];
  flashDealNominations?: FlashDealNomination[];
  // Physical Store & Addis Ababa Pickup Location Profile
  locationAddress?: string;
  subCity?: string;
  woreda?: string;
  building?: string;
  shopNumber?: string;
  landmark?: string;
  openingHours?: string;
  pickupInstructions?: string;
  allowCustomerPickup?: boolean;
  latitude?: number;
  longitude?: number;
}

export interface Payout {
  id: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  details: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  timestamp: string;
}

export interface TelegramAlert {
  id: string;
  type: 'ORDER_NEW' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'DAILY_SUMMARY' | 'WEEKLY_SUMMARY' | 'PAYMENT_FAILED' | 'ORDER_CONFIRMATION' | 'SHIPPING_UPDATE' | 'PRICE_DROP' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED' | 'ORDER_PACKED' | 'ORDER_DELAYED' | 'CLAIM_NEW' | 'ESCROW_RELEASED' | 'DISPATCH_REQUESTED';
  message: string;
  timestamp: string;
  read: boolean;
  orderId?: string;
  chatId?: string;
}

export interface TelegramUserSettings {
  isConnected: boolean;
  telegramUsername: string;
  chatId: string;
  pairingCode: string;
  orderConfirmations: boolean;
  shippingUpdates: boolean;
  priceDropAlerts: boolean;
  telegramDeals: boolean;
  lowStockAlerts?: boolean;
  lowStockThreshold?: number;
  botToken?: string;
}

export interface TelegramMessageLog {
  id: string;
  type: 'ORDER_CONFIRMATION' | 'SHIPPING_UPDATE' | 'PRICE_DROP' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'TEST';
  title: string;
  formattedText: string;
  buttons?: { label: string; actionUrl?: string; actionType?: string }[];
  timestamp: string;
  status: 'SENT' | 'DELIVERED' | 'FAILED';
}

export interface PriceAlert {
  productId: string;
  thresholdPrice: number;
}

export interface PromoCode {
  code: string;
  type: 'PERCENTAGE' | 'FLAT' | 'FREE_SHIPPING';
  value: number;
  minSubtotal?: number;
  descriptionEn: string;
  descriptionAm: string;
}

export interface DeliveryAddress {
  id: string;
  label: 'HOME' | 'OFFICE' | 'OTHER';
  fullName: string;
  phone: string;
  subCity: string;
  woreda?: string;
  streetAddress: string;
  isDefault: boolean;
}

export interface SavedPaymentMethod {
  id: string;
  type: 'TELEBIRR' | 'CHAPA' | 'BANK_CARD' | 'CBE_BIRR';
  title: string;
  accountMasked: string;
  encryptedToken: string;
  isDefault: boolean;
  expiryDate?: string;
}

export interface KasmaPointsReward {
  id: string;
  titleEn: string;
  titleAm: string;
  pointsCost: number;
  discountValue: number;
  type: 'FLAT_DISCOUNT' | 'FREE_SHIPPING';
  code: string;
}

export interface KasmaPointsLog {
  id: string;
  titleEn: string;
  titleAm: string;
  points: number;
  timestamp: string;
  type: 'EARNED' | 'REDEEMED' | 'BONUS';
}


