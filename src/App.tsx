import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Heart,
  Instagram,
  Menu,
  Phone,
  Search,
  ShoppingBag,
  Star,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { CartItem, Category, Coupon, Product, Review, SafeUser, StoreSettings } from './types';
import { apiFetch, formatINR, setCustomerToken } from './lib/api';
import { copy, type Lang } from './lib/i18n';
import SafeImage from './components/SafeImage';
import FashionShowcase3D from './components/FashionShowcase3D';
import ProductCard from './components/ProductCard';
import CatalogSection from './components/CatalogSection';
import ProductDetailView from './components/ProductDetailView';
import CartDrawer from './components/CartDrawer';
import CheckoutFlow from './components/CheckoutFlow';
import AuthModal from './components/AuthModal';
import AccountView from './components/AccountView';
import AdminDashboard from './components/admin/AdminDashboard';

gsap.registerPlugin(ScrollTrigger);

type View =
  | { name: 'home' }
  | { name: 'catalog'; category: string; offerOnly?: boolean; query?: string }
  | { name: 'product'; productId: string }
  | { name: 'checkout' }
  | { name: 'account' }
  | { name: 'wishlist' }
  | { name: 'admin' };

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
  announcementBar: 'Opening Offers: ₹1, ₹49 & ₹99 campaign shirts — terms apply · Free shipping over ₹1,499',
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
  shippingPolicyText: 'Local and Tamil Nadu shipping.',
  privacyPolicyText: 'Customer information is kept strictly private.',
  termsText: 'Offer campaigns require manual verification.',
  demoModeBanner: 'Demo Store · Razorpay Test Mode Only',
};

