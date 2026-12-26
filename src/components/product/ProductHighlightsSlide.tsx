import { motion } from 'framer-motion';
import type { Product } from '@/types';
import {
  getProductDisplayHighlights,
  isFootwearCategory,
  type ProductSpecRow,
} from '@/data/productImages';
import SafeImage from '@/components/ui/SafeImage';

interface Props {
  product: Product;
  highlights?: ProductSpecRow[];
  modelFrontImage?: string;
  frontImageSrc?: string;
  selectedColor: string;
  colorHex?: string;
  active?: boolean;
  compact?: boolean;
}

export default function ProductHighlightsSlide({
  product,
  highlights,
  modelFrontImage,
  frontImageSrc,
  selectedColor,
  colorHex,
  active = true,
  compact = false,
}: Props) {
  const rows = highlights && highlights.length > 0 ? highlights : getProductDisplayHighlights(product);
  const showcaseImage = modelFrontImage || frontImageSrc || '';
  const isFootwear = isFootwearCategory(product.category, product.subcategory);
  const isEditorialOffset = showcaseImage.includes('hero_menswear_editorial');

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#18181B] text-white md:rounded-2xl">
      {/* Full-bleed Model Front Look (apparel) or Hero Product Shot (footwear) */}
      <div className="absolute inset-0 overflow-hidden">
        {showcaseImage ? (
          <SafeImage
            src={showcaseImage}
            alt={`${product.name} ${selectedColor} front look`}
            draggable={false}
            loading="eager"
            className={`h-full w-full ${
              isFootwear
                ? 'object-cover object-center'
                : isEditorialOffset
                  ? 'object-cover object-[74%_top]'
                  : 'object-cover object-top'
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#232329] p-4 text-center">
            <span
              className="h-12 w-12 rounded-sm border border-white/20"
              style={{ backgroundColor: colorHex || '#333338' }}
            />
            <span className="text-[10px] uppercase tracking-wider text-white/75">{selectedColor}</span>
          </div>
        )}
      </div>

      {/* Soft Left-to-Right Black Fade Shade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.68)_0%,rgba(0,0,0,0.52)_42%,rgba(0,0,0,0.22)_68%,rgba(0,0,0,0)_92%)] sm:bg-[linear-gradient(90deg,rgba(0,0,0,0.65)_0%,rgba(0,0,0,0.48)_40%,rgba(0,0,0,0.18)_66%,rgba(0,0,0,0)_90%)]"
      />

      {/* Left Side: 5 Key Highlights Panel with staggered left slide-in */}
      <div
        className={`relative z-10 flex h-full flex-col justify-between ${
          compact
            ? 'w-[60%] p-3.5 sm:w-[54%] sm:p-5'
            : 'w-[58%] p-3.5 sm:w-[52%] sm:p-6 lg:w-[49%] lg:p-7'
        }`}
      >
        {/* Top Title */}
        <div className="min-w-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/85 sm:text-[10px]">
              KEY HIGHLIGHTS
            </span>
            {selectedColor && (
              <span className="inline-flex items-center gap-1 rounded border border-white/30 bg-black/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white backdrop-blur-[2px]">
                {colorHex && (
                  <span
                    className="h-2 w-2 shrink-0 border border-white/35"
                    style={{ backgroundColor: colorHex }}
                  />
                )}
                <span className="max-w-[84px] truncate">{selectedColor}</span>
              </span>
            )}
          </div>
          <h3
            className={`mt-1 font-display font-bold leading-tight text-white line-clamp-2 ${
              compact ? 'text-base sm:text-xl' : 'text-base sm:text-xl lg:text-2xl'
            }`}
          >
            {product.name}
          </h3>
        </div>

        {/* 5 Stacked Highlights */}
        <div className="my-auto space-y-1.5 py-1 sm:space-y-2.5 lg:space-y-3">
          {rows.slice(0, 5).map((row, idx) => (
            <motion.div
              key={row.label}
              initial={false}
              animate={active ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
              transition={{
                duration: 0.34,
                delay: active ? idx * 0.055 : 0,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="rounded-r-lg border-l-2 border-white/85 bg-black/22 px-2.5 py-1.5 backdrop-blur-[2px] sm:px-3.5 sm:py-2"
            >
              <div className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/80 sm:text-[10px]">
                0{idx + 1} · {row.label}
              </div>
              <p
                className={`mt-0.5 font-semibold leading-snug text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)] line-clamp-2 ${
                  compact ? 'text-[11px] sm:text-xs' : 'text-[11px] sm:text-[13px] lg:text-sm'
                }`}
              >
                {row.value}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Bottom Brand Stamp */}
        <div className="flex items-center justify-between gap-2 text-[9px] font-semibold uppercase tracking-[0.15em] text-white/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)] sm:text-[10px]">
          <span className="truncate">{product.brand}</span>
          <span className="hidden font-mono sm:inline">{product.sku}</span>
        </div>
      </div>
    </div>
  );
}
