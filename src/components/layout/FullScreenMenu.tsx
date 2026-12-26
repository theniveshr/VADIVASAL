import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Download, X } from 'lucide-react';
import type { SafeUser } from '@/types';
import { copy, type Lang } from '@/data/i18n';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import SafeImage from '@/components/ui/SafeImage';
import { BrandLogo } from '@/components/ui/BrandLogo';

const MEN_MENU_IMG = '/src/assets/images/category_mens_wear_1798215826023.jpg';
const KIDS_MENU_IMG = '/src/assets/images/category_kids_wear_1798215827404.jpg';
const FOOTWEAR_MENU_IMG = '/src/assets/images/category_footwear_1798215826264.jpg';
const NEW_ARRIVALS_MENU_IMG = '/src/assets/images/product_shirt_showcase_1798215828393.jpg';
const OFFERS_MENU_IMG = '/src/assets/images/product_denim_trousers_1798215830405.jpg';

type MenuCategoryId = 'men' | 'kids' | 'footwear' | 'new_arrivals' | 'offers';

interface Props {
  open: boolean;
  logoText: string;
  lang: Lang;
  user: SafeUser | null;
  wishlistCount: number;
  footwearImage: string;
  onClose: () => void;
  onChangeLang: (lang: Lang) => void;
  onSelectCategory: (cat: 'men' | 'kids' | 'footwear' | 'new_arrivals' | 'offers') => void;
  onGoWishlist: () => void;
  onGoAccount: () => void;
  onGoLogin: () => void;
  onGoRegister: () => void;
}

