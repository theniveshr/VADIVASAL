import { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Database,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  Address,
  AdminLoginHistoryRecord,
  AuditLogRecord,
  Category,
  Coupon,
  NewsletterRecord,
  Order,
  PaymentRecord,
  Product,
  ReturnRequestRecord,
  Role,
  SafeUser,
  StoreSettings,
  SupportTicketRecord,
} from '../../types';
import { apiFetch, formatINR } from '../../lib/api';
import {
  downloadCsv,
  ROLE_META,
  statusBadgeClass,
  type AdminNotification,
  type AdminTab,
  type OverviewData,
} from './adminUtils';

/* ========================================================================== */
/* 5. OFFERS & COUPONS                                                        */
/* ========================================================================== */
export function AdminOffersSection({
  coupons,
  orders,
  products,
  categories,
  openCreateExternal,
  onConsumeOpenCreate,
  onRefresh,
  onToast,
}: {
  coupons: Coupon[];
  orders: Order[];
  products: Product[];
  categories: Category[];
  openCreateExternal?: boolean;
  onConsumeOpenCreate?: () => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    type: 'percentage' as Coupon['type'],
    value: 10,
    minPurchase: 0,
    maxDiscount: 500,
    perCustomerLimit: 1,
    newCustomerOnly: false,
    freeShipping: false,
    scope: 'all' as Coupon['scope'],
    targetCategory: 'men',
    requiresInstagramFollow: false,
    requiresInstagramTagCount: 0,
    terms: 'Valid on eligible items while stock lasts.',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    usageLimit: 200,
    active: true,
  });

  if (openCreateExternal && !modalOpen) {
    setEditing(null);
    setModalOpen(true);
    onConsumeOpenCreate?.();
  }

  const openModal = (cp?: Coupon) => {
    setEditing(cp || null);
    setForm({
      code: cp?.code || '',
      title: cp?.title || '',
      description: cp?.description || '',
      type: cp?.type || 'percentage',
      value: cp?.value ?? 10,
      minPurchase: cp?.minPurchase ?? 0,
      maxDiscount: cp?.maxDiscount ?? 500,
      perCustomerLimit: cp?.perCustomerLimit ?? 1,
      newCustomerOnly: Boolean(cp?.newCustomerOnly),
      freeShipping: Boolean(cp?.freeShipping),
      scope: cp?.scope || 'all',
      targetCategory: cp?.targetCategory || 'men',
      requiresInstagramFollow: Boolean(cp?.requiresInstagramFollow),
      requiresInstagramTagCount: cp?.requiresInstagramTagCount ?? 0,
      terms: cp?.terms || 'Valid on eligible items while stock lasts.',
      startDate: cp?.startDate?.slice(0, 10) || new Date().toISOString().slice(0, 10),
      endDate: cp?.endDate?.slice(0, 10) || new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
      usageLimit: cp?.usageLimit ?? 200,
      active: cp?.active ?? true,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      code: form.code.toUpperCase().trim(),
      value: Number(form.value),
      minPurchase: Number(form.minPurchase),
      maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
      perCustomerLimit: form.perCustomerLimit ? Number(form.perCustomerLimit) : undefined,
      requiresInstagramTagCount: Number(form.requiresInstagramTagCount),
      usageLimit: Number(form.usageLimit),
    };
    try {
      if (editing) {
        await apiFetch(`/api/admin/coupons/${editing.id}`, { method: 'PUT', scope: 'admin', body: JSON.stringify(payload) });
        onToast('Coupon updated.', 'success');
      } else {
        await apiFetch('/api/admin/coupons', { method: 'POST', scope: 'admin', body: JSON.stringify(payload) });
        onToast('Coupon created.', 'success');
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save coupon.', 'error');
    }
  };

  const toggleActive = async (cp: Coupon) => {
    await apiFetch(`/api/admin/coupons/${cp.id}`, {
      method: 'PUT',
      scope: 'admin',
      body: JSON.stringify({ active: !cp.active }),
    });
    onToast(`${cp.code} ${!cp.active ? 'activated' : 'paused'}.`, 'info');
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Offers &amp; Coupons</h1>
          <p className="text-xs text-[#64748B]">Configure reopening drops, percentage discounts, free shipping, and Instagram verification rules.</p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#356AE6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172B4D]"
        >
          <Plus className="h-4 w-4" />
          <span>New Coupon</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {coupons.map((c) => {
          const matchingOrders = orders.filter((o) => o.couponCode?.toUpperCase() === c.code.toUpperCase() && o.orderStatus !== 'Cancelled');
          const discountedRev = matchingOrders.reduce((s, o) => s + o.totalAmount, 0);
          const totalDiscountGiven = matchingOrders.reduce((s, o) => s + o.discountAmount, 0);
          return (
            <div key={c.id} className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded-md bg-[#172B4D] px-2.5 py-1 font-mono text-xs font-bold text-white">{c.code}</span>
                  <span className={`ml-2 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(c.active ? 'active' : 'inactive')}`}>
                    {c.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleActive(c)}
                    className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#172B4D]"
                  >
                    {c.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(c)}
                    className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#172B4D]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE', scope: 'admin' });
                      onToast(`Deleted ${c.code}.`, 'info');
                      onRefresh();
                    }}
                    className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#DC4545]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#172B4D]">{c.title}</h3>
              <p className="mt-1 text-xs text-[#64748B]">{c.description}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-[#F7F8FA] p-3 text-[11px]">
                <div><span className="text-[#64748B]">Used</span><div className="font-bold text-[#172B4D]">{c.usedCount} / {c.usageLimit}</div></div>
                <div><span className="text-[#64748B]">Order Rev</span><div className="font-bold text-[#172B4D]">{formatINR(discountedRev)}</div></div>
                <div><span className="text-[#64748B]">Discounts</span><div className="font-bold text-[#16A36A]">{formatINR(totalDiscountGiven)}</div></div>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-[#64748B]">
                <span>Min: {formatINR(c.minPurchase)}</span>
                {c.requiresInstagramFollow && <span>· IG Follow Required</span>}
                {c.newCustomerOnly && <span>· New Customers Only</span>}
                <span>· Ends {c.endDate.slice(0, 10)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setModalOpen(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleSave} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 text-xs">
            <h2 className="text-base font-bold text-[#172B4D]">{editing ? `Edit Coupon ${editing.code}` : 'Create Coupon'}</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold">Code *</label>
                <input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 font-mono" />
              </div>
              <div>
                <label className="block font-semibold">Discount Type *</label>
                <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as Coupon['type'] }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                  <option value="special_price">Special Item Price (₹)</option>
                  <option value="free_shipping">Free Shipping</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold">Title *</label>
                <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold">Description *</label>
                <input required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Value</label>
                <input type="number" min={0} value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: Number(e.target.value) }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Min Purchase (₹)</label>
                <input type="number" min={0} value={form.minPurchase} onChange={(e) => setForm((f) => ({ ...f, minPurchase: Number(e.target.value) }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Max Discount Limit (₹)</label>
                <input type="number" min={0} value={form.maxDiscount} onChange={(e) => setForm((f) => ({ ...f, maxDiscount: Number(e.target.value) }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Per-Customer Limit</label>
                <input type="number" min={1} value={form.perCustomerLimit} onChange={(e) => setForm((f) => ({ ...f, perCustomerLimit: Number(e.target.value) }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Start Date</label>
                <input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">End Date</label>
                <input type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Scope</label>
                <select value={form.scope} onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value as Coupon['scope'] }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3">
                  <option value="all">All Products</option>
                  <option value="category">Specific Category</option>
                  <option value="product">Specific Products ({products.length})</option>
                </select>
              </div>
              {form.scope === 'category' && (
                <div>
                  <label className="block font-semibold">Target Category</label>
                  <select value={form.targetCategory} onChange={(e) => setForm((f) => ({ ...f, targetCategory: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3">
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>{cat.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-2">
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={form.newCustomerOnly} onChange={(e) => setForm((f) => ({ ...f, newCustomerOnly: e.target.checked }))} /> New Customers Only</label>
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={form.freeShipping} onChange={(e) => setForm((f) => ({ ...f, freeShipping: e.target.checked }))} /> Includes Free Shipping</label>
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={form.requiresInstagramFollow} onChange={(e) => setForm((f) => ({ ...f, requiresInstagramFollow: e.target.checked }))} /> Require IG Verification</label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#172B4D] px-5 py-2 font-semibold text-white">Save Offer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 6. CUSTOMERS MANAGEMENT                                                    */
/* ========================================================================== */
export function AdminCustomersSection({
  customers,
  globalSearch,
  onRefresh,
  onToast,
}: {
  customers: Array<SafeUser & { orderCount: number; totalSpent: number; addressCount?: number }>;
  globalSearch: string;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<'all' | 'repeat' | 'new' | 'blocked'>('all');
  const [detailCustomer, setDetailCustomer] = useState<{ customer: SafeUser; orders: Order[]; addresses: Address[] } | null>(null);

  const effectiveQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (segment === 'repeat' && c.orderCount < 2) return false;
      if (segment === 'new' && c.orderCount !== 0) return false;
      if (segment === 'blocked' && c.active) return false;
      if (effectiveQuery) {
        const hay = `${c.name} ${c.email} ${c.mobile}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [customers, segment, effectiveQuery]);

  const openProfile = async (id: string) => {
    try {
      const res = await apiFetch<{ customer: SafeUser; orders: Order[]; addresses: Address[] }>(
        `/api/admin/customers/${id}`,
        { scope: 'admin' }
      );
      setDetailCustomer(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load customer profile.', 'error');
    }
  };

  const toggleStatus = async (c: SafeUser) => {
    try {
      await apiFetch(`/api/admin/customers/${c.id}/status`, {
        method: 'PATCH',
        scope: 'admin',
        body: JSON.stringify({ active: !c.active }),
      });
      onToast(`${c.name} ${!c.active ? 'unblocked' : 'blocked'}.`, 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Customers Directory</h1>
          <p className="text-xs text-[#64748B]">View customer spend, order history, and account status (passwords and sensitive credentials are never exposed).</p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `vadivasal-customers-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Name', 'Email', 'Mobile', 'Registered', 'Orders', 'Total Spent', 'Status'],
              filtered.map((c) => [c.name, c.email, c.mobile, c.createdAt.slice(0, 10), c.orderCount, c.totalSpent, c.active ? 'Active' : 'Blocked'])
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer name, email, mobile..."
            className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] pl-8 pr-3 text-xs outline-none focus:border-[#356AE6]"
          />
        </div>
        <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'repeat', label: 'Repeat Buyers' },
            { id: 'new', label: 'No Orders Yet' },
            { id: 'blocked', label: 'Blocked' },
          ].map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSegment(seg.id as typeof segment)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${segment === seg.id ? 'bg-white text-[#172B4D] shadow-xs' : 'text-[#64748B]'}`}
            >
              {seg.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Total Spend</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">No customers match this filter.</td></tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F7F8FA]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#172B4D]">{c.name}</div>
                      <div className="text-[11px] text-[#64748B]">{c.email} · {c.mobile}</div>
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{new Date(c.createdAt).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3 font-semibold text-[#172B4D]">{c.orderCount}</td>
                    <td className="px-4 py-3 font-bold text-[#172B4D]">{formatINR(c.totalSpent)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(c.active ? 'active' : 'blocked')}`}>
                        {c.active ? 'Active' : 'Blocked'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button type="button" onClick={() => void openProfile(c.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#172B4D]">
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        <button type="button" onClick={() => void toggleStatus(c)} className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#DC4545]">
                          {c.active ? 'Block' : 'Unblock'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setDetailCustomer(null)}>
          <div onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 text-xs">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">{detailCustomer.customer.name}</h2>
                <p className="text-[#64748B]">{detailCustomer.customer.email} · {detailCustomer.customer.mobile}</p>
              </div>
              <button type="button" onClick={() => setDetailCustomer(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 space-y-5">
              <div>
                <h3 className="font-bold uppercase tracking-wider text-[#172B4D]">Saved Addresses ({detailCustomer.addresses.length})</h3>
                <div className="mt-2 space-y-2">
                  {detailCustomer.addresses.map((a) => (
                    <div key={a.id} className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                      <div className="font-semibold">{a.fullName} ({a.addressType || 'Home'}) {a.isDefault ? '· Default' : ''}</div>
                      <div className="text-[#64748B]">{a.houseNo}, {a.street}, {a.area}, {a.city}, {a.state} - {a.pincode}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-bold uppercase tracking-wider text-[#172B4D]">Order History ({detailCustomer.orders.length})</h3>
                <div className="mt-2 divide-y divide-[#F1F5F9] rounded-xl border border-[#E5E7EB]">
                  {detailCustomer.orders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between p-3">
                      <div>
                        <div className="font-mono font-bold text-[#172B4D]">{o.orderNumber}</div>
                        <div className="text-[#64748B]">{new Date(o.createdAt).toLocaleDateString('en-IN')} · {o.orderStatus}</div>
                      </div>
                      <span className="font-bold text-[#172B4D]">{formatINR(o.totalAmount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 7. PAYMENTS & REFUNDS                                                      */
/* ========================================================================== */
export function AdminPaymentsSection({
  payments,
  returnsList,
  role,
  onRefresh,
  onToast,
}: {
  payments: PaymentRecord[];
  returnsList: ReturnRequestRecord[];
  role: Role;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'failed' | 'refunded' | 'pending'>('all');
  const [refundTarget, setRefundTarget] = useState<PaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundNote, setRefundNote] = useState('Customer return / order refund');

  const canRefund = role === 'super_admin' || role === 'admin' || role === 'finance_manager';

  const filtered = useMemo(
    () => payments.filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter)),
    [payments, statusFilter]
  );

  const paidTotal = payments.filter((p) => p.status === 'paid' || p.status === 'refunded').reduce((s, p) => s + p.amount, 0);
  const refundedTotal = payments.reduce((s, p) => s + (p.refundedAmount ?? (p.status === 'refunded' ? p.amount : 0)), 0);
  const failedCount = payments.filter((p) => p.status === 'failed').length;

  const submitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      await apiFetch(`/api/admin/payments/${refundTarget.id}/refund`, {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify({ amount: Number(refundAmount), note: refundNote }),
      });
      onToast(`Refund of ${formatINR(refundAmount)} processed.`, 'success');
      setRefundTarget(null);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Refund failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Payments &amp; Reconciliation</h1>
          <p className="text-xs text-[#64748B]">Razorpay test transactions, payment reconciliation, and full or partial refunds.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `vadivasal-payments-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Order Number', 'Razorpay Payment ID', 'Razorpay Order ID', 'Customer', 'Method', 'Amount', 'Status', 'Refunded', 'Date'],
              filtered.map((p) => [
                p.orderNumber,
                p.razorpayPaymentId || p.id,
                p.razorpayOrderId || '',
                p.customerName,
                p.method,
                p.amount,
                p.status,
                p.refundedAmount || 0,
                p.createdAt,
              ])
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Report CSV</span>
        </button>
      </div>

      {/* Reconciliation Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-3.5 sm:p-4">
          <div className="truncate text-xs text-[#64748B]">Gross Collected (Gateway)</div>
          <div className="mt-1 truncate text-lg font-bold text-[#172B4D] sm:text-xl">{formatINR(paidTotal)}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-3.5 sm:p-4">
          <div className="truncate text-xs text-[#64748B]">Total Refunded</div>
          <div className="mt-1 truncate text-lg font-bold text-[#DC4545] sm:text-xl">{formatINR(refundedTotal)}</div>
        </div>
        <div className="col-span-2 min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-3.5 sm:col-span-1 sm:p-4">
          <div className="truncate text-xs text-[#64748B]">Open Return / Failure Alerts</div>
          <div className="mt-1 text-lg font-bold text-[#172B4D] sm:text-xl">{failedCount} failed · {returnsList.filter((r) => r.refundStatus === 'Pending').length} pending refunds</div>
        </div>
      </div>

      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[#E5E7EB] bg-white p-1">
        {(['all', 'paid', 'failed', 'refunded', 'pending'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold uppercase sm:px-3 ${statusFilter === st ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Order / Razorpay IDs</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Refund</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((p) => {
                const refundable = Math.max(0, p.amount - (p.refundedAmount || 0));
                return (
                  <tr key={p.id} className="hover:bg-[#F7F8FA]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#172B4D]">{p.orderNumber}</div>
                      <div className="font-mono text-[11px] text-[#64748B]">{p.razorpayPaymentId || p.id}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#172B4D]">{p.customerName}</td>
                    <td className="px-4 py-3 uppercase text-[#64748B]">{p.method.replace('_', ' ')}</td>
                    <td className="px-4 py-3 font-bold text-[#172B4D]">
                      {formatINR(p.amount)}
                      {(p.refundedAmount || 0) > 0 && (
                        <div className="text-[11px] font-normal text-[#DC4545]">Refunded: {formatINR(p.refundedAmount!)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(p.status)}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canRefund && p.status === 'paid' && refundable > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setRefundTarget(p);
                            setRefundAmount(refundable);
                          }}
                          className="rounded-lg border border-[#DC4545] px-3 py-1 text-[11px] font-semibold text-[#DC4545] hover:bg-[#DC4545] hover:text-white"
                        >
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setRefundTarget(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submitRefund} className="w-full max-w-md rounded-2xl bg-white p-6 text-xs">
            <h3 className="text-base font-bold text-[#172B4D]">Initiate Refund — {refundTarget.orderNumber}</h3>
            <p className="mt-1 text-[#64748B]">Supports full or partial refund up to paid balance ({formatINR(refundTarget.amount - (refundTarget.refundedAmount || 0))}).</p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold">Refund Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  max={refundTarget.amount - (refundTarget.refundedAmount || 0)}
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold">Reason / Note *</label>
                <input required value={refundNote} onChange={(e) => setRefundNote(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#DC4545] px-5 py-2 font-semibold text-white">Process Refund</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 8. ANALYTICS & REPORTS                                                     */
/* ========================================================================== */
export function AdminAnalyticsSection({
  overview,
  orders,
  coupons,
}: {
  overview: OverviewData | null;
  orders: Order[];
  coupons: Coupon[];
}) {
  const deptData = overview?.charts.categoryPerformance || [];

  const handleExportSalesReport = () => {
    downloadCsv(
      `vadivasal-sales-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Period / Date', 'Order Count', 'Gross Revenue (INR)', 'Discounts (INR)', 'Net Revenue (INR)'],
      orders.map((o) => [
        o.createdAt.slice(0, 10),
        1,
        o.subtotal + o.shippingCharge,
        o.discountAmount,
        o.totalAmount,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Analytics &amp; Sales Reports</h1>
          <p className="text-xs text-[#64748B]">Department attribution, product sales rankings, and exportable financial statements.</p>
        </div>
        <button
          type="button"
          onClick={handleExportSalesReport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172B4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#356AE6]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Sales CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-sm font-semibold text-[#172B4D]">Department Revenue Breakdown (INR)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip formatter={(v) => formatINR(Number(v))} />
                <Bar dataKey="revenue" fill="#356AE6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-sm font-semibold text-[#172B4D]">Campaign &amp; Coupon Attribution</h2>
          <div className="mt-4 divide-y divide-[#F1F5F9] text-xs">
            {coupons.map((cp) => {
              const uses = orders.filter((o) => o.couponCode?.toUpperCase() === cp.code.toUpperCase() && o.orderStatus !== 'Cancelled');
              const rev = uses.reduce((s, o) => s + o.totalAmount, 0);
              return (
                <div key={cp.id} className="flex items-center justify-between py-3">
                  <div>
                    <span className="font-mono font-bold text-[#172B4D]">{cp.code}</span>
                    <span className="ml-2 text-[#64748B]">{cp.title}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#172B4D]">{formatINR(rev)}</div>
                    <div className="text-[11px] text-[#64748B]">{uses.length} order(s)</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 9. STORE SETTINGS & BACKUP                                                 */
/* ========================================================================== */
export function AdminSettingsSection({
  settings,
  role,
  onSettingsUpdated,
  onToast,
}: {
  settings: StoreSettings;
  role: Role;
  onSettingsUpdated: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [section, setSection] = useState<'general' | 'shipping' | 'policies' | 'seo' | 'backup'>('general');
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify(draft),
      });
      onToast('Store settings saved.', 'success');
      onSettingsUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await apiFetch<{ backup: unknown }>('/api/admin/backup', { scope: 'admin' });
      const blob = new Blob([JSON.stringify(res.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vadivasal-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('Store JSON backup downloaded.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Backup download failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#172B4D]">Store Settings</h1>
        <p className="text-xs text-[#64748B]">Configure store identity, shipping rates, GST, alerts, policies, SEO, and backups.</p>
      </div>

      <div className="inline-flex flex-wrap rounded-xl border border-[#E5E7EB] bg-white p-1">
        {[
          { id: 'general', label: 'General & Contact' },
          { id: 'shipping', label: 'Shipping, Tax & Stock' },
          { id: 'policies', label: 'Policies' },
          { id: 'seo', label: 'SEO, Alerts & Maintenance' },
          ...(role === 'super_admin' ? [{ id: 'backup', label: 'Backup' }] : []),
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id as typeof section)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${section === s.id ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {section !== 'backup' ? (
        <form onSubmit={saveSettings} className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-xs">
          {section === 'general' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label className="block font-semibold">Store Name</label><input value={draft.storeName} onChange={(e) => setDraft({ ...draft, storeName: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Logo Text</label><input value={draft.logoText} onChange={(e) => setDraft({ ...draft, logoText: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Support Email</label><input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="support@vadivasal.store" className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">WhatsApp Number</label><input value={draft.whatsappNumber} onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div className="sm:col-span-2"><label className="block font-semibold">Showroom Address</label><input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Opening Hours</label><input value={draft.openingHours} onChange={(e) => setDraft({ ...draft, openingHours: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Support Working Days</label><input value={draft.workingDaysNote || ''} onChange={(e) => setDraft({ ...draft, workingDaysNote: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Instagram Handle</label><input value={draft.instagramHandle} onChange={(e) => setDraft({ ...draft, instagramHandle: e.target.value, socialLinks: { instagramHandle: e.target.value, instagramUrl: draft.socialLinks?.instagramUrl ?? draft.instagramUrl, instagramEnabled: draft.socialLinks?.instagramEnabled ?? true, whatsappEnabled: draft.socialLinks?.whatsappEnabled ?? true, facebookUrl: draft.socialLinks?.facebookUrl, youtubeUrl: draft.socialLinks?.youtubeUrl } })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Official Instagram Profile URL</label><input value={draft.instagramUrl} onChange={(e) => setDraft({ ...draft, instagramUrl: e.target.value, socialLinks: { instagramHandle: draft.socialLinks?.instagramHandle ?? draft.instagramHandle, instagramUrl: e.target.value, instagramEnabled: draft.socialLinks?.instagramEnabled ?? true, whatsappEnabled: draft.socialLinks?.whatsappEnabled ?? true, facebookUrl: draft.socialLinks?.facebookUrl, youtubeUrl: draft.socialLinks?.youtubeUrl } })} placeholder="https://instagram.com/..." className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div className="sm:col-span-2"><label className="block font-semibold">Contact Us Introduction Text</label><textarea rows={2} value={draft.contactIntro || ''} onChange={(e) => setDraft({ ...draft, contactIntro: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={draft.whatsappEnabled ?? true} onChange={(e) => setDraft({ ...draft, whatsappEnabled: e.target.checked })} /> Enable WhatsApp Contact Button</label>
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={draft.socialLinks?.instagramEnabled ?? true} onChange={(e) => setDraft({ ...draft, socialLinks: { instagramHandle: draft.socialLinks?.instagramHandle ?? draft.instagramHandle, instagramUrl: draft.socialLinks?.instagramUrl ?? draft.instagramUrl, instagramEnabled: e.target.checked, whatsappEnabled: draft.socialLinks?.whatsappEnabled ?? true, facebookUrl: draft.socialLinks?.facebookUrl, youtubeUrl: draft.socialLinks?.youtubeUrl } })} /> Show Instagram in Footer</label>
              </div>
            </div>
          )}

          {section === 'shipping' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label className="block font-semibold">Free Shipping Threshold (₹)</label><input type="number" value={draft.freeShippingThreshold} onChange={(e) => setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Standard Shipping Charge (₹)</label><input type="number" value={draft.standardShippingCharge} onChange={(e) => setDraft({ ...draft, standardShippingCharge: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Local Delivery Charge (₹)</label><input type="number" value={draft.localDeliveryCharge} onChange={(e) => setDraft({ ...draft, localDeliveryCharge: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">GST / Tax Rate (%)</label><input type="number" min={0} max={28} value={draft.taxPercent} onChange={(e) => setDraft({ ...draft, taxPercent: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Estimated Standard Delivery</label><input value={draft.estimatedDeliveryStandard} onChange={(e) => setDraft({ ...draft, estimatedDeliveryStandard: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Estimated Local Delivery</label><input value={draft.estimatedDeliveryLocal} onChange={(e) => setDraft({ ...draft, estimatedDeliveryLocal: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Low Stock Alert Threshold (Units)</label><input type="number" min={1} max={100} value={draft.lowStockThreshold ?? 5} onChange={(e) => setDraft({ ...draft, lowStockThreshold: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div className="flex flex-wrap items-center gap-4 pt-5">
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={draft.codEnabled} onChange={(e) => setDraft({ ...draft, codEnabled: e.target.checked })} /> COD Enabled</label>
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={draft.pickupEnabled} onChange={(e) => setDraft({ ...draft, pickupEnabled: e.target.checked })} /> Store Pickup Enabled</label>
                <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={Boolean(draft.shippingConfig?.expressAvailable)} onChange={(e) => setDraft({ ...draft, shippingConfig: { availableLocations: draft.shippingConfig?.availableLocations || '', orderProcessingTime: draft.shippingConfig?.orderProcessingTime || '', expressAvailable: e.target.checked, expressCharge: draft.shippingConfig?.expressCharge ?? 149, estimatedDeliveryExpress: draft.shippingConfig?.estimatedDeliveryExpress || '', restrictions: draft.shippingConfig?.restrictions || '', addressChangePolicy: draft.shippingConfig?.addressChangePolicy || '', delayedShipmentInfo: draft.shippingConfig?.delayedShipmentInfo || '' } })} /> Express Enabled</label>
              </div>
              <div className="sm:col-span-2"><label className="block font-semibold">Serviceable PIN Codes (comma-separated)</label><input value={draft.serviceablePincodes.join(', ')} onChange={(e) => setDraft({ ...draft, serviceablePincodes: e.target.value.split(',').map((p) => p.trim()).filter(Boolean) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div className="sm:col-span-2"><label className="block font-semibold">Available Delivery Locations</label><textarea rows={2} value={draft.shippingConfig?.availableLocations || ''} onChange={(e) => setDraft({ ...draft, shippingConfig: { ...(draft.shippingConfig!), availableLocations: e.target.value } })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div className="sm:col-span-2"><label className="block font-semibold">Order Processing Time</label><input value={draft.shippingConfig?.orderProcessingTime || ''} onChange={(e) => setDraft({ ...draft, shippingConfig: { ...(draft.shippingConfig!), orderProcessingTime: e.target.value } })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div className="sm:col-span-2"><label className="block font-semibold">Delayed / Address Change Policy</label><textarea rows={2} value={draft.shippingConfig?.delayedShipmentInfo || ''} onChange={(e) => setDraft({ ...draft, shippingConfig: { ...(draft.shippingConfig!), delayedShipmentInfo: e.target.value } })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
            </div>
          )}

          {section === 'policies' && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="block font-semibold">Return Window (Days)</label><input type="number" min={0} max={60} value={draft.returnPolicyDays} onChange={(e) => setDraft({ ...draft, returnPolicyDays: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              </div>
              <div><label className="block font-semibold">Return Policy Summary</label><textarea rows={2} value={draft.returnPolicyText} onChange={(e) => setDraft({ ...draft, returnPolicyText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div><label className="block font-semibold">Eligible Products Note</label><textarea rows={2} value={draft.returnsConfig?.eligibleProductsNote || ''} onChange={(e) => setDraft({ ...draft, returnsConfig: { ...(draft.returnsConfig!), eligibleProductsNote: e.target.value } })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div><label className="block font-semibold">Non-Returnable Products Note</label><textarea rows={2} value={draft.returnsConfig?.nonReturnableProductsNote || ''} onChange={(e) => setDraft({ ...draft, returnsConfig: { ...(draft.returnsConfig!), nonReturnableProductsNote: e.target.value } })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div><label className="block font-semibold">Shipping Policy Summary</label><textarea rows={2} value={draft.shippingPolicyText} onChange={(e) => setDraft({ ...draft, shippingPolicyText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div><label className="block font-semibold">Privacy Policy Summary</label><textarea rows={2} value={draft.privacyPolicyText} onChange={(e) => setDraft({ ...draft, privacyPolicyText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div><label className="block font-semibold">Terms &amp; Conditions Summary</label><textarea rows={2} value={draft.termsText} onChange={(e) => setDraft({ ...draft, termsText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
            </div>
          )}

          {section === 'seo' && (
            <div className="space-y-4">
              <div><label className="block font-semibold">Meta SEO Title</label><input value={draft.seoTitle || ''} onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" /></div>
              <div><label className="block font-semibold">Meta SEO Description</label><textarea rows={2} value={draft.seoDescription || ''} onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3" /></div>
              <div className="space-y-2 border-t border-[#E5E7EB] pt-4">
                <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={Boolean(draft.notifyNewOrderEmail)} onChange={(e) => setDraft({ ...draft, notifyNewOrderEmail: e.target.checked })} /> Send Email Alert on New Orders</label>
                <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={Boolean(draft.notifyLowStockAlert)} onChange={(e) => setDraft({ ...draft, notifyLowStockAlert: e.target.checked })} /> Show Low-Stock Alerts in Console</label>
                <label className="flex items-center gap-2 font-semibold text-[#DC4545]"><input type="checkbox" checked={Boolean(draft.maintenanceMode)} onChange={(e) => setDraft({ ...draft, maintenanceMode: e.target.checked })} /> Enable Storefront Maintenance Mode</label>
              </div>
              <p className="rounded-lg bg-[#F7F8FA] p-3 text-[#64748B]">
                Razorpay secret keys are strictly read from server environment variables (`RAZORPAY_KEY_SECRET`) and are never exposed in Store Settings APIs.
              </p>
            </div>
          )}

          <button type="submit" disabled={saving} className="mt-6 rounded-xl bg-[#172B4D] px-6 py-2.5 font-semibold text-white hover:bg-[#356AE6] disabled:opacity-60">
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      ) : (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-xs">
          <h3 className="text-sm font-bold text-[#172B4D]">Database Backup Export</h3>
          <p className="mt-1 text-[#64748B]">Download a portable JSON snapshot of categories, products, coupons, orders, payments, returns, support tickets, and store settings.</p>
          <button type="button" onClick={() => void handleDownloadBackup()} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#172B4D] px-5 py-2.5 font-semibold text-white hover:bg-[#356AE6]">
            <Database className="h-4 w-4" />
            <span>Download Store Backup JSON</span>
          </button>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 10. TEAM, ROLES, AUDIT LOGS & LOGIN TRACKING                               */
/* ========================================================================== */
export function AdminTeamSection({
  team,
  auditLogs,
  loginHistory,
  currentAdminId,
  onRefresh,
  onToast,
}: {
  team: SafeUser[];
  auditLogs: AuditLogRecord[];
  loginHistory: AdminLoginHistoryRecord[];
  currentAdminId: string;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'order_manager' as Exclude<Role, 'customer'> });

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/team', { method: 'POST', scope: 'admin', body: JSON.stringify(form) });
      setForm({ name: '', email: '', password: '', role: 'order_manager' });
      onToast('Team member created.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to add member.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#172B4D]">Team, Permissions &amp; Audit Logs</h1>
        <p className="text-xs text-[#64748B]">Control employee roles, review audit trails, and inspect console login history.</p>
      </div>

      {/* Add Member */}
      <form onSubmit={handleAddMember} className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5E7EB] bg-white p-5 text-xs sm:grid-cols-5">
        <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-lg border border-[#E5E7EB] px-3" />
        <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 rounded-lg border border-[#E5E7EB] px-3" />
        <input required type="password" minLength={8} placeholder="Password (8+ chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="h-10 rounded-lg border border-[#E5E7EB] px-3" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Exclude<Role, 'customer'> })} className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3">
          {Object.entries(ROLE_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <button type="submit" className="h-10 rounded-lg bg-[#356AE6] font-semibold text-white hover:bg-[#172B4D]">Add Employee</button>
      </form>

      {/* Members Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F8FA] text-[#64748B]">
            <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Access Scope</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {team.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3"><div className="font-semibold text-[#172B4D]">{m.name}</div><div className="text-[11px] text-[#64748B]">{m.email}</div></td>
                <td className="px-4 py-3">
                  {m.id === currentAdminId ? (
                    <span className="font-semibold text-[#172B4D]">{ROLE_META[m.role as Exclude<Role, 'customer'>]?.label || m.role}</span>
                  ) : (
                    <select
                      value={m.role}
                      onChange={async (e) => {
                        await apiFetch(`/api/admin/team/${m.id}`, { method: 'PATCH', scope: 'admin', body: JSON.stringify({ role: e.target.value }) });
                        onToast('Role updated.', 'success');
                        onRefresh();
                      }}
                      className="rounded border border-[#E5E7EB] bg-white px-2 py-1 text-xs"
                    >
                      {Object.entries(ROLE_META).map(([k, v]) => (<option key={k} value={k}>{v.label}</option>))}
                    </select>
                  )}
                </td>
                <td className="px-4 py-3 text-[#64748B]">{ROLE_META[m.role as Exclude<Role, 'customer'>]?.scope}</td>
                <td className="px-4 py-3 text-right">
                  {m.id !== currentAdminId && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/team/${m.id}`, { method: 'DELETE', scope: 'admin' });
                        onToast('Removed member.', 'info');
                        onRefresh();
                      }}
                      className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#DC4545]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Logs + Login History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h3 className="text-sm font-bold text-[#172B4D]">Audit Activity Trail</h3>
          <div className="mt-3 max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto text-xs">
            {auditLogs.length === 0 ? (
              <p className="py-6 text-center text-[#64748B]">No admin audit events recorded yet.</p>
            ) : (
              auditLogs.map((a) => (
                <div key={a.id} className="py-2.5">
                  <div className="font-medium text-[#172B4D]">{a.summary}</div>
                  <div className="text-[11px] text-[#64748B]">{a.actorEmail} ({a.actorRole}) · {new Date(a.createdAt).toLocaleString('en-IN')}</div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h3 className="text-sm font-bold text-[#172B4D]">Console Login History</h3>
          <div className="mt-3 max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto text-xs">
            {loginHistory.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-2.5">
                <div><span className="font-medium text-[#172B4D]">{l.email}</span> <span className="text-[#64748B]">({l.role})</span></div>
                <span className="text-[11px] text-[#64748B]">{new Date(l.timestamp).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 11. NOTIFICATIONS CENTER                                                   */
/* ========================================================================== */
export function AdminNotificationsSection({
  notifications,
  onMarkRead,
  onNavigateTab,
}: {
  notifications: AdminNotification[];
  onMarkRead: (ids: string[]) => void;
  onNavigateTab: (t: AdminTab) => void;
}) {
  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Store Notifications</h1>
          <p className="text-xs text-[#64748B]">Live alerts for pending orders, payment failures, low stock, returns, and support tickets.</p>
        </div>
        {unreadIds.length > 0 && (
          <button
            type="button"
            onClick={() => onMarkRead(unreadIds)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#172B4D]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Mark All Read ({unreadIds.length})</span>
          </button>
        )}
      </div>

      <div className="divide-y divide-[#F1F5F9] overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        {notifications.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#64748B]">No active alerts at the moment.</div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className={`flex flex-wrap items-center justify-between gap-4 p-4 text-xs ${!n.read ? 'bg-[#356AE6]/[0.03]' : ''}`}>
              <div className="flex items-start gap-3">
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.severity === 'danger' ? 'bg-[#DC4545]' : n.severity === 'warning' ? 'bg-[#E9A23B]' : 'bg-[#356AE6]'}`} />
                <div>
                  <div className="font-semibold text-[#172B4D]">{n.title}</div>
                  <div className="text-[#64748B]">{n.detail}</div>
                  <div className="mt-0.5 text-[11px] text-[#94A3B8]">{new Date(n.timestamp).toLocaleString('en-IN')}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!n.read) onMarkRead([n.id]);
                  onNavigateTab(n.targetTab);
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 font-semibold text-[#172B4D] hover:border-[#356AE6]"
              >
                Open →
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 12. SUPPORT & ENQUIRIES                                                    */
/* ========================================================================== */
export function AdminSupportSection({
  tickets,
  newsletter,
  returnsList = [],
  onRefresh,
  onToast,
}: {
  tickets: SupportTicketRecord[];
  newsletter: NewsletterRecord[];
  returnsList?: ReturnRequestRecord[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [subTab, setSubTab] = useState<'enquiries' | 'returns'>('enquiries');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [returnNotes, setReturnNotes] = useState<Record<string, string>>({});

  const updateTicket = async (id: string, body: { status?: SupportTicketRecord['status']; adminReply?: string }) => {
    try {
      await apiFetch(`/api/admin/support/${id}`, { method: 'PATCH', scope: 'admin', body: JSON.stringify(body) });
      onToast(body.adminReply !== undefined ? 'Reply saved and enquiry updated.' : `Ticket marked as ${body.status}.`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update ticket.', 'error');
    }
  };

  const updateReturn = async (
    id: string,
    body: {
      approvalStatus?: 'Pending' | 'Approved' | 'Rejected';
      pickupStatus?: ReturnRequestRecord['pickupStatus'];
      refundStatus?: ReturnRequestRecord['refundStatus'];
      adminNote?: string;
    }
  ) => {
    try {
      await apiFetch(`/api/admin/returns/${id}`, {
        method: 'PATCH',
        scope: 'admin',
        body: JSON.stringify(body),
      });
      onToast('Return request updated.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update return request.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Customer Support, Enquiries &amp; Returns</h1>
          <p className="text-xs text-[#64748B]">Respond to Contact Us enquiries, approve or reject returns, and manage newsletter subscribers.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `vadivasal-newsletter-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Email', 'Subscribed At'],
              newsletter.map((n) => [n.email, n.subscribedAt])
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Subscribers ({newsletter.length})</span>
        </button>
      </div>

      <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-1">
        <button
          type="button"
          onClick={() => setSubTab('enquiries')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${subTab === 'enquiries' ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
        >
          Enquiries &amp; Tickets ({tickets.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('returns')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${subTab === 'returns' ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
        >
          Return Requests ({returnsList.length})
        </button>
      </div>

      {subTab === 'enquiries' ? (
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          {tickets.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748B]">No customer enquiries submitted yet.</div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {tickets.map((t) => (
                <div key={t.id} className="space-y-3 p-5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#172B4D]">{t.subject}</span>
                        {t.orderNumber && <span className="font-mono text-[11px] text-[#356AE6]">Order {t.orderNumber}</span>}
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(t.status)}`}>
                          {t.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[#475569]">{t.message}</p>
                      <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                        {t.userName} ({t.userEmail}{t.phone ? ` · ${t.phone}` : ''}) · {new Date(t.createdAt).toLocaleString('en-IN')}
                      </p>
                      {t.adminReply && (
                        <div className="mt-2 rounded-lg bg-[#F7F8FA] p-2.5 text-[#172B4D]">
                          <strong>Admin Response:</strong> {t.adminReply}
                        </div>
                      )}
                    </div>
                    <select
                      value={t.status}
                      onChange={(e) => void updateTicket(t.id, { status: e.target.value as SupportTicketRecord['status'] })}
                      className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold"
                    >
                      {['Open', 'In Review', 'Resolved'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      value={replyDrafts[t.id] ?? t.adminReply ?? ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Write staff response note..."
                      className="h-9 flex-1 rounded-lg border border-[#E5E7EB] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void updateTicket(t.id, {
                          adminReply: (replyDrafts[t.id] ?? t.adminReply ?? '').trim(),
                          status: t.status === 'Open' ? 'In Review' : t.status,
                        })
                      }
                      className="h-9 rounded-lg bg-[#172B4D] px-4 text-xs font-semibold text-white hover:bg-[#356AE6]"
                    >
                      Save Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          {returnsList.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748B]">No return requests submitted yet.</div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {returnsList.map((r) => (
                <div key={r.id} className="space-y-3 p-5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#172B4D]">{r.orderNumber}</span>
                        <span className="rounded bg-[#F1F5F9] px-2 py-0.5 font-semibold uppercase text-[#172B4D]">
                          {r.requestType}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(r.approvalStatus || 'Pending')}`}>
                          Approval: {r.approvalStatus || 'Pending'}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold text-[#172B4D]">
                        {r.productName ? `${r.productName} (Qty ${r.quantity || 1}) · ` : ''}
                        Reason: {r.reason}
                      </p>
                      {r.details && <p className="mt-1 text-[#64748B]">{r.details}</p>}
                      <p className="mt-1 text-[11px] text-[#94A3B8]">
                        {r.customerName || 'Customer'} {r.customerEmail ? `(${r.customerEmail})` : ''} {r.customerPhone || ''} · Refund Est: {formatINR(r.refundAmount)}
                      </p>
                      {r.images && r.images.length > 0 && (
                        <div className="mt-2 flex gap-2">
                          {r.images.map((src, i) => (
                            <img key={i} src={src} alt={`Return evidence ${i + 1}`} className="h-14 w-14 rounded border border-[#E5E7EB] object-cover" />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void updateReturn(r.id, { approvalStatus: 'Approved', pickupStatus: 'Scheduled' })}
                        className="rounded-lg bg-[#16A36A] px-3 py-1.5 font-semibold text-white hover:opacity-90"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateReturn(r.id, { approvalStatus: 'Rejected' })}
                        className="rounded-lg bg-[#DC4545] px-3 py-1.5 font-semibold text-white hover:opacity-90"
                      >
                        Reject
                      </button>
                      <select
                        value={r.pickupStatus}
                        onChange={(e) => void updateReturn(r.id, { pickupStatus: e.target.value as ReturnRequestRecord['pickupStatus'] })}
                        className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 font-semibold"
                      >
                        {['Requested', 'Scheduled', 'Picked Up', 'Completed'].map((st) => (
                          <option key={st} value={st}>Pickup: {st}</option>
                        ))}
                      </select>
                      <select
                        value={r.refundStatus}
                        onChange={(e) => void updateReturn(r.id, { refundStatus: e.target.value as ReturnRequestRecord['refundStatus'] })}
                        className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 font-semibold"
                      >
                        {['Pending', 'Initiated', 'Refunded', 'Not Applicable'].map((st) => (
                          <option key={st} value={st}>Refund: {st}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={returnNotes[r.id] ?? r.adminNote ?? ''}
                      onChange={(e) => setReturnNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      placeholder="Staff return note (visible to customer)..."
                      className="h-8 flex-1 rounded-lg border border-[#E5E7EB] px-3"
                    />
                    <button
                      type="button"
                      onClick={() => void updateReturn(r.id, { adminNote: (returnNotes[r.id] ?? r.adminNote ?? '').trim() })}
                      className="h-8 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 font-semibold text-[#172B4D]"
                    >
                      Save Note
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
