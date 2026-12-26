import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Manages browser PWA installation eligibility (`beforeinstallprompt`),
 * standalone installed-mode detection, and iOS Home Screen instructions.
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    setIsIos(iosDevice);

    const media = window.matchMedia('(display-mode: standalone)');
    const syncStandalone = () => {
      setIsStandalone(
        media.matches ||
          Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
      );
    };
    media.addEventListener('change', syncStandalone);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      media.removeEventListener('change', syncStandalone);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'ios' | 'unavailable'> => {
    if (isStandalone) return 'unavailable';
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      return choice.outcome;
    }
    if (isIos) return 'ios';
    return 'unavailable';
  }, [deferredPrompt, isIos, isStandalone]);

  const canInstall = !isStandalone && (Boolean(deferredPrompt) || isIos);

  return {
    canInstall,
    hasNativePrompt: Boolean(deferredPrompt),
    isIos,
    isStandalone,
    promptInstall,
  };
}