export default function FullScreenMenu({
  open,
  logoText,
  lang,
  user,
  wishlistCount,
  footwearImage,
  onClose,
  onChangeLang,
  onSelectCategory,
  onGoWishlist,
  onGoAccount,
  onGoLogin,
  onGoRegister,
}: Props) {
  const t = copy[lang];
  const [activeCategory, setActiveCategory] = useState<MenuCategoryId>('men');
  const { canInstall, isIos, promptInstall } = usePwaInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveCategory('men');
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

  const categories: Array<{
    id: MenuCategoryId;
    title: string;
    desc: string;
    image: string;
    alt: string;
    accent?: boolean;
  }> = [
    {
      id: 'men',
      title: t.navMen,
      desc: t.menuMenDesc,
      image: MEN_MENU_IMG,
      alt: "VADIVASAL Men's Wear — tailored shirts, casual wear and trousers",
    },
    {
      id: 'kids',
      title: t.navKids,
      desc: t.menuKidsDesc,
      image: KIDS_MENU_IMG,
      alt: 'VADIVASAL Kids Wear — everyday outfits for growing children',
    },
    {
      id: 'footwear',
      title: t.navFootwear,
      desc: t.menuFootwearDesc,
      image: footwearImage || FOOTWEAR_MENU_IMG,
      alt: 'VADIVASAL Shoe Mart — sneakers, formal shoes and sandals',
    },
    {
      id: 'new_arrivals',
      title: t.navNewArrivals,
      desc: t.menuNewArrivalsDesc,
      image: NEW_ARRIVALS_MENU_IMG,
      alt: 'VADIVASAL New Arrivals — latest seasonal collection',
    },
    {
      id: 'offers',
      title: t.navOffers,
      desc: t.menuOffersDesc,
      image: OFFERS_MENU_IMG,
      alt: 'VADIVASAL Grand Opening Offers — shirts, tees, trousers and denim',
      accent: true,
    },
  ];

  const activeCategoryData = categories.find((c) => c.id === activeCategory) ?? categories[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex flex-col bg-white text-[#171717]"
          role="dialog"
          aria-modal="true"
          aria-label="Category Navigation"
        >
          {/* Top Header inside Menu */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="border-b border-[#E5E5E5]"
          >
            <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between gap-2 px-3 sm:h-20 sm:px-6 md:h-[86px] md:px-10">
              <BrandLogo variant="navy" size="nav" storeName={logoText} hideWordmark />
              <div className="flex items-center gap-1.5 sm:gap-6">
                <LanguageSwitcher lang={lang} onChange={onChangeLang} />
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#264B82] transition-colors hover:text-[#1E293B] sm:gap-2 sm:text-xs sm:tracking-[0.18em]"
                  aria-label={t.close}
                >
                  <span>{t.close}</span>
                  <X className="h-6 w-6 stroke-[2.25]" />
                </button>
              </div>
            </div>
          </div>

          {/* Two-Column Editorial Layout */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto grid w-full max-w-[1440px] flex-1 gap-8 overflow-y-auto px-5 py-8 md:grid-cols-12 md:px-10 md:py-12"
          >
            {/* Left Column: Editorial Categories + Bottom Account Links */}
            <motion.div
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-between md:col-span-7 md:pr-8"
            >
              <nav className="divide-y divide-[#E5E5E5] border-b border-[#E5E5E5]">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseEnter={() => setActiveCategory(cat.id)}
                      onFocus={() => setActiveCategory(cat.id)}
                      onClick={() => {
                        onSelectCategory(cat.id);
                        onClose();
                      }}
                      className="group flex w-full items-center justify-between gap-4 py-5 text-left transition-colors"
                    >
                      <div>
                        <span
                          className={`block font-display text-3xl font-bold tracking-[0.02em] transition-all duration-200 sm:text-4xl lg:text-[44px] ${
                            isActive ? 'translate-x-1 text-[#1E293B]' : 'text-[#264B82] group-hover:translate-x-1 group-hover:text-[#1E293B]'
                          }`}
                        >
                          {cat.title}
                        </span>
                        <span className="mt-1.5 block text-sm font-light text-[#888888]">{cat.desc}</span>
                      </div>
                      <ArrowRight
                        className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                          isActive
                            ? 'translate-x-1.5 text-[#1E293B]'
                            : 'text-[#264B82] group-hover:translate-x-1.5'
                        }`}
                      />
                    </button>
                  );
                })}
              </nav>

              {/* Bottom Left: Small Account Navigation Links */}
              <div className="mt-8 flex flex-wrap items-center gap-6 pt-2 text-xs font-semibold uppercase tracking-[0.18em]">
                <button
                  type="button"
                  onClick={() => {
                    onGoWishlist();
                    onClose();
                  }}
                  className="text-[#264B82] transition-colors hover:text-[#1E293B]"
                >
                  {t.wishlistUpper}{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      onGoAccount();
                      onClose();
                    }}
                    className="text-[#264B82] transition-colors hover:text-[#1E293B]"
                  >
                    {t.myAccount.toUpperCase()} ({user.name.split(' ')[0]})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onGoLogin();
                        onClose();
                      }}
                      className="text-[#264B82] transition-colors hover:text-[#1E293B]"
                    >
                      {t.signInUpper}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onGoRegister();
                        onClose();
                      }}
                      className="text-[#888888] transition-colors hover:text-[#264B82]"
                    >
                      {t.registerUpper}
                    </button>
                  </>
                )}
                {canInstall && (
                  <button
                    type="button"
                    onClick={async () => {
                      const outcome = await promptInstall();
                      if (outcome === 'ios') {
                        setShowIosGuide((v) => !v);
                      } else if (outcome === 'accepted') {
                        onClose();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#264B82]/30 bg-[#F7F9FC] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#264B82] transition-colors hover:bg-[#264B82] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{lang === 'ta' ? 'ஆப்பை நிறுவுக' : 'INSTALL APP'}</span>
                  </button>
                )}
              </div>
              {canInstall && isIos && showIosGuide && (
                <p className="mt-3 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#264B82]">
                  {lang === 'ta'
                    ? 'iPhone / iPad-இல் நிறுவ: Safari Share (↑) பொத்தானைத் தட்டி "Add to Home Screen" என்பதைத் தேர்ந்தெடுக்கவும்.'
                    : 'To install on iPhone or iPad: tap the Safari Share icon, then select "Add to Home Screen".'}
                </p>
              )}
            </motion.div>

            {/* Right Column: Dynamic Category Preview Photograph */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="md:col-span-5"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#F7F7F5] md:sticky md:top-0 md:rounded-2xl">
                {categories.map((cat) => {
                  const isActive = cat.id === activeCategoryData.id;
                  return (
                    <div
                      key={cat.id}
                      aria-hidden={!isActive}
                      className={`absolute inset-0 transition-all duration-300 ease-out motion-reduce:transition-none ${
                        isActive
                          ? 'z-10 scale-100 opacity-100'
                          : 'pointer-events-none z-0 scale-[1.03] opacity-0'
                      }`}
                    >
                      <SafeImage
                        src={cat.image}
                        alt={cat.alt}
                        loading="lazy"
                        maxWidth={480}
                        sizes="(max-width: 768px) 90vw, 38vw"
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
