import { copy, type Lang } from '@/data/i18n';
import type { AppView } from '@/routes/AppRoutes';
import type { StoreSettings } from '@/types';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface FooterProps {
  lang: Lang;
  settings: StoreSettings;
  onNavigate: (view: AppView) => void;
  onScrollToOffers: () => void;
}

/**
 * Multi-column storefront footer with brand lockup, shop links, customer service, about, and legal policies.
 */
export default function Footer({ lang, settings, onNavigate, onScrollToOffers }: FooterProps) {
  const t = copy[lang];

  return (
    <footer className="border-t border-[#E5E0D8] bg-white text-[#1E293B]">
      <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-6">
          <div className="min-w-0 sm:col-span-2 lg:col-span-2 lg:pr-6">
            <BrandLogo
              variant="navy"
              size="footer"
              storeName={settings.storeName}
              showTagline
              tagline={settings.tagline || 'STYLE THAT MOVES YOU'}
            />
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
              Kalayarkoil Flagship Store
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#888888]">
              {settings.town} · {settings.openingHours}
            </p>
            <p className="mt-2 font-mono text-sm font-semibold text-[#264B82]">{settings.phones.join(' · ')}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">{t.footerShop}</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#1E293B]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'catalog', category: 'men' })}
                  className="hover:text-[#264B82]"
                >
                  {t.navMen}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'catalog', category: 'kids' })}
                  className="hover:text-[#264B82]"
                >
                  {t.navKids}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'catalog', category: 'footwear' })}
                  className="hover:text-[#264B82]"
                >
                  {t.navFootwear}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'catalog', category: 'all', newArrival: true })}
                  className="hover:text-[#264B82]"
                >
                  {t.navNewArrivals}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onScrollToOffers}
                  className="font-semibold text-[#264B82] hover:text-[#1E293B]"
                >
                  {t.navOffers}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">{t.footerService}</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#888888]">
              {(settings.footerLinksEnabled?.contact ?? true) && (
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'contact' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Contact Us
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.shipping ?? true) && (
                <li>
                  <a
                    href="/shipping"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'shipping' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Shipping Information
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.returns ?? true) && (
                <li>
                  <a
                    href="/returns"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'returns' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Returns
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.['track-order'] ?? true) && (
                <li>
                  <a
                    href="/track-order"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'track-order' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Order Tracking
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.faqs ?? true) && (
                <li>
                  <a
                    href="/faqs"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'faqs' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    FAQs
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">ABOUT</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#888888]">
              {(settings.footerLinksEnabled?.about ?? true) && (
                <li>
                  <a
                    href="/about"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'about' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Our Story
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.instagram ?? true) && (settings.socialLinks?.instagramEnabled ?? true) && (
                <li>
                  {(settings.socialLinks?.instagramUrl || settings.instagramUrl || '').trim().startsWith('http') ? (
                    <a
                      href={(settings.socialLinks?.instagramUrl || settings.instagramUrl).trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#264B82]"
                    >
                      Instagram
                    </a>
                  ) : (
                    <a
                      href="/instagram"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ name: 'instagram' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Instagram
                    </a>
                  )}
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">POLICIES</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#888888]">
              {(settings.footerLinksEnabled?.['privacy-policy'] ?? true) && (
                <li>
                  <a
                    href="/privacy-policy"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'privacy-policy' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Privacy Policy
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.['terms-and-conditions'] ?? true) && (
                <li>
                  <a
                    href="/terms-and-conditions"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'terms-and-conditions' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Terms &amp; Conditions
                  </a>
                </li>
              )}
              {(settings.footerLinksEnabled?.['refund-policy'] ?? true) && (
                <li>
                  <a
                    href="/refund-policy"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ name: 'refund-policy' });
                    }}
                    className="hover:text-[#264B82]"
                  >
                    Refund Policy
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E0D8] pt-6 text-xs uppercase tracking-[0.14em] text-[#888888]">
          <span>
            © {new Date().getFullYear()} {settings.storeName}. ALL RIGHTS RESERVED.
          </span>
        </div>
      </div>
    </footer>
  );
}
