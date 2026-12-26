export type Role =
  | 'customer'
  | 'super_admin'
  | 'admin'
  | 'order_manager'
  | 'inventory_manager'
  | 'marketing_manager'
  | 'support_executive'
  | 'finance_manager';

export type OrderStatus =
  | 'Pending Payment'
  | 'Payment Processing'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Returned'
  | 'Refunded';

export type PaymentStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'refunded' | 'cancelled';

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  sku: string;
}

export interface Product {
  id: string;
  name: string;
  nameTa?: string;
  slug: string;
  description: string;
  descriptionTa?: string;
  category: string;
  subcategory: string;
  brand: string;
  sku: string;
  images: string[];
  colorImages?: Record<string, string[]>;
  specifications?: Record<string, string>;
  regularPrice: number;
  sellingPrice: number;
  discountPercent: number;
  variants: ProductVariant[];
  status: 'active' | 'inactive';
  featured: boolean;
  newArrival: boolean;
  bestseller: boolean;
  offerTag?: string;
  offerCampaignId?: string;
  seoTitle?: string;
  seoDescription?: string;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  nameTa: string;
  description: string;
  image: string;
  subcategories: string[];
  displayOrder: number;
  active: boolean;
  seoTitle?: string;
  seoDescription?: string;
}

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  mobile: string;
  alternateMobile?: string;
  email: string;
  houseNo: string;
  street: string;
  area: string;
  city: string;
  district?: string;
  state: string;
  country?: string;
  pincode: string;
  landmark?: string;
  addressType?: 'Home' | 'Work' | 'Other';
  isDefault?: boolean;
}

export interface SizePreferences {
  shirtSize?: string;
  trouserSize?: string;
  footwearSize?: string;
}

export interface CommunicationPreferences {
  emailNotifications: boolean;
  smsNotifications: boolean;
  whatsappNotifications: boolean;
  orderUpdates: boolean;
  promotionalOffers: boolean;
  newCollections: boolean;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  countryCode?: string;
  mobileVerified?: boolean;
  emailVerified?: boolean;
  avatarUrl?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Prefer not to say' | '';
  preferredLanguage?: 'en' | 'ta';
  lastLoginAt?: string;
  sizePreferences?: SizePreferences;
  communicationPreferences?: CommunicationPreferences;
  role: Role;
  active: boolean;
  createdAt: string;
}

export interface CartItem {
  key: string;
  productId: string;
  variantId: string;
  size: string;
  color: string;
  colorHex: string;
  quantity: number;
  // Hydrated by server
  product?: {
    id: string;
    name: string;
    slug: string;
    brand: string;
    image: string;
    sellingPrice: number;
    regularPrice: number;
    stock: number;
    category: string;
    subcategory?: string;
    offerTag?: string;
  };
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  titleTa?: string;
  description: string;
  type: 'percentage' | 'fixed' | 'special_price' | 'free_shipping';
  value: number;
  minPurchase: number;
  maxDiscount?: number;
  perCustomerLimit?: number;
  newCustomerOnly?: boolean;
  freeShipping?: boolean;
  scope: 'all' | 'category' | 'product';
  targetCategory?: string;
  targetProductIds?: string[];
  targetSubcategories?: string[];
  requiresInstagramFollow: boolean;
  requiresInstagramTagCount: number;
  terms: string;
  startDate: string;
  endDate: string;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  posterHighlightPrice?: number;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  name: string;
  brand: string;
  image: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  lineTotal: number;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  note: string;
  updatedBy: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerMobile: string;
  items: OrderItem[];
  shippingAddress: Omit<Address, 'id' | 'userId' | 'isDefault'>;
  deliveryMethod: 'standard' | 'local' | 'pickup';
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  shippingCharge: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: 'razorpay_test' | 'cod';
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  orderStatus: OrderStatus;
  trackingNumber?: string;
  courierName?: string;
  cancellationReason?: string;
  estimatedDelivery?: string;
  instagramHandleSubmitted?: string;
  instagramVerified?: boolean;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  amount: number;
  currency: 'INR';
  method: 'razorpay_test' | 'cod';
  mode: 'live_test_api' | 'demo_test_simulation' | 'cod';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  signatureVerified: boolean;
  status: PaymentStatus;
  failureReason?: string;
  refundStatus?: 'none' | 'initiated' | 'refunded';
  refundedAmount?: number;
  refundNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId?: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  isDemoContent: boolean;
  createdAt: string;
}

export interface InventoryTransaction {
  id: string;
  productId: string;
  productName: string;
  variantId: string;
  sku: string;
  size: string;
  color: string;
  change: number;
  previousStock: number;
  newStock: number;
  reason: string;
  supplierName?: string;
  actor: string;
  createdAt: string;
}

export type FaqCategory =
  | 'Orders & Purchases'
  | 'Payments'
  | 'Shipping & Delivery'
  | 'Returns & Refunds'
  | 'Products & Sizing'
  | 'Account & Security'
  | 'Contact & Support'
  | 'Orders'
  | 'Shipping'
  | 'Returns'
  | 'Refunds'
  | 'Account'
  | 'Products'
  | 'Offers';

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  displayOrder: number;
  published: boolean;
}

