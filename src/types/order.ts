import type { Address } from './user';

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
