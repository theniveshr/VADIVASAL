export type FooterRouteName =
  | 'contact'
  | 'shipping'
  | 'returns'
  | 'track-order'
  | 'faqs'
  | 'about'
  | 'instagram'
  | 'privacy-policy'
  | 'terms-and-conditions'
  | 'refund-policy';

export type AppView =
  | { name: 'home' }
  | { name: 'catalog'; category: string; offerOnly?: boolean; newArrival?: boolean; query?: string }
  | { name: 'product'; productId: string; scrollToReviews?: boolean }
  | { name: 'bag' }
  | { name: 'checkout' }
  | { name: 'account' }
  | { name: 'wishlist' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'admin' }
  | { name: FooterRouteName }
  | { name: 'not-found' };

const FOOTER_ROUTE_PATHS: Record<FooterRouteName, string> = {
  contact: '/contact',
  shipping: '/shipping',
  returns: '/returns',
  'track-order': '/track-order',
  faqs: '/faqs',
  about: '/about',
  instagram: '/instagram',
  'privacy-policy': '/privacy-policy',
  'terms-and-conditions': '/terms-and-conditions',
  'refund-policy': '/refund-policy',
};

/**
 * Maps browser pathnames onto top-level storefront, auth, footer, and admin views.
 */
export function getViewFromPath(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'home' };
  if (clean.startsWith('/admin')) return { name: 'admin' };
  if (clean.startsWith('/login')) return { name: 'login' };
  if (clean.startsWith('/register')) return { name: 'register' };
  if (clean.startsWith('/shopping-bag') || clean.startsWith('/bag')) return { name: 'bag' };
  if (clean === '/contact') return { name: 'contact' };
  if (clean === '/shipping') return { name: 'shipping' };
  if (clean === '/returns') return { name: 'returns' };
  if (clean === '/track-order') return { name: 'track-order' };
  if (clean === '/faqs') return { name: 'faqs' };
  if (clean === '/about') return { name: 'about' };
  if (clean === '/instagram') return { name: 'instagram' };
  if (clean === '/privacy-policy') return { name: 'privacy-policy' };
  if (clean === '/terms-and-conditions') return { name: 'terms-and-conditions' };
  if (clean === '/refund-policy') return { name: 'refund-policy' };
  if (clean === '/men') return { name: 'catalog', category: 'men' };
  if (clean === '/kids') return { name: 'catalog', category: 'kids' };
  if (clean === '/footwear') return { name: 'catalog', category: 'footwear' };
  return { name: 'not-found' };
}

/**
 * Resolves the canonical URL path for history pushState transitions.
 */
export function getPathFromView(next: AppView): string {
  if (next.name === 'admin') return '/admin';
  if (next.name === 'login') return '/login';
  if (next.name === 'register') return '/register';
  if (next.name === 'bag') return '/shopping-bag';
  if (next.name in FOOTER_ROUTE_PATHS) {
    return FOOTER_ROUTE_PATHS[next.name as FooterRouteName];
  }
  return '/';
}
