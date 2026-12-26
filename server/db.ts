import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { MongoClient, type Db } from 'mongodb';
import type {
  Address,
  AdminLoginHistoryRecord,
  AuditLogRecord,
  CartItem,
  Category,
  CommunicationPreferences,
  Coupon,
  InventoryTransaction,
  Order,
  PaymentRecord,
  Product,
  ReturnRequestRecord,
  Review,
  Role,
  SafeUser,
  SizePreferences,
  StoreSettings,
  SupportTicketRecord,
} from '../src/types';

export interface StoredUser {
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
  tokenVersion?: number;
  sizePreferences?: SizePreferences;
  communicationPreferences?: CommunicationPreferences;
  passwordHash: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

export interface OtpChallengeRecord {
  targetKey: string;
  channel: 'mobile' | 'email';
  codeHash: string;
  expiresAt: number;
  verified: boolean;
}

export interface WebhookEventRecord {
  id: string;
  eventId: string;
  eventType: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  receivedAt: string;
}

export interface NewsletterRecord {
  id: string;
  email: string;
  subscribedAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  categories: Category[];
  products: Product[];
  carts: Record<string, CartItem[]>;
  wishlists: Record<string, string[]>;
  addresses: Address[];
  orders: Order[];
  payments: PaymentRecord[];
  returns: ReturnRequestRecord[];
  supportTickets: SupportTicketRecord[];
  auditLogs: AuditLogRecord[];
  adminLoginHistory: AdminLoginHistoryRecord[];
  readNotificationIds: string[];
  coupons: Coupon[];
  reviews: Review[];
  inventoryTransactions: InventoryTransaction[];
  webhookEvents: WebhookEventRecord[];
  newsletter: NewsletterRecord[];
  storeSettings: StoreSettings;
}

const DEFAULT_COMM_PREFS: CommunicationPreferences = {
  emailNotifications: true,
  smsNotifications: true,
  whatsappNotifications: false,
  orderUpdates: true,
  promotionalOffers: true,
  newCollections: true,
};

export function toSafeUser(u: StoredUser): SafeUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    mobile: u.mobile,
    countryCode: u.countryCode || '+91',
    mobileVerified: Boolean(u.mobileVerified),
    emailVerified: Boolean(u.emailVerified),
    avatarUrl: u.avatarUrl,
    dateOfBirth: u.dateOfBirth,
    gender: u.gender,
    preferredLanguage: u.preferredLanguage || 'en',
    lastLoginAt: u.lastLoginAt,
    sizePreferences: u.sizePreferences,
    communicationPreferences: u.communicationPreferences || DEFAULT_COMM_PREFS,
    role: u.role,
    active: u.active,
    createdAt: u.createdAt,
  };
}

export const IMG_HERO = '/src/assets/images/hero_menswear_editorial_1798215826790.jpg';
export const IMG_CAT_MEN = '/src/assets/images/category_mens_wear_1798215826023.jpg';
export const IMG_CAT_KIDS = '/src/assets/images/category_kids_wear_1798215827404.jpg';
export const IMG_CAT_FOOTWEAR = '/src/assets/images/category_footwear_1798215826264.jpg';
export const IMG_SHIRTS = '/src/assets/images/product_shirt_showcase_1798215828393.jpg';
export const IMG_DENIM = '/src/assets/images/product_denim_trousers_1798215830405.jpg';
export const IMG_SHOP_FRONT = '/assets/aistudio/IMG_20261225_214045_058bcaf8.jpg';
export const IMG_SHOP_POSTER = '/assets/aistudio/IMG_20261225_214322_4b1d75bb.jpg';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'vadivasal-store.json');

