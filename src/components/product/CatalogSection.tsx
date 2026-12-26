import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Coupon, Product } from '@/types';
import { apiFetch } from '@/services/api';
import type { Lang } from '@/data/i18n';
import GrandOpeningOffersSection from '@/components/home/GrandOpeningOffersSection';
import ProductCard from '@/components/product/ProductCard';

interface Props {
  lang: Lang;
  initialCategory: string;
  initialOfferOnly?: boolean;
  initialNewArrival?: boolean;
  initialQuery?: string;
  initialCouponCode?: string;
  coupons?: Coupon[];
  copiedCoupon?: string | null;
  onCopyCoupon?: (code: string) => void;
  wishlistedIds: string[];
  onGoHome: () => void;
  onSelectProduct: (p: Product) => void;
  onQuickView?: (p: Product) => void;
  onOpenReviews?: (p: Product) => void;
  onToggleWishlist: (id: string) => void;
  onQuickAdd: (p: Product) => void;
}

const PAGE_SIZE = 12;

export default function CatalogSection({
  lang,
  initialCategory,
  initialOfferOnly = false,
  initialNewArrival = false,
  initialQuery = '',
  initialCouponCode = '',
  coupons = [],
  copiedCoupon = null,
  onCopyCoupon,
  wishlistedIds,
  onGoHome,
  onSelectProduct,
  onQuickView,
  onOpenReviews,
  onToggleWishlist,
  onQuickAdd,
}: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [facets, setFacets] = useState<{ brands: string[]; subcategories: string[]; sizes: string[] }>({
    brands: [],
    subcategories: [],
    sizes: [],
  });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [category, setCategory] = useState(initialCategory || 'all');
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [maxPrice, setMaxPrice] = useState<number>(3000);
  const [inStock, setInStock] = useState(false);
  const [offerOnly, setOfferOnly] = useState(initialOfferOnly);
  const [newArrivalOnly, setNewArrivalOnly] = useState(initialNewArrival);
  const [sort, setSort] = useState('popular');
  const [query, setQuery] = useState(initialQuery);
  const [couponCode, setCouponCode] = useState(initialCouponCode);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(initialCategory || 'all');
    setOfferOnly(initialOfferOnly);
    setNewArrivalOnly(initialNewArrival);
    setCouponCode(initialCouponCode);
    setSubcategory('');
    setPage(1);
  }, [initialCategory, initialOfferOnly, initialNewArrival, initialCouponCode]);

  useEffect(() => {
    setQuery(initialQuery);
    setPage(1);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (subcategory) params.set('subcategory', subcategory);
    if (brand) params.set('brand', brand);
    if (size) params.set('size', size);
    if (maxPrice < 3000) params.set('maxPrice', String(maxPrice));
    if (inStock) params.set('inStock', 'true');
    if (offerOnly) params.set('offer', 'true');
    if (newArrivalOnly) params.set('newArrival', 'true');
    if (couponCode) params.set('coupon', couponCode);
    if (query.trim()) params.set('q', query.trim());
    params.set('sort', sort);

    apiFetch<{
      products: Product[];
      facets: { brands: string[]; subcategories: string[]; sizes: string[] };
    }>(`/api/products?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setProducts(Array.isArray(res?.products) ? res.products : []);
        setFacets(
          res?.facets && typeof res.facets === 'object'
            ? res.facets
            : { brands: [], subcategories: [], sizes: [] }
        );
        setPage(1);
      })
      .catch(async () => {
        const { FALLBACK_COUPONS, FALLBACK_PRODUCTS } = await import('@/data/fallbackCatalog');
        if (!active) return;
        let filtered = FALLBACK_PRODUCTS.filter((p) => p.status === 'active');
        if (category && category !== 'all') filtered = filtered.filter((p) => p.category === category);
        if (subcategory) filtered = filtered.filter((p) => p.subcategory === subcategory);
        if (brand) filtered = filtered.filter((p) => p.brand === brand);
        if (size) filtered = filtered.filter((p) => p.variants.some((v) => v.size === size));
        if (maxPrice < 3000) filtered = filtered.filter((p) => p.sellingPrice <= maxPrice);
        if (inStock) filtered = filtered.filter((p) => p.variants.some((v) => v.stock > 0));
        if (offerOnly) filtered = filtered.filter((p) => Boolean(p.offerTag || p.offerCampaignId));
        if (newArrivalOnly) filtered = filtered.filter((p) => p.newArrival);
        if (couponCode) {
          const matchedCpn = [...coupons, ...FALLBACK_COUPONS].find(
            (cp) => cp.code.toUpperCase() === couponCode.toUpperCase()
          );
          if (matchedCpn) {
            if (matchedCpn.targetSubcategories && matchedCpn.targetSubcategories.length > 0) {
              filtered = filtered.filter((p) => matchedCpn.targetSubcategories!.includes(p.subcategory));
            } else if (matchedCpn.scope === 'category' && matchedCpn.targetCategory) {
              filtered = filtered.filter((p) => p.category === matchedCpn.targetCategory);
            } else if (matchedCpn.scope === 'product' && matchedCpn.targetProductIds?.length) {
              filtered = filtered.filter((p) => matchedCpn.targetProductIds!.includes(p.id));
            }
          }
        }
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          filtered = filtered.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.brand.toLowerCase().includes(q) ||
              p.subcategory.toLowerCase().includes(q)
          );
        }
        if (sort === 'price_asc') filtered.sort((a, b) => a.sellingPrice - b.sellingPrice);
        else if (sort === 'price_desc') filtered.sort((a, b) => b.sellingPrice - a.sellingPrice);
        else if (sort === 'newest') filtered.sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
        setProducts(filtered);
        setFacets({
          brands: Array.from(new Set(FALLBACK_PRODUCTS.map((p) => p.brand))),
          subcategories: Array.from(new Set(FALLBACK_PRODUCTS.map((p) => p.subcategory))),
          sizes: Array.from(new Set(FALLBACK_PRODUCTS.flatMap((p) => p.variants.map((v) => v.size)))),
        });
        setPage(1);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, subcategory, brand, size, maxPrice, inStock, offerOnly, newArrivalOnly, sort, query, couponCode]);

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return products.slice(start, start + PAGE_SIZE);
  }, [products, page]);

  const clearFilters = () => {
    setCategory('all');
    setSubcategory('');
    setBrand('');
    setSize('');
    setMaxPrice(3000);
    setInStock(false);
    setOfferOnly(false);
    setNewArrivalOnly(false);
    setCouponCode('');
    setQuery('');
    setPage(1);
  };

  const titleMap: Record<string, string> = {
    all: lang === 'ta' ? 'அனைத்து தொகுப்புகள்' : 'THE COMPLETE COLLECTION',
    men: lang === 'ta' ? 'ஆண்கள் ஆடைகள்' : "THE MEN'S COLLECTION",
    kids: lang === 'ta' ? 'குழந்தைகள் ஆடைகள்' : "THE KIDS' COLLECTION",
    footwear: lang === 'ta' ? 'காலணிகள்' : 'FOOTWEAR & SHOE MART',
  };

  const bannerCopy: Record<string, string> = {
    all: 'Considered essentials across menswear, kidswear, and everyday footwear.',
    men: 'Crisp coastal linens, tailored shirting, polos, and structured trousers.',
    kids: 'Breathable everyday cottons and durable sets crafted for growing kids.',
    footwear: 'Minimal leather sandals, chappals, loafers, and clean everyday sneakers.',
  };

  const currentTitle = couponCode
    ? `${couponCode.toUpperCase()} ELIGIBLE PRODUCTS`
    : offerOnly
    ? 'SPECIAL OFFERS'
    : newArrivalOnly
    ? 'NEW ARRIVALS'
    : query.trim()
    ? `SEARCH: "${query.trim().toUpperCase()}"`
    : titleMap[category] || titleMap.all;

  const filterControls = (
    <div className="space-y-6 text-sm">
      <div>
        <div className="text-xs font-medium uppercase tracking-[0.16em] text-[#A65B35]">DEPARTMENT</div>
        <div className="mt-3 flex flex-col gap-2.5">
          {[
            { id: 'all', label: 'All Departments' },
            { id: 'men', label: "Men's Wear" },
            { id: 'kids', label: "Kids' Wear" },
            { id: 'footwear', label: 'Footwear' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.id);
                setSubcategory('');
              }}
              className={`text-left text-[15px] transition-colors ${
                category === c.id ? 'font-medium text-[#111111] underline underline-offset-4' : 'text-[#44413D] hover:text-[#111111]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 border-t border-[#E5E0D8] pt-5">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#111111]">
          <input
            type="checkbox"
            checked={newArrivalOnly}
            onChange={(e) => setNewArrivalOnly(e.target.checked)}
            className="h-4 w-4 accent-[#111111]"
          />
          <span>New Arrivals Only</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#111111]">
          <input
            type="checkbox"
            checked={offerOnly}
            onChange={(e) => setOfferOnly(e.target.checked)}
            className="h-4 w-4 accent-[#E87532]"
          />
          <span>Campaign &amp; Offer Items</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#111111]">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => setInStock(e.target.checked)}
            className="h-4 w-4 accent-[#111111]"
          />
          <span>In Stock Only</span>
        </label>
      </div>

      <div className="border-t border-[#E5E0D8] pt-5">
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em]">
          <span className="text-[#111111]">MAX PRICE</span>
          <span className="tabular-nums text-[#A65B35]">₹{maxPrice}</span>
        </div>
        <input
          type="range"
          min={200}
          max={3000}
          step={100}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="mt-3 w-full accent-[#111111]"
        />
      </div>

      {facets.brands.length > 0 && (
        <div className="border-t border-[#E5E0D8] pt-5">
          <div className="text-xs uppercase tracking-[0.16em] text-[#111111]">BRAND</div>
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="mt-2.5 h-11 w-full rounded-lg border border-[#E5E0D8] bg-white px-3 text-sm outline-none focus:border-[#111111]"
          >
            <option value="">All Brands</option>
            {facets.brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {facets.subcategories.length > 0 && (
        <div className="border-t border-[#E5E0D8] pt-5">
          <div className="text-xs uppercase tracking-[0.16em] text-[#111111]">STYLE</div>
          <select
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            className="mt-2.5 h-11 w-full rounded-lg border border-[#E5E0D8] bg-white px-3 text-sm outline-none focus:border-[#111111]"
          >
            <option value="">All Styles</option>
            {facets.subcategories.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {facets.sizes.length > 0 && (
        <div className="border-t border-[#E5E0D8] pt-5">
          <div className="text-xs uppercase tracking-[0.16em] text-[#111111]">SIZE</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {facets.sizes.slice(0, 16).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSize(size === sz ? '' : sz)}
                className={`rounded-lg border px-3 py-1.5 text-xs tabular-nums transition-colors ${
                  size === sz
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#E5E0D8] bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={clearFilters}
        className="h-11 w-full rounded-lg border border-[#111111] bg-white text-xs uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
      >
        RESET FILTERS
      </button>
    </div>
  );

  return (
    <div className="bg-white pb-20">
      {/* Minimal Editorial Category Header */}
      <section className="border-b border-[#E5E0D8] bg-[#F7F5F0]">
        <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 md:px-10 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#888888]">
            <button type="button" onClick={onGoHome} className="hover:text-[#264B82]">
              HOME
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#264B82]">{currentTitle}</span>
          </nav>

          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h1 className="type-section font-display font-bold text-[#264B82]">{currentTitle}</h1>
              <p className="mt-3 text-base font-light leading-relaxed text-[#888888] md:text-lg">
                {offerOnly
                  ? 'Opening campaign drops from our Kalayarkoil storefront. Terms & manual verification apply.'
                  : newArrivalOnly
                  ? 'Newly arrived menswear, kids apparel, and Shoe Mart footwear.'
                  : bannerCopy[category] || bannerCopy.all}
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6A64]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search collection..."
                  className="h-11 w-full rounded-lg border border-[#E5E0D8] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#111111]"
                />
              </div>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort products"
                className="h-11 min-w-0 flex-1 rounded-lg border border-[#E5E0D8] bg-white px-3.5 text-xs uppercase tracking-wider outline-none focus:border-[#111111] sm:flex-none"
              >
                <option value="popular">SORT: POPULAR</option>
                <option value="newest">SORT: NEWEST</option>
                <option value="price_asc">PRICE: LOW TO HIGH</option>
                <option value="price_desc">PRICE: HIGH TO LOW</option>
                <option value="discount">BIGGEST DISCOUNT</option>
              </select>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex h-11 min-w-[44px] items-center gap-2 rounded-lg border border-[#111111] bg-white px-4 text-xs uppercase tracking-[0.14em] text-[#111111] lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>FILTERS</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Offers Campaign Cards on Offers Page */}
      {offerOnly && onCopyCoupon && (
        <GrandOpeningOffersSection
          lang={lang}
          coupons={coupons}
          products={products}
          copiedCoupon={copiedCoupon}
          onCopyCoupon={onCopyCoupon}
          onViewCouponProducts={(cpn) => {
            setOfferOnly(false);
            setCouponCode(cpn.code);
            document.getElementById('offers-product-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          onExploreOffers={() => {
            document.getElementById('offers-product-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
      )}

      {/* Catalog Grid & Minimal Sidebar */}
      <section id="offers-product-grid" className="mx-auto max-w-[1600px] px-4 pt-10 sm:px-6 md:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24">{filterControls}</div>
          </aside>

          <div className="lg:col-span-9">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEAEA] pb-3.5 text-xs uppercase tracking-[0.14em] text-[#666666] tabular-nums">
              <span>
                {products.length} {products.length === 1 ? 'ITEM' : 'ITEMS'}
              </span>
              {(category !== 'all' || offerOnly || newArrivalOnly || brand || subcategory || size || inStock || maxPrice < 3000 || query) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[11px] text-[#A65B35] underline underline-offset-4 hover:text-[#111111]"
                >
                  CLEAR FILTERS
                </button>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="space-y-3">
                    <div className="aspect-[3/4] animate-pulse rounded-xl bg-[#F7F7F5]" />
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#F7F7F5]" />
                    <div className="h-3.5 w-1/3 animate-pulse rounded bg-[#F7F7F5]" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F5] py-20 text-center">
                <p className="font-display text-3xl text-[#111111]">NO ITEMS FOUND</p>
                <p className="mt-2 text-sm text-[#666666]">Try clearing filters or broadening your price range.</p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-6 rounded-lg bg-[#111111] px-7 py-3 text-xs uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
                >
                  SHOW ALL ITEMS
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {paginatedProducts.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      lang={lang}
                      wishlisted={wishlistedIds.includes(p.id)}
                      onSelect={onSelectProduct}
                      onQuickView={onQuickView}
                      onOpenReviews={onOpenReviews}
                      onToggleWishlist={onToggleWishlist}
                      onQuickAdd={onQuickAdd}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-14 flex items-center justify-center gap-2 border-t border-[#EAEAEA] pt-8">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3.5 text-xs uppercase tracking-wider text-[#111111] disabled:opacity-40 hover:border-[#111111]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>PREV</span>
                    </button>
                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const num = idx + 1;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            setPage(num);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`h-11 min-w-[44px] rounded-lg border text-xs tabular-nums transition-colors ${
                            page === num
                              ? 'border-[#111111] bg-[#111111] text-white'
                              : 'border-[#EAEAEA] bg-white text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={page === totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3.5 text-xs uppercase tracking-wider text-[#111111] disabled:opacity-40 hover:border-[#111111]"
                    >
                      <span>NEXT</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Slide-in Mobile Filter Drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto rounded-r-2xl bg-white p-6"
            >
              <div className="mb-6 flex items-center justify-between border-b border-[#EAEAEA] pb-4">
                <h2 className="font-display text-2xl text-[#111111]">FILTERS</h2>
                <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {filterControls}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
