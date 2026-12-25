import { useState } from 'react';
import { Lock, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem, SafeUser, StoreSettings } from '../types';
import { formatINR } from '../lib/api';
import { resolveProductImages } from '../lib/productImages';
import SafeImage from './SafeImage';

interface Props {
  user: SafeUser | null;
  loading?: boolean;
  items: CartItem[];
  subtotal: number;
  settings: StoreSettings;
  onContinueShopping: () => void;
  onSelectProduct: (productId: string) => void;
  onRequireAuth: () => void;
  onUpdateQty: (key: string, qty: number) => Promise<void> | void;
  onRemove: (key: string) => Promise<void> | void;
  onProceedCheckout: () => void;
}

export default function ShoppingBagPage({
  user,
  loading = false,
  items,
  subtotal,
  settings,
  onContinueShopping,
  onSelectProduct,
  onRequireAuth,
  onUpdateQty,
  onRemove,
  onProceedCheckout,
}: Props) {
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const threshold = Math.max(0, settings.freeShippingThreshold || 1499);
  const remaining = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, (subtotal / threshold) * 100) : 100;
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalSavings = items.reduce((sum, item) => {
    const reg = item.product?.regularPrice || 0;
    const sell = item.product?.sellingPrice || 0;
    return sum + Math.max(0, reg - sell) * item.quantity;
  }, 0);

  const handleQtyChange = async (item: CartItem, nextQty: number) => {
    const maxStock = Math.max(1, item.product?.stock || 1);
    const clamped = Math.max(1, Math.min(maxStock, nextQty));
    if (clamped === item.quantity) return;
    setErrorMessage('');
    setBusyKey(item.key);
    try {
      await onUpdateQty(item.key, clamped);
      setStatusAnnouncement(`Updated ${item.product?.name || 'item'} quantity to ${clamped}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update quantity.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveItem = async (item: CartItem) => {
    setErrorMessage('');
    setBusyKey(item.key);
    try {
      await onRemove(item.key);
      setStatusAnnouncement(`Removed ${item.product?.name || 'item'} from your shopping bag.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to remove item.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section
      aria-labelledby="shopping-bag-heading"
      className="min-h-[70vh] bg-white px-4 py-10 text-[#111111] sm:px-6 md:py-14"
      style={{ fontFamily: "'Helvetica Now Text', Helvetica, Arial, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-[840px]">
        {/* 1. Shopping Bag Heading */}
        <header className="mb-8">
          <h1
            id="shopping-bag-heading"
            className="text-xl font-medium uppercase tracking-[0.14em] text-[#111111] sm:text-2xl"
            style={{ fontFamily: "'Helvetica Now Text', Helvetica, Arial, sans-serif", fontWeight: 500 }}
          >
            SHOPPING BAG ({totalCount})
          </h1>
        </header>

        {/* Live polite confirmation & error announcements */}
        <div role="status" aria-live="polite" className="sr-only">
          {statusAnnouncement}
        </div>
        {statusAnnouncement && !errorMessage && (
          <div className="mb-6 border border-[#e5e5e5] bg-white px-4 py-3 text-sm text-[#555555]">
            {statusAnnouncement}
          </div>
        )}
        {errorMessage && (
          <div role="alert" className="mb-6 border border-[#ea0303] bg-white px-4 py-3 text-sm text-[#ea0303]">
            {errorMessage}
          </div>
        )}

        {/* Loading State on Refresh */}
        {loading ? (
          <div className="space-y-6 border-t border-[#e5e5e5] pt-8" aria-label="Loading shopping bag">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="flex gap-4 border-b border-[#e5e5e5] pb-6">
                <div className="aspect-[3/4] w-20 shrink-0 animate-pulse bg-[#f4f4f4] sm:w-24" />
                <div className="flex-1 space-y-3 pt-1">
                  <div className="h-3 w-48 animate-pulse bg-[#f4f4f4]" />
                  <div className="h-2.5 w-28 animate-pulse bg-[#f4f4f4]" />
                  <div className="h-8 w-28 animate-pulse bg-[#f4f4f4]" />
                </div>
              </div>
            ))}
          </div>
        ) : !user ? (
          /* Unauthenticated Cart Gate */
          <div className="border-t border-[#e5e5e5] py-16 text-center">
            <Lock className="mx-auto h-7 w-7 stroke-[1.25] text-[#666666]" />
            <h2
              className="mt-5 text-xl font-medium uppercase tracking-[0.12em] text-[#111111] sm:text-2xl"
              style={{ fontFamily: "'Helvetica Now Text', Helvetica, Arial, sans-serif", fontWeight: 500 }}
            >
              SIGN IN TO VIEW YOUR BAG
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#666666] sm:text-base">
              Register or sign in to save items, adjust quantities, and proceed to secure checkout.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onRequireAuth}
                className="min-h-[48px] w-full bg-[#111111] px-8 text-sm font-medium uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#333333] sm:w-auto"
              >
                REGISTER / SIGN IN
              </button>
              <button
                type="button"
                onClick={onContinueShopping}
                className="min-h-[48px] w-full border border-[#111111] bg-white px-8 text-sm font-medium uppercase tracking-[0.14em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-white sm:w-auto"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          /* 6. Empty Bag State */
          <div className="border-t border-[#e5e5e5] py-20 text-center">
            <ShoppingBag className="mx-auto h-8 w-8 stroke-[1.25] text-[#666666]" />
            <h2
              className="mt-5 text-xl font-medium uppercase tracking-[0.14em] text-[#111111] sm:text-2xl"
              style={{ fontFamily: "'Helvetica Now Text', Helvetica, Arial, sans-serif", fontWeight: 500 }}
            >
              YOUR BAG IS EMPTY
            </h2>
            <p className="mt-3 text-sm text-[#666666] sm:text-base">Discover pieces made for everyday living.</p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="mt-8 min-h-[48px] w-full bg-[#111111] px-10 text-sm font-medium uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#333333] sm:w-auto"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        ) : (
          <>
            {/* 2. Complimentary Shipping Message & Minimal Indicator */}
            <div className="mb-6 pb-5">
              <p className="text-sm text-[#111111] sm:text-[15px]">
                {remaining === 0
                  ? 'You have unlocked complimentary shipping.'
                  : `Add ${formatINR(remaining)} more for complimentary shipping.`}
              </p>
              <div
                role="progressbar"
                aria-label="Complimentary shipping progress"
                aria-valuemin={0}
                aria-valuemax={threshold}
                aria-valuenow={Math.min(subtotal, threshold)}
                className="mt-2.5 h-[2px] w-full bg-[#e5e5e5]"
              >
                <div
                  className="h-full bg-[#111111] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* 3. Cart Product List */}
            <ul aria-label="Shopping bag items" className="divide-y divide-[#e5e5e5] border-t border-[#e5e5e5]">
              {items.map((item) => {
                const unitPrice = item.product?.sellingPrice || 0;
                const regPrice = item.product?.regularPrice || 0;
                const lineTotal = unitPrice * item.quantity;
                const lineSavings = Math.max(0, regPrice - unitPrice) * item.quantity;
                const maxStock = Math.max(1, item.product?.stock || 1);
                const imgUrl = resolveProductImages({
                  id: item.productId,
                  images: item.product?.image ? [item.product.image] : [],
                })[0];
                const isBusy = busyKey === item.key;

                return (
                  <li key={item.key} className="flex gap-4 py-6 sm:gap-6">
                    {/* Product Image */}
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item.productId)}
                      className="aspect-[3/4] w-22 shrink-0 overflow-hidden bg-[#f7f7f7] sm:w-24"
                      aria-label={`View ${item.product?.name || 'product'}`}
                    >
                      <SafeImage
                        src={imgUrl || ''}
                        alt={item.product?.name || 'Product'}
                        className="h-full w-full object-cover object-center"
                      />
                    </button>

                    {/* Product Information */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(item.productId)}
                            className="text-left text-base font-medium uppercase leading-snug tracking-[0.04em] text-[#111111] transition-colors hover:text-[#666666] sm:text-[17px]"
                          >
                            {item.product?.name || 'Item'}
                          </button>
                          <p className="mt-1.5 text-xs uppercase tracking-[0.08em] text-[#666666] sm:text-[13px]">
                            SIZE {item.size} <span aria-hidden="true">|</span> {item.color.toUpperCase()}
                          </p>
                          {maxStock <= 3 && (
                            <p className="mt-1 text-xs uppercase tracking-[0.06em] text-[#ea0303]">
                              Only {maxStock} left in stock
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRemoveItem(item)}
                          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 px-2 text-xs uppercase tracking-[0.1em] text-[#666666] transition-colors hover:text-[#111111] disabled:opacity-40 sm:text-[13px]"
                          aria-label={`Remove ${item.product?.name || 'item'} from bag`}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="hidden sm:inline">REMOVE</span>
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                        {/* Quantity Control */}
                        <div className="inline-flex items-center border border-[#d4d4d4] bg-white">
                          <button
                            type="button"
                            disabled={isBusy || item.quantity <= 1}
                            onClick={() => void handleQtyChange(item, item.quantity - 1)}
                            className="flex h-11 w-11 items-center justify-center text-[#111111] transition-colors hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Decrease quantity of ${item.product?.name || 'item'}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span
                            className="min-w-[40px] text-center text-sm tabular-nums text-[#111111] sm:text-[15px]"
                            aria-label={`Quantity: ${item.quantity}`}
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy || item.quantity >= maxStock}
                            onClick={() => void handleQtyChange(item, item.quantity + 1)}
                            className="flex h-11 w-11 items-center justify-center text-[#111111] transition-colors hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Increase quantity of ${item.product?.name || 'item'}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Item Price & Savings */}
                        <div className="text-right tabular-nums">
                          <div className="text-base font-medium text-[#111111] sm:text-lg">{formatINR(lineTotal)}</div>
                          {lineSavings > 0 && (
                            <div className="mt-0.5 text-xs text-[#ea0303] sm:text-sm">
                              Savings: {formatINR(lineSavings)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* 4. Price Summary (neatly beneath product list) */}
            <div className="border-t border-[#e5e5e5] pt-6">
              <div className="space-y-3 text-sm tabular-nums sm:text-[15px]">
                {totalSavings > 0 && (
                  <div className="flex items-center justify-between text-[#ea0303]">
                    <span className="text-sm uppercase tracking-[0.1em] sm:text-[15px]">SAVINGS</span>
                    <span>−{formatINR(totalSavings)}</span>
                  </div>
                )}

                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-base font-medium uppercase tracking-[0.12em] text-[#111111] sm:text-lg">
                    SUBTOTAL
                  </span>
                  <span className="text-base font-medium text-[#111111] sm:text-lg">{formatINR(subtotal)}</span>
                </div>
              </div>

              {/* 5. Checkout Action */}
              <div className="mt-6">
                <button
                  type="button"
                  onClick={onProceedCheckout}
                  className="flex min-h-[52px] w-full items-center justify-center bg-black px-6 text-sm font-medium uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#262626]"
                >
                  CONTINUE TO CHECKOUT
                </button>
                <p className="mt-3 text-center text-xs tracking-[0.04em] text-[#666666] sm:text-[13px]">
                  Secure checkout · Easy order tracking
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
