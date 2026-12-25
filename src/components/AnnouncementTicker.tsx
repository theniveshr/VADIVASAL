import { copy, type Lang } from '../lib/i18n';

interface Props {
  lang: Lang;
  onClick: () => void;
}

export default function AnnouncementTicker({ lang, onClick }: Props) {
  const text = copy[lang].tickerText;
  const items = Array.from({ length: 6 }, () => text);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex h-9 w-full cursor-pointer items-center overflow-hidden bg-[#171717] text-white transition-colors hover:bg-[#242424]"
      aria-label={text}
    >
      <div className="animate-ticker flex items-center whitespace-nowrap">
        {items.map((label, idx) => (
          <span
            key={idx}
            className="inline-flex items-center gap-8 px-6 text-xs uppercase tracking-[0.2em] text-white/95 sm:text-[12px]"
          >
            <span>{label}</span>
            <span className="text-[#A66B4F]" aria-hidden="true">
              ·
            </span>
          </span>
        ))}
      </div>
    </button>
  );
}
