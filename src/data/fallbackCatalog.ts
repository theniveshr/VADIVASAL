import type { Category, Coupon, Product, Review } from '@/types';

/**
 * Public catalog snapshot used strictly as a graceful fallback when the API server
 * is offline (e.g., standalone preview or offline PWA browsing). Live API data always takes precedence.
 */
export const FALLBACK_PRODUCTS: Product[] = [
  {
    "id": "prod-1",
    "name": "Ivory Coastal Linen Casual Shirt",
    "nameTa": "ஐவரி லினன் கேஷுவல் சட்டை",
    "slug": "ivory-coastal-linen-casual-shirt",
    "description": "Lightweight breathable linen-cotton weave shirt tailored in a sharp regular fit for humid Tamil Nadu summers. Pairs cleanly with pleated charcoal trousers or denim.",
    "descriptionTa": "கோடை காலத்திற்கு ஏற்ற இலகுவான லினன்-காட்டன் சட்டை. தினசரி மற்றும் சிறப்பு நிகழ்வுகளுக்கு சிறந்தது.",
    "category": "men",
    "subcategory": "Casual Shirts",
    "brand": "VADIVASAL Studio",
    "sku": "VDV-MSH-001",
    "images": [
      "/src/assets/images/hero_menswear_editorial_1798215826790.jpg",
      "/src/assets/images/product_shirt_showcase_1798215828393.jpg",
      "/src/assets/images/category_mens_wear_1798215826023.jpg"
    ],
    "regularPrice": 1499,
    "sellingPrice": 899,
    "discountPercent": 40,
    "variants": [
      {
        "id": "msh001-ivr-s",
        "size": "S",
        "color": "Warm Ivory",
        "colorHex": "#F3EFE6",
        "stock": 10,
        "sku": "MSH001-IVR-S"
      },
      {
        "id": "msh001-ivr-m",
        "size": "M",
        "color": "Warm Ivory",
        "colorHex": "#F3EFE6",
        "stock": 9,
        "sku": "MSH001-IVR-M"
      },
      {
        "id": "msh001-ivr-l",
        "size": "L",
        "color": "Warm Ivory",
        "colorHex": "#F3EFE6",
        "stock": 10,
        "sku": "MSH001-IVR-L"
      },
      {
        "id": "msh001-ivr-xl",
        "size": "XL",
        "color": "Warm Ivory",
        "colorHex": "#F3EFE6",
        "stock": 12,
        "sku": "MSH001-IVR-XL"
      },
      {
        "id": "msh001-ivr-xxl",
        "size": "XXL",
        "color": "Warm Ivory",
        "colorHex": "#F3EFE6",
        "stock": 12,
        "sku": "MSH001-IVR-XXL"
      },
      {
        "id": "msh001-ivr-3xl",
        "size": "3XL",
        "color": "Warm Ivory",
        "colorHex": "#F3EFE6",
        "stock": 7,
        "sku": "MSH001-IVR-3XL"
      },
      {
        "id": "msh001-ter-s",
        "size": "S",
        "color": "Terracotta",
        "colorHex": "#C66A43",
        "stock": 6,
        "sku": "MSH001-TER-S"
      },
      {
        "id": "msh001-ter-m",
        "size": "M",
        "color": "Terracotta",
        "colorHex": "#C66A43",
        "stock": 12,
        "sku": "MSH001-TER-M"
      },
      {
        "id": "msh001-ter-l",
        "size": "L",
        "color": "Terracotta",
        "colorHex": "#C66A43",
        "stock": 6,
        "sku": "MSH001-TER-L"
      },
      {
        "id": "msh001-ter-xl",
        "size": "XL",
        "color": "Terracotta",
        "colorHex": "#C66A43",
        "stock": 8,
        "sku": "MSH001-TER-XL"
      },
      {
        "id": "msh001-ter-xxl",
        "size": "XXL",
        "color": "Terracotta",
        "colorHex": "#C66A43",
        "stock": 8,
        "sku": "MSH001-TER-XXL"
      },
      {
        "id": "msh001-ter-3xl",
        "size": "3XL",
        "color": "Terracotta",
        "colorHex": "#C66A43",
        "stock": 10,
        "sku": "MSH001-TER-3XL"
      },
      {
        "id": "msh001-ind-s",
        "size": "S",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 10,
        "sku": "MSH001-IND-S"
      },
      {
        "id": "msh001-ind-m",
        "size": "M",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 9,
        "sku": "MSH001-IND-M"
      },
      {
        "id": "msh001-ind-l",
        "size": "L",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 10,
        "sku": "MSH001-IND-L"
      },
      {
        "id": "msh001-ind-xl",
        "size": "XL",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 12,
        "sku": "MSH001-IND-XL"
      },
      {
        "id": "msh001-ind-xxl",
        "size": "XXL",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 12,
        "sku": "MSH001-IND-XXL"
      },
      {
        "id": "msh001-ind-3xl",
        "size": "3XL",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 7,
        "sku": "MSH001-IND-3XL"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": true,
    "bestseller": true,
    "rating": 4.8,
    "reviewCount": 24,
    "createdAt": "2026-12-05T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-2",
    "name": "Heritage Indigo Check Cotton Shirt",
    "nameTa": "இண்டிகோ செக்ஸ் காட்டன் சட்டை",
    "slug": "heritage-indigo-check-cotton-shirt",
    "description": "Combed 100% cotton yarn-dyed check shirt with mother-of-pearl style buttons and reinforced collar stand.",
    "category": "men",
    "subcategory": "Casual Shirts",
    "brand": "VDV Classics",
    "sku": "VDV-MSH-002",
    "images": [
      "/src/assets/images/product_shirt_showcase_1798215828393.jpg",
      "/src/assets/images/category_mens_wear_1798215826023.jpg"
    ],
    "regularPrice": 1199,
    "sellingPrice": 699,
    "discountPercent": 42,
    "variants": [
      {
        "id": "msh002-ind-s",
        "size": "S",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 8,
        "sku": "MSH002-IND-S"
      },
      {
        "id": "msh002-ind-m",
        "size": "M",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 7,
        "sku": "MSH002-IND-M"
      },
      {
        "id": "msh002-ind-l",
        "size": "L",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 8,
        "sku": "MSH002-IND-L"
      },
      {
        "id": "msh002-ind-xl",
        "size": "XL",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 10,
        "sku": "MSH002-IND-XL"
      },
      {
        "id": "msh002-ind-xxl",
        "size": "XXL",
        "color": "Indigo Check",
        "colorHex": "#283B52",
        "stock": 10,
        "sku": "MSH002-IND-XXL"
      },
      {
        "id": "msh002-olv-s",
        "size": "S",
        "color": "Olive",
        "colorHex": "#555E47",
        "stock": 9,
        "sku": "MSH002-OLV-S"
      },
      {
        "id": "msh002-olv-m",
        "size": "M",
        "color": "Olive",
        "colorHex": "#555E47",
        "stock": 8,
        "sku": "MSH002-OLV-M"
      },
      {
        "id": "msh002-olv-l",
        "size": "L",
        "color": "Olive",
        "colorHex": "#555E47",
        "stock": 9,
        "sku": "MSH002-OLV-L"
      },
      {
        "id": "msh002-olv-xl",
        "size": "XL",
        "color": "Olive",
        "colorHex": "#555E47",
        "stock": 4,
        "sku": "MSH002-OLV-XL"
      },
      {
        "id": "msh002-olv-xxl",
        "size": "XXL",
        "color": "Olive",
        "colorHex": "#555E47",
        "stock": 4,
        "sku": "MSH002-OLV-XXL"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": false,
    "bestseller": true,
    "offerTag": "Eligible for Opening Offer",
    "rating": 4.7,
    "reviewCount": 18,
    "createdAt": "2026-11-27T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-3",
    "name": "Crisp Oxford Formal White Shirt",
    "nameTa": "வெள்ளை ஆக்ஸ்போர்ட் பார்மல் சட்டை",
    "slug": "crisp-oxford-formal-white-shirt",
    "description": "Easy-care textured Oxford dress shirt engineered to hold its crisp collar from morning office meetings to evening gatherings.",
    "category": "men",
    "subcategory": "Formal Shirts",
    "brand": "VADIVASAL Studio",
    "sku": "VDV-MSH-003",
    "images": [
      "/src/assets/images/product_shirt_showcase_1798215828393.jpg",
      "/src/assets/images/hero_menswear_editorial_1798215826790.jpg"
    ],
    "regularPrice": 1399,
    "sellingPrice": 799,
    "discountPercent": 43,
    "variants": [
      {
        "id": "msh003-wht-s",
        "size": "S",
        "color": "Pure Ivory",
        "colorHex": "#FAF8F5",
        "stock": 12,
        "sku": "MSH003-WHT-S"
      },
      {
        "id": "msh003-wht-m",
        "size": "M",
        "color": "Pure Ivory",
        "colorHex": "#FAF8F5",
        "stock": 11,
        "sku": "MSH003-WHT-M"
      },
      {
        "id": "msh003-wht-l",
        "size": "L",
        "color": "Pure Ivory",
        "colorHex": "#FAF8F5",
        "stock": 12,
        "sku": "MSH003-WHT-L"
      },
      {
        "id": "msh003-wht-xl",
        "size": "XL",
        "color": "Pure Ivory",
        "colorHex": "#FAF8F5",
        "stock": 14,
        "sku": "MSH003-WHT-XL"
      },
      {
        "id": "msh003-wht-xxl",
        "size": "XXL",
        "color": "Pure Ivory",
        "colorHex": "#FAF8F5",
        "stock": 14,
        "sku": "MSH003-WHT-XXL"
      },
      {
        "id": "msh003-wht-3xl",
        "size": "3XL",
        "color": "Pure Ivory",
        "colorHex": "#FAF8F5",
        "stock": 9,
        "sku": "MSH003-WHT-3XL"
      },
      {
        "id": "msh003-chr-s",
        "size": "S",
        "color": "Charcoal",
        "colorHex": "#2C2C2C",
        "stock": 11,
        "sku": "MSH003-CHR-S"
      },
      {
        "id": "msh003-chr-m",
        "size": "M",
        "color": "Charcoal",
        "colorHex": "#2C2C2C",
        "stock": 10,
        "sku": "MSH003-CHR-M"
      },
      {
        "id": "msh003-chr-l",
        "size": "L",
        "color": "Charcoal",
        "colorHex": "#2C2C2C",
        "stock": 11,
        "sku": "MSH003-CHR-L"
      },
      {
        "id": "msh003-chr-xl",
        "size": "XL",
        "color": "Charcoal",
        "colorHex": "#2C2C2C",
        "stock": 13,
        "sku": "MSH003-CHR-XL"
      },
      {
        "id": "msh003-chr-xxl",
        "size": "XXL",
        "color": "Charcoal",
        "colorHex": "#2C2C2C",
        "stock": 13,
        "sku": "MSH003-CHR-XXL"
      },
      {
        "id": "msh003-chr-3xl",
        "size": "3XL",
        "color": "Charcoal",
        "colorHex": "#2C2C2C",
        "stock": 8,
        "sku": "MSH003-CHR-3XL"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": true,
    "bestseller": false,
    "rating": 4.9,
    "reviewCount": 31,
    "createdAt": "2026-12-13T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-4",
    "name": "Terracotta Textured Linen Shirt",
    "nameTa": "டெரகோட்டா லினன் சட்டை",
    "slug": "terracotta-textured-linen-shirt",
    "description": "Rich burnt-terracotta linen blend woven for natural drape and airflow. Ideal for festive casual wear.",
    "category": "men",
    "subcategory": "Casual Shirts",
    "brand": "VDV Classics",
    "sku": "VDV-MSH-004",
    "images": [
      "/src/assets/images/product_shirt_showcase_1798215828393.jpg",
      "/src/assets/images/category_mens_wear_1798215826023.jpg"
    ],
    "regularPrice": 1299,
    "sellingPrice": 749,
    "discountPercent": 42,
    "variants": [
      {
        "id": "msh004-ter-m",
        "size": "M",
        "color": "Burnt Terracotta",
        "colorHex": "#A95C3F",
        "stock": 5,
        "sku": "MSH004-TER-M"
      },
      {
        "id": "msh004-ter-l",
        "size": "L",
        "color": "Burnt Terracotta",
        "colorHex": "#A95C3F",
        "stock": 6,
        "sku": "MSH004-TER-L"
      },
      {
        "id": "msh004-ter-xl",
        "size": "XL",
        "color": "Burnt Terracotta",
        "colorHex": "#A95C3F",
        "stock": 8,
        "sku": "MSH004-TER-XL"
      },
      {
        "id": "msh004-ter-xxl",
        "size": "XXL",
        "color": "Burnt Terracotta",
        "colorHex": "#A95C3F",
        "stock": 8,
        "sku": "MSH004-TER-XXL"
      },
      {
        "id": "msh004-snd-m",
        "size": "M",
        "color": "Sandstone",
        "colorHex": "#C6B094",
        "stock": 2,
        "sku": "MSH004-SND-M"
      },
      {
        "id": "msh004-snd-l",
        "size": "L",
        "color": "Sandstone",
        "colorHex": "#C6B094",
        "stock": 3,
        "sku": "MSH004-SND-L"
      },
      {
        "id": "msh004-snd-xl",
        "size": "XL",
        "color": "Sandstone",
        "colorHex": "#C6B094",
        "stock": 5,
        "sku": "MSH004-SND-XL"
      },
      {
        "id": "msh004-snd-xxl",
        "size": "XXL",
        "color": "Sandstone",
        "colorHex": "#C6B094",
        "stock": 5,
        "sku": "MSH004-SND-XXL"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": true,
    "bestseller": true,
    "offerTag": "Promo Campaign Item",
    "offerCampaignId": "cpn-open99",
    "rating": 4.6,
    "reviewCount": 15,
    "createdAt": "2026-12-15T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-5",
    "name": "Pique Knit Everyday Polo T-Shirt",
    "nameTa": "பிக் காட்டன் போலோ டி-ஷர்ட்",
    "slug": "pique-knit-everyday-polo-tshirt",
    "description": "Breathable 220 GSM cotton pique polo with structured flat-knit collar and clean tonal placket.",
    "category": "men",
    "subcategory": "Polo T-Shirts",
    "brand": "VDV Essentials",
    "sku": "VDV-MPL-005",
    "images": [
      "/src/assets/images/category_mens_wear_1798215826023.jpg",
      "/src/assets/images/product_denim_trousers_1798215830405.jpg"
    ],
    "regularPrice": 899,
    "sellingPrice": 499,
    "discountPercent": 44,
    "variants": [
      {
        "id": "mpl005-nvy-s",
        "size": "S",
        "color": "Navy",
        "colorHex": "#1E2A3A",
        "stock": 15,
        "sku": "MPL005-NVY-S"
      },
      {
        "id": "mpl005-nvy-m",
        "size": "M",
        "color": "Navy",
        "colorHex": "#1E2A3A",
        "stock": 14,
        "sku": "MPL005-NVY-M"
      },
      {
        "id": "mpl005-nvy-l",
        "size": "L",
        "color": "Navy",
        "colorHex": "#1E2A3A",
        "stock": 15,
        "sku": "MPL005-NVY-L"
      },
      {
        "id": "mpl005-nvy-xl",
        "size": "XL",
        "color": "Navy",
        "colorHex": "#1E2A3A",
        "stock": 10,
        "sku": "MPL005-NVY-XL"
      },
      {
        "id": "mpl005-nvy-xxl",
        "size": "XXL",
        "color": "Navy",
        "colorHex": "#1E2A3A",
        "stock": 10,
        "sku": "MPL005-NVY-XXL"
      },
      {
        "id": "mpl005-olv-s",
        "size": "S",
        "color": "Olive",
        "colorHex": "#4B563E",
        "stock": 14,
        "sku": "MPL005-OLV-S"
      },
      {
        "id": "mpl005-olv-m",
        "size": "M",
        "color": "Olive",
        "colorHex": "#4B563E",
        "stock": 13,
        "sku": "MPL005-OLV-M"
      },
      {
        "id": "mpl005-olv-l",
        "size": "L",
        "color": "Olive",
        "colorHex": "#4B563E",
        "stock": 14,
        "sku": "MPL005-OLV-L"
      },
      {
        "id": "mpl005-olv-xl",
        "size": "XL",
        "color": "Olive",
        "colorHex": "#4B563E",
        "stock": 9,
        "sku": "MPL005-OLV-XL"
      },
      {
        "id": "mpl005-olv-xxl",
        "size": "XXL",
        "color": "Olive",
        "colorHex": "#4B563E",
        "stock": 9,
        "sku": "MPL005-OLV-XXL"
      },
      {
        "id": "mpl005-wht-s",
        "size": "S",
        "color": "Chalk White",
        "colorHex": "#F2F0EC",
        "stock": 12,
        "sku": "MPL005-WHT-S"
      },
      {
        "id": "mpl005-wht-m",
        "size": "M",
        "color": "Chalk White",
        "colorHex": "#F2F0EC",
        "stock": 11,
        "sku": "MPL005-WHT-M"
      },
      {
        "id": "mpl005-wht-l",
        "size": "L",
        "color": "Chalk White",
        "colorHex": "#F2F0EC",
        "stock": 12,
        "sku": "MPL005-WHT-L"
      },
      {
        "id": "mpl005-wht-xl",
        "size": "XL",
        "color": "Chalk White",
        "colorHex": "#F2F0EC",
        "stock": 14,
        "sku": "MPL005-WHT-XL"
      },
      {
        "id": "mpl005-wht-xxl",
        "size": "XXL",
        "color": "Chalk White",
        "colorHex": "#F2F0EC",
        "stock": 14,
        "sku": "MPL005-WHT-XXL"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": false,
    "bestseller": true,
    "rating": 4.8,
    "reviewCount": 29,
    "createdAt": "2026-11-20T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-6",
    "name": "Heavyweight Crew Neck Cotton Tee",
    "nameTa": "ஹெவிவெயிட் காட்டன் டி-ஷர்ட்",
    "slug": "heavyweight-crew-neck-cotton-tee",
    "description": "240 GSM combed cotton crew-neck T-shirt designed to keep its neckline tight and drape relaxed wash after wash.",
    "category": "men",
    "subcategory": "T-Shirts",
    "brand": "VDV Essentials",
    "sku": "VDV-MTS-006",
    "images": [
      "/src/assets/images/product_denim_trousers_1798215830405.jpg",
      "/src/assets/images/category_mens_wear_1798215826023.jpg"
    ],
    "regularPrice": 699,
    "sellingPrice": 399,
    "discountPercent": 43,
    "variants": [
      {
        "id": "mts006-ivr-s",
        "size": "S",
        "color": "Ivory",
        "colorHex": "#F4F1EA",
        "stock": 13,
        "sku": "MTS006-IVR-S"
      },
      {
        "id": "mts006-ivr-m",
        "size": "M",
        "color": "Ivory",
        "colorHex": "#F4F1EA",
        "stock": 13,
        "sku": "MTS006-IVR-M"
      },
      {
        "id": "mts006-ivr-l",
        "size": "L",
        "color": "Ivory",
        "colorHex": "#F4F1EA",
        "stock": 14,
        "sku": "MTS006-IVR-L"
      },
      {
        "id": "mts006-ivr-xl",
        "size": "XL",
        "color": "Ivory",
        "colorHex": "#F4F1EA",
        "stock": 16,
        "sku": "MTS006-IVR-XL"
      },
      {
        "id": "mts006-ivr-xxl",
        "size": "XXL",
        "color": "Ivory",
        "colorHex": "#F4F1EA",
        "stock": 16,
        "sku": "MTS006-IVR-XXL"
      },
      {
        "id": "mts006-gry-s",
        "size": "S",
        "color": "Heather Grey",
        "colorHex": "#9A9EA3",
        "stock": 15,
        "sku": "MTS006-GRY-S"
      },
      {
        "id": "mts006-gry-m",
        "size": "M",
        "color": "Heather Grey",
        "colorHex": "#9A9EA3",
        "stock": 14,
        "sku": "MTS006-GRY-M"
      },
      {
        "id": "mts006-gry-l",
        "size": "L",
        "color": "Heather Grey",
        "colorHex": "#9A9EA3",
        "stock": 15,
        "sku": "MTS006-GRY-L"
      },
      {
        "id": "mts006-gry-xl",
        "size": "XL",
        "color": "Heather Grey",
        "colorHex": "#9A9EA3",
        "stock": 10,
        "sku": "MTS006-GRY-XL"
      },
      {
        "id": "mts006-gry-xxl",
        "size": "XXL",
        "color": "Heather Grey",
        "colorHex": "#9A9EA3",
        "stock": 10,
        "sku": "MTS006-GRY-XXL"
      },
      {
        "id": "mts006-nvy-s",
        "size": "S",
        "color": "Deep Navy",
        "colorHex": "#1E2B40",
        "stock": 12,
        "sku": "MTS006-NVY-S"
      },
      {
        "id": "mts006-nvy-m",
        "size": "M",
        "color": "Deep Navy",
        "colorHex": "#1E2B40",
        "stock": 11,
        "sku": "MTS006-NVY-M"
      },
      {
        "id": "mts006-nvy-l",
        "size": "L",
        "color": "Deep Navy",
        "colorHex": "#1E2B40",
        "stock": 12,
        "sku": "MTS006-NVY-L"
      },
      {
        "id": "mts006-nvy-xl",
        "size": "XL",
        "color": "Deep Navy",
        "colorHex": "#1E2B40",
        "stock": 14,
        "sku": "MTS006-NVY-XL"
      },
      {
        "id": "mts006-nvy-xxl",
        "size": "XXL",
        "color": "Deep Navy",
        "colorHex": "#1E2B40",
        "stock": 14,
        "sku": "MTS006-NVY-XXL"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": true,
    "bestseller": true,
    "offerTag": "Branded T-Shirt Offer",
    "rating": 4.7,
    "reviewCount": 41,
    "createdAt": "2026-12-17T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-7",
    "name": "Selvedge-Look Indigo Slim Jeans",
    "nameTa": "இண்டிகோ ஸ்லிம் ஜீன்ஸ்",
    "slug": "selvedge-indigo-slim-jeans",
    "description": "Comfort-stretch 12 oz dark indigo denim tailored with a clean tapered leg and antique copper rivets.",
    "category": "men",
    "subcategory": "Jeans",
    "brand": "VADIVASAL Denim",
    "sku": "VDV-MJN-007",
    "images": [
      "/src/assets/images/product_denim_trousers_1798215830405.jpg",
      "/src/assets/images/hero_menswear_editorial_1798215826790.jpg"
    ],
    "regularPrice": 1799,
    "sellingPrice": 1099,
    "discountPercent": 39,
    "variants": [
      {
        "id": "mjn007-ind-30",
        "size": "30",
        "color": "Dark Indigo",
        "colorHex": "#1D2939",
        "stock": 9,
        "sku": "MJN007-IND-30"
      },
      {
        "id": "mjn007-ind-32",
        "size": "32",
        "color": "Dark Indigo",
        "colorHex": "#1D2939",
        "stock": 9,
        "sku": "MJN007-IND-32"
      },
      {
        "id": "mjn007-ind-34",
        "size": "34",
        "color": "Dark Indigo",
        "colorHex": "#1D2939",
        "stock": 9,
        "sku": "MJN007-IND-34"
      },
      {
        "id": "mjn007-ind-36",
        "size": "36",
        "color": "Dark Indigo",
        "colorHex": "#1D2939",
        "stock": 9,
        "sku": "MJN007-IND-36"
      },
      {
        "id": "mjn007-ind-38",
        "size": "38",
        "color": "Dark Indigo",
        "colorHex": "#1D2939",
        "stock": 9,
        "sku": "MJN007-IND-38"
      },
      {
        "id": "mjn007-slt-30",
        "size": "30",
        "color": "Washed Slate",
        "colorHex": "#4A5563",
        "stock": 4,
        "sku": "MJN007-SLT-30"
      },
      {
        "id": "mjn007-slt-32",
        "size": "32",
        "color": "Washed Slate",
        "colorHex": "#4A5563",
        "stock": 4,
        "sku": "MJN007-SLT-32"
      },
      {
        "id": "mjn007-slt-34",
        "size": "34",
        "color": "Washed Slate",
        "colorHex": "#4A5563",
        "stock": 4,
        "sku": "MJN007-SLT-34"
      },
      {
        "id": "mjn007-slt-36",
        "size": "36",
        "color": "Washed Slate",
        "colorHex": "#4A5563",
        "stock": 4,
        "sku": "MJN007-SLT-36"
      },
      {
        "id": "mjn007-slt-38",
        "size": "38",
        "color": "Washed Slate",
        "colorHex": "#4A5563",
        "stock": 4,
        "sku": "MJN007-SLT-38"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": false,
    "bestseller": true,
    "rating": 4.8,
    "reviewCount": 22,
    "createdAt": "2026-11-15T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-8",
    "name": "Olive Stretch Twill Chino Pants",
    "nameTa": "ஆலிவ் ட்வில் சினோ பேன்ட்",
    "slug": "olive-stretch-twill-chino-pants",
    "description": "Versatile mid-rise casual trousers cut in soft-washed cotton twill with subtle elastane for effortless movement.",
    "category": "men",
    "subcategory": "Casual Pants",
    "brand": "VADIVASAL Studio",
    "sku": "VDV-MCP-008",
    "images": [
      "/src/assets/images/product_denim_trousers_1798215830405.jpg",
      "/src/assets/images/hero_menswear_editorial_1798215826790.jpg"
    ],
    "regularPrice": 1599,
    "sellingPrice": 949,
    "discountPercent": 41,
    "variants": [
      {
        "id": "mcp008-olv-30",
        "size": "30",
        "color": "Olive Green",
        "colorHex": "#5D664B",
        "stock": 6,
        "sku": "MCP008-OLV-30"
      },
      {
        "id": "mcp008-olv-32",
        "size": "32",
        "color": "Olive Green",
        "colorHex": "#5D664B",
        "stock": 6,
        "sku": "MCP008-OLV-32"
      },
      {
        "id": "mcp008-olv-34",
        "size": "34",
        "color": "Olive Green",
        "colorHex": "#5D664B",
        "stock": 6,
        "sku": "MCP008-OLV-34"
      },
      {
        "id": "mcp008-olv-36",
        "size": "36",
        "color": "Olive Green",
        "colorHex": "#5D664B",
        "stock": 6,
        "sku": "MCP008-OLV-36"
      },
      {
        "id": "mcp008-olv-38",
        "size": "38",
        "color": "Olive Green",
        "colorHex": "#5D664B",
        "stock": 6,
        "sku": "MCP008-OLV-38"
      },
      {
        "id": "mcp008-chr-30",
        "size": "30",
        "color": "Charcoal",
        "colorHex": "#2B2B2E",
        "stock": 4,
        "sku": "MCP008-CHR-30"
      },
      {
        "id": "mcp008-chr-32",
        "size": "32",
        "color": "Charcoal",
        "colorHex": "#2B2B2E",
        "stock": 4,
        "sku": "MCP008-CHR-32"
      },
      {
        "id": "mcp008-chr-34",
        "size": "34",
        "color": "Charcoal",
        "colorHex": "#2B2B2E",
        "stock": 4,
        "sku": "MCP008-CHR-34"
      },
      {
        "id": "mcp008-chr-36",
        "size": "36",
        "color": "Charcoal",
        "colorHex": "#2B2B2E",
        "stock": 4,
        "sku": "MCP008-CHR-36"
      },
      {
        "id": "mcp008-chr-38",
        "size": "38",
        "color": "Charcoal",
        "colorHex": "#2B2B2E",
        "stock": 4,
        "sku": "MCP008-CHR-38"
      },
      {
        "id": "mcp008-khk-30",
        "size": "30",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 10,
        "sku": "MCP008-KHK-30"
      },
      {
        "id": "mcp008-khk-32",
        "size": "32",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 10,
        "sku": "MCP008-KHK-32"
      },
      {
        "id": "mcp008-khk-34",
        "size": "34",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 10,
        "sku": "MCP008-KHK-34"
      },
      {
        "id": "mcp008-khk-36",
        "size": "36",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 10,
        "sku": "MCP008-KHK-36"
      },
      {
        "id": "mcp008-khk-38",
        "size": "38",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 10,
        "sku": "MCP008-KHK-38"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": true,
    "bestseller": false,
    "rating": 4.6,
    "reviewCount": 14,
    "createdAt": "2026-12-10T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-9",
    "name": "Pleated Charcoal Formal Trousers",
    "nameTa": "சார்ம்கோல் பார்மல் பேன்ட்",
    "slug": "pleated-charcoal-formal-trousers",
    "description": "Refined single-pleat wool-feel poly-viscose trousers tailored for clean drape from desk to dinner.",
    "category": "men",
    "subcategory": "Formal Pants",
    "brand": "VADIVASAL Studio",
    "sku": "VDV-MFP-009",
    "images": [
      "/src/assets/images/hero_menswear_editorial_1798215826790.jpg",
      "/src/assets/images/product_denim_trousers_1798215830405.jpg"
    ],
    "regularPrice": 1699,
    "sellingPrice": 999,
    "discountPercent": 41,
    "variants": [
      {
        "id": "mfp009-chr-30",
        "size": "30",
        "color": "Charcoal",
        "colorHex": "#2A2A2D",
        "stock": 2,
        "sku": "MFP009-CHR-30"
      },
      {
        "id": "mfp009-chr-32",
        "size": "32",
        "color": "Charcoal",
        "colorHex": "#2A2A2D",
        "stock": 2,
        "sku": "MFP009-CHR-32"
      },
      {
        "id": "mfp009-chr-34",
        "size": "34",
        "color": "Charcoal",
        "colorHex": "#2A2A2D",
        "stock": 2,
        "sku": "MFP009-CHR-34"
      },
      {
        "id": "mfp009-chr-36",
        "size": "36",
        "color": "Charcoal",
        "colorHex": "#2A2A2D",
        "stock": 2,
        "sku": "MFP009-CHR-36"
      },
      {
        "id": "mfp009-chr-38",
        "size": "38",
        "color": "Charcoal",
        "colorHex": "#2A2A2D",
        "stock": 2,
        "sku": "MFP009-CHR-38"
      },
      {
        "id": "mfp009-nvy-30",
        "size": "30",
        "color": "Deep Navy",
        "colorHex": "#1E2738",
        "stock": 8,
        "sku": "MFP009-NVY-30"
      },
      {
        "id": "mfp009-nvy-32",
        "size": "32",
        "color": "Deep Navy",
        "colorHex": "#1E2738",
        "stock": 8,
        "sku": "MFP009-NVY-32"
      },
      {
        "id": "mfp009-nvy-34",
        "size": "34",
        "color": "Deep Navy",
        "colorHex": "#1E2738",
        "stock": 8,
        "sku": "MFP009-NVY-34"
      },
      {
        "id": "mfp009-nvy-36",
        "size": "36",
        "color": "Deep Navy",
        "colorHex": "#1E2738",
        "stock": 8,
        "sku": "MFP009-NVY-36"
      },
      {
        "id": "mfp009-nvy-38",
        "size": "38",
        "color": "Deep Navy",
        "colorHex": "#1E2738",
        "stock": 8,
        "sku": "MFP009-NVY-38"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": false,
    "bestseller": true,
    "rating": 4.9,
    "reviewCount": 19,
    "createdAt": "2026-11-25T16:57:44.677Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-10",
    "name": "Boys Washed Denim Overshirt Set",
    "nameTa": "சிறுவர்கள் டெனிம் சட்டை",
    "slug": "boys-washed-denim-overshirt",
    "description": "Soft pre-washed cotton denim shirt for boys, designed for layering over crisp white tees with easy-roll cuffs.",
    "category": "kids",
    "subcategory": "Boys' Clothing",
    "brand": "VDV Junior",
    "sku": "VDV-KBY-010",
    "images": [
      "/src/assets/images/category_kids_wear_1798215827404.jpg"
    ],
    "regularPrice": 899,
    "sellingPrice": 549,
    "discountPercent": 39,
    "variants": [
      {
        "id": "kby010-dnm-2-3y",
        "size": "2-3Y",
        "color": "Mid Denim",
        "colorHex": "#385C85",
        "stock": 9,
        "sku": "KBY010-DNM-2-3Y"
      },
      {
        "id": "kby010-dnm-3-4y",
        "size": "3-4Y",
        "color": "Mid Denim",
        "colorHex": "#385C85",
        "stock": 8,
        "sku": "KBY010-DNM-3-4Y"
      },
      {
        "id": "kby010-dnm-5-6y",
        "size": "5-6Y",
        "color": "Mid Denim",
        "colorHex": "#385C85",
        "stock": 6,
        "sku": "KBY010-DNM-5-6Y"
      },
      {
        "id": "kby010-dnm-7-8y",
        "size": "7-8Y",
        "color": "Mid Denim",
        "colorHex": "#385C85",
        "stock": 4,
        "sku": "KBY010-DNM-7-8Y"
      },
      {
        "id": "kby010-dnm-9-10y",
        "size": "9-10Y",
        "color": "Mid Denim",
        "colorHex": "#385C85",
        "stock": 9,
        "sku": "KBY010-DNM-9-10Y"
      },
      {
        "id": "kby010-dnm-11-12y",
        "size": "11-12Y",
        "color": "Mid Denim",
        "colorHex": "#385C85",
        "stock": 10,
        "sku": "KBY010-DNM-11-12Y"
      },
      {
        "id": "kby010-khk-2-3y",
        "size": "2-3Y",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 4,
        "sku": "KBY010-KHK-2-3Y"
      },
      {
        "id": "kby010-khk-3-4y",
        "size": "3-4Y",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 10,
        "sku": "KBY010-KHK-3-4Y"
      },
      {
        "id": "kby010-khk-5-6y",
        "size": "5-6Y",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 8,
        "sku": "KBY010-KHK-5-6Y"
      },
      {
        "id": "kby010-khk-7-8y",
        "size": "7-8Y",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 6,
        "sku": "KBY010-KHK-7-8Y"
      },
      {
        "id": "kby010-khk-9-10y",
        "size": "9-10Y",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 4,
        "sku": "KBY010-KHK-9-10Y"
      },
      {
        "id": "kby010-khk-11-12y",
        "size": "11-12Y",
        "color": "Khaki",
        "colorHex": "#B9A383",
        "stock": 5,
        "sku": "KBY010-KHK-11-12Y"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": true,
    "bestseller": true,
    "rating": 4.9,
    "reviewCount": 21,
    "createdAt": "2026-12-11T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-11",
    "name": "Girls Floral Cotton Festive Dress",
    "nameTa": "சிறுமிகள் காட்டன் பண்டிகை ஆடை",
    "slug": "girls-floral-cotton-festive-dress",
    "description": "Airy cotton dress with subtle ruffle shoulders, soft inner lining, and delicate floral block-inspired print.",
    "category": "kids",
    "subcategory": "Girls' Clothing",
    "brand": "VDV Junior",
    "sku": "VDV-KGR-011",
    "images": [
      "/src/assets/images/category_kids_wear_1798215827404.jpg"
    ],
    "regularPrice": 1099,
    "sellingPrice": 649,
    "discountPercent": 41,
    "variants": [
      {
        "id": "kgr011-bls-2-3y",
        "size": "2-3Y",
        "color": "Blush Cream",
        "colorHex": "#ECCFC8",
        "stock": 5,
        "sku": "KGR011-BLS-2-3Y"
      },
      {
        "id": "kgr011-bls-3-4y",
        "size": "3-4Y",
        "color": "Blush Cream",
        "colorHex": "#ECCFC8",
        "stock": 4,
        "sku": "KGR011-BLS-3-4Y"
      },
      {
        "id": "kgr011-bls-5-6y",
        "size": "5-6Y",
        "color": "Blush Cream",
        "colorHex": "#ECCFC8",
        "stock": 9,
        "sku": "KGR011-BLS-5-6Y"
      },
      {
        "id": "kgr011-bls-7-8y",
        "size": "7-8Y",
        "color": "Blush Cream",
        "colorHex": "#ECCFC8",
        "stock": 7,
        "sku": "KGR011-BLS-7-8Y"
      },
      {
        "id": "kgr011-bls-9-10y",
        "size": "9-10Y",
        "color": "Blush Cream",
        "colorHex": "#ECCFC8",
        "stock": 5,
        "sku": "KGR011-BLS-9-10Y"
      },
      {
        "id": "kgr011-bls-11-12y",
        "size": "11-12Y",
        "color": "Blush Cream",
        "colorHex": "#ECCFC8",
        "stock": 6,
        "sku": "KGR011-BLS-11-12Y"
      },
      {
        "id": "kgr011-ivr-2-3y",
        "size": "2-3Y",
        "color": "Warm Ivory",
        "colorHex": "#F4EFE7",
        "stock": 5,
        "sku": "KGR011-IVR-2-3Y"
      },
      {
        "id": "kgr011-ivr-3-4y",
        "size": "3-4Y",
        "color": "Warm Ivory",
        "colorHex": "#F4EFE7",
        "stock": 4,
        "sku": "KGR011-IVR-3-4Y"
      },
      {
        "id": "kgr011-ivr-5-6y",
        "size": "5-6Y",
        "color": "Warm Ivory",
        "colorHex": "#F4EFE7",
        "stock": 9,
        "sku": "KGR011-IVR-5-6Y"
      },
      {
        "id": "kgr011-ivr-7-8y",
        "size": "7-8Y",
        "color": "Warm Ivory",
        "colorHex": "#F4EFE7",
        "stock": 7,
        "sku": "KGR011-IVR-7-8Y"
      },
      {
        "id": "kgr011-ivr-9-10y",
        "size": "9-10Y",
        "color": "Warm Ivory",
        "colorHex": "#F4EFE7",
        "stock": 5,
        "sku": "KGR011-IVR-9-10Y"
      },
      {
        "id": "kgr011-ivr-11-12y",
        "size": "11-12Y",
        "color": "Warm Ivory",
        "colorHex": "#F4EFE7",
        "stock": 6,
        "sku": "KGR011-IVR-11-12Y"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": true,
    "bestseller": false,
    "rating": 4.8,
    "reviewCount": 17,
    "createdAt": "2026-12-16T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-12",
    "name": "Kids' Cotton Chino Twill Shorts",
    "nameTa": "குழந்தைகள் காட்டன் ஷார்ட்ஸ்",
    "slug": "kids-cotton-chino-twill-shorts",
    "description": "Play-ready soft cotton twill shorts with comfortable elastic back waist and deep side pockets.",
    "category": "kids",
    "subcategory": "Kids' Shorts",
    "brand": "VDV Junior",
    "sku": "VDV-KSH-012",
    "images": [
      "/src/assets/images/category_kids_wear_1798215827404.jpg",
      "/src/assets/images/product_denim_trousers_1798215830405.jpg"
    ],
    "regularPrice": 599,
    "sellingPrice": 349,
    "discountPercent": 42,
    "variants": [
      {
        "id": "ksh012-khk-2-3y",
        "size": "2-3Y",
        "color": "Khaki Sand",
        "colorHex": "#BFA782",
        "stock": 6,
        "sku": "KSH012-KHK-2-3Y"
      },
      {
        "id": "ksh012-khk-3-4y",
        "size": "3-4Y",
        "color": "Khaki Sand",
        "colorHex": "#BFA782",
        "stock": 12,
        "sku": "KSH012-KHK-3-4Y"
      },
      {
        "id": "ksh012-khk-5-6y",
        "size": "5-6Y",
        "color": "Khaki Sand",
        "colorHex": "#BFA782",
        "stock": 10,
        "sku": "KSH012-KHK-5-6Y"
      },
      {
        "id": "ksh012-khk-7-8y",
        "size": "7-8Y",
        "color": "Khaki Sand",
        "colorHex": "#BFA782",
        "stock": 8,
        "sku": "KSH012-KHK-7-8Y"
      },
      {
        "id": "ksh012-khk-9-10y",
        "size": "9-10Y",
        "color": "Khaki Sand",
        "colorHex": "#BFA782",
        "stock": 6,
        "sku": "KSH012-KHK-9-10Y"
      },
      {
        "id": "ksh012-khk-11-12y",
        "size": "11-12Y",
        "color": "Khaki Sand",
        "colorHex": "#BFA782",
        "stock": 7,
        "sku": "KSH012-KHK-11-12Y"
      },
      {
        "id": "ksh012-olv-2-3y",
        "size": "2-3Y",
        "color": "Olive",
        "colorHex": "#5A634A",
        "stock": 9,
        "sku": "KSH012-OLV-2-3Y"
      },
      {
        "id": "ksh012-olv-3-4y",
        "size": "3-4Y",
        "color": "Olive",
        "colorHex": "#5A634A",
        "stock": 8,
        "sku": "KSH012-OLV-3-4Y"
      },
      {
        "id": "ksh012-olv-5-6y",
        "size": "5-6Y",
        "color": "Olive",
        "colorHex": "#5A634A",
        "stock": 6,
        "sku": "KSH012-OLV-5-6Y"
      },
      {
        "id": "ksh012-olv-7-8y",
        "size": "7-8Y",
        "color": "Olive",
        "colorHex": "#5A634A",
        "stock": 11,
        "sku": "KSH012-OLV-7-8Y"
      },
      {
        "id": "ksh012-olv-9-10y",
        "size": "9-10Y",
        "color": "Olive",
        "colorHex": "#5A634A",
        "stock": 9,
        "sku": "KSH012-OLV-9-10Y"
      },
      {
        "id": "ksh012-olv-11-12y",
        "size": "11-12Y",
        "color": "Olive",
        "colorHex": "#5A634A",
        "stock": 10,
        "sku": "KSH012-OLV-11-12Y"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": false,
    "bestseller": true,
    "rating": 4.7,
    "reviewCount": 16,
    "createdAt": "2026-11-30T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-13",
    "name": "Kids' Everyday Combed Cotton Tee",
    "nameTa": "குழந்தைகள் காட்டன் டி-ஷர்ட்",
    "slug": "kids-everyday-combed-cotton-tee",
    "description": "Tagless ultra-soft combed cotton T-shirt designed for school weekends, sports, and everyday wear.",
    "category": "kids",
    "subcategory": "Kids' T-Shirts",
    "brand": "VDV Junior",
    "sku": "VDV-KTS-013",
    "images": [
      "/src/assets/images/category_kids_wear_1798215827404.jpg",
      "/src/assets/images/product_denim_trousers_1798215830405.jpg"
    ],
    "regularPrice": 449,
    "sellingPrice": 249,
    "discountPercent": 45,
    "variants": [
      {
        "id": "kts013-wht-2-3y",
        "size": "2-3Y",
        "color": "Chalk White",
        "colorHex": "#F4F2ED",
        "stock": 2,
        "sku": "KTS013-WHT-2-3Y"
      },
      {
        "id": "kts013-wht-3-4y",
        "size": "3-4Y",
        "color": "Chalk White",
        "colorHex": "#F4F2ED",
        "stock": 2,
        "sku": "KTS013-WHT-3-4Y"
      },
      {
        "id": "kts013-wht-5-6y",
        "size": "5-6Y",
        "color": "Chalk White",
        "colorHex": "#F4F2ED",
        "stock": 3,
        "sku": "KTS013-WHT-5-6Y"
      },
      {
        "id": "kts013-wht-7-8y",
        "size": "7-8Y",
        "color": "Chalk White",
        "colorHex": "#F4F2ED",
        "stock": 2,
        "sku": "KTS013-WHT-7-8Y"
      },
      {
        "id": "kts013-wht-9-10y",
        "size": "9-10Y",
        "color": "Chalk White",
        "colorHex": "#F4F2ED",
        "stock": 2,
        "sku": "KTS013-WHT-9-10Y"
      },
      {
        "id": "kts013-wht-11-12y",
        "size": "11-12Y",
        "color": "Chalk White",
        "colorHex": "#F4F2ED",
        "stock": 2,
        "sku": "KTS013-WHT-11-12Y"
      },
      {
        "id": "kts013-ind-2-3y",
        "size": "2-3Y",
        "color": "Soft Indigo",
        "colorHex": "#39557A",
        "stock": 4,
        "sku": "KTS013-IND-2-3Y"
      },
      {
        "id": "kts013-ind-3-4y",
        "size": "3-4Y",
        "color": "Soft Indigo",
        "colorHex": "#39557A",
        "stock": 3,
        "sku": "KTS013-IND-3-4Y"
      },
      {
        "id": "kts013-ind-5-6y",
        "size": "5-6Y",
        "color": "Soft Indigo",
        "colorHex": "#39557A",
        "stock": 2,
        "sku": "KTS013-IND-5-6Y"
      },
      {
        "id": "kts013-ind-7-8y",
        "size": "7-8Y",
        "color": "Soft Indigo",
        "colorHex": "#39557A",
        "stock": 2,
        "sku": "KTS013-IND-7-8Y"
      },
      {
        "id": "kts013-ind-9-10y",
        "size": "9-10Y",
        "color": "Soft Indigo",
        "colorHex": "#39557A",
        "stock": 4,
        "sku": "KTS013-IND-9-10Y"
      },
      {
        "id": "kts013-ind-11-12y",
        "size": "11-12Y",
        "color": "Soft Indigo",
        "colorHex": "#39557A",
        "stock": 2,
        "sku": "KTS013-IND-11-12Y"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": true,
    "bestseller": true,
    "rating": 4.8,
    "reviewCount": 20,
    "createdAt": "2026-12-19T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-14",
    "name": "Handcrafted Tan Leather Chappals",
    "nameTa": "கைவினை டான் லெதர் செருப்பு",
    "slug": "handcrafted-tan-leather-chappals",
    "description": "Signature Shoe Mart kolhapuri-inspired tan leather slip-on chappals featuring braided straps and cushioned footbed.",
    "category": "footwear",
    "subcategory": "Chappals",
    "brand": "VADIVASAL Shoe Mart",
    "sku": "VDV-FCH-014",
    "images": [
      "/src/assets/images/category_footwear_1798215826264.jpg"
    ],
    "regularPrice": 1299,
    "sellingPrice": 749,
    "discountPercent": 42,
    "variants": [
      {
        "id": "fch014-tan-uk6",
        "size": "UK 6",
        "color": "Saddle Tan",
        "colorHex": "#A86432",
        "stock": 10,
        "sku": "FCH014-TAN-UK 6"
      },
      {
        "id": "fch014-tan-uk7",
        "size": "UK 7",
        "color": "Saddle Tan",
        "colorHex": "#A86432",
        "stock": 10,
        "sku": "FCH014-TAN-UK 7"
      },
      {
        "id": "fch014-tan-uk8",
        "size": "UK 8",
        "color": "Saddle Tan",
        "colorHex": "#A86432",
        "stock": 10,
        "sku": "FCH014-TAN-UK 8"
      },
      {
        "id": "fch014-tan-uk9",
        "size": "UK 9",
        "color": "Saddle Tan",
        "colorHex": "#A86432",
        "stock": 10,
        "sku": "FCH014-TAN-UK 9"
      },
      {
        "id": "fch014-tan-uk10",
        "size": "UK 10",
        "color": "Saddle Tan",
        "colorHex": "#A86432",
        "stock": 10,
        "sku": "FCH014-TAN-UK 10"
      },
      {
        "id": "fch014-tan-uk11",
        "size": "UK 11",
        "color": "Saddle Tan",
        "colorHex": "#A86432",
        "stock": 10,
        "sku": "FCH014-TAN-UK 11"
      },
      {
        "id": "fch014-esp-uk6",
        "size": "UK 6",
        "color": "Espresso",
        "colorHex": "#4A2F22",
        "stock": 10,
        "sku": "FCH014-ESP-UK 6"
      },
      {
        "id": "fch014-esp-uk7",
        "size": "UK 7",
        "color": "Espresso",
        "colorHex": "#4A2F22",
        "stock": 10,
        "sku": "FCH014-ESP-UK 7"
      },
      {
        "id": "fch014-esp-uk8",
        "size": "UK 8",
        "color": "Espresso",
        "colorHex": "#4A2F22",
        "stock": 10,
        "sku": "FCH014-ESP-UK 8"
      },
      {
        "id": "fch014-esp-uk9",
        "size": "UK 9",
        "color": "Espresso",
        "colorHex": "#4A2F22",
        "stock": 10,
        "sku": "FCH014-ESP-UK 9"
      },
      {
        "id": "fch014-esp-uk10",
        "size": "UK 10",
        "color": "Espresso",
        "colorHex": "#4A2F22",
        "stock": 10,
        "sku": "FCH014-ESP-UK 10"
      },
      {
        "id": "fch014-esp-uk11",
        "size": "UK 11",
        "color": "Espresso",
        "colorHex": "#4A2F22",
        "stock": 10,
        "sku": "FCH014-ESP-UK 11"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": true,
    "bestseller": true,
    "rating": 4.9,
    "reviewCount": 33,
    "createdAt": "2026-12-07T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-15",
    "name": "Minimalist Suede-Trim Court Sneakers",
    "nameTa": "வெள்ளை கேஷுவல் ஸ்னீக்கர்ஸ்",
    "slug": "minimalist-suede-trim-court-sneakers",
    "description": "Clean white leather-look court sneakers accented with warm stone suede panels and stitched rubber cup sole.",
    "category": "footwear",
    "subcategory": "Casual Shoes",
    "brand": "VADIVASAL Shoe Mart",
    "sku": "VDV-FCS-015",
    "images": [
      "/src/assets/images/category_footwear_1798215826264.jpg"
    ],
    "regularPrice": 1999,
    "sellingPrice": 1299,
    "discountPercent": 35,
    "variants": [
      {
        "id": "fcs015-ivr-uk6",
        "size": "UK 6",
        "color": "Ivory & Suede",
        "colorHex": "#E9E6E0",
        "stock": 5,
        "sku": "FCS015-IVR-UK 6"
      },
      {
        "id": "fcs015-ivr-uk7",
        "size": "UK 7",
        "color": "Ivory & Suede",
        "colorHex": "#E9E6E0",
        "stock": 5,
        "sku": "FCS015-IVR-UK 7"
      },
      {
        "id": "fcs015-ivr-uk8",
        "size": "UK 8",
        "color": "Ivory & Suede",
        "colorHex": "#E9E6E0",
        "stock": 5,
        "sku": "FCS015-IVR-UK 8"
      },
      {
        "id": "fcs015-ivr-uk9",
        "size": "UK 9",
        "color": "Ivory & Suede",
        "colorHex": "#E9E6E0",
        "stock": 5,
        "sku": "FCS015-IVR-UK 9"
      },
      {
        "id": "fcs015-ivr-uk10",
        "size": "UK 10",
        "color": "Ivory & Suede",
        "colorHex": "#E9E6E0",
        "stock": 5,
        "sku": "FCS015-IVR-UK 10"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": true,
    "bestseller": true,
    "rating": 4.8,
    "reviewCount": 27,
    "createdAt": "2026-12-14T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-16",
    "name": "Carbon Knit Cushion Running Shoes",
    "nameTa": "ஸ்போர்ட்ஸ் ரன்னிங் ஷூஸ்",
    "slug": "carbon-knit-cushion-running-shoes",
    "description": "Breathable engineered-mesh sports shoes built on a responsive dual-density midsole for daily walks and gym sessions.",
    "category": "footwear",
    "subcategory": "Sports Shoes",
    "brand": "VADIVASAL Shoe Mart",
    "sku": "VDV-FSS-016",
    "images": [
      "/src/assets/images/category_footwear_1798215826264.jpg"
    ],
    "regularPrice": 2299,
    "sellingPrice": 1499,
    "discountPercent": 35,
    "variants": [
      {
        "id": "fss016-chr-uk6",
        "size": "UK 6",
        "color": "Charcoal Mesh",
        "colorHex": "#2F3134",
        "stock": 3,
        "sku": "FSS016-CHR-UK 6"
      },
      {
        "id": "fss016-chr-uk7",
        "size": "UK 7",
        "color": "Charcoal Mesh",
        "colorHex": "#2F3134",
        "stock": 3,
        "sku": "FSS016-CHR-UK 7"
      },
      {
        "id": "fss016-chr-uk8",
        "size": "UK 8",
        "color": "Charcoal Mesh",
        "colorHex": "#2F3134",
        "stock": 3,
        "sku": "FSS016-CHR-UK 8"
      },
      {
        "id": "fss016-chr-uk9",
        "size": "UK 9",
        "color": "Charcoal Mesh",
        "colorHex": "#2F3134",
        "stock": 3,
        "sku": "FSS016-CHR-UK 9"
      },
      {
        "id": "fss016-chr-uk10",
        "size": "UK 10",
        "color": "Charcoal Mesh",
        "colorHex": "#2F3134",
        "stock": 3,
        "sku": "FSS016-CHR-UK 10"
      },
      {
        "id": "fss016-chr-uk11",
        "size": "UK 11",
        "color": "Charcoal Mesh",
        "colorHex": "#2F3134",
        "stock": 3,
        "sku": "FSS016-CHR-UK 11"
      }
    ],
    "status": "active",
    "featured": true,
    "newArrival": false,
    "bestseller": true,
    "rating": 4.7,
    "reviewCount": 19,
    "createdAt": "2026-12-03T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-17",
    "name": "Cotton Twill Weekend Shorts",
    "nameTa": "வீக்கெண்ட் காட்டன் ஷார்ட்ஸ்",
    "slug": "cotton-twill-weekend-shorts",
    "description": "Relaxed knee-length men’s cotton shorts built with deep pockets and soft garment wash for everyday comfort.",
    "category": "men",
    "subcategory": "Shorts",
    "brand": "VDV Classics",
    "sku": "VDV-MSH-017",
    "images": [
      "/src/assets/images/product_denim_trousers_1798215830405.jpg",
      "/src/assets/images/category_mens_wear_1798215826023.jpg"
    ],
    "regularPrice": 899,
    "sellingPrice": 549,
    "discountPercent": 39,
    "variants": [
      {
        "id": "msh017-olv-s",
        "size": "S",
        "color": "Olive",
        "colorHex": "#545F47",
        "stock": 2,
        "sku": "MSH017-OLV-S"
      },
      {
        "id": "msh017-olv-m",
        "size": "M",
        "color": "Olive",
        "colorHex": "#545F47",
        "stock": 2,
        "sku": "MSH017-OLV-M"
      },
      {
        "id": "msh017-olv-l",
        "size": "L",
        "color": "Olive",
        "colorHex": "#545F47",
        "stock": 2,
        "sku": "MSH017-OLV-L"
      },
      {
        "id": "msh017-olv-xl",
        "size": "XL",
        "color": "Olive",
        "colorHex": "#545F47",
        "stock": 2,
        "sku": "MSH017-OLV-XL"
      },
      {
        "id": "msh017-olv-xxl",
        "size": "XXL",
        "color": "Olive",
        "colorHex": "#545F47",
        "stock": 2,
        "sku": "MSH017-OLV-XXL"
      },
      {
        "id": "msh017-nvy-s",
        "size": "S",
        "color": "Navy",
        "colorHex": "#212D40",
        "stock": 3,
        "sku": "MSH017-NVY-S"
      },
      {
        "id": "msh017-nvy-m",
        "size": "M",
        "color": "Navy",
        "colorHex": "#212D40",
        "stock": 2,
        "sku": "MSH017-NVY-M"
      },
      {
        "id": "msh017-nvy-l",
        "size": "L",
        "color": "Navy",
        "colorHex": "#212D40",
        "stock": 3,
        "sku": "MSH017-NVY-L"
      },
      {
        "id": "msh017-nvy-xl",
        "size": "XL",
        "color": "Navy",
        "colorHex": "#212D40",
        "stock": 2,
        "sku": "MSH017-NVY-XL"
      },
      {
        "id": "msh017-nvy-xxl",
        "size": "XXL",
        "color": "Navy",
        "colorHex": "#212D40",
        "stock": 2,
        "sku": "MSH017-NVY-XXL"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": false,
    "bestseller": false,
    "rating": 4.5,
    "reviewCount": 9,
    "createdAt": "2026-11-10T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  },
  {
    "id": "prod-18",
    "name": "Grand Opening Campaign Shirt",
    "nameTa": "திறப்பு விழா சிறப்பு சட்டை",
    "slug": "grand-opening-campaign-shirt",
    "description": "Selected cotton casual shirt included in VADIVASAL Kalayarkoil promotional offer campaigns (₹1, ₹49, ₹99). Eligibility terms apply and Instagram follow/tag conditions are verified manually before dispatch.",
    "category": "men",
    "subcategory": "Branded Clothing",
    "brand": "VADIVASAL Promo",
    "sku": "VDV-PRM-018",
    "images": [
      "/src/assets/images/product_shirt_showcase_1798215828393.jpg",
      "/assets/aistudio/IMG_20261225_214322_4b1d75bb.jpg"
    ],
    "regularPrice": 699,
    "sellingPrice": 99,
    "discountPercent": 86,
    "variants": [
      {
        "id": "prm018-chk-m",
        "size": "M",
        "color": "Assorted Check",
        "colorHex": "#2C4257",
        "stock": 2,
        "sku": "PRM018-CHK-M"
      },
      {
        "id": "prm018-chk-l",
        "size": "L",
        "color": "Assorted Check",
        "colorHex": "#2C4257",
        "stock": 3,
        "sku": "PRM018-CHK-L"
      },
      {
        "id": "prm018-chk-xl",
        "size": "XL",
        "color": "Assorted Check",
        "colorHex": "#2C4257",
        "stock": 2,
        "sku": "PRM018-CHK-XL"
      },
      {
        "id": "prm018-chk-xxl",
        "size": "XXL",
        "color": "Assorted Check",
        "colorHex": "#2C4257",
        "stock": 2,
        "sku": "PRM018-CHK-XXL"
      },
      {
        "id": "prm018-ter-m",
        "size": "M",
        "color": "Terracotta",
        "colorHex": "#C0663E",
        "stock": 4,
        "sku": "PRM018-TER-M"
      },
      {
        "id": "prm018-ter-l",
        "size": "L",
        "color": "Terracotta",
        "colorHex": "#C0663E",
        "stock": 2,
        "sku": "PRM018-TER-L"
      },
      {
        "id": "prm018-ter-xl",
        "size": "XL",
        "color": "Terracotta",
        "colorHex": "#C0663E",
        "stock": 2,
        "sku": "PRM018-TER-XL"
      },
      {
        "id": "prm018-ter-xxl",
        "size": "XXL",
        "color": "Terracotta",
        "colorHex": "#C0663E",
        "stock": 2,
        "sku": "PRM018-TER-XXL"
      }
    ],
    "status": "active",
    "featured": false,
    "newArrival": true,
    "bestseller": false,
    "offerTag": "₹1 / ₹49 / ₹99 Campaign Eligible",
    "offerCampaignId": "cpn-open1",
    "rating": 4.8,
    "reviewCount": 12,
    "createdAt": "2026-12-23T16:57:44.678Z",
    "updatedAt": "2026-12-25T16:57:44.675Z"
  }
];

export const FALLBACK_CATEGORIES: Category[] = [
  {
    "id": "cat-men",
    "slug": "men",
    "name": "Men's Wear",
    "nameTa": "ஆண்கள் ஆடைகள்",
    "description": "Crisp formal shirts, relaxed casual linen, polos, denim, and everyday trousers tailored for South Indian comfort.",
    "image": "/src/assets/images/category_mens_wear_1798215826023.jpg",
    "subcategories": [
      "Casual Shirts",
      "Formal Shirts",
      "T-Shirts",
      "Polo T-Shirts",
      "Jeans",
      "Formal Pants",
      "Casual Pants",
      "Shorts",
      "Traditional Wear",
      "Branded Clothing"
    ],
    "displayOrder": 1,
    "active": true
  },
  {
    "id": "cat-kids",
    "slug": "kids",
    "name": "Kids' Wear",
    "nameTa": "குழந்தைகள் ஆடைகள்",
    "description": "Breathable cotton shirts, playful everyday tees, durable shorts, and festive sets crafted for growing kids.",
    "image": "/src/assets/images/category_kids_wear_1798215827404.jpg",
    "subcategories": [
      "Boys' Clothing",
      "Girls' Clothing",
      "Kids' T-Shirts",
      "Kids' Shirts",
      "Kids' Pants",
      "Kids' Shorts",
      "Kids' Festive Wear"
    ],
    "displayOrder": 2,
    "active": true
  },
  {
    "id": "cat-footwear",
    "slug": "footwear",
    "name": "Footwear",
    "nameTa": "ஷூ மார்ட் & காலணிகள்",
    "description": "From our in-store Shoe Mart — handcrafted tan chappals, everyday sandals, minimal sneakers, and running shoes.",
    "image": "/src/assets/images/category_footwear_1798215826264.jpg",
    "subcategories": [
      "Men's Shoes",
      "Casual Shoes",
      "Sports Shoes",
      "Sandals",
      "Chappals",
      "Kids' Footwear"
    ],
    "displayOrder": 3,
    "active": true
  }
];

export const FALLBACK_COUPONS: Coupon[] = [
  {
    "id": "cpn-open1",
    "code": "INSTA1",
    "title": "₹1 Grand Opening Shirt Offer",
    "titleTa": "₹1 திறப்பு விழா சட்டை சலுகை",
    "description": "Promotional shirt offer at ₹1 for customers who follow our Instagram page and tag 5 friends. Subject to manual verification and campaign stock.",
    "type": "special_price",
    "value": 1,
    "minPurchase": 0,
    "scope": "product",
    "targetProductIds": [
      "prod-18",
      "prod-2",
      "prod-4"
    ],
    "requiresInstagramFollow": true,
    "requiresInstagramTagCount": 5,
    "terms": "Requires Instagram follow & tagging 5 friends. Verified manually by store staff before dispatch. One promotional item per eligible customer; limited campaign stock.",
    "startDate": "2026-12-23T16:57:44.678Z",
    "endDate": "2027-01-24T16:57:44.678Z",
    "usageLimit": 100,
    "usedCount": 12,
    "active": true,
    "posterHighlightPrice": 1
  },
  {
    "id": "cpn-open49",
    "code": "INSTA49",
    "title": "₹49 Instagram Follow Offer",
    "titleTa": "₹49 இன்ஸ்டாகிராம் ஃபாலோ சலுகை",
    "description": "Special ₹49 promotional shirt offer on following the store Instagram handle. Manually verified by store staff.",
    "type": "special_price",
    "value": 49,
    "minPurchase": 0,
    "scope": "product",
    "targetProductIds": [
      "prod-18",
      "prod-2",
      "prod-4"
    ],
    "requiresInstagramFollow": true,
    "requiresInstagramTagCount": 0,
    "terms": "Customer must submit their Instagram handle at checkout for manual staff verification. Valid while promotional stock lasts.",
    "startDate": "2026-12-23T16:57:44.678Z",
    "endDate": "2027-01-24T16:57:44.678Z",
    "usageLimit": 200,
    "usedCount": 28,
    "active": true,
    "posterHighlightPrice": 49
  },
  {
    "id": "cpn-open99",
    "code": "OPEN99",
    "title": "₹99 Opening Special Offer",
    "titleTa": "₹99 சிறப்பு திறப்பு விழா விலை",
    "description": "Opening special flat ₹99 offer on selected casual shirts during campaign dates.",
    "type": "special_price",
    "value": 99,
    "minPurchase": 0,
    "scope": "product",
    "targetProductIds": [
      "prod-18",
      "prod-2",
      "prod-4"
    ],
    "requiresInstagramFollow": false,
    "requiresInstagramTagCount": 0,
    "terms": "Available on campaign-tagged shirt SKUs during active dates configured in Admin.",
    "startDate": "2026-12-23T16:57:44.678Z",
    "endDate": "2027-01-24T16:57:44.678Z",
    "usageLimit": 300,
    "usedCount": 44,
    "active": true,
    "posterHighlightPrice": 99
  },
  {
    "id": "cpn-combo",
    "code": "VDV10",
    "title": "10% Off Branded Shirt, Pant & Tee Orders",
    "titleTa": "10% தள்ளுபடி சலுகை",
    "description": "Save 10% (up to ₹300) on orders of ₹1,499 or more across men’s wear, kids’ wear, and footwear.",
    "type": "percentage",
    "value": 10,
    "minPurchase": 1499,
    "maxDiscount": 300,
    "scope": "all",
    "requiresInstagramFollow": false,
    "requiresInstagramTagCount": 0,
    "terms": "Minimum cart value ₹1,499. Cannot be stacked with other coupon codes.",
    "startDate": "2026-12-15T16:57:44.678Z",
    "endDate": "2027-02-23T16:57:44.678Z",
    "usageLimit": 500,
    "usedCount": 19,
    "active": true
  }
];

export const FALLBACK_REVIEWS: Review[] = [
  {
    "id": "rev-1",
    "productId": "prod-1",
    "authorName": "Karthikeyan R. (Demo)",
    "rating": 5,
    "title": "Clean linen feel for Kalayarkoil heat",
    "comment": "Picked up the warm ivory shirt in size L. Fabric breathes really well and the collar sits neatly even after washing.",
    "verifiedPurchase": false,
    "isDemoContent": true,
    "createdAt": "2026-12-18T16:57:44.678Z"
  },
  {
    "id": "rev-2",
    "productId": "prod-14",
    "authorName": "Senthil Kumar (Demo)",
    "rating": 5,
    "title": "Sturdy straps and soft sole",
    "comment": "Visited Shoe Mart and ordered the tan chappals. Comfortable right out of the box with zero breaking-in discomfort.",
    "verifiedPurchase": false,
    "isDemoContent": true,
    "createdAt": "2026-12-20T16:57:44.678Z"
  },
  {
    "id": "rev-3",
    "productId": "prod-10",
    "authorName": "Meenakshi S. (Demo)",
    "rating": 5,
    "title": "Great stitching on kids denim shirt",
    "comment": "Soft denim that does not feel stiff on my 6-year-old. True to age-size chart.",
    "verifiedPurchase": false,
    "isDemoContent": true,
    "createdAt": "2026-12-21T16:57:44.678Z"
  }
];
