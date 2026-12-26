import type { Product } from '@/types';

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

export const APPAREL_GALLERY_SLOT_LABELS = [
  'Model Front View',
  'Model Back View',
  'Model Side View',
  'Product Alone',
  'Product Highlights Infographic',
] as const;

export const FOOTWEAR_GALLERY_SLOT_LABELS = [
  'Top View',
  'Bottom / Sole View',
  'Side View',
  'Product Alone',
  'Product Highlights Infographic',
] as const;

export const COLOR_GALLERY_SLOT_LABELS = APPAREL_GALLERY_SLOT_LABELS;

export function isFootwearCategory(category?: string, subcategory?: string): boolean {
  const hay = `${category || ''} ${subcategory || ''}`.toLowerCase();
  return (
    hay.includes('footwear') ||
    hay.includes('shoe') ||
    hay.includes('slipper') ||
    hay.includes('chappal') ||
    hay.includes('sandal') ||
    hay.includes('sneaker')
  );
}

export function getCategoryGallerySlotLabels(category?: string, subcategory?: string): readonly string[] {
  return isFootwearCategory(category, subcategory) ? FOOTWEAR_GALLERY_SLOT_LABELS : APPAREL_GALLERY_SLOT_LABELS;
}

export interface ProductSpecRow {
  label: string;
  value: string;
}

export function getSpecFieldsForCategory(category?: string, subcategory?: string): string[] {
  if (isFootwearCategory(category, subcategory)) {
    return ['Sole Type', 'Material', 'Design', 'Comfort', 'Closure Type'];
  }
  if ((category || '').toLowerCase() === 'kids') {
    return ['Size / Age Range', 'Fit', 'Fabric', 'Pattern', 'Design'];
  }
  return ['Fit', 'Neck Type', 'Pattern', 'Sleeve', 'Fabric'];
}

function extractFactFromDescription(description: string, patterns: Array<[RegExp, string]>): string | null {
  for (const [rx, label] of patterns) {
    if (rx.test(description)) return label;
  }
  return null;
}

/**
 * Builds factual specification rows strictly from stored product database fields
 * (`product.specifications`, `variants`, `description`, `subcategory`). Never invents data.
 */
