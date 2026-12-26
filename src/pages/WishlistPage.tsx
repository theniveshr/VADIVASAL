import { Heart } from 'lucide-react';
import type { Lang } from '@/data/i18n';
import type { Product } from '@/types';
import ProductCard from '@/components/product/ProductCard';

interface WishlistPageProps {
  lang: Lang;
  products: Product[];
  onExploreAll: () => void;
  onSelectProduct: (product: Product, scrollToReviews?: boolean) => void;
  onQuickView: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

/**
 * Saved customer wishlist grid page.
 */
export default function WishlistPage({
  lang,
  products,
  onExploreAll,
  onSelectProduct,
  onQuickView,
  onToggleWishlist,
  onQuickAdd,
}: WishlistPageProps) {
  return (
    <section className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 md:px-10 md:py-16">
      <h1 className="type-section font-display font-bold text-[#264B82]">SAVED WISHLIST</h1>
      {products.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#EAEAEA] bg-[#F7F7F5] py-20 text-center">
          <Heart className="mx-auto h-8 w-8 stroke-[1.25] text-[#888888]" />
          <p className="mt-4 font-display text-2xl font-bold text-[#264B82]">NO SAVED ITEMS YET</p>
          <p className="mt-1.5 text-xs text-[#888888]">Tap the heart icon on any piece to save it for later.</p>
          <button
            type="button"
            onClick={onExploreAll}
            className="mt-6 min-h-[44px] rounded-xl bg-[#111111] px-7 py-3 text-[11px] uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
          >
            EXPLORE COLLECTION
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-3.5 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              lang={lang}
              wishlisted
              onSelect={(prod) => onSelectProduct(prod, false)}
              onQuickView={onQuickView}
              onOpenReviews={(prod) => onSelectProduct(prod, true)}
              onToggleWishlist={onToggleWishlist}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}
    </section>
  );
}
