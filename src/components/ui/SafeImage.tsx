import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { getOptimizedImageMeta } from '@/utils/imageOpt';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  sizes?: string;
  maxWidth?: number;
  width?: number;
  height?: number;
  disableWebp?: boolean;
  draggable?: boolean;
}

/**
 * Responsive progressive image wrapper serving optimized WebP srcsets for local catalog/editorial assets
 * with original-format fallbacks, explicit dimensions to prevent CLS, and error-state resilience.
 */
export default function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 48vw, 33vw',
  maxWidth = 960,
  width,
  height,
  disableWebp = false,
  draggable,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE6] text-[#66635E] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ShoppingBag className="h-8 w-8 stroke-[1.25] opacity-60" />
        <span className="mt-2 max-w-[80%] truncate text-xs font-medium">{alt}</span>
      </div>
    );
  }

  const meta = disableWebp ? {} : getOptimizedImageMeta(src, maxWidth);
  const resolvedWidth = width ?? meta.width;
  const resolvedHeight = height ?? meta.height;

  const imgEl = (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      width={resolvedWidth}
      height={resolvedHeight}
      draggable={draggable}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );

  if (meta.webpSrcSet) {
    return (
      <picture className="contents">
        <source type="image/webp" srcSet={meta.webpSrcSet} sizes={sizes} />
        {imgEl}
      </picture>
    );
  }

  return imgEl;
}
