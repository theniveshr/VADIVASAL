import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
}

export default function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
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

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      draggable={draggable}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
