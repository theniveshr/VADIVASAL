import type { Product } from '../types';
import { getProductHighlightsSpecs } from '../lib/productImages';
import SafeImage from './SafeImage';

interface Props {
  product: Product;
  selectedColor: string;
  colorHex?: string;
  frontImageSrc?: string;
  compact?: boolean;
}

export default function ProductHighlightsSlide({
  product,
  selectedColor,
  colorHex,
  frontImageSrc,
  compact = false,
}: Props) {
  const specs = getProductHighlightsSpecs(product);
  const categoryUpper = `${product.category.toUpperCase()} · ${product.subcategory.toUpperCase()}`;

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#F7F5F0] p-4 text-[#1E293B] sm:p-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5E0D8] pb-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#888888]">
            PRODUCT HIGHLIGHTS · {categoryUpper}
          </p>
          <h3 className={`mt-1 font-display font-bold leading-tight text-[#264B82] ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
            {product.name}
          </h3>
        </div>
        {selectedColor && (
          <div className="inline-flex items-center gap-1.5 border border-[#E5E0D8] bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#264B82]">
            {colorHex && <span className="h-3 w-3 border border-black/15" style={{ backgroundColor: colorHex }} />}
            <span>{selectedColor}</span>
          </div>
        )}
      </div>

      {/* Main Split: Front Product Reference + Annotated Feature Callouts */}
      <div className="my-auto grid items-center gap-4 py-3 sm:grid-cols-12">
        <div className="relative flex items-center justify-center sm:col-span-6">
          <div className="relative aspect-[3/4] w-full max-w-[230px] overflow-hidden border border-[#E5E0D8] bg-white">
            {frontImageSrc ? (
              <SafeImage
                src={frontImageSrc}
                alt={`${product.name} ${selectedColor} highlights`}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                <span
                  className="h-12 w-12 border border-black/15"
                  style={{ backgroundColor: colorHex || '#E5E0D8' }}
                />
                <span className="text-[10px] uppercase tracking-wider text-[#888888]">{selectedColor}</span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2.5 sm:col-span-6">
          {specs.map((row, idx) => (
            <div key={row.label} className="relative border-l-2 border-[#264B82] bg-white px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#888888]">
                  0{idx + 1} · {row.label}
                </span>
              </div>
              <p className={`mt-0.5 font-semibold text-[#1E293B] ${compact ? 'text-xs' : 'text-sm'}`}>
                {row.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Brand & SKU Stamp */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-2.5 text-[10px] uppercase tracking-[0.16em] text-[#888888]">
        <span>{product.brand}</span>
        <span className="font-mono">SKU: {product.sku}</span>
      </div>
    </div>
  );
}
