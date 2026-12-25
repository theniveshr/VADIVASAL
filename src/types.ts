export type Role = 'customer' | 'super_admin' | 'admin' | 'order_manager' | 'inventory_manager';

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
  category: 'men' | 'kids' | 'footwear';
  subcategory: string;
  brand: string;
  sku: string;
  images: string[];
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
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: 'men' | 'kids' | 'footwear';
  name: string;
  nameTa: string;
  description: string;
  image: string;
  subcategories: string[];
  displayOrder: number;
  active: boolean;
}

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  mobile: string;
  email: string;
  houseNo: string;
  street: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
  isDefault?: boolean;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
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
    offerTag?: string;
  };
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  titleTa?: string;
  description: string;
  type: 'percentage' | 'fixed' | 'special_price';
  value: number;
  minPurchase: number;
  maxDiscount?: number;
  scope: 'all' | 'category' | 'product';
  targetCategory?: string;
  targetProductIds?: string[];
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
  actor: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  storeNameTa: string;
  tagline: string;
  taglineTa: string;
  logoText: string;
  phones: string[];
  whatsappNumber: string;
  email: string;
  address: string;
  town: string;
  townTa: string;
  instagramHandle: string;
  instagramUrl: string;
  openingHours: string;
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
}
