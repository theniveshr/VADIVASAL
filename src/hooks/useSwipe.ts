import { useRef, type TouchEvent } from 'react';

interface UseSwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
}

/**
 * Lightweight horizontal touch-swipe detector for image galleries and carousels.
 */
export function useSwipe({ onSwipeLeft, onSwipeRight, threshold = 42 }: UseSwipeOptions) {
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);

  const onTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
  };

  const onTouchEnd = (e: TouchEvent) => {
    const startX = startXRef.current;
    const startY = startYRef.current;
    startXRef.current = null;
    startYRef.current = null;
    const touch = e.changedTouches[0];
    if (startX === null || startY === null || !touch) return;

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy)) return;

    if (dx < 0) onSwipeLeft?.();
    else onSwipeRight?.();
  };

  return { onTouchStart, onTouchEnd };
}
