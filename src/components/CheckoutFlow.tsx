import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, CreditCard, ShieldCheck, XCircle } from 'lucide-react';
import type { CartItem, Coupon, Order, SafeUser, StoreSettings } from '../types';
import { apiFetch, formatINR } from '../lib/api';

interface Props {
  items: CartItem[];
  settings: StoreSettings;
  coupons: Coupon[];
  user: SafeUser | null;
  razorpayMode: 'live_test_api' | 'demo_test_simulation';
  onRequireLogin: () => void;
  onBack: () => void;
  onOrderComplete: () => void;
  onViewOrders: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (evt: string, cb: (r: unknown) => void) => void };
  }
}

interface PreviewTotals {
  subtotal: number;
  discountAmount: number;
  appliedCoupon?: Coupon;
  couponError?: string;
  shippingCharge: number;
  taxAmount: number;
  totalAmount: number;
}

interface TestModalState {
  order: Order;
  razorpayOrderId: string;
  amountPaise: number;
  paymentId: string;
  signature: string;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutFlow({
  items,
  settings,
  coupons,
  user,
  razorpayMode,
  onRequireLogin,
  onBack,
  onOrderComplete,
  onViewOrders,
  onToast,
}: Props) {
  const [step, setStep] = useState<'form' | 'success' | 'failed'>('form');
  const [fullName, setFullName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [email, setEmail] = useState(user?.email || '');
  const [houseNo, setHouseNo] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('Kalayarkoil');
  const [city, setCity] = useState('Sivaganga');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('630551');
  const [landmark, setLandmark] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'local' | 'pickup'>('local');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay_test' | 'cod'>('razorpay_test');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');

  const [preview, setPreview] = useState<PreviewTotals | null>(null);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [testModal, setTestModal] = useState<TestModalState | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (user) {
      if (!fullName) setFullName(user.name);
      if (!email) setEmail(user.email);
      if (!mobile) setMobile(user.mobile);
    }
  }, [user, fullName, email, mobile]);

  useEffect(() => {
    if (items.length === 0) return;
    apiFetch<PreviewTotals>('/api/cart/preview', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map((i) => ({ key: i.key, productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
        deliveryMethod,
        couponCode: appliedCode || undefined,
      }),
    })
      .then((res) => setPreview(res))
      .catch(() => {});
  }, [items, deliveryMethod, appliedCode]);

  const initiatePaymentForOrder = async (order: Order) => {
    const rzp = await apiFetch<{
      razorpayOrderId: string;
      amount: number;
      currency: string;
      mode: 'live_test_api' | 'demo_test_simulation';
      keyId: string | null;
      orderNumber: string;
      customer: { name: string; email: string; contact: string };
      demoTestHelper?: { paymentId: string; signature: string };
    }>('/api/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ orderId: order.id }),
    });

    if (rzp.mode === 'live_test_api' && rzp.keyId) {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setActiveOrder(order);
        setStep('failed');
        setError('Unable to load Razorpay Checkout script.');
        return;
      }
      const instance = new window.Razorpay({
        key: rzp.keyId,
        amount: rzp.amount,
        currency: rzp.currency,
        name: settings.storeName,
        description: `Test Order ${rzp.orderNumber}`,
        order_id: rzp.razorpayOrderId,
        prefill: rzp.customer,
        theme: { color: '#171717' },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await apiFetch<{ verified: boolean; order: Order }>('/api/payments/verify', {
              method: 'POST',
              body: JSON.stringify({ orderId: order.id, ...resp }),
            });
            setActiveOrder(verified.order);
            setStep('success');
            onOrderComplete();
          } catch (err) {
            setActiveOrder(order);
            setError(err instanceof Error ? err.message : 'Payment verification failed.');
            setStep('failed');
          }
        },
        modal: {
          ondismiss: () => {
            setActiveOrder(order);
            setError('Payment window was closed before completing payment.');
            setStep('failed');
          },
        },
      });
      instance.open();
      return;
    }

    if (rzp.demoTestHelper) {
      setActiveOrder(order);
      setTestModal({
        order,
        razorpayOrderId: rzp.razorpayOrderId,
        amountPaise: rzp.amount,
        paymentId: rzp.demoTestHelper.paymentId,
        signature: rzp.demoTestHelper.signature,
      });
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      onRequireLogin();
      return;
    }
    setPlacing(true);
    try {
      const res = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          deliveryMethod,
          paymentMethod,
          couponCode: appliedCode || undefined,
          instagramHandleSubmitted: instagramHandle.trim() || undefined,
          shippingAddress: {
            fullName,
            mobile,
            email,
            houseNo,
            street,
            area,
            city,
            state: stateName,
            pincode,
            landmark: landmark || undefined,
          },
        }),
      });

      if (paymentMethod === 'cod') {
        setActiveOrder(res.order);
        setStep('success');
        onOrderComplete();
      } else {
        await initiatePaymentForOrder(res.order);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setPlacing(false);
    }
  };

  const confirmTestPaymentSuccess = async () => {
    if (!testModal) return;
    setVerifying(true);
    try {
      const verified = await apiFetch<{ verified: boolean; order: Order }>('/api/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          orderId: testModal.order.id,
          razorpay_order_id: testModal.razorpayOrderId,
          razorpay_payment_id: testModal.paymentId,
          razorpay_signature: testModal.signature,
        }),
      });
      setTestModal(null);
      setActiveOrder(verified.order);
      setStep('success');
      onOrderComplete();
      onToast('Test payment verified successfully!', 'success');
    } catch (err) {
      setTestModal(null);
      setError(err instanceof Error ? err.message : 'Signature verification failed.');
      setStep('failed');
    } finally {
      setVerifying(false);
    }
  };

  const confirmTestPaymentFailure = async (reason: string) => {
    if (!testModal) return;
    setVerifying(true);
    try {
      const res = await apiFetch<{ order: Order }>('/api/payments/simulate-failure', {
        method: 'POST',
        body: JSON.stringify({ orderId: testModal.order.id, reason }),
      });
      setActiveOrder(res.order);
    } catch {
      // still transition to failed screen
    } finally {
      setTestModal(null);
      setVerifying(false);
      setError(reason);
      setStep('failed');
    }
  };

  if (step === 'success' && activeOrder) {
    return (
      <section className="mx-auto max-w-2xl px-6 py-20 text-center">
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
        >
          <CheckCircle2 className="h-11 w-11" />
        </motion.div>
        <p className="mt-5 text-xs font-medium text-emerald-800">
          {activeOrder.paymentMethod === 'cod' ? 'Order Confirmed (Cash on Delivery)' : 'Payment Verified · DEMO TEST MODE'}
        </p>
        <h1 className="mt-2 font-display text-4xl text-[#171717]">Thank you for your order</h1>
        <p className="mt-2 text-sm text-[#66635E]">
          Order <span className="font-mono font-semibold text-[#171717]">{activeOrder.orderNumber}</span> is confirmed.
        </p>

        <div className="mt-8 border border-[#E2DDD4] bg-white p-6 text-left text-sm">
          <div className="grid grid-cols-2 gap-4 border-b border-[#E2DDD4] pb-4">
            <div>
              <div className="text-xs text-[#66635E]">Amount {activeOrder.paymentStatus === 'paid' ? 'Paid' : 'Due'}</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-[#171717]">
                {formatINR(activeOrder.totalAmount)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#66635E]">Payment Reference</div>
              <div className="mt-0.5 truncate font-mono text-xs text-[#171717]">
                {activeOrder.razorpayPaymentId || 'Cash on Delivery'}
              </div>
            </div>
          </div>
          <div className="mt-4 space-y-1 text-xs text-[#4E4B46]">
            <div className="font-semibold text-[#171717]">Delivery Address</div>
            <div>
              {activeOrder.shippingAddress.fullName} · {activeOrder.shippingAddress.mobile}
            </div>
            <div>
              {activeOrder.shippingAddress.houseNo}, {activeOrder.shippingAddress.street}, {activeOrder.shippingAddress.area},{' '}
              {activeOrder.shippingAddress.city}, {activeOrder.shippingAddress.state} – {activeOrder.shippingAddress.pincode}
            </div>
            <div className="pt-2 text-[#66635E]">Estimated delivery: {activeOrder.estimatedDelivery}</div>
            {activeOrder.instagramHandleSubmitted && (
              <div className="pt-2 text-[#C95F20]">
                Instagram handle submitted for manual verification: {activeOrder.instagramHandleSubmitted}
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onViewOrders}
            className="bg-[#171717] px-7 py-3 text-sm font-medium text-white hover:bg-[#E87532]"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={onBack}
            className="border border-[#171717] px-7 py-3 text-sm font-medium text-[#171717] hover:bg-[#EFECE6]"
          >
            Continue Shopping
          </button>
        </div>
      </section>
    );
  }

  if (step === 'failed') {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-red-700">
          <XCircle className="h-11 w-11" />
        </div>
        <h1 className="mt-5 font-display text-3xl text-[#171717]">Payment Not Completed</h1>
        <p className="mt-2 text-sm text-[#66635E]">
          {error || 'Your order remains pending until payment is verified.'}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {activeOrder && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('form');
                void initiatePaymentForOrder(activeOrder);
              }}
              className="bg-[#E87532] px-7 py-3 text-sm font-medium text-white hover:bg-[#C95F20]"
            >
              Retry Payment
            </button>
          )}
          <button
            type="button"
            onClick={() => setStep('form')}
            className="border border-[#171717] px-7 py-3 text-sm font-medium text-[#171717] hover:bg-[#EFECE6]"
          >
            Return to Checkout
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="font-display text-3xl text-[#171717]">Your shopping bag is empty</h1>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 bg-[#171717] px-6 py-3 text-sm font-medium text-white hover:bg-[#E87532]"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm text-[#66635E] hover:text-[#171717]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to shopping</span>
      </button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD4] pb-5">
        <div>
          <h1 className="font-display text-3xl text-[#171717]">Checkout</h1>
          <p className="mt-1 text-xs text-[#66635E]">
            {razorpayMode === 'live_test_api'
              ? 'DEMO MODE · Connected to Razorpay Test API'
              : 'DEMO MODE · Razorpay Test Payment Simulation (no real money charged)'}
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={onRequireLogin}
            className="bg-[#171717] px-4 py-2 text-xs font-medium text-white hover:bg-[#E87532]"
          >
            Sign in to place order
          </button>
        )}
      </div>

      {error && <div className="mb-6 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <form onSubmit={handlePlaceOrder} className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          {/* Step 1: Customer Details */}
          <div>
            <h2 className="text-sm font-semibold text-[#171717]">1. Customer Details</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile number"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717] sm:col-span-2"
              />
            </div>
          </div>

          {/* Step 2: Delivery Address */}
          <div className="border-t border-[#E2DDD4] pt-6">
            <h2 className="text-sm font-semibold text-[#171717]">2. Delivery Address</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="House / Door No."
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                required
                placeholder="Street name"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                required
                placeholder="Area / Locality"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                required
                placeholder="City / District"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                required
                placeholder="State"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                required
                maxLength={6}
                placeholder="PIN code (e.g. 630551)"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                placeholder="Landmark (optional)"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="h-11 border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717] sm:col-span-2"
              />
            </div>
          </div>

          {/* Step 3: Delivery Method */}
          <div className="border-t border-[#E2DDD4] pt-6">
            <h2 className="text-sm font-semibold text-[#171717]">3. Delivery Method</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: 'local' as const,
                  label: 'Local Delivery',
                  sub: settings.estimatedDeliveryLocal,
                  fee: formatINR(settings.localDeliveryCharge),
                  enabled: true,
                },
                {
                  id: 'standard' as const,
                  label: 'Standard Shipping',
                  sub: settings.estimatedDeliveryStandard,
                  fee: formatINR(settings.standardShippingCharge),
                  enabled: true,
                },
                {
                  id: 'pickup' as const,
                  label: 'Store Pickup',
                  sub: `Collect at ${settings.town} store`,
                  fee: 'Free',
                  enabled: settings.pickupEnabled,
                },
              ]
                .filter((m) => m.enabled)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDeliveryMethod(m.id)}
                    className={`border p-3.5 text-left transition-colors ${
                      deliveryMethod === m.id
                        ? 'border-[#171717] bg-white'
                        : 'border-[#E2DDD4] bg-transparent hover:border-[#171717]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#171717]">
                      <span>{m.label}</span>
                      <span className="tabular-nums">{m.fee}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#66635E]">{m.sub}</p>
                  </button>
                ))}
            </div>
          </div>

          {/* Step 4: Payment Method */}
          <div className="border-t border-[#E2DDD4] pt-6">
            <h2 className="text-sm font-semibold text-[#171717]">4. Payment Method</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('razorpay_test')}
                className={`border p-4 text-left transition-colors ${
                  paymentMethod === 'razorpay_test' ? 'border-[#171717] bg-white' : 'border-[#E2DDD4]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                  <CreditCard className="h-4 w-4 text-[#E87532]" />
                  <span>Razorpay Test Mode</span>
                </div>
                <p className="mt-1 text-[11px] text-[#66635E]">UPI, Card, Netbanking test checkout. No real money charged.</p>
              </button>

              {settings.codEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`border p-4 text-left transition-colors ${
                    paymentMethod === 'cod' ? 'border-[#171717] bg-white' : 'border-[#E2DDD4]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#171717]">Cash on Delivery (COD)</div>
                  <p className="mt-1 text-[11px] text-[#66635E]">Pay upon local or courier delivery.</p>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="border border-[#E2DDD4] bg-white p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-xl text-[#171717]">Order Summary</h2>
            <div className="mt-4 divide-y divide-[#E2DDD4]">
              {items.map((item) => (
                <div key={item.key} className="flex justify-between gap-3 py-3 text-xs">
                  <div>
                    <div className="font-medium text-[#171717]">{item.product?.name}</div>
                    <div className="text-[#66635E]">
                      Size {item.size} · {item.color} · Qty {item.quantity}
                    </div>
                  </div>
                  <div className="shrink-0 font-semibold tabular-nums text-[#171717]">
                    {formatINR((item.product?.sellingPrice || 0) * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon / Offer Code */}
            <div className="mt-5 border-t border-[#E2DDD4] pt-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Promo code (e.g. VDV10, OPEN99)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  className="h-10 flex-1 border border-[#E2DDD4] px-3 text-xs uppercase outline-none focus:border-[#171717]"
                />
                <button
                  type="button"
                  onClick={() => setAppliedCode(couponInput.trim().toUpperCase())}
                  className="h-10 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#E87532]"
                >
                  Apply
                </button>
              </div>
              {coupons.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {coupons.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCouponInput(c.code);
                        setAppliedCode(c.code);
                      }}
                      className="text-[11px] text-[#C95F20] underline underline-offset-2 hover:text-[#171717]"
                    >
                      {c.code}
                    </button>
                  ))}
                </div>
              )}
              {preview?.couponError && <p className="mt-2 text-xs text-red-700">{preview.couponError}</p>}
              {preview?.appliedCoupon && (
                <p className="mt-2 text-xs text-emerald-800">
                  Applied {preview.appliedCoupon.code} — {preview.appliedCoupon.title}
                </p>
              )}
              {preview?.appliedCoupon?.requiresInstagramFollow && (
                <div className="mt-3">
                  <label className="text-[11px] font-medium text-[#171717]">
                    Instagram Handle (required for manual staff verification)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="@yourhandle"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    className="mt-1 h-9 w-full border border-[#E87532] px-3 text-xs outline-none"
                  />
                </div>
              )}
            </div>

            {/* Totals (server-calculated preview) */}
            <div className="mt-5 space-y-2 border-t border-[#E2DDD4] pt-4 text-sm tabular-nums">
              <div className="flex justify-between text-[#66635E]">
                <span>Subtotal</span>
                <span>{formatINR(preview?.subtotal ?? 0)}</span>
              </div>
              {(preview?.discountAmount || 0) > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Discount</span>
                  <span>−{formatINR(preview?.discountAmount ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#66635E]">
                <span>Shipping</span>
                <span>{(preview?.shippingCharge ?? 0) === 0 ? 'Free' : formatINR(preview?.shippingCharge ?? 0)}</span>
              </div>
              {(preview?.taxAmount || 0) > 0 && (
                <div className="flex justify-between text-[#66635E]">
                  <span>Tax ({settings.taxPercent}%)</span>
                  <span>{formatINR(preview?.taxAmount ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E2DDD4] pt-3 text-base font-semibold text-[#171717]">
                <span>Total (INR)</span>
                <span>{formatINR(preview?.totalAmount ?? 0)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placing}
              className="mt-6 h-12 w-full bg-[#E87532] text-sm font-medium text-white transition-colors hover:bg-[#C95F20] disabled:opacity-60"
            >
              {placing
                ? 'Validating order...'
                : paymentMethod === 'cod'
                ? 'Place COD Order'
                : `Pay ${formatINR(preview?.totalAmount ?? 0)} (Test Mode)`}
            </button>

            <div className="mt-4 flex items-center gap-2 text-[11px] text-[#66635E]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#171717]" />
              <span>Totals, stock, and coupon discounts are verified on the server before payment.</span>
            </div>
          </div>
        </aside>
      </form>

      {/* Razorpay Demo Test-Mode Checkout Modal (when RAZORPAY_KEY_ID/SECRET env vars are absent) */}
      {testModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md border border-[#E2DDD4] bg-white shadow-2xl">
            <div className="bg-[#171717] px-6 py-4 text-white">
              <div className="text-[11px] text-[#E87532]">DEMO TEST MODE · RAZORPAY CHECKOUT SIMULATION</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-lg">{settings.storeName}</span>
                <span className="text-lg font-semibold tabular-nums">{formatINR(testModal.amountPaise / 100)}</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-white/70">{testModal.razorpayOrderId}</div>
            </div>
            <div className="space-y-4 p-6">
              <p className="text-xs leading-relaxed text-[#4E4B46]">
                Configure <span className="font-mono">RAZORPAY_KEY_ID</span> and{' '}
                <span className="font-mono">RAZORPAY_KEY_SECRET</span> in Secrets to launch the live Razorpay Test
                Checkout popup. Right now, test HMAC-SHA256 server verification safely using the buttons below.
              </p>
              <button
                type="button"
                disabled={verifying}
                onClick={confirmTestPaymentSuccess}
                className="h-11 w-full bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {verifying ? 'Verifying signature...' : 'Simulate Payment Success'}
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => confirmTestPaymentFailure('Test card declined (simulated)')}
                className="h-11 w-full border border-red-300 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                Simulate Payment Failure
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => confirmTestPaymentFailure('Cancelled by customer in test checkout')}
                className="w-full py-2 text-xs text-[#66635E] hover:text-[#171717]"
              >
                Cancel Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
