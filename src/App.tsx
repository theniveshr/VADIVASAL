import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { CartItem, Category, Coupon, Product, Review, SafeUser, StoreSettings } from './types';
import { apiFetch, formatINR, setAdminToken, setCustomerToken } from './lib/api';
import { copy, getSavedLang, saveLang, type Lang } from './lib/i18n';
import SafeImage from './components/SafeImage';
import MainNavbar from './components/MainNavbar';
import FullScreenMenu from './components/FullScreenMenu';
import SearchOverlay from './components/SearchOverlay';
import CinematicHero from './components/CinematicHero';
import CategorySlideshow from './components/CategorySlideshow';
import GrandOpeningOffersSection from './components/GrandOpeningOffersSection';
import JustArrivedSection from './components/JustArrivedSection';
import ProductCard from './components/ProductCard';
import QuickViewModal from './components/QuickViewModal';
import CatalogSection from './components/CatalogSection';
import ProductDetailView from './components/ProductDetailView';
import ShoppingBagPage from './components/ShoppingBagPage';
import CheckoutFlow from './components/CheckoutFlow';
import AuthHeader from './components/AuthHeader';
import LoginPage from './components/LoginPage';
import RegisterPage from './components/RegisterPage';
import AccountView, { type AccountTabId } from './components/AccountView';
import {
  AboutStoryPage,
  ContactPage,
  FaqsPage,
  InstagramPage,
  NotFoundPage,
  PolicyPage,
  ReturnsPage,
  ShippingPage,
  TrackOrderPage,
  type FooterNavigationHandlers,
  type FooterRouteName,
} from './components/FooterInfoPages';

const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));

type View =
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
  | { name: FooterRouteName };

function stripEditableAdminNote(val: string): string {
  return val.replace(/\s*\(?\s*Editable in Admin(?:\s+Settings)?\s*\)?\s*(?:—|-)?\s*/gi, '').trim();
}

