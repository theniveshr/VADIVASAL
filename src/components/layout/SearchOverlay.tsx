import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import type { Product } from '@/types';
import { formatINR } from '@/services/api';
import { copy, type Lang } from '@/data/i18n';
import { resolveProductImages } from '@/data/productImages';
import SafeImage from '@/components/ui/SafeImage';

interface Props {
  open: boolean;
  lang: Lang;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onSubmitSearch: (query: string) => void;
}

export default function SearchOverlay({
  open,
  lang,
  products,
  onClose,
  onSelectProduct,
  onSubmitSearch,
}: Props) {
  const [query, setQuery] = useState('');
  const t = copy[lang];

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        const variantColors = p.variants.map((v) => v.color.toLowerCase()).join(' ');
        const variantSizes = p.variants.map((v) => v.size.toLowerCase()).join(' ');
        return (
          p.name.toLowerCase().includes(q) ||
          (p.nameTa || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          variantColors.includes(q) ||
          variantSizes.includes(q)
        );
      })
      .slice(0, 8);
  }, [query, products]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-white text-[#171717]"
        >
          {/* Top Bar */}
          <div className="border-b border-[#E5E5E5]">
            <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between px-5 md:px-8">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#888888]">{t.searchHeading}</span>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82] hover:text-[#1E293B]"
                aria-label={t.close}
              >
                <span>{t.close}</span>
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[1100px] flex-1 overflow-y-auto px-5 py-10 md:px-8 md:py-14">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitSearch(query);
                onClose();
              }}
              className="flex items-center gap-4 border-b border-[#264B82] pb-3"
            >
              <Search className="h-5 w-5 shrink-0 text-[#264B82] stroke-[1.5]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-transparent text-base text-[#1E293B] placeholder:text-[#888888] outline-none md:text-xl"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs font-semibold uppercase tracking-wider text-[#888888] hover:text-[#264B82]"
                >
                  CLEAR
                </button>
              )}
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#171717] px-5 py-2.5 text-xs uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#333333]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-10">
              {!query.trim() ? (
                <p className="text-sm text-[#888888]">{t.searchPrompt}</p>
              ) : matches.length === 0 ? (
                <div className="rounded-xl border border-[#E5E5E5] bg-[#F7F7F5] px-6 py-12 text-center">
                  <p className="font-display text-3xl font-bold text-[#264B82]">{t.searchEmptyTitle}</p>
                  <p className="mt-2 text-sm text-[#888888]">{t.searchEmptySub}</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
                  {matches.map((p) => {
                    const title = lang === 'ta' && p.nameTa ? p.nameTa : p.name;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProduct(p);
                          onClose();
                        }}
                        className="group flex flex-col text-left"
                      >
                        <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#F7F7F5]">
                          <SafeImage
                            src={resolveProductImages(p)[0] || ''}
                            alt={title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        </div>
                        <span className="mt-3 text-sm font-semibold leading-snug text-[#264B82] line-clamp-2 group-hover:text-[#1E293B]">
                          {title}
                        </span>
                        <span className="mt-1 text-sm font-bold tabular-nums text-[#264B82]">
                          {formatINR(p.sellingPrice)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