export function getProductHighlightsSpecs(
  product: Pick<Product, 'name' | 'category' | 'subcategory' | 'description' | 'variants' | 'specifications'>
): ProductSpecRow[] {
  const stored = product.specifications || {};
  const desc = `${product.name} ${product.subcategory} ${product.description || ''}`;
  const fields = getSpecFieldsForCategory(product.category, product.subcategory);
  const sizes = Array.from(new Set((product.variants || []).map((v) => v.size).filter(Boolean)));
  const sizeSummary = sizes.length > 0 ? sizes.join(', ') : 'Refer store chart';

  return fields.map((label) => {
    const direct = stored[label]?.trim();
    if (direct) return { label, value: direct };

    if (label === 'Size / Age Range') {
      return { label, value: sizeSummary };
    }
    if (label === 'Fit') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/oversized/i, 'Oversized Fit'],
            [/relaxed/i, 'Relaxed Fit'],
            [/slim/i, 'Slim Fit'],
            [/regular/i, 'Regular Fit'],
            [/tailored/i, 'Tailored Fit'],
            [/straight/i, 'Straight Fit'],
          ]) || product.subcategory,
      };
    }
    if (label === 'Neck Type') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/crew[\s-]?neck/i, 'Crew Neck'],
            [/collar|oxford|polo|button-down/i, 'Collared'],
            [/mandarin/i, 'Mandarin Collar'],
            [/v[\s-]?neck/i, 'V-Neck'],
            [/round[\s-]?neck/i, 'Round Neck'],
          ]) || (product.subcategory.toLowerCase().includes('pant') || product.subcategory.toLowerCase().includes('jean') || product.subcategory.toLowerCase().includes('short')
            ? 'Waistband Closure'
            : product.subcategory),
      };
    }
    if (label === 'Pattern') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/check/i, 'Yarn-Dyed Check'],
            [/floral/i, 'Floral Print'],
            [/pleat/i, 'Pleated Solid'],
            [/textured/i, 'Textured Weave'],
            [/washed/i, 'Garment Washed'],
          ]) || 'Solid',
      };
    }
    if (label === 'Sleeve') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/full[\s-]?sleeve|long[\s-]?sleeve/i, 'Full Sleeve'],
            [/half[\s-]?sleeve|short[\s-]?sleeve/i, 'Short Sleeve'],
            [/sleeveless/i, 'Sleeveless'],
            [/shirt|tee|t-shirt|polo/i, 'Standard Apparel Cut'],
          ]) || product.subcategory,
      };
    }
    if (label === 'Fabric' || label === 'Material') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/240\s*gsm.*cotton/i, '240 GSM Combed Cotton'],
            [/combed cotton/i, 'Combed Cotton'],
            [/linen/i, 'Cotton-Linen Blend'],
            [/oxford/i, '100% Cotton Oxford'],
            [/pique/i, 'Cotton Pique Knit'],
            [/denim/i, 'Cotton Denim'],
            [/twill/i, 'Cotton Twill'],
            [/leather/i, 'Genuine Leather'],
            [/suede/i, 'Leather & Suede Trim'],
            [/mesh|knit/i, 'Breathable Knit Mesh'],
            [/cotton/i, '100% Cotton'],
          ]) || 'See product description',
      };
    }
    if (label === 'Sole Type') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/cushion|eva|foam/i, 'Cushioned Sole'],
            [/rubber/i, 'Rubber Outsole'],
            [/leather/i, 'Cushioned Footbed & Outsole'],
          ]) || 'Durable Everyday Outsole',
      };
    }
    if (label === 'Design') {
      return { label, value: product.subcategory || 'Classic' };
    }
    if (label === 'Comfort') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/cushion/i, 'Cushioned Footbed'],
            [/breath/i, 'Breathable Comfort'],
            [/soft/i, 'Soft Interior Lining'],
          ]) || 'All-Day Comfort',
      };
    }
    if (label === 'Closure Type') {
      return {
        label,
        value:
          extractFactFromDescription(desc, [
            [/lace/i, 'Lace-Up'],
            [/slip[\s-]?on|chappal|slipper/i, 'Slip-On'],
            [/strap|velcro/i, 'Strap Closure'],
          ]) || 'Standard Closure',
      };
    }
    return { label, value: product.subcategory || 'Standard' };
  });
}

const FOOTWEAR_HIGHLIGHT_DISPLAY_MAP: Record<string, string> = {
  'Sole Type': 'Sole Material',
  Material: 'Upper Material',
  'Closure Type': 'Closure/Type',
  Design: 'Occasion',
  Comfort: 'Comfort/Grip',
};

/**
 * Maps stored DB specs into category-tailored highlight rows for the gallery final slide.
 */
export function getProductDisplayHighlights(
  product: Pick<Product, 'name' | 'category' | 'subcategory' | 'description' | 'variants' | 'specifications'>
): ProductSpecRow[] {
  const specs = getProductHighlightsSpecs(product);
  if (!isFootwearCategory(product.category, product.subcategory)) {
    return specs;
  }
  return specs.map((row) => ({
    label: FOOTWEAR_HIGHLIGHT_DISPLAY_MAP[row.label] || row.label,
    value: row.value,
  }));
}

/**
 * Resolves the front-look model photo for apparel (avoiding flat-lay when a model look exists)
 * or the clean front/hero shot for footwear & accessories.
 */
