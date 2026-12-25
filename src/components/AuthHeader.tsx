import { copy, type Lang } from '../lib/i18n';
import LanguageSwitcher from './LanguageSwitcher';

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
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-2 px-3 sm:h-18 sm:gap-4 sm:px-6 md:px-10">
        {/* Left: Brand Logo */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap font-display text-[17px] font-bold tracking-[0.06em] text-[#264B82] transition-opacity hover:opacity-75 sm:text-[26px] sm:tracking-[0.14em] md:text-[30px]"
        >
          {logoText}
        </button>

        {/* Right: Language switcher + Account navigation */}
        <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] sm:gap-5 sm:text-xs sm:tracking-[0.16em]">
          <div className="hidden sm:block">
            <LanguageSwitcher lang={lang} onChange={onChangeLang} />
          </div>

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