function makeVariants(
  skuPrefix: string,
  sizes: string[],
  colors: Array<{ name: string; hex: string; code: string }>,
  baseStock = 10
) {
  const variants = [];
  for (const c of colors) {
    for (const s of sizes) {
      const idx = (s.charCodeAt(0) + c.name.charCodeAt(0)) % 7;
      variants.push({
        id: `${skuPrefix}-${c.code}-${s}`.toLowerCase().replace(/[^a-z0-9-]/g, ''),
        size: s,
        color: c.name,
        colorHex: c.hex,
        stock: Math.max(2, baseStock - idx),
        sku: `${skuPrefix}-${c.code}-${s}`.toUpperCase(),
      });
    }
  }
  return variants;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function daysAheadIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function buildSeedState(): DatabaseState {
  const now = new Date().toISOString();

  const categories: Category[] = [
    {
      id: 'cat-men',
      slug: 'men',
      name: "Men's Wear",
      nameTa: 'ஆண்கள் ஆடைகள்',
      description: 'Crisp formal shirts, relaxed casual linen, polos, denim, and everyday trousers tailored for South Indian comfort.',
      image: IMG_CAT_MEN,
      subcategories: [
        'Casual Shirts',
        'Formal Shirts',
        'T-Shirts',
        'Polo T-Shirts',
        'Jeans',
        'Formal Pants',
        'Casual Pants',
        'Shorts',
        'Traditional Wear',
        'Branded Clothing',
      ],
      displayOrder: 1,
      active: true,
    },
    {
      id: 'cat-kids',
      slug: 'kids',
      name: "Kids' Wear",
      nameTa: 'குழந்தைகள் ஆடைகள்',
      description: 'Breathable cotton shirts, playful everyday tees, durable shorts, and festive sets crafted for growing kids.',
      image: IMG_CAT_KIDS,
      subcategories: [
        "Boys' Clothing",
        "Girls' Clothing",
        "Kids' T-Shirts",
        "Kids' Shirts",
        "Kids' Pants",
        "Kids' Shorts",
        "Kids' Festive Wear",
      ],
      displayOrder: 2,
      active: true,
    },
    {
      id: 'cat-footwear',
      slug: 'footwear',
      name: 'Footwear',
      nameTa: 'ஷூ மார்ட் & காலணிகள்',
      description: 'From our in-store Shoe Mart — handcrafted tan chappals, everyday sandals, minimal sneakers, and running shoes.',
      image: IMG_CAT_FOOTWEAR,
      subcategories: [
        "Men's Shoes",
        'Casual Shoes',
        'Sports Shoes',
        'Sandals',
        'Chappals',
        "Kids' Footwear",
      ],
      displayOrder: 3,
      active: true,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-1',
      name: 'Ivory Coastal Linen Casual Shirt',
      nameTa: 'ஐவரி லினன் கேஷுவல் சட்டை',
      slug: 'ivory-coastal-linen-casual-shirt',
      description: 'Lightweight breathable linen-cotton weave shirt tailored in a sharp regular fit for humid Tamil Nadu summers. Pairs cleanly with pleated charcoal trousers or denim.',
      descriptionTa: 'கோடை காலத்திற்கு ஏற்ற இலகுவான லினன்-காட்டன் சட்டை. தினசரி மற்றும் சிறப்பு நிகழ்வுகளுக்கு சிறந்தது.',
      category: 'men',
      subcategory: 'Casual Shirts',
      brand: 'VADIVASAL Studio',
      sku: 'VDV-MSH-001',
      images: ['/images/products/prod-1.jpg', IMG_HERO],
      regularPrice: 1499,
      sellingPrice: 899,
      discountPercent: 40,
      variants: makeVariants(
        'MSH001',
        ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
        [
          { name: 'Warm Ivory', hex: '#F3EFE6', code: 'IVR' },
          { name: 'Terracotta', hex: '#C66A43', code: 'TER' },
          { name: 'Indigo Check', hex: '#283B52', code: 'IND' },
        ],
        12
      ),
      status: 'active',
      featured: true,
      newArrival: true,
      bestseller: true,
      rating: 4.8,
      reviewCount: 24,
      createdAt: daysAgoIso(20),
      updatedAt: now,
    },
    {
      id: 'prod-2',
      name: 'Heritage Indigo Check Cotton Shirt',
      nameTa: 'இண்டிகோ செக்ஸ் காட்டன் சட்டை',
      slug: 'heritage-indigo-check-cotton-shirt',
      description: 'Combed 100% cotton yarn-dyed check shirt with mother-of-pearl style buttons and reinforced collar stand.',
      category: 'men',
      subcategory: 'Casual Shirts',
      brand: 'VDV Classics',
      sku: 'VDV-MSH-002',
      images: ['/images/products/prod-2.jpg', '/images/products/prod-2-alt.jpg'],
      regularPrice: 1199,
      sellingPrice: 699,
      discountPercent: 42,
      variants: makeVariants(
        'MSH002',
        ['S', 'M', 'L', 'XL', 'XXL'],
        [
          { name: 'Indigo Check', hex: '#283B52', code: 'IND' },
          { name: 'Olive', hex: '#555E47', code: 'OLV' },
        ],
        10
      ),
      status: 'active',
      featured: true,
      newArrival: false,
      bestseller: true,
      offerTag: 'Eligible for Opening Offer',
      rating: 4.7,
      reviewCount: 18,
      createdAt: daysAgoIso(28),
      updatedAt: now,
    },
    {
      id: 'prod-3',
      name: 'Crisp Oxford Formal White Shirt',
      nameTa: 'வெள்ளை ஆக்ஸ்போர்ட் பார்மல் சட்டை',
      slug: 'crisp-oxford-formal-white-shirt',
      description: 'Easy-care textured Oxford dress shirt engineered to hold its crisp collar from morning office meetings to evening gatherings.',
      category: 'men',
      subcategory: 'Formal Shirts',
      brand: 'VADIVASAL Studio',
      sku: 'VDV-MSH-003',
      images: ['/images/products/prod-3.jpg', '/images/products/prod-3-alt.jpg'],
      regularPrice: 1399,
      sellingPrice: 799,
      discountPercent: 43,
      variants: makeVariants(
        'MSH003',
        ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
        [
          { name: 'Pure Ivory', hex: '#FAF8F5', code: 'WHT' },
          { name: 'Charcoal', hex: '#2C2C2C', code: 'CHR' },
        ],
        14
      ),
      status: 'active',
      featured: true,
      newArrival: true,
      bestseller: false,
      rating: 4.9,
      reviewCount: 31,
      createdAt: daysAgoIso(12),
      updatedAt: now,
    },
    {
      id: 'prod-4',
      name: 'Terracotta Textured Linen Shirt',
      nameTa: 'டெரகோட்டா லினன் சட்டை',
      slug: 'terracotta-textured-linen-shirt',
      description: 'Rich burnt-terracotta linen blend woven for natural drape and airflow. Ideal for festive casual wear.',
      category: 'men',
      subcategory: 'Casual Shirts',
      brand: 'VDV Classics',
      sku: 'VDV-MSH-004',
      images: ['/images/products/prod-4.jpg', '/images/products/prod-4-alt.jpg'],
      regularPrice: 1299,
      sellingPrice: 749,
      discountPercent: 42,
      variants: makeVariants(
        'MSH004',
        ['M', 'L', 'XL', 'XXL'],
        [
          { name: 'Burnt Terracotta', hex: '#A95C3F', code: 'TER' },
          { name: 'Sandstone', hex: '#C6B094', code: 'SND' },
        ],
        8
      ),
      status: 'active',
      featured: false,
      newArrival: true,
      bestseller: true,
      offerTag: 'Promo Campaign Item',
      offerCampaignId: 'cpn-open99',
      rating: 4.6,
      reviewCount: 15,
      createdAt: daysAgoIso(10),
      updatedAt: now,
    },
    {
      id: 'prod-5',
      name: 'Pique Knit Everyday Polo T-Shirt',
      nameTa: 'பிக் காட்டன் போலோ டி-ஷர்ட்',
      slug: 'pique-knit-everyday-polo-tshirt',
      description: 'Breathable 220 GSM cotton pique polo with structured flat-knit collar and clean tonal placket.',
      category: 'men',
      subcategory: 'Polo T-Shirts',
      brand: 'VDV Essentials',
      sku: 'VDV-MPL-005',
      images: ['/images/products/prod-5.jpg'],
      regularPrice: 899,
      sellingPrice: 499,
      discountPercent: 44,
      variants: makeVariants(
        'MPL005',
        ['S', 'M', 'L', 'XL', 'XXL'],
        [
          { name: 'Navy', hex: '#1E2A3A', code: 'NVY' },
          { name: 'Olive', hex: '#4B563E', code: 'OLV' },
          { name: 'Chalk White', hex: '#F2F0EC', code: 'WHT' },
        ],
        15
      ),
      status: 'active',
      featured: true,
      newArrival: false,
      bestseller: true,
      rating: 4.8,
      reviewCount: 29,
      createdAt: daysAgoIso(35),
      updatedAt: now,
    },
    {
      id: 'prod-6',
      name: 'Heavyweight Crew Neck Cotton Tee',
      nameTa: 'ஹெவிவெயிட் காட்டன் டி-ஷர்ட்',
      slug: 'heavyweight-crew-neck-cotton-tee',
      description: '240 GSM combed cotton crew-neck T-shirt designed to keep its neckline tight and drape relaxed wash after wash.',
      category: 'men',
      subcategory: 'T-Shirts',
      brand: 'VDV Essentials',
      sku: 'VDV-MTS-006',
      images: ['/images/products/prod-6-ivory-1.jpg', '/images/products/prod-6.jpg'],
      colorImages: {
        Ivory: [
          '/images/products/prod-6-ivory-1.jpg',
          '/images/products/prod-6-ivory-2.jpg',
          '/images/products/prod-6-ivory-3.jpg',
          '/images/products/prod-6.jpg',
          '/images/products/prod-6-ivory-5.jpg',
        ],
        'Heather Grey': [
          '/images/products/prod-6-grey-2.jpg',
          '/images/products/prod-6-grey-3.jpg',
          '/images/products/prod-6-grey-5.jpg',
        ],
        'Deep Navy': [
          '/images/products/prod-6-navy-1.jpg',
          '/images/products/prod-6-navy-2.jpg',
          '/images/products/prod-6-navy-3.jpg',
          '/images/products/prod-6-navy-4.jpg',
          '/images/products/prod-6-navy-5.jpg',
        ],
      },
      regularPrice: 699,
      sellingPrice: 399,
      discountPercent: 43,
      variants: makeVariants(
        'MTS006',
        ['S', 'M', 'L', 'XL', 'XXL'],
        [
          { name: 'Ivory', hex: '#F4F1EA', code: 'IVR' },
          { name: 'Heather Grey', hex: '#9A9EA3', code: 'GRY' },
          { name: 'Deep Navy', hex: '#1E2B40', code: 'NVY' },
        ],
        16
      ),
      status: 'active',
      featured: false,
      newArrival: true,
      bestseller: true,
      offerTag: 'Branded T-Shirt Offer',
      rating: 4.7,
      reviewCount: 41,
      createdAt: daysAgoIso(8),
      updatedAt: now,
    },
    {
      id: 'prod-7',
      name: 'Selvedge-Look Indigo Slim Jeans',
      nameTa: 'இண்டிகோ ஸ்லிம் ஜீன்ஸ்',
      slug: 'selvedge-indigo-slim-jeans',
      description: 'Comfort-stretch 12 oz dark indigo denim tailored with a clean tapered leg and antique copper rivets.',
      category: 'men',
      subcategory: 'Jeans',
      brand: 'VADIVASAL Denim',
      sku: 'VDV-MJN-007',
      images: ['/images/products/prod-7.jpg'],
      regularPrice: 1799,
      sellingPrice: 1099,
      discountPercent: 39,
      variants: makeVariants(
        'MJN007',
        ['30', '32', '34', '36', '38'],
        [
          { name: 'Dark Indigo', hex: '#1D2939', code: 'IND' },
          { name: 'Washed Slate', hex: '#4A5563', code: 'SLT' },
        ],
        9
      ),
      status: 'active',
      featured: true,
      newArrival: false,
      bestseller: true,
      rating: 4.8,
      reviewCount: 22,
      createdAt: daysAgoIso(40),
      updatedAt: now,
    },
    {
      id: 'prod-8',
      name: 'Olive Stretch Twill Chino Pants',
      nameTa: 'ஆலிவ் ட்வில் சினோ பேன்ட்',
      slug: 'olive-stretch-twill-chino-pants',
      description: 'Versatile mid-rise casual trousers cut in soft-washed cotton twill with subtle elastane for effortless movement.',
      category: 'men',
      subcategory: 'Casual Pants',
      brand: 'VADIVASAL Studio',
      sku: 'VDV-MCP-008',
      images: ['/images/products/prod-8.jpg'],
      regularPrice: 1599,
      sellingPrice: 949,
      discountPercent: 41,
      variants: makeVariants(
        'MCP008',
        ['30', '32', '34', '36', '38'],
        [
          { name: 'Olive Green', hex: '#5D664B', code: 'OLV' },
          { name: 'Charcoal', hex: '#2B2B2E', code: 'CHR' },
          { name: 'Khaki', hex: '#B9A383', code: 'KHK' },
        ],
        10
      ),
      status: 'active',
      featured: false,
      newArrival: true,
      bestseller: false,
      rating: 4.6,
      reviewCount: 14,
      createdAt: daysAgoIso(15),
      updatedAt: now,
    },
    {
      id: 'prod-9',
      name: 'Pleated Charcoal Formal Trousers',
      nameTa: 'சார்ம்கோல் பார்மல் பேன்ட்',
      slug: 'pleated-charcoal-formal-trousers',
      description: 'Refined single-pleat wool-feel poly-viscose trousers tailored for clean drape from desk to dinner.',
      category: 'men',
      subcategory: 'Formal Pants',
      brand: 'VADIVASAL Studio',
      sku: 'VDV-MFP-009',
      images: ['/images/products/prod-9.jpg'],
      regularPrice: 1699,
      sellingPrice: 999,
      discountPercent: 41,
      variants: makeVariants(
        'MFP009',
        ['30', '32', '34', '36', '38'],
        [
          { name: 'Charcoal', hex: '#2A2A2D', code: 'CHR' },
          { name: 'Deep Navy', hex: '#1E2738', code: 'NVY' },
        ],
        8
      ),
      status: 'active',
      featured: false,
      newArrival: false,
      bestseller: true,
      rating: 4.9,
      reviewCount: 19,
      createdAt: daysAgoIso(30),
      updatedAt: now,
    },
    {
      id: 'prod-10',
      name: 'Boys Washed Denim Overshirt Set',
      nameTa: 'சிறுவர்கள் டெனிம் சட்டை',
      slug: 'boys-washed-denim-overshirt',
      description: 'Soft pre-washed cotton denim shirt for boys, designed for layering over crisp white tees with easy-roll cuffs.',
      category: 'kids',
      subcategory: "Boys' Clothing",
      brand: 'VDV Junior',
      sku: 'VDV-KBY-010',
      images: ['/images/products/prod-10.jpg'],
      regularPrice: 899,
      sellingPrice: 549,
      discountPercent: 39,
      variants: makeVariants(
        'KBY010',
        ['2-3Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y'],
        [
          { name: 'Mid Denim', hex: '#385C85', code: 'DNM' },
          { name: 'Khaki', hex: '#B9A383', code: 'KHK' },
        ],
        10
      ),
      status: 'active',
      featured: true,
      newArrival: true,
      bestseller: true,
      rating: 4.9,
      reviewCount: 21,
      createdAt: daysAgoIso(14),
      updatedAt: now,
    },
    {
      id: 'prod-11',
      name: 'Girls Floral Cotton Festive Dress',
      nameTa: 'சிறுமிகள் காட்டன் பண்டிகை ஆடை',
      slug: 'girls-floral-cotton-festive-dress',
      description: 'Airy cotton dress with subtle ruffle shoulders, soft inner lining, and delicate floral block-inspired print.',
      category: 'kids',
      subcategory: "Girls' Clothing",
      brand: 'VDV Junior',
      sku: 'VDV-KGR-011',
      images: ['/images/products/prod-11.jpg'],
      regularPrice: 1099,
      sellingPrice: 649,
      discountPercent: 41,
      variants: makeVariants(
        'KGR011',
        ['2-3Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y'],
        [
          { name: 'Blush Cream', hex: '#ECCFC8', code: 'BLS' },
          { name: 'Warm Ivory', hex: '#F4EFE7', code: 'IVR' },
        ],
        9
      ),
      status: 'active',
      featured: true,
      newArrival: true,
      bestseller: false,
      rating: 4.8,
      reviewCount: 17,
      createdAt: daysAgoIso(9),
      updatedAt: now,
    },
    {
      id: 'prod-12',
      name: "Kids' Cotton Chino Twill Shorts",
      nameTa: 'குழந்தைகள் காட்டன் ஷார்ட்ஸ்',
      slug: 'kids-cotton-chino-twill-shorts',
      description: 'Play-ready soft cotton twill shorts with comfortable elastic back waist and deep side pockets.',
      category: 'kids',
      subcategory: "Kids' Shorts",
      brand: 'VDV Junior',
      sku: 'VDV-KSH-012',
      images: ['/images/products/prod-12.jpg'],
      regularPrice: 599,
      sellingPrice: 349,
      discountPercent: 42,
      variants: makeVariants(
        'KSH012',
        ['2-3Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y'],
        [
          { name: 'Khaki Sand', hex: '#BFA782', code: 'KHK' },
          { name: 'Olive', hex: '#5A634A', code: 'OLV' },
        ],
        12
      ),
      status: 'active',
      featured: false,
      newArrival: false,
      bestseller: true,
      rating: 4.7,
      reviewCount: 16,
      createdAt: daysAgoIso(25),
      updatedAt: now,
    },
    {
      id: 'prod-13',
      name: "Kids' Everyday Combed Cotton Tee",
      nameTa: 'குழந்தைகள் காட்டன் டி-ஷர்ட்',
      slug: 'kids-everyday-combed-cotton-tee',
      description: 'Tagless ultra-soft combed cotton T-shirt designed for school weekends, sports, and everyday wear.',
      category: 'kids',
      subcategory: "Kids' T-Shirts",
      brand: 'VDV Junior',
      sku: 'VDV-KTS-013',
      images: ['/images/products/prod-13.jpg'],
      regularPrice: 449,
      sellingPrice: 249,
      discountPercent: 45,
      variants: makeVariants(
        'KTS013',
        ['2-3Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y'],
        [
          { name: 'Chalk White', hex: '#F4F2ED', code: 'WHT' },
          { name: 'Soft Indigo', hex: '#39557A', code: 'IND' },
        ],
        4
      ),
      status: 'active',
      featured: false,
      newArrival: true,
      bestseller: true,
      rating: 4.8,
      reviewCount: 20,
      createdAt: daysAgoIso(6),
      updatedAt: now,
    },
    {
      id: 'prod-14',
      name: 'Handcrafted Tan Leather Chappals',
      nameTa: 'கைவினை டான் லெதர் செருப்பு',
      slug: 'handcrafted-tan-leather-chappals',
      description: 'Signature Shoe Mart kolhapuri-inspired tan leather slip-on chappals featuring braided straps and cushioned footbed.',
      category: 'footwear',
      subcategory: 'Chappals',
      brand: 'VADIVASAL Shoe Mart',
      sku: 'VDV-FCH-014',
      images: ['/images/products/prod-14.jpg'],
      regularPrice: 1299,
      sellingPrice: 749,
      discountPercent: 42,
      variants: makeVariants(
        'FCH014',
        ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
        [
          { name: 'Saddle Tan', hex: '#A86432', code: 'TAN' },
          { name: 'Espresso', hex: '#4A2F22', code: 'ESP' },
        ],
        10
      ),
      status: 'active',
      featured: true,
      newArrival: true,
      bestseller: true,
      rating: 4.9,
      reviewCount: 33,
      createdAt: daysAgoIso(18),
      updatedAt: now,
    },
    {
      id: 'prod-15',
      name: 'Minimalist Suede-Trim Court Sneakers',
      nameTa: 'வெள்ளை கேஷுவல் ஸ்னீக்கர்ஸ்',
      slug: 'minimalist-suede-trim-court-sneakers',
      description: 'Clean white leather-look court sneakers accented with warm stone suede panels and stitched rubber cup sole.',
      category: 'footwear',
      subcategory: 'Casual Shoes',
      brand: 'VADIVASAL Shoe Mart',
      sku: 'VDV-FCS-015',
      images: ['/images/products/prod-15.jpg'],
      regularPrice: 1999,
      sellingPrice: 1299,
      discountPercent: 35,
      variants: makeVariants(
        'FCS015',
        ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'],
        [
          { name: 'Ivory & Suede', hex: '#E9E6E0', code: 'IVR' },
        ],
        9
      ),
      status: 'active',
      featured: true,
      newArrival: true,
      bestseller: true,
      rating: 4.8,
      reviewCount: 27,
      createdAt: daysAgoIso(11),
      updatedAt: now,
    },
    {
      id: 'prod-16',
      name: 'Carbon Knit Cushion Running Shoes',
      nameTa: 'ஸ்போர்ட்ஸ் ரன்னிங் ஷூஸ்',
      slug: 'carbon-knit-cushion-running-shoes',
      description: 'Breathable engineered-mesh sports shoes built on a responsive dual-density midsole for daily walks and gym sessions.',
      category: 'footwear',
      subcategory: 'Sports Shoes',
      brand: 'VADIVASAL Shoe Mart',
      sku: 'VDV-FSS-016',
      images: ['/images/products/prod-16.jpg'],
      regularPrice: 2299,
      sellingPrice: 1499,
      discountPercent: 35,
      variants: makeVariants(
        'FSS016',
        ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
        [
          { name: 'Charcoal Mesh', hex: '#2F3134', code: 'CHR' },
        ],
        8
      ),
      status: 'active',
      featured: true,
      newArrival: false,
      bestseller: true,
      rating: 4.7,
      reviewCount: 19,
      createdAt: daysAgoIso(22),
      updatedAt: now,
    },
    {
      id: 'prod-17',
      name: 'Cotton Twill Weekend Shorts',
      nameTa: 'வீக்கெண்ட் காட்டன் ஷார்ட்ஸ்',
      slug: 'cotton-twill-weekend-shorts',
      description: 'Relaxed knee-length men’s cotton shorts built with deep pockets and soft garment wash for everyday comfort.',
      category: 'men',
      subcategory: 'Shorts',
      brand: 'VDV Classics',
      sku: 'VDV-MSH-017',
      images: ['/images/products/prod-17.jpg'],
      regularPrice: 899,
      sellingPrice: 549,
      discountPercent: 39,
      variants: makeVariants(
        'MSH017',
        ['S', 'M', 'L', 'XL', 'XXL'],
        [
          { name: 'Olive', hex: '#545F47', code: 'OLV' },
          { name: 'Navy', hex: '#212D40', code: 'NVY' },
        ],
        3
      ),
      status: 'active',
      featured: false,
      newArrival: false,
      bestseller: false,
      rating: 4.5,
      reviewCount: 9,
      createdAt: daysAgoIso(45),
      updatedAt: now,
    },
    {
      id: 'prod-18',
      name: 'Grand Opening Campaign Shirt',
      nameTa: 'திறப்பு விழா சிறப்பு சட்டை',
      slug: 'grand-opening-campaign-shirt',
      description: 'Selected cotton casual shirt included in VADIVASAL Kalayarkoil promotional offer campaigns (₹1, ₹49, ₹99). Eligibility terms apply and Instagram follow/tag conditions are verified manually before dispatch.',
      category: 'men',
      subcategory: 'Branded Clothing',
      brand: 'VADIVASAL Promo',
      sku: 'VDV-PRM-018',
      images: ['/images/products/prod-18.jpg', IMG_SHOP_POSTER],
      regularPrice: 699,
      sellingPrice: 99,
      discountPercent: 86,
      variants: makeVariants(
        'PRM018',
        ['M', 'L', 'XL', 'XXL'],
        [
          { name: 'Assorted Check', hex: '#2C4257', code: 'CHK' },
          { name: 'Terracotta', hex: '#C0663E', code: 'TER' },
        ],
        4
      ),
      status: 'active',
      featured: false,
      newArrival: true,
      bestseller: false,
      offerTag: '₹1 / ₹49 / ₹99 Campaign Eligible',
      offerCampaignId: 'cpn-open1',
      rating: 4.8,
      reviewCount: 12,
      createdAt: daysAgoIso(2),
      updatedAt: now,
    },
  ];

  const coupons: Coupon[] = [
    {
      id: 'cpn-open1',
      code: 'INSTA1',
      title: '₹1 Grand Opening Shirt Offer',
      titleTa: '₹1 திறப்பு விழா சட்டை சலுகை',
      description: 'Promotional shirt offer at ₹1 for customers who follow our Instagram page and tag 5 friends. Subject to manual verification and campaign stock.',
      type: 'special_price',
      value: 1,
      minPurchase: 0,
      scope: 'product',
      targetProductIds: ['prod-18', 'prod-2', 'prod-4'],
      requiresInstagramFollow: true,
      requiresInstagramTagCount: 5,
      terms: 'Requires Instagram follow & tagging 5 friends. Verified manually by store staff before dispatch. One promotional item per eligible customer; limited campaign stock.',
      startDate: daysAgoIso(2),
      endDate: daysAheadIso(30),
      usageLimit: 100,
      usedCount: 12,
      active: true,
      posterHighlightPrice: 1,
    },
    {
      id: 'cpn-open49',
      code: 'INSTA49',
      title: '₹49 Instagram Follow Offer',
      titleTa: '₹49 இன்ஸ்டாகிராம் ஃபாலோ சலுகை',
      description: 'Special ₹49 promotional shirt offer on following the store Instagram handle. Manually verified by store staff.',
      type: 'special_price',
      value: 49,
      minPurchase: 0,
      scope: 'product',
      targetProductIds: ['prod-18', 'prod-2', 'prod-4'],
      requiresInstagramFollow: true,
      requiresInstagramTagCount: 0,
      terms: 'Customer must submit their Instagram handle at checkout for manual staff verification. Valid while promotional stock lasts.',
      startDate: daysAgoIso(2),
      endDate: daysAheadIso(30),
      usageLimit: 200,
      usedCount: 28,
      active: true,
      posterHighlightPrice: 49,
    },
    {
      id: 'cpn-open99',
      code: 'OPEN99',
      title: '₹99 Opening Special Offer',
      titleTa: '₹99 சிறப்பு திறப்பு விழா விலை',
      description: 'Opening special flat ₹99 offer on selected casual shirts during campaign dates.',
      type: 'special_price',
      value: 99,
      minPurchase: 0,
      scope: 'product',
      targetProductIds: ['prod-18', 'prod-2', 'prod-4'],
      requiresInstagramFollow: false,
      requiresInstagramTagCount: 0,
      terms: 'Available on campaign-tagged shirt SKUs during active opening sale dates.',
      startDate: daysAgoIso(2),
      endDate: daysAheadIso(30),
      usageLimit: 300,
      usedCount: 44,
      active: true,
      posterHighlightPrice: 99,
    },
    {
      id: 'cpn-combo',
      code: 'VDV10',
      title: '10% Off Branded Shirt, Pant & Tee Orders',
      titleTa: '10% தள்ளுபடி சலுகை',
      description: 'Save 10% (up to ₹300) on orders of ₹1,499 or more across men’s wear, kids’ wear, and footwear.',
      type: 'percentage',
      value: 10,
      minPurchase: 1499,
      maxDiscount: 300,
      scope: 'all',
      targetSubcategories: [
        'Casual Shirts',
        'Formal Shirts',
        'Branded Clothing',
        'T-Shirts',
        'Polo T-Shirts',
        'Jeans',
        'Formal Pants',
        'Casual Pants',
        "Kids' Shirts",
        "Kids' T-Shirts",
        "Kids' Pants",
      ],
      requiresInstagramFollow: false,
      requiresInstagramTagCount: 0,
      terms: 'Minimum cart value ₹1,499. Cannot be stacked with other coupon codes.',
      startDate: daysAgoIso(10),
      endDate: daysAheadIso(60),
      usageLimit: 500,
      usedCount: 19,
      active: true,
    },
  ];

  const reviews: Review[] = [
    {
      id: 'rev-1',
      productId: 'prod-1',
      authorName: 'Karthikeyan R. (Demo)',
      rating: 5,
      title: 'Clean linen feel for Kalayarkoil heat',
      comment: 'Picked up the warm ivory shirt in size L. Fabric breathes really well and the collar sits neatly even after washing.',
      verifiedPurchase: false,
      isDemoContent: true,
      createdAt: daysAgoIso(7),
    },
    {
      id: 'rev-2',
      productId: 'prod-14',
      authorName: 'Senthil Kumar (Demo)',
      rating: 5,
      title: 'Sturdy straps and soft sole',
      comment: 'Visited Shoe Mart and ordered the tan chappals. Comfortable right out of the box with zero breaking-in discomfort.',
      verifiedPurchase: false,
      isDemoContent: true,
      createdAt: daysAgoIso(5),
    },
    {
      id: 'rev-3',
      productId: 'prod-10',
      authorName: 'Meenakshi S. (Demo)',
      rating: 5,
      title: 'Great stitching on kids denim shirt',
      comment: 'Soft denim that does not feel stiff on my 6-year-old. True to age-size chart.',
      verifiedPurchase: false,
      isDemoContent: true,
      createdAt: daysAgoIso(4),
    },
  ];

  const demoOrders: Order[] = [
    {
      id: 'ord-demo-1001',
      orderNumber: 'VDV-2026-1001',
      userId: 'usr-demo-1',
      customerName: 'Aravind Natarajan',
      customerEmail: 'aravind.demo@example.com',
      customerMobile: '9876543210',
      items: [
        {
          productId: 'prod-1',
          variantId: 'msh001-ivr-l',
          name: 'Ivory Coastal Linen Casual Shirt',
          brand: 'VADIVASAL Studio',
          image: IMG_HERO,
          sku: 'MSH001-IVR-L',
          size: 'L',
          color: 'Warm Ivory',
          quantity: 1,
          unitPrice: 899,
          regularPrice: 1499,
          lineTotal: 899,
        },
        {
          productId: 'prod-7',
          variantId: 'mjn007-ind-32',
          name: 'Selvedge-Look Indigo Slim Jeans',
          brand: 'VADIVASAL Denim',
          image: IMG_DENIM,
          sku: 'MJN007-IND-32',
          size: '32',
          color: 'Dark Indigo',
          quantity: 1,
          unitPrice: 1099,
          regularPrice: 1799,
          lineTotal: 1099,
        },
      ],
      shippingAddress: {
        fullName: 'Aravind Natarajan',
        mobile: '9876543210',
        email: 'aravind.demo@example.com',
        houseNo: '14',
        street: 'Main Bazaar Road',
        area: 'Kalayarkoil',
        city: 'Sivaganga',
        state: 'Tamil Nadu',
        pincode: '630551',
      },
      deliveryMethod: 'local',
      subtotal: 1998,
      discountAmount: 200,
      couponCode: 'VDV10',
      shippingCharge: 0,
      taxAmount: 0,
      totalAmount: 1798,
      paymentMethod: 'razorpay_test',
      paymentStatus: 'paid',
      razorpayOrderId: 'order_test_demo1001',
      razorpayPaymentId: 'pay_test_demo1001',
      orderStatus: 'Delivered',
      trackingNumber: 'VDVLOC1001',
      estimatedDelivery: 'Same-day / Next-day local delivery',
      statusHistory: [
        { status: 'Pending Payment', note: 'Order created', updatedBy: 'system', timestamp: daysAgoIso(5) },
        { status: 'Confirmed', note: 'Test payment verified', updatedBy: 'razorpay_webhook', timestamp: daysAgoIso(5) },
        { status: 'Packed', note: 'Packed at Kalayarkoil store', updatedBy: 'admin', timestamp: daysAgoIso(4) },
        { status: 'Delivered', note: 'Handed over locally', updatedBy: 'admin', timestamp: daysAgoIso(3) },
      ],
      createdAt: daysAgoIso(5),
      updatedAt: daysAgoIso(3),
    },
    {
      id: 'ord-demo-1002',
      orderNumber: 'VDV-2026-1002',
      userId: 'usr-demo-2',
      customerName: 'Prakash Velu',
      customerEmail: 'prakash.demo@example.com',
      customerMobile: '9876543211',
      items: [
        {
          productId: 'prod-15',
          variantId: 'fcs015-ivr-uk8',
          name: 'Minimalist Suede-Trim Court Sneakers',
          brand: 'VADIVASAL Shoe Mart',
          image: IMG_CAT_FOOTWEAR,
          sku: 'FCS015-IVR-UK 8',
          size: 'UK 8',
          color: 'Ivory & Suede',
          quantity: 1,
          unitPrice: 1299,
          regularPrice: 1999,
          lineTotal: 1299,
        },
      ],
      shippingAddress: {
        fullName: 'Prakash Velu',
        mobile: '9876543211',
        email: 'prakash.demo@example.com',
        houseNo: '7',
        street: 'Bus Stand Road',
        area: 'Kalayarkoil',
        city: 'Sivaganga',
        state: 'Tamil Nadu',
        pincode: '630551',
      },
      deliveryMethod: 'standard',
      subtotal: 1299,
      discountAmount: 0,
      shippingCharge: 79,
      taxAmount: 0,
      totalAmount: 1378,
      paymentMethod: 'razorpay_test',
      paymentStatus: 'paid',
      razorpayOrderId: 'order_test_demo1002',
      razorpayPaymentId: 'pay_test_demo1002',
      orderStatus: 'Shipped',
      trackingNumber: 'VDVSHIP1002',
      estimatedDelivery: '2–4 business days',
      statusHistory: [
        { status: 'Pending Payment', note: 'Order created', updatedBy: 'system', timestamp: daysAgoIso(2) },
        { status: 'Confirmed', note: 'Test payment verified', updatedBy: 'razorpay_verify', timestamp: daysAgoIso(2) },
        { status: 'Shipped', note: 'Dispatched via local courier', updatedBy: 'admin', timestamp: daysAgoIso(1) },
      ],
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'ord-demo-1003',
      orderNumber: 'VDV-2026-1003',
      userId: 'usr-demo-3',
      customerName: 'Divya Murugan',
      customerEmail: 'divya.demo@example.com',
      customerMobile: '9876543212',
      items: [
        {
          productId: 'prod-11',
          variantId: 'kgr011-bls-5-6y',
          name: 'Girls Floral Cotton Festive Dress',
          brand: 'VDV Junior',
          image: IMG_CAT_KIDS,
          sku: 'KGR011-BLS-5-6Y',
          size: '5-6Y',
          color: 'Blush Cream',
          quantity: 2,
          unitPrice: 649,
          regularPrice: 1099,
          lineTotal: 1298,
        },
      ],
      shippingAddress: {
        fullName: 'Divya Murugan',
        mobile: '9876543212',
        email: 'divya.demo@example.com',
        houseNo: '22',
        street: 'Temple Street',
        area: 'Kalayarkoil',
        city: 'Sivaganga',
        state: 'Tamil Nadu',
        pincode: '630551',
      },
      deliveryMethod: 'local',
      subtotal: 1298,
      discountAmount: 0,
      shippingCharge: 49,
      taxAmount: 0,
      totalAmount: 1347,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      orderStatus: 'Confirmed',
      estimatedDelivery: 'Same-day / Next-day local delivery',
      statusHistory: [
        { status: 'Confirmed', note: 'COD order placed', updatedBy: 'system', timestamp: daysAgoIso(1) },
      ],
      createdAt: daysAgoIso(1),
      updatedAt: daysAgoIso(1),
    },
  ];

  const demoPayments: PaymentRecord[] = [
    {
      id: 'pay-rec-1001',
      orderId: 'ord-demo-1001',
      orderNumber: 'VDV-2026-1001',
      userId: 'usr-demo-1',
      customerName: 'Aravind Natarajan',
      amount: 1798,
      currency: 'INR',
      method: 'razorpay_test',
      mode: 'demo_test_simulation',
      razorpayOrderId: 'order_test_demo1001',
      razorpayPaymentId: 'pay_test_demo1001',
      signatureVerified: true,
      status: 'paid',
      refundStatus: 'none',
      createdAt: daysAgoIso(5),
      updatedAt: daysAgoIso(5),
    },
    {
      id: 'pay-rec-1002',
      orderId: 'ord-demo-1002',
      orderNumber: 'VDV-2026-1002',
      userId: 'usr-demo-2',
      customerName: 'Prakash Velu',
      amount: 1378,
      currency: 'INR',
      method: 'razorpay_test',
      mode: 'demo_test_simulation',
      razorpayOrderId: 'order_test_demo1002',
      razorpayPaymentId: 'pay_test_demo1002',
      signatureVerified: true,
      status: 'paid',
      refundStatus: 'none',
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(2),
    },
  ];

  const storeSettings: StoreSettings = {
    storeName: 'VADIVASAL',
    storeNameTa: 'வாடிவாசல்',
    tagline: "Men's & Kids Wear · Shoe Mart",
    taglineTa: 'மென்ஸ் & கிட்ஸ் வேர் · ஷூ மார்ட்',
    logoText: 'VADIVASAL',
    phones: ['8428105104', '9787635949'],
    whatsappNumber: '8428105104',
    email: '',
    address: 'Near Bus Stand, Kalayarkoil, Sivaganga District, Tamil Nadu 630551',
    town: 'Kalayarkoil',
    townTa: 'காளையார்கோவில்',
    instagramHandle: 'VAADIVASAL GROUPS',
    instagramUrl: '',
    openingHours: '9:30 AM – 9:30 PM',
    announcementBar: 'Opening Offers: ₹1, ₹49 & ₹99 campaign shirts — terms & manual Instagram verification apply · Free shipping over ₹1,499',
    announcementBarTa: 'திறப்பு விழா சலுகைகள்: ₹1, ₹49 & ₹99 சட்டை சலுகை — விதிமுறைகளுக்கு உட்பட்டது · ₹1,499 மேல் இலவச டெலிவரி',
    announcementActive: true,
    currency: 'INR',
    currencySymbol: '₹',
    taxPercent: 0,
    standardShippingCharge: 79,
    localDeliveryCharge: 49,
    freeShippingThreshold: 1499,
    serviceablePincodes: ['630551', '630561', '630562', '630001', '630002', '625001', '625002', '600001'],
    estimatedDeliveryStandard: '2–5 business days across Tamil Nadu',
    estimatedDeliveryLocal: 'Same-day / Next-day local delivery in Kalayarkoil',
    codEnabled: true,
    pickupEnabled: true,
    returnPolicyDays: 7,
    returnPolicyText: 'Unused items with original tags may be exchanged or returned within 7 days of delivery at our Kalayarkoil store or via courier.',
    shippingPolicyText: 'Orders placed before 4 PM are processed the same business day. Local delivery covers serviceable PIN codes near Kalayarkoil; pan-Tamil Nadu shipping takes 2–5 business days.',
    privacyPolicyText: 'Customer contact details and order records are used solely for order fulfillment, support, and delivery updates. Passwords are encrypted server-side and payment card details are never stored.',
    termsText: 'Promotional ₹1, ₹49, and ₹99 campaigns are subject to active dates, limited stock, and manual Instagram eligibility verification by store staff. Demo payments operate in Online Payment Mode only.',
    demoModeBanner: 'Demo Store · Online Payment Mode Only — No Real Money Charged',
    lowStockThreshold: 5,
    maintenanceMode: false,
    seoTitle: "VADIVASAL — Men's Wear, Kids Wear & Shoe Mart · Kalayarkoil",
    seoDescription: "Shop menswear, kidswear, and footwear from VADIVASAL Kalayarkoil.",
    brandPrimaryColor: '#172B4D',
    brandAccentColor: '#356AE6',
    notifyNewOrderEmail: true,
    notifyLowStockAlert: true,
    notifySmsEnabled: true,
    whatsappEnabled: true,
    workingDaysNote: 'Monday – Sunday · 9:30 AM – 9:30 PM IST',
    contactIntro:
      'Have a question about sizing, delivery, returns, or an existing order? Reach our Kalayarkoil store support desk directly by phone, WhatsApp, or enquiry form.',
    shippingConfig: {
      availableLocations:
        'Kalayarkoil, Sivaganga District, Madurai, Karaikudi, Chennai, and serviceable PIN codes across Tamil Nadu. Store pickup is also available at our Kalayarkoil showroom.',
      orderProcessingTime: 'Orders placed before 4:00 PM IST are packed and dispatched the same business day.',
      expressAvailable: false,
      expressCharge: 149,
      estimatedDeliveryExpress: 'Standard & local pickup delivery active for serviceable PIN codes',
      restrictions:
        'Deliveries currently cover listed serviceable PIN codes. Bulk wholesale orders and promotional ₹1/₹49 items require staff verification before dispatch.',
      addressChangePolicy:
        'Delivery address changes can be requested through Customer Support before the order status reaches Packed/Shipped.',
      delayedShipmentInfo:
        'If your parcel exceeds the estimated delivery window, share your Order ID on Contact Us or call 8428105104 so our team can coordinate with the courier.',
    },
    returnsConfig: {
      eligibleProductsNote:
        'Men’s shirts, T-shirts, trousers, kids’ outfits, and regular-priced Shoe Mart footwear in unused, unworn condition.',
      nonReturnableProductsNote:
        'Promotional ₹1, ₹49, and ₹99 opening-campaign items, washed/worn garments, altered items, or items missing original brand tags and packaging are non-returnable unless damaged on arrival.',
      conditionsNote:
        'All original price tags, size labels, shoe boxes, and invoice must be intact with zero stains, perfume, or signs of wear.',
      howToInitiateNote:
        'Submit the Return Request form on this page using your Order ID and registered email/mobile, or request a return directly inside My Account → My Orders.',
      pickupProcessNote:
        'Once your request is approved by our store team, doorstep pickup is scheduled for serviceable PIN codes or you may drop off the item at our Kalayarkoil store.',
      inspectionNote:
        'Returned items undergo a quick quality inspection within 24–48 hours of receipt to verify unused condition and original tags.',
      refundExchangeProcedure:
        'Approved exchanges are dispatched once inspection completes; approved refunds are initiated back to your original payment source or store-verified settlement method.',
      damagedItemsNote:
        'If you received a damaged, defective, or wrong item, please attach clear product photos in the return form within 48 hours of delivery for priority replacement.',
      returnShippingChargeNote:
        'Returns for damaged/incorrect items carry zero return fee. Standard size/preference pickups follow our store return policy.',
    },
    aboutDetails: {
      intro:
        "VADIVASAL is Kalayarkoil's dedicated Men's Wear, Kids Wear, and Shoe Mart destination — built on honest pricing, dependable fabrics, and attentive local service.",
      beginning:
        'Born as a trusted neighbourhood apparel and footwear store in Kalayarkoil, Sivaganga District, VADIVASAL expanded online so families across Tamil Nadu can browse curated menswear, children’s outfits, and everyday footwear from anywhere.',
      vision:
        'To make well-tailored everyday fashion and reliable footwear effortlessly accessible from our hometown storefront to doorsteps across the region.',
      mission:
        'Deliver curated shirts, denim, kids’ wear, and Shoe Mart essentials with transparent pricing, real stock clarity, and responsive customer support.',
      values: [
        { title: 'Honest Quality', description: 'Every fabric weight, seam, and sole is checked at our store before dispatch.' },
        { title: 'Transparent Pricing', description: 'Clear INR prices and verified opening campaigns without hidden fees.' },
        { title: 'Local Trust', description: 'Real showroom accountability in Kalayarkoil with direct phone and WhatsApp support.' },
        { title: 'Customer Care', description: 'Dedicated assistance for sizing, tracking, exchanges, and returns.' },
      ],
      collectionsSummary:
        "Explore Men's Formal & Casual Shirts, Linen Essentials, Polos, Trousers & Jeans, Kids' Everyday Wear, and VADIVASAL Shoe Mart footwear.",
      commitment:
        'Every online order is backed by our in-store team — ensuring authentic products, careful packing, and clear communication from checkout to doorstep.',
    },
    socialLinks: {
      instagramHandle: 'VAADIVASAL GROUPS',
      instagramUrl: '',
      instagramEnabled: true,
      whatsappEnabled: true,
      facebookUrl: '',
      youtubeUrl: '',
    },
    faqs: [
      // 1. Orders & Purchases (6)
      {
        id: 'faq-op-1',
        category: 'Orders & Purchases',
        question: 'How can I place an order?',
        answer:
          'Browse our collection, select your preferred product, size, and colour, click Add to Bag, open your Shopping Bag, sign in to your VADIVASAL account, confirm your saved delivery address, and proceed to checkout.',
        displayOrder: 1,
        published: true,
      },
      {
        id: 'faq-op-2',
        category: 'Orders & Purchases',
        question: 'Do I need an account to place an order?',
        answer:
          'Yes. Creating or signing in to a VADIVASAL account keeps your shopping bag synced, saves your verified delivery address, and lets you view orders, returns, and receipts anytime.',
        displayOrder: 2,
        published: true,
      },
      {
        id: 'faq-op-3',
        category: 'Orders & Purchases',
        question: 'How can I check my order status?',
        answer:
          'Sign in to My Account → My Orders or visit our Order Tracking page (/track-order) with your Order ID and registered email address or mobile number.',
        displayOrder: 3,
        published: true,
      },
      {
        id: 'faq-op-4',
        category: 'Orders & Purchases',
        question: 'Can I modify or cancel my order after placing it?',
        answer:
          'Orders can be cancelled before dispatch from My Account → My Orders. To request a modification before packing, call customer support immediately on {phones} with your Order ID.',
        displayOrder: 4,
        published: true,
      },
      {
        id: 'faq-op-5',
        category: 'Orders & Purchases',
        question: 'Will I receive an order confirmation?',
        answer:
          'Yes. Once checkout completes, your Order ID and invoice summary are shown immediately and recorded inside My Account → My Orders.',
        displayOrder: 5,
        published: true,
      },
      {
        id: 'faq-op-6',
        category: 'Orders & Purchases',
        question: 'Can I order multiple products together?',
        answer:
          "Yes. You can add multiple items across Men's Wear, Kids' Wear, and Footwear into a single Shopping Bag and check out together.",
        displayOrder: 6,
        published: true,
      },

      // 2. Payments (6)
      {
        id: 'faq-pay-1',
        category: 'Payments',
        question: 'What payment methods are accepted?',
        answer:
          'We support Online Payment Mode (UPI, debit/credit cards, net banking, and wallets). {codSummary}',
        displayOrder: 7,
        published: true,
      },
      {
        id: 'faq-pay-2',
        category: 'Payments',
        question: 'Is Cash on Delivery (COD) available?',
        answer: '{codSummary}',
        displayOrder: 8,
        published: true,
      },
      {
        id: 'faq-pay-3',
        category: 'Payments',
        question: 'Are online payments secure?',
        answer:
          'Yes. Online payments run through gateway tokenization and server-side signature verification. VADIVASAL never stores raw card numbers, CVV codes, or UPI PINs.',
        displayOrder: 9,
        published: true,
      },
      {
        id: 'faq-pay-4',
        category: 'Payments',
        question: 'What should I do if my payment fails?',
        answer:
          'Check Payment History in My Account first before retrying to avoid duplicate charges. If an amount was debited on a failed order, banks typically auto-reverse it within 5–7 business days; contact {phones} with your Order ID if help is needed.',
        displayOrder: 10,
        published: true,
      },
      {
        id: 'faq-pay-5',
        category: 'Payments',
        question: 'Will I receive a payment confirmation?',
        answer:
          'Yes. Verified transactions display your Transaction ID, payment status, and downloadable receipt right inside My Account → Payment History.',
        displayOrder: 11,
        published: true,
      },
      {
        id: 'faq-pay-6',
        category: 'Payments',
        question: 'Can I get a refund if I am charged twice?',
        answer:
          'Yes. Please contact Customer Support on {phones} or via /contact with your Order ID and payment reference so our team can verify and process a refund for any duplicate capture.',
        displayOrder: 12,
        published: true,
      },

      // 3. Shipping & Delivery (6)
      {
        id: 'faq-ship-1',
        category: 'Shipping & Delivery',
        question: 'Where do you deliver?',
        answer:
          '{availableLocations} You can verify your 6-digit PIN code anytime on the Shipping Information page (/shipping).',
        displayOrder: 13,
        published: true,
      },
      {
        id: 'faq-ship-2',
        category: 'Shipping & Delivery',
        question: 'How much are the shipping charges?',
        answer:
          'Local delivery is ₹{localDeliveryCharge} and standard shipping is ₹{standardShippingCharge}. Orders of ₹{freeShippingThreshold} or more qualify for complimentary shipping automatically.',
        displayOrder: 14,
        published: true,
      },
      {
        id: 'faq-ship-3',
        category: 'Shipping & Delivery',
        question: 'How long will delivery take?',
        answer:
          'Local delivery: {estimatedDeliveryLocal}. Standard shipping: {estimatedDeliveryStandard}. Processing details can be viewed on /shipping.',
        displayOrder: 15,
        published: true,
      },
      {
        id: 'faq-ship-4',
        category: 'Shipping & Delivery',
        question: 'How can I track my order?',
        answer:
          'Open /track-order or My Account → My Orders and verify using your Order ID and registered email or mobile number to see live order status and courier updates when dispatched.',
        displayOrder: 16,
        published: true,
      },
      {
        id: 'faq-ship-5',
        category: 'Shipping & Delivery',
        question: 'What happens if my order is delayed?',
        answer: '{delayedShipmentInfo}',
        displayOrder: 17,
        published: true,
      },
      {
        id: 'faq-ship-6',
        category: 'Shipping & Delivery',
        question: 'Can I change my delivery address after ordering?',
        answer: '{addressChangePolicy}',
        displayOrder: 18,
        published: true,
      },

      // 4. Returns & Refunds (6)
      {
        id: 'faq-rr-1',
        category: 'Returns & Refunds',
        question: 'What is your return policy?',
        answer:
          'Our store return window is {returnPolicyDays} days from delivery. {returnPolicyText}',
        displayOrder: 19,
        published: true,
      },
      {
        id: 'faq-rr-2',
        category: 'Returns & Refunds',
        question: 'How do I request a return?',
        answer:
          'Visit /returns and verify your Order ID + registered email or phone, select the delivered product, choose a reason (with optional photos), and submit — or request from My Account → My Orders.',
        displayOrder: 20,
        published: true,
      },
      {
        id: 'faq-rr-3',
        category: 'Returns & Refunds',
        question: 'Can I exchange a product?',
        answer:
          'Yes. Choose "Exchange Size / Item" in the return request form on /returns or My Orders, subject to the {returnPolicyDays}-day window and unused condition with original tags.',
        displayOrder: 21,
        published: true,
      },
      {
        id: 'faq-rr-4',
        category: 'Returns & Refunds',
        question: 'How long does a refund take?',
        answer:
          'After returned items pass quality inspection at our store, approved refunds are initiated promptly and typically reflect within 5–7 business days depending on your bank or UPI provider. See /refund-policy for full details.',
        displayOrder: 22,
        published: true,
      },
      {
        id: 'faq-rr-5',
        category: 'Returns & Refunds',
        question: 'What if I receive a damaged or incorrect product?',
        answer:
          'Please submit a return request on /returns within 48 hours of delivery with photos of the item, or call {phones} directly so our staff can arrange a priority replacement or refund.',
        displayOrder: 23,
        published: true,
      },
      {
        id: 'faq-rr-6',
        category: 'Returns & Refunds',
        question: 'Are shipping charges refundable?',
        answer:
          'Returns caused by damaged or incorrect shipments carry zero return fee. Standard shipping charge rules for preference returns follow our Refund Policy (/refund-policy); contact support on {phones} for order-specific clarification.',
        displayOrder: 24,
        published: true,
      },

      // 5. Products & Sizing (5)
      {
        id: 'faq-ps-1',
        category: 'Products & Sizing',
        question: 'How do I choose the correct size?',
        answer:
          'Check the available size options and fabric description on each product page. For personalized fit advice (chest, waist, or footwear length), contact our store team on {phones}.',
        displayOrder: 25,
        published: true,
      },
      {
        id: 'faq-ps-2',
        category: 'Products & Sizing',
        question: 'Are the product images accurate?',
        answer:
          'Yes. We photograph and present each apparel and footwear style accurately; minor shade differences may appear due to lighting or screen calibration.',
        displayOrder: 26,
        published: true,
      },
      {
        id: 'faq-ps-3',
        category: 'Products & Sizing',
        question: 'How can I check product availability?',
        answer:
          'Select a product to view real-time stock per size and colour variant directly synchronized with our inventory.',
        displayOrder: 27,
        published: true,
      },
      {
        id: 'faq-ps-4',
        category: 'Products & Sizing',
        question: 'Will sold-out products be restocked?',
        answer:
          'Popular core shirts, denim, and Shoe Mart styles are restocked periodically. Reach out via /contact with the product name or SKU to check upcoming stock arrival.',
        displayOrder: 28,
        published: true,
      },
      {
        id: 'faq-ps-5',
        category: 'Products & Sizing',
        question: 'How do I care for my clothing?',
        answer:
          'Follow the garment wash-care label sewn inside each piece — generally gentle cold wash with mild detergent, shade drying, and medium steam ironing for cotton and linen.',
        displayOrder: 29,
        published: true,
      },

      // 6. Account & Security (5)
      {
        id: 'faq-as-1',
        category: 'Account & Security',
        question: 'How do I create an account?',
        answer:
          'Visit /register, complete Step 1 (Personal Details) and Step 2 (Delivery Address), and click Create Account. Your address is saved as your default checkout address immediately.',
        displayOrder: 30,
        published: true,
      },
      {
        id: 'faq-as-2',
        category: 'Account & Security',
        question: 'How can I reset my password?',
        answer:
          'Use the "Forgot password" option on /login, or change your password anytime while signed in from My Account → Security & Password.',
        displayOrder: 31,
        published: true,
      },
      {
        id: 'faq-as-3',
        category: 'Account & Security',
        question: 'How do I update my profile details?',
        answer:
          'Sign in and open My Account → Personal Information to update your name, language preference, size preferences, email, or verified mobile number.',
        displayOrder: 32,
        published: true,
      },
      {
        id: 'faq-as-4',
        category: 'Account & Security',
        question: 'How can I save my delivery addresses?',
        answer:
          'Your registration address is saved automatically. You can add multiple addresses, edit them, or set a default address in My Account → My Addresses or during Checkout.',
        displayOrder: 33,
        published: true,
      },
      {
        id: 'faq-as-5',
        category: 'Account & Security',
        question: 'How do I delete my account?',
        answer:
          'You can permanently deactivate/delete your customer account from My Account → Security & Password, or send a verification request via /contact.',
        displayOrder: 34,
        published: true,
      },

      // 7. Contact & Support (4)
      {
        id: 'faq-cs-1',
        category: 'Contact & Support',
        question: 'How can I contact VADIVASAL?',
        answer:
          'Call us directly on {phones}, message via the Contact Us page (/contact), or use WhatsApp when enabled. {emailInfo}',
        displayOrder: 35,
        published: true,
      },
      {
        id: 'faq-cs-2',
        category: 'Contact & Support',
        question: 'What are your customer support hours?',
        answer:
          'Our Kalayarkoil customer support team is available during: {openingHours}.',
        displayOrder: 36,
        published: true,
      },
      {
        id: 'faq-cs-3',
        category: 'Contact & Support',
        question: 'How can I report an issue with my order?',
        answer:
          'Submit your Order ID on /contact or from My Account → Customer Support so our team can inspect and update the ticket status directly.',
        displayOrder: 37,
        published: true,
      },
      {
        id: 'faq-cs-4',
        category: 'Contact & Support',
        question: 'Can I contact you through Instagram?',
        answer:
          'Yes — connect with us on Instagram at @{instagramHandle} ({instagramUrlNote}) for campaign announcements, or use {phones} and /contact for faster order support.',
        displayOrder: 38,
        published: true,
      },
    ],
    cmsPages: {
      contact: {
        title: 'Contact Us',
        subtitle: 'Direct assistance from our Kalayarkoil showroom support team.',
        seoTitle: 'Contact Us · VADIVASAL',
        seoDescription: 'Contact VADIVASAL Kalayarkoil by phone, WhatsApp, or customer support enquiry form.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [],
      },
      shipping: {
        title: 'Shipping Information',
        subtitle: 'Clear delivery timelines, shipping charges, and dispatch coverage from Kalayarkoil.',
        seoTitle: 'Shipping Information · VADIVASAL',
        seoDescription: 'Check VADIVASAL delivery charges, free shipping threshold, and estimated timelines.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [],
      },
      returns: {
        title: 'Returns & Exchanges',
        subtitle: 'Hassle-free return window, eligibility guidelines, and return request tracking.',
        seoTitle: 'Returns & Exchanges · VADIVASAL',
        seoDescription: 'Request a return or exchange and view VADIVASAL return eligibility guidelines.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [],
      },
      'track-order': {
        title: 'Order Tracking',
        subtitle: 'Check live order status, courier updates, and verified shipment milestones.',
        seoTitle: 'Order Tracking · VADIVASAL',
        seoDescription: 'Track your VADIVASAL order using your Order ID and registered email or phone number.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [],
      },
      faqs: {
        title: 'Frequently Asked Questions',
        subtitle: 'Answers about orders, payments, shipping, returns, refunds, and campaign offers.',
        seoTitle: 'FAQs · VADIVASAL',
        seoDescription: 'Browse frequently asked questions about shopping at VADIVASAL.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [],
      },
      about: {
        title: 'Our Story',
        subtitle: "Men's Wear, Kids Wear & Shoe Mart crafted for everyday confidence in Kalayarkoil.",
        seoTitle: 'Our Story · VADIVASAL',
        seoDescription: 'Discover VADIVASAL Kalayarkoil — our beginning, values, collections, and commitment.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [],
      },
      'privacy-policy': {
        title: 'Privacy Policy',
        subtitle: 'How VADIVASAL collects, uses, and protects your personal, address, and order information.',
        seoTitle: 'Privacy Policy · VADIVASAL',
        seoDescription: 'Read how VADIVASAL handles customer accounts, addresses, and payment privacy.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [
          {
            heading: '1. Introduction',
            body: 'VADIVASAL ("we", "our", "us") operates from Kalayarkoil, Tamil Nadu. This Privacy Policy explains how we handle information when you browse our storefront, create an account, or place an order.',
          },
          {
            heading: '2. Information We Collect',
            body: 'We collect only the details necessary to operate your shopping account and fulfill orders safely.',
          },
          {
            heading: '3. Personal Information',
            body: 'Your full name, mobile number, and email address collected during registration, checkout, or contact enquiries.',
          },
          {
            heading: '4. Account Information',
            body: 'Account credentials, preferred language, saved size preferences, wishlist items, and support history. Passwords are stored using cryptographic hashing and never stored in plain text.',
          },
          {
            heading: '5. Delivery Address Information',
            body: 'House/door number, street, area, landmark, city/town, district, state, PIN code, and recipient contact details saved to deliver your orders accurately.',
          },
          {
            heading: '6. Payment Information',
            body: 'Payment method selection, gateway transaction references, and payment status. VADIVASAL does not collect, store, or process raw debit/credit card numbers, CVV codes, or UPI PINs.',
          },
          {
            heading: '7. Cookies and Session Technologies',
            body: 'Essential browser tokens and session storage are used strictly to keep you signed in, preserve your shopping bag, and remember your preferred language.',
          },
          {
            heading: '8. How We Use Customer Information',
            body: 'To process and deliver orders, verify promotional eligibility, provide customer support, prevent fraudulent activity, and send requested order status updates.',
          },
          {
            heading: '9. Sharing of Information',
            body: 'We never sell or rent customer data. Limited delivery details are shared solely with courier partners or payment gateway services required to complete your order.',
          },
          {
            heading: '10. Payment Gateway Security',
            body: 'Online payments execute through standard checkout tokenization and server-side signature verification. Secret payment credentials remain solely on the server.',
          },
          {
            heading: '11. Data Storage and Protection',
            body: 'Customer records are stored in access-controlled backend databases with authenticated route protection separating customer and administrative privileges.',
          },
          {
            heading: '12. Customer Rights',
            body: 'Signed-in customers can view, edit, or delete saved delivery addresses, update profile details, and review order/support records inside My Account.',
          },
          {
            heading: '13. Data Retention',
            body: 'Order invoices and transaction history are retained as needed for accounting, warranty/return handling, and customer service support.',
          },
          {
            heading: "14. Children's Privacy",
            body: "While we sell kids' apparel, customer accounts and purchases are intended for adults (18+) or with parental/guardian supervision.",
          },
          {
            heading: '15. Third-Party Links',
            body: 'External links such as WhatsApp or Instagram operate under their respective privacy policies.',
          },
          {
            heading: '16. Changes to Privacy Policy',
            body: 'Updates to this policy are published on this page with the revised Last Updated date shown above.',
          },
          {
            heading: '17. Contact Information',
            body: 'For privacy questions or account data requests, contact our Kalayarkoil store support desk on 8428105104 or via the Contact Us page.',
          },
        ],
      },
      'terms-and-conditions': {
        title: 'Terms & Conditions',
        subtitle: 'Terms governing use of the VADIVASAL website, purchases, offers, and store policies under Indian law.',
        seoTitle: 'Terms & Conditions · VADIVASAL',
        seoDescription: 'Review VADIVASAL website terms of use, order rules, pricing, and governing law.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [
          {
            heading: '1. Introduction',
            body: 'These Terms & Conditions govern your access to and purchases from VADIVASAL, Kalayarkoil, Sivaganga District, Tamil Nadu, India.',
          },
          {
            heading: '2. Acceptance of Terms',
            body: 'By accessing our website, registering an account, or placing an order, you agree to comply with these Terms & Conditions and related policies.',
          },
          {
            heading: '3. Eligibility to Use Website',
            body: 'Purchases may be made by individuals capable of entering into legally binding contracts under the Indian Contract Act, 1872.',
          },
          {
            heading: '4. User Account Responsibilities',
            body: 'You are responsible for providing accurate contact/delivery details and safeguarding your account login credentials.',
          },
          {
            heading: '5. Product Information',
            body: 'We strive for accurate product photography, sizing descriptions, and stock counts. Slight colour variation may occur due to lighting or screen calibration.',
          },
          {
            heading: '6. Pricing and Taxes',
            body: 'All product prices are displayed in Indian Rupees (₹). Applicable taxes (where configured) and shipping charges are transparently itemized prior to payment.',
          },
          {
            heading: '7. Orders and Confirmation',
            body: 'Order placement constitutes an offer to purchase subject to live stock availability, serviceable delivery verification, and payment confirmation. Opening-campaign coupons (INSTA1, INSTA49, OPEN99) are additionally subject to manual staff eligibility verification.',
          },
          {
            heading: '8. Payment Terms',
            body: 'Orders may be settled via supported Online Payment Mode or Cash on Delivery (where enabled). Unverified or failed online payments are not dispatched.',
          },
          {
            heading: '9. Shipping and Delivery',
            body: 'Dispatch and delivery estimates depend on destination PIN code and courier schedules as detailed on our Shipping Information page.',
          },
          {
            heading: '10. Returns and Exchanges',
            body: 'Eligible returns and exchanges follow the return window and inspection terms detailed on our Returns and Refund Policy pages.',
          },
          {
            heading: '11. Cancellations',
            body: 'Customers may cancel eligible orders before dispatch from My Orders. VADIVASAL reserves the right to cancel unverified promotional, duplicate, or out-of-stock orders with full refund where paid.',
          },
          {
            heading: '12. Intellectual Property',
            body: 'The VADIVASAL name, storefront design, campaign visuals, and product listings belong to VADIVASAL and may not be reproduced commercially without written permission.',
          },
          {
            heading: '13. Prohibited Activities',
            body: 'Automated scraping, fraudulent coupon abuse, impersonation, or interfering with platform security or payment validation is strictly prohibited.',
          },
          {
            heading: '14. Limitation of Liability',
            body: 'To the maximum extent permitted by applicable Indian law, VADIVASAL’s liability for any order claim is limited to the invoice value of the purchased product(s).',
          },
          {
            heading: '15. Third-Party Services',
            body: 'Courier logistics and online payment gateways are independent service providers subject to their service availability.',
          },
          {
            heading: '16. Changes to Terms',
            body: 'VADIVASAL may update these terms as operations evolve; published changes take effect immediately on posting.',
          },
          {
            heading: '17. Governing Law and Jurisdiction',
            body: 'These Terms & Conditions are governed by the laws of India, with jurisdiction in Sivaganga District / Madurai, Tamil Nadu.',
          },
          {
            heading: '18. Contact Information',
            body: 'Questions regarding these terms may be sent via Contact Us or by calling 8428105104 during store hours. Legal terms should be reviewed by business counsel before final commercial launch.',
          },
        ],
      },
      'refund-policy': {
        title: 'Refund Policy',
        subtitle: 'Clear guidelines on refund eligibility, approval, timelines, and payment method settlement.',
        seoTitle: 'Refund Policy · VADIVASAL',
        seoDescription: 'Learn about VADIVASAL refund timelines, UPI/card refunds, cancelled orders, and return conditions.',
        status: 'published',
        lastUpdated: now.slice(0, 10),
        sections: [
          {
            heading: '1. Introduction',
            body: 'This Refund Policy works alongside our Returns & Exchanges policy to explain how refunds are reviewed, approved, and credited for VADIVASAL purchases.',
          },
          {
            heading: '2. Refund Eligibility',
            body: 'Refunds apply to approved return requests within the configured return window, verified cancelled prepaid orders, or failed/duplicate online payment captures.',
          },
          {
            heading: '3. Refund Conditions',
            body: 'Returned products must pass quality inspection confirming unused condition, original brand tags, and complete packaging.',
          },
          {
            heading: '4. Refund Request Process',
            body: 'Initiate a return via /returns or inside My Account → My Orders using your Order ID and registered email/phone.',
          },
          {
            heading: '5. Refund Approval',
            body: 'Our store team reviews return eligibility and item inspection results before marking the return Approved for refund or exchange.',
          },
          {
            heading: '6. Refund Processing Timeline',
            body: 'Once approved following quality inspection (or pre-dispatch cancellation), refunds are initiated within 1–2 business days and generally credit within 5–7 business days depending on bank/payment rails.',
          },
          {
            heading: '7. Original Payment Method',
            body: 'Prepaid online orders are refunded directly back to the original source instrument used at checkout whenever supported by the payment gateway.',
          },
          {
            heading: '8. UPI Refunds',
            body: 'UPI refunds typically reflect in your linked bank account within 2–5 business days after initiation.',
          },
          {
            heading: '9. Card Refunds',
            body: 'Debit and credit card refunds generally reflect within 5–7 business days depending on your issuing bank’s settlement cycle.',
          },
          {
            heading: '10. Net Banking Refunds',
            body: 'Net banking refunds typically settle within 3–7 business days from initiation.',
          },
          {
            heading: '11. COD Refunds (If Applicable)',
            body: 'If an eligible Cash on Delivery order is approved for refund after pickup inspection, our staff coordinates verified UPI/bank transfer or store credit with the customer.',
          },
          {
            heading: '12. Partial Refunds',
            body: 'When a multi-item order has one returned or unavailable item, only the net paid amount for the affected item(s) is refunded (proportional coupon discounts adjusted).',
          },
          {
            heading: '13. Cancelled Orders',
            body: 'Prepaid orders cancelled prior to dispatch automatically qualify for a full refund back to the original payment method.',
          },
          {
            heading: '14. Failed Transactions',
            body: 'If an online payment is debited during a failed checkout attempt, your bank or payment gateway typically auto-reverses the hold within 5–7 business days. Contact us with your Order ID if assistance is needed.',
          },
          {
            heading: '15. Non-Refundable Products',
            body: 'Opening-campaign ₹1, ₹49, and ₹99 promotional shirts (unless defective/damaged on arrival) and items failing unused quality inspection are non-refundable.',
          },
          {
            heading: '16. Refund Status Tracking',
            body: 'Track real-time return pickup and refund settlement updates inside My Account → Payment History / Returns & Refunds or via Order Tracking (/track-order).',
          },
          {
            heading: '17. Contact Customer Support',
            body: 'For refund assistance, call 8428105104 or submit an enquiry on /contact with your Order ID.',
          },
        ],
      },
    },
    footerLinksEnabled: {
      contact: true,
      shipping: true,
      returns: true,
      'track-order': true,
      faqs: true,
      about: true,
      instagram: true,
      admin: true,
      'privacy-policy': true,
      'terms-and-conditions': true,
      'refund-policy': true,
    },
  };

  return {
    users: [],
    categories,
    products,
    carts: {},
    wishlists: {},
    addresses: [],
    orders: demoOrders,
    payments: demoPayments,
    coupons,
    reviews,
    inventoryTransactions: [
      {
        id: 'inv-1',
        productId: 'prod-1',
        productName: 'Ivory Coastal Linen Casual Shirt',
        variantId: 'msh001-ivr-l',
        sku: 'MSH001-IVR-L',
        size: 'L',
        color: 'Warm Ivory',
        change: -1,
        previousStock: 11,
        newStock: 10,
        reason: 'Demo order VDV-2026-1001',
        actor: 'system',
        createdAt: daysAgoIso(5),
      },
    ],
    returns: [],
    supportTickets: [],
    auditLogs: [],
    adminLoginHistory: [],
    readNotificationIds: [],
    webhookEvents: [],
    newsletter: [],
    storeSettings,
  };
}

