import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { copy, type Lang } from '@/data/i18n';
import SafeImage from '@/components/ui/SafeImage';

export interface CategorySlide {
  id: 'men' | 'kids' | 'footwear';
  tag: string;
  title: string;
  subtitle: string;
  cta: string;
  image: string;
  alt: string;
}

interface Props {
  lang: Lang;
  onSelectCategory: (category: 'men' | 'kids' | 'footwear') => void;
}

const SLIDE_IMAGES = {
  men: '/src/assets/images/category_mens_wear_1798215826023.jpg',
  kids: '/src/assets/images/category_kids_wear_1798215827404.jpg',
  footwear: '/src/assets/images/category_footwear_1798215826264.jpg',
};

export default function CategorySlideshow({ lang, onSelectCategory }: Props) {
  const t = copy[lang];
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  const slides: CategorySlide[] = [
    {
      id: 'men',
      tag: lang === 'ta' ? 'ஆண்கள் ஆடை' : 'MENSWEAR',
      title: t.menCampaignTitle,
      subtitle: t.menCampaignSub,
      cta: t.menCampaignCta,
      image: SLIDE_IMAGES.men,
      alt: "VADIVASAL Men's Collection — shirts, trousers, casual and linen wear",
    },
    {
      id: 'kids',
      tag: lang === 'ta' ? 'குழந்தைகள்' : 'KIDS',
      title: t.kidsCampaignTitle,
      subtitle: t.kidsCampaignSub,
      cta: t.kidsCampaignCta,
      image: SLIDE_IMAGES.kids,
      alt: 'VADIVASAL Kids Collection — everyday outfits for growing children',
    },
    {
      id: 'footwear',
      tag: lang === 'ta' ? 'ஷூ மார்ட்' : 'SHOE MART',
      title: t.footwearCampaignTitle,
      subtitle: t.footwearCampaignSub,
      cta: t.footwearCampaignCta,
      image: SLIDE_IMAGES.footwear,
      alt: 'VADIVASAL Shoe Mart Footwear Collection — sneakers, formal shoes and sandals',
    },
  ];

  const total = slides.length;
  const prevIdx = (index - 1 + total) % total;
  const nextIdx = (index + 1) % total;
  const activeSlide = slides[index];
  const prevSlide = slides[prevIdx];
  const nextSlide = slides[nextIdx];

  const goTo = (targetIdx: number, dir?: number) => {
    const normalized = (targetIdx + total) % total;
    setDirection(dir ?? (normalized > index ? 1 : -1));
    setIndex(normalized);
  };

  const handlePrev = () => goTo(index - 1, -1);
  const handleNext = () => goTo(index + 1, 1);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setIndex((curr) => (curr + 1) % total);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, total]);

  return (
    <section
      aria-label="Category Collection Slideshow"
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNext();
        }
      }}
      className="border-b border-[#E5E5E5] bg-white py-14 outline-none md:py-22"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* LEFT (~65%): Main Visual Stage with Previous & Next Previews */}
          <div className="lg:col-span-8">
            <div className="grid grid-cols-12 items-center gap-3 md:gap-4">
              {/* Previous Slide Preview (Desktop/Tablet) */}
              <button
                type="button"
                onClick={handlePrev}
                aria-label={`Previous slide: ${prevSlide.title}`}
                className="group relative hidden overflow-hidden rounded-xl border border-[#E5E5E5] bg-[#F7F7F5] text-left md:col-span-2 md:block"
              >
                <div className="aspect-[3/5] w-full overflow-hidden">
                  <SafeImage
                    src={prevSlide.image}
                    alt={prevSlide.alt}
                    maxWidth={480}
                    sizes="18vw"
                    className="h-full w-full object-cover opacity-55 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-90"
                  />
                </div>
                <div className="border-t border-[#E5E5E5] bg-white px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#888888] group-hover:text-[#264B82]">
                  PREV
                </div>
              </button>

              {/* Main Dominant Slide Image */}
              <div className="relative col-span-12 overflow-hidden rounded-xl bg-[#F7F7F5] md:col-span-8 md:rounded-2xl">
                <div
                  onClick={() => onSelectCategory(activeSlide.id)}
                  className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden sm:aspect-[4/3]"
                >
                  <AnimatePresence initial={false} custom={direction} mode="wait">
                    <motion.div
                      key={activeSlide.id}
                      custom={direction}
                      initial={{ opacity: 0, x: direction > 0 ? 36 : -36 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction > 0 ? -36 : 36 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 h-full w-full"
                    >
                      <SafeImage
                        src={activeSlide.image}
                        alt={activeSlide.alt}
                        loading="lazy"
                        maxWidth={960}
                        sizes="(max-width: 1024px) 92vw, 55vw"
                        className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Next Slide Preview (Desktop/Tablet) */}
              <button
                type="button"
                onClick={handleNext}
                aria-label={`Next slide: ${nextSlide.title}`}
                className="group relative hidden overflow-hidden rounded-xl border border-[#E5E5E5] bg-[#F7F7F5] text-left md:col-span-2 md:block"
              >
                <div className="aspect-[3/5] w-full overflow-hidden">
                  <SafeImage
                    src={nextSlide.image}
                    alt={nextSlide.alt}
                    maxWidth={480}
                    sizes="18vw"
                    className="h-full w-full object-cover opacity-55 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-90"
                  />
                </div>
                <div className="border-t border-[#E5E5E5] bg-white px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#888888] group-hover:text-[#264B82]">
                  NEXT
                </div>
              </button>
            </div>

            {/* Mobile Compact Previews */}
            <div className="mt-3 grid grid-cols-2 gap-3 md:hidden">
              <button
                type="button"
                onClick={handlePrev}
                className="flex items-center gap-3 overflow-hidden rounded-xl border border-[#E5E5E5] bg-[#F7F7F5] p-2 text-left"
              >
                <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg">
                  <SafeImage src={prevSlide.image} alt={prevSlide.alt} maxWidth={480} sizes="64px" className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#888888]">PREV</div>
                  <div className="truncate text-xs font-semibold text-[#264B82]">{prevSlide.title}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="flex items-center gap-3 overflow-hidden rounded-xl border border-[#E5E5E5] bg-[#F7F7F5] p-2 text-left"
              >
                <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg">
                  <SafeImage src={nextSlide.image} alt={nextSlide.alt} maxWidth={480} sizes="64px" className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#888888]">NEXT</div>
                  <div className="truncate text-xs font-semibold text-[#264B82]">{nextSlide.title}</div>
                </div>
              </button>
            </div>
          </div>

          {/* RIGHT (~35%): Editorial Title, Description, CTA & Controls */}
          <div className="flex flex-col justify-between lg:col-span-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#264B82]">{activeSlide.tag}</p>
                <h2 className="type-section mt-3 font-display font-bold text-[#264B82]">{activeSlide.title}</h2>
                <p className="mt-4 text-base font-light leading-relaxed text-[#888888] md:text-lg">{activeSlide.subtitle}</p>

                <button
                  type="button"
                  onClick={() => onSelectCategory(activeSlide.id)}
                  className="mt-8 inline-flex h-13 items-center gap-3 rounded-xl border border-[#264B82] bg-[#264B82] px-8 text-[13px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#1E293B]"
                >
                  <span>{activeSlide.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </motion.div>
            </AnimatePresence>

            {/* Controls & Slide Indicators */}
            <div className="mt-10 flex items-center justify-between border-t border-[#E5E5E5] pt-6">
              <div className="flex items-center gap-2.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goTo(idx)}
                    aria-label={`Go to slide: ${s.title}`}
                    className={`h-[3px] rounded-full transition-all duration-300 ${
                      idx === index ? 'w-8 bg-[#264B82]' : 'w-4 bg-[#D8D8D8] hover:bg-[#888888]'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous category slide"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#264B82] transition-colors hover:border-[#264B82]"
                >
                  <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next category slide"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#264B82] transition-colors hover:border-[#264B82]"
                >
                  <ArrowRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
