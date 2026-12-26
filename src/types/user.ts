export type Role =
  | 'customer'
  | 'super_admin'
  | 'admin'
  | 'order_manager'
  | 'inventory_manager'
  | 'marketing_manager'
  | 'support_executive'
  | 'finance_manager';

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