let dbCache: DatabaseState | null = null;
let dbMtimeMs = 0;
let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let dbMode: 'mongodb' | 'json' = 'json';
let activeDbName = 'local_json';
let persistQueue: Promise<void> = Promise.resolve();

const ARRAY_COLLECTIONS = [
  'users',
  'categories',
  'products',
  'addresses',
  'orders',
  'payments',
  'returns',
  'supportTickets',
  'auditLogs',
  'adminLoginHistory',
  'coupons',
  'reviews',
  'inventoryTransactions',
  'webhookEvents',
  'newsletter',
] as const;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeState(parsed: Partial<DatabaseState>): DatabaseState {
  const seed = buildSeedState();
  return {
    users: Array.isArray(parsed.users) ? parsed.users : seed.users,
    categories: Array.isArray(parsed.categories) ? parsed.categories : seed.categories,
    products: Array.isArray(parsed.products) ? parsed.products : seed.products,
    carts: parsed.carts && typeof parsed.carts === 'object' ? parsed.carts : {},
    wishlists: parsed.wishlists && typeof parsed.wishlists === 'object' ? parsed.wishlists : {},
    addresses: Array.isArray(parsed.addresses) ? parsed.addresses : [],
    orders: Array.isArray(parsed.orders) ? parsed.orders : seed.orders,
    payments: Array.isArray(parsed.payments) ? parsed.payments : seed.payments,
    returns: Array.isArray(parsed.returns) ? parsed.returns : [],
    supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    adminLoginHistory: Array.isArray(parsed.adminLoginHistory) ? parsed.adminLoginHistory : [],
    readNotificationIds: Array.isArray(parsed.readNotificationIds) ? parsed.readNotificationIds : [],
    coupons: Array.isArray(parsed.coupons) ? parsed.coupons : seed.coupons,
    reviews: Array.isArray(parsed.reviews) ? parsed.reviews : seed.reviews,
    inventoryTransactions: Array.isArray(parsed.inventoryTransactions)
      ? parsed.inventoryTransactions
      : seed.inventoryTransactions,
    webhookEvents: Array.isArray(parsed.webhookEvents) ? parsed.webhookEvents : [],
    newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
    storeSettings: {
      ...seed.storeSettings,
      ...(parsed.storeSettings || {}),
      lowStockThreshold: parsed.storeSettings?.lowStockThreshold ?? seed.storeSettings.lowStockThreshold ?? 5,
      shippingConfig: {
        ...seed.storeSettings.shippingConfig!,
        ...(parsed.storeSettings?.shippingConfig || {}),
      },
      returnsConfig: {
        ...seed.storeSettings.returnsConfig!,
        ...(parsed.storeSettings?.returnsConfig || {}),
      },
      aboutDetails: {
        ...seed.storeSettings.aboutDetails!,
        ...(parsed.storeSettings?.aboutDetails || {}),
      },
      socialLinks: {
        ...seed.storeSettings.socialLinks!,
        ...(parsed.storeSettings?.socialLinks || {}),
      },
      faqs:
        Array.isArray(parsed.storeSettings?.faqs) &&
        parsed.storeSettings.faqs.some((f) => f.category === 'Orders & Purchases')
          ? parsed.storeSettings.faqs
          : seed.storeSettings.faqs,
      cmsPages: {
        ...seed.storeSettings.cmsPages!,
        ...(parsed.storeSettings?.cmsPages || {}),
      },
      footerLinksEnabled: {
        ...seed.storeSettings.footerLinksEnabled!,
        ...(parsed.storeSettings?.footerLinksEnabled || {}),
      },
    },
  };
}

