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
