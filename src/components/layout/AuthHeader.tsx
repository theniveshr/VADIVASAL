import { copy, type Lang } from '@/data/i18n';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface Props {
  logoText: string;
  lang: Lang;
  currentPage: 'login' | 'register';
  onChangeLang: (lang: Lang) => void;
  onGoHome: () => void;
  onGoLogin: () => void;
  onGoRegister: () => void;
}

export default function AuthHeader({
  logoText,
  lang,
  currentPage,
  onChangeLang,
  onGoHome,
  onGoLogin,
  onGoRegister,
}: Props) {
  const t = copy[lang];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E5E5] bg-white">
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between gap-2 px-3 sm:h-20 sm:gap-4 sm:px-6 md:h-[86px] md:px-10">
        {/* Left: Brand Logo */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label={logoText}
          className="inline-flex min-h-[44px] shrink-0 items-center transition-opacity hover:opacity-80"
        >
          <BrandLogo variant="navy" size="nav" storeName={logoText} hideWordmark />
        </button>

        {/* Right: Language switcher + Account navigation */}
        <div className="flex shrink-0 items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.08em] sm:gap-5 sm:text-xs sm:tracking-[0.16em]">
          <LanguageSwitcher lang={lang} onChange={onChangeLang} />

          <button
            type="button"
            onClick={onGoLogin}
            className={`inline-flex min-h-[44px] items-center whitespace-nowrap px-1 transition-colors ${
              currentPage === 'login' ? 'text-[#264B82] underline underline-offset-4' : 'text-[#888888] hover:text-[#264B82]'
            }`}
          >
            {t.signInUpper}
          </button>
          <span className="h-3.5 w-px bg-[#E5E5E5]" aria-hidden="true" />
          <button
            type="button"
            onClick={onGoRegister}
            className={`inline-flex min-h-[44px] items-center whitespace-nowrap px-1 transition-colors ${
              currentPage === 'register'
                ? 'text-[#264B82] underline underline-offset-4'
                : 'text-[#888888] hover:text-[#264B82]'
            }`}
          >
            {t.registerUpper}
          </button>
        </div>
      </div>
    </header>
  );
}
