import { Globe } from 'lucide-react';
import type { Lang } from '../lib/i18n';

interface Props {
  lang: Lang;
  onChange: (lang: Lang) => void;
  className?: string;
  inverted?: boolean;
  showLabelOnMobile?: boolean;
}

export default function LanguageSwitcher({
  lang,
  onChange,
  className = '',
  inverted = false,
  showLabelOnMobile = false,
}: Props) {
  const nextLang: Lang = lang === 'en' ? 'ta' : 'en';

  return (
    <button
      type="button"
      onClick={() => onChange(nextLang)}
      aria-label={lang === 'en' ? 'Switch language to Tamil' : 'Switch language to English'}
      title={lang === 'en' ? 'Switch to தமிழ்' : 'Switch to English'}
      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 px-1.5 text-xs font-bold uppercase tracking-[0.12em] transition-colors sm:min-h-[44px] sm:px-2 sm:text-[13px] ${
        inverted ? 'text-white hover:text-white/75' : 'text-[#264B82] hover:text-[#1E293B]'
      } ${className}`}
    >
      <Globe className="h-[20px] w-[20px] shrink-0 stroke-[2.25] sm:h-[21px] sm:w-[21px]" aria-hidden="true" />
      <span className={showLabelOnMobile ? 'inline' : 'hidden sm:inline'}>
        {lang === 'en' ? 'தமிழ்' : 'EN'}
      </span>
    </button>
  );
}
