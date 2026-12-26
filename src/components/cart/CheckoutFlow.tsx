import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, Check, CheckCircle2, CreditCard, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import type { Address, CartItem, Coupon, Order, SafeUser, StoreSettings } from '@/types';
import { apiFetch, formatINR } from '@/services/api';
import { INDIAN_STATES, isValidPinCode, normalizeIndianMobile } from '@/utils/validation';
import { scrollToFieldById, scrollToFirstError } from '@/utils/scrollToError';
import { BrandLogo } from '@/components/ui/BrandLogo';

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
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState(false);
  const [fullName, setFullName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [email, setEmail] = useState(user?.email || '');
  const [houseNo, setHouseNo] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [addressType, setAddressType] = useState<'Home' | 'Work' | 'Other'>('Home');
  const defaultLoadedRef = useRef(false);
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
  const successRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!user) {
      defaultLoadedRef.current = false;
      return;
    }
    if (!fullName) setFullName(user.name);
    if (!email) setEmail(user.email);
    if (!mobile) setMobile(user.mobile);

    apiFetch<{ addresses: Address[] }>('/api/addresses')
      .then((res) => {
        const sorted = [...res.addresses].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
        if (sorted.length > 0 && !sorted.some((a) => a.isDefault)) {
          sorted[0] = { ...sorted[0], isDefault: true };
        }
        setSavedAddresses(sorted);
        if (!defaultLoadedRef.current && sorted.length > 0) {
          const def = sorted.find((a) => a.isDefault) || sorted[0];
          defaultLoadedRef.current = true;
          setSelectedAddressId(def.id);
          setEditingDelivery(false);
          setFullName(def.fullName || user.name);
          setMobile(def.mobile || user.mobile);
          setEmail(def.email || user.email);
          setHouseNo(def.houseNo);
          setStreet(def.street);
          setArea(def.area);
          setCity(def.city);
          setDistrict(def.district || def.city || '');
          setStateName(def.state || 'Tamil Nadu');
          setPincode(def.pincode);
          setLandmark(def.landmark || '');
          setAddressType(def.addressType || 'Home');
        } else if (sorted.length === 0) {
          setEditingDelivery(true);
        }
      })
      .catch(() => {});
  }, [user]);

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

  useEffect(() => {
    if (error) {
      window.setTimeout(() => {
        if (!scrollToFirstError(document.querySelector('main'))) {
          scrollToFieldById('checkout-error-banner', false);
        }
      }, 40);
    }
  }, [error]);

  useEffect(() => {
    if (preview?.couponError) {
      window.setTimeout(() => {
        scrollToFieldById('checkout-coupon-box', false);
      }, 40);
    }
  }, [preview?.couponError]);

  useEffect(() => {
    if (step !== 'success' || !successRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.success-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'all',
      });
    }, successRef);
    return () => ctx.revert();
  }, [step]);

  const applySavedAddress = (addr: Address) => {
    setSelectedAddressId(addr.id);
    setEditingDelivery(false);
    setError('');
    setFullName(addr.fullName);
    setMobile(addr.mobile);
    setEmail(addr.email);
    setHouseNo(addr.houseNo);
    setStreet(addr.street);
    setArea(addr.area);
    setCity(addr.city);
    setDistrict(addr.district || addr.city || '');
    setStateName(addr.state || 'Tamil Nadu');
    setPincode(addr.pincode);
    setLandmark(addr.landmark || '');
    setAddressType(addr.addressType || 'Home');
    onToast('Delivery address selected.', 'info');
  };

  const startNewAddressInCheckout = () => {
    setSelectedAddressId(null);
    setEditingDelivery(true);
    setError('');
    setFullName(user?.name || '');
    setMobile(user?.mobile || '');
    setEmail(user?.email || '');
    setHouseNo('');
    setStreet('');
    setArea('');
    setCity('');
    setDistrict('');
    setStateName('Tamil Nadu');
    setPincode('');
    setLandmark('');
    setAddressType('Home');
  };

  const handleSetDefaultInCheckout = async (id: string) => {
    try {
      const res = await apiFetch<{ address: Address }>(`/api/addresses/${id}/default`, { method: 'PATCH' });
      const updated = savedAddresses
        .map((a) => (a.id === id ? { ...res.address, isDefault: true } : { ...a, isDefault: false }))
        .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
      setSavedAddresses(updated);
      applySavedAddress({ ...res.address, isDefault: true });
      onToast('Marked as default delivery address.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update default address.', 'error');
    }
  };

  const persistCheckoutAddress = async (): Promise<Address | null> => {
    if (!user) return null;
    const mobileNorm = normalizeIndianMobile(mobile, '+91');
    const effectiveDistrict = district.trim() || city.trim();
    const payload = {
      fullName: fullName.trim(),
      mobile: mobileNorm.digits,
      email: email.trim().toLowerCase(),
      houseNo: houseNo.trim(),
      street: street.trim(),
      area: area.trim(),
      landmark: landmark.trim() || undefined,
      city: city.trim(),
      district: effectiveDistrict,
      state: stateName.trim(),
      pincode: pincode.trim(),
      addressType,
      isDefault: selectedAddressId
        ? Boolean(savedAddresses.find((a) => a.id === selectedAddressId)?.isDefault)
        : savedAddresses.length === 0,
    };

    if (selectedAddressId) {
      const res = await apiFetch<{ address: Address }>(`/api/addresses/${selectedAddressId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      const updated = savedAddresses
        .map((a) => (a.id === selectedAddressId ? res.address : a))
        .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
      setSavedAddresses(updated);
      setDistrict(res.address.district || effectiveDistrict);
      return res.address;
    }

    const res = await apiFetch<{ address: Address }>('/api/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const nextList = [...savedAddresses, res.address].sort(
      (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault))
    );
    setSavedAddresses(nextList);
    setSelectedAddressId(res.address.id);
    setDistrict(res.address.district || effectiveDistrict);
    return res.address;
  };

  const handleSaveAddressClick = async () => {
    setError('');
    if (!user) {
      onRequireLogin();
      return;
    }
    const mobileNorm = normalizeIndianMobile(mobile, '+91');
    if (fullName.trim().length < 2 || !mobileNorm.valid) {
      setError('Please enter a valid recipient full name and 10-digit mobile number.');
      return;
    }
    if (!houseNo.trim() || !street.trim() || !area.trim() || !city.trim() || !stateName.trim()) {
      setError('Please complete all required delivery address fields (landmark is optional).');
      return;
    }
    if (!isValidPinCode(pincode)) {
      setError('Please enter a valid 6-digit PIN code.');
      return;
    }
    setSavingAddress(true);
    try {
      const wasUpdate = Boolean(selectedAddressId);
      const saved = await persistCheckoutAddress();
      if (saved) {
        setEditingDelivery(false);
        onToast(wasUpdate ? 'Delivery address updated.' : 'Delivery address saved to your account.', 'success');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSavingAddress(false);
    }
  };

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
        setError('Unable to load Online Payment script.');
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

  const evaluateCheckoutCoupon = (c: Coupon): { eligible: boolean; reason: string } => {
    const now = Date.now();
    if (!c.active || new Date(c.startDate).getTime() > now || new Date(c.endDate).getTime() < now) {
      return { eligible: false, reason: 'Inactive' };
    }
    if (c.usedCount >= c.usageLimit) {
      return { eligible: false, reason: 'Sold out' };
    }
    const cartSubtotalLocal = items.reduce(
      (sum, it) => sum + (it.product?.sellingPrice || 0) * it.quantity,
      0
    );
    const matchesItem = (it: CartItem) => {
      if (!it.product) return false;
      if (c.targetSubcategories && c.targetSubcategories.length > 0) {
        return c.targetSubcategories.includes(it.product.subcategory || '');
      }
      if (c.scope === 'category') return it.product.category === c.targetCategory;
      if (c.scope === 'product') return (c.targetProductIds || []).includes(it.productId);
      return true;
    };

    const hasMatchingItem =
      c.scope === 'all' && (!c.targetSubcategories || c.targetSubcategories.length === 0)
        ? items.length > 0
        : items.some(matchesItem);

    if (!hasMatchingItem) {
      return {
        eligible: false,
        reason:
          c.scope === 'product'
            ? 'Not for selected items (eligible shirt required)'
            : c.scope === 'category'
            ? `Requires ${c.targetCategory} item`
            : 'Not applicable to selected items',
      };
    }
    if (c.minPurchase > 0 && cartSubtotalLocal < c.minPurchase) {
      const more = Math.max(1, c.minPurchase - cartSubtotalLocal);
      return {
        eligible: false,
        reason: `Add ${formatINR(more)} more (min. ${formatINR(c.minPurchase)})`,
      };
    }
    return { eligible: true, reason: c.title };
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      onRequireLogin();
      return;
    }
    const mobileNorm = normalizeIndianMobile(mobile, '+91');
    if (fullName.trim().length < 2) {
      setEditingDelivery(true);
      setError('Please enter a valid recipient full name.');
      window.setTimeout(() => scrollToFieldById('checkout-fullname', true), 40);
      return;
    }
    if (!mobileNorm.valid) {
      setEditingDelivery(true);
      setError('Please enter a valid 10-digit Indian mobile number.');
      window.setTimeout(() => scrollToFieldById('checkout-mobile', true), 40);
      return;
    }
    if (!houseNo.trim() || !street.trim() || !area.trim() || !city.trim() || !stateName.trim()) {
      setEditingDelivery(true);
      setError('Please complete all required delivery address fields (landmark is optional).');
      const missingId = !houseNo.trim()
        ? 'checkout-house'
        : !street.trim()
        ? 'checkout-street'
        : !area.trim()
        ? 'checkout-area'
        : 'checkout-city';
      window.setTimeout(() => scrollToFieldById(missingId, true), 40);
      return;
    }
    if (!isValidPinCode(pincode)) {
      setEditingDelivery(true);
      setError('Please enter a valid 6-digit PIN code.');
      window.setTimeout(() => scrollToFieldById('checkout-pincode', true), 40);
      return;
    }
    if (preview?.appliedCoupon?.requiresInstagramFollow && !instagramHandle.trim()) {
      setError('Please enter your Instagram handle for manual staff verification before placing the order.');
      window.setTimeout(() => scrollToFieldById('checkout-instagram-input', true), 40);
      return;
    }
    const effectiveDistrict = district.trim() || city.trim();
    setPlacing(true);
    try {
      if (!selectedAddressId || editingDelivery) {
        await persistCheckoutAddress().catch(() => null);
        setEditingDelivery(false);
      }

      const res = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          deliveryMethod,
          paymentMethod,
          couponCode: appliedCode || undefined,
          instagramHandleSubmitted: instagramHandle.trim() || undefined,
          shippingAddress: {
            fullName: fullName.trim(),
            mobile: mobileNorm.formatted,
            email: email.trim().toLowerCase(),
            houseNo: houseNo.trim(),
            street: street.trim(),
            area: area.trim(),
            city: city.trim(),
            district: effectiveDistrict,
            state: stateName.trim(),
            pincode: pincode.trim(),
            landmark: landmark.trim() || undefined,
            addressType,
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
      <section ref={successRef} className="mx-auto max-w-2xl px-6 py-20 text-center">
        <div
          className="relative mx-auto mb-3 flex h-24 w-full max-w-[300px] items-center justify-center overflow-visible"
          aria-hidden="true"
        >
          {/* Expanding green ripple ring when arrow reaches center */}
          <span className="order-success-ripple pointer-events-none absolute h-22 w-22 rounded-full border-2 border-[#10b981] bg-[#10b981]/10" />

          {/* Sending paper-plane arrow flying from right to center with subtle fading trail */}
          <div className="order-success-plane-wrap pointer-events-none absolute flex items-center">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-9 w-9 text-[#059669]"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 2L11 13" transform="scale(-1 1) translate(-24 0)" />
              <path
                d="M22 2L15 22L11 13L2 9L22 2Z"
                fill="#059669"
                fillOpacity="0.14"
                transform="scale(-1 1) translate(-24 0)"
              />
            </svg>
            <span className="order-success-trail -ml-1 h-1 w-16 rounded-full bg-gradient-to-r from-[#059669]/70 via-[#10b981]/35 to-transparent" />
          </div>

          {/* Final green checkmark circle badge */}
          <div className="order-success-badge relative z-10 flex h-22 w-22 items-center justify-center rounded-full border border-[#10b981]/30 bg-[#ecfdf5] text-[#059669] shadow-sm">
            <CheckCircle2 className="h-12 w-12 stroke-[2]" />
          </div>
        </div>

        <div className="success-reveal mb-5 flex justify-center">
          <BrandLogo variant="navy" size="compact" storeName={settings.storeName} showTagline tagline={settings.tagline || 'STYLE THAT MOVES YOU'} />
        </div>
        <p className="success-reveal mt-2 text-xs font-semibold uppercase tracking-widest text-emerald-800">
          {activeOrder.paymentMethod === 'cod' ? 'Order Confirmed · Cash on Delivery' : 'Payment Verified · Online Payment Mode'}
        </p>
        <h1 className="success-reveal type-section mt-2 font-display text-[#111111]">
          THANK YOU FOR YOUR ORDER
        </h1>
        <p className="success-reveal mt-2 text-sm text-[#666666]">
          Order <span className="font-mono font-semibold text-[#111111]">{activeOrder.orderNumber}</span> is confirmed.
        </p>

        <div className="success-reveal mt-8 rounded-2xl border border-[#EAEAEA] bg-[#F7F7F5] p-7 text-left text-sm">
          <div className="grid grid-cols-2 gap-4 border-b border-[#E0D9CE] pb-5">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#77716A]">
                Amount {activeOrder.paymentStatus === 'paid' ? 'Paid' : 'Due'}
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
                {formatINR(activeOrder.totalAmount)}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-[#77716A]">Payment Reference</div>
              <div className="mt-1 truncate font-mono text-xs text-[#252321]">
                {activeOrder.razorpayPaymentId || 'Cash on Delivery'}
              </div>
            </div>
          </div>
          <div className="mt-5 space-y-1.5 text-sm text-[#252321]">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#77716A]">Delivery Information</div>
            <div className="font-medium">
              {activeOrder.shippingAddress.fullName} · {activeOrder.shippingAddress.mobile}
            </div>
            <div className="text-[#77716A]">
              {activeOrder.shippingAddress.houseNo}, {activeOrder.shippingAddress.street}, {activeOrder.shippingAddress.area},{' '}
              {activeOrder.shippingAddress.city}, {activeOrder.shippingAddress.state} – {activeOrder.shippingAddress.pincode}
            </div>
            <div className="pt-2 text-xs font-medium text-[#252321]">
              Estimated delivery: <span className="text-[#C95F20]">{activeOrder.estimatedDelivery}</span>
            </div>
            {activeOrder.instagramHandleSubmitted && (
              <div className="pt-2 text-xs text-[#C95F20]">
                Instagram handle submitted for manual verification: {activeOrder.instagramHandleSubmitted}
              </div>
            )}
          </div>
        </div>

        <div className="success-reveal mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onViewOrders}
            className="rounded-xl bg-[#171717] px-8 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-[#E87532]"
          >
            View Order &amp; Track
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-[#171717] px-8 py-3.5 text-[15px] font-medium text-[#171717] transition-colors hover:bg-[#EEEAE2]"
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
        <h1 className="mt-5 font-display text-4xl text-[#171717]">Payment Not Completed</h1>
        <p className="mt-2 text-base text-[#77716A]">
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
              className="rounded-xl bg-[#E87532] px-8 py-3.5 text-[15px] font-medium text-white hover:bg-[#C95F20]"
            >
              Retry Payment
            </button>
          )}
          <button
            type="button"
            onClick={() => setStep('form')}
            className="rounded-xl border border-[#171717] px-8 py-3.5 text-[15px] font-medium text-[#171717] hover:bg-[#EEEAE2]"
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
        <h1 className="font-display text-4xl text-[#171717]">Your shopping bag is empty</h1>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 rounded-xl bg-[#171717] px-7 py-3.5 text-sm font-medium text-white hover:bg-[#E87532]"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#77716A] hover:text-[#171717]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to shopping</span>
      </button>

      {/* Checkout Header + Progress Indicator */}
      <div className="mb-8 flex flex-col justify-between gap-5 border-b border-[#E0D9CE] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="type-section font-display font-bold text-[#264B82]">Checkout</h1>
          <p className="mt-1 text-xs uppercase tracking-wider text-[#888888]">
            {razorpayMode === 'live_test_api'
              ? 'ONLINE PAYMENT MODE · Connected'
              : 'ONLINE PAYMENT MODE · Test Simulation (no real money charged)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium sm:gap-3">
          <span className="inline-flex items-center gap-1.5 text-[#171717]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#171717] text-[10px] text-white">
              <Check className="h-3 w-3" />
            </span>
            Bag
          </span>
          <span className="h-px w-6 bg-[#E0D9CE]" />
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E87532]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E87532] text-[10px] text-white">
              2
            </span>
            Delivery &amp; Payment
          </span>
          <span className="h-px w-6 bg-[#E0D9CE]" />
          <span className="inline-flex items-center gap-1.5 text-[#77716A]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#E0D9CE] text-[10px]">
              3
            </span>
            Confirmation
          </span>
        </div>
      </div>

      {!user && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E87532]/40 bg-[#EEEAE2] px-5 py-3.5 text-sm">
          <span>Please sign in or register before placing your order.</span>
          <button
            type="button"
            onClick={onRequireLogin}
            className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#E87532]"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {error && (
        <div
          id="checkout-error-banner"
          data-error-alert="true"
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} noValidate className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          {/* Saved Delivery Addresses */}
          {savedAddresses.length > 0 && (
            <div className="rounded-xl border border-[#E0D9CE] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#264B82]">
                  <MapPin className="h-3.5 w-3.5 text-[#264B82]" />
                  <span>Select Saved Delivery Address</span>
                </div>
                <button
                  type="button"
                  onClick={startNewAddressInCheckout}
                  className="text-xs font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-4 hover:text-[#1E293B]"
                >
                  + Add New Address
                </button>
              </div>
              <div className="mt-3 flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {savedAddresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <div
                      key={addr.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => applySavedAddress(addr)}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') {
                          ev.preventDefault();
                          applySavedAddress(addr);
                        }
                      }}
                      className={`flex w-[225px] min-h-[210px] shrink-0 snap-start cursor-pointer flex-col justify-between rounded-xl border p-4 text-left text-xs transition-colors sm:w-[235px] sm:min-h-[220px] ${
                        selected
                          ? 'border-[#264B82] bg-[#B8D8F8]/15'
                          : 'border-[#E0D9CE] bg-white hover:border-[#264B82] hover:bg-[#F7F5F0]'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="truncate font-semibold uppercase tracking-wide text-[#264B82]">
                            {addr.addressType || 'Home'}
                          </span>
                          {addr.isDefault && (
                            <span className="rounded-full bg-[#264B82] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="mt-2 truncate text-sm font-semibold text-[#1E293B]">{addr.fullName}</div>
                        <div className="mt-0.5 text-[#1E293B]">{addr.mobile}</div>
                        <div className="mt-2 line-clamp-2 leading-relaxed text-[#6B6B6B]">
                          {addr.houseNo}, {addr.street}, {addr.area}
                          {addr.landmark ? `, ${addr.landmark}` : ''}
                        </div>
                        <div className="mt-1 truncate text-[#6B6B6B]">
                          {addr.city}
                          {addr.district ? `, ${addr.district}` : ''}, {addr.state} – {addr.pincode}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E5E5] pt-2.5">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider ${
                            selected ? 'text-[#264B82]' : 'text-[#888888]'
                          }`}
                        >
                          {selected ? 'Selected' : 'Select'}
                        </span>
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              void handleSetDefaultInCheckout(addr.id);
                            }}
                            className="text-[10px] font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-2 hover:text-[#1E293B]"
                          >
                            Set Default
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Address Review Summary (when a saved address is loaded) */}
          {selectedAddressId && !editingDelivery && (
            <div className="rounded-xl border border-[#264B82] bg-[#F7F5F0] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#264B82]">
                      Delivering To ({addressType})
                    </p>
                    {savedAddresses.find((a) => a.id === selectedAddressId)?.isDefault && (
                      <span className="rounded-full bg-[#264B82] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#1E293B]">
                    {fullName} · {mobile}
                  </p>
                  <p className="mt-1 text-sm text-[#1E293B]">
                    {houseNo}, {street}, {area}
                    {landmark ? ` (Near ${landmark})` : ''}
                  </p>
                  <p className="text-sm text-[#888888]">
                    {city}
                    {district ? `, ${district}` : ''}, {stateName} – {pincode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDelivery(true)}
                  className="rounded-lg border border-[#264B82] bg-white px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-[#264B82] hover:text-white"
                >
                  Edit Details
                </button>
              </div>
            </div>
          )}

          {(editingDelivery || !selectedAddressId) && (
            <>
              {/* Step 1: Customer Details */}
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#264B82]">1. Customer Details</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input
                    id="checkout-fullname"
                    type="text"
                    required
                    placeholder="Full name *"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    id="checkout-mobile"
                    type="tel"
                    required
                    placeholder="Mobile number *"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    placeholder="Email address *"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82] sm:col-span-2"
                  />
                </div>
              </div>

              {/* Step 2: Delivery Address */}
              <div className="border-t border-[#E0D9CE] pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#264B82]">2. Delivery Address</h2>
                  <div className="flex gap-2">
                    {(['Home', 'Work', 'Other'] as const).map((typeOpt) => (
                      <button
                        key={typeOpt}
                        type="button"
                        onClick={() => setAddressType(typeOpt)}
                        className={`rounded-lg border px-3 py-1 text-[11px] font-semibold uppercase ${
                          addressType === typeOpt
                            ? 'border-[#264B82] bg-[#264B82] text-white'
                            : 'border-[#E0D9CE] text-[#888888]'
                        }`}
                      >
                        {typeOpt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input
                    id="checkout-house"
                    type="text"
                    required
                    placeholder="House / Door No. *"
                    value={houseNo}
                    onChange={(e) => setHouseNo(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    id="checkout-street"
                    type="text"
                    required
                    placeholder="Street / Road name *"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    id="checkout-area"
                    type="text"
                    required
                    placeholder="Area / Locality *"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    type="text"
                    placeholder="Landmark (optional)"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    id="checkout-city"
                    type="text"
                    required
                    placeholder="Village / Town / City *"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <input
                    type="text"
                    placeholder="District"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                  <select
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <input
                    id="checkout-pincode"
                    type="text"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    placeholder="PIN code (6 digits) *"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="h-12 rounded-lg border border-[#E0D9CE] bg-white px-3.5 text-sm outline-none focus:border-[#264B82]"
                  />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={savingAddress}
                    onClick={() => void handleSaveAddressClick()}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#264B82] px-5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
                  >
                    {savingAddress ? 'Saving...' : selectedAddressId ? 'Save Address Changes' : 'Save Address'}
                  </button>
                  {savedAddresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallback =
                          savedAddresses.find((a) => a.id === selectedAddressId) ||
                          savedAddresses.find((a) => a.isDefault) ||
                          savedAddresses[0];
                        if (fallback) applySavedAddress(fallback);
                      }}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E0D9CE] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#1E293B] hover:border-[#264B82]"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Step 3: Delivery Method */}
          <div className="border-t border-[#E0D9CE] pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">3. Delivery Method</h2>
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
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      deliveryMethod === m.id
                        ? 'border-[#171717] bg-white'
                        : 'border-[#E0D9CE] bg-transparent hover:border-[#171717]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#171717]">
                      <span>{m.label}</span>
                      <span className="tabular-nums text-[#C95F20]">{m.fee}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#77716A]">{m.sub}</p>
                  </button>
                ))}
            </div>
          </div>

          {/* Step 4: Payment Method */}
          <div className="border-t border-[#E0D9CE] pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">4. Payment Method</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('razorpay_test')}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  paymentMethod === 'razorpay_test' ? 'border-[#171717] bg-white' : 'border-[#E0D9CE]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                  <CreditCard className="h-4 w-4 text-[#E87532]" />
                  <span>Online Payment Mode</span>
                </div>
                <p className="mt-1 text-xs text-[#77716A]">UPI, Card &amp; Netbanking via Online Payment Mode. No real money charged in demo.</p>
              </button>

              {settings.codEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    paymentMethod === 'cod' ? 'border-[#171717] bg-white' : 'border-[#E0D9CE]'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#171717]">Cash on Delivery (COD)</div>
                  <p className="mt-1 text-xs text-[#77716A]">Pay upon local or courier delivery.</p>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E5E0D8] bg-[#F7F5F0] p-7 lg:sticky lg:top-24">
            <h2 className="font-display text-3xl text-[#111111]">Order Summary</h2>
            <div className="mt-4 divide-y divide-[#E5E0D8]">
              {items.map((item) => (
                <div key={item.key} className="flex justify-between gap-3 py-3.5 text-sm">
                  <div>
                    <div className="text-[15px] text-[#111111]">{item.product?.name}</div>
                    <div className="text-xs text-[#44413D]">
                      Size {item.size} · {item.color} · Qty {item.quantity}
                    </div>
                  </div>
                  <div className="shrink-0 font-medium tabular-nums text-[#111111]">
                    {formatINR((item.product?.sellingPrice || 0) * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon / Offer Code */}
            <div id="checkout-coupon-box" className="mt-5 border-t border-[#E0D9CE] pt-5 scroll-mt-28">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Promo code (e.g. VDV10, OPEN99)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  className="h-11 flex-1 rounded-lg border border-[#E0D9CE] bg-white px-3 text-xs uppercase outline-none focus:border-[#171717]"
                />
                <button
                  type="button"
                  onClick={() => setAppliedCode(couponInput.trim().toUpperCase())}
                  className="h-11 rounded-lg bg-[#171717] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#E87532]"
                >
                  Apply
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[#77716A]">
                One promotional code per order — coupon codes cannot be stacked.
              </p>
              {coupons.length > 0 && (
                <div className="mt-2.5 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {coupons.map((c) => {
                      const status = evaluateCheckoutCoupon(c);
                      const isApplied = appliedCode.toUpperCase() === c.code.toUpperCase() && status.eligible;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={!status.eligible}
                          title={status.eligible ? `Apply ${c.code}` : status.reason}
                          onClick={() => {
                            if (!status.eligible) return;
                            setCouponInput(c.code);
                            setAppliedCode(c.code);
                          }}
                          className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                            !status.eligible
                              ? 'cursor-not-allowed border-[#E5E7EB] bg-[#F3F4F6] text-[#9CA3AF] opacity-65'
                              : isApplied
                              ? 'border-[#264B82] bg-[#264B82] text-white'
                              : 'border-[#B8D8F8] bg-[#B8D8F8]/25 text-[#264B82] hover:border-[#264B82]'
                          }`}
                        >
                          {c.code}
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-1 text-[11px] text-[#6B7280]">
                    {coupons.map((c) => {
                      const status = evaluateCheckoutCoupon(c);
                      return (
                        <div key={`hint-${c.id}`} className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#374151]">{c.code}</span>
                          <span className={status.eligible ? 'text-emerald-700 font-medium' : 'text-[#9CA3AF]'}>
                            {status.eligible ? 'Eligible · Click to apply' : status.reason}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {preview?.couponError && (
                <p data-error-alert="true" className="mt-2 text-xs text-red-700">
                  {preview.couponError}
                </p>
              )}
              {preview?.appliedCoupon && (
                <p className="mt-2 text-xs font-medium text-emerald-800">
                  Applied {preview.appliedCoupon.code} — {preview.appliedCoupon.title}
                </p>
              )}
              {preview?.appliedCoupon?.requiresInstagramFollow && (
                <div className="mt-3 rounded-xl border border-[#B8D8F8] bg-[#B8D8F8]/20 p-3">
                  <label htmlFor="checkout-instagram-input" className="text-xs font-medium text-[#264B82]">
                    Instagram Handle (required for manual staff verification)
                  </label>
                  <p className="mt-1 text-[11px] text-[#555555]">
                    Applying this code does not auto-approve the promotional price. Store staff verify Instagram follow
                    {preview.appliedCoupon.requiresInstagramTagCount > 0
                      ? ` & ${preview.appliedCoupon.requiresInstagramTagCount} friend tags`
                      : ''}{' '}
                    manually before dispatch.
                  </p>
                  <input
                    id="checkout-instagram-input"
                    type="text"
                    required
                    placeholder="@yourhandle"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    className="mt-2 h-10 w-full rounded-lg border border-[#264B82] bg-white px-3 text-xs outline-none"
                  />
                </div>
              )}
            </div>

            {/* Totals (server-calculated preview) */}
            <div className="mt-5 space-y-2.5 border-t border-[#E0D9CE] pt-5 text-sm tabular-nums">
              <div className="flex justify-between text-[#77716A]">
                <span>Subtotal</span>
                <span>{formatINR(preview?.subtotal ?? 0)}</span>
              </div>
              {(preview?.discountAmount || 0) > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Discount</span>
                  <span>−{formatINR(preview?.discountAmount ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#77716A]">
                <span>Shipping</span>
                <span>{(preview?.shippingCharge ?? 0) === 0 ? 'Free' : formatINR(preview?.shippingCharge ?? 0)}</span>
              </div>
              {(preview?.taxAmount || 0) > 0 && (
                <div className="flex justify-between text-[#77716A]">
                  <span>Tax ({settings.taxPercent}%)</span>
                  <span>{formatINR(preview?.taxAmount ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E0D9CE] pt-3.5 text-lg font-semibold text-[#171717]">
                <span>Total (INR)</span>
                <span>{formatINR(preview?.totalAmount ?? 0)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placing}
              className="mt-6 h-13 w-full rounded-xl bg-[#111111] text-[13px] uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#A65B35] disabled:opacity-60"
            >
              {placing
                ? 'VALIDATING ORDER...'
                : paymentMethod === 'cod'
                ? 'PLACE COD ORDER'
                : `PAY ${formatINR(preview?.totalAmount ?? 0)} (TEST MODE)`}
            </button>

            <div className="mt-4 flex items-center gap-2 text-xs text-[#77716A]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#171717]" />
              <span>Totals, stock, and coupon discounts are verified on the server before payment.</span>
            </div>
          </div>
        </aside>
      </form>

      {/* Razorpay Demo Test-Mode Checkout Modal */}
      {testModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E0D9CE] bg-white shadow-2xl">
            <div className="bg-[#050817] px-6 py-5 text-white">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F5A623]">
                ONLINE PAYMENT MODE
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <BrandLogo variant="light" size="compact" storeName={settings.storeName} />
                <span className="text-xl font-semibold tabular-nums">{formatINR(testModal.amountPaise / 100)}</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-white/70">{testModal.razorpayOrderId}</div>
            </div>
            <div className="space-y-3.5 p-6">
              <p className="text-xs leading-relaxed text-[#77716A]">
                Complete your test transaction in Online Payment Mode using simulated server signature verification below.
              </p>
              <button
                type="button"
                disabled={verifying}
                onClick={confirmTestPaymentSuccess}
                className="h-12 w-full rounded-xl bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {verifying ? 'Verifying signature...' : 'Simulate Payment Success'}
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => confirmTestPaymentFailure('Test card declined (simulated)')}
                className="h-12 w-full rounded-xl border border-red-300 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                Simulate Payment Failure
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => confirmTestPaymentFailure('Cancelled by customer in test checkout')}
                className="w-full py-2 text-xs text-[#77716A] hover:text-[#171717]"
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