const HERO_IMG = '/src/assets/images/hero_menswear_editorial_1798215826790.jpg';
const SHOP_FRONT_IMG = '/assets/aistudio/IMG_20261225_214045_058bcaf8.jpg';
const SHOP_POSTER_IMG = '/assets/aistudio/IMG_20261225_214322_4b1d75bb.jpg';

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const t = copy[lang];

  const [view, setView] = useState<View>(() =>
    window.location.pathname.startsWith('/admin') ? { name: 'admin' } : { name: 'home' }
  );

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [razorpayMode, setRazorpayMode] = useState<'live_test_api' | 'demo_test_simulation'>('demo_test_simulation');

  const [user, setUser] = useState<SafeUser | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistedIds, setWishlistedIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [scrollProgress, setScrollProgress] = useState(0);

  const heroRef = useRef<HTMLDivElement | null>(null);

  const pushToast = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  };

  const navigate = (next: View) => {
    setView(next);
    setMobileMenuOpen(false);
    const targetPath = next.name === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadPublicData = () => {
    apiFetch<{
      settings: StoreSettings;
      categories: Category[];
      coupons: Coupon[];
      reviews: Review[];
      razorpayMode: 'live_test_api' | 'demo_test_simulation';
    }>('/api/store/public')
      .then((res) => {
        setSettings(res.settings);
        setCategories(res.categories);
        setCoupons(res.coupons);
        setReviews(res.reviews);
        setRazorpayMode(res.razorpayMode);
      })
      .catch(() => {});

    apiFetch<{ products: Product[] }>('/api/products')
      .then((res) => setProducts(res.products))
      .catch(() => {});
  };

  const refreshCustomerCart = async () => {
    try {
      const res = await apiFetch<{ items: CartItem[] }>('/api/cart');
      setCartItems(res.items);
    } catch {
      // Guest cart stays in state
    }
  };

  useEffect(() => {
    loadPublicData();
    apiFetch<{ user: SafeUser | null }>('/api/auth/me')
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          void refreshCustomerCart();
          apiFetch<{ ids: string[] }>('/api/wishlist')
            .then((w) => setWishlistedIds(w.ids))
            .catch(() => {});
        }
      })
      .catch(() => {});

    const onPop = () => {
      setView(window.location.pathname.startsWith('/admin') ? { name: 'admin' } : { name: 'home' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Subtle scroll progress bar
  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(total > 0 ? Math.min(1, window.scrollY / total) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // GSAP subtle entrance for hero text
  useEffect(() => {
    if (view.name !== 'home' || !heroRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'all',
      });
    }, heroRef);
    return () => ctx.revert();
  }, [view.name]);

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + (item.product?.sellingPrice || 0) * item.quantity, 0),
    [cartItems]
  );
  const cartCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.quantity, 0), [cartItems]);

  const handleAuthSuccess = async (loggedUser: SafeUser) => {
    setUser(loggedUser);
    // Merge guest cart into persistent server cart
    if (cartItems.length > 0) {
      try {
        const merged = await apiFetch<{ items: CartItem[] }>('/api/cart/merge', {
          method: 'POST',
          body: JSON.stringify({
            items: cartItems.map((c) => ({ productId: c.productId, variantId: c.variantId, quantity: c.quantity })),
          }),
        });
        setCartItems(merged.items);
      } catch {
        await refreshCustomerCart();
      }
    } else {
      await refreshCustomerCart();
    }
    apiFetch<{ ids: string[] }>('/api/wishlist')
      .then((w) => setWishlistedIds(w.ids))
      .catch(() => {});
    pushToast(`Welcome, ${loggedUser.name}`, 'success');
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setCustomerToken(null);
    setUser(null);
    setCartItems([]);
    setWishlistedIds([]);
    pushToast('Signed out.', 'info');
    navigate({ name: 'home' });
  };

  const handleAddToCart = async (product: Product, variantId: string, quantity = 1, openCheckout = false) => {
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant || variant.stock < 1) {
      pushToast('Selected size is currently out of stock.', 'error');
      return;
    }

    if (user) {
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
    } else {
      const key = `${product.id}__${variant.id}`;
      setCartItems((prev) => {
        const existing = prev.find((c) => c.key === key);
        if (existing) {
          return prev.map((c) =>
            c.key === key ? { ...c, quantity: Math.min(variant.stock, c.quantity + quantity) } : c
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            variantId: variant.id,
            size: variant.size,
            color: variant.color,
            colorHex: variant.colorHex,
            quantity: Math.min(variant.stock, quantity),
            product: {
              id: product.id,
              name: product.name,
              slug: product.slug,
              brand: product.brand,
              image: product.images[0] || '',
              sellingPrice: product.sellingPrice,
              regularPrice: product.regularPrice,
              stock: variant.stock,
              category: product.category,
              offerTag: product.offerTag,
            },
          },
        ];
      });
    }

    pushToast(`Added ${product.name} to bag`, 'success');
    if (openCheckout) navigate({ name: 'checkout' });
    else setCartOpen(true);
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
    if (user) {
      try {
        const res = await apiFetch<{ items: CartItem[] }>(`/api/cart/items/${key}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity: qty }),
        });
        setCartItems(res.items);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Unable to update quantity.', 'error');
      }
    } else {
      setCartItems((prev) => prev.map((c) => (c.key === key ? { ...c, quantity: qty } : c)));
    }
  };

  const handleRemoveCartItem = async (key: string) => {
    if (user) {
      try {
        const res = await apiFetch<{ items: CartItem[] }>(`/api/cart/items/${key}`, { method: 'DELETE' });
        setCartItems(res.items);
      } catch {
        // ignore
      }
    } else {
      setCartItems((prev) => prev.filter((c) => c.key !== key));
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

  const featuredProducts = useMemo(() => products.filter((p) => p.featured).slice(0, 6), [products]);
  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistedIds.includes(p.id)),
    [products, wishlistedIds]
  );

  // Completely separate Admin Dashboard experience
  if (view.name === 'admin') {
    return (
      <>
        <AdminDashboard
          onExitAdmin={() => navigate({ name: 'home' })}
          onSettingsUpdated={loadPublicData}
          onToast={pushToast}
        />
        <div className="fixed bottom-5 right-5 z-[60] space-y-2">
          {toasts.map((item) => (
            <div
              key={item.id}
              className={`px-4 py-2.5 text-xs font-medium text-white shadow-lg ${
                item.type === 'error' ? 'bg-red-700' : item.type === 'success' ? 'bg-emerald-800' : 'bg-[#171717]'
              }`}
            >
              {item.message}
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F6F1] text-[#171717]">
      {/* Scroll progress indicator */}
      <div
        className="fixed left-0 top-0 z-50 h-[2px] bg-[#E87532] transition-[width] duration-75"
        style={{ width: `${scrollProgress * 100}%` }}
        aria-hidden="true"
      />

      {/* Slim Dismissible Announcement Bar */}
      {settings.announcementActive && announcementVisible && (
        <div className="flex h-9 items-center justify-between bg-[#171717] px-4 text-xs text-white/90">
          <div className="mx-auto truncate pr-4 text-center">
            {lang === 'ta' && settings.announcementBarTa ? settings.announcementBarTa : settings.announcementBar}
          </div>
          <button
            type="button"
            onClick={() => setAnnouncementVisible(false)}
            className="shrink-0 text-white/60 hover:text-white"
            aria-label="Dismiss announcement"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Clean 3-Zone Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#E2DDD4] bg-[#F8F6F1]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => navigate({ name: 'home' })}
            className="whitespace-nowrap shrink-0 font-display text-2xl font-semibold tracking-tight text-[#171717]"
          >
            {settings.logoText || settings.storeName}
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#4E4B46] md:flex">
            <button
              type="button"
              onClick={() => navigate({ name: 'home' })}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#171717]"
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'catalog', category: 'men' })}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#171717]"
            >
              {t.navMen}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'catalog', category: 'kids' })}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#171717]"
            >
              {t.navKids}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'catalog', category: 'footwear' })}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#171717]"
            >
              {t.navFootwear}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'catalog', category: 'all', offerOnly: true })}
              className="whitespace-nowrap shrink-0 text-[#C95F20] transition-colors hover:text-[#171717]"
            >
              {t.navOffers}
            </button>
          </nav>

          {/* Zone 3: Essential shopping actions */}
          <div className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              className="p-1.5 text-[#171717] transition-colors hover:text-[#E87532]"
              aria-label="Search products"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'wishlist' })}
              className="hidden p-1.5 text-[#171717] transition-colors hover:text-[#E87532] sm:inline-flex"
              aria-label="Wishlist"
            >
              <Heart className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => (user ? navigate({ name: 'account' }) : setAuthOpen(true))}
              className="p-1.5 text-[#171717] transition-colors hover:text-[#E87532]"
              aria-label="Account"
            >
              <UserIcon className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-[#171717] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#E87532]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="tabular-nums">{cartCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((m) => !m)}
              className="p-1 text-[#171717] md:hidden"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live Search Dropdown */}
        {searchOpen && (
          <div className="border-t border-[#E2DDD4] bg-white px-6 py-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchOpen(false);
                navigate({ name: 'catalog', category: 'all', query: searchQuery });
              }}
              className="mx-auto flex max-w-2xl items-center gap-3"
            >
              <Search className="h-4 w-4 text-[#66635E]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shirts, polos, jeans, kids dresses, chappals, sneakers..."
                className="flex-1 text-sm outline-none"
              />
              <button type="submit" className="bg-[#171717] px-4 py-2 text-xs font-medium text-white hover:bg-[#E87532]">
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E2DDD4] bg-[#F8F6F1] px-6 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <button type="button" className="text-left" onClick={() => navigate({ name: 'home' })}>
                {t.navHome}
              </button>
              <button type="button" className="text-left" onClick={() => navigate({ name: 'catalog', category: 'men' })}>
                {t.navMen}
              </button>
              <button type="button" className="text-left" onClick={() => navigate({ name: 'catalog', category: 'kids' })}>
                {t.navKids}
              </button>
              <button type="button" className="text-left" onClick={() => navigate({ name: 'catalog', category: 'footwear' })}>
                {t.navFootwear}
              </button>
              <button
                type="button"
                className="text-left text-[#C95F20]"
                onClick={() => navigate({ name: 'catalog', category: 'all', offerOnly: true })}
              >
                {t.navOffers}
              </button>
              <button type="button" className="text-left" onClick={() => navigate({ name: 'wishlist' })}>
                Wishlist ({wishlistedIds.length})
              </button>
              <button
                type="button"
                className="text-left text-[#66635E]"
                onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
              >
                {lang === 'en' ? 'தமிழில் காண்க' : 'Switch to English'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view.name === 'home' && (
          <>
            {/* HERO SECTION */}
            <section ref={heroRef} className="relative h-[82vh] min-h-[560px] max-h-[820px] w-full overflow-hidden bg-[#171717]">
              <SafeImage
                src={HERO_IMG}
                alt="VADIVASAL contemporary men's wear lookbook"
                loading="eager"
                className="h-full w-full object-cover object-[70%_22%]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />
              <div className="absolute inset-0 mx-auto flex max-w-7xl flex-col justify-center px-6">
                <div className="max-w-xl text-white">
                  <p className="hero-reveal text-xs font-medium tracking-wide text-white/85">
                    {lang === 'ta' ? `${settings.storeNameTa} · ${settings.townTa}` : `${settings.town} · Men's & Kids Wear · Shoe Mart`}
                  </p>
                  <h1 className="hero-reveal mt-4 font-display text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[1.08] tracking-tight">
                    {t.heroHeadline}
                  </h1>
                  <p className="hero-reveal mt-5 max-w-md text-base leading-relaxed text-white/85">
                    {t.heroSub}
                  </p>
                  <div className="hero-reveal mt-8 flex flex-wrap gap-3.5">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'catalog', category: 'men' })}
                      className="inline-flex h-12 items-center gap-2 bg-[#E87532] px-7 text-sm font-medium text-white transition-colors hover:bg-[#C95F20]"
                    >
                      <span>{t.shopMen}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'catalog', category: 'kids' })}
                      className="inline-flex h-12 items-center border border-white/75 px-7 text-sm font-medium text-white transition-colors hover:bg-white hover:text-[#171717]"
                    >
                      {t.exploreKids}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* SHOP BY DEPARTMENT */}
            <section className="mx-auto max-w-7xl px-6 py-20">
              <div className="flex items-end justify-between gap-4 border-b border-[#E2DDD4] pb-5">
                <h2 className="font-display text-3xl text-[#171717] md:text-4xl">{t.categoriesTitle}</h2>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'catalog', category: 'all' })}
                  className="text-sm font-medium text-[#171717] underline underline-offset-4 hover:text-[#E87532]"
                >
                  {t.viewAll}
                </button>
              </div>
              <div className="mt-10 grid gap-8 md:grid-cols-3">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate({ name: 'catalog', category: cat.slug })}
                    className="group flex flex-col text-left"
                  >
                    <div className="aspect-[3/4] w-full overflow-hidden bg-[#EFECE6]">
                      <SafeImage
                        src={cat.image}
                        alt={cat.name}
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                      />
                    </div>
                    <h3 className="mt-4 font-display text-2xl text-[#171717] group-hover:text-[#E87532]">
                      {lang === 'ta' ? cat.nameTa : cat.name}
                    </h3>
                    <p className="mt-1 text-sm text-[#66635E]">{cat.description}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* FEATURED COLLECTION */}
            <section className="mx-auto max-w-7xl px-6 pb-20">
              <div className="flex items-end justify-between gap-4 border-b border-[#E2DDD4] pb-5">
                <div>
                  <h2 className="font-display text-3xl text-[#171717] md:text-4xl">{t.featuredTitle}</h2>
                  <p className="mt-1 text-sm text-[#66635E]">Live catalog served directly from the store database.</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'catalog', category: 'all' })}
                  className="text-sm font-medium text-[#171717] underline underline-offset-4 hover:text-[#E87532]"
                >
                  {t.viewAll}
                </button>
              </div>
              <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3">
                {featuredProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    lang={lang}
                    wishlisted={wishlistedIds.includes(p.id)}
                    onSelect={(prod) => navigate({ name: 'product', productId: prod.id })}
                    onToggleWishlist={handleToggleWishlist}
                    onQuickAdd={handleQuickAdd}
                  />
                ))}
              </div>
            </section>

            {/* 3D INTERACTIVE SHOWCASE + AUTHENTIC STORE STORY */}
            <section className="border-y border-[#E2DDD4] bg-white py-20">
              <div className="mx-auto grid max-w-7xl items-stretch gap-12 px-6 lg:grid-cols-12">
                <div className="flex flex-col justify-center lg:col-span-5">
                  <p className="text-xs font-medium text-[#C95F20]">Interactive Atelier Preview</p>
                  <h2 className="mt-2 font-display text-3xl leading-tight text-[#171717] md:text-4xl">
                    {t.bannerHeadline}
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-[#4E4B46]">
                    {t.bannerSub} Drag the tailored linen sculpture to inspect proportions, collar structure, and matte
                    fabric weave inspired by our everyday formal and casual shirt range.
                  </p>
                  <div className="mt-8 grid grid-cols-2 gap-6 border-t border-[#E2DDD4] pt-6 text-sm">
                    <div>
                      <div className="font-semibold text-[#171717]">Men & Kids Sizes</div>
                      <div className="mt-1 text-xs text-[#66635E]">S–3XL, 2–12Y & UK 6–11 footwear</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#171717]">Demo Test Checkout</div>
                      <div className="mt-1 text-xs text-[#66635E]">Razorpay Test Mode & COD</div>
                    </div>
                  </div>
                </div>
                <div className="h-[420px] bg-[#EFECE6] lg:col-span-7">
                  <FashionShowcase3D className="h-full w-full" />
                </div>
              </div>
            </section>

            {/* OPENING OFFERS & REAL STOREFRONT PHOTOGRAPHS */}
            <section className="mx-auto max-w-7xl px-6 py-20">
              <div className="grid items-stretch gap-12 lg:grid-cols-12">
                <div className="flex flex-col justify-center lg:col-span-6">
                  <h2 className="font-display text-3xl text-[#171717] md:text-4xl">{t.offersTitle}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#66635E]">{t.offersSub}</p>

                  <div className="mt-8 divide-y divide-[#E2DDD4] border-y border-[#E2DDD4]">
                    {coupons.map((c) => (
                      <div key={c.id} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-[#C95F20]">{c.code}</span>
                            <span className="text-sm font-medium text-[#171717]">
                              {lang === 'ta' && c.titleTa ? c.titleTa : c.title}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#66635E]">{c.terms}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate({ name: 'catalog', category: 'all', offerOnly: true })}
                          className="shrink-0 whitespace-nowrap border border-[#171717] px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white"
                        >
                          View Items
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 lg:col-span-6">
                  <div className="overflow-hidden bg-[#EFECE6]">
                    <SafeImage
                      src={SHOP_FRONT_IMG}
                      alt="VADIVASAL Men's & Kids Wear and Shoe Mart storefront in Kalayarkoil"
                      className="h-full min-h-[280px] w-full object-cover"
                    />
                  </div>
                  <div className="overflow-hidden bg-[#EFECE6]">
                    <SafeImage
                      src={SHOP_POSTER_IMG}
                      alt="VADIVASAL Grand Opening Offer Poster showing ₹1, ₹49, and ₹99 campaigns"
                      className="h-full min-h-[280px] w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* REVIEWS & NEWSLETTER */}
            <section className="border-t border-[#E2DDD4] bg-[#EFECE6]/60 py-20">
              <div className="mx-auto max-w-7xl px-6">
                <div className="grid gap-12 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <h2 className="font-display text-3xl text-[#171717]">{t.reviewsTitle}</h2>
                    <p className="mt-1 text-xs text-[#66635E]">Sample seed reviews are clearly labeled as demo entries.</p>
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      {reviews.slice(0, 4).map((r) => (
                        <div key={r.id} className="border border-[#E2DDD4] bg-white p-5">
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: r.rating }).map((_, i) => (
                              <Star key={i} className="h-3.5 w-3.5 fill-[#E87532] text-[#E87532]" />
                            ))}
                          </div>
                          <h3 className="mt-2.5 text-sm font-semibold text-[#171717]">{r.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#4E4B46]">{r.comment}</p>
                          <div className="mt-3 text-[11px] text-[#66635E]">{r.authorName}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-center border border-[#E2DDD4] bg-white p-8 lg:col-span-5">
                    <h2 className="font-display text-2xl text-[#171717]">{t.newsletterTitle}</h2>
                    <p className="mt-2 text-sm text-[#66635E]">{t.newsletterSub}</p>
                    <form onSubmit={handleNewsletter} className="mt-6 flex flex-col gap-3 sm:flex-row">
                      <input
                        type="email"
                        required
                        value={newsletterEmail}
                        onChange={(e) => setNewsletterEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 flex-1 border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
                      />
                      <button
                        type="submit"
                        className="h-11 bg-[#171717] px-6 text-sm font-medium text-white hover:bg-[#E87532]"
                      >
                        Subscribe
                      </button>
                    </form>
                    <div className="mt-6 border-t border-[#E2DDD4] pt-5 text-xs text-[#66635E]">
                      <div className="flex items-center gap-2 font-medium text-[#171717]">
                        <Instagram className="h-4 w-4 text-[#E87532]" />
                        <span>{settings.instagramHandle}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5" />
                        <span className="tabular-nums">{settings.phones.join(' · ')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {view.name === 'catalog' && (
          <CatalogSection
            lang={lang}
            initialCategory={view.category}
            initialOfferOnly={view.offerOnly}
            initialQuery={view.query}
            wishlistedIds={wishlistedIds}
            onSelectProduct={(p) => navigate({ name: 'product', productId: p.id })}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {view.name === 'product' && (
          <ProductDetailView
            productId={view.productId}
            lang={lang}
            settings={settings}
            user={user}
            wishlistedIds={wishlistedIds}
            onBack={() => navigate({ name: 'catalog', category: 'all' })}
            onSelectProduct={(p) => navigate({ name: 'product', productId: p.id })}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onRequireLogin={() => setAuthOpen(true)}
            onToast={pushToast}
          />
        )}

        {view.name === 'checkout' && (
          <CheckoutFlow
            items={cartItems}
            settings={settings}
            coupons={coupons}
            user={user}
            razorpayMode={razorpayMode}
            onRequireLogin={() => setAuthOpen(true)}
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
            onRequireLogin={() => setAuthOpen(true)}
            onLogout={handleLogout}
            onProfileUpdated={setUser}
            onReorderComplete={() => {
              void refreshCustomerCart();
              setCartOpen(true);
            }}
            onToast={pushToast}
          />
        )}

        {view.name === 'wishlist' && (
          <section className="mx-auto max-w-7xl px-6 py-12">
            <h1 className="font-display text-3xl text-[#171717]">Saved Wishlist</h1>
            {wishlistedProducts.length === 0 ? (
              <div className="mt-8 border border-[#E2DDD4] bg-white py-16 text-center">
                <Heart className="mx-auto h-8 w-8 stroke-[1.25] text-[#66635E]" />
                <p className="mt-3 text-sm text-[#66635E]">No saved items yet. Tap the heart icon on any item.</p>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'catalog', category: 'all' })}
                  className="mt-5 bg-[#171717] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#E87532]"
                >
                  Explore Store
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
                {wishlistedProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    lang={lang}
                    wishlisted
                    onSelect={(prod) => navigate({ name: 'product', productId: prod.id })}
                    onToggleWishlist={handleToggleWishlist}
                    onQuickAdd={handleQuickAdd}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Complete Editorial Footer */}
      <footer className="border-t border-[#E2DDD4] bg-[#171717] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="font-display text-2xl">{settings.storeName}</div>
            <p className="mt-1 text-xs text-white/65">{settings.tagline}</p>
            <p className="mt-4 text-xs leading-relaxed text-white/65">
              {settings.town} · {settings.openingHours}
            </p>
            <p className="mt-2 font-mono text-xs text-white/80 tabular-nums">{settings.phones.join(' / ')}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white">Shop</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/70">
              <li>
                <button type="button" onClick={() => navigate({ name: 'catalog', category: 'men' })} className="hover:text-white">
                  Men's Wear
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'catalog', category: 'kids' })} className="hover:text-white">
                  Kids' Wear
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'catalog', category: 'footwear' })} className="hover:text-white">
                  Footwear & Shoe Mart
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'catalog', category: 'all', offerOnly: true })}
                  className="hover:text-white"
                >
                  Promotional Offers
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white">Policies & Support</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/70">
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModal({ title: 'Shipping Policy', body: settings.shippingPolicyText })}
                  className="hover:text-white"
                >
                  Shipping Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModal({ title: 'Return & Refund Policy', body: settings.returnPolicyText })}
                  className="hover:text-white"
                >
                  Return & Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModal({ title: 'Privacy Policy', body: settings.privacyPolicyText })}
                  className="hover:text-white"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModal({ title: 'Terms & Conditions', body: settings.termsText })}
                  className="hover:text-white"
                >
                  Terms & Conditions
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white">Preferences & Management</h3>
            <div className="mt-3 flex flex-col items-start gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
                className="border border-white/25 px-3 py-1.5 text-white/90 hover:border-white"
              >
                {lang === 'en' ? 'Language: English · தமிழ்' : 'மொழி: தமிழ் · English'}
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'admin' })}
                className="text-white/70 underline underline-offset-4 hover:text-[#E87532]"
              >
                Admin Dashboard (/admin)
              </button>
            </div>
            <p className="mt-4 text-[11px] text-white/50">{settings.demoModeBanner}</p>
          </div>
        </div>
        <div className="border-t border-white/10 px-6 py-4 text-center text-[11px] text-white/50">
          © {new Date().getFullYear()} {settings.storeName}. All rights reserved. Prices in INR ({formatINR(0).replace('0', '')}).
        </div>
      </footer>

      {/* Slide-over Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cartItems}
        subtotal={cartSubtotal}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCartItem}
        onProceedCheckout={() => navigate({ name: 'checkout' })}
      />

      {/* Customer Auth Modal */}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={handleAuthSuccess} />

      {/* Policy Modal */}
      <AnimatePresence>
        {policyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50"
              onClick={() => setPolicyModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="relative z-10 w-full max-w-md border border-[#E2DDD4] bg-white p-6"
            >
              <h3 className="font-display text-2xl text-[#171717]">{policyModal.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#4E4B46]">{policyModal.body}</p>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="mt-6 bg-[#171717] px-5 py-2 text-xs font-medium text-white hover:bg-[#E87532]"
              >
                Close
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-[60] space-y-2">
        <AnimatePresence>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={`px-4 py-2.5 text-xs font-medium text-white shadow-lg ${
                item.type === 'error' ? 'bg-red-700' : item.type === 'success' ? 'bg-emerald-800' : 'bg-[#171717]'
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
