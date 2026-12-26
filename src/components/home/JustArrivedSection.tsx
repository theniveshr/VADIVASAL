import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '@/types';
import { copy, type Lang } from '@/data/i18n';
import ProductCard from '@/components/product/ProductCard';

interface Props {
  lang: Lang;
  products: Product[];
  loading: boolean;
  wishlistedIds: string[];
  onViewAll: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onOpenReviews?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

type CategoryFilter = 'all' | 'men' | 'kids' | 'footwear';

export default function JustArrivedSection({
  lang,
  products,
  loading,
  wishlistedIds,
  onViewAll,
  onSelectProduct,
  onQuickView,
  onOpenReviews,
  onToggleWishlist,
  onQuickAdd,
}: Props) {
  const t = copy[lang];
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const filteredProducts = useMemo(() => {
    const base = products.filter((p) => p.newArrival);
    const pool = base.length > 0 ? base : products;
    if (activeCategory === 'all') return pool;
    const catFiltered = pool.filter((p) => p.category === activeCategory);
    if (catFiltered.length > 0) return catFiltered;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  const updateScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    const el = trackRef.current;
    if (el) {
      el.scrollTo({ left: 0, behavior: 'auto' });
    }
    const id = window.setTimeout(updateScrollState, 60);
    return () => window.clearTimeout(id);
  }, [activeCategory, filteredProducts.length]);

  useEffect(() => {
    window.addEventListener('resize', updateScrollState, { passive: true });
    return () => window.removeEventListener('resize', updateScrollState);
  }, []);

  const handleScroll = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const categoryTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: t.allCategories },
    { id: 'men', label: t.navMen },
    { id: 'kids', label: t.navKids },
    { id: 'footwear', label: t.navFootwear },
  ];

  return (
    <section
      aria-labelledby="just-arrived-heading"
      className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 md:px-10 md:py-24"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-6">
        <div>
          <h2 id="just-arrived-heading" className="type-section font-display font-bold text-[#264B82]">
            {t.newArrivalsTitle}
          </h2>
          <p className="mt-2 text-base font-light text-[#888888]">{t.newArrivalsSub}</p>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="border-b border-[#264B82] pb-1 text-[13px] font-semibold uppercase tracking-[0.18em] text-[#264B82] transition-colors hover:border-[#1E293B] hover:text-[#1E293B]"
        >
          {t.viewAll}
        </button>
      </div>

      {/* Category Filters & Previous / Next Carousel Navigation */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter new arrivals by category">
          {categoryTabs.map((tab) => {
            const selected = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveCategory(tab.id)}
                className={`rounded-lg border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                  selected
                    ? 'border-[#264B82] bg-[#264B82] text-white'
                    : 'border-[#E5E0D8] bg-white text-[#888888] hover:border-[#264B82] hover:text-[#264B82]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleScroll(-1)}
            disabled={!canPrev}
            aria-label={t.previousLabel}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D7C5AA] bg-white text-[#264B82] transition-colors hover:border-[#264B82] hover:bg-[#264B82] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#D7C5AA] disabled:hover:bg-white disabled:hover:text-[#264B82]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleScroll(1)}
            disabled={!canNext}
            aria-label={t.nextLabel}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D7C5AA] bg-white text-[#264B82] transition-colors hover:border-[#264B82] hover:bg-[#264B82] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#D7C5AA] disabled:hover:bg-white disabled:hover:text-[#264B82]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Editorial Product Carousel */}
      {loading && products.length === 0 ? (
        <div className="mt-8 flex gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-7">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="w-[68%] shrink-0 animate-pulse sm:w-[46%] md:w-[31.5%] lg:w-[23.3%]">
              <div className="aspect-[3/4] w-full rounded-xl bg-[#F4F3EF]" />
              <div className="mt-3 h-3 w-24 rounded bg-[#EAEAEA]" />
              <div className="mt-2 h-4 w-3/4 rounded bg-[#EAEAEA]" />
              <div className="mt-2 h-4 w-1/3 rounded bg-[#EAEAEA]" />
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScrollState}
          className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-7"
        >
          {filteredProducts.slice(0, 10).map((product) => (
            <div
              key={product.id}
              className="w-[68%] shrink-0 snap-start sm:w-[46%] md:w-[31.5%] lg:w-[23.3%]"
            >
              <ProductCard
                product={product}
                lang={lang}
                wishlisted={wishlistedIds.includes(product.id)}
                onSelect={onSelectProduct}
                onQuickView={onQuickView}
                onOpenReviews={onOpenReviews}
                onToggleWishlist={onToggleWishlist}
                onQuickAdd={onQuickAdd}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