function getViewFromPath(pathname: string): View {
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

interface Toast {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'VADIVASAL',
  storeNameTa: 'வாடிவாசல்',
  tagline: "Men's & Kids Wear · Shoe Mart",
  taglineTa: 'மென்ஸ் & கிட்ஸ் வேர் · ஷூ மார்ட்',
  logoText: 'VADIVASAL',
  phones: ['8428105104', '9787635949'],
  whatsappNumber: '8428105104',
  email: '',
  address: 'Kalayarkoil',
  town: 'Kalayarkoil',
  townTa: 'காளையார்கோவில்',
  instagramHandle: 'VAADIVASAL GROUPS',
  instagramUrl: '',
  openingHours: '9:30 AM – 9:30 PM',
  announcementBar: 'OPENING CAMPAIGNS: ₹1, ₹49 & ₹99 SHIRTS (TERMS APPLY) · COMPLIMENTARY SHIPPING OVER ₹1,499',
  announcementBarTa: 'திறப்பு விழா சலுகைகள்: ₹1, ₹49 & ₹99 சட்டை சலுகை — விதிமுறைகளுக்கு உட்பட்டது',
  announcementActive: true,
  currency: 'INR',
  currencySymbol: '₹',
  taxPercent: 0,
  standardShippingCharge: 79,
  localDeliveryCharge: 49,
  freeShippingThreshold: 1499,
  serviceablePincodes: ['630551'],
  estimatedDeliveryStandard: '2–5 business days',
  estimatedDeliveryLocal: 'Same-day / Next-day',
  codEnabled: true,
  pickupEnabled: true,
  returnPolicyDays: 7,
  returnPolicyText: '7-day exchange or return for unused items with tags.',
  shippingPolicyText: 'Local Kalayarkoil and Tamil Nadu shipping.',
  privacyPolicyText: 'Customer information is kept strictly private.',
  termsText: 'Offer campaigns require manual staff verification.',
  demoModeBanner: 'Demo Store · Online Payment Mode Only',
};

const HERO_IMG = '/src/assets/images/hero_menswear_editorial_1798215826790.jpg';
const DENIM_IMG = '/src/assets/images/product_denim_trousers_1798215830405.jpg';
const FOOTWEAR_CAMPAIGN_IMG = '/src/assets/images/category_footwear_1798215826264.jpg';

export default function App() {
  const [lang, setLang] = useState<Lang>(() => getSavedLang());
  const t = copy[lang];

  const handleLanguageChange = (nextLang: Lang) => {
    setLang(nextLang);
    saveLang(nextLang);
  };

  const [view, setView] = useState<View>(() => getViewFromPath(window.location.pathname));
  const [accountTab, setAccountTab] = useState<AccountTabId>('profile');
  const pendingScrollOffersRef = useRef(false);

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [, setCategories] = useState<Category[]>([]);
  const [, setReviews] = useState<Review[]>([]);
  const [razorpayMode, setRazorpayMode] = useState<'live_test_api' | 'demo_test_simulation'>('demo_test_simulation');

  const [user, setUser] = useState<SafeUser | null>(null);
  const [adminSessionUser, setAdminSessionUser] = useState<SafeUser | null>(null);
  const [bagLoading, setBagLoading] = useState(true);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistedIds, setWishlistedIds] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | undefined>(undefined);
  const [authReturnView, setAuthReturnView] = useState<View | null>(null);
  const [pendingCartAction, setPendingCartAction] = useState<{
    product: Product;
    variantId: string;
    quantity: number;
    openCheckout: boolean;
  } | null>(null);
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  };

  const navigate = (next: View, skipScrollTop = false) => {
    setView(next);
    setMenuOpen(false);
    if (next.name !== 'login' && next.name !== 'register') {
      setAuthPromptMessage(undefined);
    }
    const pathMap: Partial<Record<View['name'], string>> = {
      admin: '/admin',
      login: '/login',
      register: '/register',
      bag: '/shopping-bag',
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
    const targetPath = pathMap[next.name] || '/';
    const keepAdminSubpath = next.name === 'admin' && window.location.pathname.startsWith('/admin/');
    if (!keepAdminSubpath && window.location.pathname !== targetPath && next.name !== 'not-found') {
      window.history.pushState({}, '', targetPath);
    }
    if (!skipScrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const footerNavHandlers: FooterNavigationHandlers = {
    onGoHome: () => navigate({ name: 'home' }),
    onGoCatalog: (category) => navigate({ name: 'catalog', category }),
    onGoPage: (page) => navigate({ name: page }),
    onGoAccount: (tabName = 'profile') => {
      if (!user) {
        goToAuth('login', 'Please sign in to access your account.');
        return;
      }
      setAccountTab(tabName);
      navigate({ name: 'account' });
    },
    onToast: pushToast,
  };

  const scrollToReopeningOffers = () => {
    setMenuOpen(false);
    setSearchOpen(false);
    if (view.name !== 'home') {
      pendingScrollOffersRef.current = true;
      navigate({ name: 'home' }, true);
      return;
    }
    const target = document.getElementById('reopening-offers');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if (view.name === 'home' && pendingScrollOffersRef.current) {
      pendingScrollOffersRef.current = false;
      window.setTimeout(() => {
        const target = document.getElementById('reopening-offers');
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [view.name]);

  const loadPublicData = () => {
    apiFetch<{
      settings: StoreSettings;
      categories: Category[];
      coupons: Coupon[];
      reviews: Review[];
      razorpayMode: 'live_test_api' | 'demo_test_simulation';
    }>('/api/store/public')
      .then((res) => {
        setSettings({
          ...res.settings,
          address: stripEditableAdminNote(res.settings.address),
          openingHours: stripEditableAdminNote(res.settings.openingHours),
        });
        setCategories(res.categories);
        setCoupons(res.coupons);
        setReviews(res.reviews);
        setRazorpayMode(res.razorpayMode);
      })
      .catch(() => { });

    apiFetch<{ products: Product[] }>('/api/products')
      .then((res) => setProducts(res.products))
      .catch(() => { })
      .finally(() => setProductsLoading(false));
  };

  const refreshCustomerCart = async () => {
    try {
      const res = await apiFetch<{ items: CartItem[] }>('/api/cart');
      setCartItems(res.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadPublicData();
    apiFetch<{ user: SafeUser | null; isAdmin?: boolean }>('/api/auth/me')
      .then(async (res) => {
        if (res.user) {
          setUser(res.user);
          await refreshCustomerCart();
          apiFetch<{ ids: string[] }>('/api/wishlist')
            .then((w) => setWishlistedIds(w.ids))
            .catch(() => { });
        }
      })
      .catch(() => { })
      .finally(() => setBagLoading(false));

    apiFetch<{ admin: SafeUser | null }>('/api/auth/admin-status', { scope: 'admin' })
      .then((res) => {
        if (res.admin) setAdminSessionUser(res.admin);
      })
      .catch(() => { });

    const onPop = () => {
      setView(getViewFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + (item.product?.sellingPrice || 0) * item.quantity, 0),
    [cartItems]
  );
  const cartCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.quantity, 0), [cartItems]);

  const goToAuth = (mode: 'login' | 'register', promptMessage?: string) => {
    if (view.name !== 'login' && view.name !== 'register') {
      setAuthReturnView(view);
    }
    setAuthPromptMessage(promptMessage);
    navigate({ name: mode });
  };

  const handleAuthSuccess = async (loggedUser: SafeUser, authMeta?: { isAdmin?: boolean; redirectTo?: string }) => {
    setUser(loggedUser);
    setAuthPromptMessage(undefined);

    if (authMeta?.isAdmin || authMeta?.redirectTo === '/admin') {
      setAdminSessionUser(loggedUser);
      setAuthReturnView(null);
      setPendingCartAction(null);
      pushToast(`Signed in as Administrator (${loggedUser.name})`, 'success');
      navigate({ name: 'admin' });
      return;
    }

    setAdminSessionUser(null);
    const returnTarget =
      authReturnView &&
      authReturnView.name !== 'login' &&
      authReturnView.name !== 'register' &&
      authReturnView.name !== 'admin'
        ? authReturnView
        : { name: 'home' as const };
    setAuthReturnView(null);

    if (pendingCartAction) {
      const action = pendingCartAction;
      setPendingCartAction(null);
      try {
        const res = await apiFetch<{ items: CartItem[] }>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({
            productId: action.product.id,
            variantId: action.variantId,
            quantity: action.quantity,
          }),
        });
        setCartItems(res.items);
        pushToast(`Welcome, ${loggedUser.name}! Added ${action.product.name} to your bag.`, 'success');
        if (action.openCheckout) {
          navigate({ name: 'checkout' });
        } else {
          navigate(returnTarget);
        }
      } catch (err) {
        await refreshCustomerCart();
        navigate(returnTarget);
        pushToast(err instanceof Error ? err.message : 'Unable to add item to bag.', 'error');
      }
    } else {
      await refreshCustomerCart();
      pushToast(`Welcome, ${loggedUser.name}`, 'success');
      navigate(returnTarget);
    }
    apiFetch<{ ids: string[] }>('/api/wishlist')
      .then((w) => setWishlistedIds(w.ids))
      .catch(() => { });
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setCustomerToken(null);
    setAdminToken(null);
    setUser(null);
    setAdminSessionUser(null);
    setCartItems([]);
    setWishlistedIds([]);
    setPendingCartAction(null);
    setAuthPromptMessage(undefined);
    setAuthReturnView(null);
    pushToast('Signed out.', 'info');
    navigate({ name: 'home' });
  };

  const handleAddToCart = async (product: Product, variantId: string, quantity = 1, openCheckout = false) => {
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant || variant.stock < 1) {
      pushToast('Selected size is currently out of stock.', 'error');
      return;
    }

    if (!user) {
      setPendingCartAction({ product, variantId: variant.id, quantity, openCheckout });
      pushToast(t.authRequiredCart, 'info');
      goToAuth(
        'register',
        lang === 'ta'
          ? `"${product.nameTa || product.name}" ஐ பையில் சேர்க்க பதிவு செய்யவும் அல்லது உள்நுழையவும்.`
          : `Register or sign in to add "${product.name}" to your shopping bag.`
      );
      return;
    }

    try {
      const res = await apiFetch<{ items: CartItem[] }>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, variantId, quantity }),
      });
      setCartItems(res.items);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add item.', 'error');
      return;
    }

    pushToast(`Added ${product.name} to bag`, 'success');
    if (openCheckout) navigate({ name: 'checkout' });
  };

  const handleQuickAdd = (product: Product) => {
    const firstAvailable = product.variants.find((v) => v.stock > 0);
    if (firstAvailable) {
      void handleAddToCart(product, firstAvailable.id, 1, false);
    } else {
      pushToast('Out of stock.', 'error');
    }
  };

  const handleUpdateCartQty = async (key: string, qty: number) => {
    if (!user) return;
    try {
      const res = await apiFetch<{ items: CartItem[] }>(`/api/cart/items/${key}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: qty }),
      });
      setCartItems(res.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update quantity.';
      pushToast(msg, 'error');
      throw err;
    }
  };

  const handleRemoveCartItem = async (key: string) => {
    if (!user) return;
    try {
      const res = await apiFetch<{ items: CartItem[] }>(`/api/cart/items/${key}`, { method: 'DELETE' });
      setCartItems(res.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to remove item.';
      pushToast(msg, 'error');
      throw err;
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      setWishlistedIds((prev) =>
        prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
      );
      pushToast('Saved locally. Sign in to sync wishlist.', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ ids: string[] }>('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setWishlistedIds(res.ids);
    } catch {
      pushToast('Unable to update wishlist.', 'error');
    }
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      setNewsletterEmail('');
      pushToast(res.message, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    }
  };

  const handleCopyCoupon = (code: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {
        const el = document.createElement('textarea');
        el.value = code;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      });
    } else {
      const el = document.createElement('textarea');
      el.value = code;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedCoupon(code);
    pushToast('Coupon code copied!', 'success');
    window.setTimeout(() => {
      setCopiedCoupon((curr) => (curr === code ? null : curr));
    }, 2000);
  };

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistedIds.includes(p.id)),
    [products, wishlistedIds]
  );

  // Separate Admin Console
  if (view.name === 'admin') {
    return (
      <>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#F7F7F5] text-xs uppercase tracking-widest text-[#666666]">
              Loading Admin Console...
            </div>
          }
        >
          <AdminDashboard
            customerUser={user}
            onExitAdmin={() => navigate({ name: 'home' })}
            onSettingsUpdated={loadPublicData}
            onAdminSessionChange={setAdminSessionUser}
            onToast={pushToast}
          />
        </Suspense>
        <div className="fixed bottom-5 right-5 z-[60] space-y-2">
          {toasts.map((item) => (
            <div
              key={item.id}
              className={`px-4 py-2.5 text-xs text-white ${item.type === 'error' ? 'bg-red-700' : item.type === 'success' ? 'bg-[#111111]' : 'bg-[#333333]'
                }`}
            >
              {item.message}
            </div>
          ))}
        </div>
      </>
    );
  }

  const isAuthPage = view.name === 'login' || view.name === 'register';

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#171717]">
      {isAuthPage ? (
        <AuthHeader
          logoText={settings.logoText || settings.storeName}
          lang={lang}
          currentPage={view.name === 'register' ? 'register' : 'login'}
          onChangeLang={handleLanguageChange}
          onGoHome={() => {
            setPendingCartAction(null);
            setAuthReturnView(null);
            navigate({ name: 'home' });
          }}
          onGoLogin={() => navigate({ name: 'login' })}
          onGoRegister={() => navigate({ name: 'register' })}
        />
      ) : (
        <MainNavbar
          logoText={settings.logoText || settings.storeName}
          lang={lang}
          user={user}
          hasAdminSession={Boolean(adminSessionUser)}
          cartCount={cartCount}
          overlayOverHero={view.name === 'home'}
          onChangeLang={handleLanguageChange}
          onGoHome={() => navigate({ name: 'home' })}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenBag={() => navigate({ name: 'bag' })}
          onGoLogin={() => goToAuth('login')}
          onGoAccount={(tabName = 'profile') => {
            setAccountTab(tabName);
            navigate({ name: 'account' });
          }}
          onGoWishlist={() => navigate({ name: 'wishlist' })}
          onGoAdmin={() => navigate({ name: 'admin' })}
          onLogout={handleLogout}
          onOpenMenu={() => setMenuOpen(true)}
        />
      )}

      {/* Full-Screen Zara-Inspired Hamburger Navigation Overlay */}
      <FullScreenMenu
        open={menuOpen}
        logoText={settings.logoText || settings.storeName}
        lang={lang}
        user={user}
        wishlistCount={wishlistedIds.length}
        footwearImage={FOOTWEAR_CAMPAIGN_IMG}
        onClose={() => setMenuOpen(false)}
        onChangeLang={handleLanguageChange}
        onSelectCategory={(cat) => {
          if (cat === 'men' || cat === 'kids' || cat === 'footwear') {
            navigate({ name: 'catalog', category: cat });
          } else if (cat === 'new_arrivals') {
            navigate({ name: 'catalog', category: 'all', newArrival: true });
          } else {
            scrollToReopeningOffers();
          }
        }}
        onGoWishlist={() => navigate({ name: 'wishlist' })}
        onGoAccount={() => {
          setAccountTab('profile');
          navigate({ name: 'account' });
        }}
        onGoLogin={() => goToAuth('login')}
        onGoRegister={() => goToAuth('register')}
      />

      {/* Full-Screen Search Overlay */}
      <SearchOverlay
        open={searchOpen}
        lang={lang}
        products={products}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={(prod) => navigate({ name: 'product', productId: prod.id })}
        onSubmitSearch={(q) => navigate({ name: 'catalog', category: 'all', query: q })}
      />

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {view.name === 'home' && (
          <>
            {/* 5. CINEMATIC FULL-SCREEN VIDEO HERO + OPENING SALE */}
            <CinematicHero
              lang={lang}
              onShopOpeningOffers={scrollToReopeningOffers}
            />

            {/* 6. INTERACTIVE CATEGORY CAMPAIGN SLIDESHOW (01 MEN → 02 KIDS → 03 SHOE MART) */}
            <CategorySlideshow
              lang={lang}
              onSelectCategory={(cat) => navigate({ name: 'catalog', category: cat })}
            />

            {/* 7. NEW ARRIVALS — JUST ARRIVED */}
            <JustArrivedSection
              lang={lang}
              products={products}
              loading={productsLoading}
              wishlistedIds={wishlistedIds}
              onViewAll={() => navigate({ name: 'catalog', category: 'all', newArrival: true })}
              onSelectProduct={(prod) => navigate({ name: 'product', productId: prod.id })}
              onQuickView={(prod) => setQuickViewProduct(prod)}
              onOpenReviews={(prod) => navigate({ name: 'product', productId: prod.id, scrollToReviews: true }, true)}
              onToggleWishlist={handleToggleWishlist}
              onQuickAdd={handleQuickAdd}
            />

            {/* 8. CAMPAIGN / GRAND OPENING OFFERS (INSTA1 · INSTA49 · OPEN99 · VDV10) */}
            <GrandOpeningOffersSection
              lang={lang}
              coupons={coupons}
              copiedCoupon={copiedCoupon}
              onCopyCoupon={handleCopyCoupon}
              onExploreOffers={() => navigate({ name: 'catalog', category: 'all', offerOnly: true })}
            />

            {/* 9. BRAND STORY — RICH DARK EDITORIAL CONTRAST */}
            <section className="bg-[#111111] py-20 text-white md:py-24">
              <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 md:px-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <p className="text-xs uppercase tracking-[0.22em] text-[#E6D5B8]">THE STORY</p>
                  <h2 className="type-section mt-3 font-display text-white">{t.storyTitle}</h2>
                  <p className="mt-5 text-base leading-relaxed text-white/80 md:text-lg">{t.storyBody}</p>
                  <div className="mt-8 grid grid-cols-2 gap-6 border-t border-white/15 pt-6 text-sm">
                    <div>
                      <div className="text-xs uppercase tracking-[0.14em] text-[#E6D5B8]">STORE LOCATION</div>
                      <div className="mt-1.5 text-white/85">
                        {settings.town} · {settings.openingHours}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-[0.14em] text-[#E6D5B8]">DIRECT SUPPORT</div>
                      <div className="mt-1.5 font-mono text-white/85">{settings.phones.join(' · ')}</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 lg:col-span-7">
                  <div className="overflow-hidden bg-[#1D1D1D]">
                    <SafeImage
                      src={DENIM_IMG}
                      alt="VADIVASAL tailored trousers and everyday essentials"
                      className="aspect-[3/4] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                    />
                  </div>
                  <div className="overflow-hidden bg-[#1D1D1D] pt-10">
                    <SafeImage
                      src={HERO_IMG}
                      alt="VADIVASAL minimalist menswear lookbook"
                      className="aspect-[3/4] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* MINIMALIST NEWSLETTER STRIP */}
            <section className="border-t border-[#E5E0D8] bg-[#F7F5F0] py-16">
              <div className="mx-auto flex max-w-2xl flex-col items-center px-6 text-center">
                <h2 className="font-display text-3xl font-bold text-[#264B82] md:text-4xl">{t.newsletterTitle}</h2>
                <p className="mt-2.5 text-sm font-light tracking-wide text-[#888888] md:text-base">{t.newsletterSub}</p>
                <form onSubmit={handleNewsletter} className="mt-8 flex w-full max-w-md border-b border-[#264B82] pb-2">
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="ENTER YOUR EMAIL"
                    className="flex-1 bg-transparent text-sm tracking-wide text-[#1E293B] outline-none placeholder:text-[#888888]"
                  />
                  <button
                    type="submit"
                    className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82] transition-colors hover:text-[#1E293B]"
                  >
                    SUBSCRIBE
                  </button>
                </form>
              </div>
            </section>
          </>
        )}

        {view.name === 'catalog' && (
          <CatalogSection
            lang={lang}
            initialCategory={view.category}
            initialOfferOnly={view.offerOnly}
            initialNewArrival={view.newArrival}
            initialQuery={view.query}
            coupons={coupons}
            copiedCoupon={copiedCoupon}
            onCopyCoupon={handleCopyCoupon}
            wishlistedIds={wishlistedIds}
            onGoHome={() => navigate({ name: 'home' })}
            onSelectProduct={(p) => navigate({ name: 'product', productId: p.id })}
            onQuickView={(p) => setQuickViewProduct(p)}
            onOpenReviews={(p) => navigate({ name: 'product', productId: p.id, scrollToReviews: true }, true)}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {view.name === 'product' && (
          <ProductDetailView
            productId={view.productId}
            scrollToReviews={Boolean(view.scrollToReviews)}
            lang={lang}
            settings={settings}
            user={user}
            wishlistedIds={wishlistedIds}
            onGoHome={() => navigate({ name: 'home' })}
            onBack={(cat) => navigate({ name: 'catalog', category: cat || 'all' })}
            onSelectProduct={(p, toReviews) =>
              navigate({ name: 'product', productId: p.id, scrollToReviews: Boolean(toReviews) }, Boolean(toReviews))
            }
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onRequireLogin={() => goToAuth('login', 'Sign in or create an account to post a review.')}
            onToast={pushToast}
          />
        )}

        {view.name === 'bag' && (
          <ShoppingBagPage
            user={user}
            loading={bagLoading}
            items={cartItems}
            subtotal={cartSubtotal}
            settings={settings}
            onContinueShopping={() => navigate({ name: 'catalog', category: 'all' })}
            onSelectProduct={(productId) => navigate({ name: 'product', productId })}
            onRequireAuth={() =>
              goToAuth('register', 'Register or sign in to add items and manage your shopping bag.')
            }
            onUpdateQty={handleUpdateCartQty}
            onRemove={handleRemoveCartItem}
            onProceedCheckout={() => navigate({ name: 'checkout' })}
          />
        )}

        {view.name === 'checkout' && (
          <CheckoutFlow
            items={cartItems}
            settings={settings}
            coupons={coupons}
            user={user}
            razorpayMode={razorpayMode}
            onRequireLogin={() => goToAuth('login', 'Sign in or register to complete your order.')}
            onBack={() => navigate({ name: 'catalog', category: 'all' })}
            onOrderComplete={() => {
              setCartItems([]);
              loadPublicData();
            }}
            onViewOrders={() => navigate({ name: 'account' })}
            onToast={pushToast}
          />
        )}

        {view.name === 'account' && (
          <AccountView
            user={user}
            lang={lang}
            initialTab={accountTab}
            products={products}
            wishlistedIds={wishlistedIds}
            coupons={coupons}
            settings={settings}
            onChangeLang={handleLanguageChange}
            onRequireLogin={() => goToAuth('login', 'Sign in to view your account and orders.')}
            onRequireRegister={() => goToAuth('register', 'Create an account to track orders and manage your profile.')}
            onLogout={handleLogout}
            onLogoutAll={() => {
              setCustomerToken(null);
              setUser(null);
              setCartItems([]);
              setWishlistedIds([]);
              setPendingCartAction(null);
              navigate({ name: 'home' });
            }}
            onProfileUpdated={setUser}
            onReorderComplete={() => {
              void refreshCustomerCart();
              navigate({ name: 'bag' });
            }}
            onToggleWishlist={(productId) => void handleToggleWishlist(productId)}
            onQuickAddToBag={handleQuickAdd}
            onSelectProduct={(productId) => navigate({ name: 'product', productId })}
            onOpenPolicy={(title, body) => setPolicyModal({ title, body })}
            onToast={pushToast}
          />
        )}

        {view.name === 'login' && (
          <LoginPage
            user={user}
            lang={lang}
            promptMessage={authPromptMessage}
            onSuccess={handleAuthSuccess}
            onGoRegister={() => navigate({ name: 'register' })}
            onGoHome={() => {
              setPendingCartAction(null);
              setAuthReturnView(null);
              navigate({ name: 'home' });
            }}
            onGoAccount={() => {
              setAccountTab('profile');
              navigate({ name: 'account' });
            }}
            onGoAdmin={adminSessionUser ? () => navigate({ name: 'admin' }) : undefined}
          />
        )}

        {view.name === 'register' && (
          <RegisterPage
            user={user}
            lang={lang}
            promptMessage={authPromptMessage}
            onSuccess={handleAuthSuccess}
            onGoLogin={() => navigate({ name: 'login' })}
            onGoHome={() => {
              setPendingCartAction(null);
              setAuthReturnView(null);
              navigate({ name: 'home' });
            }}
            onGoAccount={() => {
              setAccountTab('profile');
              navigate({ name: 'account' });
            }}
            onOpenTerms={() => navigate({ name: 'terms-and-conditions' })}
          />
        )}

        {view.name === 'wishlist' && (
          <section className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 md:px-10 md:py-16">
            <h1 className="type-section font-display font-bold text-[#264B82]">SAVED WISHLIST</h1>
            {wishlistedProducts.length === 0 ? (
              <div className="mt-8 border border-[#EAEAEA] bg-[#F7F7F5] py-20 text-center">
                <Heart className="mx-auto h-8 w-8 stroke-[1.25] text-[#888888]" />
                <p className="mt-4 font-display text-2xl font-bold text-[#264B82]">NO SAVED ITEMS YET</p>
                <p className="mt-1.5 text-xs text-[#888888]">Tap the heart icon on any piece to save it for later.</p>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'catalog', category: 'all' })}
                  className="mt-6 min-h-[44px] bg-[#111111] px-7 py-3 text-[11px] uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
                >
                  EXPLORE COLLECTION
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-2 gap-x-3.5 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {wishlistedProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    lang={lang}
                    wishlisted
                    onSelect={(prod) => navigate({ name: 'product', productId: prod.id })}
                    onQuickView={(prod) => setQuickViewProduct(prod)}
                    onOpenReviews={(prod) => navigate({ name: 'product', productId: prod.id, scrollToReviews: true }, true)}
                    onToggleWishlist={handleToggleWishlist}
                    onQuickAdd={handleQuickAdd}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {view.name === 'contact' && <ContactPage settings={settings} user={user} {...footerNavHandlers} />}
        {view.name === 'shipping' && <ShippingPage settings={settings} {...footerNavHandlers} />}
        {view.name === 'returns' && <ReturnsPage settings={settings} user={user} {...footerNavHandlers} />}
        {view.name === 'track-order' && <TrackOrderPage settings={settings} user={user} {...footerNavHandlers} />}
        {view.name === 'faqs' && <FaqsPage settings={settings} {...footerNavHandlers} />}
        {view.name === 'about' && <AboutStoryPage settings={settings} {...footerNavHandlers} />}
        {view.name === 'instagram' && <InstagramPage settings={settings} {...footerNavHandlers} />}
        {(view.name === 'privacy-policy' ||
          view.name === 'terms-and-conditions' ||
          view.name === 'refund-policy') && (
          <PolicyPage pageKey={view.name} settings={settings} {...footerNavHandlers} />
        )}
        {view.name === 'not-found' && <NotFoundPage {...footerNavHandlers} />}
      </main>

      {/* 10. ZARA-INSPIRED MINIMALIST FOOTER */}
      <footer className="border-t border-[#E5E0D8] bg-white text-[#1E293B]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-10">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <div className="font-display text-3xl font-bold tracking-[0.12em] text-[#264B82]">{settings.storeName}</div>
              <p className="mt-2 text-sm text-[#888888]">{settings.tagline}</p>
              <p className="mt-4 text-sm text-[#888888]">
                {settings.town} · {settings.openingHours}
              </p>
              <p className="mt-1.5 font-mono text-sm font-semibold text-[#264B82]">{settings.phones.join(' · ')}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">{t.footerShop}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#1E293B]">
                <li>
                  <button type="button" onClick={() => navigate({ name: 'catalog', category: 'men' })} className="hover:text-[#264B82]">
                    {t.navMen}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate({ name: 'catalog', category: 'kids' })} className="hover:text-[#264B82]">
                    {t.navKids}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate({ name: 'catalog', category: 'footwear' })} className="hover:text-[#264B82]">
                    {t.navFootwear}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate({ name: 'catalog', category: 'all', newArrival: true })} className="hover:text-[#264B82]">
                    {t.navNewArrivals}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={scrollToReopeningOffers} className="font-semibold text-[#264B82] hover:text-[#1E293B]">
                    {t.navOffers}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">{t.footerService}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#888888]">
                {(settings.footerLinksEnabled?.contact ?? true) && (
                  <li>
                    <a
                      href="/contact"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'contact' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Contact Us
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.shipping ?? true) && (
                  <li>
                    <a
                      href="/shipping"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'shipping' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Shipping Information
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.returns ?? true) && (
                  <li>
                    <a
                      href="/returns"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'returns' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Returns
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.['track-order'] ?? true) && (
                  <li>
                    <a
                      href="/track-order"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'track-order' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Order Tracking
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.faqs ?? true) && (
                  <li>
                    <a
                      href="/faqs"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'faqs' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      FAQs
                    </a>
                  </li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">ABOUT</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#888888]">
                {(settings.footerLinksEnabled?.about ?? true) && (
                  <li>
                    <a
                      href="/about"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'about' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Our Story
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.instagram ?? true) && (settings.socialLinks?.instagramEnabled ?? true) && (
                  <li>
                    {(settings.socialLinks?.instagramUrl || settings.instagramUrl || '').trim().startsWith('http') ? (
                      <a
                        href={(settings.socialLinks?.instagramUrl || settings.instagramUrl).trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#264B82]"
                      >
                        Instagram · @{settings.socialLinks?.instagramHandle || settings.instagramHandle}
                      </a>
                    ) : (
                      <a
                        href="/instagram"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate({ name: 'instagram' });
                        }}
                        className="hover:text-[#264B82]"
                      >
                        Instagram · @{settings.socialLinks?.instagramHandle || settings.instagramHandle}
                      </a>
                    )}
                  </li>
                )}
                {/* <li>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange(lang === 'en' ? 'ta' : 'en')}
                    className="underline underline-offset-4 hover:text-[#264B82]"
                  >
                    {lang === 'en' ? 'Switch to தமிழ்' : 'Switch to English'}
                  </button>
                </li> */}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">POLICIES</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#888888]">
                {(settings.footerLinksEnabled?.['privacy-policy'] ?? true) && (
                  <li>
                    <a
                      href="/privacy-policy"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'privacy-policy' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Privacy Policy
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.['terms-and-conditions'] ?? true) && (
                  <li>
                    <a
                      href="/terms-and-conditions"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'terms-and-conditions' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Terms &amp; Conditions
                    </a>
                  </li>
                )}
                {(settings.footerLinksEnabled?.['refund-policy'] ?? true) && (
                  <li>
                    <a
                      href="/refund-policy"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate({ name: 'refund-policy' });
                      }}
                      className="hover:text-[#264B82]"
                    >
                      Refund Policy
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E0D8] pt-6 text-xs uppercase tracking-[0.14em] text-[#888888]">
            <span>
              © {new Date().getFullYear()} {settings.storeName}. ALL RIGHTS RESERVED.
            </span>
            {/* <span>RAZORPAY TEST MODE · UPI · CARDS · CASH ON DELIVERY · INR</span> */}
          </div>
        </div>
      </footer>

      {/* Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        lang={lang}
        wishlisted={quickViewProduct ? wishlistedIds.includes(quickViewProduct.id) : false}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={(product, variantId, quantity) => {
          void handleAddToCart(product, variantId, quantity, false);
        }}
        onToggleWishlist={handleToggleWishlist}
        onViewDetails={(prod) => navigate({ name: 'product', productId: prod.id })}
        onOpenReviews={(prod) => {
          setQuickViewProduct(null);
          navigate({ name: 'product', productId: prod.id, scrollToReviews: true }, true);
        }}
      />

      {/* Policy Modal */}
      <AnimatePresence>
        {policyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45"
              onClick={() => setPolicyModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="relative z-10 w-full max-w-md border border-[#EAEAEA] bg-white p-7"
            >
              <h3 className="font-display text-3xl text-[#111111]">{policyModal.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#666666]">{policyModal.body}</p>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="mt-6 bg-[#111111] px-6 py-2.5 text-[11px] uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
              >
                CLOSE
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Minimal Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-[60] space-y-2">
        <AnimatePresence>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className={`border px-4 py-3 text-xs tracking-wide text-white ${item.type === 'error'
                  ? 'border-red-800 bg-red-700'
                  : item.type === 'success'
                    ? 'border-[#111111] bg-[#111111]'
                    : 'border-[#333333] bg-[#222222]'
                }`}
            >
              {item.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