function loadLocalJsonOrSeed(): DatabaseState {
  if (fs.existsSync(DB_FILE)) {
    try {
      const stat = fs.statSync(DB_FILE);
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      if (parsed && Array.isArray(parsed.products) && parsed.storeSettings) {
        dbMtimeMs = stat.mtimeMs;
        return normalizeState(parsed);
      }
    } catch {
      // fall through to seed
    }
  }
  return buildSeedState();
}

async function persistSnapshotToMongo(targetDb: Db, snapshot: DatabaseState): Promise<void> {
  await Promise.all(
    ARRAY_COLLECTIONS.map(async (colName) => {
      const col = targetDb.collection(colName);
      const docs = snapshot[colName] as unknown as Array<Record<string, unknown>>;
      await col.deleteMany({});
      if (docs.length > 0) {
        await col.insertMany(docs.map((d) => ({ ...d })));
      }
    })
  );

  await targetDb.collection('app_state').replaceOne(
    { _id: 'singleton' as unknown as never },
    {
      _id: 'singleton' as unknown as never,
      carts: snapshot.carts,
      wishlists: snapshot.wishlists,
      readNotificationIds: snapshot.readNotificationIds,
      storeSettings: snapshot.storeSettings,
      updatedAt: new Date().toISOString(),
    },
    { upsert: true }
  );
}

