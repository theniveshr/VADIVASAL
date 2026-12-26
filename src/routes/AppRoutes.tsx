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
  | { name: 'catalog'; category: string; offerOnly?: boolean; newArrival?: boolean; query?: string; couponCode?: string }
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
 * Maps browser pathnames (and optional query parameters) onto top-level storefront, auth, footer, and admin views.
 */
export function getViewFromPath(pathname: string, search = ''): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/') return { name: 'home' };
  if (clean.startsWith('/admin')) return { name: 'admin' };
  if (clean.startsWith('/login')) return { name: 'login' };
  if (clean.startsWith('/register')) return { name: 'register' };
  if (clean.startsWith('/shopping-bag') || clean.startsWith('/bag')) return { name: 'bag' };
  if (clean.startsWith('/checkout')) return { name: 'checkout' };
  if (clean.startsWith('/account')) return { name: 'account' };
  if (clean.startsWith('/wishlist')) return { name: 'wishlist' };
  if (clean.startsWith('/product/')) {
    const productId = decodeURIComponent(clean.slice('/product/'.length));
    if (productId) {
      return {
        name: 'product',
        productId,
        scrollToReviews: params.get('reviews') === '1',
      };
    }
  }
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
  if (clean === '/men' || clean === '/kids' || clean === '/footwear' || clean === '/shop') {
    const cat = clean === '/shop' ? 'all' : clean.slice(1);
    return {
      name: 'catalog',
      category: cat,
      offerOnly: params.get('offer') === '1' || undefined,
      newArrival: params.get('new') === '1' || undefined,
      query: params.get('q') || undefined,
      couponCode: params.get('coupon') || undefined,
    };
  }
  return { name: 'not-found' };
}

/**
 * Resolves the canonical URL path + query for history pushState transitions so every view has its own browser history entry.
 */
export function getPathFromView(next: AppView): string {
  if (next.name === 'home') return '/';
  if (next.name === 'admin') return '/admin';
  if (next.name === 'login') return '/login';
  if (next.name === 'register') return '/register';
  if (next.name === 'bag') return '/shopping-bag';
  if (next.name === 'checkout') return '/checkout';
  if (next.name === 'account') return '/account';
  if (next.name === 'wishlist') return '/wishlist';
  if (next.name === 'product') {
    const base = `/product/${encodeURIComponent(next.productId)}`;
    return next.scrollToReviews ? `${base}?reviews=1` : base;
  }
  if (next.name === 'catalog') {
    const cat = next.category === 'men' || next.category === 'kids' || next.category === 'footwear'
      ? `/${next.category}`
      : '/shop';
    const params = new URLSearchParams();
    if (next.offerOnly) params.set('offer', '1');
    if (next.newArrival) params.set('new', '1');
    if (next.query) params.set('q', next.query);
    if (next.couponCode) params.set('coupon', next.couponCode);
    const qs = params.toString();
    return qs ? `${cat}?${qs}` : cat;
  }
  if (next.name in FOOTER_ROUTE_PATHS) {
    return FOOTER_ROUTE_PATHS[next.name as FooterRouteName];
  }
  return '/';
}
