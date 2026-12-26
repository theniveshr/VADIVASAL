import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import type { Lang } from '@/data/i18n';

interface Props {
  lang: Lang;
  onShopOpeningOffers: () => void;
}

const POSTER_DESKTOP = '/src/assets/images/hero_menswear_editorial_1798215826790.jpg';
const POSTER_WEBP_SRCSET =
  '/images/optimized/hero_menswear_editorial_1798215826790-480w.webp 480w, /images/optimized/hero_menswear_editorial_1798215826790-960w.webp 960w, /images/optimized/hero_menswear_editorial_1798215826790-1440w.webp 1440w';
const VIDEO_DESKTOP = '/videos/vadivasal-campaign.mp4';
const VIDEO_MOBILE = '/videos/vadivasal-campaign-mobile.mp4';

export default function CinematicHero({ lang, onShopOpeningOffers }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [campaignIdx, setCampaignIdx] = useState(0);

  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Defer video network download briefly after first paint so the LCP poster renders immediately on 4G
  useEffect(() => {
    if (reducedMotion) return;
    let timerId: number | undefined;
    const idleApi = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (idleApi.requestIdleCallback) {
      const idleId = idleApi.requestIdleCallback(() => setShouldLoadVideo(true), { timeout: 650 });
      return () => idleApi.cancelIdleCallback?.(idleId);
    }
    timerId = window.setTimeout(() => setShouldLoadVideo(true), 450);
    return () => window.clearTimeout(timerId);
  }, [reducedMotion]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || reducedMotion) return;
    vid.muted = muted;
    if (!muted) {
      vid.play().catch(() => {});
    }
  }, [muted, reducedMotion]);

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid) vid.pause();
    };
  }, []);

  const toggleMute = () => {
    const vid = videoRef.current;
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (vid) {
      vid.muted = nextMuted;
      if (!nextMuted) vid.play().catch(() => {});
    }
  };

  const handleNextCampaign = () => {
    const next = (campaignIdx + 1) % 2;
    setCampaignIdx(next);
    const vid = videoRef.current;
    if (vid && !reducedMotion) {
      try {
        vid.currentTime = next === 1 ? 3.2 : 0.0;
        vid.play().catch(() => {});
      } catch {
        // ignore seek timing before metadata
      }
    }
  };

  const videoSrc = isMobile ? VIDEO_MOBILE : VIDEO_DESKTOP;

  return (
    <section
      aria-label="VADIVASAL Opening Sale Hero"
      className="relative h-[92svh] min-h-[600px] w-full overflow-hidden bg-[#171717] md:h-[100vh] md:min-h-[650px] md:max-h-[920px]"
    >
      {/* LCP Hero Poster (high priority WebP with original JPEG fallback) */}
      <picture className="contents">
        <source type="image/webp" srcSet={POSTER_WEBP_SRCSET} sizes="100vw" />
        <img
          src={POSTER_DESKTOP}
          alt="VADIVASAL Men's Fashion Campaign"
          width={1600}
          height={1067}
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[72%_22%]"
        />
      </picture>

      {/* Deferred HTML5 Campaign Video */}
      {shouldLoadVideo && !videoFailed && !reducedMotion && (
        <video
          ref={videoRef}
          key={videoSrc}
          src={videoSrc}
          poster={POSTER_DESKTOP}
          autoPlay
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Left-Aligned Red & Brush-Script GRAND OPENING Sale Lockup */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-center px-4 pb-12 pt-14 sm:px-6 md:px-12 md:pb-20 md:pt-6 lg:px-16">
        <button
          type="button"
          onClick={onShopOpeningOffers}
          aria-label={lang === 'ta' ? 'திறப்பு விழா சலுகைகளைக் காண்க' : 'Open Grand Opening Sale Offers'}
          className="group w-fit cursor-pointer text-left transition-opacity duration-200 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#ea0303]"
        >
          <span
            className="block uppercase text-[#ea0303]"
            style={{
              fontFamily: "'Montserrat', sans-serif",
              fontWeight: 800,
              fontSize: 'clamp(3.35rem, 9vw, 7.8rem)',
              lineHeight: 0.88,
              letterSpacing: '-0.025em',
            }}
          >
            GRAND
          </span>
          <span
            className="block uppercase text-[#ea0303]"
            style={{
              fontFamily: "'Montserrat', sans-serif",
              fontWeight: 800,
              fontSize: 'clamp(3.35rem, 9vw, 7.8rem)',
              lineHeight: 0.9,
              letterSpacing: '-0.025em',
            }}
          >
            OPENING
          </span>
          <span
            className="block text-[#ea0303]"
            style={{
              fontFamily: "'Kaushan Script', 'Caveat Brush', cursive",
              fontSize: 'clamp(4.6rem, 12.6vw, 11rem)',
              lineHeight: 0.94,
              marginTop: '-0.2em',
              paddingLeft: '0.06em',
            }}
          >
            Sale
          </span>
        </button>
      </div>

      {/* Bottom-Left: Minimal Mute / Unmute Toggle */}
      {shouldLoadVideo && !videoFailed && !reducedMotion && (
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute campaign audio' : 'Mute campaign audio'}
          className="absolute bottom-6 left-6 z-20 flex h-10 w-10 items-center justify-center text-white/85 transition-colors hover:text-white md:left-12"
        >
          {muted ? <VolumeX className="h-5 w-5 stroke-[1.5]" /> : <Volume2 className="h-5 w-5 stroke-[1.5]" />}
        </button>
      )}

      {/* Bottom-Right: Minimal Next-Campaign Arrow */}
      <button
        type="button"
        onClick={handleNextCampaign}
        aria-label="Next campaign scene"
        className="group absolute bottom-6 right-6 z-20 flex h-10 w-10 items-center justify-center text-white/85 transition-colors hover:text-white md:right-12"
      >
        <ArrowRight className="h-5 w-5 stroke-[1.5] transition-transform duration-200 group-hover:translate-x-1" />
      </button>
    </section>
  );
}
