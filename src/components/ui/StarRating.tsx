import { Star } from 'lucide-react';
import type { Review } from '@/types';

const GOLD = '#D6A52A';

interface StarRowProps {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
}

export function GoldenStars({ rating, size = 'sm' }: StarRowProps) {
  const iconCls =
    size === 'lg' ? 'h-5 w-5' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((index) => {
        const fillRatio = Math.max(0, Math.min(1, rating - (index - 1)));
        return (
          <span key={index} className={`relative inline-block ${iconCls}`}>
            <Star className={`${iconCls} text-[#D4D4D4]`} strokeWidth={1.6} />
            {fillRatio > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${Math.round(fillRatio * 100)}%` }}
              >
                <Star
                  className={iconCls}
                  style={{ color: GOLD, fill: GOLD }}
                  strokeWidth={1.6}
                />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

interface StarRatingProps {
  rating: number;
  reviewCount: number;
  size?: 'sm' | 'md';
  compact?: boolean;
}

export default function StarRating({
  rating,
  reviewCount,
  size = 'sm',
  compact = false,
}: StarRatingProps) {
  const hasRatings = reviewCount > 0 && rating > 0;
  const ariaLabel = hasRatings
    ? `Rated ${rating.toFixed(1)} out of 5 stars based on ${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'}`
    : 'No ratings yet';

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <GoldenStars rating={hasRatings ? rating : 0} size={size} />
      {hasRatings ? (
        <span className={`${size === 'md' ? 'text-sm' : 'text-xs'} tabular-nums text-[#666666]`}>
          <span className="font-semibold text-[#1E293B]">({rating.toFixed(1)})</span>
          {!compact && (
            <>
              {' '}
              · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
            </>
          )}
        </span>
      ) : (
        <span className={`${size === 'md' ? 'text-xs' : 'text-[11px]'} text-[#888888]`}>
          No ratings yet
        </span>
      )}
    </div>
  );
}

export function RatingSummaryBreakdown({
  rating,
  reviews,
}: {
  rating: number;
  reviews: Review[];
}) {
  const total = reviews.length;
  const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    const bucket = Math.min(5, Math.max(1, Math.round(r.rating)));
    counts[bucket] = (counts[bucket] || 0) + 1;
  }

  return (
    <div className="rounded-xl border border-[#EAEAEA] bg-white p-6">
      {total === 0 ? (
        <div className="py-2">
          <div className="flex items-center gap-2.5">
            <GoldenStars rating={0} size="lg" />
            <span className="text-sm font-medium text-[#888888]">No ratings yet</span>
          </div>
          <p className="mt-2 text-xs text-[#666666]">
            Be the first verified customer to share a fit and comfort review for this piece.
          </p>
        </div>
      ) : (
        <div className="grid items-center gap-6 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <div className="font-display text-5xl font-bold leading-none text-[#264B82] tabular-nums">
              {rating.toFixed(1)}
            </div>
            <div className="mt-2">
              <GoldenStars rating={rating} size="md" />
            </div>
            <p className="mt-2 text-xs text-[#666666]">
              Based on {total} {total === 1 ? 'review' : 'reviews'}
            </p>
          </div>

          <div className="space-y-2 sm:col-span-7">
            {[5, 4, 3, 2, 1].map((star) => {
              const cnt = counts[star] || 0;
              const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2.5 text-xs">
                  <span className="w-8 shrink-0 font-semibold text-[#1E293B] tabular-nums">
                    {star} ★
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F1EFEA]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: GOLD }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-[#888888] tabular-nums">{cnt}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