export interface CmsPageSection {
  heading: string;
  body: string;
}

export type CmsPageKey =
  | 'contact'
  | 'shipping'
  | 'returns'
  | 'track-order'
  | 'faqs'
  | 'about'
  | 'privacy-policy'
  | 'terms-and-conditions'
  | 'refund-policy';

export interface CmsPageConfig {
  title: string;
  subtitle?: string;
  sections: CmsPageSection[];
  seoTitle?: string;
  seoDescription?: string;
  status: 'published' | 'draft';
  draftTitle?: string;
  draftSubtitle?: string;
  draftSections?: CmsPageSection[];
  lastUpdated: string;
}

export type FooterLinkKey =
  | 'contact'
  | 'shipping'
  | 'returns'
  | 'track-order'
  | 'faqs'
  | 'about'
  | 'instagram'
  | 'admin'
  | 'privacy-policy'
  | 'terms-and-conditions'
  | 'refund-policy';

export interface ShippingDetailsConfig {
  availableLocations: string;
  orderProcessingTime: string;
  expressAvailable: boolean;
  expressCharge: number;
  estimatedDeliveryExpress: string;
  restrictions: string;
  addressChangePolicy: string;
  delayedShipmentInfo: string;
}

export interface ReturnsDetailsConfig {
  eligibleProductsNote: string;
  nonReturnableProductsNote: string;
  conditionsNote: string;
  howToInitiateNote: string;
  pickupProcessNote: string;
  inspectionNote: string;
  refundExchangeProcedure: string;
  damagedItemsNote: string;
  returnShippingChargeNote: string;
}

export interface AboutDetailsConfig {
  intro: string;
  beginning: string;
  vision: string;
  mission: string;
  values: Array<{ title: string; description: string }>;
  collectionsSummary: string;
  commitment: string;
}

export interface SocialLinksConfig {
  instagramHandle: string;
  instagramUrl: string;
  instagramEnabled: boolean;
  whatsappEnabled: boolean;
  facebookUrl?: string;
  youtubeUrl?: string;
}

export interface StoreSettings {
  storeName: string;
  storeNameTa: string;
  tagline: string;
  taglineTa: string;
  logoText: string;
  phones: string[];
  whatsappNumber: string;
  whatsappEnabled?: boolean;
  email: string;
  address: string;
  town: string;
  townTa: string;
  instagramHandle: string;
  instagramUrl: string;
  openingHours: string;
  workingDaysNote?: string;
  contactIntro?: string;
  announcementBar: string;
  announcementBarTa: string;
  announcementActive: boolean;
  currency: 'INR';
  currencySymbol: '₹';
  taxPercent: number;
  standardShippingCharge: number;
  localDeliveryCharge: number;
  freeShippingThreshold: number;
  serviceablePincodes: string[];
  estimatedDeliveryStandard: string;
  estimatedDeliveryLocal: string;
  codEnabled: boolean;
  pickupEnabled: boolean;
  returnPolicyDays: number;
  returnPolicyText: string;
  shippingPolicyText: string;
  privacyPolicyText: string;
  termsText: string;
  demoModeBanner: string;
  lowStockThreshold?: number;
  maintenanceMode?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  brandPrimaryColor?: string;
  brandAccentColor?: string;
  notifyNewOrderEmail?: boolean;
  notifyLowStockAlert?: boolean;
  notifySmsEnabled?: boolean;
  shippingConfig?: ShippingDetailsConfig;
  returnsConfig?: ReturnsDetailsConfig;
  aboutDetails?: AboutDetailsConfig;
  socialLinks?: SocialLinksConfig;
  faqs?: FaqItem[];
  cmsPages?: Record<CmsPageKey, CmsPageConfig>;
  footerLinksEnabled?: Record<FooterLinkKey, boolean>;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  actorRole: Role;
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  createdAt: string;
}

export interface AdminLoginHistoryRecord {
  id: string;
  email: string;
  role: Role;
  timestamp: string;
}

export interface NewsletterRecord {
  id: string;
  email: string;
  subscribedAt: string;
}

export interface ReturnRequestRecord {
  id: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  orderNumber: string;
  productId?: string;
  productName?: string;
  quantity?: number;
  requestType: 'return' | 'exchange';
  reason: string;
  details?: string;
  images?: string[];
  approvalStatus?: 'Pending' | 'Approved' | 'Rejected';
  adminNote?: string;
  pickupStatus: 'Requested' | 'Scheduled' | 'Picked Up' | 'Completed';
  refundAmount: number;
  refundStatus: 'Pending' | 'Initiated' | 'Refunded' | 'Not Applicable';
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  phone?: string;
  orderNumber?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Review' | 'Resolved';
  adminReply?: string;
  repliedBy?: string;
  repliedAt?: string;
  createdAt: string;
  updatedAt: string;
}
