import type { Role } from './user';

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
