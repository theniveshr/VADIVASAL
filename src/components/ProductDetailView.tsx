import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import type { Product, Review, SafeUser, StoreSettings } from '../types';
import { apiFetch, formatINR } from '../lib/api';
import { getCategoryGallerySlotLabels, resolveProductColorImages } from '../lib/productImages';
import type { Lang } from '../lib/i18n';
import SafeImage from './SafeImage';
import ProductCard from './ProductCard';
import StarRating, { GoldenStars, RatingSummaryBreakdown } from './StarRating';
import ProductHighlightsSlide from './ProductHighlightsSlide';

interface Props {
  productId: string;
  scrollToReviews?: boolean;
  lang: Lang;
  settings: StoreSettings;
  user: SafeUser | null;
  wishlistedIds: string[];
  onGoHome: () => void;
  onBack: (category?: string) => void;
  onSelectProduct: (p: Product, scrollToReviews?: boolean) => void;
  onAddToCart: (product: Product, variantId: string, qty: number, openCheckout?: boolean) => void;
  onToggleWishlist: (productId: string) => void;
  onRequireLogin: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export default function ProductDetailView({
  productId,
  scrollToReviews = false,
  lang,
  settings,
  user,
  wishlistedIds,
  onGoHome,
  onBack,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  onRequireLogin,
  onToast,
}: Props) {
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);

