import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { CartItem, Category, Coupon, Product, Review, SafeUser, StoreSettings } from '@/types';
import { apiFetch, setAdminToken, setCustomerToken } from '@/services/api';
import { copy, getSavedLang, saveLang, type Lang } from '@/data/i18n';
import { scrollToElement, scrollToFirstError } from '@/utils/scrollToError';
import { StoreUIProvider } from '@/context/StoreUIContext';
import { getPathFromView, getViewFromPath, type AppView } from '@/routes/AppRoutes';
import MainNavbar from '@/components/layout/MainNavbar';
import AuthHeader from '@/components/layout/AuthHeader';
import Footer from '@/components/layout/Footer';
import HomePage from '@/pages/HomePage';
import type { AccountTabId } from '@/components/account/AccountView';
import type { FooterNavigationHandlers } from '@/pages/FooterInfoPages';

const FullScreenMenu = lazy(() => import('@/components/layout/FullScreenMenu'));
const SearchOverlay = lazy(() => import('@/components/layout/SearchOverlay'));
const QuickViewModal = lazy(() => import('@/components/product/QuickViewModal'));
const CatalogSection = lazy(() => import('@/components/product/CatalogSection'));
const ProductDetailView = lazy(() => import('@/components/product/ProductDetailView'));
const ShoppingBagPage = lazy(() => import('@/components/cart/ShoppingBagPage'));
const CheckoutFlow = lazy(() => import('@/components/cart/CheckoutFlow'));
const LoginPage = lazy(() => import('@/components/account/LoginPage'));
const RegisterPage = lazy(() => import('@/components/account/RegisterPage'));
const AccountView = lazy(() => import('@/components/account/AccountView'));
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const AboutStoryPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.AboutStoryPage })));
const ContactPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.ContactPage })));
const FaqsPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.FaqsPage })));
const InstagramPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.InstagramPage })));
const NotFoundPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.NotFoundPage })));
const PolicyPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.PolicyPage })));
const ReturnsPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.ReturnsPage })));
const ShippingPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.ShippingPage })));
const TrackOrderPage = lazy(() => import('@/pages/FooterInfoPages').then((m) => ({ default: m.TrackOrderPage })));

const AdminDashboard = lazy(() => import('@/components/admin/AdminDashboard'));

type View = AppView;

