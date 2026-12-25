import type { Product } from '../types';

const LEGACY_SHARED_IMAGES = new Set([
  '/src/assets/images/hero_menswear_editorial_1798215826790.jpg',
  '/src/assets/images/category_mens_wear_1798215826023.jpg',
  '/src/assets/images/category_kids_wear_1798215827404.jpg',
  '/src/assets/images/category_footwear_1798215826264.jpg',
  '/src/assets/images/product_shirt_showcase_1798215828393.jpg',
  '/src/assets/images/product_denim_trousers_1798215830405.jpg',
]);

const CURATED_PRODUCT_IMAGES: Record<string, string[]> = {
  'prod-1': ['/images/products/prod-1.jpg', '/src/assets/images/hero_menswear_editorial_1798215826790.jpg'],
  'prod-2': ['/images/products/prod-2.jpg', '/images/products/prod-2-alt.jpg'],
  'prod-3': ['/images/products/prod-3.jpg', '/images/products/prod-3-alt.jpg'],
  'prod-4': ['/images/products/prod-4.jpg', '/images/products/prod-4-alt.jpg'],
  'prod-5': ['/images/products/prod-5.jpg'],
  'prod-6': ['/images/products/prod-6.jpg'],
  'prod-7': ['/images/products/prod-7.jpg'],
  'prod-8': ['/images/products/prod-8.jpg'],
  'prod-9': ['/images/products/prod-9.jpg'],
  'prod-10': ['/images/products/prod-10.jpg'],
  'prod-11': ['/images/products/prod-11.jpg'],
  'prod-12': ['/images/products/prod-12.jpg'],
  'prod-13': ['/images/products/prod-13.jpg'],
  'prod-14': ['/images/products/prod-14.jpg'],
  'prod-15': ['/images/products/prod-15.jpg'],
  'prod-16': ['/images/products/prod-16.jpg'],
  'prod-17': ['/images/products/prod-17.jpg'],
  'prod-18': ['/images/products/prod-18.jpg', '/assets/aistudio/IMG_20261225_214322_4b1d75bb.jpg'],
};

/**
 * Resolves a product's studio image list. If the API still serves an un-restarted
 * legacy shared collage path for a seeded product, returns its bespoke studio photo
 * while preserving any custom images uploaded via Admin.
 */
export function resolveProductImages(product: Pick<Product, 'id' | 'images'>): string[] {
  const curated = CURATED_PRODUCT_IMAGES[product.id];
  if (curated && (!product.images?.length || LEGACY_SHARED_IMAGES.has(product.images[0]))) {
    return curated;
  }
  return product.images || [];
}
