import { useEffect, useState } from 'react';
import { Menu, Search, ShoppingBag } from 'lucide-react';
import type { SafeUser } from '@/types';
import type { Lang } from '@/data/i18n';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import AccountAvatar from '@/components/layout/AccountAvatar';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface Props {
  logoText: string;
  lang: Lang;
  user: SafeUser | null;
  hasAdminSession?: boolean;
  cartCount: number;
  overlayOverHero?: boolean;
  onChangeLang: (lang: Lang) => void;
  onGoHome: () => void;
  onOpenSearch: () => void;
  onOpenBag: () => void;
  onGoLogin: () => void;
  onGoAccount: (tab?: 'orders' | 'addresses' | 'profile') => void;
  onGoWishlist: () => void;
  onGoAdmin?: () => void;
  onLogout: () => void;
  onOpenMenu: () => void;
}

export default function MainNavbar({
  logoText,
  lang,
  user,
  hasAdminSession = false,
  cartCount,
  overlayOverHero = false,
  onChangeLang,
  onGoHome,
  onOpenSearch,
  onOpenBag,
  onGoLogin,
  onGoAccount,
  onGoWishlist,
  onGoAdmin,
  onLogout,
  onOpenMenu,
}: Props) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const transparent = overlayOverHero && !scrolled;
  const navTextClass = transparent
    ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)]'
    : 'text-[#264B82]';

  return (
    <header
      className={`${overlayOverHero ? 'fixed left-0 right-0' : 'sticky'} top-0 z-40 transition-colors duration-300 ${
        transparent ? 'bg-transparent text-white' : 'bg-white text-[#264B82]'
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between gap-2 px-3 sm:h-20 sm:gap-4 sm:px-6 md:h-[86px] md:px-10">
        {/* LEFT: Brand Logo ONLY */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label={logoText}
          className="inline-flex min-h-[44px] min-w-0 shrink-0 items-center transition-opacity hover:opacity-80"
        >
          <BrandLogo variant={transparent ? 'light' : 'navy'} size="nav" storeName={logoText} hideWordmark />
        </button>

        {/* RIGHT: Language (world icon only on mobile, full on sm+) -> Search -> Bag -> Account Avatar -> Hamburger */}
        <div className="flex shrink-0 items-center gap-1.5 min-[360px]:gap-2.5 min-[400px]:gap-3 sm:gap-5 md:gap-6">
          <LanguageSwitcher
            lang={lang}
            onChange={onChangeLang}
            inverted={transparent}
            className={transparent ? 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)]' : ''}
          />

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search"
            className={`flex h-10 items-center justify-center px-1 transition-colors sm:h-11 sm:px-1.5 ${
              transparent
                ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)] hover:text-white/80'
                : 'text-[#264B82] hover:text-[#1E293B]'
            }`}
          >
            <Search className="h-[20px] w-[20px] stroke-[2.25] sm:h-6 sm:w-6" />
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Shopping bag (${cartCount} items)`}
            className={`relative flex h-10 items-center justify-center gap-1 px-1 font-bold transition-colors sm:h-11 sm:gap-1.5 sm:px-1.5 ${
              transparent
                ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)] hover:text-white/80'
                : 'text-[#264B82] hover:text-[#1E293B]'
            }`}
          >
            <ShoppingBag className="h-[20px] w-[20px] stroke-[2.25] sm:h-6 sm:w-6" />
            {cartCount > 0 && (
              <span
                className={`text-xs font-bold tabular-nums tracking-wider sm:text-sm ${
                  transparent ? 'text-white' : 'text-[#264B82]'
                }`}
              >
                {cartCount}
              </span>
            )}
          </button>

          <div className={transparent ? 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)]' : ''}>
            <AccountAvatar
              user={user}
              hasAdminSession={hasAdminSession}
              lang={lang}
              inverted={transparent}
              onGoLogin={onGoLogin}
              onGoAccount={onGoAccount}
              onGoWishlist={onGoWishlist}
              onGoAdmin={onGoAdmin}
              onLogout={onLogout}
            />
          </div>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open menu"
            className={`flex h-10 items-center justify-center px-1 transition-colors sm:h-11 sm:px-1.5 ${
              transparent
                ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)] hover:text-white/80'
                : 'text-[#264B82] hover:text-[#1E293B]'
            }`}
          >
            <Menu className="h-[21px] w-[21px] stroke-[2.25] sm:h-6 sm:w-6" />
          </button>
        </div>
      </div>
    </header>
  );
}
