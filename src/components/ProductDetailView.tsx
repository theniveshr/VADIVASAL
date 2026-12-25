import { useEffect, useState } from 'react';
import { ArrowLeft, Heart, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import type { Product, Review, SafeUser, StoreSettings } from '../types';
import { apiFetch, formatINR } from '../lib/api';
import type { Lang } from '../lib/i18n';
import SafeImage from './SafeImage';
import ProductCard from './ProductCard';

interface Props {
  productId: string;
  lang: Lang;
  settings: StoreSettings;
  user: SafeUser | null;
  wishlistedIds: string[];
  onBack: () => void;
  onSelectProduct: (p: Product) => void;
  onAddToCart: (product: Product, variantId: string, qty: number, openCheckout?: boolean) => void;
  onToggleWishlist: (productId: string) => void;
  onRequireLogin: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export default function ProductDetailView({
  productId,
  lang,
  settings,
  user,
  wishlistedIds,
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
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);

  const [pin, setPin] = useState('');
  const [pinResult, setPinResult] = useState<{ serviceable: boolean; message: string } | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return () => {
      active = false;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="aspect-[4/5] animate-pulse bg-[#EFECE6]" />
          <div className="space-y-4">
            <div className="h-6 w-1/3 animate-pulse bg-[#EFECE6]" />
            <div className="h-10 w-3/4 animate-pulse bg-[#EFECE6]" />
            <div className="h-8 w-1/4 animate-pulse bg-[#EFECE6]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-24 text-center">
        <h2 className="font-display text-3xl text-[#171717]">Product unavailable</h2>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 bg-[#171717] px-6 py-3 text-sm font-medium text-white hover:bg-[#E87532]"
        >
          Back to Collection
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

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-8 inline-flex items-center gap-2 text-sm text-[#66635E] transition-colors hover:text-[#171717]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to catalog</span>
      </button>

      <div className="grid gap-12 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-7">
          <div className="group relative aspect-[4/5] w-full overflow-hidden bg-[#EFECE6]">
            <SafeImage
              src={product.images[activeImage] || product.images[0] || ''}
              alt={title}
              loading="eager"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-110"
            />
          </div>
          {product.images.length > 1 && (
            <div className="mt-4 flex gap-3 overflow-x-auto">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`h-20 w-16 shrink-0 overflow-hidden border transition-colors ${
                    activeImage === i ? 'border-[#171717]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt={`${title} view ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Purchase Module */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center gap-2 text-xs text-[#66635E]">
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{product.subcategory}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h1 className="mt-2 font-display text-3xl leading-tight text-[#171717] md:text-4xl">{title}</h1>

            <div className="mt-4 flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-[#171717]">{formatINR(product.sellingPrice)}</span>
              {product.regularPrice > product.sellingPrice && (
                <>
                  <span className="text-base text-[#66635E] line-through">{formatINR(product.regularPrice)}</span>
                  <span className="text-sm font-medium text-[#C95F20]">Save {product.discountPercent}%</span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-[#66635E]">Inclusive of applicable taxes · INR</p>

            {product.offerTag && (
              <div className="mt-4 border border-[#E2DDD4] bg-[#EFECE6] px-4 py-2.5 text-xs text-[#171717]">
                {product.offerTag} — Apply matching campaign code at checkout if eligible.
              </div>
            )}

            {/* Color selector */}
            <div className="mt-7">
              <div className="flex items-center justify-between text-xs text-[#66635E]">
                <span>Color</span>
                <span className="font-medium text-[#171717]">{selectedColor}</span>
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
                    className={`flex items-center gap-2 border px-3 py-2 text-xs transition-colors ${
                      selectedColor === c.name
                        ? 'border-[#171717] bg-white font-medium text-[#171717]'
                        : 'border-[#E2DDD4] text-[#66635E] hover:border-[#171717]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 border border-black/15"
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
              <div className="flex items-center justify-between text-xs text-[#66635E]">
                <span>Select Size</span>
                <span className="tabular-nums text-[#171717]">
                  {activeVariant ? `${activeVariant.stock} in stock` : 'Select a size'}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {sizesForColor.map((v) => {
                  const disabled = v.stock < 1;
                  const active = activeVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSelectedSize(v.size);
                        setQty(1);
                      }}
                      className={`min-w-[54px] border px-3 py-2.5 text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'border-[#171717] bg-[#171717] text-white'
                          : disabled
                          ? 'cursor-not-allowed border-[#E2DDD4] text-[#66635E]/50 line-through'
                          : 'border-[#E2DDD4] bg-white text-[#171717] hover:border-[#171717]'
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & CTA */}
            <div className="mt-7 flex items-center gap-3">
              <div className="flex items-center border border-[#E2DDD4] bg-white">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-12 w-10 items-center justify-center text-[#171717] hover:bg-[#EFECE6]"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-medium tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(activeVariant?.stock || 1, q + 1))}
                  className="flex h-12 w-10 items-center justify-center text-[#171717] hover:bg-[#EFECE6]"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!activeVariant || activeVariant.stock < 1}
                onClick={() => activeVariant && onAddToCart(product, activeVariant.id, qty, false)}
                className="flex h-12 flex-1 items-center justify-center gap-2 bg-[#171717] px-6 text-sm font-medium text-white transition-colors hover:bg-[#E87532] disabled:cursor-not-allowed disabled:bg-[#999]"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{!activeVariant || activeVariant.stock < 1 ? 'Out of Stock' : 'Add to Bag'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className="flex h-12 w-12 items-center justify-center border border-[#E2DDD4] bg-white text-[#171717] hover:border-[#171717]"
                aria-label="Toggle wishlist"
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#E87532] text-[#E87532]' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock < 1}
              onClick={() => activeVariant && onAddToCart(product, activeVariant.id, qty, true)}
              className="mt-3 h-12 w-full bg-[#E87532] text-sm font-medium text-white transition-colors hover:bg-[#C95F20] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Buy Now — Express Checkout
            </button>

            <p className="mt-6 text-sm leading-relaxed text-[#4E4B46]">{description}</p>

            {/* PIN code delivery estimator */}
            <div className="mt-7 border-t border-[#E2DDD4] pt-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                <Truck className="h-4 w-4 text-[#E87532]" />
                <span>Check delivery estimate</span>
              </div>
              <form onSubmit={checkPincode} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit PIN (e.g. 630551)"
                  className="h-10 flex-1 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
                />
                <button
                  type="submit"
                  disabled={pinLoading}
                  className="h-10 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#E87532]"
                >
                  {pinLoading ? 'Checking...' : 'Check'}
                </button>
              </form>
              {pinResult && (
                <p
                  className={`mt-2 text-xs ${
                    pinResult.serviceable ? 'text-emerald-800' : 'text-[#C95F20]'
                  }`}
                >
                  {pinResult.message}
                </p>
              )}
              <div className="mt-4 space-y-2 text-xs text-[#66635E]">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>{settings.returnPolicyDays}-day exchange/return at our Kalayarkoil store or via courier.</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Secure Razorpay Test Mode checkout & COD where enabled.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-20 border-t border-[#E2DDD4] pt-14">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl text-[#171717]">Customer Reviews</h2>
            <p className="mt-1 text-sm text-[#66635E]">
              Verified-purchase reviews can be submitted after ordering this item. Seed demo entries are labeled.
            </p>
            <form onSubmit={submitReview} className="mt-6 space-y-3 border border-[#E2DDD4] bg-white p-5">
              <div className="text-sm font-medium text-[#171717]">Write a review</div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}
                    aria-label={`${n} stars`}
                    className="p-0.5"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        n <= reviewForm.rating ? 'fill-[#E87532] text-[#E87532]' : 'text-[#D4CEC3]'
                      }`}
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
                className="w-full border border-[#E2DDD4] px-3 py-2 text-sm outline-none focus:border-[#171717]"
              />
              <textarea
                required
                rows={3}
                placeholder="Share fit, fabric, and comfort impressions..."
                value={reviewForm.comment}
                onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                className="w-full border border-[#E2DDD4] px-3 py-2 text-sm outline-none focus:border-[#171717]"
              />
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="bg-[#171717] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#E87532]"
              >
                {reviewSubmitting ? 'Submitting...' : user ? 'Submit Verified Review' : 'Sign In to Review'}
              </button>
            </form>
          </div>

          <div className="space-y-6 lg:col-span-7">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#66635E]">No reviews yet for this product.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="border-b border-[#E2DDD4] pb-5">
                  <div className="flex items-center gap-2 text-xs text-[#66635E]">
                    <span className="font-semibold text-[#171717]">{r.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{r.verifiedPurchase ? 'Verified Purchase' : r.isDemoContent ? 'Demo Seed Review' : 'Review'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-0.5">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-[#E87532] text-[#E87532]" />
                    ))}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[#171717]">{r.title}</h3>
                  <p className="mt-1 text-sm text-[#4E4B46]">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 border-t border-[#E2DDD4] pt-14">
          <h2 className="font-display text-2xl text-[#171717]">You May Also Like</h2>
          <div className="mt-8 grid grid-cols-2 gap-6 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                lang={lang}
                wishlisted={wishlistedIds.includes(p.id)}
                onSelect={onSelectProduct}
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
  );
}
