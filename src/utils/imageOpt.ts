import { OPTIMIZED_IMAGES, type OptimizedImageEntry } from '@/data/optimizedImages';

export interface OptimizedImageMeta {
  webpSrcSet?: string;
  width?: number;
  height?: number;
}

/**
 * Resolves pre-generated responsive WebP srcset and intrinsic dimensions for known local images,
 * falling back transparently for custom uploaded or external URLs.
 */
export function getOptimizedImageMeta(src: string, maxWidth = 960): OptimizedImageMeta {
  if (!src) return {};
  const entry: OptimizedImageEntry | undefined = OPTIMIZED_IMAGES[src];
  if (!entry) return {};

  const allowedWidths = entry.widths.filter((w) => w <= maxWidth);
  const chosenWidths = allowedWidths.length > 0 ? allowedWidths : entry.widths.slice(0, 1);
  const webpSrcSet = chosenWidths
    .map((w) => `/images/optimized/${entry.key}-${w}w.webp ${w}w`)
    .join(', ');

  return {
    webpSrcSet,
    width: entry.w,
    height: entry.h,
  };
}
