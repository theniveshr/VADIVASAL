import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import type {
  Address,
  CmsPageConfig,
  CmsPageKey,
  FaqCategory,
  Order,
  OrderStatus,
  ReturnRequestRecord,
  SafeUser,
  StoreSettings,
} from '@/types';
import { apiFetch, formatINR } from '@/services/api';
import { isValidEmail, normalizeIndianMobile } from '@/utils/validation';
import { scrollToFirstError } from '@/utils/scrollToError';
import SafeImage from '@/components/ui/SafeImage';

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
  | 'refund-policy'
  | 'not-found';

export interface FooterNavigationHandlers {
  onGoHome: () => void;
  onGoCatalog: (category: string) => void;
  onGoPage: (page: FooterRouteName) => void;
  onGoAccount: (tab?: 'profile' | 'orders' | 'returns' | 'support') => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

interface SharedLayoutProps extends FooterNavigationHandlers {
  breadcrumbLabel: string;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  lastUpdated?: string;
  seoTitle?: string;
  seoDescription?: string;
  children: React.ReactNode;
}

function updateSeoMeta(seoTitle: string, seoDescription?: string) {
  document.title = seoTitle;
  let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.appendChild(meta);
  }
  if (seoDescription) {
    meta.content = seoDescription;
  }
}

