import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  ADMIN_COOKIE_NAME,
  AUTH_COOKIE_NAME,
  clearHttpOnlyCookie,
  extractTokenFromRequest,
  hashPassword,
  isAdminRole,
  setHttpOnlyCookie,
  signSession,
  verifyCsrfOrigin,
  verifyPassword,
  verifySession,
  type SessionPayload,
} from './server/auth';
import {
  generateId,
  getDb,
  nextOrderNumber,
  saveDb,
  toSafeUser,
  type StoredUser,
} from './server/db';
import {
  createRazorpayOrder,
  generateExpectedPaymentSignature,
  getRazorpayConfig,
  verifyRazorpayPaymentSignature,
  verifyWebhookSignature,
} from './server/razorpay';
import type { CartItem, Coupon, Order, OrderStatus, Product, Role } from './src/types';

const PORT = Number(process.env.PORT) || 3000;

interface AuthedRequest extends Request {
  session?: SessionPayload;
  rawBody?: string;
}

// Simple in-memory rate limiter for auth endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerWindow = 40, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const key = `${ip}:${req.path}`;
    const entry = rateBuckets.get(key);
    if (!entry || entry.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxPerWindow) {
      return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    }
    next();
  };
}

function hydrateCart(items: CartItem[]): CartItem[] {
  const db = getDb();
  return items
    .map((item) => {
      const product = db.products.find((p) => p.id === item.productId && p.status === 'active');
      if (!product) return null;
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (!variant) return null;
      return {
        ...item,
        size: variant.size,
        color: variant.color,
        colorHex: variant.colorHex,
        quantity: Math.min(Math.max(1, item.quantity), Math.max(1, variant.stock)),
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
      };
    })
    .filter(Boolean) as CartItem[];
}

function computeTotals(
  items: CartItem[],
  deliveryMethod: 'standard' | 'local' | 'pickup',
  couponCode?: string
): {
  hydrated: CartItem[];
  subtotal: number;
  discountAmount: number;
  appliedCoupon?: Coupon;
  couponError?: string;
  shippingCharge: number;
  taxAmount: number;
  totalAmount: number;
} {
  const db = getDb();
  const settings = db.storeSettings;
  const hydrated = hydrateCart(items);
  let subtotal = 0;
  for (const item of hydrated) {
    subtotal += (item.product?.sellingPrice || 0) * item.quantity;
  }

  let discountAmount = 0;
  let appliedCoupon: Coupon | undefined;
  let couponError: string | undefined;

  if (couponCode && couponCode.trim()) {
    const code = couponCode.trim().toUpperCase();
    const c = db.coupons.find((cp) => cp.code.toUpperCase() === code);
    const now = Date.now();
    if (!c || !c.active) {
      couponError = 'Coupon code is not active or does not exist.';
    } else if (new Date(c.startDate).getTime() > now || new Date(c.endDate).getTime() < now) {
      couponError = 'This promotional campaign is outside its valid dates.';
    } else if (c.usedCount >= c.usageLimit) {
      couponError = 'This offer has reached its campaign usage limit.';
    } else if (subtotal < c.minPurchase) {
      couponError = `Minimum order value of ₹${c.minPurchase} required for ${c.code}.`;
    } else {
      if (c.type === 'percentage') {
        const raw = Math.round((subtotal * c.value) / 100);
        discountAmount = c.maxDiscount ? Math.min(raw, c.maxDiscount) : raw;
        appliedCoupon = c;
      } else if (c.type === 'fixed') {
        discountAmount = Math.min(c.value, subtotal);
        appliedCoupon = c;
      } else if (c.type === 'special_price') {
        // Apply special campaign price to one eligible item unit in cart
        const eligibleItem = hydrated.find((item) => {
          if (c.scope === 'all') return true;
          if (c.scope === 'category') return item.product?.category === c.targetCategory;
          if (c.scope === 'product') return (c.targetProductIds || []).includes(item.productId);
          return false;
        });
        if (!eligibleItem || !eligibleItem.product) {
          couponError = `Add a campaign-eligible shirt to use ${c.code}.`;
        } else if (eligibleItem.product.sellingPrice > c.value) {
          discountAmount = eligibleItem.product.sellingPrice - c.value;
          appliedCoupon = c;
        } else {
          appliedCoupon = c;
        }
      }
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  let shippingCharge = 0;
  if (deliveryMethod === 'pickup' || discountedSubtotal === 0) {
    shippingCharge = 0;
  } else if (discountedSubtotal >= settings.freeShippingThreshold) {
    shippingCharge = 0;
  } else if (deliveryMethod === 'local') {
    shippingCharge = settings.localDeliveryCharge;
  } else {
    shippingCharge = settings.standardShippingCharge;
  }

  const taxAmount = settings.taxPercent > 0 ? Math.round((discountedSubtotal * settings.taxPercent) / 100) : 0;
  const totalAmount = Math.max(0, discountedSubtotal + shippingCharge + taxAmount);

  return { hydrated, subtotal, discountAmount, appliedCoupon, couponError, shippingCharge, taxAmount, totalAmount };
}

function getOrSeedEnvAdmin() {
  const db = getDb();
  const envEmail = process.env.ADMIN_INITIAL_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  if (!envPass) return;
  const targetEmail = envEmail || 'admin@vadivasal.store';
  const existing = db.users.find((u) => isAdminRole(u.role) && u.email.toLowerCase() === targetEmail);
  if (!existing) {
    const newAdmin: StoredUser = {
      id: generateId('adm'),
      name: 'Store Owner',
      email: targetEmail,
      mobile: db.storeSettings.phones[0] || '',
      passwordHash: hashPassword(envPass),
      role: 'super_admin',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newAdmin);
    saveDb();
  }
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractTokenFromRequest(req, 'customer');
  const payload = verifySession(token);
  if (!payload) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  if (viaCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !verifyCsrfOrigin(req)) {
    return res.status(403).json({ error: 'Request origin check failed.' });
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === payload.userId && u.active);
  if (!user) {
    return res.status(401).json({ error: 'Account session invalid or deactivated.' });
  }
  req.session = payload;
  next();
}

function requireAdmin(allowedRoles?: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const { token, viaCookie } = extractTokenFromRequest(req, 'admin');
    const payload = verifySession(token);
    if (!payload || !isAdminRole(payload.role)) {
      return res.status(401).json({ error: 'Admin authentication required.' });
    }
    if (viaCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !verifyCsrfOrigin(req)) {
      return res.status(403).json({ error: 'Request origin check failed.' });
    }
    const db = getDb();
    const admin = db.users.find((u) => u.id === payload.userId && u.active && isAdminRole(u.role));
    if (!admin) {
      return res.status(401).json({ error: 'Admin session invalid or deactivated.' });
    }
    if (allowedRoles && !allowedRoles.includes(admin.role)) {
      return res.status(403).json({ error: 'Your role does not have permission for this action.' });
    }
    req.session = { ...payload, role: admin.role };
    next();
  };
}

function deductOrderInventoryOnce(order: Order, actor: string) {
  const db = getDb();
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const variant = product.variants.find((v) => v.id === item.variantId);
    if (!variant) continue;
    const previousStock = variant.stock;
    variant.stock = Math.max(0, variant.stock - item.quantity);
    db.inventoryTransactions.unshift({
      id: generateId('inv'),
      productId: product.id,
      productName: product.name,
      variantId: variant.id,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      change: -item.quantity,
      previousStock,
      newStock: variant.stock,
      reason: `Order ${order.orderNumber}`,
      actor,
      createdAt: new Date().toISOString(),
    });
  }
  if (order.couponCode) {
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === order.couponCode?.toUpperCase());
    if (coupon) {
      coupon.usedCount += 1;
    }
  }
}