export async function initDb(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'vadivasal_production';

  if (uri) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 10_000,
      maxPoolSize: 10,
      minPoolSize: 1,
      maxIdleTimeMS: 60_000,
    });
    await client.connect();
    const db = client.db(dbName);
    await db.command({ ping: 1 });

    // Ensure scalable query indexes on core collections (non-blocking best effort)
    void Promise.all([
      db.collection('products').createIndex({ id: 1 }),
      db.collection('products').createIndex({ slug: 1 }),
      db.collection('products').createIndex({ category: 1, status: 1 }),
      db.collection('orders').createIndex({ orderNumber: 1 }),
      db.collection('orders').createIndex({ userId: 1, createdAt: -1 }),
      db.collection('users').createIndex({ email: 1 }),
      db.collection('reviews').createIndex({ productId: 1 }),
    ]).catch(() => {});

    mongoClient = client;
    mongoDb = db;
    dbMode = 'mongodb';
    activeDbName = dbName;

    const appDoc = (await db.collection('app_state').findOne({ _id: 'singleton' as unknown as never })) as
      | (Record<string, unknown> & {
          carts?: Record<string, CartItem[]>;
          wishlists?: Record<string, string[]>;
          readNotificationIds?: string[];
          storeSettings?: StoreSettings;
        })
      | null;
    const prodCount = await db.collection('products').countDocuments();

    if (appDoc?.storeSettings || prodCount > 0) {
      const entries = await Promise.all(
        ARRAY_COLLECTIONS.map(async (colName) => {
          const docs = await db.collection(colName).find({}, { projection: { _id: 0 } }).toArray();
          return [colName, docs] as const;
        })
      );
      const assembled: Partial<DatabaseState> = Object.fromEntries(entries);
      if (appDoc) {
        assembled.carts = appDoc.carts || {};
        assembled.wishlists = appDoc.wishlists || {};
        assembled.readNotificationIds = appDoc.readNotificationIds || [];
        assembled.storeSettings = appDoc.storeSettings;
      }
      dbCache = normalizeState(assembled);
    } else {
      dbCache = loadLocalJsonOrSeed();
      await persistSnapshotToMongo(db, dbCache);
    }

    console.log(`[db] Connected to MongoDB Atlas database "${dbName}"`);
    return;
  }

  dbMode = 'json';
  activeDbName = 'local_json';
  dbCache = loadLocalJsonOrSeed();
  saveDb();
  console.log('[db] Using local JSON store (data/vadivasal-store.json)');
}