  const [pin, setPin] = useState('');
  const [pinResult, setPinResult] = useState<{ serviceable: boolean; message: string } | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setZoomed(false);
    apiFetch<{ product: Product; reviews: Review[]; related: Product[] }>(`/api/products/${productId}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setReviews(res.reviews);
        setRelated(res.related);
        setActiveImage(0);
        const firstInStock = res.product.variants.find((v) => v.stock > 0) || res.product.variants[0];
        if (firstInStock) {
          setSelectedColor(firstInStock.color);
          setSelectedSize(firstInStock.size);
        }
        setQty(1);
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    if (!scrollToReviews) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return () => {
      active = false;
    };
  }, [productId]);

  const scrollToReviewsSection = () => {
    const el = document.getElementById('product-reviews');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if (!scrollToReviews || loading || !product) return;
    const timer = window.setTimeout(scrollToReviewsSection, 90);
    return () => window.clearTimeout(timer);
  }, [scrollToReviews, loading, product?.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="aspect-[3/4] animate-pulse bg-[#F7F7F5] lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <div className="h-5 w-1/3 animate-pulse bg-[#F7F7F5]" />
            <div className="h-10 w-3/4 animate-pulse bg-[#F7F7F5]" />
            <div className="h-7 w-1/4 animate-pulse bg-[#F7F7F5]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-24 text-center">
        <h2 className="font-display text-4xl text-[#111111]">PRODUCT UNAVAILABLE</h2>
        <button
          type="button"
          onClick={() => onBack()}
          className="mt-6 bg-[#111111] px-7 py-3.5 text-xs uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
        >
          BACK TO COLLECTION
        </button>
      </div>
    );
  }

  const colors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()).map(
    ([name, hex]) => ({ name, hex })
  );
  const sizesForColor = product.variants.filter((v) => v.color === selectedColor);
  const activeVariant =
    product.variants.find((v) => v.color === selectedColor && v.size === selectedSize) || sizesForColor[0];
  const galleryImages = resolveProductColorImages(product, selectedColor);
  const slotLabels = getCategoryGallerySlotLabels(product.category, product.subcategory);
  const hasCustomHighlightsImg = galleryImages.length >= 5;
  const highlightsIndex = hasCustomHighlightsImg ? 4 : galleryImages.length;
  const isShowingHighlights = activeImage === highlightsIndex;
  const activeGallerySrc = galleryImages[activeImage] || galleryImages[0] || '';
  const frontHighlightSrc = galleryImages[3] || galleryImages[0] || '';
  const liveReviewCount = reviews.length;
  const liveRating =
    liveReviewCount > 0
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / liveReviewCount).toFixed(1))
      : 0;

  const isWishlisted = wishlistedIds.includes(product.id);
  const title = lang === 'ta' && product.nameTa ? product.nameTa : product.name;
  const description = lang === 'ta' && product.descriptionTa ? product.descriptionTa : product.description;

  const checkPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin.trim())) {
      setPinResult({ serviceable: false, message: 'Enter a valid 6-digit PIN code (e.g. 630551).' });
      return;
    }
    setPinLoading(true);
    try {
      const res = await apiFetch<{ serviceable: boolean; message: string }>('/api/pincode/check', {
        method: 'POST',
        body: JSON.stringify({ pincode: pin.trim() }),
      });
      setPinResult(res);
    } catch (err) {
      setPinResult({ serviceable: false, message: err instanceof Error ? err.message : 'Check failed.' });
    } finally {
      setPinLoading(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    setReviewSubmitting(true);
    try {
      const res = await apiFetch<{ review: Review }>(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify(reviewForm),
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewForm({ rating: 5, title: '', comment: '' });
      onToast('Thank you! Your verified review has been published.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not submit review.', 'error');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const categoryLabel =
    product.category === 'men'
      ? 'MEN'
      : product.category === 'women'
        ? 'WOMEN'
        : product.category === 'kids'
          ? 'KIDS'
          : product.category === 'footwear'
            ? 'FOOTWEAR'
            : product.category.toUpperCase();

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-10 md:py-14">
        {/* Breadcrumb + Back */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D8] pb-4">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.15em] text-[#888888]">
            <button type="button" onClick={onGoHome} className="hover:text-[#264B82]">
              HOME
            </button>
            <span aria-hidden="true">/</span>
            <button type="button" onClick={() => onBack(product.category)} className="hover:text-[#264B82]">
              {categoryLabel}
            </button>
            <span aria-hidden="true">/</span>
            <span className="max-w-[260px] truncate font-semibold text-[#264B82]">{title}</span>
          </nav>

          <button
            type="button"
            onClick={() => onBack(product.category)}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#264B82] transition-colors hover:text-[#1E293B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>BACK TO {categoryLabel}</span>
          </button>
        </div>

        <div className="grid gap-12 lg:grid-cols-12">
          {/* Gallery */}
          <div className="lg:col-span-7">
            <div className="flex flex-col-reverse gap-4 md:flex-row">
              <div className="flex gap-3 overflow-x-auto pb-1 md:w-20 md:flex-col md:pb-0">
                {galleryImages.map((img, i) => {
                  if (hasCustomHighlightsImg && i === 4) return null;
                  return (
                    <button
                      key={`${selectedColor}-${img}-${i}`}
                      type="button"
                      onClick={() => {
                        setActiveImage(i);
                        setZoomed(false);
                      }}
                      title={slotLabels[i] || `View ${i + 1}`}
                      className={`group/thumb relative h-24 w-18 shrink-0 overflow-hidden border transition-all md:h-24 md:w-full ${
                        activeImage === i ? 'border-[#264B82] ring-1 ring-[#264B82]' : 'border-[#EAEAEA] opacity-65 hover:opacity-100'
                      }`}
                    >
                      <SafeImage
                        src={img}
                        alt={`${title} (${selectedColor || 'Default'}) - ${slotLabels[i] || `View ${i + 1}`}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setActiveImage(highlightsIndex);
                    setZoomed(false);
                  }}
                  title="Product Highlights Infographic"
                  className={`flex h-24 w-18 shrink-0 flex-col items-center justify-center border px-1 text-center text-[10px] font-bold uppercase tracking-wider transition-all md:h-24 md:w-full ${
                    isShowingHighlights
                      ? 'border-[#264B82] bg-[#264B82] text-white'
                      : 'border-[#EAEAEA] bg-[#FAF8F5] text-[#264B82] hover:border-[#264B82]'
                  }`}
                >
                  <span>HIGHLIGHTS</span>
                  <span className="mt-0.5 text-[9px] font-normal opacity-80">SPECS</span>
                </button>
              </div>

              <div
                onClick={() => {
                  if (!isShowingHighlights) setZoomed((z) => !z);
                }}
                className={`group relative flex-1 overflow-hidden bg-[#F7F7F5] ${isShowingHighlights ? 'cursor-default' : 'cursor-zoom-in'}`}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${selectedColor}-${activeImage}`}
                    initial={{ opacity: 0.7 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.7 }}
                    transition={{ duration: 0.2 }}
                    className="aspect-[3/4] w-full overflow-hidden"
                  >
                    {isShowingHighlights ? (
                      <ProductHighlightsSlide
                        product={product}
                        selectedColor={selectedColor}
                        colorHex={activeVariant?.colorHex}
                        frontImageSrc={frontHighlightSrc}
                      />
                    ) : activeGallerySrc ? (
                      <SafeImage
                        src={activeGallerySrc}
                        alt={`${title} (${selectedColor || 'Default'})`}
                        loading="eager"
                        className={`h-full w-full object-cover object-center transition-transform duration-500 ease-out ${
                          zoomed ? 'scale-125 cursor-zoom-out' : 'group-hover:scale-105'
                        }`}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center">
                        <span
                          className="h-16 w-16 border border-black/15"
                          style={{ backgroundColor: activeVariant?.colorHex || '#E5E0D8' }}
                        />
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">
                          {selectedColor} · Gallery Pending
                        </p>
                        <p className="max-w-xs text-xs text-[#666666]">
                          Dedicated 5-angle photography for this colour can be uploaded in Admin Console → Products.
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
                {!isShowingHighlights && (
                  <>
                    <span className="pointer-events-none absolute left-4 top-4 border border-[#EAEAEA] bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                      {selectedColor ? `${selectedColor} · ` : ''}
                      {slotLabels[activeImage] || `View ${activeImage + 1}`}
                    </span>
                    {activeGallerySrc && (
                      <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 border border-[#EAEAEA] bg-white/90 px-3 py-1.5 text-[11px] uppercase tracking-wider text-[#111111]">
                        <ZoomIn className="h-3.5 w-3.5" />
                        <span>{zoomed ? 'RESET' : 'ZOOM'}</span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Purchase Module */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#888888]">
                <span className="font-semibold text-[#264B82]">{product.brand}</span>
                <span aria-hidden="true">/</span>
                <span>{product.subcategory}</span>
                <span aria-hidden="true">/</span>
                <span className="font-mono">{product.sku}</span>
              </div>

              <h1 className="mt-3 font-display text-4xl font-bold leading-[1.06] text-[#264B82] md:text-[46px]">{title}</h1>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToReviewsSection}
                  aria-label="Go to customer reviews"
                  className="cursor-pointer text-left transition-opacity hover:opacity-80"
                >
                  <StarRating rating={liveRating} reviewCount={liveReviewCount} size="md" />
                </button>
              </div>

              <div className="mt-5 flex items-baseline gap-3.5 tabular-nums">
                <span className="text-[26px] font-bold text-[#264B82]">{formatINR(product.sellingPrice)}</span>
                {product.regularPrice > product.sellingPrice && (
                  <>
                    <span className="text-lg text-[#888888] line-through">{formatINR(product.regularPrice)}</span>
                    <span className="text-sm font-semibold uppercase tracking-wider text-[#264B82]">
                      −{product.discountPercent}%
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs uppercase tracking-wider text-[#888888]">MRP incl. of all taxes</p>

              {product.offerTag && (
                <div className="mt-5 border-l-2 border-[#E87532] bg-[#F7F5F0] px-4 py-3 text-sm text-[#111111]">
                  <span className="font-medium text-[#E87532]">{product.offerTag}</span> — Apply matching campaign code at checkout.
                </div>
              )}

              {/* Color selector */}
              <div className="mt-7">
                <div className="flex items-center justify-between text-xs uppercase tracking-[0.15em] text-[#44413D]">
                  <span>COLOUR</span>
                  <span className="text-[#111111]">{selectedColor}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setSelectedColor(c.name);
                        setActiveImage(0);
                        setZoomed(false);
                        const firstSize = product.variants.find((v) => v.color === c.name && v.stock > 0);
                        if (firstSize) setSelectedSize(firstSize.size);
                      }}
                      className={`flex items-center gap-2 border px-3.5 py-2.5 text-sm transition-colors ${
                        selectedColor === c.name
                          ? 'border-[#111111] bg-white text-[#111111]'
                          : 'border-[#E5E0D8] text-[#44413D] hover:border-[#111111]'
                      }`}
                    >
                      <span
                        className="h-4 w-4 border border-black/15"
                        style={{ backgroundColor: c.hex }}
                        aria-hidden="true"
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Size selector */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs uppercase tracking-[0.15em] text-[#44413D]">
                  <div className="flex items-center gap-3">
                    <span>SIZE</span>
                    <button
                      type="button"
                      onClick={() => setSizeGuideOpen(true)}
                      className="inline-flex items-center gap-1 text-[#A65B35] underline underline-offset-4 hover:text-[#111111]"
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>SIZE GUIDE</span>
                    </button>
                  </div>
                  <span className="tabular-nums text-[#111111]">
                    {activeVariant ? `${activeVariant.stock} IN STOCK` : 'SELECT SIZE'}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {sizesForColor.map((v) => {
                    const disabled = v.stock < 1;
                    const active = activeVariant?.id === v.id;
                    return (
                      <motion.button
                        key={v.id}
                        type="button"
                        whileTap={!disabled ? { scale: 0.96 } : undefined}
                        disabled={disabled}
                        onClick={() => {
                          setSelectedSize(v.size);
                          setQty(1);
                        }}
                        className={`min-w-[58px] border px-3.5 py-2.5 text-sm tabular-nums transition-colors ${
                          active
                            ? 'border-[#111111] bg-[#111111] text-white'
                            : disabled
                            ? 'cursor-not-allowed border-[#E5E0D8] text-[#999999] line-through'
                            : 'border-[#E5E0D8] bg-white text-[#111111] hover:border-[#111111]'
                        }`}
                      >
                        {v.size}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity & CTA */}
              <div className="mt-8 flex items-center gap-3">
                <div className="flex items-center border border-[#E5E0D8] bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="flex h-13 w-11 items-center justify-center text-[#111111] hover:bg-[#F7F5F0]"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-base tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(activeVariant?.stock || 1, q + 1))}
                    className="flex h-13 w-11 items-center justify-center text-[#111111] hover:bg-[#F7F5F0]"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.99 }}
                  disabled={!activeVariant || activeVariant.stock < 1}
                  onClick={() => activeVariant && onAddToCart(product, activeVariant.id, qty, false)}
                  className="flex h-13 flex-1 items-center justify-center gap-2 bg-[#111111] px-6 text-[13px] uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#A65B35] disabled:cursor-not-allowed disabled:bg-[#999999]"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{!activeVariant || activeVariant.stock < 1 ? 'OUT OF STOCK' : 'ADD TO BAG'}</span>
                </motion.button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className="flex h-13 w-13 items-center justify-center border border-[#E5E0D8] bg-white text-[#111111] transition-colors hover:border-[#111111]"
                  aria-label="Toggle wishlist"
                >
                  <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-[#A65B35] text-[#A65B35]' : ''}`} />
                </button>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.99 }}
                disabled={!activeVariant || activeVariant.stock < 1}
                onClick={() => activeVariant && onAddToCart(product, activeVariant.id, qty, true)}
                className="mt-3 h-13 w-full border border-[#111111] bg-white text-[13px] uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                BUY NOW — EXPRESS CHECKOUT
              </motion.button>

              {!user && (
                <p className="mt-3 text-center text-xs uppercase tracking-wider text-[#6E6A64]">
                  New customer? Adding to bag prompts registration or sign in.
                </p>
              )}

              <p className="mt-7 text-base font-normal leading-relaxed text-[#1E293B]">{description}</p>

              {/* PIN code delivery estimator */}
              <div className="mt-8 border-t border-[#E5E0D8] pt-6">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-[#111111]">
                  <Truck className="h-4 w-4 text-[#A65B35]" />
                  <span>DELIVERY ESTIMATE</span>
                </div>
                <form onSubmit={checkPincode} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit PIN (e.g. 630551)"
                    className="h-11 min-w-0 flex-1 border border-[#E5E0D8] bg-white px-3.5 text-sm outline-none focus:border-[#111111]"
                  />
                  <button
                    type="submit"
                    disabled={pinLoading}
                    className="h-11 min-w-[44px] shrink-0 bg-[#111111] px-6 text-xs uppercase tracking-[0.16em] text-white hover:bg-[#A65B35]"
                  >
                    {pinLoading ? '...' : 'CHECK'}
                  </button>
                </form>
                {pinResult && (
                  <p className={`mt-2.5 text-sm ${pinResult.serviceable ? 'text-emerald-800' : 'text-[#A65B35]'}`}>
                    {pinResult.message}
                  </p>
                )}
                <div className="mt-5 space-y-2.5 text-sm text-[#44413D]">
                  <div className="flex items-center gap-2.5">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#111111]" />
                    <span>{settings.returnPolicyDays}-day exchange or return at Kalayarkoil store or via courier.</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#111111]" />
                    <span>Online Payment Mode &amp; Cash on Delivery where enabled.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews */}
        <section id="product-reviews" className="scroll-mt-24 mt-24 border-t border-[#EAEAEA] pt-16">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <div>
                <h2 className="type-section font-display text-[#264B82]">CUSTOMER REVIEWS</h2>
                <p className="mt-2 text-sm text-[#666666]">
                  Verified-purchase reviews can be submitted after ordering this item.
                </p>
              </div>

              <RatingSummaryBreakdown rating={liveRating} reviews={reviews} />

              <form onSubmit={submitReview} className="space-y-3.5 border border-[#EAEAEA] bg-[#F7F7F5] p-6">
                <div className="text-xs uppercase tracking-[0.16em] text-[#111111]">WRITE A REVIEW</div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}
                      aria-label={`${n} stars`}
                      className="p-0.5"
                    >
                      <Star
                        className="h-4 w-4"
                        style={
                          n <= reviewForm.rating
                            ? { color: '#D6A52A', fill: '#D6A52A' }
                            : { color: '#CCCCCC' }
                        }
                      />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  placeholder="Review headline"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                  className="h-10 w-full border border-[#EAEAEA] bg-white px-3 text-xs outline-none focus:border-[#111111]"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Share fit, fabric, and comfort impressions..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                  className="w-full border border-[#EAEAEA] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#111111]"
                />
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="h-10 bg-[#111111] px-6 text-[11px] uppercase tracking-[0.16em] text-white hover:bg-[#333333]"
                >
                  {reviewSubmitting ? 'SUBMITTING...' : user ? 'SUBMIT REVIEW' : 'SIGN IN TO REVIEW'}
                </button>
              </form>
            </div>

            <div className="space-y-6 lg:col-span-7">
              {reviews.length === 0 ? (
                <p className="text-sm text-[#666666]">No reviews yet for this piece.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="border-b border-[#EAEAEA] pb-6">
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#999999]">
                      <span className="text-[#111111]">{r.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{r.verifiedPurchase ? 'Verified Purchase' : r.isDemoContent ? 'Demo Seed' : 'Review'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                    </div>
                    <div className="mt-2">
                      <GoldenStars rating={r.rating} size="sm" />
                    </div>
                    <h3 className="mt-2 text-sm font-medium text-[#111111]">{r.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#666666]">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-24 border-t border-[#EAEAEA] pt-16">
            <h2 className="type-section font-display text-[#111111]">YOU MAY ALSO LIKE</h2>
            <div className="mt-10 grid grid-cols-2 gap-5 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  wishlisted={wishlistedIds.includes(p.id)}
                  onSelect={(prod) => onSelectProduct(prod)}
                  onOpenReviews={(prod) => onSelectProduct(prod, true)}
                  onToggleWishlist={onToggleWishlist}
                  onQuickAdd={(prod) => {
                    const first = prod.variants.find((v) => v.stock > 0);
                    if (first) onAddToCart(prod, first.id, 1, false);
                  }}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSizeGuideOpen(false)} />
          <div className="relative z-10 w-full max-w-lg border border-[#EAEAEA] bg-white p-7">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-4">
              <h3 className="font-display text-2xl text-[#111111]">SIZE GUIDE</h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                className="p-1 text-[#666666] hover:text-[#111111]"
                aria-label="Close size guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-5 text-xs text-[#111111]">
              <div>
                <div className="uppercase tracking-[0.14em]">MEN&apos;S SHIRTS &amp; TEES (INCHES)</div>
                <div className="mt-2 grid grid-cols-6 border border-[#EAEAEA] text-center">
                  {['SIZE', 'S', 'M', 'L', 'XL', 'XXL'].map((h) => (
                    <div key={h} className="border-b border-[#EAEAEA] bg-[#F7F7F5] py-2 font-medium">
                      {h}
                    </div>
                  ))}
                  {['CHEST', '38"', '40"', '42"', '44"', '46"'].map((v, i) => (
                    <div key={i} className="py-2 tabular-nums text-[#666666]">
                      {v}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="uppercase tracking-[0.14em]">KIDS&apos; WEAR</div>
                <p className="mt-1 text-[#666666]">
                  2Y (1–2 yrs) · 4Y (3–4 yrs) · 6Y (5–6 yrs) · 8Y (7–8 yrs) · 10Y (9–10 yrs) · 12Y (11–12 yrs)
                </p>
              </div>
              <div>
                <div className="uppercase tracking-[0.14em]">FOOTWEAR (UK / INDIA)</div>
                <p className="mt-1 text-[#666666]">
                  UK 6 (25.0 cm) · UK 7 (25.8 cm) · UK 8 (26.6 cm) · UK 9 (27.5 cm) · UK 10 (28.3 cm)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
