import { useEffect, useState } from 'react';
import { Menu, Search, ShoppingBag } from 'lucide-react';
import type { SafeUser } from '../types';
import type { Lang } from '../lib/i18n';
import LanguageSwitcher from './LanguageSwitcher';
import AccountAvatar from './AccountAvatar';

interface Props {
  logoText: string;
  lang: Lang;
  user: SafeUser | null;
  cartCount: number;
  overlayOverHero?: boolean;
  onChangeLang: (lang: Lang) => void;
  onGoHome: () => void;
  onOpenSearch: () => void;
  onOpenBag: () => void;
  onGoLogin: () => void;
  onGoAccount: (tab?: 'orders' | 'addresses' | 'profile') => void;
  onGoWishlist: () => void;
  onLogout: () => void;
  onOpenMenu: () => void;
}

export default function MainNavbar({
  logoText,
  lang,
  user,
  cartCount,
  overlayOverHero = false,
  onChangeLang,
  onGoHome,
  onOpenSearch,
  onOpenBag,
  onGoLogin,
  onGoAccount,
  onGoWishlist,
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
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-2 px-3.5 sm:h-18 sm:gap-4 sm:px-6 md:px-10">
        {/* LEFT: Brand Logo ONLY */}
        <button
          type="button"
          onClick={onGoHome}
          className={`inline-flex min-h-[44px] min-w-0 shrink-0 items-center whitespace-nowrap font-display text-[20px] font-bold tracking-[0.09em] transition-opacity hover:opacity-75 sm:text-[26px] sm:tracking-[0.14em] md:text-[30px] ${navTextClass}`}
        >
          {logoText}
        </button>

        {/* RIGHT: Language (desktop/tablet) -> Search -> Bag -> Account Avatar -> Hamburger (extreme right) */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-3 md:gap-5">
          <LanguageSwitcher
            lang={lang}
            onChange={onChangeLang}
            inverted={transparent}
            className={`hidden md:inline-flex ${transparent ? 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)]' : ''}`}
          />

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search"
            className={`flex h-11 w-11 items-center justify-center transition-colors ${
              transparent
                ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)] hover:text-white/80'
                : 'text-[#264B82] hover:text-[#1E293B]'
            }`}
          >
            <Search className="h-[19px] w-[19px] stroke-[1.75]" />
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Shopping bag (${cartCount} items)`}
            className={`relative flex h-11 min-w-[44px] items-center justify-center gap-1.5 px-1.5 font-semibold transition-colors ${
              transparent
                ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)] hover:text-white/80'
                : 'text-[#264B82] hover:text-[#1E293B]'
            }`}
          >
            <ShoppingBag className="h-[19px] w-[19px] stroke-[1.75]" />
            {cartCount > 0 && (
              <span
                className={`text-xs font-semibold tabular-nums tracking-wider ${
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
              lang={lang}
              inverted={transparent}
              onGoLogin={onGoLogin}
              onGoAccount={onGoAccount}
              onGoWishlist={onGoWishlist}
              onLogout={onLogout}
            />
          </div>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open menu"
            className={`flex h-11 w-11 items-center justify-center transition-colors ${
              transparent
                ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.32)] hover:text-white/80'
                : 'text-[#264B82] hover:text-[#1E293B]'
            }`}
          >
            <Menu className="h-5 w-5 stroke-[1.75]" />
          </button>
        </div>
      </div>
    </header>
  );
}