function stripInternalAdminCopy(val: string): string {
  return val
    .replace(/\s*\(?\s*Editable in Admin(?:\s+Settings)?\s*\)?\s*(?:—|-)?\s*/gi, '')
    .replace(/\s*(?:—|-)?\s*configure(?:d)? in Admin(?:\s+Console)?(?:\s+when available)?/gi, '')
    .trim();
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

const FOOTWEAR_CAMPAIGN_IMG = '/src/assets/images/category_footwear_1798215826264.jpg';

export default function App() {
  const [lang, setLang] = useState<Lang>(() => getSavedLang());
  const t = copy[lang];

  const handleLanguageChange = (nextLang: Lang) => {
    setLang(nextLang);
    saveLang(nextLang);
  };

  const [view, setView] = useState<View>(() =>
    getViewFromPath(window.location.pathname, window.location.search)
  );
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
    if (type === 'error') {
      window.setTimeout(() => {
        scrollToFirstError(document.querySelector('main'));
      }, 60);
    }
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  };

  const overlayStateRef = useRef({
    menuOpen: false,
    searchOpen: false,
    quickViewOpen: false,
    policyOpen: false,
  });

  const navigate = (next: View, skipScrollTop = false) => {
    setView(next);
    setMenuOpen(false);
    setSearchOpen(false);
    setQuickViewProduct(null);
    setPolicyModal(null);
    if (next.name !== 'login' && next.name !== 'register') {
      setAuthPromptMessage(undefined);
    }
    const targetPath = getPathFromView(next);
    const keepAdminSubpath = next.name === 'admin' && window.location.pathname.startsWith('/admin/');
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (!keepAdminSubpath && next.name !== 'not-found') {
      if (window.history.state?.vadivasalOverlay) {
        window.history.replaceState({ vadivasalView: next }, '', targetPath);
      } else if (currentFull !== targetPath || JSON.stringify(view) !== JSON.stringify(next)) {
        window.history.pushState({ vadivasalView: next }, '', targetPath);
      }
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
        if (res?.settings && typeof res.settings === 'object') {
          setSettings((prev) => ({
            ...prev,
            ...res.settings,
            address: stripInternalAdminCopy(res.settings.address || prev.address),
            openingHours: stripInternalAdminCopy(res.settings.openingHours || prev.openingHours),
            phones: Array.isArray(res.settings.phones) ? res.settings.phones : prev.phones,
            shippingConfig: res.settings.shippingConfig
              ? {
                  ...res.settings.shippingConfig,
                  estimatedDeliveryExpress:
                    stripInternalAdminCopy(res.settings.shippingConfig.estimatedDeliveryExpress || '') ||
                    'Standard & local pickup delivery active for serviceable PIN codes',
                }
              : undefined,
            returnsConfig: res.settings.returnsConfig
              ? {
                  ...res.settings.returnsConfig,
                  returnShippingChargeNote: stripInternalAdminCopy(
                    res.settings.returnsConfig.returnShippingChargeNote || ''
                  ),
                }
              : undefined,
          }));
        }
        setCategories(Array.isArray(res?.categories) ? res.categories : []);
        setCoupons(
          Array.isArray(res?.coupons)
            ? res.coupons.map((cpn) => ({
                ...cpn,
                terms: stripInternalAdminCopy(cpn.terms || ''),
                description: stripInternalAdminCopy(cpn.description || ''),
              }))
            : []
        );
        setReviews(Array.isArray(res?.reviews) ? res.reviews : []);
        if (res?.razorpayMode) setRazorpayMode(res.razorpayMode);
      })
      .catch(async () => {
        const fb = await import('@/data/fallbackCatalog');
        setCategories((prev) => (prev.length > 0 ? prev : fb.FALLBACK_CATEGORIES));
        setCoupons((prev) =>
          prev.length > 0
            ? prev
            : fb.FALLBACK_COUPONS.map((cpn) => ({
                ...cpn,
                terms: stripInternalAdminCopy(cpn.terms || ''),
                description: stripInternalAdminCopy(cpn.description || ''),
              }))
        );
        setReviews((prev) => (prev.length > 0 ? prev : fb.FALLBACK_REVIEWS));
      });

    apiFetch<{ products: Product[] }>('/api/products')
      .then((res) => setProducts(Array.isArray(res?.products) ? res.products : []))
      .catch(async () => {
        const fb = await import('@/data/fallbackCatalog');
        setProducts((prev) => (prev.length > 0 ? prev : fb.FALLBACK_PRODUCTS));
      })
      .finally(() => setProductsLoading(false));
  };

  const refreshCustomerCart = async () => {
    try {
      const res = await apiFetch<{ items: CartItem[] }>('/api/cart');
      setCartItems(Array.isArray(res?.items) ? res.items : []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadPublicData();
    apiFetch<{ user: SafeUser | null; isAdmin?: boolean }>('/api/auth/me')
      .then(async (res) => {
        if (res?.user) {
          setUser(res.user);
          await refreshCustomerCart();
          apiFetch<{ ids: string[] }>('/api/wishlist')
            .then((w) => setWishlistedIds(Array.isArray(w?.ids) ? w.ids : []))
            .catch(() => { });
        }
      })
      .catch(() => { })
      .finally(() => setBagLoading(false));

    apiFetch<{ admin: SafeUser | null }>('/api/auth/admin-status', { scope: 'admin' })
      .then((res) => {
        if (res?.admin) setAdminSessionUser(res.admin);
      })
      .catch(() => { });

    // Ensure initial browser history entry carries view state so mobile Back navigates cleanly
    if (!window.history.state?.vadivasalView) {
      window.history.replaceState(
        { vadivasalView: getViewFromPath(window.location.pathname, window.location.search) },
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }

    const onPop = (event: PopStateEvent) => {
      // Close any open modal/drawer first when mobile Back is pressed
      if (overlayStateRef.current.quickViewOpen) {
        setQuickViewProduct(null);
      }
      if (overlayStateRef.current.searchOpen) {
        setSearchOpen(false);
      }
      if (overlayStateRef.current.menuOpen) {
        setMenuOpen(false);
      }
      if (overlayStateRef.current.policyOpen) {
        setPolicyModal(null);
      }
      const stateView = (event.state as { vadivasalView?: View } | null)?.vadivasalView;
      if (stateView) {
        setView(stateView);
      } else {
        setView(getViewFromPath(window.location.pathname, window.location.search));
      }
    };
    const onInvalidField = (e: Event) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement
      ) {
        const form = target.form;
        const firstInvalid = form ? form.querySelector<HTMLElement>(':invalid') : target;
        if (!firstInvalid || firstInvalid === target) {
          window.requestAnimationFrame(() => scrollToElement(target, true));
        }
      }
    };
    document.addEventListener('invalid', onInvalidField, true);
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('invalid', onInvalidField, true);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  // Keep modal/drawer ref synced and push lightweight history entry when opening overlays so phone Back closes them instead of leaving the page
  useEffect(() => {
    const prev = overlayStateRef.current;
    const anyWasOpen = prev.menuOpen || prev.searchOpen || prev.quickViewOpen || prev.policyOpen;
    const nextState = {
      menuOpen,
      searchOpen,
      quickViewOpen: Boolean(quickViewProduct),
      policyOpen: Boolean(policyModal),
    };
    overlayStateRef.current = nextState;
    const anyNowOpen =
      nextState.menuOpen || nextState.searchOpen || nextState.quickViewOpen || nextState.policyOpen;
    if (!anyWasOpen && anyNowOpen) {
      window.history.pushState(
        { vadivasalView: view, vadivasalOverlay: true },
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, [menuOpen, searchOpen, quickViewProduct, policyModal, view]);

  const cartSubtotal = useMemo(
    () =>
      (Array.isArray(cartItems) ? cartItems : []).reduce(
        (sum, item) => sum + (item.product?.sellingPrice || 0) * item.quantity,
        0
      ),
    [cartItems]
  );
  const cartCount = useMemo(
    () => (Array.isArray(cartItems) ? cartItems : []).reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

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
        setCartItems(Array.isArray(res?.items) ? res.items : []);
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
      .then((w) => setWishlistedIds(Array.isArray(w?.ids) ? w.ids : []))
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
      setCartItems(Array.isArray(res?.items) ? res.items : []);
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
      setCartItems(Array.isArray(res?.items) ? res.items : []);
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
      setCartItems(Array.isArray(res?.items) ? res.items : []);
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
      setWishlistedIds(Array.isArray(res?.ids) ? res.ids : []);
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

  const wishlistedProducts = useMemo(() => {
    const safeProducts = Array.isArray(products) ? products : [];
    const safeIds = Array.isArray(wishlistedIds) ? wishlistedIds : [];
    return safeProducts.filter((p) => safeIds.includes(p.id));
  }, [products, wishlistedIds]);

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
    <StoreUIProvider value={{ lang, setLang: handleLanguageChange, t, settings, notify: pushToast }}>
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

      {/* Full-Screen Zara-Inspired Hamburger Navigation Overlay (Lazy Loaded) */}
      {menuOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* Full-Screen Search Overlay (Lazy Loaded) */}
      {searchOpen && (
        <Suspense fallback={null}>
          <SearchOverlay
            open={searchOpen}
            lang={lang}
            products={products}
            onClose={() => setSearchOpen(false)}
            onSelectProduct={(prod) => navigate({ name: 'product', productId: prod.id })}
            onSubmitSearch={(q) => navigate({ name: 'catalog', category: 'all', query: q })}
          />
        </Suspense>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1440px] px-6 py-24 text-center text-xs uppercase tracking-[0.2em] text-[#888888]">
              Loading...
            </div>
          }
        >
        {view.name === 'home' && (
          <HomePage
            lang={lang}
            settings={settings}
            products={products}
            productsLoading={productsLoading}
            coupons={coupons}
            copiedCoupon={copiedCoupon}
            wishlistedIds={wishlistedIds}
            newsletterEmail={newsletterEmail}
            onChangeNewsletterEmail={setNewsletterEmail}
            onSubmitNewsletter={handleNewsletter}
            onScrollToOffers={scrollToReopeningOffers}
            onSelectCategory={(cat) => navigate({ name: 'catalog', category: cat })}
            onViewNewArrivals={() => navigate({ name: 'catalog', category: 'all', newArrival: true })}
            onExploreOffers={() => navigate({ name: 'catalog', category: 'all', offerOnly: true })}
            onViewCouponProducts={(cpn) =>
              navigate({ name: 'catalog', category: 'all', couponCode: cpn.code })
            }
            onCopyCoupon={handleCopyCoupon}
            onSelectProduct={(prod, scroll) =>
              navigate({ name: 'product', productId: prod.id, scrollToReviews: Boolean(scroll) }, Boolean(scroll))
            }
            onQuickView={(prod) => setQuickViewProduct(prod)}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {view.name === 'catalog' && (
          <CatalogSection
            lang={lang}
            initialCategory={view.category}
            initialOfferOnly={view.offerOnly}
            initialNewArrival={view.newArrival}
            initialQuery={view.query}
            initialCouponCode={view.couponCode}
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
          <WishlistPage
            lang={lang}
            products={wishlistedProducts}
            onExploreAll={() => navigate({ name: 'catalog', category: 'all' })}
            onSelectProduct={(prod, scroll) =>
              navigate({ name: 'product', productId: prod.id, scrollToReviews: Boolean(scroll) }, Boolean(scroll))
            }
            onQuickView={(prod) => setQuickViewProduct(prod)}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={handleQuickAdd}
          />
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
        </Suspense>
      </main>

      <Footer
        lang={lang}
        settings={settings}
        onNavigate={(nextView) => navigate(nextView)}
        onScrollToOffers={scrollToReopeningOffers}
      />

      {/* Quick View Modal (Lazy Loaded) */}
      {quickViewProduct && (
        <Suspense fallback={null}>
          <QuickViewModal
            product={quickViewProduct}
            lang={lang}
            wishlisted={wishlistedIds.includes(quickViewProduct.id)}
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
        </Suspense>
      )}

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
              className="relative z-10 w-full max-w-md rounded-2xl border border-[#EAEAEA] bg-white p-7 shadow-xl"
            >
              <h3 className="font-display text-3xl text-[#111111]">{policyModal.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#666666]">{policyModal.body}</p>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="mt-6 rounded-lg bg-[#111111] px-6 py-2.5 text-[11px] uppercase tracking-[0.18em] text-white hover:bg-[#333333]"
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
              className={`rounded-xl border px-4 py-3 text-xs tracking-wide text-white shadow-lg ${item.type === 'error'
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
    </StoreUIProvider>
  );
}
