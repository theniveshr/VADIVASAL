import { createContext, useContext, type ReactNode } from 'react';
import { copy, type Lang } from '@/data/i18n';
import type { StoreSettings } from '@/types';

interface StoreUIContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (typeof copy)[Lang];
  settings: StoreSettings;
  notify: (message: string, type?: 'info' | 'success' | 'error') => void;
}

const StoreUIContext = createContext<StoreUIContextValue | null>(null);

export function StoreUIProvider({
  value,
  children,
}: {
  value: StoreUIContextValue;
  children: ReactNode;
}) {
  return <StoreUIContext.Provider value={value}>{children}</StoreUIContext.Provider>;
}

/**
 * Accesses active UI language, store settings, and toast notifications anywhere in the tree.
 */
export function useStoreUI(): StoreUIContextValue {
  const ctx = useContext(StoreUIContext);
  if (!ctx) {
    throw new Error('useStoreUI must be used inside StoreUIProvider');
  }
  return ctx;
}
