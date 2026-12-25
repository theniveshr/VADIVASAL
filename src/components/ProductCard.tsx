import { Heart, ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product } from '../types';
import { formatINR } from '../lib/api';
import type { Lang } from '../lib/i18n';
import SafeImage from './SafeImage';

interface Props {
  product: Product;
  lang: Lang;
  wishlisted: boolean;
  onSelect: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export default function ProductCard({
  product,
  lang,
  wishlisted,
  onSelect,
  onToggleWishlist,
  onQuickAdd,
}: Props) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const title = lang === 'ta' && product.nameTa ? product.nameTa : product.name;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="group flex flex-col bg-transparent"
    >
      <div
        onClick={() => onSelect(product)}
        className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden bg-[#EFECE6]"
      >
        <SafeImage
          src={product.images[0] || ''}
          alt={title}
          className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />

        {/* Subtle functional controls revealed cleanly on hover / focus */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#171717] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87532]"
        >
          <Heart className={`h-4 w-4 ${wishlisted ? 'fill-[#E87532] text-[#E87532]' : ''}`} />
        </button>

        {totalStock > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd(product);
            }}
            className="absolute bottom-3 left-3 right-3 flex items-center justify-center gap-2 bg-[#171717]/92 py-2.5 text-xs font-medium text-white opacity-0 transition-all duration-200 hover:bg-[#E87532] focus-visible:opacity-100 group-hover:opacity-100"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{lang === 'ta' ? 'பையில் சேர்' : 'Quick Add'}</span>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3.5">
        <div className="flex items-center gap-1.5 text-xs text-[#66635E]">
          <span className="truncate">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.subcategory}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 text-left text-[15px] font-semibold leading-snug text-[#171717] transition-colors hover:text-[#E87532] line-clamp-2"
        >
          {title}
        </button>

        <div className="mt-auto flex items-baseline gap-2.5 pt-2 tabular-nums">
          <span className="text-[15px] font-semibold text-[#171717]">{formatINR(product.sellingPrice)}</span>
          {product.regularPrice > product.sellingPrice && (
            <>
              <span className="text-xs text-[#66635E] line-through">{formatINR(product.regularPrice)}</span>
              <span className="text-xs font-medium text-[#C95F20]">{product.discountPercent}% off</span>
            </>
          )}
        </div>

        {(product.offerTag || totalStock === 0 || totalStock <= 8) && (
          <p className="mt-1 text-xs text-[#66635E]">
            {totalStock === 0
              ? lang === 'ta'
                ? 'கையிருப்பு இல்லை'
                : 'Currently out of stock'
              : product.offerTag || 'Low stock in selected sizes'}
          </p>
        )}
      </div>
    </motion.article>
  );
}
