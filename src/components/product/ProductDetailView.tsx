import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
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
} from 'lucide-react';
import type { Product, Review, SafeUser, StoreSettings } from '@/types';
import { apiFetch, formatINR } from '@/services/api';
import {
  getCategoryGallerySlotLabels,
  getProductDisplayHighlights,
  resolveProductColorImages,
  resolveProductImages,
  resolveProductModelFrontImage,
} from '@/data/productImages';
import type { Lang } from '@/data/i18n';
import ProductCard from '@/components/product/ProductCard';
import ProductImageGallery from '@/components/product/ProductImageGallery';
import StarRating, { GoldenStars, RatingSummaryBreakdown } from '@/components/ui/StarRating';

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
    apiFetch<{ product: Product; reviews: Review[]; related: Product[] }>(`/api/products/${productId}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setReviews(res.reviews);
        setRelated(res.related);
        const firstInStock = res.product.variants.find((v) => v.stock > 0) || res.product.variants[0];
        if (firstInStock) {
          setSelectedColor(firstInStock.color);
          setSelectedSize(firstInStock.size);
        }
        setQty(1);
      })
      .catch(async () => {
        const { FALLBACK_PRODUCTS, FALLBACK_REVIEWS } = await import('@/data/fallbackCatalog');
        if (!active) return;
        const found = FALLBACK_PRODUCTS.find((p) => p.id === productId || p.slug === productId) || null;
        setProduct(found);
        if (found) {
          setReviews(FALLBACK_REVIEWS.filter((r) => r.productId === found.id));
          setRelated(FALLBACK_PRODUCTS.filter((p) => p.id !== found.id && p.category === found.category).slice(0, 4));
          const firstInStock = found.variants.find((v) => v.stock > 0) || found.variants[0];
          if (firstInStock) {
            setSelectedColor(firstInStock.color);
            setSelectedSize(firstInStock.size);
          }
          setQty(1);
        }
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

  // Inject live Product JSON-LD structured data using real product attributes
  useEffect(() => {
    if (!product) return;
    const inStock = product.variants.some((v) => v.stock > 0);
    const liveCount = reviews.length > 0 ? reviews.length : product.reviewCount;
    const liveAvg =
      reviews.length > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
        : product.rating;
    const schema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      sku: product.sku,
      brand: { '@type': 'Brand', name: product.brand || 'VADIVASAL' },
      image: resolveProductImages(product).map((src) =>
        src.startsWith('http') ? src : `${window.location.origin}${src}`
      ),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: product.sellingPrice,
        availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: window.location.href,
      },
    };
    if (liveCount > 0 && liveAvg > 0) {
      schema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: liveAvg,
        reviewCount: liveCount,
      };
    }
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'vadivasal-product-jsonld';
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
    return () => {
      document.getElementById('vadivasal-product-jsonld')?.remove();
    };
  }, [product, reviews]);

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
          className="mt-6 rounded-lg bg-[#111111] px-7 py-3.5 text-xs uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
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
  const exactColorImages = resolveProductColorImages(product, selectedColor);
  const defaultGalleryImages = resolveProductImages(product);
  const isDefaultPreview = exactColorImages.length === 0 && defaultGalleryImages.length > 0;
  const galleryImages = exactColorImages.length > 0 ? exactColorImages : defaultGalleryImages;
  const slotLabels = getCategoryGallerySlotLabels(product.category, product.subcategory);
  const modelFrontImage = resolveProductModelFrontImage(product, selectedColor);
  const highlights = getProductDisplayHighlights(product);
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
    <div className="overflow-x-hidden bg-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 md:py-14">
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

        <div className="grid gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Swipeable Gallery */}
          <div className="min-w-0 lg:col-span-7">
            <ProductImageGallery
              images={galleryImages}
              modelFrontImage={modelFrontImage}
              highlights={highlights}
              product={product}
              title={title}
              selectedColor={selectedColor}
              colorHex={activeVariant?.colorHex}
              slotLabels={slotLabels}
              isDefaultPreview={isDefaultPreview}
            />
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
                <div className="mt-5 rounded-r-lg border-l-2 border-[#E87532] bg-[#F7F5F0] px-4 py-3 text-sm text-[#111111]">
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
                        const firstSize = product.variants.find((v) => v.color === c.name && v.stock > 0);
                        if (firstSize) setSelectedSize(firstSize.size);
                      }}
                      className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                        selectedColor === c.name
                          ? 'border-[#111111] bg-white text-[#111111] ring-1 ring-[#111111]'
                          : 'border-[#E5E0D8] text-[#44413D] hover:border-[#111111]'
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-sm border border-black/15"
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
                        className={`min-w-[58px] rounded-lg border px-3.5 py-2.5 text-sm tabular-nums transition-colors ${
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
                <div className="flex items-center overflow-hidden rounded-lg border border-[#E5E0D8] bg-white">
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
                  className="flex h-13 flex-1 items-center justify-center gap-2 rounded-xl bg-[#111111] px-6 text-[13px] uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#A65B35] disabled:cursor-not-allowed disabled:bg-[#999999]"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{!activeVariant || activeVariant.stock < 1 ? 'OUT OF STOCK' : 'ADD TO BAG'}</span>
                </motion.button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className="flex h-13 w-13 items-center justify-center rounded-xl border border-[#E5E0D8] bg-white text-[#111111] transition-colors hover:border-[#111111]"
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
                className="mt-3 h-13 w-full rounded-xl border border-[#111111] bg-white text-[13px] uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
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
                    className="h-11 min-w-0 flex-1 rounded-lg border border-[#E5E0D8] bg-white px-3.5 text-sm outline-none focus:border-[#111111]"
                  />
                  <button
                    type="submit"
                    disabled={pinLoading}
                    className="h-11 min-w-[44px] shrink-0 rounded-lg bg-[#111111] px-6 text-xs uppercase tracking-[0.16em] text-white hover:bg-[#A65B35]"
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

              <form onSubmit={submitReview} className="space-y-3.5 rounded-xl border border-[#EAEAEA] bg-[#F7F7F5] p-6">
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
                  className="h-10 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-xs outline-none focus:border-[#111111]"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Share fit, fabric, and comfort impressions..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                  className="w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#111111]"
                />
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="h-10 rounded-lg bg-[#111111] px-6 text-[11px] uppercase tracking-[0.16em] text-white hover:bg-[#333333]"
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
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[#EAEAEA] bg-white p-7 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-4">
              <h3 className="font-display text-2xl text-[#111111]">SIZE GUIDE</h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                className="rounded-lg p-1.5 text-[#666666] hover:bg-[#F7F7F5] hover:text-[#111111]"
                aria-label="Close size guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-5 text-xs text-[#111111]">
              <div>
                <div className="uppercase tracking-[0.14em]">MEN&apos;S SHIRTS &amp; TEES (INCHES)</div>
                <div className="mt-2 grid grid-cols-6 overflow-hidden rounded-xl border border-[#EAEAEA] text-center">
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
