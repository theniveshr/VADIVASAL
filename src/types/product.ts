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
