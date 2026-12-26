import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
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
  flushDb,
  generateId,
  getDb,
  getDbInfo,
  initDb,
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
import { isValidEmail, isValidPinCode, normalizeIndianMobile } from './src/utils/validation';
import type {
  Address,
  AuditLogRecord,
  CartItem,
  Category,
  Coupon,
  Order,
  OrderStatus,
  Product,
  ReturnRequestRecord,
  Review,
  Role,
  SupportTicketRecord,
} from './src/types';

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

function computeProductRatings(product: Product, reviews: Review[]): Product {
  const prodReviews = reviews.filter((r) => r.productId === product.id);
  const reviewCount = prodReviews.length;
  const rating =
    reviewCount > 0
      ? Number((prodReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : 0;
  return {
    ...product,
    rating,
    reviewCount,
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
          subcategory: product.subcategory,
          offerTag: product.offerTag,
        },
      };
    })
    .filter(Boolean) as CartItem[];
}

function computeTotals(
  items: CartItem[],
  deliveryMethod: 'standard' | 'local' | 'pickup',
  couponCode?: string,
  customerUserId?: string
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
    } else if (
      c.code.toUpperCase() === 'INSTA1' &&
      customerUserId &&
      db.orders.some(
        (o) =>
          o.userId === customerUserId &&
          o.couponCode?.toUpperCase() === 'INSTA1' &&
          o.orderStatus !== 'Cancelled' &&
          o.orderStatus !== 'Refunded'
      )
    ) {
      couponError = 'INSTA1 is limited to one promotional item per eligible customer.';
    } else if (
      c.newCustomerOnly &&
      customerUserId &&
      db.orders.some((o) => o.userId === customerUserId && o.orderStatus !== 'Cancelled')
    ) {
      couponError = `${c.code} is valid for first-time customer orders only.`;
    } else if (
      c.perCustomerLimit &&
      customerUserId &&
      db.orders.filter(
        (o) =>
          o.userId === customerUserId &&
          o.couponCode?.toUpperCase() === c.code.toUpperCase() &&
          o.orderStatus !== 'Cancelled'
      ).length >= c.perCustomerLimit
    ) {
      couponError = `${c.code} usage limit reached for your account.`;
    } else if (subtotal < c.minPurchase) {
      couponError = `Minimum order value of ₹${c.minPurchase} required for ${c.code}.`;
    } else {
      const matchesCouponItem = (item: CartItem) => {
        if (!item.product) return false;
        if (c.targetSubcategories && c.targetSubcategories.length > 0) {
          return c.targetSubcategories.includes(item.product.subcategory || '');
        }
        if (c.scope === 'category') return item.product.category === c.targetCategory;
        if (c.scope === 'product') return (c.targetProductIds || []).includes(item.productId);
        return true;
      };

      if (c.type === 'percentage') {
        const eligibleSubtotal =
          c.targetSubcategories?.length || c.scope !== 'all'
            ? hydrated.filter(matchesCouponItem).reduce((s, it) => s + (it.product?.sellingPrice || 0) * it.quantity, 0)
            : subtotal;
        if (eligibleSubtotal <= 0) {
          couponError = `Add an eligible branded shirt, pant, or tee to use ${c.code}.`;
        } else {
          const raw = Math.round((eligibleSubtotal * c.value) / 100);
          discountAmount = c.maxDiscount ? Math.min(raw, c.maxDiscount) : raw;
          appliedCoupon = c;
        }
      } else if (c.type === 'fixed') {
        const eligibleSubtotal =
          c.targetSubcategories?.length || c.scope !== 'all'
            ? hydrated.filter(matchesCouponItem).reduce((s, it) => s + (it.product?.sellingPrice || 0) * it.quantity, 0)
            : subtotal;
        if (eligibleSubtotal <= 0) {
          couponError = `Add an eligible item to use ${c.code}.`;
        } else {
          discountAmount = Math.min(c.value, eligibleSubtotal);
          appliedCoupon = c;
        }
      } else if (c.type === 'special_price') {
        // Apply special campaign price to one eligible item unit in cart
        const eligibleItem = hydrated.find(matchesCouponItem);
        if (!eligibleItem || !eligibleItem.product) {
          couponError = `Add a campaign-eligible shirt to use ${c.code}.`;
        } else if (eligibleItem.product.sellingPrice > c.value) {
          discountAmount = eligibleItem.product.sellingPrice - c.value;
          appliedCoupon = c;
        } else {
          appliedCoupon = c;
        }
      } else if (c.type === 'free_shipping') {
        appliedCoupon = c;
      }
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  let shippingCharge = 0;
  if (deliveryMethod === 'pickup' || discountedSubtotal === 0) {
    shippingCharge = 0;
  } else if (appliedCoupon?.type === 'free_shipping' || appliedCoupon?.freeShipping) {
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
  if (!user || (payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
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
  await initDb();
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
      limit: '4mb',
      verify: (req: AuthedRequest, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  // Security default: never publicly cache API responses unless explicitly enabled on public read routes
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!acceptEnc.includes('gzip')) {
      return next();
    }
    res.json = ((body: unknown) => {
      const json = JSON.stringify(body);
      if (json.length < 1024) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.send(json);
      }
      zlib.gzip(Buffer.from(json, 'utf8'), (err, compressed) => {
        if (res.headersSent) return;
        if (err) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.send(json);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.send(compressed);
      });
      return res;
    }) as typeof res.json;
    next();
  });

  // Explicit SEO plain-text / XML endpoints (guaranteed never to fall through to SPA HTML)
  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const p = path.resolve(process.cwd(), 'public/robots.txt');
    if (fs.existsSync(p)) return res.sendFile(p);
    res.send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n');
  });

  app.get('/llms.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const p = path.resolve(process.cwd(), 'public/llms.txt');
    if (fs.existsSync(p)) return res.sendFile(p);
    res.send("# VADIVASAL — Men's Wear, Kids' Wear & Footwear\nhttps://vadivasal-kkl.vercel.app/\n");
  });

  app.get('/sitemap.xml', (_req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const p = path.resolve(process.cwd(), 'public/sitemap.xml');
    if (fs.existsSync(p)) return res.sendFile(p);
    res.status(404).end();
  });

  // Health
  app.get('/api/health', (_req, res) => {
    const rzp = getRazorpayConfig();
    res.json({ ok: true, razorpayMode: rzp.mode, ...getDbInfo() });
  });

  // Public Store Data (sanitizes unpublished CMS drafts & unpublished FAQs)
  app.get('/api/store/public', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    const db = getDb();
    const rzp = getRazorpayConfig();
    const now = Date.now();
    const rawSettings = db.storeSettings;
    const sanitizedCms = rawSettings.cmsPages
      ? Object.fromEntries(
          Object.entries(rawSettings.cmsPages).map(([key, cfg]) => [
            key,
            {
              title: cfg.title,
              subtitle: cfg.subtitle,
              sections: cfg.sections,
              seoTitle: cfg.seoTitle,
              seoDescription: cfg.seoDescription,
              status: cfg.status,
              lastUpdated: cfg.lastUpdated,
            },
          ])
        )
      : undefined;
    const publicFaqs = (rawSettings.faqs || [])
      .filter((f) => f.published)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    res.json({
      settings: {
        ...rawSettings,
        cmsPages: sanitizedCms,
        faqs: publicFaqs,
      },
      categories: db.categories.filter((c) => c.active).sort((a, b) => a.displayOrder - b.displayOrder),
      coupons: db.coupons.filter(
        (c) =>
          c.active &&
          new Date(c.startDate).getTime() <= now &&
          new Date(c.endDate).getTime() >= now
      ),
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

  // Public Contact Us Enquiry Submission (saves directly to Support & Enquiries in Admin Console)
  app.post('/api/contact/enquiries', rateLimit(25, 60_000), (req, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2, 'Please enter your full name.').max(100),
        email: z.string().trim().email('Please enter a valid email address.'),
        phone: z.string().trim().min(10, 'Please enter a valid 10-digit mobile number.').max(18),
        orderNumber: z.string().trim().max(40).optional(),
        subject: z.string().trim().min(3, 'Please enter a subject.').max(120),
        message: z.string().trim().min(10, 'Please enter a detailed message (at least 10 characters).').max(2000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all required fields.' });
    }
    const mobileNorm = normalizeIndianMobile(parsed.data.phone, '+91');
    if (!mobileNorm.valid) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }
    const { token } = extractTokenFromRequest(req, 'customer');
    const session = verifySession(token);
    const db = getDb();
    const now = new Date().toISOString();
    const ticket: SupportTicketRecord = {
      id: generateId('tkt'),
      userId: session?.userId || 'guest',
      userName: parsed.data.name,
      userEmail: parsed.data.email.toLowerCase(),
      phone: mobileNorm.formatted,
      orderNumber: parsed.data.orderNumber?.trim() || undefined,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'Open',
      createdAt: now,
      updatedAt: now,
    };
    db.supportTickets.unshift(ticket);
    saveDb();
    res.status(201).json({
      ticket,
      message: 'Your enquiry has been received by our Kalayarkoil support team.',
    });
  });

  // Public Order Tracking (verifies Order ID + registered email or phone; returns only real order/shipment fields)
  app.post('/api/orders/track', rateLimit(30, 60_000), (req, res) => {
    const parsed = z
      .object({
        orderNumber: z.string().trim().min(3, 'Please enter your Order ID.'),
        contact: z.string().trim().min(4, 'Please enter your registered email or mobile number.'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Order ID and contact are required.' });
    }

    const db = getDb();
    const orderKey = parsed.data.orderNumber.trim().toUpperCase();
    const contactRaw = parsed.data.contact.trim();
    const contactLower = contactRaw.toLowerCase();
    const contactDigits = contactRaw.replace(/\D/g, '').slice(-10);

    const order = db.orders.find((o) => {
      if (o.orderNumber.toUpperCase() !== orderKey) return false;
      const emailMatch = o.customerEmail.toLowerCase() === contactLower || (o.shippingAddress?.email || '').toLowerCase() === contactLower;
      const mobileDigits = (o.customerMobile || '').replace(/\D/g, '').slice(-10);
      const addrDigits = (o.shippingAddress?.mobile || '').replace(/\D/g, '').slice(-10);
      const phoneMatch = contactDigits.length === 10 && (mobileDigits === contactDigits || addrDigits === contactDigits);
      return emailMatch || phoneMatch;
    });

    if (!order) {
      return res.status(404).json({
        error: 'No matching order found. Please verify both your Order ID and registered email or 10-digit mobile number.',
      });
    }

    const linkedReturn = (db.returns || []).find((r) => r.orderNumber === order.orderNumber);

    res.json({
      tracking: {
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        deliveryMethod: order.deliveryMethod,
        courierName: order.courierName || null,
        trackingNumber: order.trackingNumber || null,
        trackingUrl: null,
        estimatedDelivery: order.estimatedDelivery || null,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        shippingCharge: order.shippingCharge,
        totalAmount: order.totalAmount,
        items: order.items.map((it) => ({
          name: it.name,
          brand: it.brand,
          image: it.image,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        })),
        shippingSummary: {
          fullName: order.shippingAddress.fullName,
          area: order.shippingAddress.area,
          city: order.shippingAddress.city,
          district: order.shippingAddress.district,
          state: order.shippingAddress.state,
          pincode: order.shippingAddress.pincode,
        },
        statusHistory: order.statusHistory,
        returnRequest: linkedReturn || null,
      },
    });
  });

  // Public Verified Return Request & Status Lookup (/returns page)
  app.post('/api/returns/lookup', rateLimit(30, 60_000), (req, res) => {
    const parsed = z
      .object({
        orderNumber: z.string().trim().min(3, 'Enter your Order ID.'),
        contact: z.string().trim().min(4, 'Enter registered email or mobile.'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Order ID and contact are required.' });
    }
    const db = getDb();
    const orderKey = parsed.data.orderNumber.trim().toUpperCase();
    const contactLower = parsed.data.contact.trim().toLowerCase();
    const contactDigits = parsed.data.contact.replace(/\D/g, '').slice(-10);

    const order = db.orders.find((o) => {
      if (o.orderNumber.toUpperCase() !== orderKey) return false;
      const emailMatch = o.customerEmail.toLowerCase() === contactLower;
      const mobileDigits = (o.customerMobile || '').replace(/\D/g, '').slice(-10);
      const addrDigits = (o.shippingAddress?.mobile || '').replace(/\D/g, '').slice(-10);
      return emailMatch || (contactDigits.length === 10 && (mobileDigits === contactDigits || addrDigits === contactDigits));
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found or registered email/phone did not match.' });
    }
    const existingReturns = (db.returns || []).filter((r) => r.orderNumber === order.orderNumber);
    res.json({
      order: {
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        totalAmount: order.totalAmount,
        couponCode: order.couponCode,
        items: order.items,
      },
      returns: existingReturns,
    });
  });

  app.post('/api/returns/request', rateLimit(20, 60_000), (req, res) => {
    const parsed = z
      .object({
        orderNumber: z.string().trim().min(3, 'Please enter your Order ID.'),
        contact: z.string().trim().min(4, 'Please enter your registered email or mobile number.'),
        productId: z.string().trim().optional(),
        productName: z.string().trim().max(150).optional(),
        quantity: z.number().int().min(1).max(20).optional(),
        requestType: z.enum(['return', 'exchange']).optional(),
        reason: z.string().trim().min(2, 'Please select a reason for return.').max(200),
        details: z.string().trim().max(1000).optional(),
        images: z.array(z.string().max(1_500_000)).max(3).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete the return form.' });
    }

    const db = getDb();
    const orderKey = parsed.data.orderNumber.trim().toUpperCase();
    const contactLower = parsed.data.contact.trim().toLowerCase();
    const contactDigits = parsed.data.contact.replace(/\D/g, '').slice(-10);

    const { token } = extractTokenFromRequest(req, 'customer');
    const session = verifySession(token);

    const order = db.orders.find((o) => {
      if (o.orderNumber.toUpperCase() !== orderKey) return false;
      if (session?.userId && o.userId === session.userId) return true;
      const emailMatch = o.customerEmail.toLowerCase() === contactLower || (o.shippingAddress?.email || '').toLowerCase() === contactLower;
      const mobileDigits = (o.customerMobile || '').replace(/\D/g, '').slice(-10);
      const addrDigits = (o.shippingAddress?.mobile || '').replace(/\D/g, '').slice(-10);
      return emailMatch || (contactDigits.length === 10 && (mobileDigits === contactDigits || addrDigits === contactDigits));
    });

    if (!order) {
      return res.status(404).json({ error: 'No matching order found for the given Order ID and registered email/phone.' });
    }
    if (order.orderStatus !== 'Delivered') {
      return res.status(400).json({ error: `Returns can only be requested once the order is Delivered (current status: ${order.orderStatus}).` });
    }

    const windowDays = db.storeSettings.returnPolicyDays ?? 7;
    if (windowDays > 0) {
      const deliveredEntry = [...order.statusHistory].reverse().find((h) => h.status === 'Delivered');
      const refTime = new Date(deliveredEntry?.timestamp || order.updatedAt).getTime();
      const diffDays = (Date.now() - refTime) / (1000 * 60 * 60 * 24);
      if (diffDays > windowDays) {
        return res.status(400).json({ error: `This order is outside our configured ${windowDays}-day return window.` });
      }
    }

    const safeImages = (parsed.data.images || []).filter((src) => src.startsWith('data:image/') || src.startsWith('/uploads/'));
    const selectedItem =
      (parsed.data.productId ? order.items.find((it) => it.productId === parsed.data.productId) : order.items[0]) ||
      order.items[0];
    const reqQty = parsed.data.quantity || 1;
    const estRefund =
      selectedItem && order.items.length > 1
        ? Math.min(order.totalAmount, selectedItem.unitPrice * Math.min(selectedItem.quantity, reqQty))
        : order.totalAmount;
    const reqType = parsed.data.requestType || 'return';

    const now = new Date().toISOString();
    order.orderStatus = 'Return Requested';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Return Requested',
      note: `Customer requested ${reqType}: ${parsed.data.reason}`,
      updatedBy: order.customerEmail,
      timestamp: now,
    });

    const record: ReturnRequestRecord = {
      id: generateId('ret'),
      userId: order.userId,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerMobile,
      orderNumber: order.orderNumber,
      productId: selectedItem?.productId,
      productName: parsed.data.productName || selectedItem?.name,
      quantity: reqQty,
      requestType: reqType,
      reason: parsed.data.reason,
      details: parsed.data.details,
      images: safeImages.length > 0 ? safeImages : undefined,
      approvalStatus: 'Pending',
      pickupStatus: 'Requested',
      refundAmount: reqType === 'return' ? estRefund : 0,
      refundStatus: reqType === 'return' ? 'Pending' : 'Not Applicable',
      createdAt: now,
      updatedAt: now,
    };
    db.returns.unshift(record);
    saveDb();
    res.status(201).json({ returnRequest: record, order });
  });

  // Products Catalog (filtering, search, sorting, pagination)
  app.get('/api/products', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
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
    const couponParam = String(req.query.coupon || '').trim().toUpperCase();
    const sort = String(req.query.sort || 'popular');

    let list = db.products.filter((p) => p.status === 'active').map((p) => computeProductRatings(p, db.reviews));

    if (category && category !== 'all') list = list.filter((p) => p.category === category);
    if (subcategory) list = list.filter((p) => p.subcategory.toLowerCase() === subcategory);
    if (brand) list = list.filter((p) => p.brand.toLowerCase() === brand);
    if (featured) list = list.filter((p) => p.featured);
    if (newArrival) list = list.filter((p) => p.newArrival);
    if (bestseller) list = list.filter((p) => p.bestseller);
    if (offerOnly) list = list.filter((p) => Boolean(p.offerTag || p.offerCampaignId || p.sellingPrice <= 199));
    if (couponParam) {
      const matchedCoupon = db.coupons.find((cp) => cp.code.toUpperCase() === couponParam && cp.active);
      if (matchedCoupon) {
        if (matchedCoupon.targetSubcategories && matchedCoupon.targetSubcategories.length > 0) {
          list = list.filter((p) => matchedCoupon.targetSubcategories!.includes(p.subcategory));
        } else if (matchedCoupon.scope === 'category' && matchedCoupon.targetCategory) {
          list = list.filter((p) => p.category === matchedCoupon.targetCategory);
        } else if (matchedCoupon.scope === 'product' && matchedCoupon.targetProductIds?.length) {
          list = list.filter((p) => matchedCoupon.targetProductIds!.includes(p.id));
        }
      } else {
        list = [];
      }
    }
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

    const total = list.length;
    const limitParam = req.query.limit ? Math.max(1, Math.min(100, Number(req.query.limit) || 24)) : undefined;
    const pageParam = req.query.page ? Math.max(1, Number(req.query.page) || 1) : 1;
    const sliced =
      limitParam !== undefined ? list.slice((pageParam - 1) * limitParam, pageParam * limitParam) : list;
    const payloadProducts =
      req.query.fields === 'card'
        ? sliced.map((p) => ({
            ...p,
            description: '',
            descriptionTa: undefined,
            seoTitle: undefined,
            seoDescription: undefined,
            colorImages: undefined,
            specifications: undefined,
            images: p.images.slice(0, 2),
          }))
        : sliced;

    res.json({ products: payloadProducts, total, facets: { brands, subcategories, sizes } });
  });

  app.get('/api/products/:slugOrId', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    const db = getDb();
    const key = req.params.slugOrId;
    const rawProduct = db.products.find((p) => (p.slug === key || p.id === key) && p.status === 'active');
    if (!rawProduct) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const product = computeProductRatings(rawProduct, db.reviews);
    const reviews = db.reviews.filter((r) => r.productId === product.id);
    const related = db.products
      .filter((p) => p.status === 'active' && p.id !== product.id && p.category === product.category)
      .slice(0, 4)
      .map((p) => computeProductRatings(p, db.reviews));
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

  // Customer Auth & OTP Verification
  const otpChallenges = new Map<string, { codeHash: string; expiresAt: number; verified: boolean }>();

  const hashOtp = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

  const getAddressSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name is required.'),
    mobile: z.string().trim().min(10, 'Valid mobile number is required.').max(18),
    alternateMobile: z.string().trim().max(18).optional(),
    email: z.string().trim().email('Valid email is required.').optional(),
    houseNo: z.string().trim().min(1, 'House / Door number is required.'),
    street: z.string().trim().min(2, 'Street / Road name is required.'),
    area: z.string().trim().min(2, 'Area / Locality is required.'),
    landmark: z.string().trim().max(120).optional(),
    city: z.string().trim().min(2, 'Village / Town / City is required.'),
    district: z.string().trim().min(2, 'District is required.'),
    state: z.string().trim().min(2, 'State is required.'),
    country: z.string().trim().max(60).optional(),
    pincode: z.string().trim().regex(/^\d{6}$/, 'PIN code must be exactly 6 digits.'),
    addressType: z.enum(['Home', 'Work', 'Other']).default('Home'),
    isDefault: z.boolean().optional(),
  });

  app.post('/api/auth/otp/send', rateLimit(20, 60_000), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        channel: z.enum(['mobile', 'email']),
        value: z.string().trim().min(3),
        countryCode: z.string().trim().optional(),
        purpose: z.enum(['register', 'profile_update', 'verify_existing']).default('register'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide a valid mobile number or email for OTP verification.' });
    }

    const db = getDb();
    const { channel, purpose } = parsed.data;
    const countryCode = parsed.data.countryCode || '+91';

    let targetKey = '';
    let normalizedTarget = '';

    if (channel === 'mobile') {
      const norm = normalizeIndianMobile(parsed.data.value, countryCode);
      if (!norm.valid) {
        return res.status(400).json({ error: 'Please enter a valid Indian mobile number (10 digits).' });
      }
      targetKey = `mobile:${norm.formatted}`;
      normalizedTarget = norm.formatted;
    } else {
      const em = parsed.data.value.toLowerCase().trim();
      if (!isValidEmail(em)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      targetKey = `email:${em}`;
      normalizedTarget = em;
    }

    if (purpose === 'register') {
      if (channel === 'email' && db.users.some((u) => u.email.toLowerCase() === normalizedTarget && u.role === 'customer')) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
    } else {
      const { token } = extractTokenFromRequest(req, 'customer');
      const payload = verifySession(token);
      if (!payload) return res.status(401).json({ error: 'Please sign in to verify account updates.' });

      if (purpose === 'profile_update' && channel === 'email') {
        const dup = db.users.some(
          (u) => u.id !== payload.userId && u.role === 'customer' && u.email.toLowerCase() === normalizedTarget
        );
        if (dup) return res.status(409).json({ error: 'Another account already uses this email.' });
      }
    }

    const code = String(crypto.randomInt(100000, 999999));
    otpChallenges.set(targetKey, {
      codeHash: hashOtp(code),
      expiresAt: Date.now() + 10 * 60_000,
      verified: false,
    });

    res.json({
      ok: true,
      channel,
      target: normalizedTarget,
      expiresInSeconds: 600,
      demoOtp: code,
      message: `Verification code generated for ${normalizedTarget}.`,
    });
  });

  app.post('/api/auth/otp/verify', rateLimit(30, 60_000), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        channel: z.enum(['mobile', 'email']),
        value: z.string().trim().min(3),
        countryCode: z.string().trim().optional(),
        code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
        applyToProfile: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid 6-digit verification code.' });
    }

    const countryCode = parsed.data.countryCode || '+91';
    let targetKey = '';
    let normalizedTarget = '';
    if (parsed.data.channel === 'mobile') {
      const norm = normalizeIndianMobile(parsed.data.value, countryCode);
      if (!norm.valid) return res.status(400).json({ error: 'Invalid mobile number.' });
      targetKey = `mobile:${norm.formatted}`;
      normalizedTarget = norm.formatted;
    } else {
      const em = parsed.data.value.toLowerCase().trim();
      if (!isValidEmail(em)) return res.status(400).json({ error: 'Invalid email address.' });
      targetKey = `email:${em}`;
      normalizedTarget = em;
    }

    const record = otpChallenges.get(targetKey);
    if (!record || record.expiresAt < Date.now()) {
      return res.status(400).json({ error: 'OTP expired or not requested. Please request a new code.' });
    }
    if (record.codeHash !== hashOtp(parsed.data.code)) {
      return res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
    }

    record.verified = true;
    otpChallenges.set(targetKey, record);

    if (parsed.data.applyToProfile) {
      const { token } = extractTokenFromRequest(req, 'customer');
      const payload = verifySession(token);
      if (!payload) return res.status(401).json({ error: 'Sign in required to apply verification.' });
      const db = getDb();
      const user = db.users.find((u) => u.id === payload.userId && u.active);
      if (!user) return res.status(404).json({ error: 'Customer not found.' });

      if (parsed.data.channel === 'mobile') {
        user.mobile = normalizedTarget;
        user.countryCode = countryCode;
        user.mobileVerified = true;
      } else {
        const dup = db.users.some(
          (u) => u.id !== user.id && u.role === 'customer' && u.email.toLowerCase() === normalizedTarget
        );
        if (dup) return res.status(409).json({ error: 'Another account already uses this email address.' });
        user.email = normalizedTarget;
        user.emailVerified = true;
      }
      saveDb();
      return res.json({ verified: true, target: normalizedTarget, user: toSafeUser(user) });
    }

    res.json({ verified: true, target: normalizedTarget });
  });

  app.post('/api/auth/register', rateLimit(20, 60_000), (req, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
        email: z.string().trim().email('Please enter a valid email address.'),
        countryCode: z.string().trim().default('+91'),
        mobile: z.string().trim().min(10, 'Please enter a valid mobile number.').max(18),
        password: z.string().min(6, 'Password must be at least 6 characters.').max(100),
        mobileOtp: z.string().trim().optional(),
        address: getAddressSchema.omit({ fullName: true, mobile: true, email: true }),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Please complete all required registration and delivery address fields.';
      return res.status(400).json({ error: firstIssue });
    }

    const db = getDb();
    const email = parsed.data.email.toLowerCase().trim();
    const countryCode = parsed.data.countryCode || '+91';
    const mobileCheck = normalizeIndianMobile(parsed.data.mobile, countryCode);
    if (!mobileCheck.valid) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }
    if (!isValidPinCode(parsed.data.address.pincode)) {
      return res.status(400).json({ error: 'PIN code must be exactly 6 digits.' });
    }

    if (db.users.some((u) => u.email.toLowerCase() === email && u.role === 'customer')) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const mobileChallengeKey = `mobile:${mobileCheck.formatted}`;
    const existingOtp = otpChallenges.get(mobileChallengeKey);
    let isMobileVerified = Boolean(existingOtp?.verified && existingOtp.expiresAt >= Date.now());
    if (!isMobileVerified && parsed.data.mobileOtp && existingOtp && existingOtp.expiresAt >= Date.now()) {
      if (existingOtp.codeHash === hashOtp(parsed.data.mobileOtp)) {
        isMobileVerified = true;
      } else {
        return res.status(400).json({ error: 'Invalid mobile OTP code. Please verify and try again.' });
      }
    }
    const emailOtp = otpChallenges.get(`email:${email}`);
    const isEmailVerified = Boolean(emailOtp?.verified && emailOtp.expiresAt >= Date.now());

    const cleanName = parsed.data.name.replace(/\s+/g, ' ').trim();
    const user: StoredUser = {
      id: generateId('usr'),
      name: cleanName,
      email,
      mobile: mobileCheck.formatted,
      countryCode,
      mobileVerified: isMobileVerified,
      emailVerified: isEmailVerified,
      passwordHash: hashPassword(parsed.data.password),
      role: 'customer',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);

    const firstAddress: Address = {
      id: generateId('adr'),
      userId: user.id,
      fullName: cleanName,
      mobile: mobileCheck.formatted,
      email,
      houseNo: parsed.data.address.houseNo.trim(),
      street: parsed.data.address.street.trim(),
      area: parsed.data.address.area.trim(),
      landmark: parsed.data.address.landmark?.trim() || undefined,
      city: parsed.data.address.city.trim(),
      district: parsed.data.address.district.trim(),
      state: parsed.data.address.state.trim(),
      pincode: parsed.data.address.pincode.trim(),
      addressType: parsed.data.address.addressType || 'Home',
      isDefault: true,
    };
    db.addresses.push(firstAddress);
    saveDb();

    otpChallenges.delete(mobileChallengeKey);
    otpChallenges.delete(`email:${email}`);

    const token = signSession({
      userId: user.id,
      email: user.email,
      role: user.role,
      scope: 'customer',
      tokenVersion: user.tokenVersion ?? 0,
    });
    setHttpOnlyCookie(res, AUTH_COOKIE_NAME, token);
    res.status(201).json({ user: toSafeUser(user), token, defaultAddress: firstAddress });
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
    const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_INITIAL_EMAIL?.trim() || 'admin@vadivasal.store').toLowerCase();

    let user = db.users.find((u) => u.email.toLowerCase() === email);
    let authenticatedViaEnvAdmin = false;

    if (envPass && email === envEmail && parsed.data.password === envPass) {
      authenticatedViaEnvAdmin = true;
      if (!user) {
        user = {
          id: generateId('adm'),
          name: 'Store Owner',
          email: envEmail,
          mobile: '',
          passwordHash: hashPassword(envPass),
          role: 'super_admin',
          active: true,
          createdAt: new Date().toISOString(),
        };
        db.users.push(user);
      }
    } else if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.active) {
      return res.status(403).json({ error: 'This account is currently disabled.' });
    }

    const now = new Date().toISOString();
    user.lastLoginAt = now;

    const adminAccount = authenticatedViaEnvAdmin || isAdminRole(user.role);
    const token = signSession({
      userId: user.id,
      email: user.email,
      role: user.role,
      scope: 'customer',
      tokenVersion: user.tokenVersion ?? 0,
    });
    setHttpOnlyCookie(res, AUTH_COOKIE_NAME, token);

    if (adminAccount) {
      db.adminLoginHistory.unshift({
        id: generateId('log'),
        email: user.email,
        role: user.role,
        timestamp: now,
      });
      db.adminLoginHistory = db.adminLoginHistory.slice(0, 100);
      saveDb();
      const adminToken = signSession({
        userId: user.id,
        email: user.email,
        role: user.role,
        scope: 'admin',
        tokenVersion: user.tokenVersion ?? 0,
      });
      setHttpOnlyCookie(res, ADMIN_COOKIE_NAME, adminToken);
      return res.json({
        user: toSafeUser(user),
        token,
        adminToken,
        isAdmin: true,
        redirectTo: '/admin',
      });
    }

    clearHttpOnlyCookie(res, ADMIN_COOKIE_NAME);
    saveDb();
    res.json({
      user: toSafeUser(user),
      token,
      isAdmin: false,
      redirectTo: '/',
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearHttpOnlyCookie(res, AUTH_COOKIE_NAME);
    clearHttpOnlyCookie(res, ADMIN_COOKIE_NAME);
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
    if (!payload) return res.json({ user: null, isAdmin: false });
    const db = getDb();
    const user = db.users.find((u) => u.id === payload.userId && u.active);
    if (!user || (payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.json({ user: null, isAdmin: false });
    }
    res.json({ user: toSafeUser(user), isAdmin: isAdminRole(user.role) });
  });

  app.put('/api/auth/profile', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2, 'Full name is required.').max(80),
        email: z.string().trim().email('Valid email address is required.').optional(),
        countryCode: z.string().trim().optional(),
        mobile: z.string().trim().min(10, 'Valid mobile number required.').max(18),
        avatarUrl: z.string().max(400_000).optional().nullable(),
        dateOfBirth: z.string().max(20).optional().nullable(),
        gender: z.enum(['Male', 'Female', 'Prefer not to say', '']).optional(),
        preferredLanguage: z.enum(['en', 'ta']).optional(),
        sizePreferences: z
          .object({
            shirtSize: z.string().max(20).optional(),
            trouserSize: z.string().max(20).optional(),
            footwearSize: z.string().max(20).optional(),
          })
          .optional(),
        communicationPreferences: z
          .object({
            emailNotifications: z.boolean(),
            smsNotifications: z.boolean(),
            whatsappNotifications: z.boolean(),
            orderUpdates: z.boolean(),
            promotionalOffers: z.boolean(),
            newCollections: z.boolean(),
          })
          .optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid profile fields required.' });
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const countryCode = parsed.data.countryCode || user.countryCode || '+91';
    const mobileCheck = normalizeIndianMobile(parsed.data.mobile, countryCode);
    if (!mobileCheck.valid) {
      return res.status(400).json({ error: 'Please enter a valid Indian mobile number (10 digits).' });
    }

    const oldDigits = normalizeIndianMobile(user.mobile, user.countryCode || '+91').digits;
    const mobileChanged = mobileCheck.digits !== oldDigits;
    if (mobileChanged) {
      if (user.mobileVerified) {
        const otpRec = otpChallenges.get(`mobile:${mobileCheck.formatted}`);
        if (!otpRec?.verified || otpRec.expiresAt < Date.now()) {
          return res.status(400).json({
            error: 'Changing a verified mobile number requires OTP verification first. Your existing verified number has not been overwritten.',
            requiresMobileOtp: true,
          });
        }
        otpChallenges.delete(`mobile:${mobileCheck.formatted}`);
        user.mobileVerified = true;
      } else {
        const otpRec = otpChallenges.get(`mobile:${mobileCheck.formatted}`);
        user.mobileVerified = Boolean(otpRec?.verified && otpRec.expiresAt >= Date.now());
      }
      user.mobile = mobileCheck.formatted;
      user.countryCode = countryCode;
    }

    if (parsed.data.email) {
      const nextEmail = parsed.data.email.toLowerCase().trim();
      if (nextEmail !== user.email.toLowerCase()) {
        const dupEmail = db.users.some(
          (u) => u.id !== user.id && u.role === 'customer' && u.email.toLowerCase() === nextEmail
        );
        if (dupEmail) {
          return res.status(409).json({ error: 'Another account already uses this email address.' });
        }
        const emailOtpRec = otpChallenges.get(`email:${nextEmail}`);
        user.email = nextEmail;
        user.emailVerified = Boolean(emailOtpRec?.verified && emailOtpRec.expiresAt >= Date.now());
        if (user.emailVerified) otpChallenges.delete(`email:${nextEmail}`);
      }
    }

    user.name = parsed.data.name.replace(/\s+/g, ' ').trim();
    if (parsed.data.avatarUrl !== undefined) {
      user.avatarUrl = parsed.data.avatarUrl || undefined;
    }
    if (parsed.data.dateOfBirth !== undefined) {
      user.dateOfBirth = parsed.data.dateOfBirth || undefined;
    }
    if (parsed.data.gender !== undefined) {
      user.gender = parsed.data.gender;
    }
    if (parsed.data.preferredLanguage !== undefined) {
      user.preferredLanguage = parsed.data.preferredLanguage;
    }
    if (parsed.data.sizePreferences !== undefined) {
      user.sizePreferences = parsed.data.sizePreferences;
    }
    if (parsed.data.communicationPreferences !== undefined) {
      user.communicationPreferences = parsed.data.communicationPreferences;
    }
    saveDb();
    res.json({ user: toSafeUser(user) });
  });

  app.post('/api/auth/logout-all', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.userId);
    if (user) {
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
      saveDb();
    }
    clearHttpOnlyCookie(res, AUTH_COOKIE_NAME);
    res.json({ ok: true });
  });

  app.post('/api/auth/delete-account', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z.object({ password: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter your password to confirm account deletion.' });
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.userId);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(400).json({ error: 'Incorrect password.' });
    }
    user.active = false;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    saveDb();
    clearHttpOnlyCookie(res, AUTH_COOKIE_NAME);
    res.json({ ok: true });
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
      mobile: '',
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
          mobile: '',
          passwordHash: hashPassword(envPass),
          role: 'super_admin',
          active: true,
          createdAt: new Date().toISOString(),
        };
        db.users.push(envAdmin);
      }
      const loginAt = new Date().toISOString();
      envAdmin.lastLoginAt = loginAt;
      db.adminLoginHistory.unshift({ id: generateId('log'), email: envAdmin.email, role: envAdmin.role, timestamp: loginAt });
      db.adminLoginHistory = db.adminLoginHistory.slice(0, 100);
      saveDb();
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
    const loginAt = new Date().toISOString();
    admin.lastLoginAt = loginAt;
    db.adminLoginHistory.unshift({ id: generateId('log'), email: admin.email, role: admin.role, timestamp: loginAt });
    db.adminLoginHistory = db.adminLoginHistory.slice(0, 100);
    saveDb();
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
    const totals = computeTotals(
      raw,
      'standard',
      typeof req.query.coupon === 'string' ? req.query.coupon : undefined,
      req.session!.userId
    );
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
    const { token } = extractTokenFromRequest(req, 'customer');
    const session = verifySession(token);
    const totals = computeTotals(mapped, parsed.data.deliveryMethod, parsed.data.couponCode, session?.userId);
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
    const userAddresses = db.addresses
      .filter((a) => a.userId === req.session!.userId)
      .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
    if (userAddresses.length > 0 && !userAddresses.some((a) => a.isDefault)) {
      userAddresses[0].isDefault = true;
      saveDb();
    }
    res.json({ addresses: userAddresses });
  });

  app.post('/api/addresses', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = getAddressSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all required address fields.' });
    }
    const db = getDb();
    const uid = req.session!.userId;
    const customer = db.users.find((u) => u.id === uid);
    const mobileCheck = normalizeIndianMobile(parsed.data.mobile, '+91');
    if (!mobileCheck.valid) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const altRaw = parsed.data.alternateMobile?.trim();
    let altFormatted: string | undefined;
    if (altRaw) {
      const altCheck = normalizeIndianMobile(altRaw, '+91');
      if (!altCheck.valid) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit alternate mobile number.' });
      }
      altFormatted = altCheck.formatted;
    }

    const existingForUser = db.addresses.filter((a) => a.userId === uid);
    const shouldBeDefault = existingForUser.length === 0 || Boolean(parsed.data.isDefault);
    if (shouldBeDefault) {
      for (const a of existingForUser) a.isDefault = false;
    }

    const address: Address = {
      id: generateId('adr'),
      userId: uid,
      fullName: parsed.data.fullName.replace(/\s+/g, ' ').trim(),
      mobile: mobileCheck.formatted,
      alternateMobile: altFormatted,
      email: (parsed.data.email || customer?.email || '').toLowerCase().trim(),
      houseNo: parsed.data.houseNo,
      street: parsed.data.street,
      area: parsed.data.area,
      landmark: parsed.data.landmark || undefined,
      city: parsed.data.city,
      district: parsed.data.district,
      state: parsed.data.state,
      country: parsed.data.country?.trim() || 'India',
      pincode: parsed.data.pincode,
      addressType: parsed.data.addressType || 'Home',
      isDefault: shouldBeDefault,
    };
    db.addresses.push(address);
    saveDb();
    res.status(201).json({ address });
  });

  app.put('/api/addresses/:id', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = getAddressSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all required address fields.' });
    }
    const db = getDb();
    const uid = req.session!.userId;
    const existing = db.addresses.find((a) => a.id === req.params.id && a.userId === uid);
    if (!existing) return res.status(404).json({ error: 'Address not found.' });

    const mobileCheck = normalizeIndianMobile(parsed.data.mobile, '+91');
    if (!mobileCheck.valid) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const altRaw = parsed.data.alternateMobile?.trim();
    let altFormatted: string | undefined;
    if (altRaw) {
      const altCheck = normalizeIndianMobile(altRaw, '+91');
      if (!altCheck.valid) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit alternate mobile number.' });
      }
      altFormatted = altCheck.formatted;
    }

    if (parsed.data.isDefault) {
      for (const a of db.addresses) {
        if (a.userId === uid) a.isDefault = false;
      }
    }

    Object.assign(existing, {
      fullName: parsed.data.fullName.replace(/\s+/g, ' ').trim(),
      mobile: mobileCheck.formatted,
      alternateMobile: altFormatted,
      email: (parsed.data.email || existing.email).toLowerCase().trim(),
      houseNo: parsed.data.houseNo,
      street: parsed.data.street,
      area: parsed.data.area,
      landmark: parsed.data.landmark || undefined,
      city: parsed.data.city,
      district: parsed.data.district,
      state: parsed.data.state,
      country: parsed.data.country?.trim() || existing.country || 'India',
      pincode: parsed.data.pincode,
      addressType: parsed.data.addressType || existing.addressType || 'Home',
      isDefault: parsed.data.isDefault !== undefined ? parsed.data.isDefault : existing.isDefault,
    });
    saveDb();
    res.json({ address: existing });
  });

  app.patch('/api/addresses/:id/default', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.session!.userId;
    const target = db.addresses.find((a) => a.id === req.params.id && a.userId === uid);
    if (!target) return res.status(404).json({ error: 'Address not found.' });
    for (const a of db.addresses) {
      if (a.userId === uid) a.isDefault = a.id === target.id;
    }
    saveDb();
    res.json({ address: target });
  });

  app.delete('/api/addresses/:id', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.session!.userId;
    const target = db.addresses.find((a) => a.id === req.params.id && a.userId === uid);
    if (!target) return res.status(404).json({ error: 'Address not found.' });
    const wasDefault = Boolean(target.isDefault);
    db.addresses = db.addresses.filter((a) => !(a.id === req.params.id && a.userId === uid));
    if (wasDefault) {
      const nextDefault = db.addresses.find((a) => a.userId === uid);
      if (nextDefault) nextDefault.isDefault = true;
    }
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
          fullName: z.string().trim().min(2),
          mobile: z.string().trim().min(10).max(18),
          email: z.string().trim().email(),
          houseNo: z.string().trim().min(1),
          street: z.string().trim().min(2),
          area: z.string().trim().min(2),
          city: z.string().trim().min(2),
          district: z.string().trim().optional(),
          state: z.string().trim().min(2),
          pincode: z.string().trim().regex(/^\d{6}$/),
          landmark: z.string().trim().optional(),
          addressType: z.enum(['Home', 'Work', 'Other']).optional(),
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

    const totals = computeTotals(rawCart, parsed.data.deliveryMethod, parsed.data.couponCode, req.session!.userId);
    if (totals.hydrated.length === 0) {
      return res.status(400).json({ error: 'No available products in your bag.' });
    }
    if (parsed.data.couponCode?.trim() && totals.couponError) {
      return res.status(400).json({ error: totals.couponError });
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

  app.get('/api/returns/my', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const returns = (db.returns || []).filter((r) => r.userId === req.session!.userId);
    res.json({ returns });
  });

  app.post('/api/orders/:orderNumber/return', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const order = db.orders.find(
      (o) => o.orderNumber === req.params.orderNumber && o.userId === req.session!.userId
    );
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.orderStatus !== 'Delivered') {
      return res.status(400).json({ error: 'Return or exchange requests are allowed after delivery.' });
    }
    const parsed = z
      .object({
        requestType: z.enum(['return', 'exchange']).optional(),
        reason: z.string().trim().min(2).max(200).optional(),
        details: z.string().trim().max(500).optional(),
      })
      .safeParse(req.body || {});
    const reqType = parsed.success && parsed.data.requestType ? parsed.data.requestType : 'return';
    const reason = (parsed.success && parsed.data.reason) || 'Size / fit or style preference';
    const details = parsed.success ? parsed.data.details : undefined;

    const now = new Date().toISOString();
    order.orderStatus = 'Return Requested';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Return Requested',
      note: `Customer requested ${reqType}: ${reason}`,
      updatedBy: 'customer',
      timestamp: now,
    });

    const record: ReturnRequestRecord = {
      id: generateId('ret'),
      userId: req.session!.userId,
      orderNumber: order.orderNumber,
      requestType: reqType,
      reason,
      details,
      pickupStatus: 'Requested',
      refundAmount: reqType === 'return' ? order.totalAmount : 0,
      refundStatus: reqType === 'return' ? 'Pending' : 'Not Applicable',
      createdAt: now,
      updatedAt: now,
    };
    db.returns.unshift(record);
    saveDb();
    res.json({ order, returnRequest: record });
  });

  app.get('/api/payments/my', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const payments = db.payments.filter((p) => p.userId === req.session!.userId);
    res.json({ payments });
  });

  app.get('/api/support/tickets', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const tickets = (db.supportTickets || []).filter((t) => t.userId === req.session!.userId);
    res.json({ tickets });
  });

  app.post('/api/support/tickets', requireCustomer, (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        orderNumber: z.string().trim().max(40).optional(),
        subject: z.string().trim().min(3, 'Subject is required.').max(120),
        message: z.string().trim().min(10, 'Please describe your issue (at least 10 characters).').max(1000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete subject and message.' });
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const now = new Date().toISOString();
    const ticket: SupportTicketRecord = {
      id: generateId('tkt'),
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      orderNumber: parsed.data.orderNumber || undefined,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'Open',
      createdAt: now,
      updatedAt: now,
    };
    db.supportTickets.unshift(ticket);
    saveDb();
    res.status(201).json({ ticket });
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
  const recordAudit = (
    session: SessionPayload | undefined,
    action: string,
    targetType: string,
    targetId: string | undefined,
    summary: string
  ) => {
    if (!session) return;
    const db = getDb();
    const entry: AuditLogRecord = {
      id: generateId('aud'),
      actorEmail: session.email,
      actorRole: session.role,
      action,
      targetType,
      targetId,
      summary,
      createdAt: new Date().toISOString(),
    };
    db.auditLogs.unshift(entry);
    db.auditLogs = db.auditLogs.slice(0, 250);
  };

  const calcDeltaPct = (curr: number, prev: number): number | null => {
    if (prev === 0 && curr === 0) return 0;
    if (prev === 0) return 100;
    return Math.round(((curr - prev) / prev) * 1000) / 10;
  };

  app.get('/api/admin/overview', requireAdmin(), (req, res) => {
    const db = getDb();
    const rangeParam = String(req.query.range || '30d');
    const validRanges = ['today', '7d', '30d', '90d', '12m'] as const;
    const range = (validRanges.includes(rangeParam as (typeof validRanges)[number]) ? rangeParam : '30d') as (typeof validRanges)[number];

    const now = new Date();
    const dayMs = 86_400_000;
    const windowDays = range === 'today' ? 1 : range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 365;
    const currStart = range === 'today'
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      : now.getTime() - windowDays * dayMs;
    const prevStart = currStart - windowDays * dayMs;

    const isSuccessfulOrder = (o: Order) =>
      o.orderStatus !== 'Cancelled' &&
      (o.paymentStatus === 'paid' || o.paymentMethod === 'cod');

    const currOrders = db.orders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= currStart && ts <= now.getTime();
    });
    const prevOrders = db.orders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= prevStart && ts < currStart;
    });

    const currPaidOrders = currOrders.filter(isSuccessfulOrder);
    const prevPaidOrders = prevOrders.filter(isSuccessfulOrder);

    const totalRevenue = db.orders
      .filter((o) => o.paymentStatus === 'paid' || (o.paymentMethod === 'cod' && o.orderStatus === 'Delivered'))
      .reduce((s, o) => s + o.totalAmount, 0);
    const currRevenue = currPaidOrders.reduce((s, o) => s + o.totalAmount, 0);
    const prevRevenue = prevPaidOrders.reduce((s, o) => s + o.totalAmount, 0);

    const successfulAll = db.orders.filter(isSuccessfulOrder);
    const avgOrderValue = successfulAll.length > 0 ? Math.round(totalRevenue / successfulAll.length) : 0;
    const currAov = currPaidOrders.length > 0 ? Math.round(currRevenue / currPaidOrders.length) : 0;
    const prevAov = prevPaidOrders.length > 0 ? Math.round(prevRevenue / prevPaidOrders.length) : 0;

    const customersList = db.users.filter((u) => u.role === 'customer');
    const currCust = customersList.filter((u) => new Date(u.createdAt).getTime() >= currStart).length;
    const prevCust = customersList.filter((u) => {
      const ts = new Date(u.createdAt).getTime();
      return ts >= prevStart && ts < currStart;
    }).length;

    const threshold = db.storeSettings.lowStockThreshold ?? 5;
    const activeProducts = db.products.filter((p) => p.status === 'active').length;
    const lowStockProducts = db.products.filter((p) =>
      p.variants.some((v) => v.stock > 0 && v.stock <= threshold)
    );
    const outOfStockProducts = db.products.filter((p) =>
      p.variants.some((v) => v.stock === 0)
    );
    const totalVariants = db.products.reduce((s, p) => s + p.variants.length, 0);
    const lowStockVariantsCount = db.products.reduce(
      (s, p) => s + p.variants.filter((v) => v.stock > 0 && v.stock <= threshold).length,
      0
    );
    const outOfStockVariantsCount = db.products.reduce(
      (s, p) => s + p.variants.filter((v) => v.stock === 0).length,
      0
    );
    const inStockVariantsCount = Math.max(0, totalVariants - lowStockVariantsCount - outOfStockVariantsCount);

    const totalRefunded = db.payments
      .filter((p) => p.refundStatus === 'refunded' || p.status === 'refunded')
      .reduce((s, p) => s + (p.refundedAmount ?? p.amount), 0);

    const pendingOrders = db.orders.filter((o) =>
      ['Pending Payment', 'Payment Processing', 'Confirmed', 'Processing', 'Packed'].includes(o.orderStatus)
    ).length;

    // Buckets for Revenue & Sales Trend + Orders Overview
    const bucketCount = range === 'today' ? 8 : range === '7d' ? 7 : range === '30d' ? 10 : range === '90d' ? 12 : 12;
    const bucketSpanMs = (now.getTime() - currStart) / bucketCount || dayMs;

    const revenueTrend: Array<{ label: string; currentRevenue: number; previousRevenue: number }> = [];
    const ordersTrend: Array<{ label: string; placed: number; delivered: number; cancelled: number }> = [];

    for (let i = 0; i < bucketCount; i++) {
      const bStart = currStart + i * bucketSpanMs;
      const bEnd = i === bucketCount - 1 ? now.getTime() + 1 : currStart + (i + 1) * bucketSpanMs;
      const prevBStart = prevStart + i * bucketSpanMs;
      const prevBEnd = prevStart + (i + 1) * bucketSpanMs;

      const dt = new Date(bStart);
      const label =
        range === 'today'
          ? dt.toLocaleTimeString('en-IN', { hour: '2-digit', hour12: true })
          : range === '12m'
            ? dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
            : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

      const inCurr = db.orders.filter((o) => {
        const ts = new Date(o.createdAt).getTime();
        return ts >= bStart && ts < bEnd;
      });
      const inPrev = db.orders.filter((o) => {
        const ts = new Date(o.createdAt).getTime();
        return ts >= prevBStart && ts < prevBEnd;
      });

      revenueTrend.push({
        label,
        currentRevenue: inCurr.filter(isSuccessfulOrder).reduce((s, o) => s + o.totalAmount, 0),
        previousRevenue: inPrev.filter(isSuccessfulOrder).reduce((s, o) => s + o.totalAmount, 0),
      });
      ordersTrend.push({
        label,
        placed: inCurr.length,
        delivered: inCurr.filter((o) => o.orderStatus === 'Delivered').length,
        cancelled: inCurr.filter((o) => o.orderStatus === 'Cancelled').length,
      });
    }

    // Order Status Distribution
    const statusMap = new Map<string, number>();
    for (const o of db.orders) {
      statusMap.set(o.orderStatus, (statusMap.get(o.orderStatus) || 0) + 1);
    }
    const ordersByStatus = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));

    // Top Selling Products (real order items)
    const prodSalesMap = new Map<string, { productId: string; name: string; unitsSold: number; revenue: number }>();
    for (const o of db.orders) {
      if (o.orderStatus === 'Cancelled') continue;
      for (const it of o.items) {
        const existing = prodSalesMap.get(it.productId) || {
          productId: it.productId,
          name: it.name,
          unitsSold: 0,
          revenue: 0,
        };
        existing.unitsSold += it.quantity;
        existing.revenue += it.lineTotal;
        prodSalesMap.set(it.productId, existing);
      }
    }
    const topSellingProducts = Array.from(prodSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)
      .map((item) => {
        const prod = db.products.find((p) => p.id === item.productId);
        const stockRemaining = prod ? prod.variants.reduce((s, v) => s + v.stock, 0) : 0;
        return { ...item, stockRemaining };
      });

    // Payment Methods Distribution
    const rzpPaid = db.payments.filter((p) => p.method === 'razorpay_test' && p.status === 'paid').length;
    const codOrders = db.orders.filter((o) => o.paymentMethod === 'cod' && o.orderStatus !== 'Cancelled').length;
    const failedPay = db.payments.filter((p) => p.status === 'failed').length;
    const refundedPay = db.payments.filter((p) => p.status === 'refunded' || p.refundStatus === 'refunded').length;
    const paymentMethods = [
      { method: 'Razorpay (UPI / Card)', count: rzpPaid },
      { method: 'Cash on Delivery', count: codOrders },
      { method: 'Failed Payments', count: failedPay },
      { method: 'Refunded', count: refundedPay },
    ].filter((x) => x.count > 0);

    // Inventory Health by Category
    const categoryInventory = db.categories.map((c) => {
      const catProds = db.products.filter((p) => p.category === c.slug);
      return {
        category: c.name,
        inStock: catProds.filter((p) => p.variants.every((v) => v.stock > threshold)).length,
        lowStock: catProds.filter((p) => p.variants.some((v) => v.stock > 0 && v.stock <= threshold)).length,
        outOfStock: catProds.filter((p) => p.variants.some((v) => v.stock === 0)).length,
      };
    });

    // Legacy dailyRevenue & categoryPerformance preserved too
    const catMap = new Map<string, number>();
    for (const o of db.orders) {
      if (o.orderStatus === 'Cancelled') continue;
      for (const it of o.items) {
        const prod = db.products.find((p) => p.id === it.productId);
        const cat = prod?.category || 'other';
        catMap.set(cat, (catMap.get(cat) || 0) + it.lineTotal);
      }
    }
    const categoryPerformance = db.categories.map((c) => ({
      category: c.name,
      revenue: catMap.get(c.slug) || 0,
    }));

    res.json({
      range,
      kpis: {
        totalRevenue,
        revenueDelta: calcDeltaPct(currRevenue, prevRevenue),
        totalOrders: db.orders.length,
        ordersDelta: calcDeltaPct(currOrders.length, prevOrders.length),
        totalCustomers: customersList.length,
        customersDelta: calcDeltaPct(currCust, prevCust),
        totalProducts: db.products.length,
        activeProducts,
        pendingOrders,
        averageOrderValue: avgOrderValue,
        aovDelta: calcDeltaPct(currAov, prevAov),
        totalRefunded,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        successfulPayments: db.payments.filter((p) => p.status === 'paid').length,
        failedPayments: failedPay,
      },
      recentOrders: db.orders.slice(0, 8),
      lowStockProducts: [...outOfStockProducts, ...lowStockProducts]
        .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx)
        .slice(0, 8),
      recentActivities: db.auditLogs.slice(0, 8),
      charts: {
        dailyRevenue: revenueTrend.map((r) => ({ date: r.label, revenue: r.currentRevenue })),
        revenueTrend,
        ordersTrend,
        ordersByStatus,
        topSellingProducts,
        paymentMethods,
        inventoryHealth: {
          inStock: inStockVariantsCount,
          lowStock: lowStockVariantsCount,
          outOfStock: outOfStockVariantsCount,
          byCategory: categoryInventory,
        },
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
    category: z.string().min(2),
    subcategory: z.string().min(1),
    brand: z.string().min(1),
    sku: z.string().min(2),
    images: z.array(z.string().min(1)).min(1),
    colorImages: z.record(z.string(), z.array(z.string().min(1))).optional(),
    specifications: z.record(z.string(), z.string()).optional(),
    regularPrice: z.number().positive(),
    sellingPrice: z.number().positive(),
    status: z.enum(['active', 'inactive']).default('active'),
    featured: z.boolean().default(false),
    newArrival: z.boolean().default(false),
    bestseller: z.boolean().default(false),
    offerTag: z.string().optional(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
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

  // Admin Product Image Upload (saves uploaded photo into public/images/products/uploads)
  app.post(
    '/api/admin/products/upload-image',
    requireAdmin(['super_admin', 'admin', 'inventory_manager']),
    (req: AuthedRequest, res) => {
      const parsed = z
        .object({
          dataUrl: z.string().startsWith('data:image/').max(3_500_000),
          filenameHint: z.string().max(60).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid image payload (max 2.5MB image).' });
      }
      const match = parsed.data.dataUrl.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
      if (!match) {
        return res.status(400).json({ error: 'Only PNG, JPG, and WebP images are supported.' });
      }
      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      const uploadDir = path.resolve(process.cwd(), 'public', 'images', 'products', 'uploads');
      fs.mkdirSync(uploadDir, { recursive: true });
      const safeHint = (parsed.data.filenameHint || 'item').toLowerCase().replace(/[^a-z0-9-_]/g, '-').slice(0, 32);
      const fname = `${safeHint}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(uploadDir, fname), buffer);
      res.status(201).json({ url: `/images/products/uploads/${fname}` });
    }
  );

  app.post('/api/admin/products', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (req: AuthedRequest, res) => {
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
    recordAudit(req.session, 'CREATE_PRODUCT', 'product', product.id, `Created product ${product.name} (${product.sku})`);
    saveDb();
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (req: AuthedRequest, res) => {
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
    recordAudit(req.session, 'UPDATE_PRODUCT', 'product', product.id, `Updated product ${product.name} (${formatINRServer(product.sellingPrice)})`);
    saveDb();
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin(['super_admin', 'admin']), (req: AuthedRequest, res) => {
    const db = getDb();
    const target = db.products.find((p) => p.id === req.params.id);
    db.products = db.products.filter((p) => p.id !== req.params.id);
    if (target) {
      recordAudit(req.session, 'DELETE_PRODUCT', 'product', target.id, `Deleted product ${target.name}`);
    }
    saveDb();
    res.json({ ok: true });
  });

  // Admin Categories
  app.get('/api/admin/categories', requireAdmin(), (_req, res) => {
    res.json({ categories: getDb().categories });
  });

  app.post('/api/admin/categories', requireAdmin(['super_admin', 'admin']), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        name: z.string().min(2),
        nameTa: z.string().optional(),
        slug: z.string().min(2).optional(),
        description: z.string().optional(),
        image: z.string().optional(),
        subcategories: z.array(z.string()).default([]),
        displayOrder: z.number().int().default(10),
        active: z.boolean().default(true),
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid category payload.' });
    const db = getDb();
    const slug = (parsed.data.slug || parsed.data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (db.categories.some((c) => c.slug.toLowerCase() === slug)) {
      return res.status(409).json({ error: 'A category with this slug already exists.' });
    }
    const cat: Category = {
      id: generateId('cat'),
      slug,
      name: parsed.data.name.trim(),
      nameTa: parsed.data.nameTa?.trim() || parsed.data.name.trim(),
      description: parsed.data.description?.trim() || '',
      image: parsed.data.image?.trim() || '/src/assets/images/category_mens_wear_1798215826023.jpg',
      subcategories: parsed.data.subcategories,
      displayOrder: parsed.data.displayOrder,
      active: parsed.data.active,
      seoTitle: parsed.data.seoTitle,
      seoDescription: parsed.data.seoDescription,
    };
    db.categories.push(cat);
    recordAudit(req.session, 'CREATE_CATEGORY', 'category', cat.id, `Created category ${cat.name}`);
    saveDb();
    res.status(201).json({ category: cat });
  });

  app.put('/api/admin/categories/:id', requireAdmin(['super_admin', 'admin']), (req: AuthedRequest, res) => {
    const db = getDb();
    const cat = db.categories.find((c) => c.id === req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    const parsed = z
      .object({
        name: z.string().min(2).optional(),
        nameTa: z.string().optional(),
        description: z.string().optional(),
        image: z.string().optional(),
        subcategories: z.array(z.string()).optional(),
        displayOrder: z.number().int().optional(),
        active: z.boolean().optional(),
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid category fields.' });
    Object.assign(cat, parsed.data);
    recordAudit(req.session, 'UPDATE_CATEGORY', 'category', cat.id, `Updated category ${cat.name}`);
    saveDb();
    res.json({ category: cat });
  });

  // Admin Orders & Returns
  app.get(
    '/api/admin/orders',
    requireAdmin(['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager']),
    (_req, res) => {
      res.json({ orders: getDb().orders });
    }
  );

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
        courierName: z.string().optional(),
        cancellationReason: z.string().optional(),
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
    if (parsed.data.courierName !== undefined) order.courierName = parsed.data.courierName;
    if (parsed.data.cancellationReason !== undefined) order.cancellationReason = parsed.data.cancellationReason;
    if (parsed.data.instagramVerified !== undefined) order.instagramVerified = parsed.data.instagramVerified;
    order.updatedAt = now;
    order.statusHistory.push({
      status: parsed.data.orderStatus,
      note: parsed.data.note || parsed.data.cancellationReason || `Updated to ${parsed.data.orderStatus}`,
      updatedBy: req.session!.email,
      timestamp: now,
    });
    recordAudit(req.session, 'UPDATE_ORDER_STATUS', 'order', order.orderNumber, `Order ${order.orderNumber} → ${order.orderStatus}`);
    saveDb();
    res.json({ order });
  });

  app.get(
    '/api/admin/returns',
    requireAdmin(['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager']),
    (_req, res) => {
      res.json({ returns: getDb().returns || [] });
    }
  );

  app.patch(
    '/api/admin/returns/:id',
    requireAdmin(['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager']),
    (req: AuthedRequest, res) => {
      const parsed = z
        .object({
          approvalStatus: z.enum(['Pending', 'Approved', 'Rejected']).optional(),
          pickupStatus: z.enum(['Requested', 'Scheduled', 'Picked Up', 'Completed']).optional(),
          refundStatus: z.enum(['Pending', 'Initiated', 'Refunded', 'Not Applicable']).optional(),
          refundAmount: z.number().min(0).optional(),
          adminNote: z.string().trim().max(500).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid return update.' });
      const db = getDb();
      const ret = db.returns.find((r) => r.id === req.params.id);
      if (!ret) return res.status(404).json({ error: 'Return request not found.' });
      const now = new Date().toISOString();
      Object.assign(ret, parsed.data, { updatedAt: now });

      const linkedOrder = db.orders.find((o) => o.orderNumber === ret.orderNumber);
      if (linkedOrder) {
        if (parsed.data.refundStatus === 'Refunded') {
          linkedOrder.orderStatus = 'Refunded';
          linkedOrder.paymentStatus = 'refunded';
        } else if (parsed.data.pickupStatus === 'Completed') {
          linkedOrder.orderStatus = 'Returned';
        } else if (parsed.data.approvalStatus === 'Rejected') {
          linkedOrder.orderStatus = 'Delivered';
        }
        linkedOrder.updatedAt = now;
        linkedOrder.statusHistory.push({
          status: linkedOrder.orderStatus,
          note: `Return ${ret.id}: Approval=${ret.approvalStatus || 'Pending'}, Pickup=${ret.pickupStatus}, Refund=${ret.refundStatus}${ret.adminNote ? ` (${ret.adminNote})` : ''}`,
          updatedBy: req.session!.email,
          timestamp: now,
        });
      }

      recordAudit(req.session, 'UPDATE_RETURN', 'return', ret.id, `Updated return for ${ret.orderNumber} (${ret.approvalStatus || 'Pending'} / ${ret.pickupStatus} / ${ret.refundStatus})`);
      saveDb();
      res.json({ returnRequest: ret });
    }
  );

  // Admin Customers (never exposes password hashes!)
  app.get(
    '/api/admin/customers',
    requireAdmin(['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager']),
    (_req, res) => {
      const db = getDb();
      const customers = db.users
        .filter((u) => u.role === 'customer')
        .map((u) => {
          const custOrders = db.orders.filter((o) => o.userId === u.id);
          const custAddresses = db.addresses.filter((a) => a.userId === u.id);
          return {
            ...toSafeUser(u),
            orderCount: custOrders.length,
            totalSpent: custOrders.filter((o) => o.orderStatus !== 'Cancelled').reduce((s, o) => s + o.totalAmount, 0),
            addressCount: custAddresses.length,
          };
        });
      res.json({ customers });
    }
  );

  app.get(
    '/api/admin/customers/:id',
    requireAdmin(['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager']),
    (req, res) => {
      const db = getDb();
      const u = db.users.find((usr) => usr.id === req.params.id && usr.role === 'customer');
      if (!u) return res.status(404).json({ error: 'Customer not found.' });
      const orders = db.orders.filter((o) => o.userId === u.id);
      const addresses = db.addresses.filter((a) => a.userId === u.id);
      res.json({ customer: toSafeUser(u), orders, addresses });
    }
  );

  app.patch('/api/admin/customers/:id/status', requireAdmin(['super_admin', 'admin', 'support_executive']), (req: AuthedRequest, res) => {
    const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status.' });
    const db = getDb();
    const u = db.users.find((usr) => usr.id === req.params.id && usr.role === 'customer');
    if (!u) return res.status(404).json({ error: 'Customer not found.' });
    u.active = parsed.data.active;
    recordAudit(req.session, 'UPDATE_CUSTOMER_STATUS', 'customer', u.id, `${u.active ? 'Unblocked' : 'Blocked'} customer ${u.email}`);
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
    type: z.enum(['percentage', 'fixed', 'special_price', 'free_shipping']),
    value: z.number().min(0),
    minPurchase: z.number().min(0).default(0),
    maxDiscount: z.number().positive().optional(),
    perCustomerLimit: z.number().int().positive().optional(),
    newCustomerOnly: z.boolean().optional(),
    freeShipping: z.boolean().optional(),
    scope: z.enum(['all', 'category', 'product']).default('all'),
    targetCategory: z.string().optional(),
    targetProductIds: z.array(z.string()).optional(),
    targetSubcategories: z.array(z.string()).optional(),
    requiresInstagramFollow: z.boolean().default(false),
    requiresInstagramTagCount: z.number().int().min(0).default(0),
    terms: z.string().min(2),
    startDate: z.string(),
    endDate: z.string(),
    usageLimit: z.number().int().positive().default(100),
    active: z.boolean().default(true),
    posterHighlightPrice: z.number().positive().optional(),
  });

  app.post('/api/admin/coupons', requireAdmin(['super_admin', 'admin', 'marketing_manager']), (req: AuthedRequest, res) => {
    const parsed = couponSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid offer fields.' });
    const db = getDb();
    const code = parsed.data.code.toUpperCase().trim();
    if (db.coupons.some((c) => c.code.toUpperCase() === code)) {
      return res.status(409).json({ error: 'Coupon code already exists.' });
    }
    const coupon: Coupon = { id: generateId('cpn'), ...parsed.data, code, usedCount: 0 };
    db.coupons.unshift(coupon);
    recordAudit(req.session, 'CREATE_COUPON', 'coupon', coupon.id, `Created coupon ${coupon.code}`);
    saveDb();
    res.status(201).json({ coupon });
  });

  app.put('/api/admin/coupons/:id', requireAdmin(['super_admin', 'admin', 'marketing_manager']), (req: AuthedRequest, res) => {
    const parsed = couponSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid offer update.' });
    const db = getDb();
    const c = db.coupons.find((cp) => cp.id === req.params.id);
    if (!c) return res.status(404).json({ error: 'Offer not found.' });
    Object.assign(c, parsed.data);
    recordAudit(req.session, 'UPDATE_COUPON', 'coupon', c.id, `Updated coupon ${c.code}`);
    saveDb();
    res.json({ coupon: c });
  });

  app.delete('/api/admin/coupons/:id', requireAdmin(['super_admin', 'admin', 'marketing_manager']), (req: AuthedRequest, res) => {
    const db = getDb();
    const target = db.coupons.find((c) => c.id === req.params.id);
    db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
    if (target) recordAudit(req.session, 'DELETE_COUPON', 'coupon', target.id, `Deleted coupon ${target.code}`);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Inventory
  app.get('/api/admin/inventory', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (_req, res) => {
    const db = getDb();
    res.json({
      products: db.products,
      transactions: db.inventoryTransactions.slice(0, 100),
      lowStockThreshold: db.storeSettings.lowStockThreshold ?? 5,
    });
  });

  app.post('/api/admin/inventory/adjust', requireAdmin(['super_admin', 'admin', 'inventory_manager']), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        productId: z.string(),
        variantId: z.string(),
        newStock: z.number().int().min(0),
        reason: z.string().min(2).max(120),
        supplierName: z.string().max(120).optional(),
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
      supplierName: parsed.data.supplierName?.trim() || undefined,
      actor: req.session!.email,
      createdAt: p.updatedAt,
    };
    db.inventoryTransactions.unshift(tx);
    recordAudit(req.session, 'ADJUST_STOCK', 'inventory', v.sku, `Stock ${v.sku}: ${previousStock} → ${v.stock} (${parsed.data.reason})`);
    saveDb();
    res.json({ variant: v, transaction: tx });
  });

  // Admin Payments & Refunds
  app.get('/api/admin/payments', requireAdmin(['super_admin', 'admin', 'order_manager', 'finance_manager']), (_req, res) => {
    const db = getDb();
    res.json({
      payments: db.payments,
      webhookEvents: db.webhookEvents.slice(0, 30),
      returns: db.returns || [],
    });
  });

  app.post('/api/admin/payments/:id/refund', requireAdmin(['super_admin', 'admin', 'finance_manager']), (req: AuthedRequest, res) => {
    const db = getDb();
    const p = db.payments.find((rec) => rec.id === req.params.id);
    if (!p) return res.status(404).json({ error: 'Payment record not found.' });
    if (p.status !== 'paid') {
      return res.status(400).json({ error: 'Only paid transactions are eligible for refund.' });
    }
    const parsed = z
      .object({
        amount: z.number().positive().optional(),
        note: z.string().max(200).optional(),
      })
      .safeParse(req.body || {});
    const remainingRefundable = Math.max(0, p.amount - (p.refundedAmount || 0));
    const reqAmount = parsed.success && parsed.data.amount ? parsed.data.amount : remainingRefundable;
    if (reqAmount > remainingRefundable) {
      return res.status(400).json({ error: `Maximum refundable balance is ₹${remainingRefundable}.` });
    }

    p.refundedAmount = (p.refundedAmount || 0) + reqAmount;
    p.refundNote = (parsed.success && parsed.data.note) || 'Refund processed by Finance/Admin';
    p.refundStatus = 'refunded';
    if (p.refundedAmount >= p.amount) {
      p.status = 'refunded';
    }
    p.updatedAt = new Date().toISOString();

    const order = db.orders.find((o) => o.id === p.orderId);
    if (order) {
      if (p.refundedAmount >= p.amount) {
        order.paymentStatus = 'refunded';
        order.orderStatus = 'Refunded';
      }
      order.updatedAt = p.updatedAt;
      order.statusHistory.push({
        status: order.orderStatus,
        note: `Refund of ₹${reqAmount} recorded (${p.refundNote})`,
        updatedBy: req.session!.email,
        timestamp: p.updatedAt,
      });
    }
    recordAudit(req.session, 'PROCESS_REFUND', 'payment', p.orderNumber, `Refunded ₹${reqAmount} for ${p.orderNumber}`);
    saveDb();
    res.json({ payment: p });
  });

  // Admin Store Settings & Backup/Restore
  app.get('/api/admin/settings', requireAdmin(['super_admin', 'admin', 'marketing_manager']), (_req, res) => {
    res.json({ settings: getDb().storeSettings });
  });

  app.put('/api/admin/settings', requireAdmin(['super_admin', 'admin']), (req: AuthedRequest, res) => {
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
        whatsappEnabled: z.boolean().optional(),
        email: z.string().optional(),
        address: z.string().optional(),
        town: z.string().optional(),
        townTa: z.string().optional(),
        instagramHandle: z.string().optional(),
        instagramUrl: z.string().optional(),
        openingHours: z.string().optional(),
        workingDaysNote: z.string().optional(),
        contactIntro: z.string().optional(),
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
        privacyPolicyText: z.string().optional(),
        termsText: z.string().optional(),
        lowStockThreshold: z.number().int().min(1).max(100).optional(),
        maintenanceMode: z.boolean().optional(),
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
        brandPrimaryColor: z.string().optional(),
        brandAccentColor: z.string().optional(),
        notifyNewOrderEmail: z.boolean().optional(),
        notifyLowStockAlert: z.boolean().optional(),
        notifySmsEnabled: z.boolean().optional(),
        shippingConfig: z
          .object({
            availableLocations: z.string(),
            orderProcessingTime: z.string(),
            expressAvailable: z.boolean(),
            expressCharge: z.number().min(0),
            estimatedDeliveryExpress: z.string(),
            restrictions: z.string(),
            addressChangePolicy: z.string(),
            delayedShipmentInfo: z.string(),
          })
          .optional(),
        returnsConfig: z
          .object({
            eligibleProductsNote: z.string(),
            nonReturnableProductsNote: z.string(),
            conditionsNote: z.string(),
            howToInitiateNote: z.string(),
            pickupProcessNote: z.string(),
            inspectionNote: z.string(),
            refundExchangeProcedure: z.string(),
            damagedItemsNote: z.string(),
            returnShippingChargeNote: z.string(),
          })
          .optional(),
        socialLinks: z
          .object({
            instagramHandle: z.string(),
            instagramUrl: z.string(),
            instagramEnabled: z.boolean(),
            whatsappEnabled: z.boolean(),
            facebookUrl: z.string().optional(),
            youtubeUrl: z.string().optional(),
          })
          .optional(),
        footerLinksEnabled: z.record(z.string(), z.boolean()).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid settings update.' });
    Object.assign(db.storeSettings, parsed.data);
    recordAudit(req.session, 'UPDATE_SETTINGS', 'settings', 'storeSettings', 'Updated store settings');
    saveDb();
    res.json({ settings: db.storeSettings });
  });

  // Admin Website Content, Policies (Draft / Publish), Story, FAQs & Footer Visibility CMS
  app.get('/api/admin/cms', requireAdmin(['super_admin', 'admin', 'marketing_manager']), (_req, res) => {
    const s = getDb().storeSettings;
    res.json({
      cmsPages: s.cmsPages,
      aboutDetails: s.aboutDetails,
      faqs: s.faqs || [],
      shippingConfig: s.shippingConfig,
      returnsConfig: s.returnsConfig,
      socialLinks: s.socialLinks,
      footerLinksEnabled: s.footerLinksEnabled,
      settings: s,
    });
  });

  app.put('/api/admin/cms', requireAdmin(['super_admin', 'admin', 'marketing_manager']), (req: AuthedRequest, res) => {
    const db = getDb();
    const s = db.storeSettings;
    const nowDate = new Date().toISOString().slice(0, 10);

    const parsed = z
      .object({
        pageKey: z
          .enum([
            'contact',
            'shipping',
            'returns',
            'track-order',
            'faqs',
            'about',
            'privacy-policy',
            'terms-and-conditions',
            'refund-policy',
          ])
          .optional(),
        pageData: z
          .object({
            title: z.string().min(1),
            subtitle: z.string().optional(),
            sections: z.array(z.object({ heading: z.string().min(1), body: z.string().min(1) })),
            seoTitle: z.string().optional(),
            seoDescription: z.string().optional(),
            publishNow: z.boolean().optional(),
          })
          .optional(),
        aboutDetails: z
          .object({
            intro: z.string(),
            beginning: z.string(),
            vision: z.string(),
            mission: z.string(),
            values: z.array(z.object({ title: z.string(), description: z.string() })),
            collectionsSummary: z.string(),
            commitment: z.string(),
          })
          .optional(),
        faqs: z
          .array(
            z.object({
              id: z.string().min(1),
              category: z.enum([
                'Orders & Purchases',
                'Payments',
                'Shipping & Delivery',
                'Returns & Refunds',
                'Products & Sizing',
                'Account & Security',
                'Contact & Support',
                'Orders',
                'Shipping',
                'Returns',
                'Refunds',
                'Account',
                'Products',
                'Offers',
              ]),
              question: z.string().min(2),
              answer: z.string().min(2),
              displayOrder: z.number().int().min(1),
              published: z.boolean(),
            })
          )
          .optional(),
        footerLinksEnabled: z.record(z.string(), z.boolean()).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid CMS payload.' });
    }

    if (parsed.data.pageKey && parsed.data.pageData && s.cmsPages) {
      const existing = s.cmsPages[parsed.data.pageKey] || {
        title: parsed.data.pageData.title,
        sections: [],
        status: 'published' as const,
        lastUpdated: nowDate,
      };
      if (parsed.data.pageData.publishNow) {
        s.cmsPages[parsed.data.pageKey] = {
          ...existing,
          title: parsed.data.pageData.title,
          subtitle: parsed.data.pageData.subtitle,
          sections: parsed.data.pageData.sections,
          seoTitle: parsed.data.pageData.seoTitle,
          seoDescription: parsed.data.pageData.seoDescription,
          status: 'published',
          draftTitle: undefined,
          draftSubtitle: undefined,
          draftSections: undefined,
          lastUpdated: nowDate,
        };
      } else {
        s.cmsPages[parsed.data.pageKey] = {
          ...existing,
          seoTitle: parsed.data.pageData.seoTitle,
          seoDescription: parsed.data.pageData.seoDescription,
          status: 'draft',
          draftTitle: parsed.data.pageData.title,
          draftSubtitle: parsed.data.pageData.subtitle,
          draftSections: parsed.data.pageData.sections,
        };
      }
      recordAudit(
        req.session,
        parsed.data.pageData.publishNow ? 'PUBLISH_CMS_PAGE' : 'SAVE_CMS_DRAFT',
        'cms',
        parsed.data.pageKey,
        `${parsed.data.pageData.publishNow ? 'Published' : 'Saved draft for'} /${parsed.data.pageKey}`
      );
    }

    if (parsed.data.aboutDetails) {
      s.aboutDetails = parsed.data.aboutDetails;
      recordAudit(req.session, 'UPDATE_ABOUT', 'cms', 'about', 'Updated Our Story page content');
    }

    if (parsed.data.faqs) {
      s.faqs = parsed.data.faqs.map((f, idx) => ({ ...f, displayOrder: f.displayOrder || idx + 1 }));
      recordAudit(req.session, 'UPDATE_FAQS', 'cms', 'faqs', `Updated FAQ catalog (${parsed.data.faqs.length} items)`);
    }

    if (parsed.data.footerLinksEnabled) {
      s.footerLinksEnabled = {
        ...(s.footerLinksEnabled || {}),
        ...parsed.data.footerLinksEnabled,
      } as typeof s.footerLinksEnabled;
      recordAudit(req.session, 'UPDATE_FOOTER_LINKS', 'cms', 'footer', 'Updated footer navigation visibility');
    }

    saveDb();
    res.json({
      cmsPages: s.cmsPages,
      aboutDetails: s.aboutDetails,
      faqs: s.faqs || [],
      footerLinksEnabled: s.footerLinksEnabled,
    });
  });

  app.get('/api/admin/backup', requireAdmin(['super_admin']), (_req, res) => {
    const db = getDb();
    const safeSnapshot = {
      exportedAt: new Date().toISOString(),
      categories: db.categories,
      products: db.products,
      coupons: db.coupons,
      storeSettings: db.storeSettings,
      orders: db.orders,
      payments: db.payments,
      returns: db.returns,
      supportTickets: db.supportTickets,
    };
    res.json({ backup: safeSnapshot });
  });

  // Admin Notifications (real-time alerts computed from store state)
  app.get('/api/admin/notifications', requireAdmin(), (_req, res) => {
    const db = getDb();
    const threshold = db.storeSettings.lowStockThreshold ?? 5;
    const readSet = new Set(db.readNotificationIds || []);
    const alerts: Array<{
      id: string;
      type: 'order' | 'payment' | 'stock' | 'return' | 'support';
      severity: 'info' | 'warning' | 'danger';
      title: string;
      detail: string;
      timestamp: string;
      targetTab: string;
      read: boolean;
    }> = [];

    for (const o of db.orders.filter((ord) => ['Pending Payment', 'Confirmed', 'Processing'].includes(ord.orderStatus)).slice(0, 6)) {
      const id = `notif-ord-${o.id}-${o.orderStatus}`;
      alerts.push({
        id,
        type: 'order',
        severity: 'info',
        title: `Order ${o.orderNumber} (${o.orderStatus})`,
        detail: `${o.customerName} · ₹${o.totalAmount}`,
        timestamp: o.updatedAt,
        targetTab: 'orders',
        read: readSet.has(id),
      });
    }
    for (const p of db.payments.filter((pay) => pay.status === 'failed').slice(0, 5)) {
      const id = `notif-pay-${p.id}`;
      alerts.push({
        id,
        type: 'payment',
        severity: 'danger',
        title: `Payment Failed — ${p.orderNumber}`,
        detail: `${p.customerName} · ${p.failureReason || 'Gateway failure'}`,
        timestamp: p.updatedAt,
        targetTab: 'payments',
        read: readSet.has(id),
      });
    }
    for (const prod of db.products) {
      const lowVars = prod.variants.filter((v) => v.stock <= threshold);
      if (lowVars.length > 0) {
        const hasZero = lowVars.some((v) => v.stock === 0);
        const id = `notif-stk-${prod.id}-${hasZero ? '0' : 'low'}`;
        alerts.push({
          id,
          type: 'stock',
          severity: hasZero ? 'danger' : 'warning',
          title: `${hasZero ? 'Out of Stock' : 'Low Stock'}: ${prod.name}`,
          detail: `${lowVars.length} variant(s) at or below threshold (${threshold})`,
          timestamp: prod.updatedAt,
          targetTab: 'inventory',
          read: readSet.has(id),
        });
      }
    }
    for (const r of (db.returns || []).filter((ret) => ret.pickupStatus === 'Requested' || ret.refundStatus === 'Pending').slice(0, 5)) {
      const id = `notif-ret-${r.id}`;
      alerts.push({
        id,
        type: 'return',
        severity: 'warning',
        title: `Return / Refund Request — ${r.orderNumber}`,
        detail: `${r.requestType.toUpperCase()} · ${r.reason}`,
        timestamp: r.updatedAt,
        targetTab: 'orders',
        read: readSet.has(id),
      });
    }
    for (const tkt of (db.supportTickets || []).filter((t) => t.status !== 'Resolved').slice(0, 5)) {
      const id = `notif-tkt-${tkt.id}`;
      alerts.push({
        id,
        type: 'support',
        severity: 'info',
        title: `Support Enquiry: ${tkt.subject}`,
        detail: `${tkt.userName}${tkt.orderNumber ? ` · Order ${tkt.orderNumber}` : ''}`,
        timestamp: tkt.updatedAt,
        targetTab: 'support',
        read: readSet.has(id),
      });
    }

    alerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    res.json({ notifications: alerts, unreadCount: alerts.filter((a) => !a.read).length });
  });

  app.post('/api/admin/notifications/read', requireAdmin(), (req, res) => {
    const parsed = z.object({ ids: z.array(z.string()).min(1) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Notification IDs required.' });
    const db = getDb();
    const set = new Set([...(db.readNotificationIds || []), ...parsed.data.ids]);
    db.readNotificationIds = Array.from(set).slice(-300);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Support & Enquiries + Newsletter Subscribers
  app.get('/api/admin/support', requireAdmin(['super_admin', 'admin', 'support_executive', 'order_manager']), (_req, res) => {
    const db = getDb();
    res.json({
      tickets: db.supportTickets || [],
      newsletter: db.newsletter || [],
    });
  });

  app.patch('/api/admin/support/:id', requireAdmin(['super_admin', 'admin', 'support_executive']), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        status: z.enum(['Open', 'In Review', 'Resolved']).optional(),
        adminReply: z.string().trim().max(2000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid support update.' });
    const db = getDb();
    const ticket = db.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Support ticket not found.' });
    const now = new Date().toISOString();
    if (parsed.data.status) ticket.status = parsed.data.status;
    if (parsed.data.adminReply !== undefined) {
      ticket.adminReply = parsed.data.adminReply;
      ticket.repliedBy = req.session!.email;
      ticket.repliedAt = now;
    }
    ticket.updatedAt = now;
    recordAudit(req.session, 'UPDATE_SUPPORT_TICKET', 'support', ticket.id, `Ticket "${ticket.subject}" → ${ticket.status}`);
    saveDb();
    res.json({ ticket });
  });

  // Admin Team, Roles, Audit Logs & Login History (Super Admin & Admin audit view)
  app.get('/api/admin/audit-logs', requireAdmin(['super_admin', 'admin']), (_req, res) => {
    const db = getDb();
    res.json({
      auditLogs: db.auditLogs || [],
      loginHistory: db.adminLoginHistory || [],
    });
  });

  app.get('/api/admin/team', requireAdmin(['super_admin']), (_req, res) => {
    const db = getDb();
    res.json({
      team: db.users.filter((u) => isAdminRole(u.role)).map(toSafeUser),
      auditLogs: db.auditLogs.slice(0, 80),
      loginHistory: db.adminLoginHistory.slice(0, 40),
    });
  });

  const adminRolesEnum = z.enum([
    'super_admin',
    'admin',
    'order_manager',
    'inventory_manager',
    'marketing_manager',
    'support_executive',
    'finance_manager',
  ]);

  app.post('/api/admin/team', requireAdmin(['super_admin']), (req: AuthedRequest, res) => {
    const parsed = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(8),
        role: adminRolesEnum,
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
    recordAudit(req.session, 'ADD_TEAM_MEMBER', 'team', member.id, `Added ${member.email} as ${member.role}`);
    saveDb();
    res.status(201).json({ member: toSafeUser(member) });
  });

  app.patch('/api/admin/team/:id', requireAdmin(['super_admin']), (req: AuthedRequest, res) => {
    if (req.params.id === req.session!.userId) {
      return res.status(400).json({ error: 'Cannot modify your own active role here.' });
    }
    const parsed = z.object({ role: adminRolesEnum.optional(), active: z.boolean().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid team update.' });
    const db = getDb();
    const member = db.users.find((u) => u.id === req.params.id && isAdminRole(u.role));
    if (!member) return res.status(404).json({ error: 'Team member not found.' });
    Object.assign(member, parsed.data);
    recordAudit(req.session, 'UPDATE_TEAM_MEMBER', 'team', member.id, `Updated ${member.email} (${member.role}, active=${member.active})`);
    saveDb();
    res.json({ member: toSafeUser(member) });
  });

  app.delete('/api/admin/team/:id', requireAdmin(['super_admin']), (req: AuthedRequest, res) => {
    if (req.params.id === req.session!.userId) {
      return res.status(400).json({ error: 'Cannot delete your own active admin account.' });
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    db.users = db.users.filter((u) => u.id !== req.params.id);
    if (target) recordAudit(req.session, 'DELETE_TEAM_MEMBER', 'team', target.id, `Removed ${target.email}`);
    saveDb();
    res.json({ ok: true });
  });

  function formatINRServer(n: number): string {
    return `₹${Math.round(n).toLocaleString('en-IN')}`;
  }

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
    app.use(
      '/images/optimized',
      express.static(path.join(distDir, 'images/optimized'), { maxAge: '365d', immutable: true })
    );
    app.use(
      '/icons',
      express.static(path.join(distDir, 'icons'), { maxAge: '365d', immutable: true })
    );
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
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

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`VADIVASAL server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    await flushDb();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
