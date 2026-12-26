import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import type { Product } from '@/types';
import { isFootwearCategory, type ProductSpecRow } from '@/data/productImages';
import SafeImage from '@/components/ui/SafeImage';
import ProductHighlightsSlide from '@/components/product/ProductHighlightsSlide';

export interface GalleryHighlight {
  label: string;
  value: string;
}

interface Props {
  images: string[];
  modelFrontImage: string;
  highlights: GalleryHighlight[] | ProductSpecRow[];
  product: Product;
  title: string;
  selectedColor: string;
  colorHex?: string;
  slotLabels?: readonly string[];
  isDefaultPreview?: boolean;
}

export default function ProductImageGallery({
  images,
  modelFrontImage,
  highlights,
  product,
  title,
  selectedColor,
  colorHex,
  slotLabels = [],
  isDefaultPreview = false,
}: Props) {
  const photoCount = Math.max(images.length, 1);
  const highlightsIndex = photoCount;
  const totalSlides = photoCount + 1;

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pointerState = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    scrollStart: number;
    didDrag: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    scrollStart: 0,
    didDrag: false,
  });

  const isShowingHighlights = activeIndex === highlightsIndex;
  const isFootwear = isFootwearCategory(product.category, product.subcategory);

  // Reset to first slide cleanly when product or color variant changes
  useEffect(() => {
    setActiveIndex(0);
    setZoomed(false);
    const track = trackRef.current;
    if (track) {
      track.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [product.id, selectedColor]);

  // Keep active horizontal thumbnail visible on mobile strip
  useEffect(() => {
    const thumb = thumbRefs.current[activeIndex];
    if (thumb) {
      thumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeIndex]);

  const goToSlide = useCallback(
    (idx: number, smooth = true) => {
      const clamped = Math.max(0, Math.min(totalSlides - 1, idx));
      setActiveIndex(clamped);
      setZoomed(false);
      const track = trackRef.current;
      if (track) {
        const targetLeft = clamped * track.clientWidth;
        track.scrollTo({
          left: targetLeft,
          behavior: smooth ? 'smooth' : 'auto',
        });
      }
    },
    [totalSlides]
  );

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth <= 0) return;
    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    const clamped = Math.max(0, Math.min(totalSlides - 1, nextIdx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
      if (zoomed) setZoomed(false);
    }
  };

  // Mouse-drag swiping on desktop (touch devices use native smooth momentum scroll-snap)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    pointerState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      scrollStart: track.scrollLeft,
      didDrag: false,
    };
    setIsDragging(true);
    track.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerState.current.active || e.pointerType !== 'mouse') return;
    const track = trackRef.current;
    if (!track) return;
    const delta = e.clientX - pointerState.current.startX;
    if (Math.abs(delta) > 6) {
      pointerState.current.didDrag = true;
    }
    if (pointerState.current.didDrag) {
      track.scrollLeft = pointerState.current.scrollStart - delta;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerState.current.active || e.pointerType !== 'mouse') return;
    const track = trackRef.current;
    const delta = e.clientX - pointerState.current.startX;
    const wasDrag = pointerState.current.didDrag;
    pointerState.current.active = false;
    setIsDragging(false);

    if (track && track.hasPointerCapture(e.pointerId)) {
      track.releasePointerCapture(e.pointerId);
    }

    if (track && wasDrag) {
      const width = track.clientWidth || 1;
      let targetIdx = activeIndex;
      if (delta < -width * 0.14) {
        targetIdx = Math.min(totalSlides - 1, activeIndex + 1);
      } else if (delta > width * 0.14) {
        targetIdx = Math.max(0, activeIndex - 1);
      } else {
        targetIdx = Math.round(track.scrollLeft / width);
      }
      goToSlide(targetIdx, true);
    }
  };

  const handleThumbHover = (idx: number) => {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
      if (activeIndex !== idx) {
        goToSlide(idx, true);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToSlide(activeIndex + 1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToSlide(activeIndex - 1, true);
    }
  };

  return (
    <div className="flex w-full flex-col-reverse gap-3.5 md:flex-row md:gap-4">
      {/* Thumbnails: horizontal scrollable strip on mobile, vertical rail on desktop */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar md:w-20 md:shrink-0 md:flex-col md:gap-3 md:pb-0">
        {images.length > 0 ? (
          images.map((img, i) => (
            <button
              key={`${selectedColor}-${img}-${i}`}
              ref={(el) => {
                thumbRefs.current[i] = el;
              }}
              type="button"
              onClick={() => goToSlide(i)}
              onMouseEnter={() => handleThumbHover(i)}
              title={slotLabels[i] || `View ${i + 1}`}
              aria-label={slotLabels[i] || `View ${i + 1}`}
              className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border transition-all md:h-24 md:w-full ${
                activeIndex === i
                  ? 'border-[#264082] ring-1 ring-[#264082]'
                  : 'border-[#EAEAEA] opacity-65 hover:opacity-100'
              }`}
            >
              <SafeImage
                src={img}
                alt={`${title} (${selectedColor || 'Default'}) - ${slotLabels[i] || `View ${i + 1}`}`}
                maxWidth={480}
                sizes="80px"
                draggable={false}
                className={`h-full w-full object-cover ${isFootwear ? 'object-center' : 'object-top'}`}
              />
            </button>
          ))
        ) : (
          <button
            ref={(el) => {
              thumbRefs.current[0] = el;
            }}
            type="button"
            onClick={() => goToSlide(0)}
            onMouseEnter={() => handleThumbHover(0)}
            aria-label={`${selectedColor || 'Color'} preview`}
            className={`flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border md:h-24 md:w-full ${
              activeIndex === 0 ? 'border-[#264082] ring-1 ring-[#264082]' : 'border-[#EAEAEA]'
            }`}
          >
            <span
              className="h-8 w-8 border border-black/15"
              style={{ backgroundColor: colorHex || '#E5E0D8' }}
            />
          </button>
        )}

        {/* Highlights Thumbnail */}
        <button
          ref={(el) => {
            thumbRefs.current[highlightsIndex] = el;
          }}
          type="button"
          onClick={() => goToSlide(highlightsIndex)}
          onMouseEnter={() => handleThumbHover(highlightsIndex)}
          title="Key Highlights & Specs"
          aria-label="Key Highlights & Specs"
          className={`flex h-20 w-16 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border px-1 text-center text-[9px] font-bold uppercase tracking-wider transition-all sm:text-[10px] md:h-24 md:w-full ${
            isShowingHighlights
              ? 'border-[#264082] bg-[#264082] text-white'
              : 'border-[#EAEAEA] bg-[#F6F5F2] text-[#264082] hover:border-[#264082]'
          }`}
        >
          <span>HIGHLIGHTS</span>
          <span className="mt-0.5 text-[8px] font-normal opacity-80 sm:text-[9px]">SPECS</span>
        </button>
      </div>

      {/* Main Swipeable Viewport */}
      <div className="group relative min-w-0 flex-1 overflow-hidden rounded-xl bg-[#F6F5F2] md:rounded-2xl">
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={`${title} product gallery`}
          className={`flex aspect-[3/4] w-full snap-x snap-mandatory overflow-x-auto no-scrollbar select-none outline-none ${
            isDragging
              ? 'cursor-grabbing scroll-auto'
              : isShowingHighlights
                ? 'cursor-grab scroll-smooth'
                : 'cursor-zoom-in scroll-smooth'
          }`}
        >
          {/* Product Image Slides */}
          {images.length > 0 ? (
            images.map((img, i) => (
              <div
                key={`slide-${selectedColor}-${img}-${i}`}
                onClick={() => {
                  if (!pointerState.current.didDrag) {
                    setZoomed((z) => (activeIndex === i ? !z : true));
                  }
                }}
                className="relative h-full w-full shrink-0 snap-center overflow-hidden bg-[#F7F7F5]"
              >
                <SafeImage
                  src={img}
                  alt={`${title} (${selectedColor || 'Default'}) - ${slotLabels[i] || `View ${i + 1}`}`}
                  loading={Math.abs(i - activeIndex) <= 1 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : undefined}
                  maxWidth={zoomed && activeIndex === i ? 1600 : 960}
                  disableWebp={zoomed && activeIndex === i}
                  sizes="(max-width: 1024px) 92vw, 55vw"
                  draggable={false}
                  className={`h-full w-full object-cover transition-transform duration-500 ease-out ${
                    isFootwear ? 'object-center' : 'object-top'
                  } ${
                    zoomed && activeIndex === i
                      ? 'scale-125 cursor-zoom-out'
                      : 'md:group-hover:scale-[1.03]'
                  }`}
                />
              </div>
            ))
          ) : (
            <div className="flex h-full w-full shrink-0 snap-center flex-col items-center justify-center gap-3 bg-[#F7F7F5] p-8 text-center">
              <span
                className="h-16 w-16 rounded-full border border-black/15"
                style={{ backgroundColor: colorHex || '#E5E0D8' }}
              />
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264082]">
                {selectedColor ? `${selectedColor} · Photos Coming Soon` : 'Photos Coming Soon'}
              </p>
              <p className="max-w-xs text-xs text-[#666666]">
                Studio photography for this shade is on its way.
              </p>
            </div>
          )}

          {/* Final Flipkart-Style Key Highlights Slide */}
          <div className="relative h-full w-full shrink-0 snap-center overflow-hidden">
            <ProductHighlightsSlide
              product={product}
              highlights={highlights}
              modelFrontImage={modelFrontImage}
              selectedColor={selectedColor}
              colorHex={colorHex}
              active={isShowingHighlights}
            />
          </div>
        </div>

        {/* Top-left slot tag on photo slides */}
        {!isShowingHighlights && (
          <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg border border-[#EAEAEA] bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#264082] sm:left-4 sm:top-4">
            {isDefaultPreview
              ? `${selectedColor} · Showing default preview`
              : `${selectedColor ? `${selectedColor} · ` : ''}${slotLabels[activeIndex] || `View ${activeIndex + 1}`}`}
          </span>
        )}

        {/* Zoom Toggle Pill (photo slides only) */}
        {!isShowingHighlights && images.length > 0 && (
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Reset zoom' : 'Zoom image'}
            className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white/90 px-2.5 py-1 text-[10px] uppercase tracking-wider text-[#171717] transition-colors hover:bg-white sm:bottom-4 sm:right-4 sm:px-3 sm:py-1.5 sm:text-[11px]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
            <span>{zoomed ? 'RESET' : 'ZOOM'}</span>
          </button>
        )}

        {/* Desktop & Tablet Prev/Next Arrows (hidden on < md so mobile touch swipe & highlights text stay unobstructed) */}
        {totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous image"
              className={`absolute left-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg border border-[#E5E0D8] bg-white/90 text-[#171717] transition-all hover:bg-white md:flex ${
                activeIndex === 0
                  ? 'pointer-events-none opacity-0'
                  : 'opacity-0 md:group-hover:opacity-100'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex + 1)}
              disabled={activeIndex === totalSlides - 1}
              aria-label="Next image"
              className={`absolute right-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg border border-[#E5E0D8] bg-white/90 text-[#171717] transition-all hover:bg-white md:flex ${
                activeIndex === totalSlides - 1
                  ? 'pointer-events-none opacity-0'
                  : 'opacity-0 md:group-hover:opacity-100'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Slide Pagination Dots */}
        {totalSlides > 1 && (
          <div
            className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#E5E0D8]/80 bg-white/85 px-2.5 py-1.5 backdrop-blur-xs"
            role="tablist"
            aria-label="Gallery slide indicators"
          >
            {Array.from({ length: totalSlides }).map((_, idx) => (
              <button
                key={`dot-${idx}`}
                type="button"
                role="tab"
                aria-selected={activeIndex === idx}
                aria-label={idx === highlightsIndex ? 'Key Highlights slide' : `Slide ${idx + 1}`}
                onClick={() => goToSlide(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  activeIndex === idx ? 'w-5 bg-[#264082]' : 'w-1.5 bg-[#171717]/25 hover:bg-[#171717]/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