export function getDbInfo() {
  return {
    dbMode,
    dbName: activeDbName,
    dbConnected: dbMode === 'mongodb' ? Boolean(mongoDb) : true,
  };
}

export async function flushDb(): Promise<void> {
  await persistQueue;
  if (mongoClient) {
    await mongoClient.close().catch(() => {});
    mongoClient = null;
    mongoDb = null;
  }
}

export function getDb(): DatabaseState {
  if (dbMode === 'mongodb' && dbCache) {
    return dbCache;
  }
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const stat = fs.statSync(DB_FILE);
      if (dbCache && stat.mtimeMs === dbMtimeMs) return dbCache;
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      if (parsed && Array.isArray(parsed.products) && parsed.storeSettings) {
        dbCache = normalizeState(parsed);
        dbMtimeMs = stat.mtimeMs;
        return dbCache;
      }
    } catch {
      if (dbCache) return dbCache;
    }
  }
  if (dbCache) return dbCache;
  dbCache = buildSeedState();
  saveDb();
  return dbCache;
}

export function saveDb(): void {
  if (!dbCache) return;
  if (dbMode === 'mongodb' && mongoDb) {
    const targetDb = mongoDb;
    const snapshot = JSON.parse(JSON.stringify(dbCache)) as DatabaseState;
    persistQueue = persistQueue
      .then(() => persistSnapshotToMongo(targetDb, snapshot))
      .catch((err) => {
        console.error('[db] Failed to persist to MongoDB:', err instanceof Error ? err.message : err);
      });
    return;
  }
  ensureDir();
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(dbCache, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  try {
    dbMtimeMs = fs.statSync(DB_FILE).mtimeMs;
  } catch {
    dbMtimeMs = Date.now();
  }
}

export function nextOrderNumber(db: DatabaseState): string {
  const year = new Date().getFullYear();
  const count = db.orders.length + 1001;
  return `VDV-${year}-${count}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}
