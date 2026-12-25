import { useEffect, useState } from 'react';
import { LogOut, Package, RotateCcw, ShoppingBag, User as UserIcon } from 'lucide-react';
import type { Order, OrderStatus, SafeUser } from '../types';
import { apiFetch, formatINR } from '../lib/api';

interface Props {
  user: SafeUser | null;
  onRequireLogin: () => void;
  onLogout: () => void;
  onProfileUpdated: (user: SafeUser) => void;
  onReorderComplete: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const TRACKING_STEPS: OrderStatus[] = [
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export default function AccountView({
  user,
  onRequireLogin,
  onLogout,
  onProfileUpdated,
  onReorderComplete,
  onToast,
}: Props) {
  const [tab, setTab] = useState<'orders' | 'profile' | 'password'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadOrders = () => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => setOrders(res.orders))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) {
      setName(user.name);
      setMobile(user.mobile);
      loadOrders();
    }
  }, [user]);

  if (!user) {
    return (
      <section className="mx-auto max-w-xl px-6 py-24 text-center">
        <UserIcon className="mx-auto h-10 w-10 stroke-[1.25] text-[#66635E]" />
        <h1 className="mt-4 font-display text-3xl text-[#171717]">Customer Account</h1>
        <p className="mt-2 text-sm text-[#66635E]">Sign in to view order history, track deliveries, and manage your profile.</p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="mt-6 bg-[#171717] px-7 py-3 text-sm font-medium text-white hover:bg-[#E87532]"
        >
          Sign In / Register
        </button>
      </section>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: SafeUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, mobile }),
      });
      onProfileUpdated(res.user);
      onToast('Profile updated.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      onToast('Password updated.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not change password.', 'error');
    }
  };

  const cancelOrder = async (orderNumber: string) => {
    try {
      await apiFetch(`/api/orders/${orderNumber}/cancel`, { method: 'POST' });
      onToast('Order cancelled.', 'info');
      loadOrders();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cannot cancel order.', 'error');
    }
  };

  const requestReturn = async (orderNumber: string) => {
    try {
      await apiFetch(`/api/orders/${orderNumber}/return`, { method: 'POST' });
      onToast('Return requested. Store staff will contact you.', 'info');
      loadOrders();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cannot request return.', 'error');
    }
  };

  const reorder = async (orderNumber: string) => {
    try {
      await apiFetch(`/api/orders/${orderNumber}/reorder`, { method: 'POST' });
      onReorderComplete();
      onToast('Items added back to your bag.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reorder failed.', 'error');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD4] pb-6">
        <div>
          <p className="text-xs text-[#66635E]">My Account</p>
          <h1 className="mt-1 font-display text-3xl text-[#171717]">{user.name}</h1>
          <p className="text-xs text-[#66635E]">{user.email} · {user.mobile}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 border border-[#E2DDD4] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="mt-6 flex gap-6 border-b border-[#E2DDD4] text-sm">
        {[
          { id: 'orders' as const, label: 'Orders & Tracking' },
          { id: 'profile' as const, label: 'Profile' },
          { id: 'password' as const, label: 'Security' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`pb-3 transition-colors ${
              tab === t.id
                ? 'border-b-2 border-[#171717] font-semibold text-[#171717]'
                : 'text-[#66635E] hover:text-[#171717]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="mt-8 space-y-6">
          {loading ? (
            <div className="h-32 animate-pulse bg-[#EFECE6]" />
          ) : orders.length === 0 ? (
            <div className="border border-[#E2DDD4] bg-white py-16 text-center">
              <Package className="mx-auto h-8 w-8 stroke-[1.25] text-[#66635E]" />
              <p className="mt-3 font-display text-xl text-[#171717]">No orders yet</p>
              <p className="mt-1 text-sm text-[#66635E]">Orders you place will appear here with live status tracking.</p>
            </div>
          ) : (
            orders.map((order) => {
              const stageIdx = TRACKING_STEPS.indexOf(order.orderStatus);
              return (
                <div key={order.id} className="border border-[#E2DDD4] bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DDD4] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#66635E]">
                        <span className="font-mono font-semibold text-[#171717]">{order.orderNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{new Date(order.createdAt).toLocaleDateString('en-IN')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.orderStatus}</span>
                      </div>
                      {order.trackingNumber && (
                        <p className="mt-1 font-mono text-[11px] text-[#66635E]">Tracking: {order.trackingNumber}</p>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-base font-semibold text-[#171717]">{formatINR(order.totalAmount)}</div>
                      <div className="text-xs text-[#66635E]">
                        Payment: {order.paymentStatus} ({order.paymentMethod === 'cod' ? 'COD' : 'Razorpay Test'})
                      </div>
                    </div>
                  </div>

                  {/* Tracking Timeline */}
                  {!['Cancelled', 'Returned', 'Refunded'].includes(order.orderStatus) && (
                    <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {TRACKING_STEPS.map((stepName, i) => {
                        const done = stageIdx >= i;
                        return (
                          <div key={stepName} className="text-center">
                            <div className={`h-1.5 w-full ${done ? 'bg-[#E87532]' : 'bg-[#EFECE6]'}`} />
                            <div className={`mt-1.5 text-[10px] ${done ? 'font-semibold text-[#171717]' : 'text-[#66635E]'}`}>
                              {stepName}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-5 space-y-2 text-xs">
                    {order.items.map((it) => (
                      <div key={`${it.productId}-${it.variantId}`} className="flex justify-between">
                        <span className="text-[#4E4B46]">
                          {it.name} ({it.size}, {it.color}) × {it.quantity}
                        </span>
                        <span className="tabular-nums text-[#171717]">{formatINR(it.lineTotal)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3 border-t border-[#E2DDD4] pt-4">
                    <button
                      type="button"
                      onClick={() => reorder(order.orderNumber)}
                      className="inline-flex items-center gap-1.5 border border-[#171717] px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#EFECE6]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Reorder</span>
                    </button>
                    {!['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(
                      order.orderStatus
                    ) && (
                      <button
                        type="button"
                        onClick={() => cancelOrder(order.orderNumber)}
                        className="border border-red-300 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Cancel Order
                      </button>
                    )}
                    {order.orderStatus === 'Delivered' && (
                      <button
                        type="button"
                        onClick={() => requestReturn(order.orderNumber)}
                        className="inline-flex items-center gap-1.5 border border-[#E2DDD4] px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Request Return</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="mt-8 max-w-md space-y-4 border border-[#E2DDD4] bg-white p-6">
          <div>
            <label className="text-xs text-[#66635E]">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs text-[#66635E]">Mobile Number</label>
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="mt-1 h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
            />
          </div>
          <button type="submit" className="h-11 bg-[#171717] px-6 text-sm font-medium text-white hover:bg-[#E87532]">
            Save Profile
          </button>
        </form>
      )}

      {tab === 'password' && (
        <form onSubmit={handleChangePassword} className="mt-8 max-w-md space-y-4 border border-[#E2DDD4] bg-white p-6">
          <div>
            <label className="text-xs text-[#66635E]">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs text-[#66635E]">New Password (6+ chars)</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
            />
          </div>
          <button type="submit" className="h-11 bg-[#171717] px-6 text-sm font-medium text-white hover:bg-[#E87532]">
            Update Password
          </button>
        </form>
      )}
    </section>
  );
}
