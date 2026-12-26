import React from 'react';
import { copy, type Lang } from '@/data/i18n';
import type { Coupon, Product, StoreSettings } from '@/types';
import SafeImage from '@/components/ui/SafeImage';
import CinematicHero from '@/components/home/CinematicHero';
import CategorySlideshow from '@/components/home/CategorySlideshow';
import JustArrivedSection from '@/components/home/JustArrivedSection';
import GrandOpeningOffersSection from '@/components/home/GrandOpeningOffersSection';

const HERO_IMG = '/src/assets/images/hero_menswear_editorial_1798215826790.jpg';
const DENIM_IMG = '/src/assets/images/product_denim_trousers_1798215830405.jpg';

interface HomePageProps {
  lang: Lang;
  settings: StoreSettings;
  products: Product[];
  productsLoading: boolean;
  coupons: Coupon[];
  copiedCoupon: string | null;
  wishlistedIds: string[];
  newsletterEmail: string;
  onChangeNewsletterEmail: (value: string) => void;
  onSubmitNewsletter: (e: React.FormEvent) => void;
  onScrollToOffers: () => void;
  onSelectCategory: (category: string) => void;
  onViewNewArrivals: () => void;
  onExploreOffers: () => void;
  onViewCouponProducts: (coupon: Coupon) => void;
  onCopyCoupon: (code: string) => void;
  onSelectProduct: (product: Product, scrollToReviews?: boolean) => void;
  onQuickView: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

/**
 * Editorial storefront landing page composed of Hero, Category Slideshow, Just Arrived, Offers, Story, and Newsletter.
 */
export default function HomePage({
  lang,
  settings,
  products,
  productsLoading,
  coupons,
  copiedCoupon,
  wishlistedIds,
  newsletterEmail,
  onChangeNewsletterEmail,
  onSubmitNewsletter,
  onScrollToOffers,
  onSelectCategory,
  onViewNewArrivals,
  onExploreOffers,
  onViewCouponProducts,
  onCopyCoupon,
  onSelectProduct,
  onQuickView,
  onToggleWishlist,
  onQuickAdd,
}: HomePageProps) {
  const t = copy[lang];

  return (
    <>
      <CinematicHero lang={lang} onShopOpeningOffers={onScrollToOffers} />

      <CategorySlideshow lang={lang} onSelectCategory={onSelectCategory} />

      <JustArrivedSection
        lang={lang}
        products={products}
        loading={productsLoading}
        wishlistedIds={wishlistedIds}
        onViewAll={onViewNewArrivals}
        onSelectProduct={(prod) => onSelectProduct(prod, false)}
        onQuickView={onQuickView}
        onOpenReviews={(prod) => onSelectProduct(prod, true)}
        onToggleWishlist={onToggleWishlist}
        onQuickAdd={onQuickAdd}
      />

      <GrandOpeningOffersSection
        lang={lang}
        coupons={coupons}
        products={products}
        copiedCoupon={copiedCoupon}
        onCopyCoupon={onCopyCoupon}
        onExploreOffers={onExploreOffers}
        onViewCouponProducts={onViewCouponProducts}
      />

      <section className="bg-[#111111] py-20 text-white md:py-24">
        <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 md:px-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#E6D5B8]">THE STORY</p>
            <h2 className="type-section mt-3 font-display text-white">{t.storyTitle}</h2>
            <p className="mt-5 text-base leading-relaxed text-white/80 md:text-lg">{t.storyBody}</p>
            <div className="mt-8 grid grid-cols-2 gap-6 border-t border-white/15 pt-6 text-sm">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-[#E6D5B8]">STORE LOCATION</div>
                <div className="mt-1.5 text-white/85">
                  {settings.town} · {settings.openingHours}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-[#E6D5B8]">DIRECT SUPPORT</div>
                <div className="mt-1.5 font-mono text-white/85">{settings.phones.join(' · ')}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-7">
            <div className="overflow-hidden rounded-xl bg-[#1D1D1D] md:rounded-2xl">
              <SafeImage
                src={DENIM_IMG}
                alt="VADIVASAL tailored trousers and everyday essentials"
                loading="lazy"
                maxWidth={960}
                sizes="(max-width: 1024px) 46vw, 28vw"
                className="aspect-[3/4] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
              />
            </div>
            <div className="pt-10">
              <div className="overflow-hidden rounded-xl bg-[#1D1D1D] md:rounded-2xl">
                <SafeImage
                  src={HERO_IMG}
                  alt="VADIVASAL minimalist menswear lookbook"
                  loading="lazy"
                  maxWidth={960}
                  sizes="(max-width: 1024px) 46vw, 28vw"
                  className="aspect-[3/4] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#E5E0D8] bg-[#F7F5F0] py-16">
        <div className="mx-auto flex max-w-2xl flex-col items-center px-6 text-center">
          <h2 className="font-display text-3xl font-bold text-[#264B82] md:text-4xl">{t.newsletterTitle}</h2>
          <p className="mt-2.5 text-sm font-light tracking-wide text-[#888888] md:text-base">{t.newsletterSub}</p>
          <form onSubmit={onSubmitNewsletter} className="mt-8 flex w-full max-w-md border-b border-[#264B82] pb-2">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => onChangeNewsletterEmail(e.target.value)}
              placeholder="ENTER YOUR EMAIL"
              className="flex-1 bg-transparent text-sm tracking-wide text-[#1E293B] outline-none placeholder:text-[#888888]"
            />
            <button
              type="submit"
              className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82] transition-colors hover:text-[#1E293B]"
            >
              SUBSCRIBE
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