function FooterPageLayout({
  breadcrumbLabel,
  title,
  subtitle,
  eyebrow = 'VADIVASAL · KALAYARKOIL',
  lastUpdated,
  seoTitle,
  seoDescription,
  onGoHome,
  onGoPage,
  children,
}: SharedLayoutProps) {
  useEffect(() => {
    updateSeoMeta(seoTitle || `${title} · VADIVASAL`, seoDescription || subtitle);
  }, [seoTitle, seoDescription, title, subtitle]);

  return (
    <div className="bg-white text-[#1E293B]">
      {/* Page Header & Breadcrumb */}
      <div className="border-b border-[#E5E0D8] bg-[#FAF8F5]">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 md:px-10 md:py-14">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#888888]">
            <button type="button" onClick={onGoHome} className="hover:text-[#264B82]">
              Home
            </button>
            <span aria-hidden="true">→</span>
            <span className="font-semibold text-[#264B82]">{breadcrumbLabel}</span>
          </nav>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#888888]">{eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#264B82] sm:text-4xl md:text-5xl">
            {title}
          </h1>
          {subtitle && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#666666] sm:text-base">{subtitle}</p>}
          {lastUpdated && (
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-[#666666]">
              <Clock className="h-3.5 w-3.5 text-[#264B82]" />
              <span>Last Updated: {lastUpdated}</span>
            </p>
          )}
        </div>
      </div>

      {/* Main Editorial Content */}
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 md:px-10 md:py-14">{children}</div>

      {/* Consistent Bottom Support Strip & Back to Top */}
      <div className="border-t border-[#E5E0D8] bg-[#FAF8F5]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6 md:px-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Need Personal Assistance?</p>
            <p className="mt-1 text-sm text-[#666666]">
              Our Kalayarkoil store team is happy to help with sizing, orders, shipping, and returns.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onGoPage('contact')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#264B82] px-6 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#1E293B]"
            >
              <span>Contact Support</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E5E0D8] bg-white px-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82] hover:border-[#264B82]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>Back to Top</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 1. CONTACT US PAGE (/contact)                                              */
/* ========================================================================== */
function getUserPersonalPhone(user: SafeUser | null, settings: StoreSettings): string {
  if (!user) return '';
  const rawMobile = (user.mobile || '').trim();
  if (!rawMobile) return '';
  const digits = rawMobile.replace(/\D/g, '').slice(-10);
  const storeDigits = [
    ...(settings.phones || []),
    settings.whatsappNumber || '',
  ].map((p) => p.replace(/\D/g, '').slice(-10));
  if (user.role !== 'customer' && storeDigits.includes(digits)) {
    return '';
  }
  return rawMobile;
}

export function ContactPage({
  settings,
  user,
  ...nav
}: { settings: StoreSettings; user: SafeUser | null } & FooterNavigationHandlers) {
  const cms = settings.cmsPages?.contact;
  const primaryPhone = settings.phones[0] || '8428105104';
  const whatsappEnabled = settings.whatsappEnabled !== false && Boolean(settings.whatsappNumber?.trim());
  const whatsappClean = (settings.whatsappNumber || primaryPhone).replace(/\D/g, '').slice(-10);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(() => getUserPersonalPhone(user, settings));
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setName((prev) => prev || user.name || '');
    setEmail((prev) => prev || user.email || '');
    const personal = getUserPersonalPhone(user, settings);
    if (personal) {
      setPhone((prev) => prev || personal);
      return;
    }
    apiFetch<{ addresses: Address[] }>('/api/addresses')
      .then((res) => {
        const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
        if (def?.mobile) {
          setPhone((prev) => prev || def.mobile);
        }
      })
      .catch(() => {});
  }, [user, settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmittedId(null);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      window.setTimeout(() => scrollToFirstError(document.querySelector('main')), 40);
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      window.setTimeout(() => scrollToFirstError(document.querySelector('main')), 40);
      return;
    }
    const mobileNorm = normalizeIndianMobile(phone, '+91');
    if (!mobileNorm.valid) {
      setError('Please enter a valid 10-digit mobile number.');
      window.setTimeout(() => scrollToFirstError(document.querySelector('main')), 40);
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setError('Please include a clear subject and message (at least 10 characters).');
      window.setTimeout(() => scrollToFirstError(document.querySelector('main')), 40);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket: { id: string } }>('/api/contact/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: mobileNorm.formatted,
          orderNumber: orderNumber.trim() || undefined,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setSubmittedId(res.ticket.id);
      setOrderNumber('');
      setSubject('');
      setMessage('');
      nav.onToast('Enquiry sent! Our support team will review it shortly.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FooterPageLayout
      breadcrumbLabel="Contact Us"
      title={cms?.title || 'Contact Us'}
      subtitle={
        settings.contactIntro ||
        cms?.subtitle ||
        'Have a question about sizing, delivery, returns, or an existing order? Reach our Kalayarkoil support team directly.'
      }
      eyebrow="CUSTOMER SERVICE"
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Direct Contact Channels */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#264B82]">Direct Store Desk</p>
            <div className="mt-5 space-y-5 text-sm">
              <div className="flex items-start gap-3.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#264B82]" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#888888]">Customer Support Phone</p>
                  <div className="mt-1 flex flex-wrap gap-3">
                    {(settings.phones.length > 0 ? settings.phones : ['8428105104']).map((num) => (
                      <a
                        key={num}
                        href={`tel:${num}`}
                        className="font-mono text-base font-bold text-[#264B82] underline underline-offset-4 hover:text-[#1E293B]"
                      >
                        {num}
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#264B82]" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#888888]">Email Support</p>
                  {settings.email ? (
                    <a
                      href={`mailto:${settings.email}`}
                      className="mt-1 inline-block font-medium text-[#264B82] underline underline-offset-4 hover:text-[#1E293B]"
                    >
                      {settings.email}
                    </a>
                  ) : (
                    <p className="mt-1 text-xs text-[#666666]">
                      Submit the enquiry form on this page or call us directly for priority support.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#264B82]" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#888888]">Customer Support Hours</p>
                  <p className="mt-1 font-medium text-[#1E293B]">
                    {settings.workingDaysNote || settings.openingHours}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#264B82]" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#888888]">Showroom Location</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#1E293B]">
                    {settings.address || settings.town}
                  </p>
                </div>
              </div>
            </div>

            {whatsappEnabled && whatsappClean.length === 10 && (
              <a
                href={`https://wa.me/91${whatsappClean}?text=${encodeURIComponent(
                  'Hello VADIVASAL Support, I need assistance regarding...'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#264B82] bg-white px-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82] transition-colors hover:bg-[#264B82] hover:text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Chat on WhatsApp ({whatsappClean})</span>
              </a>
            )}
          </div>
        </div>

        {/* Contact Enquiry Form */}
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6 sm:p-8 lg:col-span-7">
          <h2 className="font-display text-2xl font-bold text-[#264B82]">Send Us an Enquiry</h2>
          <p className="mt-1 text-sm text-[#666666]">
            Enquiries are logged directly with our Kalayarkoil support desk for tracking and reply.
          </p>

          {error && (
            <div data-error-alert="true" role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}
          {submittedId && (
            <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Thank you — your enquiry (Ref: <span className="font-mono font-semibold">{submittedId}</span>) has been saved. Our store team will respond promptly.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter your 10-digit mobile number"
                  className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Order ID (Optional)</label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="e.g. VDV-2026-1001"
                  className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Sizing question, order modification, return help..."
                className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Message *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share details so we can help quickly..."
                className="mt-1.5 w-full rounded-lg border border-[#E5E0D8] p-3.5 text-sm outline-none focus:border-[#264B82]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#171717] px-6 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#264B82] disabled:opacity-60 sm:w-auto"
            >
              {submitting ? 'Submitting...' : 'Submit Enquiry'}
            </button>
          </form>
        </div>
      </div>
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 2. SHIPPING INFORMATION PAGE (/shipping)                                   */
/* ========================================================================== */
export function ShippingPage({ settings, ...nav }: { settings: StoreSettings } & FooterNavigationHandlers) {
  const cms = settings.cmsPages?.shipping;
  const sc = settings.shippingConfig;
  const [pinInput, setPinInput] = useState('');
  const [pinResult, setPinResult] = useState<{ serviceable: boolean; message: string } | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const checkPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinInput.trim())) {
      setPinResult({ serviceable: false, message: 'Please enter a valid 6-digit Indian PIN code.' });
      return;
    }
    setCheckingPin(true);
    try {
      const res = await apiFetch<{ serviceable: boolean; message: string }>('/api/pincode/check', {
        method: 'POST',
        body: JSON.stringify({ pincode: pinInput.trim() }),
      });
      setPinResult(res);
    } catch (err) {
      setPinResult({ serviceable: false, message: err instanceof Error ? err.message : 'Unable to verify PIN code.' });
    } finally {
      setCheckingPin(false);
    }
  };

  const timelineSteps = [
    { label: 'Order Placed', detail: 'Order & payment preferences recorded cleanly in our system.' },
    { label: 'Order Confirmed', detail: 'Stock reserved and campaign eligibility (if used) verified.' },
    { label: 'Packed & Dispatched', detail: 'Garments/footwear inspected, tagged, and sealed for transit.' },
    { label: 'Shipped', detail: 'Handed over to courier or local Kalayarkoil dispatch team.' },
    { label: 'Out for Delivery', detail: 'Delivery executive on route to your saved shipping address.' },
    { label: 'Delivered', detail: 'Handed over safely at your doorstep.' },
  ];

  return (
    <FooterPageLayout
      breadcrumbLabel="Shipping Information"
      title={cms?.title || 'Shipping Information'}
      subtitle={cms?.subtitle || settings.shippingPolicyText}
      eyebrow="DELIVERY & DISPATCH"
      lastUpdated={cms?.lastUpdated}
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      {/* Key Shipping Charges Table */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6">
          <Truck className="h-5 w-5 text-[#264B82]" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#888888]">Local Kalayarkoil Delivery</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#264B82]">{formatINR(settings.localDeliveryCharge)}</p>
          <p className="mt-2 text-sm text-[#666666]">{settings.estimatedDeliveryLocal}</p>
        </div>

        <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6">
          <PackageCheck className="h-5 w-5 text-[#264B82]" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#888888]">Standard Shipping</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#264B82]">{formatINR(settings.standardShippingCharge)}</p>
          <p className="mt-2 text-sm text-[#666666]">{settings.estimatedDeliveryStandard}</p>
        </div>

        <div className="rounded-xl border border-[#264B82] bg-white p-6">
          <CheckCircle2 className="h-5 w-5 text-[#264B82]" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Complimentary Shipping</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#264B82]">FREE OVER {formatINR(settings.freeShippingThreshold)}</p>
          <p className="mt-2 text-sm text-[#666666]">Automatically applied at bag &amp; checkout on qualifying totals.</p>
        </div>
      </div>

      {/* Live PIN Serviceability Checker */}
      <div className="mt-10 rounded-xl border border-[#E5E0D8] bg-white p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold text-[#264B82]">Check PIN Code Delivery Availability</h2>
        <p className="mt-1 text-sm text-[#666666]">
          Currently configured PIN codes include: <span className="font-mono text-[#1E293B]">{settings.serviceablePincodes.join(', ')}</span>
        </p>
        <form onSubmit={checkPincode} className="mt-4 flex flex-wrap gap-3">
          <input
            type="text"
            maxLength={6}
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Enter 6-digit PIN (e.g. 630551)"
            className="h-12 w-full rounded-lg border border-[#E5E0D8] px-4 text-sm outline-none focus:border-[#264B82] sm:max-w-xs"
          />
          <button
            type="submit"
            disabled={checkingPin}
            className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#264B82] px-6 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B]"
          >
            {checkingPin ? 'Checking...' : 'Check PIN'}
          </button>
        </form>
        {pinResult && (
          <p className={`mt-3 text-sm font-medium ${pinResult.serviceable ? 'text-emerald-700' : 'text-amber-700'}`}>
            {pinResult.message}
          </p>
        )}
      </div>

      {/* Delivery Timeline */}
      <div className="mt-10">
        <h2 className="font-display text-2xl font-bold text-[#264B82]">Order Delivery Timeline</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {timelineSteps.map((step, idx) => (
            <div key={step.label} className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-5">
              <span className="font-mono text-xs font-bold text-[#264B82]">0{idx + 1}</span>
              <h3 className="mt-1 font-semibold text-[#1E293B]">{step.label}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#666666]">{step.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Shipping Policies (Admin Configurable) */}
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Available Delivery Locations</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#666666]">{sc?.availableLocations || settings.shippingPolicyText}</p>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Order Processing Time</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#666666]">{sc?.orderProcessingTime}</p>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Express Delivery &amp; Store Pickup</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#666666]">
            {sc?.expressAvailable
              ? `Express delivery is available (${formatINR(sc.expressCharge)}) — ${sc.estimatedDeliveryExpress}. `
              : 'Express courier is not currently enabled. '}
            {settings.pickupEnabled ? 'Complimentary in-store pickup is available at our Kalayarkoil showroom.' : ''}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Shipping Restrictions</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#666666]">{sc?.restrictions}</p>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Changing Delivery Address</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#666666]">{sc?.addressChangePolicy}</p>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Delayed or Lost Shipments</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#666666]">{sc?.delayedShipmentInfo}</p>
        </div>
      </div>
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 3. RETURNS & RETURN REQUEST PAGE (/returns)                                */
/* ========================================================================== */
export function ReturnsPage({
  settings,
  user,
  ...nav
}: { settings: StoreSettings; user: SafeUser | null } & FooterNavigationHandlers) {
  const cms = settings.cmsPages?.returns;
  const rc = settings.returnsConfig;
  const formRef = useRef<HTMLDivElement | null>(null);

  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState(user?.email || user?.mobile || '');
  const [lookedUpOrder, setLookedUpOrder] = useState<{
    orderNumber: string;
    orderStatus: string;
    items: Order['items'];
  } | null>(null);
  const [orderReturns, setOrderReturns] = useState<ReturnRequestRecord[]>([]);
  const [lookingUp, setLookingUp] = useState(false);

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [requestType, setRequestType] = useState<'return' | 'exchange'>('return');
  const [reason, setReason] = useState('Size / Fit mismatch');
  const [details, setDetails] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successReturn, setSuccessReturn] = useState<ReturnRequestRecord | null>(null);
  const [myReturns, setMyReturns] = useState<ReturnRequestRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ returns: ReturnRequestRecord[] }>('/api/returns/my')
      .then((res) => setMyReturns(res.returns))
      .catch(() => {});
  }, [user]);

  const handleLookupOrder = async () => {
    setError('');
    if (!orderNumber.trim() || !contact.trim()) {
      setError('Enter both Order ID and registered email/mobile number to verify.');
      return;
    }
    setLookingUp(true);
    try {
      const res = await apiFetch<{
        order: { orderNumber: string; orderStatus: string; items: Order['items'] };
        returns: ReturnRequestRecord[];
      }>('/api/returns/lookup', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: orderNumber.trim(), contact: contact.trim() }),
      });
      setLookedUpOrder(res.order);
      setOrderReturns(res.returns);
      if (res.order.items[0]) {
        setProductId(res.order.items[0].productId);
      }
    } catch (err) {
      setLookedUpOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to find order.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - images.length);
    for (const file of files) {
      if (file.size > 1_200_000) {
        nav.onToast(`${file.name} exceeds 1.2 MB limit.`, 'error');
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImages((prev) => [...prev.slice(0, 2), reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessReturn(null);
    if (!orderNumber.trim() || !contact.trim()) {
      setError('Order ID and registered email or mobile number are required.');
      window.setTimeout(() => scrollToFirstError(document.querySelector('main')), 40);
      return;
    }
    setSubmitting(true);
    try {
      const matchedItem = lookedUpOrder?.items.find((it) => it.productId === productId);
      const res = await apiFetch<{ returnRequest: ReturnRequestRecord }>('/api/returns/request', {
        method: 'POST',
        body: JSON.stringify({
          orderNumber: orderNumber.trim(),
          contact: contact.trim(),
          productId: matchedItem?.productId || undefined,
          productName: matchedItem?.name || undefined,
          quantity,
          requestType,
          reason,
          details: details.trim() || undefined,
          images,
        }),
      });
      setSuccessReturn(res.returnRequest);
      setDetails('');
      setImages([]);
      setOrderReturns((prev) => [res.returnRequest, ...prev]);
      if (user) {
        setMyReturns((prev) => [res.returnRequest, ...prev]);
      }
      nav.onToast('Return request submitted successfully.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit return request.');
    } finally {
      setSubmitting(false);
    }
  };

  const policyCards = [
    { heading: `Return Window (${settings.returnPolicyDays} Days)`, body: settings.returnPolicyText },
    { heading: 'Eligible Products', body: rc?.eligibleProductsNote || '' },
    { heading: 'Non-Returnable Products', body: rc?.nonReturnableProductsNote || '' },
    { heading: 'Conditions for Acceptance', body: rc?.conditionsNote || '' },
    { heading: 'How to Initiate a Return', body: rc?.howToInitiateNote || '' },
    { heading: 'Return Pickup Process', body: rc?.pickupProcessNote || '' },
    { heading: 'Quality Inspection', body: rc?.inspectionNote || '' },
    { heading: 'Refund & Exchange Procedure', body: rc?.refundExchangeProcedure || '' },
    { heading: 'Damaged or Incorrect Items', body: rc?.damagedItemsNote || '' },
    { heading: 'Return Shipping Charges', body: rc?.returnShippingChargeNote || '' },
  ].filter((c) => c.body);

  return (
    <FooterPageLayout
      breadcrumbLabel="Returns"
      title={cms?.title || 'Returns & Exchanges'}
      subtitle={cms?.subtitle || settings.returnPolicyText}
      eyebrow="CUSTOMER SERVICE"
      lastUpdated={cms?.lastUpdated}
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">
            {settings.returnPolicyDays}-Day Return &amp; Exchange Window
          </p>
          <p className="mt-1 text-sm text-[#666666]">
            Keep original tags &amp; packaging intact. Request a pickup online or check your status below.
          </p>
        </div>
        <button
          type="button"
          onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#264B82] px-6 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Request a Return</span>
        </button>
      </div>

      {/* Policy Details Grid */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {policyCards.map((card) => (
          <div key={card.heading} className="rounded-xl border border-[#E5E0D8] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">{card.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#666666]">{card.body}</p>
          </div>
        ))}
      </div>

      {/* Return Request Form */}
      <div ref={formRef} className="mt-12 rounded-xl border border-[#E5E0D8] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#264B82]">Submit a Return / Exchange Request</h2>
            <p className="mt-1 text-sm text-[#666666]">
              Verify your Order ID and registered email or mobile number first to select items cleanly.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => nav.onGoAccount('returns')}
              className="text-xs font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-4"
            >
              View All in My Account
            </button>
          )}
        </div>

        {error && (
          <div data-error-alert="true" role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {successReturn && (
          <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Return request <span className="font-mono font-semibold">{successReturn.id}</span> submitted for{' '}
            <span className="font-mono font-semibold">{successReturn.orderNumber}</span>. Status:{' '}
            <strong>{successReturn.approvalStatus || 'Pending'} Review</strong> · Pickup: <strong>{successReturn.pickupStatus}</strong>.
          </div>
        )}

        <form onSubmit={handleSubmitReturn} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Order ID *</label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. VDV-2026-1001"
                className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">
                Registered Email or Phone *
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Email or 10-digit mobile"
                className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] px-3.5 text-sm outline-none focus:border-[#264B82]"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="button"
                disabled={lookingUp}
                onClick={() => void handleLookupOrder()}
                className="h-12 w-full rounded-lg border border-[#264B82] bg-[#FAF8F5] text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-[#264B82] hover:text-white"
              >
                {lookingUp ? 'Checking...' : 'Load Items'}
              </button>
            </div>
          </div>

          {lookedUpOrder && (
            <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 text-sm">
              <p className="font-semibold text-[#264B82]">
                Verified Order: {lookedUpOrder.orderNumber} · Status: {lookedUpOrder.orderStatus}
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Select Product</label>
                  <select
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E5E0D8] bg-white px-3 text-sm outline-none"
                  >
                    {lookedUpOrder.items.map((it) => (
                      <option key={`${it.productId}-${it.variantId}`} value={it.productId}>
                        {it.name} ({it.size} · {it.color}) — Qty {it.quantity}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Return Quantity</label>
                  <input
                    type="number"
                    min={1}
                    max={lookedUpOrder.items.find((i) => i.productId === productId)?.quantity || 10}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E5E0D8] bg-white px-3 text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Request Type *</label>
              <div className="mt-1.5 flex gap-3">
                {(['return', 'exchange'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setRequestType(tp)}
                    className={`min-h-[44px] flex-1 rounded-lg border text-xs font-semibold uppercase tracking-wider ${
                      requestType === tp
                        ? 'border-[#264B82] bg-[#264B82] text-white'
                        : 'border-[#E5E0D8] bg-white text-[#666666]'
                    }`}
                  >
                    {tp === 'return' ? 'Return & Refund' : 'Exchange Size / Item'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Reason for Return *</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[#E5E0D8] bg-white px-3 text-sm outline-none focus:border-[#264B82]"
              >
                <option value="Size / Fit mismatch">Size / Fit mismatch</option>
                <option value="Damaged or defective product">Damaged or defective product</option>
                <option value="Wrong product or colour delivered">Wrong product or colour delivered</option>
                <option value="Quality not as expected">Quality not as expected</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">Description</label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain the issue or mention your preferred exchange size..."
              className="mt-1.5 w-full rounded-lg border border-[#E5E0D8] p-3.5 text-sm outline-none focus:border-[#264B82]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">
              Upload Product Images (Optional · max 3 images)
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {images.length < 3 && (
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#264B82] bg-[#FAF8F5] px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-white">
                  <Upload className="h-4 w-4" />
                  <span>Add Photo</span>
                  <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
                </label>
              )}
              {images.map((src, idx) => (
                <div key={idx} className="relative h-16 w-16 rounded-lg border border-[#E5E0D8]">
                  <img src={src} alt={`Return preview ${idx + 1}`} className="h-full w-full rounded-lg object-cover" />
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#171717] text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#171717] px-8 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#264B82] disabled:opacity-60 sm:w-auto"
          >
            {submitting ? 'Submitting...' : 'Submit Return Request'}
          </button>
        </form>
      </div>

      {/* Existing Return Statuses (looked-up or customer account) */}
      {(orderReturns.length > 0 || myReturns.length > 0) && (
        <div className="mt-10 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">Your Return Request Status</h3>
          <div className="mt-4 space-y-3">
            {(orderReturns.length > 0 ? orderReturns : myReturns).map((ret) => (
              <div key={ret.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E0D8] bg-white p-4 text-sm">
                <div>
                  <p className="font-mono font-semibold text-[#264B82]">
                    {ret.orderNumber} · {ret.requestType.toUpperCase()}
                  </p>
                  <p className="text-xs text-[#666666]">
                    {ret.productName ? `${ret.productName} · ` : ''}
                    {ret.reason}
                  </p>
                  {ret.adminNote && <p className="mt-1 text-xs text-[#264B82]">Staff Note: {ret.adminNote}</p>}
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold uppercase">
                  <span className="rounded-full border border-[#E5E0D8] px-2.5 py-1 text-[#264B82]">
                    Approval: {ret.approvalStatus || 'Pending'}
                  </span>
                  <span className="rounded-full border border-[#E5E0D8] px-2.5 py-1 text-[#1E293B]">
                    Pickup: {ret.pickupStatus}
                  </span>
                  <span className="rounded-full border border-[#E5E0D8] px-2.5 py-1 text-[#666666]">
                    Refund: {ret.refundStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 4. ORDER TRACKING PAGE (/track-order)                                      */
/* ========================================================================== */
interface TrackingData {
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  deliveryMethod: string;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  estimatedDelivery: string | null;
  subtotal: number;
  discountAmount: number;
  shippingCharge: number;
  totalAmount: number;
  items: Array<{
    name: string;
    brand: string;
    image: string;
    size: string;
    color: string;
    quantity: number;
    lineTotal: number;
  }>;
  shippingSummary: {
    fullName: string;
    area: string;
    city: string;
    district?: string;
    state: string;
    pincode: string;
  };
  statusHistory: Array<{ status: OrderStatus; note: string; timestamp: string }>;
  returnRequest: ReturnRequestRecord | null;
}

const STANDARD_TRACK_MILESTONES: Array<{ status: OrderStatus; label: string }> = [
  { status: 'Confirmed', label: 'Order Placed / Confirmed' },
  { status: 'Processing', label: 'Processing' },
  { status: 'Packed', label: 'Packed' },
  { status: 'Shipped', label: 'Shipped' },
  { status: 'Out for Delivery', label: 'Out for Delivery' },
  { status: 'Delivered', label: 'Delivered' },
];

export function TrackOrderPage({
  settings,
  user,
  ...nav
}: { settings: StoreSettings; user: SafeUser | null } & FooterNavigationHandlers) {
  const cms = settings.cmsPages?.['track-order'];
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState(user?.email || user?.mobile || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracking, setTracking] = useState<TrackingData | null>(null);
  const [myOrders, setMyOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => setMyOrders(res.orders.slice(0, 5)))
      .catch(() => {});
  }, [user]);

  const runTrack = async (ordNo: string, ctc: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ tracking: TrackingData }>('/api/orders/track', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: ordNo.trim(), contact: ctc.trim() }),
      });
      setTracking(res.tracking);
    } catch (err) {
      if (user) {
        try {
          const fallback = await apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(ordNo.trim())}`);
          const ord = fallback.order;
          setTracking({
            orderNumber: ord.orderNumber,
            createdAt: ord.createdAt,
            updatedAt: ord.updatedAt,
            orderStatus: ord.orderStatus,
            paymentStatus: ord.paymentStatus,
            paymentMethod: ord.paymentMethod,
            deliveryMethod: ord.deliveryMethod,
            courierName: ord.courierName || null,
            trackingNumber: ord.trackingNumber || null,
            trackingUrl: null,
            estimatedDelivery: ord.estimatedDelivery || null,
            subtotal: ord.subtotal,
            discountAmount: ord.discountAmount,
            shippingCharge: ord.shippingCharge,
            totalAmount: ord.totalAmount,
            items: ord.items.map((it) => ({
              name: it.name,
              brand: it.brand,
              image: it.image,
              size: it.size,
              color: it.color,
              quantity: it.quantity,
              lineTotal: it.lineTotal,
            })),
            shippingSummary: {
              fullName: ord.shippingAddress.fullName,
              area: ord.shippingAddress.area,
              city: ord.shippingAddress.city,
              district: ord.shippingAddress.district,
              state: ord.shippingAddress.state,
              pincode: ord.shippingAddress.pincode,
            },
            statusHistory: ord.statusHistory,
            returnRequest: null,
          });
          return;
        } catch {
          // fall through to primary error
        }
      }
      setTracking(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
      window.setTimeout(() => scrollToFirstError(document.querySelector('main')), 40);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runTrack(orderNumber, contact);
  };

  const completedStatuses = new Set(tracking?.statusHistory.map((h) => h.status) || []);
  const currentMilestoneIdx = tracking
    ? STANDARD_TRACK_MILESTONES.findIndex((m) => m.status === tracking.orderStatus)
    : -1;

  return (
    <FooterPageLayout
      breadcrumbLabel="Order Tracking"
      title={cms?.title || 'Order Tracking'}
      subtitle={cms?.subtitle || 'Track real-time order, payment, and courier milestones using your Order ID.'}
      eyebrow="CUSTOMER SERVICE"
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">
              Order ID / Order Number *
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. VDV-2026-1001"
              className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#264B82]">
              Registered Email or Phone Number *
            </label>
            <input
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email or 10-digit mobile"
              className="mt-1.5 h-12 w-full rounded-lg border border-[#E5E0D8] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#171717] px-4 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#264B82] disabled:opacity-60"
            >
              {loading ? 'Searching...' : 'Track Order'}
            </button>
          </div>
        </form>

        {user && myOrders.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E5E0D8] pt-4 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[#888888]">Your Recent Orders:</span>
            {myOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setOrderNumber(o.orderNumber);
                  const c = user.email || user.mobile;
                  setContact(c);
                  void runTrack(o.orderNumber, c);
                }}
                className="rounded-lg border border-[#E5E0D8] bg-white px-3 py-1.5 font-mono text-[#264B82] hover:border-[#264B82]"
              >
                {o.orderNumber} · {o.orderStatus}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div data-error-alert="true" role="alert" className="mt-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {tracking && (
        <div className="mt-8 space-y-6">
          {/* Summary KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#888888]">Current Status</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#264B82]">{tracking.orderStatus}</p>
              <p className="mt-1 text-xs text-[#666666]">
                Placed: {new Date(tracking.createdAt).toLocaleDateString('en-IN')}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#888888]">Payment</p>
              <p className="mt-1 font-semibold uppercase text-[#1E293B]">{tracking.paymentStatus}</p>
              <p className="mt-1 text-xs text-[#666666]">
                {tracking.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment Mode'} ·{' '}
                {formatINR(tracking.totalAmount)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#888888]">Courier &amp; Tracking ID</p>
              {tracking.courierName || tracking.trackingNumber ? (
                <>
                  <p className="mt-1 font-semibold text-[#1E293B]">{tracking.courierName || 'Assigned Courier'}</p>
                  <p className="mt-1 font-mono text-xs text-[#264B82]">{tracking.trackingNumber || 'Pending AWB'}</p>
                  {tracking.trackingUrl && (
                    <a
                      href={tracking.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#264B82] underline"
                    >
                      <span>Courier Link</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </>
              ) : (
                <p className="mt-1 text-xs text-[#666666]">
                  Courier partner &amp; tracking ID will appear here once dispatched by store staff.
                </p>
              )}
            </div>
            <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#888888]">Estimated Delivery</p>
              <p className="mt-1 font-semibold text-[#1E293B]">
                {tracking.estimatedDelivery ||
                  (tracking.deliveryMethod === 'local'
                    ? settings.estimatedDeliveryLocal
                    : settings.estimatedDeliveryStandard)}
              </p>
              <p className="mt-1 text-xs text-[#666666]">
                {tracking.shippingSummary.city}, {tracking.shippingSummary.state} – {tracking.shippingSummary.pincode}
              </p>
            </div>
          </div>

          {/* Standard Milestone Progress */}
          <div className="rounded-xl border border-[#E5E0D8] bg-white p-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">Shipment Milestones</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {STANDARD_TRACK_MILESTONES.map((m, idx) => {
                const done =
                  completedStatuses.has(m.status) ||
                  (currentMilestoneIdx >= 0 && idx <= currentMilestoneIdx) ||
                  (tracking.orderStatus === 'Pending Payment' && idx === 0 && false);
                return (
                  <div
                    key={m.status}
                    className={`rounded-lg border p-3 text-xs ${
                      done ? 'border-[#264B82] bg-[#264B82]/5 text-[#264B82]' : 'border-[#E5E0D8] text-[#888888]'
                    }`}
                  >
                    <div className="font-mono text-[10px] font-bold">0{idx + 1}</div>
                    <div className="mt-1 font-semibold">{m.label}</div>
                  </div>
                );
              })}
            </div>

            {/* Verified Event Log */}
            <div className="mt-6 border-t border-[#E5E0D8] pt-5">
              <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#888888]">Verified Timeline History</h4>
              <ul className="mt-3 space-y-2.5 text-sm">
                {[...tracking.statusHistory].reverse().map((h, i) => (
                  <li key={`${h.timestamp}-${i}`} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2EFEA] pb-2">
                    <div>
                      <span className="font-semibold text-[#264B82]">{h.status}</span>
                      <span className="mx-2 text-[#888888]">·</span>
                      <span className="text-[#666666]">{h.note}</span>
                    </div>
                    <span className="font-mono text-xs text-[#888888]">
                      {new Date(h.timestamp).toLocaleString('en-IN')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Items + Delivery Destination */}
          <div className="grid gap-6 md:grid-cols-12">
            <div className="rounded-xl border border-[#E5E0D8] bg-white p-6 md:col-span-8">
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">Ordered Items</h3>
              <div className="mt-4 divide-y divide-[#F2EFEA]">
                {tracking.items.map((it, idx) => (
                  <div key={idx} className="flex items-center gap-4 py-3 text-sm">
                    <SafeImage src={it.image} alt={it.name} className="h-16 w-12 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#1E293B]">{it.name}</p>
                      <p className="text-xs text-[#888888]">
                        {it.brand} · Size {it.size} · {it.color} · Qty {it.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-[#264B82]">{formatINR(it.lineTotal)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 md:col-span-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">Shipping Destination</h3>
              <p className="mt-3 font-semibold text-[#1E293B]">{tracking.shippingSummary.fullName}</p>
              <p className="mt-1 text-sm leading-relaxed text-[#666666]">
                {tracking.shippingSummary.area}
                <br />
                {tracking.shippingSummary.city}
                {tracking.shippingSummary.district ? `, ${tracking.shippingSummary.district}` : ''}
                <br />
                {tracking.shippingSummary.state} – {tracking.shippingSummary.pincode}
              </p>
              {tracking.returnRequest && (
                <div className="mt-4 border-t border-[#E5E0D8] pt-3 text-xs text-[#264B82]">
                  Return Status: <strong>{tracking.returnRequest.approvalStatus || 'Pending'}</strong> (Pickup:{' '}
                  {tracking.returnRequest.pickupStatus})
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 5. FAQS PAGE (/faqs)                                                       */
/* ========================================================================== */
const CANONICAL_FAQ_CATEGORIES = [
  'Orders & Purchases',
  'Payments',
  'Shipping & Delivery',
  'Returns & Refunds',
  'Products & Sizing',
  'Account & Security',
  'Contact & Support',
] as const;

type CanonicalFaqTab = 'All Questions' | (typeof CANONICAL_FAQ_CATEGORIES)[number];

function normalizeFaqCategory(cat: FaqCategory): (typeof CANONICAL_FAQ_CATEGORIES)[number] {
  if (cat === 'Orders' || cat === 'Offers' || cat === 'Orders & Purchases') return 'Orders & Purchases';
  if (cat === 'Payments') return 'Payments';
  if (cat === 'Shipping' || cat === 'Shipping & Delivery') return 'Shipping & Delivery';
  if (cat === 'Returns' || cat === 'Refunds' || cat === 'Returns & Refunds') return 'Returns & Refunds';
  if (cat === 'Products' || cat === 'Products & Sizing') return 'Products & Sizing';
  if (cat === 'Account' || cat === 'Account & Security') return 'Account & Security';
  return 'Contact & Support';
}

function resolveFaqText(raw: string, settings: StoreSettings): string {
  const phonesStr = settings.phones.length > 0 ? settings.phones.join(' / ') : '8428105104';
  const codSummary = settings.codEnabled
    ? 'Cash on Delivery (COD) is available for serviceable PIN codes during checkout, subject to store terms.'
    : 'Cash on Delivery is not currently active in store settings; please complete checkout via Online Payment Mode.';
  const emailInfo = settings.email?.trim()
    ? `You can also email our support desk at ${settings.email.trim()}.`
    : 'Please use the enquiry form on Contact Us or call us directly for support.';
  const igHandle = settings.socialLinks?.instagramHandle || settings.instagramHandle || 'VAADIVASAL GROUPS';
  const igUrlRaw = (settings.socialLinks?.instagramUrl || settings.instagramUrl || '').trim();
  const igUrlNote =
    igUrlRaw.startsWith('http://') || igUrlRaw.startsWith('https://')
      ? igUrlRaw
      : 'view profile info on /instagram';

  return raw
    .replace(/\{phones\}/g, phonesStr)
    .replace(/\{freeShippingThreshold\}/g, String(settings.freeShippingThreshold))
    .replace(/\{standardShippingCharge\}/g, String(settings.standardShippingCharge))
    .replace(/\{localDeliveryCharge\}/g, String(settings.localDeliveryCharge))
    .replace(/\{estimatedDeliveryLocal\}/g, settings.estimatedDeliveryLocal)
    .replace(/\{estimatedDeliveryStandard\}/g, settings.estimatedDeliveryStandard)
    .replace(/\{returnPolicyDays\}/g, String(settings.returnPolicyDays))
    .replace(/\{returnPolicyText\}/g, settings.returnPolicyText)
    .replace(/\{codSummary\}/g, codSummary)
    .replace(/\{availableLocations\}/g, settings.shippingConfig?.availableLocations || settings.shippingPolicyText)
    .replace(
      /\{delayedShipmentInfo\}/g,
      settings.shippingConfig?.delayedShipmentInfo ||
        `Contact Customer Support on ${phonesStr} with your Order ID if delivery takes longer than estimated.`
    )
    .replace(
      /\{addressChangePolicy\}/g,
      settings.shippingConfig?.addressChangePolicy ||
        `Delivery address updates must be requested through Customer Support (${phonesStr}) before dispatch.`
    )
    .replace(/\{openingHours\}/g, settings.workingDaysNote || settings.openingHours)
    .replace(/\{emailInfo\}/g, emailInfo)
    .replace(/\{instagramHandle\}/g, igHandle)
    .replace(/\{instagramUrlNote\}/g, igUrlNote);
}

export function FaqsPage({ settings, ...nav }: { settings: StoreSettings } & FooterNavigationHandlers) {
  const cms = settings.cmsPages?.faqs;
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<CanonicalFaqTab>('All Questions');
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const [singleOpenMode, setSingleOpenMode] = useState(false);

  const normalizedFaqs = useMemo(() => {
    return (settings.faqs || [])
      .filter((f) => f.published)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((item) => ({
        ...item,
        canonicalCategory: normalizeFaqCategory(item.category),
        resolvedAnswer: resolveFaqText(item.answer, settings),
      }));
  }, [settings]);

  const faqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return normalizedFaqs
      .filter((f) => (activeCategory === 'All Questions' ? true : f.canonicalCategory === activeCategory))
      .filter((f) => {
        if (!q) return true;
        return (
          f.question.toLowerCase().includes(q) ||
          f.resolvedAnswer.toLowerCase().includes(q) ||
          f.canonicalCategory.toLowerCase().includes(q)
        );
      });
  }, [normalizedFaqs, activeCategory, search]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(singleOpenMode ? [] : prev);
      if (prev.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleShowAll = () => {
    setSingleOpenMode(false);
    setOpenIds(new Set(faqs.map((f) => f.id)));
  };

  const handleHideAll = () => {
    setOpenIds(new Set());
  };

  const allVisibleOpen = faqs.length > 0 && faqs.every((f) => openIds.has(f.id));
  const primaryPhone = settings.phones[0] || '8428105104';
  const igHandle = settings.socialLinks?.instagramHandle || settings.instagramHandle || 'VAADIVASAL GROUPS';
  const igUrl = (settings.socialLinks?.instagramUrl || settings.instagramUrl || '').trim();
  const hasRealIgUrl = igUrl.startsWith('http://') || igUrl.startsWith('https://');

  return (
    <FooterPageLayout
      breadcrumbLabel="FAQs"
      title="Frequently Asked Questions"
      subtitle="Find quick answers to your questions about shopping, orders, payments and more."
      eyebrow="VADIVASAL CUSTOMER SUPPORT"
      lastUpdated={cms?.lastUpdated}
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      {/* Search + Category Filter Tabs */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full max-w-xl flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for a question..."
              aria-label="Search for a question"
              className="h-12 w-full rounded-lg border border-[#E5E0D8] bg-white pl-10 pr-10 text-sm outline-none transition-colors focus:border-[#264B82]"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear FAQ search"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#888888] hover:text-[#264B82]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShowAll}
              disabled={faqs.length === 0 || allVisibleOpen}
              className="min-h-[40px] rounded-lg border border-[#264B82] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] transition-colors hover:bg-[#264B82] hover:text-white disabled:opacity-45"
            >
              Show All
            </button>
            <button
              type="button"
              onClick={handleHideAll}
              disabled={openIds.size === 0}
              className="min-h-[40px] rounded-lg border border-[#E5E0D8] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#1E293B] transition-colors hover:border-[#264B82] disabled:opacity-45"
            >
              Hide All
            </button>
            <label className="ml-1 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] px-3 text-xs font-medium text-[#666666]">
              <input
                type="checkbox"
                checked={singleOpenMode}
                onChange={(e) => {
                  setSingleOpenMode(e.target.checked);
                  if (e.target.checked && openIds.size > 1) {
                    const first = Array.from(openIds)[0];
                    setOpenIds(first ? new Set([first]) : new Set());
                  }
                }}
                className="accent-[#264B82]"
              />
              <span>One at a time</span>
            </label>
          </div>
        </div>

        <div role="tablist" aria-label="FAQ categories" className="flex flex-wrap gap-2">
          {(['All Questions', ...CANONICAL_FAQ_CATEGORIES] as const).map((cat) => {
            const count =
              cat === 'All Questions'
                ? normalizedFaqs.length
                : normalizedFaqs.filter((f) => f.canonicalCategory === cat).length;
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                  active
                    ? 'border-[#264B82] bg-[#264B82] text-white'
                    : 'border-[#E5E0D8] bg-white text-[#666666] hover:border-[#264B82] hover:text-[#264B82]'
                }`}
              >
                <span>{cat}</span>
                <span className={`ml-1.5 text-[10px] ${active ? 'text-white/80' : 'text-[#999999]'}`}>({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable / Collapsible Dropdown Questions */}
      <div className="mt-8 divide-y divide-[#E5E0D8] border-y border-[#E5E0D8]">
        {faqs.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#666666]">
            No questions matched &ldquo;{search}&rdquo;.{' '}
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveCategory('All Questions');
              }}
              className="font-semibold text-[#264B82] underline underline-offset-4"
            >
              Reset filters
            </button>{' '}
            or{' '}
            <button
              type="button"
              onClick={() => nav.onGoPage('contact')}
              className="font-semibold text-[#264B82] underline underline-offset-4"
            >
              contact support
            </button>
            .
          </div>
        ) : (
          faqs.map((item) => {
            const expanded = openIds.has(item.id);
            const panelId = `faq-answer-${item.id}`;
            return (
              <div key={item.id} className="transition-colors hover:bg-[#FAF8F5]/60">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => toggleItem(item.id)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-4 px-2 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#264B82]"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#888888]">
                      {item.canonicalCategory}
                    </span>
                    <h2 className="mt-1 text-base font-semibold text-[#1E293B] sm:text-lg">{item.question}</h2>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      expanded
                        ? 'border-[#264B82] bg-[#264B82] text-white'
                        : 'border-[#E5E0D8] bg-white text-[#264B82]'
                    }`}
                  >
                    {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      id={panelId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="max-w-3xl px-2 pb-5 pt-0.5 text-sm leading-relaxed text-[#555555] sm:text-[15px]">
                        {item.resolvedAnswer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>

      {/* Dedicated Bottom Support Section */}
      <div className="mt-12 rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 sm:p-8">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="font-display text-2xl font-bold text-[#264B82] sm:text-3xl">Still have questions?</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#666666]">
              Our customer support team is here to help you with sizing, orders, returns, and opening campaigns.
            </p>
            <div className="mt-4 space-y-1.5 text-xs text-[#666666]">
              <p>
                <strong className="uppercase tracking-wider text-[#264B82]">Support Hours:</strong>{' '}
                {settings.workingDaysNote || settings.openingHours}
              </p>
              <p>
                <strong className="uppercase tracking-wider text-[#264B82]">Email:</strong>{' '}
                {settings.email?.trim() ? (
                  <a href={`mailto:${settings.email.trim()}`} className="text-[#264B82] underline underline-offset-4">
                    {settings.email.trim()}
                  </a>
                ) : (
                  <span>Submit an enquiry directly on our Contact Us page.</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 lg:col-span-6 lg:justify-end">
            <a
              href={`tel:${primaryPhone}`}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#264B82] bg-white px-5 font-mono text-sm font-bold text-[#264B82] transition-colors hover:bg-[#264B82] hover:text-white"
            >
              <Phone className="h-4 w-4" />
              <span>{primaryPhone}</span>
            </a>

            {hasRealIgUrl ? (
              <a
                href={igUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E5E0D8] bg-white px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1E293B] hover:border-[#264B82] hover:text-[#264B82]"
              >
                <Instagram className="h-4 w-4 text-[#264B82]" />
                <span>@{igHandle}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => nav.onGoPage('instagram')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E5E0D8] bg-white px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1E293B] hover:border-[#264B82] hover:text-[#264B82]"
              >
                <Instagram className="h-4 w-4 text-[#264B82]" />
                <span>@{igHandle}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => nav.onGoPage('contact')}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#171717] px-6 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#264B82]"
            >
              <span>Message Support</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 6. OUR STORY PAGE (/about)                                                 */
/* ========================================================================== */
export function AboutStoryPage({ settings, ...nav }: { settings: StoreSettings } & FooterNavigationHandlers) {
  const cms = settings.cmsPages?.about;
  const about = settings.aboutDetails;

  return (
    <FooterPageLayout
      breadcrumbLabel="Our Story"
      title={cms?.title || 'Our Story'}
      subtitle={cms?.subtitle || about?.intro}
      eyebrow={`ABOUT ${settings.storeName}`}
      lastUpdated={cms?.lastUpdated}
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      {/* Hero Campaign Visual + Introduction */}
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="aspect-[4/5] overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] md:rounded-2xl">
            <SafeImage
              src="/src/assets/images/hero_menswear_editorial_1798215826790.jpg"
              alt="VADIVASAL menswear campaign"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
        <div className="space-y-6 lg:col-span-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">What is {settings.storeName}?</p>
            <p className="mt-2 text-base leading-relaxed text-[#1E293B]">{about?.intro}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">Our Beginning</p>
            <p className="mt-2 text-sm leading-relaxed text-[#666666]">{about?.beginning}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Our Vision</p>
              <p className="mt-2 text-sm leading-relaxed text-[#666666]">{about?.vision}</p>
            </div>
            <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#264B82]">Our Mission</p>
              <p className="mt-2 text-sm leading-relaxed text-[#666666]">{about?.mission}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => nav.onGoCatalog('all')}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#171717] px-8 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#264B82]"
          >
            <span>Shop Now</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Our Values */}
      {about?.values && about.values.length > 0 && (
        <div className="mt-14">
          <h2 className="font-display text-2xl font-bold text-[#264B82]">Our Values</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {about.values.map((val) => (
              <div key={val.title} className="rounded-xl border border-[#E5E0D8] bg-white p-6">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#264B82]">{val.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#666666]">{val.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collections Showcase & Commitment */}
      <div className="mt-14 grid gap-8 border-t border-[#E5E0D8] pt-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <h2 className="font-display text-2xl font-bold text-[#264B82]">Our Collections &amp; Commitment</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#666666]">{about?.collectionsSummary}</p>
          <p className="mt-4 text-sm leading-relaxed text-[#1E293B]">{about?.commitment}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {[
              { label: "Men's Wear", cat: 'men' },
              { label: 'Kids Wear', cat: 'kids' },
              { label: 'Shoe Mart', cat: 'footwear' },
            ].map((item) => (
              <button
                key={item.cat}
                type="button"
                onClick={() => nav.onGoCatalog(item.cat)}
                className="rounded-lg border border-[#264B82] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-[#264B82] hover:text-white"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 md:col-span-7">
          <SafeImage src="/src/assets/images/category_mens_wear_1798215826023.jpg" alt="VADIVASAL Men's Wear" className="aspect-[3/4] w-full rounded-xl object-cover" />
          <SafeImage src="/src/assets/images/category_kids_wear_1798215827404.jpg" alt="VADIVASAL Kids Wear" className="aspect-[3/4] w-full rounded-xl object-cover" />
          <SafeImage src="/src/assets/images/category_footwear_1798215826264.jpg" alt="VADIVASAL Shoe Mart" className="aspect-[3/4] w-full rounded-xl object-cover" />
        </div>
      </div>
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 7. INSTAGRAM COMMUNITY PAGE (/instagram)                                   */
/* ========================================================================== */
export function InstagramPage({ settings, ...nav }: { settings: StoreSettings } & FooterNavigationHandlers) {
  const handle = settings.socialLinks?.instagramHandle || settings.instagramHandle || 'VAADIVASAL GROUPS';
  const url = (settings.socialLinks?.instagramUrl || settings.instagramUrl || '').trim();
  const hasRealUrl = url.startsWith('http://') || url.startsWith('https://');

  return (
    <FooterPageLayout
      breadcrumbLabel="Instagram"
      title={`@${handle}`}
      subtitle="Follow our Kalayarkoil showroom updates, new arrivals, and opening campaign announcements."
      eyebrow="SOCIAL COMMUNITY"
      seoTitle={`Instagram · ${settings.storeName}`}
      seoDescription={`Follow ${settings.storeName} on Instagram for latest fashion drops and offers.`}
      {...nav}
    >
      <div className="grid items-center gap-8 rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 sm:p-8 lg:grid-cols-12">
        <div className="flex items-center gap-5 lg:col-span-7">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#264B82] bg-white font-display text-2xl font-bold text-[#264B82]">
            <Instagram className="h-9 w-9" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#888888]">Official Brand Handle</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#264B82] sm:text-3xl">@{handle}</h2>
            <p className="mt-2 text-sm text-[#666666]">
              Campaign updates for Men&apos;s Wear, Kids&apos; Wear &amp; Shoe Mart from Kalayarkoil.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
          {hasRealUrl ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#264B82] px-6 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#1E293B]"
            >
              <span>Follow Us on Instagram</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          ) : (
            <div className="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-xs text-[#666666]">
              Official Instagram URL is awaiting
            </div>
          )}
        </div>
      </div>

      {/* Store Campaign Imagery (never fabricates fake Instagram posts or follower counts) */}
      <div className="mt-10">
        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82]">Storefront Campaign Highlights</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <SafeImage src="/src/assets/images/product_shirt_showcase_1798215828393.jpg" alt="Shirt Collection" className="aspect-[4/5] w-full rounded-xl border border-[#E5E0D8] object-cover" />
          <SafeImage src="/src/assets/images/product_denim_trousers_1798215830405.jpg" alt="Trousers & Denim" className="aspect-[4/5] w-full rounded-xl border border-[#E5E0D8] object-cover" />
          <SafeImage src="/src/assets/images/category_footwear_1798215826264.jpg" alt="Shoe Mart Footwear" className="aspect-[4/5] w-full rounded-xl border border-[#E5E0D8] object-cover" />
        </div>
      </div>
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 8. POLICY PAGES (/privacy-policy, /terms-and-conditions, /refund-policy)   */
/* ========================================================================== */
export function PolicyPage({
  pageKey,
  settings,
  ...nav
}: {
  pageKey: Extract<CmsPageKey, 'privacy-policy' | 'terms-and-conditions' | 'refund-policy'>;
  settings: StoreSettings;
} & FooterNavigationHandlers) {
  const cms: CmsPageConfig | undefined = settings.cmsPages?.[pageKey];
  const fallbackTitle =
    pageKey === 'privacy-policy'
      ? 'Privacy Policy'
      : pageKey === 'terms-and-conditions'
        ? 'Terms & Conditions'
        : 'Refund Policy';

  const sections = cms?.sections || [];

  return (
    <FooterPageLayout
      breadcrumbLabel={cms?.title || fallbackTitle}
      title={cms?.title || fallbackTitle}
      subtitle={cms?.subtitle}
      eyebrow="STORE POLICIES"
      lastUpdated={cms?.lastUpdated}
      seoTitle={cms?.seoTitle}
      seoDescription={cms?.seoDescription}
      {...nav}
    >
      <div className="grid gap-10 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#264B82]">Policy Directory</p>
            <ul className="mt-3 space-y-2.5 text-sm">
              {[
                { key: 'privacy-policy' as const, label: 'Privacy Policy' },
                { key: 'terms-and-conditions' as const, label: 'Terms & Conditions' },
                { key: 'refund-policy' as const, label: 'Refund Policy' },
                { key: 'returns' as const, label: 'Returns & Exchanges' },
                { key: 'shipping' as const, label: 'Shipping Information' },
              ].map((link) => (
                <li key={link.key}>
                  <button
                    type="button"
                    onClick={() => nav.onGoPage(link.key)}
                    className={`text-left ${
                      pageKey === link.key
                        ? 'font-semibold text-[#264B82] underline underline-offset-4'
                        : 'text-[#666666] hover:text-[#264B82]'
                    }`}
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[#E5E0D8] bg-white p-5 text-xs leading-relaxed text-[#666666]">
            <ShieldCheck className="mb-2 h-4 w-4 text-[#264B82]" />
            Official VADIVASAL store policy. Please contact customer support if you need any clarification before placing an order.
          </div>
        </aside>

        <article className="max-w-[78ch] space-y-7 lg:col-span-9">
          {sections.length === 0 ? (
            <p className="text-sm leading-relaxed text-[#666666]">
              {pageKey === 'privacy-policy'
                ? settings.privacyPolicyText
                : pageKey === 'terms-and-conditions'
                  ? settings.termsText
                  : settings.returnPolicyText}
            </p>
          ) : (
            sections.map((sec) => (
              <section key={sec.heading} className="border-b border-[#F2EFEA] pb-6 last:border-b-0">
                <h2 className="font-display text-xl font-bold text-[#264B82] sm:text-2xl">{sec.heading}</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#1E293B] sm:text-[15px]">{sec.body}</p>
              </section>
            ))
          )}
        </article>
      </div>
    </FooterPageLayout>
  );
}

/* ========================================================================== */
/* 9. 404 PAGE                                                                */
/* ========================================================================== */
export function NotFoundPage(nav: FooterNavigationHandlers) {
  return (
    <FooterPageLayout
      breadcrumbLabel="Page Not Found"
      title="Page Not Found"
      subtitle="The page you requested could not be found. Browse our latest collections or reach customer support below."
      eyebrow="404"
      {...nav}
    >
      <div className="flex flex-wrap gap-4 py-6">
        <button
          type="button"
          onClick={nav.onGoHome}
          className="inline-flex min-h-[48px] items-center rounded-xl bg-[#171717] px-7 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#264B82]"
        >
          Back to Homepage
        </button>
        <button
          type="button"
          onClick={() => nav.onGoCatalog('all')}
          className="inline-flex min-h-[48px] items-center rounded-xl border border-[#264B82] px-7 text-xs font-semibold uppercase tracking-[0.18em] text-[#264B82] hover:bg-[#264B82] hover:text-white"
        >
          Browse Catalog
        </button>
      </div>
    </FooterPageLayout>
  );
}