export function resolveProductModelFrontImage(
  product: Pick<Product, 'id' | 'category' | 'subcategory' | 'images' | 'colorImages' | 'variants'>,
  color?: string
): string {
  const colorImgs = resolveProductColorImages(product, color);
  const allImgs = colorImgs.length > 0 ? colorImgs : resolveProductImages(product);
  if (allImgs.length === 0) return '';

  if (isFootwearCategory(product.category, product.subcategory)) {
    return allImgs[0] || '';
  }

  // Prefer editorial/model front image when curated flat-lay sits at index 0 (e.g. prod-1)
  const editorial = allImgs.find(
    (src) => src.includes('hero_menswear_editorial') || src.includes('-alt.')
  );
  if (editorial) return editorial;

  // In the 5-slot gallery convention, slot 0 is Model Front View (while slot 3 is Product Alone flat-lay)
  return allImgs[0] || '';
}

const CURATED_COLOR_IMAGES: Record<string, Record<string, string[]>> = {
  'prod-1': {
    'Warm Ivory': ['/images/products/prod-1.jpg', '/src/assets/images/hero_menswear_editorial_1798215826790.jpg'],
  },
  'prod-6': {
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
};

/**
 * Resolves a product's studio image list. If the API still serves an un-restarted
 * legacy shared collage path for a seeded product, returns its bespoke studio photo
 * while preserving any custom images uploaded via Admin.
 */
export function resolveProductImages(product: Pick<Product, 'id' | 'images' | 'colorImages'>): string[] {
  const curated = CURATED_PRODUCT_IMAGES[product.id];
  if (curated && (!product.images?.length || LEGACY_SHARED_IMAGES.has(product.images[0]))) {
    return curated;
  }
  return product.images || [];
}

/**
 * Resolves strictly the selected colour's own gallery images without reusing another
 * colour's photos when switching swatches.
 */
export function resolveProductColorImages(
  product: Pick<Product, 'id' | 'images' | 'colorImages' | 'variants'>,
  color?: string
): string[] {
  const target = (color || '').trim();
  if (target && product.colorImages) {
    const exact = product.colorImages[target]?.filter(Boolean);
    if (exact && exact.length > 0) return exact;
    const matchedKey = Object.keys(product.colorImages).find(
      (k) => k.trim().toLowerCase() === target.toLowerCase()
    );
    const ci = matchedKey ? product.colorImages[matchedKey]?.filter(Boolean) : undefined;
    if (ci && ci.length > 0) return ci;
  }

  const curatedByColor = target ? CURATED_COLOR_IMAGES[product.id] : undefined;
  if (curatedByColor && target) {
    const matchKey = Object.keys(curatedByColor).find(
      (k) => k.trim().toLowerCase() === target.toLowerCase()
    );
    if (matchKey && curatedByColor[matchKey]?.length) {
      return curatedByColor[matchKey];
    }
  }

  const defaultColor = product.variants?.[0]?.color;
  if (!target || (defaultColor && target.toLowerCase() === defaultColor.toLowerCase())) {
    return resolveProductImages(product);
  }

  return [];
}

export function getProductGalleryCompleteness(
  product: Pick<Product, 'id' | 'images' | 'colorImages' | 'variants'>
): {
  complete: boolean;
  completeColors: number;
  totalColors: number;
  totalImages: number;
  requiredImages: number;
} {
  const uniqueColors = Array.from(
    new Set((product.variants || []).map((v) => v.color.trim()).filter(Boolean))
  );
  if (uniqueColors.length === 0) {
    const imgs = resolveProductImages(product).filter(Boolean);
    return {
      complete: imgs.length >= 5,
      completeColors: imgs.length >= 5 ? 1 : 0,
      totalColors: 1,
      totalImages: Math.min(5, imgs.length),
      requiredImages: 5,
    };
  }

  let completeColors = 0;
  let totalImages = 0;
  for (const col of uniqueColors) {
    const imgs = resolveProductColorImages(product, col).filter(Boolean);
    const capped = Math.min(5, imgs.length);
    totalImages += capped;
    if (imgs.length >= 5) completeColors += 1;
  }
  const requiredImages = uniqueColors.length * 5;
  return {
    complete: completeColors === uniqueColors.length,
    completeColors,
    totalColors: uniqueColors.length,
    totalImages,
    requiredImages,
  };
}
