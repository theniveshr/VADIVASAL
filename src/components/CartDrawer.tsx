import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, StoreSettings } from '../types';
import { formatINR } from '../lib/api';
import SafeImage from './SafeImage';

interface Props {
  open: boolean;
  items: CartItem[];
  subtotal: number;
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (key: string, qty: number) => void;
  onRemove: (key: string) => void;
  onProceedCheckout: () => void;
}

export default function CartDrawer({
  open,
  items,
  subtotal,
  settings,
  onClose,
  onUpdateQty,
  onRemove,
  onProceedCheckout,
}: Props) {
  const remaining = Math.max(0, settings.freeShippingThreshold - subtotal);
  const progress = Math.min(100, (subtotal / Math.max(1, settings.freeShippingThreshold)) * 100);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/45"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#F8F6F1] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2DDD4] px-6 py-5">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5" />
                <h2 className="font-display text-xl text-[#171717]">Shopping Bag</h2>
                <span className="text-xs text-[#66635E] tabular-nums">({items.reduce((s, i) => s + i.quantity, 0)})</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center hover:bg-[#EFECE6]"
                aria-label="Close shopping bag"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {items.length > 0 && (
              <div className="border-b border-[#E2DDD4] bg-white px-6 py-3">
                <p className="text-xs text-[#4E4B46]">
                  {remaining === 0
                    ? 'You unlocked free shipping on this order.'
                    : `Add ${formatINR(remaining)} more for free shipping.`}
                </p>
                <div className="mt-2 h-1 w-full bg-[#EFECE6]">
                  <div
                    className="h-full bg-[#E87532] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-10 w-10 stroke-[1.25] text-[#66635E]" />
                  <p className="mt-4 font-display text-xl text-[#171717]">Your bag is empty</p>
                  <p className="mt-1 text-sm text-[#66635E]">Explore men’s shirts, kids’ wear, and Shoe Mart footwear.</p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 bg-[#171717] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#E87532]"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {items.map((item) => (
                    <div key={item.key} className="flex gap-4 border-b border-[#E2DDD4] pb-5">
                      <div className="h-24 w-20 shrink-0 overflow-hidden bg-[#EFECE6]">
                        <SafeImage
                          src={item.product?.image || ''}
                          alt={item.product?.name || 'Product'}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-medium leading-snug text-[#171717]">
                            {item.product?.name || 'Item'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemove(item.key)}
                            className="text-[#66635E] hover:text-[#171717]"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#66635E]">
                          <span>Size {item.size}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.color}</span>
                        </div>
                        <div className="mt-auto flex items-center justify-between pt-3">
                          <div className="flex items-center border border-[#E2DDD4] bg-white">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, Math.max(1, item.quantity - 1))}
                              className="flex h-7 w-7 items-center justify-center hover:bg-[#EFECE6]"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center text-xs tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(item.key, Math.min(item.product?.stock || 10, item.quantity + 1))
                              }
                              className="flex h-7 w-7 items-center justify-center hover:bg-[#EFECE6]"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold tabular-nums text-[#171717]">
                            {formatINR((item.product?.sellingPrice || 0) * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#E2DDD4] bg-white px-6 py-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[#66635E]">Subtotal</span>
                  <span className="text-lg font-semibold tabular-nums text-[#171717]">{formatINR(subtotal)}</span>
                </div>
                <p className="mt-1 text-xs text-[#66635E]">Discounts & shipping calculated at checkout.</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onProceedCheckout();
                  }}
                  className="mt-4 h-12 w-full bg-[#171717] text-sm font-medium text-white transition-colors hover:bg-[#E87532]"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
