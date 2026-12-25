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
      images: ['/images/products/prod-6.jpg'],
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
      terms: 'Available on campaign-tagged shirt SKUs during active dates configured in Admin.',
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
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
    await client.connect();
    const db = client.db(dbName);
    await db.command({ ping: 1 });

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
