import { useState } from 'react';
import { Eye, Heart, Plus } from 'lucide-react';
import type { Product } from '@/types';
import { formatINR } from '@/services/api';
import { copy, type Lang } from '@/data/i18n';
import { resolveProductImages } from '@/data/productImages';
import SafeImage from '@/components/ui/SafeImage';
import StarRating from '@/components/ui/StarRating';

interface Props {
  product: Product;
  lang: Lang;
  wishlisted: boolean;
  onSelect: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  onOpenReviews?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

function getCategoryLabel(category: Product['category'], subcategory: string, lang: Lang): string {
  const t = copy[lang];
  const catName =
    category === 'men'
      ? t.navMen
      : category === 'women'
        ? "WOMEN'S WEAR"
        : category === 'kids'
          ? t.navKids
          : category === 'footwear'
            ? t.navFootwear
            : String(category).toUpperCase();
  return subcategory ? `${catName} · ${subcategory}` : catName;
}

export default function ProductCard({
  product,
  lang,
  wishlisted,
  onSelect,
  onQuickView,
  onOpenReviews,
  onToggleWishlist,
  onQuickAdd,
}: Props) {
  const t = copy[lang];
  const [hovered, setHovered] = useState(false);
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const title = lang === 'ta' && product.nameTa ? product.nameTa : product.name;
  const uniqueColors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries());
  const images = resolveProductImages(product);
  const secondaryImg = images[1];
  const categoryLine = getCategoryLabel(product.category, product.subcategory, lang);

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      className="group flex flex-col bg-transparent transition-transform duration-300"
    >
      <div
        onClick={() => onSelect(product)}
        className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-xl bg-[#F4F3EF]"
      >
        <SafeImage
          src={images[0] || ''}
          alt={title}
          maxWidth={480}
          sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 24vw"
          className={`h-full w-full object-cover object-center transition-all duration-700 ease-out ${
            secondaryImg ? 'group-hover:opacity-0' : 'group-hover:scale-[1.04]'
          }`}
        />
        {hovered && secondaryImg && (
          <SafeImage
            src={secondaryImg}
            alt={`${title} alternate view`}
            maxWidth={480}
            sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 24vw"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-0 transition-all duration-700 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
          />
        )}

        {/* Editorial Indicators: NEW badge + campaign offer tag */}
        {(product.newArrival || product.offerTag) && (
          <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {product.newArrival && (
              <span className="rounded-full border border-[#E5E0D8] bg-white/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#264B82]">
                {t.newBadge}
              </span>
            )}
            {product.offerTag && (
              <span className="rounded-full bg-[#E87532] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white">
                {product.offerTag}
              </span>
            )}
          </div>
        )}

        {/* Top-Right Controls: Wishlist + Quick View (44x44px touch targets) */}
        <div className="absolute right-2 top-2 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/95 text-[#264B82] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#264B82]"
          >
            <Heart className={`h-4 w-4 ${wishlisted ? 'fill-[#264B82] text-[#264B82]' : 'stroke-[1.5]'}`} />
          </button>

          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(product);
              }}
              aria-label={`${t.quickView}: ${title}`}
              title={t.quickView}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/95 text-[#264B82] transition-all duration-200 hover:bg-[#264B82] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#264B82] md:opacity-0 md:group-hover:opacity-100"
            >
              <Eye className="h-4 w-4 stroke-[1.5]" />
            </button>
          )}
        </div>

        {/* Add to Bag Bar */}
        {totalStock > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd(product);
            }}
            className="absolute bottom-0 left-0 right-0 flex min-h-[44px] items-center justify-center gap-1.5 border-t border-[#E5E0D8] bg-white/95 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#264B82] transition-all duration-200 hover:bg-[#264B82] hover:text-white focus-visible:opacity-100 md:translate-y-full md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.addToBag}</span>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3.5">
        {/* Category & Subcategory Label */}
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#888888] line-clamp-1">
          {categoryLine}
        </p>

        <div className="mt-1 flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left text-[15px] font-semibold leading-snug tracking-wide text-[#264B82] transition-colors hover:text-[#1E293B] line-clamp-2 sm:text-base"
          >
            {title}
          </button>
        </div>

        <div className="mt-1.5 flex items-baseline gap-2.5 text-[15px] tabular-nums sm:text-[17px]">
          <span className="font-semibold text-[#264B82]">{formatINR(product.sellingPrice)}</span>
          {product.regularPrice > product.sellingPrice && (
            <>
              <span className="text-sm text-[#888888] line-through">{formatINR(product.regularPrice)}</span>
              <span className="text-xs font-semibold text-[#264B82]">−{product.discountPercent}%</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onOpenReviews) onOpenReviews(product);
            else onSelect(product);
          }}
          aria-label="View customer reviews"
          className="mt-1.5 inline-flex text-left transition-opacity hover:opacity-75"
        >
          <StarRating rating={product.rating} reviewCount={product.reviewCount} size="sm" />
        </button>

        <div className="mt-2.5 flex items-center justify-between">
          {uniqueColors.length > 0 ? (
            <div className="flex items-center gap-1.5" aria-label="Available colors">
              {uniqueColors.slice(0, 4).map(([colorName, hex]) => (
                <span
                  key={colorName}
                  title={colorName}
                  className="h-3 w-3 rounded-sm border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
              {uniqueColors.length > 4 && (
                <span className="text-xs text-[#6E6A64]">+{uniqueColors.length - 4}</span>
              )}
            </div>
          ) : (
            <span />
          )}

          {totalStock === 0 && (
            <span className="text-xs uppercase tracking-wider text-[#6E6A64]">
              {t.outOfStock}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
