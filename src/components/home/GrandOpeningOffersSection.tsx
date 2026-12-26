import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Copy, ShieldAlert } from 'lucide-react';
import type { Coupon } from '@/types';
import type { Lang } from '@/data/i18n';

interface Props {
  lang: Lang;
  coupons: Coupon[];
  copiedCoupon: string | null;
  onCopyCoupon: (code: string) => void;
  onExploreOffers: () => void;
}

function getOfferHighlight(coupon: Coupon): string {
  if (coupon.type === 'percentage') return `${coupon.value}% OFF`;
  if (coupon.type === 'fixed') return `₹${coupon.value} OFF`;
  return `₹${coupon.posterHighlightPrice ?? coupon.value}`;
}

export default function GrandOpeningOffersSection({
  lang,
  coupons,
  copiedCoupon,
  onCopyCoupon,
  onExploreOffers,
}: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    const id = window.setTimeout(updateScrollState, 60);
    window.addEventListener('resize', updateScrollState, { passive: true });
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [coupons.length]);

  const handleScroll = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <section
      id="reopening-offers"
      aria-labelledby="grand-opening-offers-heading"
      className="scroll-mt-24 border-y border-[#E5E7EB] bg-white py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-10">
        {/* Top Editorial Campaign Header */}
        <div className="flex flex-col justify-between gap-8 border-b border-[#E5E7EB] pb-10 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p
              className="text-xs font-semibold uppercase tracking-[0.22em] text-[#264B82]"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              GRAND OPENING CAMPAIGNS
            </p>
            <h2
              id="grand-opening-offers-heading"
              className="mt-3 text-3xl font-bold tracking-tight text-[#264B82] sm:text-4xl lg:text-[46px] lg:leading-[1.08]"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              SPECIAL FINDS. EXCEPTIONAL PRICES.
            </h2>
            <p className="mt-4 text-base font-light leading-relaxed text-[#888888]">
              GRAND OPENING campaign drops from our Kalayarkoil storefront. Eligibility, limited stock, and manual
              Instagram verification apply.
            </p>

            {/* Clear manual verification notice */}
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#B8D8F8] bg-[#B8D8F8]/25 px-4 py-3 text-xs leading-relaxed text-[#264B82]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#264B82]" />
              <span>
                Copying or applying a coupon code does not automatically qualify for ₹1 or ₹49 promotional pricing.
                Store staff manually verify Instagram follow &amp; tag requirements before order dispatch.
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleScroll(-1)}
                disabled={!canPrev}
                aria-label="Previous offer"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#D7C5AA] bg-white text-[#264B82] transition-colors hover:border-[#264B82] hover:bg-[#264B82] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll(1)}
                disabled={!canNext}
                aria-label="Next offer"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#D7C5AA] bg-white text-[#264B82] transition-colors hover:border-[#264B82] hover:bg-[#264B82] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={onExploreOffers}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-3 rounded-xl bg-[#264B82] px-7 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#1B3762] sm:flex-initial"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              <span>EXPLORE OFFERS</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Offer Cards Row */}
        {coupons.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-6 py-12 text-center text-sm text-[#888888]">
            No active promotional campaigns are running right now. Check back soon or contact Kalayarkoil store support.
          </div>
        ) : (
          <div
            ref={trackRef}
            onScroll={updateScrollState}
            className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5 lg:gap-6"
          >
            {coupons.map((c) => {
              const remaining = Math.max(0, c.usageLimit - c.usedCount);
              const isCopied = copiedCoupon === c.code;
              const title = lang === 'ta' && c.titleTa ? c.titleTa : c.title;
              const endFormatted = new Date(c.endDate).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
              });

              return (
                <article
                  key={c.id}
                  className="flex w-[78%] shrink-0 snap-start flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-5 transition-colors duration-200 hover:border-[#264B82] sm:w-[46%] sm:p-6 md:w-[32%] lg:w-[23.6%]"
                >
                  <div>
                    {/* Top Row: Offer Amount (Caveat Brush) + Prominent Coupon Code */}
                    <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                      <span
                        className="text-4xl leading-none text-[#264B82]"
                        style={{ fontFamily: "'Kaushan Script', 'Caveat Brush', cursive" }}
                      >
                        {getOfferHighlight(c)}
                      </span>
                      <span className="rounded-md border border-[#B8D8F8] bg-[#B8D8F8]/35 px-3 py-1 font-mono text-xs font-semibold tracking-[0.14em] text-[#264B82]">
                        {c.code}
                      </span>
                    </div>

                    {/* Offer Title */}
                    <h3
                      className="mt-4 text-base font-semibold leading-snug text-[#264B82]"
                      style={{ fontFamily: "'Montserrat', sans-serif" }}
                    >
                      {title}
                    </h3>

                    {/* Eligibility Description */}
                    <p className="mt-2.5 text-sm font-light leading-relaxed text-[#888888]">
                      {c.terms || c.description}
                    </p>
                  </div>

                  <div className="mt-6 space-y-3 pt-4 border-t border-[#E5E7EB]">
                    {/* Dynamic Stock & Manual Verification Meta */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.1em] text-[#888888]">
                      <span>
                        {remaining > 0 ? `${remaining} claims left` : 'Campaign quota full'}
                      </span>
                      <span>Ends {endFormatted}</span>
                    </div>

                    {c.requiresInstagramFollow ? (
                      <div className="rounded-lg bg-[#B8D8F8]/25 px-2.5 py-1.5 text-[11px] font-medium text-[#264B82]">
                        Manual Instagram verification before dispatch
                      </div>
                    ) : c.minPurchase > 0 ? (
                      <div className="rounded-lg bg-[#F9FAFB] px-2.5 py-1.5 text-[11px] font-medium text-[#555555]">
                        Min. cart ₹{c.minPurchase} · No stacking
                      </div>
                    ) : (
                      <div className="rounded-lg bg-[#F9FAFB] px-2.5 py-1.5 text-[11px] font-medium text-[#555555]">
                        Valid on campaign-tagged shirt SKUs
                      </div>
                    )}

                    {/* Copy Code Button */}
                    <button
                      type="button"
                      disabled={remaining === 0}
                      onClick={() => onCopyCoupon(c.code)}
                      className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                        isCopied
                          ? 'border-[#264B82] bg-[#264B82] text-white'
                          : 'border-[#264B82] bg-white text-[#264B82] hover:bg-[#264B82] hover:text-white'
                      } disabled:cursor-not-allowed disabled:opacity-45`}
                      style={{ fontFamily: "'Montserrat', sans-serif" }}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>COPIED</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>COPY CODE</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
