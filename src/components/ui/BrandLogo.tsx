import React from 'react';

interface BrandLogoProps {
  variant?: 'navy' | 'light' | 'badge';
  size?: 'nav' | 'footer' | 'compact';
  storeName?: string;
  tagline?: string;
  showTagline?: boolean;
  hideWordmark?: boolean;
  textClassName?: string;
  className?: string;
}

/**
 * Reusable VADIVASAL brand lockup combining the transparent or badged V-hanger-arrow emblem
 * with the editorial wordmark and optional tagline.
 */
export function BrandLogo({
  variant = 'navy',
  size = 'nav',
  storeName = 'VADIVASAL',
  tagline = 'STYLE THAT MOVES YOU',
  showTagline = false,
  hideWordmark = false,
  textClassName,
  className = '',
}: BrandLogoProps) {
  const logoSrc =
    variant === 'light'
      ? '/images/vadivasal-logo.png'
      : variant === 'badge'
      ? '/images/vadivasal-logo-badge.png'
      : '/images/vadivasal-logo-navy.png';

  const iconClasses =
    size === 'footer'
      ? 'h-14 w-14 object-contain shrink-0'
      : size === 'compact'
      ? 'h-9 w-9 object-contain shrink-0'
      : hideWordmark
      ? 'h-14 w-14 min-[360px]:h-16 min-[360px]:w-16 sm:h-[68px] sm:w-[68px] md:h-[76px] md:w-[76px] object-contain shrink-0'
      : 'h-7 w-7 min-[360px]:h-8 min-[360px]:w-8 sm:h-10 sm:w-10 object-contain shrink-0';

  const wordmarkClasses =
    size === 'footer'
      ? 'font-display text-xl font-bold tracking-[0.1em] sm:text-2xl'
      : size === 'compact'
      ? 'font-display text-base font-extrabold tracking-[0.12em]'
      : 'font-display text-[15px] min-[360px]:text-[17px] font-bold tracking-[0.04em] sm:text-[24px] sm:tracking-[0.12em] md:text-[28px]';

  const resolvedTextColor =
    textClassName || (variant === 'light' ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]' : 'text-[#264B82]');

  return (
    <span className={`inline-flex max-w-full items-center ${hideWordmark ? '' : 'gap-2.5 sm:gap-3'} ${className}`}>
      <img
        src={logoSrc}
        alt={`${storeName} logo`}
        className={`${iconClasses} ${variant === 'light' ? 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]' : ''}`}
      />
      {!hideWordmark && (
        <span className="inline-flex min-w-0 flex-col text-left leading-none">
          <span className={`${wordmarkClasses} whitespace-nowrap ${resolvedTextColor}`}>{storeName}</span>
          {showTagline && (
            <span
              className={`mt-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] leading-snug ${
                variant === 'light' ? 'text-white/80' : 'text-[#888888]'
              }`}
            >
              {tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