async function startServer() {
  getDb();
  getOrSeedEnvAdmin();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(cookieParser());
  app.use(
    express.json({
      limit: '2mb',
      verify: (req: AuthedRequest, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  // Health
  app.get('/api/health', (_req, res) => {
    const rzp = getRazorpayConfig();
    res.json({ ok: true, razorpayMode: rzp.mode });
  });

  // Public Store Data
  app.get('/api/store/public', (_req, res) => {
    const db = getDb();
    const rzp = getRazorpayConfig();
    res.json({
      settings: db.storeSettings,
      categories: db.categories.filter((c) => c.active).sort((a, b) => a.displayOrder - b.displayOrder),
      coupons: db.coupons.filter((c) => c.active),
      razorpayMode: rzp.mode,
      razorpayKeyId: rzp.hasLiveTestKeys ? rzp.keyId : null,
      reviews: db.reviews.slice(0, 8),
    });
  });

  // Serviceable PIN Check
  app.post('/api/pincode/check', (req, res) => {
    const parsed = z.object({ pincode: z.string().regex(/^\d{6}$/) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid 6-digit Indian PIN code.' });
    }
    const db = getDb();
    const { serviceablePincodes, estimatedDeliveryLocal, estimatedDeliveryStandard } = db.storeSettings;
    const isServiceable = serviceablePincodes.includes(parsed.data.pincode);
    const isLocal = parsed.data.pincode === '630551';
    if (!isServiceable) {
      return res.json({
        serviceable: false,
        message: `PIN ${parsed.data.pincode} is not currently in our configured delivery list. Store pickup may be available.`,
      });
    }
    res.json({
      serviceable: true,
      isLocal,
      estimate: isLocal ? estimatedDeliveryLocal : estimatedDeliveryStandard,
      message: isLocal
        ? `Local delivery available — ${estimatedDeliveryLocal}`
        : `Standard shipping available — ${estimatedDeliveryStandard}`,
    });
  });

  // Newsletter
  app.post('/api/newsletter', (req, res) => {
    const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const db = getDb();
    const lower = parsed.data.email.toLowerCase();
    if (!db.newsletter.some((n) => n.email === lower)) {
      db.newsletter.push({ id: generateId('nl'), email: lower, subscribedAt: new Date().toISOString() });
      saveDb();
    }
    res.json({ ok: true, message: 'Thank you for subscribing to store updates.' });
  });

  // Products Catalog (filtering, search, sorting, pagination)
  app.get('/api/products', (req, res) => {
    const db = getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const subcategory = String(req.query.subcategory || '').trim().toLowerCase();
    const brand = String(req.query.brand || '').trim().toLowerCase();
    const size = String(req.query.size || '').trim().toLowerCase();
    const color = String(req.query.color || '').trim().toLowerCase();
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const inStock = req.query.inStock === 'true';
    const featured = req.query.featured === 'true';
    const newArrival = req.query.newArrival === 'true';
    const bestseller = req.query.bestseller === 'true';
    const offerOnly = req.query.offer === 'true';
    const sort = String(req.query.sort || 'popular');

    let list = db.products.filter((p) => p.status === 'active');

    if (category && category !== 'all') list = list.filter((p) => p.category === category);
    if (subcategory) list = list.filter((p) => p.subcategory.toLowerCase() === subcategory);
    if (brand) list = list.filter((p) => p.brand.toLowerCase() === brand);
    if (featured) list = list.filter((p) => p.featured);
    if (newArrival) list = list.filter((p) => p.newArrival);
    if (bestseller) list = list.filter((p) => p.bestseller);
    if (offerOnly) list = list.filter((p) => Boolean(p.offerTag || p.offerCampaignId || p.sellingPrice <= 199));
    if (typeof minPrice === 'number' && !Number.isNaN(minPrice)) list = list.filter((p) => p.sellingPrice >= minPrice);
    if (typeof maxPrice === 'number' && !Number.isNaN(maxPrice)) list = list.filter((p) => p.sellingPrice <= maxPrice);
    if (size) list = list.filter((p) => p.variants.some((v) => v.size.toLowerCase() === size && v.stock > 0));
    if (color) list = list.filter((p) => p.variants.some((v) => v.color.toLowerCase().includes(color) && v.stock > 0));
    if (inStock) list = list.filter((p) => p.variants.some((v) => v.stock > 0));
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameTa || '').toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case 'price_asc':
        list.sort((a, b) => a.sellingPrice - b.sellingPrice);
        break;
      case 'price_desc':
        list.sort((a, b) => b.sellingPrice - a.sellingPrice);
        break;
      case 'newest':
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case 'discount':
        list.sort((a, b) => b.discountPercent - a.discountPercent);
        break;
      default:
        list.sort((a, b) => b.reviewCount * b.rating - a.reviewCount * a.rating);
        break;
    }

    const brands = Array.from(new Set(db.products.filter((p) => p.status === 'active').map((p) => p.brand))).sort();
    const subcategories = Array.from(new Set(db.products.filter((p) => p.status === 'active').map((p) => p.subcategory))).sort();
    const sizes = Array.from(
      new Set(db.products.filter((p) => p.status === 'active').flatMap((p) => p.variants.map((v) => v.size)))
    );

    res.json({ products: list, total: list.length, facets: { brands, subcategories, sizes } });
  });

  app.get('/api/products/:slugOrId', (req, res) => {
    const db = getDb();
    const key = req.params.slugOrId;
    const product = db.products.find((p) => (p.slug === key || p.id === key) && p.status === 'active');
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const reviews = db.reviews.filter((r) => r.productId === product.id);
    const related = db.products
      .filter((p) => p.status === 'active' && p.id !== product.id && p.category === product.category)
      .slice(0, 4);
    res.json({ product, reviews, related });
  });

  // Submit review (verified-purchase check)
  app.post('/api/products/:id/reviews', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        rating: z.number().int().min(1).max(5),
        title: z.string().min(2).max(80),
        comment: z.string().min(5).max(500),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please complete rating, title, and review comment.' });
    }
    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    const user = db.users.find((u) => u.id === req.session!.userId);
    const hasPurchased = db.orders.some(
      (o) =>
        o.userId === req.session!.userId &&
        o.orderStatus !== 'Cancelled' &&
        o.items.some((it) => it.productId === product.id)
    );
    if (!hasPurchased) {
      return res.status(403).json({ error: 'Only customers with a verified purchase can submit a review.' });
    }
    const review = {
      id: generateId('rev'),
      productId: product.id,
      userId: req.session!.userId,
      authorName: user?.name || 'Verified Customer',
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
      verifiedPurchase: true,
      isDemoContent: false,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    const prodReviews = db.reviews.filter((r) => r.productId === product.id);
    product.reviewCount = prodReviews.length;
    product.rating = Number(
      (prodReviews.reduce((acc, r) => acc + r.rating, 0) / Math.max(1, prodReviews.length)).toFixed(1)
    );
    saveDb();
    res.status(201).json({ review });
  });

  // Customer Auth
  app.post('/api/auth/register', rateLimit(20, 60_000), (req, res) => {
    const parsed = z
      .object({
        name: z.string().min(2).max(80),
        email: z.string().email(),
        mobile: z.string().min(10).max(15),
        password: z.string().min(6).max(100),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide a valid name, email, 10-digit mobile, and password (6+ chars).' });
    }
    const db = getDb();
    const email = parsed.data.email.toLowerCase().trim();
    if (db.users.some((u) => u.email.toLowerCase() === email && u.role === 'customer')) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const user: StoredUser = {
      id: generateId('usr'),
      name: parsed.data.name.trim(),
      email,
      mobile: parsed.data.mobile.trim(),
      passwordHash: hashPassword(parsed.data.password),
      role: 'customer',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    saveDb();
    const token = signSession({ userId: user.id, email: user.email, role: user.role, scope: 'customer' });
    setHttpOnlyCookie(res, AUTH_COOKIE_NAME, token);
    res.status(201).json({ user: toSafeUser(user), token });
  });

  app.post('/api/auth/login', rateLimit(25, 60_000), (req, res) => {
    const parsed = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter your email and password.' });
    }
    const db = getDb();
    const email = parsed.data.email.toLowerCase().trim();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.active) {
      return res.status(403).json({ error: 'This account is currently disabled.' });
    }
    const token = signSession({ userId: user.id, email: user.email, role: user.role, scope: 'customer' });
    setHttpOnlyCookie(res, AUTH_COOKIE_NAME, token);
    res.json({ user: toSafeUser(user), token });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearHttpOnlyCookie(res, AUTH_COOKIE_NAME);
    res.json({ ok: true });
  });

  app.post('/api/auth/reset-request', (req, res) => {
    const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter a valid email address.' });
    // Honest demo notice — does not pretend to send real SMTP emails when not configured
    res.json({
      ok: true,
      message: 'If this account exists, password reset instructions require an SMTP provider to be configured in production.',
    });
  });

  app.get('/api/auth/me', (req: AuthedRequest, res) => {
    const { token } = extractTokenFromRequest(req, 'customer');
    const payload = verifySession(token);
    if (!payload) return res.json({ user: null });
    const db = getDb();
    const user = db.users.find((u) => u.id === payload.userId && u.active);
    if (!user) return res.json({ user: null });
    res.json({ user: toSafeUser(user) });
  });

  app.put('/api/auth/profile', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z.object({ name: z.string().min(2).max(80), mobile: z.string().min(10).max(15) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid name and mobile number required.' });
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    user.name = parsed.data.name.trim();
    user.mobile = parsed.data.mobile.trim();
    saveDb();
    res.json({ user: toSafeUser(user) });
  });

  app.put('/api/auth/password', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({ currentPassword: z.string().min(1), newPassword: z.string().min(6).max(100) })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.userId);
    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    user.passwordHash = hashPassword(parsed.data.newPassword);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Auth (completely separate from customer session)
  app.get('/api/auth/admin-status', (req: AuthedRequest, res) => {
    const db = getDb();
    const hasAdmin = db.users.some((u) => isAdminRole(u.role));
    const hasEnvPassword = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());
    const { token } = extractTokenFromRequest(req, 'admin');
    const payload = verifySession(token);
    const adminUser =
      payload && isAdminRole(payload.role)
        ? db.users.find((u) => u.id === payload.userId && u.active && isAdminRole(u.role))
        : null;
    res.json({
      setupRequired: !hasAdmin && !hasEnvPassword,
      admin: adminUser ? toSafeUser(adminUser) : null,
      razorpayMode: getRazorpayConfig().mode,
    });
  });

  // One-time protected first-admin setup when ADMIN_INITIAL_PASSWORD is unset
  app.post('/api/auth/admin-setup', rateLimit(10, 60_000), (req, res) => {
    const db = getDb();
    if (process.env.ADMIN_INITIAL_PASSWORD?.trim()) {
      return res.status(403).json({ error: 'Admin password is managed by server environment configuration.' });
    }
    if (db.users.some((u) => isAdminRole(u.role))) {
      return res.status(403).json({ error: 'An admin account has already been set up. Please sign in.' });
    }
    const parsed = z
      .object({
        name: z.string().min(2).max(80),
        email: z.string().email(),
        password: z.string().min(8).max(100),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter your name, valid email, and a strong password (8+ chars).' });
    }
    const admin: StoredUser = {
      id: generateId('adm'),
      name: parsed.data.name.trim(),
      email: parsed.data.email.toLowerCase().trim(),
      mobile: db.storeSettings.phones[0] || '',
      passwordHash: hashPassword(parsed.data.password),
      role: 'super_admin',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(admin);
    saveDb();
    const token = signSession({ userId: admin.id, email: admin.email, role: admin.role, scope: 'admin' });
    setHttpOnlyCookie(res, ADMIN_COOKIE_NAME, token);
    res.status(201).json({ admin: toSafeUser(admin), token });
  });

  app.post('/api/auth/admin-login', rateLimit(20, 60_000), (req, res) => {
    const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter admin email and password.' });
    const db = getDb();
    const email = parsed.data.email.toLowerCase().trim();
    const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_INITIAL_EMAIL?.trim() || 'admin@vadivasal.store').toLowerCase();

    // Environment password always overrides fallback
    if (envPass && email === envEmail && parsed.data.password === envPass) {
      let envAdmin = db.users.find((u) => isAdminRole(u.role) && u.email.toLowerCase() === envEmail);
      if (!envAdmin) {
        envAdmin = {
          id: generateId('adm'),
          name: 'Store Owner',
          email: envEmail,
          mobile: db.storeSettings.phones[0] || '',
          passwordHash: hashPassword(envPass),
          role: 'super_admin',
          active: true,
          createdAt: new Date().toISOString(),
        };
        db.users.push(envAdmin);
        saveDb();
      }
      const token = signSession({ userId: envAdmin.id, email: envAdmin.email, role: envAdmin.role, scope: 'admin' });
      setHttpOnlyCookie(res, ADMIN_COOKIE_NAME, token);
      return res.json({ admin: toSafeUser(envAdmin), token });
    }

    const admin = db.users.find((u) => u.email.toLowerCase() === email && isAdminRole(u.role));
    if (!admin || !verifyPassword(parsed.data.password, admin.passwordHash)) {
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }
    if (!admin.active) {
      return res.status(403).json({ error: 'Admin account is deactivated.' });
    }
    const token = signSession({ userId: admin.id, email: admin.email, role: admin.role, scope: 'admin' });
    setHttpOnlyCookie(res, ADMIN_COOKIE_NAME, token);
    res.json({ admin: toSafeUser(admin), token });
  });

  app.post('/api/auth/admin-logout', (_req, res) => {
    clearHttpOnlyCookie(res, ADMIN_COOKIE_NAME);
    res.json({ ok: true });
  });

  // Cart (persisted for authenticated customers)
  app.get('/api/cart', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const raw = db.carts[req.session!.userId] || [];
    const totals = computeTotals(raw, 'standard', typeof req.query.coupon === 'string' ? req.query.coupon : undefined);
    res.json({
      items: totals.hydrated,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      appliedCoupon: totals.appliedCoupon,
      couponError: totals.couponError,
      shippingCharge: totals.shippingCharge,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
    });
  });

  app.post('/api/cart/items', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        productId: z.string().min(1),
        variantId: z.string().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid cart item.' });
    const db = getDb();
    const product = db.products.find((p) => p.id === parsed.data.productId && p.status === 'active');
    const variant = product?.variants.find((v) => v.id === parsed.data.variantId);
    if (!product || !variant) return res.status(404).json({ error: 'Product variant not found.' });
    if (variant.stock < 1) return res.status(400).json({ error: 'This size/color is currently out of stock.' });

    const uid = req.session!.userId;
    const cart = db.carts[uid] || [];
    const key = `${product.id}__${variant.id}`;
    const existing = cart.find((c) => c.key === key);
    if (existing) {
      existing.quantity = Math.min(variant.stock, existing.quantity + parsed.data.quantity);
    } else {
      cart.push({
        key,
        productId: product.id,
        variantId: variant.id,
        size: variant.size,
        color: variant.color,
        colorHex: variant.colorHex,
        quantity: Math.min(variant.stock, parsed.data.quantity),
      });
    }
    db.carts[uid] = cart;
    saveDb();
    const totals = computeTotals(cart, 'standard');
    res.json({ items: totals.hydrated, subtotal: totals.subtotal, totalAmount: totals.totalAmount });
  });

  app.patch('/api/cart/items/:key', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z.object({ quantity: z.number().int().min(1).max(20) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid quantity.' });
    const db = getDb();
    const uid = req.session!.userId;
    const cart = db.carts[uid] || [];
    const item = cart.find((c) => c.key === req.params.key);
    if (!item) return res.status(404).json({ error: 'Cart item not found.' });
    const product = db.products.find((p) => p.id === item.productId);
    const variant = product?.variants.find((v) => v.id === item.variantId);
    if (!variant || variant.stock < 1) return res.status(400).json({ error: 'Variant out of stock.' });
    item.quantity = Math.min(variant.stock, parsed.data.quantity);
    saveDb();
    const totals = computeTotals(cart, 'standard');
    res.json({ items: totals.hydrated, subtotal: totals.subtotal, totalAmount: totals.totalAmount });
  });

  app.delete('/api/cart/items/:key', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.session!.userId;
    db.carts[uid] = (db.carts[uid] || []).filter((c) => c.key !== req.params.key);
    saveDb();
    const totals = computeTotals(db.carts[uid], 'standard');
    res.json({ items: totals.hydrated, subtotal: totals.subtotal, totalAmount: totals.totalAmount });
  });

  app.post('/api/cart/merge', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        items: z.array(
          z.object({ productId: z.string(), variantId: z.string(), quantity: z.number().int().min(1).max(20) })
        ),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid merge payload.' });
    const db = getDb();
    const uid = req.session!.userId;
    const cart = db.carts[uid] || [];
    for (const incoming of parsed.data.items) {
      const product = db.products.find((p) => p.id === incoming.productId && p.status === 'active');
      const variant = product?.variants.find((v) => v.id === incoming.variantId);
      if (!product || !variant || variant.stock < 1) continue;
      const key = `${product.id}__${variant.id}`;
      const existing = cart.find((c) => c.key === key);
      if (existing) {
        existing.quantity = Math.min(variant.stock, existing.quantity + incoming.quantity);
      } else {
        cart.push({
          key,
          productId: product.id,
          variantId: variant.id,
          size: variant.size,
          color: variant.color,
          colorHex: variant.colorHex,
          quantity: Math.min(variant.stock, incoming.quantity),
        });
      }
    }
    db.carts[uid] = cart;
    saveDb();
    const totals = computeTotals(cart, 'standard');
    res.json({ items: totals.hydrated, subtotal: totals.subtotal, totalAmount: totals.totalAmount });
  });

  app.post('/api/cart/preview', (req, res) => {
    const parsed = z
      .object({
        items: z.array(
          z.object({
            key: z.string().optional(),
            productId: z.string(),
            variantId: z.string(),
            quantity: z.number().int().min(1).max(20),
          })
        ),
        deliveryMethod: z.enum(['standard', 'local', 'pickup']).default('standard'),
        couponCode: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid cart preview request.' });
    const mapped: CartItem[] = parsed.data.items.map((it) => ({
      key: it.key || `${it.productId}__${it.variantId}`,
      productId: it.productId,
      variantId: it.variantId,
      size: '',
      color: '',
      colorHex: '',
      quantity: it.quantity,
    }));
    const totals = computeTotals(mapped, parsed.data.deliveryMethod, parsed.data.couponCode);
    res.json({
      items: totals.hydrated,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      appliedCoupon: totals.appliedCoupon,
      couponError: totals.couponError,
      shippingCharge: totals.shippingCharge,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
    });
  });

  // Wishlist
  app.get('/api/wishlist', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const ids = db.wishlists[req.session!.userId] || [];
    res.json({ ids });
  });

  app.post('/api/wishlist/toggle', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z.object({ productId: z.string() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid product ID.' });
    const db = getDb();
    const uid = req.session!.userId;
    const list = new Set(db.wishlists[uid] || []);
    if (list.has(parsed.data.productId)) list.delete(parsed.data.productId);
    else list.add(parsed.data.productId);
    db.wishlists[uid] = Array.from(list);
    saveDb();
    res.json({ ids: db.wishlists[uid] });
  });

  // Saved Addresses
  app.get('/api/addresses', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    res.json({ addresses: db.addresses.filter((a) => a.userId === req.session!.userId) });
  });

  app.post('/api/addresses', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        fullName: z.string().min(2),
        mobile: z.string().min(10).max(15),
        email: z.string().email(),
        houseNo: z.string().min(1),
        street: z.string().min(2),
        area: z.string().min(2),
        city: z.string().min(2),
        state: z.string().min(2),
        pincode: z.string().regex(/^\d{6}$/),
        landmark: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please complete all required address fields.' });
    const db = getDb();
    const address = { id: generateId('adr'), userId: req.session!.userId, ...parsed.data };
    db.addresses.push(address);
    saveDb();
    res.status(201).json({ address });
  });

  app.delete('/api/addresses/:id', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    db.addresses = db.addresses.filter((a) => !(a.id === req.params.id && a.userId === req.session!.userId));
    saveDb();
    res.json({ ok: true });
  });

  // Checkout & Order Placement (100% server-validated amounts)
  app.post('/api/orders', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        deliveryMethod: z.enum(['standard', 'local', 'pickup']),
        paymentMethod: z.enum(['razorpay_test', 'cod']),
        couponCode: z.string().optional(),
        instagramHandleSubmitted: z.string().max(80).optional(),
        shippingAddress: z.object({
          fullName: z.string().min(2),
          mobile: z.string().min(10).max(15),
          email: z.string().email(),
          houseNo: z.string().min(1),
          street: z.string().min(2),
          area: z.string().min(2),
          city: z.string().min(2),
          state: z.string().min(2),
          pincode: z.string().regex(/^\d{6}$/),
          landmark: z.string().optional(),
        }),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: 'Please complete all required checkout fields accurately.' });
    }

    const db = getDb();
    const settings = db.storeSettings;
    if (parsed.data.paymentMethod === 'cod' && !settings.codEnabled) {
      return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
    }
    if (parsed.data.deliveryMethod === 'pickup' && !settings.pickupEnabled) {
      return res.status(400).json({ error: 'Store pickup is currently disabled.' });
    }
    if (
      parsed.data.deliveryMethod !== 'pickup' &&
      !settings.serviceablePincodes.includes(parsed.data.shippingAddress.pincode)
    ) {
      return res.status(400).json({
        error: `PIN ${parsed.data.shippingAddress.pincode} is not serviceable for delivery. Select store pickup or try a serviceable PIN (e.g. 630551).`,
      });
    }

    const rawCart = db.carts[req.session!.userId] || [];
    if (rawCart.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty.' });
    }

    // Validate live stock
    for (const c of rawCart) {
      const p = db.products.find((pr) => pr.id === c.productId && pr.status === 'active');
      const v = p?.variants.find((vr) => vr.id === c.variantId);
      if (!p || !v || v.stock < c.quantity) {
        return res.status(400).json({
          error: `Insufficient stock for ${p?.name || 'an item'} (${c.size}). Please update your bag.`,
        });
      }
    }

    const totals = computeTotals(rawCart, parsed.data.deliveryMethod, parsed.data.couponCode);
    if (totals.hydrated.length === 0) {
      return res.status(400).json({ error: 'No available products in your bag.' });
    }
    if (totals.appliedCoupon?.requiresInstagramFollow && !parsed.data.instagramHandleSubmitted?.trim()) {
      return res.status(400).json({
        error: `Coupon ${totals.appliedCoupon.code} requires your Instagram handle for manual staff verification.`,
      });
    }

    const now = new Date().toISOString();
    const orderNumber = nextOrderNumber(db);
    const items = totals.hydrated.map((c) => {
      const p = db.products.find((pr) => pr.id === c.productId)!;
      const v = p.variants.find((vr) => vr.id === c.variantId)!;
      return {
        productId: p.id,
        variantId: v.id,
        name: p.name,
        brand: p.brand,
        image: p.images[0] || '',
        sku: v.sku,
        size: v.size,
        color: v.color,
        quantity: c.quantity,
        unitPrice: p.sellingPrice,
        regularPrice: p.regularPrice,
        lineTotal: p.sellingPrice * c.quantity,
      };
    });

    const isCod = parsed.data.paymentMethod === 'cod';
    const order: Order = {
      id: generateId('ord'),
      orderNumber,
      userId: req.session!.userId,
      customerName: parsed.data.shippingAddress.fullName,
      customerEmail: parsed.data.shippingAddress.email,
      customerMobile: parsed.data.shippingAddress.mobile,
      items,
      shippingAddress: parsed.data.shippingAddress,
      deliveryMethod: parsed.data.deliveryMethod,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      couponCode: totals.appliedCoupon?.code,
      shippingCharge: totals.shippingCharge,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: 'pending',
      orderStatus: isCod ? 'Confirmed' : 'Pending Payment',
      estimatedDelivery:
        parsed.data.deliveryMethod === 'pickup'
          ? 'Ready for pickup within 2–4 hours'
          : parsed.data.deliveryMethod === 'local'
          ? settings.estimatedDeliveryLocal
          : settings.estimatedDeliveryStandard,
      instagramHandleSubmitted: parsed.data.instagramHandleSubmitted?.trim() || undefined,
      instagramVerified: totals.appliedCoupon?.requiresInstagramFollow ? false : undefined,
      statusHistory: [
        {
          status: isCod ? 'Confirmed' : 'Pending Payment',
          note: isCod ? 'Cash on Delivery order placed' : 'Awaiting Razorpay test payment',
          updatedBy: 'customer',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(order);

    // COD confirms immediately and reserves stock; Razorpay deducts on verified payment
    if (isCod) {
      deductOrderInventoryOnce(order, 'cod_order');
      db.carts[req.session!.userId] = [];
    }

    saveDb();
    res.status(201).json({ order });
  });

  app.get('/api/orders', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const orders = db.orders.filter((o) => o.userId === req.session!.userId);
    res.json({ orders });
  });

  app.get('/api/orders/:orderNumber', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const order = db.orders.find(
      (o) =>
        (o.orderNumber === req.params.orderNumber || o.id === req.params.orderNumber) &&
        o.userId === req.session!.userId
    );
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order });
  });

  app.post('/api/orders/:orderNumber/cancel', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const order = db.orders.find(
      (o) => o.orderNumber === req.params.orderNumber && o.userId === req.session!.userId
    );
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(order.orderStatus)) {
      return res.status(400).json({ error: `Cannot cancel order in status "${order.orderStatus}".` });
    }
    order.orderStatus = 'Cancelled';
    order.updatedAt = new Date().toISOString();
    order.statusHistory.push({
      status: 'Cancelled',
      note: 'Cancelled by customer',
      updatedBy: 'customer',
      timestamp: order.updatedAt,
    });
    saveDb();
    res.json({ order });
  });

  app.post('/api/orders/:orderNumber/return', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const order = db.orders.find(
      (o) => o.orderNumber === req.params.orderNumber && o.userId === req.session!.userId
    );
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.orderStatus !== 'Delivered') {
      return res.status(400).json({ error: 'Return requests are allowed after delivery.' });
    }
    order.orderStatus = 'Return Requested';
    order.updatedAt = new Date().toISOString();
    order.statusHistory.push({
      status: 'Return Requested',
      note: 'Customer requested return/exchange',
      updatedBy: 'customer',
      timestamp: order.updatedAt,
    });
    saveDb();
    res.json({ order });
  });

  app.post('/api/orders/:orderNumber/reorder', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const order = db.orders.find(
      (o) => o.orderNumber === req.params.orderNumber && o.userId === req.session!.userId
    );
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const uid = req.session!.userId;
    const cart = db.carts[uid] || [];
    for (const item of order.items) {
      const p = db.products.find((pr) => pr.id === item.productId && pr.status === 'active');
      const v = p?.variants.find((vr) => vr.id === item.variantId);
      if (!p || !v || v.stock < 1) continue;
      const key = `${p.id}__${v.id}`;
      const existing = cart.find((c) => c.key === key);
      if (existing) existing.quantity = Math.min(v.stock, existing.quantity + item.quantity);
      else
        cart.push({
          key,
          productId: p.id,
          variantId: v.id,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          quantity: Math.min(v.stock, item.quantity),
        });
    }
    db.carts[uid] = cart;
    saveDb();
    res.json({ items: hydrateCart(cart) });
  });

  // Razorpay TEST MODE Payment Endpoints
  app.post('/api/payments/create-order', requireCustomer, async (req: AuthedRequest, res) => {
    const parsed = z.object({ orderId: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Order ID is required.' });
    const db = getDb();
    const order = db.orders.find((o) => o.id === parsed.data.orderId && o.userId === req.session!.userId);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ error: 'This order is already paid.' });
    }

    try {
      const rzpOrder = await createRazorpayOrder({
        amountInRupees: order.totalAmount,
        receipt: order.orderNumber,
        notes: { orderId: order.id, orderNumber: order.orderNumber },
      });

      order.razorpayOrderId = rzpOrder.id;
      order.paymentStatus = 'processing';
      order.orderStatus = 'Payment Processing';
      order.updatedAt = new Date().toISOString();

      let paymentRecord = db.payments.find((p) => p.orderId === order.id && p.status !== 'paid');
      if (!paymentRecord) {
        paymentRecord = {
          id: generateId('pay'),
          orderId: order.id,
          orderNumber: order.orderNumber,
          userId: order.userId,
          customerName: order.customerName,
          amount: order.totalAmount,
          currency: 'INR',
          method: 'razorpay_test',
          mode: rzpOrder.mode,
          razorpayOrderId: rzpOrder.id,
          signatureVerified: false,
          status: 'processing',
          refundStatus: 'none',
          createdAt: order.updatedAt,
          updatedAt: order.updatedAt,
        };
        db.payments.unshift(paymentRecord);
      } else {
        paymentRecord.razorpayOrderId = rzpOrder.id;
        paymentRecord.status = 'processing';
        paymentRecord.updatedAt = order.updatedAt;
      }

      saveDb();

      // When operating in demo simulation (no keys in env), return a signed token helper so the test modal can exercise HMAC verification honestly
      const demoPaymentId =
        rzpOrder.mode === 'demo_test_simulation' ? `pay_test_${generateId('sim').slice(4)}` : undefined;
      const demoSignature =
        demoPaymentId ? generateExpectedPaymentSignature(rzpOrder.id, demoPaymentId) : undefined;

      res.json({
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        mode: rzpOrder.mode,
        keyId: rzpOrder.keyId || null,
        orderNumber: order.orderNumber,
        customer: {
          name: order.customerName,
          email: order.customerEmail,
          contact: order.customerMobile,
        },
        demoTestHelper:
          rzpOrder.mode === 'demo_test_simulation'
            ? { paymentId: demoPaymentId, signature: demoSignature }
            : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to initiate payment order.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/payments/verify', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        orderId: z.string().min(1),
        razorpay_order_id: z.string().min(1),
        razorpay_payment_id: z.string().min(1),
        razorpay_signature: z.string().min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Incomplete payment verification payload.' });
    }

    const db = getDb();
    const order = db.orders.find((o) => o.id === parsed.data.orderId && o.userId === req.session!.userId);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    // Idempotency guard
    if (order.paymentStatus === 'paid' && order.razorpayPaymentId === parsed.data.razorpay_payment_id) {
      return res.json({ verified: true, order, idempotent: true });
    }

    if (order.razorpayOrderId !== parsed.data.razorpay_order_id) {
      return res.status(400).json({ error: 'Razorpay order ID mismatch.' });
    }

    const valid = verifyRazorpayPaymentSignature(
      parsed.data.razorpay_order_id,
      parsed.data.razorpay_payment_id,
      parsed.data.razorpay_signature
    );

    const now = new Date().toISOString();
    const paymentRecord = db.payments.find((p) => p.orderId === order.id && p.razorpayOrderId === order.razorpayOrderId);

    if (!valid) {
      order.paymentStatus = 'failed';
      order.orderStatus = 'Pending Payment';
      order.updatedAt = now;
      if (paymentRecord) {
        paymentRecord.status = 'failed';
        paymentRecord.signatureVerified = false;
        paymentRecord.failureReason = 'Invalid HMAC-SHA256 payment signature';
        paymentRecord.updatedAt = now;
      }
      saveDb();
      return res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    }

    const wasAlreadyPaid = order.paymentStatus === 'paid';
    order.paymentStatus = 'paid';
    order.orderStatus = 'Confirmed';
    order.razorpayPaymentId = parsed.data.razorpay_payment_id;
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Confirmed',
      note: `Razorpay test payment verified (${parsed.data.razorpay_payment_id})`,
      updatedBy: 'razorpay_verify',
      timestamp: now,
    });

    if (paymentRecord) {
      paymentRecord.status = 'paid';
      paymentRecord.razorpayPaymentId = parsed.data.razorpay_payment_id;
      paymentRecord.signatureVerified = true;
      paymentRecord.updatedAt = now;
    }

    if (!wasAlreadyPaid) {
      deductOrderInventoryOnce(order, 'razorpay_verify');
      db.carts[order.userId] = [];
    }

    saveDb();
    res.json({ verified: true, order });
  });

  app.post('/api/payments/simulate-failure', requireCustomer, (req: AuthedRequest, res) => {
    const cfg = getRazorpayConfig();
    if (cfg.hasLiveTestKeys) {
      return res.status(400).json({ error: 'Simulation endpoint is disabled when live test keys are active.' });
    }
    const parsed = z.object({ orderId: z.string(), reason: z.string().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Order ID required.' });
    const db = getDb();
    const order = db.orders.find((o) => o.id === parsed.data.orderId && o.userId === req.session!.userId);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const now = new Date().toISOString();
    order.paymentStatus = 'failed';
    order.orderStatus = 'Pending Payment';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Pending Payment',
      note: `Test payment failed: ${parsed.data.reason || 'Bank declined (simulated)'}`,
      updatedBy: 'razorpay_test_sim',
      timestamp: now,
    });
    const rec = db.payments.find((p) => p.orderId === order.id);
    if (rec) {
      rec.status = 'failed';
      rec.failureReason = parsed.data.reason || 'Bank declined (simulated)';
      rec.updatedAt = now;
    }
    saveDb();
    res.json({ ok: true, order });
  });

  // Razorpay Webhook with signature check & idempotency
  app.post('/api/payments/webhook', (req: AuthedRequest, res) => {
    const sig = req.headers['x-razorpay-signature'] as string | undefined;
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    if (!verifyWebhookSignature(rawBody, sig)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }
    const eventId = String(req.headers['x-razorpay-event-id'] || req.body?.id || '');
    const eventType = String(req.body?.event || '');
    const db = getDb();
    if (eventId && db.webhookEvents.some((e) => e.eventId === eventId)) {
      return res.json({ received: true, duplicate: true });
    }
    const entity = req.body?.payload?.payment?.entity;
    const rzpOrderId = entity?.order_id;
    const rzpPaymentId = entity?.id;

    db.webhookEvents.unshift({
      id: generateId('wh'),
      eventId: eventId || generateId('ev'),
      eventType,
      razorpayOrderId: rzpOrderId,
      razorpayPaymentId: rzpPaymentId,
      receivedAt: new Date().toISOString(),
    });

    if (eventType === 'payment.captured' && rzpOrderId) {
      const order = db.orders.find((o) => o.razorpayOrderId === rzpOrderId);
      if (order && order.paymentStatus !== 'paid') {
        order.paymentStatus = 'paid';
        order.orderStatus = 'Confirmed';
        order.razorpayPaymentId = rzpPaymentId;
        order.updatedAt = new Date().toISOString();
        order.statusHistory.push({
          status: 'Confirmed',
          note: `Confirmed via Razorpay webhook (${eventType})`,
          updatedBy: 'razorpay_webhook',
          timestamp: order.updatedAt,
        });
        deductOrderInventoryOnce(order, 'razorpay_webhook');
        db.carts[order.userId] = [];
      }
    }
    saveDb();
    res.json({ received: true });
  });

  // ==========================
  // ADMIN API (ROLE-PROTECTED)
  // ==========================
  app.get('/api/admin/overview', requireAdmin(), (_req, res) => {
    const db = getDb();
    const totalRevenue = db.orders
      .filter((o) => o.paymentStatus === 'paid' || (o.paymentMethod === 'cod' && o.orderStatus === 'Delivered'))
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalOrders = db.orders.length;
    const totalCustomers = db.users.filter((u) => u.role === 'customer').length;
    const totalProducts = db.products.length;
    const lowStockProducts = db.products.filter((p) => p.variants.some((v) => v.stock <= 5));
    const pendingOrders = db.orders.filter((o) =>
      ['Pending Payment', 'Payment Processing', 'Confirmed', 'Processing', 'Packed'].includes(o.orderStatus)
    ).length;
    const successfulPayments = db.payments.filter((p) => p.status === 'paid').length;
    const failedPayments = db.payments.filter((p) => p.status === 'failed').length;

    // Revenue series (last 7 days + sample historical)
    const dailyMap = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      dailyMap.set(label, 0);
    }
    for (const o of db.orders) {
      if (o.orderStatus === 'Cancelled') continue;
      const label = new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      if (dailyMap.has(label)) {
        dailyMap.set(label, (dailyMap.get(label) || 0) + o.totalAmount);
      }
    }
    const dailyRevenue = Array.from(dailyMap.entries()).map(([date, revenue]) => ({ date, revenue }));

    // Orders by status
    const statusMap = new Map<string, number>();
    for (const o of db.orders) {
      statusMap.set(o.orderStatus, (statusMap.get(o.orderStatus) || 0) + 1);
    }
    const ordersByStatus = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));

    // Category performance
    const catMap = new Map<string, number>();
    for (const o of db.orders) {
      if (o.orderStatus === 'Cancelled') continue;
      for (const it of o.items) {
        const prod = db.products.find((p) => p.id === it.productId);
        const cat = prod?.category || 'other';
        catMap.set(cat, (catMap.get(cat) || 0) + it.lineTotal);
      }
    }
    const categoryPerformance = ['men', 'kids', 'footwear'].map((cat) => ({
      category: cat === 'men' ? "Men's" : cat === 'kids' ? "Kids'" : 'Footwear',
      revenue: catMap.get(cat) || 0,
    }));

    res.json({
      kpis: {
        totalRevenue,
        totalOrders,
        totalCustomers,
        totalProducts,
        lowStockCount: lowStockProducts.length,
        pendingOrders,
        successfulPayments,
        failedPayments,
      },
      recentOrders: db.orders.slice(0, 8),
      lowStockProducts: lowStockProducts.slice(0, 8),
      charts: {
        dailyRevenue,
        ordersByStatus,
        categoryPerformance,
      },
    });
  });

  // Admin Products CRUD
  app.get('/api/admin/products', requireAdmin(), (_req, res) => {
    res.json({ products: getDb().products });
  });

  const productSchema = z.object({
    name: z.string().min(2),
    nameTa: z.string().optional(),
    description: z.string().min(2),
    category: z.enum(['men', 'kids', 'footwear']),
    subcategory: z.string().min(1),
    brand: z.string().min(1),
    sku: z.string().min(2),
    images: z.array(z.string().min(1)).min(1),
    regularPrice: z.number().positive(),
    sellingPrice: z.number().positive(),
    status: z.enum(['active', 'inactive']).default('active'),
    featured: z.boolean().default(false),
    newArrival: z.boolean().default(false),
    bestseller: z.boolean().default(false),
    offerTag: z.string().optional(),
    variants: z
      .array(
        z.object({
          id: z.string().optional(),
          size: z.string().min(1),
          color: z.string().min(1),
          colorHex: z.string().min(4),
          stock: z.number().int().min(0),
          sku: z.string().min(1),
        })
      )
      .min(1),
  });

  app.post('/api/admin/products', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid product details.', issues: parsed.error.issues });
    const db = getDb();
    if (db.products.some((p) => p.sku.toUpperCase() === parsed.data.sku.toUpperCase())) {
      return res.status(409).json({ error: 'A product with this SKU already exists.' });
    }
    const now = new Date().toISOString();
    const slug = `${parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${generateId('s').slice(2, 6)}`;
    const discountPercent = Math.max(
      0,
      Math.round(((parsed.data.regularPrice - parsed.data.sellingPrice) / parsed.data.regularPrice) * 100)
    );
    const product: Product = {
      id: generateId('prod'),
      ...parsed.data,
      slug,
      discountPercent,
      variants: parsed.data.variants.map((v) => ({ ...v, id: v.id || generateId('var') })),
      rating: 0,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.products.unshift(product);
    saveDb();
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (req, res) => {
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid update fields.' });
    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    Object.assign(product, parsed.data);
    if (parsed.data.variants) {
      product.variants = parsed.data.variants.map((v) => ({ ...v, id: v.id || generateId('var') }));
    }
    product.discountPercent = Math.max(
      0,
      Math.round(((product.regularPrice - product.sellingPrice) / product.regularPrice) * 100)
    );
    product.updatedAt = new Date().toISOString();
    saveDb();
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const db = getDb();
    db.products = db.products.filter((p) => p.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Categories
  app.get('/api/admin/categories', requireAdmin(), (_req, res) => {
    res.json({ categories: getDb().categories });
  });

  app.put('/api/admin/categories/:id', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const db = getDb();
    const cat = db.categories.find((c) => c.id === req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    const parsed = z
      .object({
        name: z.string().min(2).optional(),
        nameTa: z.string().optional(),
        description: z.string().optional(),
        displayOrder: z.number().int().optional(),
        active: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid category fields.' });
    Object.assign(cat, parsed.data);
    saveDb();
    res.json({ category: cat });
  });

  // Admin Orders
  app.get('/api/admin/orders', requireAdmin(['super_admin', 'admin', 'order_manager']), (_req, res) => {
    res.json({ orders: getDb().orders });
  });

  const validStatuses: [OrderStatus, ...OrderStatus[]] = [
    'Pending Payment',
    'Payment Processing',
    'Confirmed',
    'Processing',
    'Packed',
    'Shipped',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
    'Return Requested',
    'Returned',
    'Refunded',
  ];

  app.patch('/api/admin/orders/:id/status', requireAdmin(['super_admin', 'admin', 'order_manager']), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        orderStatus: z.enum(validStatuses),
        trackingNumber: z.string().optional(),
        note: z.string().optional(),
        instagramVerified: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid order update payload.' });
    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const now = new Date().toISOString();
    order.orderStatus = parsed.data.orderStatus;
    if (parsed.data.trackingNumber !== undefined) order.trackingNumber = parsed.data.trackingNumber;
    if (parsed.data.instagramVerified !== undefined) order.instagramVerified = parsed.data.instagramVerified;
    order.updatedAt = now;
    order.statusHistory.push({
      status: parsed.data.orderStatus,
      note: parsed.data.note || `Updated to ${parsed.data.orderStatus}`,
      updatedBy: req.session!.email,
      timestamp: now,
    });
    saveDb();
    res.json({ order });
  });

  // Admin Customers (never exposes password hashes!)
  app.get('/api/admin/customers', requireAdmin(['super_admin', 'admin', 'order_manager']), (_req, res) => {
    const db = getDb();
    const customers = db.users
      .filter((u) => u.role === 'customer')
      .map((u) => {
        const custOrders = db.orders.filter((o) => o.userId === u.id);
        return {
          ...toSafeUser(u),
          orderCount: custOrders.length,
          totalSpent: custOrders.filter((o) => o.orderStatus !== 'Cancelled').reduce((s, o) => s + o.totalAmount, 0),
        };
      });
    res.json({ customers });
  });

  app.patch('/api/admin/customers/:id/status', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status.' });
    const db = getDb();
    const u = db.users.find((usr) => usr.id === req.params.id && usr.role === 'customer');
    if (!u) return res.status(404).json({ error: 'Customer not found.' });
    u.active = parsed.data.active;
    saveDb();
    res.json({ customer: toSafeUser(u) });
  });

  // Admin Coupons / Offers
  app.get('/api/admin/coupons', requireAdmin(), (_req, res) => {
    res.json({ coupons: getDb().coupons });
  });

  const couponSchema = z.object({
    code: z.string().min(2).max(24),
    title: z.string().min(2),
    titleTa: z.string().optional(),
    description: z.string().min(2),
    type: z.enum(['percentage', 'fixed', 'special_price']),
    value: z.number().positive(),
    minPurchase: z.number().min(0).default(0),
    maxDiscount: z.number().positive().optional(),
    scope: z.enum(['all', 'category', 'product']).default('all'),
    targetCategory: z.string().optional(),
    targetProductIds: z.array(z.string()).optional(),
    requiresInstagramFollow: z.boolean().default(false),
    requiresInstagramTagCount: z.number().int().min(0).default(0),
    terms: z.string().min(2),
    startDate: z.string(),
    endDate: z.string(),
    usageLimit: z.number().int().positive().default(100),
    active: z.boolean().default(true),
    posterHighlightPrice: z.number().positive().optional(),
  });

  app.post('/api/admin/coupons', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const parsed = couponSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid offer fields.' });
    const db = getDb();
    const code = parsed.data.code.toUpperCase().trim();
    if (db.coupons.some((c) => c.code.toUpperCase() === code)) {
      return res.status(409).json({ error: 'Coupon code already exists.' });
    }
    const coupon: Coupon = { id: generateId('cpn'), ...parsed.data, code, usedCount: 0 };
    db.coupons.unshift(coupon);
    saveDb();
    res.status(201).json({ coupon });
  });

  app.put('/api/admin/coupons/:id', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const parsed = couponSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid offer update.' });
    const db = getDb();
    const c = db.coupons.find((cp) => cp.id === req.params.id);
    if (!c) return res.status(404).json({ error: 'Offer not found.' });
    Object.assign(c, parsed.data);
    saveDb();
    res.json({ coupon: c });
  });

  app.delete('/api/admin/coupons/:id', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const db = getDb();
    db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Inventory
  app.get('/api/admin/inventory', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (_req, res) => {
    const db = getDb();
    res.json({ products: db.products, transactions: db.inventoryTransactions.slice(0, 60) });
  });

  app.post('/api/admin/inventory/adjust', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        productId: z.string(),
        variantId: z.string(),
        newStock: z.number().int().min(0),
        reason: z.string().min(2).max(120),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid inventory adjustment.' });
    const db = getDb();
    const p = db.products.find((pr) => pr.id === parsed.data.productId);
    const v = p?.variants.find((vr) => vr.id === parsed.data.variantId);
    if (!p || !v) return res.status(404).json({ error: 'Variant not found.' });
    const previousStock = v.stock;
    v.stock = parsed.data.newStock;
    p.updatedAt = new Date().toISOString();
    const tx = {
      id: generateId('inv'),
      productId: p.id,
      productName: p.name,
      variantId: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      change: v.stock - previousStock,
      previousStock,
      newStock: v.stock,
      reason: parsed.data.reason,
      actor: req.session!.email,
      createdAt: p.updatedAt,
    };
    db.inventoryTransactions.unshift(tx);
    saveDb();
    res.json({ variant: v, transaction: tx });
  });

  // Admin Payments
  app.get('/api/admin/payments', requireAdmin(['super_admin', 'admin', 'order_manager']), (_req, res) => {
    const db = getDb();
    res.json({ payments: db.payments, webhookEvents: db.webhookEvents.slice(0, 25) });
  });

  app.post('/api/admin/payments/:id/refund', requireAdmin(['super_admin', 'admin']), (req: AuthedRequest, res) => {
    const db = getDb();
    const p = db.payments.find((rec) => rec.id === req.params.id);
    if (!p) return res.status(404).json({ error: 'Payment record not found.' });
    p.refundStatus = 'refunded';
    p.status = 'refunded';
    p.updatedAt = new Date().toISOString();
    const order = db.orders.find((o) => o.id === p.orderId);
    if (order) {
      order.paymentStatus = 'refunded';
      order.orderStatus = 'Refunded';
      order.updatedAt = p.updatedAt;
      order.statusHistory.push({
        status: 'Refunded',
        note: 'Refund recorded in Admin (demo test mode)',
        updatedBy: req.session!.email,
        timestamp: p.updatedAt,
      });
    }
    saveDb();
    res.json({ payment: p });
  });

  // Admin Store Settings
  app.get('/api/admin/settings', requireAdmin(['super_admin', 'admin']), (_req, res) => {
    res.json({ settings: getDb().storeSettings });
  });

  app.put('/api/admin/settings', requireAdmin(['super_admin', 'admin']), (req, res) => {
    const db = getDb();
    const parsed = z
      .object({
        storeName: z.string().min(1).optional(),
        storeNameTa: z.string().optional(),
        tagline: z.string().optional(),
        taglineTa: z.string().optional(),
        logoText: z.string().min(1).optional(),
        phones: z.array(z.string()).optional(),
        whatsappNumber: z.string().optional(),
        email: z.string().optional(),
        address: z.string().optional(),
        town: z.string().optional(),
        townTa: z.string().optional(),
        instagramHandle: z.string().optional(),
        instagramUrl: z.string().optional(),
        openingHours: z.string().optional(),
        announcementBar: z.string().optional(),
        announcementBarTa: z.string().optional(),
        announcementActive: z.boolean().optional(),
        taxPercent: z.number().min(0).max(28).optional(),
        standardShippingCharge: z.number().min(0).optional(),
        localDeliveryCharge: z.number().min(0).optional(),
        freeShippingThreshold: z.number().min(0).optional(),
        serviceablePincodes: z.array(z.string()).optional(),
        estimatedDeliveryStandard: z.string().optional(),
        estimatedDeliveryLocal: z.string().optional(),
        codEnabled: z.boolean().optional(),
        pickupEnabled: z.boolean().optional(),
        returnPolicyDays: z.number().int().min(0).max(60).optional(),
        returnPolicyText: z.string().optional(),
        shippingPolicyText: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid settings update.' });
    Object.assign(db.storeSettings, parsed.data);
    saveDb();
    res.json({ settings: db.storeSettings });
  });

  // Admin Team (Super Admin only)
  app.get('/api/admin/team', requireAdmin(['super_admin']), (_req, res) => {
    const db = getDb();
    res.json({ team: db.users.filter((u) => isAdminRole(u.role)).map(toSafeUser) });
  });

  app.post('/api/admin/team', requireAdmin(['super_admin']), (req, res) => {
    const parsed = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(8),
        role: z.enum(['super_admin', 'admin', 'order_manager', 'inventory_manager']),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Provide name, email, 8+ char password, and valid role.' });
    const db = getDb();
    if (db.users.some((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      return res.status(409).json({ error: 'A user with this email already exists.' });
    }
    const member: StoredUser = {
      id: generateId('adm'),
      name: parsed.data.name.trim(),
      email: parsed.data.email.toLowerCase().trim(),
      mobile: '',
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(member);
    saveDb();
    res.status(201).json({ member: toSafeUser(member) });
  });

  app.delete('/api/admin/team/:id', requireAdmin(['super_admin']), (req: AuthedRequest, res) => {
    if (req.params.id === req.session!.userId) {
      return res.status(400).json({ error: 'Cannot delete your own active admin account.' });
    }
    const db = getDb();
    db.users = db.users.filter((u) => u.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Unknown API route guard
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite middleware in dev or serve dist in prod
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) res.sendFile(indexFile);
      else res.status(404).send('Build output missing. Run npm run build.');
    });
  }

  // Centralized error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server error]', err.message);
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VADIVASAL server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
