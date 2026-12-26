import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Heart, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '@/types';
import { formatINR } from '@/services/api';
import { copy, type Lang } from '@/data/i18n';
import {
  getCategoryGallerySlotLabels,
  getProductDisplayHighlights,
  resolveProductColorImages,
  resolveProductImages,
  resolveProductModelFrontImage,
} from '@/data/productImages';
import SafeImage from '@/components/ui/SafeImage';
import StarRating from '@/components/ui/StarRating';
import ProductHighlightsSlide from '@/components/product/ProductHighlightsSlide';

interface Props {
  product: Product | null;
  lang: Lang;
  wishlisted: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, variantId: string, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
  onViewDetails: (product: Product) => void;
  onOpenReviews?: (product: Product) => void;
}

export default function QuickViewModal({
  product,
  lang,
  wishlisted,
  onClose,
  onAddToCart,
  onToggleWishlist,
  onViewDetails,
  onOpenReviews,
}: Props) {
  const t = copy[lang];
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    if (!product) return;
    const first = product.variants.find((v) => v.stock > 0) || product.variants[0];
    setSelectedColor(first?.color || '');
    setSelectedSize(first?.size || '');
    setActiveImageIdx(0);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const colors = useMemo(() => {
    if (!product) return [];
    return Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries());
  }, [product]);

  const sizesForColor = useMemo(() => {
    if (!product) return [];
    return product.variants.filter((v) => !selectedColor || v.color === selectedColor);
  }, [product, selectedColor]);

  const activeVariant = useMemo(() => {
    if (!product) return undefined;
    return (
      product.variants.find((v) => v.color === selectedColor && v.size === selectedSize) ||
      sizesForColor[0] ||
      product.variants[0]
    );
  }, [product, selectedColor, selectedSize, sizesForColor]);

  const exactColorImages = product ? resolveProductColorImages(product, selectedColor) : [];
  const defaultImages = product ? resolveProductImages(product) : [];
  const isDefaultPreview = exactColorImages.length === 0 && defaultImages.length > 0;
  const images = exactColorImages.length > 0 ? exactColorImages : defaultImages;
  const slotLabels = product ? getCategoryGallerySlotLabels(product.category, product.subcategory) : [];
  const hasCustomHighlightsImg = images.length >= 5;
  const highlightsIndex = hasCustomHighlightsImg ? 4 : images.length;
  const isShowingHighlightsSlide = activeImageIdx === highlightsIndex;
  const frontHighlightSrc = product ? resolveProductModelFrontImage(product, selectedColor) : '';
  const highlights = product ? getProductDisplayHighlights(product) : [];

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ta' && product.nameTa ? product.nameTa : product.name}
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative grid max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white shadow-xl md:grid-cols-12"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E0D8] bg-white text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Left Image Showcase */}
            <div className="bg-[#F4F3EF] p-3 sm:p-4 md:col-span-6">
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl">
                {isShowingHighlightsSlide ? (
                  <ProductHighlightsSlide
                    product={product}
                    highlights={highlights}
                    modelFrontImage={frontHighlightSrc}
                    selectedColor={selectedColor}
                    colorHex={activeVariant?.colorHex}
                    active={isShowingHighlightsSlide}
                    compact
                  />
                ) : images[activeImageIdx] || images[0] ? (
                  <SafeImage
                    src={images[activeImageIdx] || images[0] || ''}
                    alt={lang === 'ta' && product.nameTa ? product.nameTa : product.name}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                    <span
                      className="h-14 w-14 rounded-full border border-black/15"
                      style={{ backgroundColor: activeVariant?.colorHex || '#E5E0D8' }}
                    />
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">
                      {selectedColor ? `${selectedColor} · Photos Coming Soon` : 'Photos Coming Soon'}
                    </p>
                  </div>
                )}
                {product.newArrival && !isShowingHighlightsSlide && (
                  <span className="absolute left-4 top-4 rounded-full border border-[#E5E0D8] bg-white/95 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#111111]">
                    {t.newBadge}
                  </span>
                )}
                {isDefaultPreview && !isShowingHighlightsSlide && selectedColor && (
                  <span className="absolute bottom-3 left-3 rounded-lg border border-[#EAEAEA] bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                    {selectedColor} · Default preview
                  </span>
                )}
              </div>
              <div className="flex gap-2 overflow-x-auto border-t border-[#E5E0D8] bg-white p-3">
                {images.map((img, i) => {
                  if (hasCustomHighlightsImg && i === 4) return null;
                  return (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      title={slotLabels[i] || `View ${i + 1}`}
                      onClick={() => setActiveImageIdx(i)}
                      className={`h-16 w-12 shrink-0 overflow-hidden rounded-lg border transition-colors ${
                        activeImageIdx === i ? 'border-[#264B82] ring-1 ring-[#264B82]' : 'border-[#E5E0D8] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage src={img} alt={slotLabels[i] || ''} className="h-full w-full object-cover object-center" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setActiveImageIdx(highlightsIndex)}
                  className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border px-1 text-center text-[9px] font-bold uppercase tracking-wider transition-colors ${
                    isShowingHighlightsSlide
                      ? 'border-[#264B82] bg-[#264B82] text-white'
                      : 'border-[#E5E0D8] bg-[#FAF8F5] text-[#264B82] hover:border-[#264B82]'
                  }`}
                >
                  <span>Specs</span>
                  <span>Info</span>
                </button>
              </div>
            </div>

            {/* Right Product Details & Variant Controls */}
            <div className="flex flex-col justify-between p-6 md:col-span-6 md:p-8">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#888888]">
                  {(product.category === 'men'
                    ? t.navMen
                    : product.category === 'women'
                      ? "WOMEN'S WEAR"
                      : product.category === 'kids'
                        ? t.navKids
                        : product.category === 'footwear'
                          ? t.navFootwear
                          : String(product.category).toUpperCase()) +
                    (product.subcategory ? ` · ${product.subcategory}` : '')}
                </p>

                <h3 className="mt-2 pr-8 font-display text-2xl font-bold leading-tight text-[#264B82] sm:text-3xl">
                  {lang === 'ta' && product.nameTa ? product.nameTa : product.name}
                </h3>

                <button
                  type="button"
                  onClick={() => (onOpenReviews ? onOpenReviews(product) : onViewDetails(product))}
                  aria-label="View customer reviews"
                  className="mt-2 inline-flex text-left transition-opacity hover:opacity-75"
                >
                  <StarRating rating={product.rating} reviewCount={product.reviewCount} size="sm" />
                </button>

                <div className="mt-3 flex items-baseline gap-3 tabular-nums">
                  <span className="text-xl font-bold text-[#264B82]">{formatINR(product.sellingPrice)}</span>
                  {product.regularPrice > product.sellingPrice && (
                    <>
                      <span className="text-sm text-[#888888] line-through">{formatINR(product.regularPrice)}</span>
                      <span className="text-xs font-semibold text-[#264B82]">−{product.discountPercent}%</span>
                    </>
                  )}
                </div>

                <p className="mt-4 text-sm font-normal leading-relaxed text-[#1E293B]">
                  {lang === 'ta' && product.descriptionTa ? product.descriptionTa : product.description}
                </p>

                {/* Color Selection */}
                {colors.length > 0 && (
                  <div className="mt-5">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#77716A]">
                      Color: <span className="text-[#111111]">{selectedColor}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {colors.map(([colorName, hex]) => (
                        <button
                          key={colorName}
                          type="button"
                          onClick={() => {
                            setSelectedColor(colorName);
                            setActiveImageIdx(0);
                            const match = product.variants.find((v) => v.color === colorName && v.stock > 0);
                            if (match) setSelectedSize(match.size);
                          }}
                          title={colorName}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-all ${
                            selectedColor === colorName ? 'border-[#111111] ring-1 ring-[#111111]' : 'border-[#D7C5AA]'
                          }`}
                        >
                          <span className="h-5 w-5 rounded-sm border border-black/15" style={{ backgroundColor: hex }} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Size Selection */}
                {sizesForColor.length > 0 && (
                  <div className="mt-5">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#77716A]">
                      Size: <span className="text-[#111111]">{selectedSize}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {sizesForColor.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          disabled={v.stock <= 0}
                          onClick={() => setSelectedSize(v.size)}
                          className={`min-w-[44px] rounded-lg border px-3 py-2 text-xs uppercase tracking-wider transition-colors ${
                            v.stock <= 0
                              ? 'cursor-not-allowed border-[#EAEAEA] text-[#B5B0A8] line-through'
                              : selectedSize === v.size
                                ? 'border-[#111111] bg-[#111111] text-white'
                                : 'border-[#D7C5AA] text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          {v.size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 space-y-3 border-t border-[#E5E0D8] pt-5">
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={!activeVariant || activeVariant.stock <= 0}
                    onClick={() => {
                      if (!activeVariant) return;
                      onAddToCart(product, activeVariant.id, 1);
                      onClose();
                    }}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#111111] px-5 text-xs uppercase tracking-[0.2em] text-white transition-colors hover:bg-[#333333] disabled:cursor-not-allowed disabled:bg-[#B5B0A8]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>{activeVariant && activeVariant.stock > 0 ? t.addToBag : t.outOfStock}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#111111] text-[#111111] transition-colors hover:bg-[#F7F7F5]"
                  >
                    <Heart className={`h-4 w-4 ${wishlisted ? 'fill-[#A65B35] text-[#A65B35]' : 'stroke-[1.5]'}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewDetails(product);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5E0D8] py-3 text-xs uppercase tracking-[0.18em] text-[#111111] transition-colors hover:border-[#111111]"
                >
                  <span>{t.viewFullDetails}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
