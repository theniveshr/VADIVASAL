import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Product } from '../types';
import { apiFetch } from '../lib/api';
import type { Lang } from '../lib/i18n';
import ProductCard from './ProductCard';

interface Props {
  lang: Lang;
  initialCategory: string;
  initialOfferOnly?: boolean;
  initialQuery?: string;
  wishlistedIds: string[];
  onSelectProduct: (p: Product) => void;
  onToggleWishlist: (id: string) => void;
  onQuickAdd: (p: Product) => void;
}

export default function CatalogSection({
  lang,
  initialCategory,
  initialOfferOnly = false,
  initialQuery = '',
  wishlistedIds,
  onSelectProduct,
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
  const [sort, setSort] = useState('popular');
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    setCategory(initialCategory || 'all');
    setOfferOnly(initialOfferOnly);
    setSubcategory('');
  }, [initialCategory, initialOfferOnly]);

  useEffect(() => {
    setQuery(initialQuery);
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
    if (query.trim()) params.set('q', query.trim());
    params.set('sort', sort);

    apiFetch<{
      products: Product[];
      facets: { brands: string[]; subcategories: string[]; sizes: string[] };
    }>(`/api/products?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setProducts(res.products);
        setFacets(res.facets);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, subcategory, brand, size, maxPrice, inStock, offerOnly, sort, query]);

  const clearFilters = () => {
    setCategory('all');
    setSubcategory('');
    setBrand('');
    setSize('');
    setMaxPrice(3000);
    setInStock(false);
    setOfferOnly(false);
    setQuery('');
  };

  const titleMap: Record<string, string> = {
    all: lang === 'ta' ? 'அனைத்து ஆடைகள் & காலணிகள்' : 'Complete Collection',
    men: lang === 'ta' ? 'ஆண்கள் ஆடைகள்' : "Men's Wear",
    kids: lang === 'ta' ? 'குழந்தைகள் ஆடைகள்' : "Kids' Wear",
    footwear: lang === 'ta' ? 'ஷூ மார்ட் & காலணிகள்' : 'Footwear & Shoe Mart',
  };

  const filterControls = (
    <div className="space-y-6 text-sm">
      <div>
        <div className="text-xs font-semibold text-[#171717]">Department</div>
        <div className="mt-2.5 flex flex-col gap-1.5">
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
              className={`text-left text-sm transition-colors ${
                category === c.id ? 'font-semibold text-[#E87532]' : 'text-[#66635E] hover:text-[#171717]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[#E2DDD4] pt-5">
        <label className="flex items-center gap-2 text-xs text-[#171717]">
          <input
            type="checkbox"
            checked={offerOnly}
            onChange={(e) => setOfferOnly(e.target.checked)}
            className="accent-[#E87532]"
          />
          <span>Campaign & Offer Items Only</span>
        </label>
        <label className="mt-2.5 flex items-center gap-2 text-xs text-[#171717]">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => setInStock(e.target.checked)}
            className="accent-[#E87532]"
          />
          <span>In Stock Only</span>
        </label>
      </div>

      <div className="border-t border-[#E2DDD4] pt-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#171717]">Max Price</span>
          <span className="tabular-nums text-[#66635E]">₹{maxPrice}</span>
        </div>
        <input
          type="range"
          min={200}
          max={3000}
          step={100}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="mt-2 w-full accent-[#E87532]"
        />
      </div>

      {facets.brands.length > 0 && (
        <div className="border-t border-[#E2DDD4] pt-5">
          <div className="text-xs font-semibold text-[#171717]">Brand</div>
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="mt-2 w-full border border-[#E2DDD4] bg-white px-3 py-2 text-xs outline-none focus:border-[#171717]"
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
        <div className="border-t border-[#E2DDD4] pt-5">
          <div className="text-xs font-semibold text-[#171717]">Subcategory</div>
          <select
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            className="mt-2 w-full border border-[#E2DDD4] bg-white px-3 py-2 text-xs outline-none focus:border-[#171717]"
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
        <div className="border-t border-[#E2DDD4] pt-5">
          <div className="text-xs font-semibold text-[#171717]">Size</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {facets.sizes.slice(0, 14).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSize(size === sz ? '' : sz)}
                className={`border px-2.5 py-1 text-xs tabular-nums transition-colors ${
                  size === sz
                    ? 'border-[#171717] bg-[#171717] text-white'
                    : 'border-[#E2DDD4] bg-white text-[#171717] hover:border-[#171717]'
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
        className="w-full border border-[#E2DDD4] py-2 text-xs font-medium text-[#171717] hover:bg-[#EFECE6]"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <section className="mx-auto max-w-7xl px-6 py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2DDD4] pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs text-[#66635E]">
            {offerOnly ? 'Special Campaign Catalog' : 'VADIVASAL Storefront'}
          </p>
          <h1 className="mt-1 font-display text-3xl text-[#171717] md:text-4xl">
            {offerOnly ? 'Offer & Campaign Items' : titleMap[category] || titleMap.all}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66635E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shirts, jeans, shoes..."
              className="h-10 w-56 border border-[#E2DDD4] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#171717]"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="h-10 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
          >
            <option value="popular">Sort: Popular</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="discount">Biggest Discount</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex h-10 items-center gap-2 border border-[#E2DDD4] bg-white px-4 text-xs font-medium lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{filterControls}</aside>

        <div className="lg:col-span-9">
          <div className="mb-4 text-xs text-[#66635E] tabular-nums">
            Showing {products.length} {products.length === 1 ? 'product' : 'products'}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-[4/5] animate-pulse bg-[#EFECE6]" />
                  <div className="h-4 w-2/3 animate-pulse bg-[#EFECE6]" />
                  <div className="h-4 w-1/3 animate-pulse bg-[#EFECE6]" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-[#E2DDD4] bg-white py-16 text-center">
              <p className="font-display text-xl text-[#171717]">No items match your filters</p>
              <p className="mt-2 text-sm text-[#66635E]">Try broadening your price range or clearing search terms.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 bg-[#171717] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#E87532]"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  wishlisted={wishlistedIds.includes(p.id)}
                  onSelect={onSelectProduct}
                  onToggleWishlist={onToggleWishlist}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-[#F8F6F1] p-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-xl">Filters</h2>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterControls}
          </div>
        </div>
      )}
    </section>
  );
}
