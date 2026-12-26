import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Category,
  InventoryTransaction,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  ReturnRequestRecord,
  Role,
} from '../../types';
import { apiFetch, formatINR } from '../../lib/api';
import {
  getCategoryGallerySlotLabels,
  getProductGalleryCompleteness,
  getSpecFieldsForCategory,
  resolveProductColorImages,
} from '../../lib/productImages';
import { downloadCsv, printAdminOrderInvoice, statusBadgeClass } from './adminUtils';

const ALL_STATUSES: OrderStatus[] = [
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

/* ========================================================================== */
/* 1. ORDERS & RETURNS MANAGEMENT                                             */
/* ========================================================================== */
interface OrdersProps {
  orders: Order[];
  returnsList: ReturnRequestRecord[];
  globalSearch: string;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export function AdminOrdersSection({
  orders,
  returnsList,
  globalSearch,
  onRefresh,
  onToast,
}: OrdersProps) {
  const [subTab, setSubTab] = useState<'orders' | 'returns'>('orders');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('Confirmed');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [trackingDraft, setTrackingDraft] = useState('');
  const [courierDraft, setCourierDraft] = useState('');
  const [cancelReasonDraft, setCancelReasonDraft] = useState('');

  const effectiveQuery = (query || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const list = orders.filter((o) => {
      if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (dateFrom && o.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && o.createdAt.slice(0, 10) > dateTo) return false;
      if (effectiveQuery) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.customerMobile}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'amount_desc') return b.totalAmount - a.totalAmount;
      if (sortBy === 'amount_asc') return a.totalAmount - b.totalAmount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [orders, statusFilter, paymentFilter, dateFrom, dateTo, effectiveQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const updateOrderStatus = async (
    orderId: string,
    orderStatus: OrderStatus,
    extra?: { trackingNumber?: string; courierName?: string; cancellationReason?: string; instagramVerified?: boolean; note?: string }
  ) => {
    try {
      const res = await apiFetch<{ order: Order }>(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        scope: 'admin',
        body: JSON.stringify({ orderStatus, ...extra }),
      });
      onToast(`Order ${res.order.orderNumber} updated to ${orderStatus}.`, 'success');
      if (activeOrder?.id === orderId) setActiveOrder(res.order);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update order.', 'error');
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    for (const id of selectedIds) {
      await apiFetch(`/api/admin/orders/${id}/status`, {
        method: 'PATCH',
        scope: 'admin',
        body: JSON.stringify({ orderStatus: bulkStatus, note: `Bulk updated to ${bulkStatus}` }),
      }).catch(() => {});
    }
    onToast(`Updated ${selectedIds.length} order(s) to ${bulkStatus}.`, 'success');
    setSelectedIds([]);
    onRefresh();
  };

  const handleExportOrders = () => {
    downloadCsv(
      `vadivasal-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order Number', 'Date', 'Customer', 'Email', 'Mobile', 'Payment Method', 'Payment Status', 'Order Status', 'Total (INR)', 'PIN Code'],
      filteredOrders.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toLocaleString('en-IN'),
        o.customerName,
        o.customerEmail,
        o.customerMobile,
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        o.totalAmount,
        o.shippingAddress.pincode,
      ])
    );
  };

  const handleUpdateReturn = async (id: string, patch: Partial<ReturnRequestRecord>) => {
    try {
      await apiFetch(`/api/admin/returns/${id}`, {
        method: 'PATCH',
        scope: 'admin',
        body: JSON.stringify(patch),
      });
      onToast('Return / exchange request updated.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update return.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Orders &amp; Fulfillment</h1>
          <p className="text-xs text-[#64748B]">Manage customer orders, shipping tracking, invoices, and returns.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-1">
            <button
              type="button"
              onClick={() => setSubTab('orders')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${subTab === 'orders' ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
            >
              Orders ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('returns')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${subTab === 'returns' ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
            >
              Returns &amp; Exchanges ({returnsList.length})
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportOrders}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {subTab === 'orders' ? (
        <>
          {/* Filter Bar */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Order ID, name, email, phone..."
                className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] pl-8 pr-3 text-xs outline-none focus:border-[#356AE6]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs outline-none focus:border-[#356AE6]"
            >
              <option value="all">All Delivery Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs outline-none focus:border-[#356AE6]"
            >
              <option value="all">All Payment Statuses</option>
              {['paid', 'pending', 'processing', 'failed', 'refunded'].map((s) => (
                <option key={s} value={s}>{s.toUpperCase()}</option>
              ))}
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs outline-none focus:border-[#356AE6]"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs outline-none focus:border-[#356AE6]"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#356AE6]/30 bg-[#356AE6]/5 px-4 py-3 text-xs">
              <span className="font-semibold text-[#172B4D]">{selectedIds.length} order(s) selected</span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
                  className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs"
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleBulkUpdate()}
                  className="h-9 rounded-lg bg-[#356AE6] px-4 text-xs font-semibold text-white hover:bg-[#172B4D]"
                >
                  Apply Bulk Status
                </button>
              </div>
            </div>
          )}

          {/* Orders Data Table */}
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F8FA] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={pagedOrders.length > 0 && pagedOrders.every((o) => selectedIds.includes(o.id))}
                        onChange={(e) =>
                          setSelectedIds(e.target.checked ? pagedOrders.map((o) => o.id) : [])
                        }
                      />
                    </th>
                    <th className="px-4 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Items</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {pagedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-[#64748B]">
                        No orders match your filters.
                      </td>
                    </tr>
                  ) : (
                    pagedOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#F7F8FA]">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(o.id)}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, o.id] : prev.filter((id) => id !== o.id)
                              )
                            }
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-[#172B4D]">{o.orderNumber}</div>
                          <div className="text-[11px] text-[#64748B]">{new Date(o.createdAt).toLocaleDateString('en-IN')}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#172B4D]">{o.customerName}</div>
                          <div className="text-[11px] text-[#64748B]">{o.customerMobile}</div>
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">
                          {o.items.reduce((s, it) => s + it.quantity, 0)} item(s)
                          {o.couponCode && (
                            <span className="ml-1.5 rounded bg-[#356AE6]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#356AE6]">
                              {o.couponCode}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(o.paymentStatus)}`}>
                            {o.paymentMethod === 'cod' ? 'COD' : 'RZP'} · {o.paymentStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-[#172B4D]">{formatINR(o.totalAmount)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusBadgeClass(o.orderStatus)}`}>
                            {o.orderStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveOrder(o);
                                setTrackingDraft(o.trackingNumber || '');
                                setCourierDraft(o.courierName || '');
                                setCancelReasonDraft(o.cancellationReason || '');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#172B4D] hover:border-[#356AE6]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Manage</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => printAdminOrderInvoice(o)}
                              aria-label={`Print invoice for ${o.orderNumber}`}
                              className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#64748B] hover:text-[#172B4D]"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-4 py-3 text-xs text-[#64748B]">
              <div className="flex items-center gap-2">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded border border-[#E5E7EB] bg-white px-2 py-1 text-xs"
                >
                  {[10, 20, 50].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <span>
                  Showing {(safePage - 1) * pageSize + (pagedOrders.length ? 1 : 0)}–{(safePage - 1) * pageSize + pagedOrders.length} of {filteredOrders.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#E5E7EB] px-3 py-1 disabled:opacity-40"
                >
                  Prev
                </button>
                <span>Page {safePage} / {totalPages}</span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-[#E5E7EB] px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Complete Order Details Drawer / Modal */}
          {activeOrder && (
            <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setActiveOrder(null)}>
              <div
                onClick={(e) => e.stopPropagation()}
                className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6"
              >
                <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                  <div>
                    <div className="font-mono text-lg font-bold text-[#172B4D]">{activeOrder.orderNumber}</div>
                    <div className="text-xs text-[#64748B]">
                      {new Date(activeOrder.createdAt).toLocaleString('en-IN')} · {activeOrder.deliveryMethod.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => printAdminOrderInvoice(activeOrder)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#172B4D]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Invoice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveOrder(null)}
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F7F8FA]"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-xs">
                    <div className="font-semibold text-[#172B4D]">Customer &amp; Contact</div>
                    <div className="mt-1.5 font-medium">{activeOrder.customerName}</div>
                    <div className="text-[#64748B]">{activeOrder.customerEmail}</div>
                    <div className="text-[#64748B]">{activeOrder.customerMobile}</div>
                    {activeOrder.instagramHandleSubmitted && (
                      <div className="mt-2 flex items-center justify-between border-t border-[#E5E7EB] pt-2">
                        <span>IG: <strong>{activeOrder.instagramHandleSubmitted}</strong></span>
                        <button
                          type="button"
                          onClick={() =>
                            void updateOrderStatus(activeOrder.id, activeOrder.orderStatus, {
                              instagramVerified: !activeOrder.instagramVerified,
                            })
                          }
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            activeOrder.instagramVerified
                              ? 'bg-[#16A36A] text-white'
                              : 'border border-[#E9A23B] text-[#9A6010]'
                          }`}
                        >
                          {activeOrder.instagramVerified ? 'Verified ✓' : 'Mark IG Verified'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-xs">
                    <div className="font-semibold text-[#172B4D]">Shipping Address</div>
                    <div className="mt-1.5 leading-relaxed text-[#64748B]">
                      {activeOrder.shippingAddress.fullName} ({activeOrder.shippingAddress.mobile})<br />
                      {activeOrder.shippingAddress.houseNo}, {activeOrder.shippingAddress.street}, {activeOrder.shippingAddress.area}<br />
                      {activeOrder.shippingAddress.city}, {activeOrder.shippingAddress.state} – {activeOrder.shippingAddress.pincode}
                    </div>
                  </div>
                </div>

                {/* Ordered Items */}
                <div className="mt-5 rounded-xl border border-[#E5E7EB]">
                  <div className="border-b border-[#E5E7EB] px-4 py-2.5 text-xs font-semibold text-[#172B4D]">
                    Ordered Items
                  </div>
                  <div className="divide-y divide-[#F1F5F9]">
                    {activeOrder.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                        <div>
                          <div className="font-semibold text-[#172B4D]">{it.name}</div>
                          <div className="text-[#64748B]">Size {it.size} · {it.color} · SKU {it.sku} · Qty {it.quantity}</div>
                        </div>
                        <div className="font-semibold text-[#172B4D]">{formatINR(it.lineTotal)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1 border-t border-[#E5E7EB] bg-[#F7F8FA] px-4 py-3 text-xs">
                    <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(activeOrder.subtotal)}</span></div>
                    <div className="flex justify-between text-[#16A36A]"><span>Discount</span><span>-{formatINR(activeOrder.discountAmount)}</span></div>
                    <div className="flex justify-between"><span>Shipping</span><span>{formatINR(activeOrder.shippingCharge)}</span></div>
                    <div className="flex justify-between"><span>Tax</span><span>{formatINR(activeOrder.taxAmount)}</span></div>
                    <div className="flex justify-between border-t border-[#E5E7EB] pt-1.5 text-sm font-bold text-[#172B4D]">
                      <span>Final Total</span><span>{formatINR(activeOrder.totalAmount)}</span>
                    </div>
                  </div>
                </div>

                {/* Fulfillment & Courier Controls */}
                <div className="mt-5 space-y-4 rounded-xl border border-[#E5E7EB] p-4 text-xs">
                  <div className="font-semibold text-[#172B4D]">Fulfillment &amp; Courier Details</div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <select
                      value={activeOrder.orderStatus}
                      onChange={(e) =>
                        void updateOrderStatus(activeOrder.id, e.target.value as OrderStatus, {
                          trackingNumber: trackingDraft,
                          courierName: courierDraft,
                        })
                      }
                      className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold"
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      value={courierDraft}
                      onChange={(e) => setCourierDraft(e.target.value)}
                      placeholder="Courier (e.g. Delhivery, ST Courier)"
                      className="h-10 rounded-lg border border-[#E5E7EB] px-3 text-xs"
                    />
                    <input
                      value={trackingDraft}
                      onChange={(e) => setTrackingDraft(e.target.value)}
                      placeholder="Tracking number"
                      className="h-10 rounded-lg border border-[#E5E7EB] px-3 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void updateOrderStatus(activeOrder.id, activeOrder.orderStatus, {
                          trackingNumber: trackingDraft,
                          courierName: courierDraft,
                          note: 'Tracking & courier updated',
                        })
                      }
                      className="rounded-lg bg-[#356AE6] px-4 py-2 font-semibold text-white hover:bg-[#172B4D]"
                    >
                      Save Tracking Info
                    </button>
                    {activeOrder.orderStatus !== 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => void updateOrderStatus(activeOrder.id, 'Confirmed', { note: 'Confirmed by Admin' })}
                        className="rounded-lg border border-[#16A36A] px-3.5 py-2 font-semibold text-[#16A36A] hover:bg-[#16A36A] hover:text-white"
                      >
                        Confirm Order
                      </button>
                    )}
                    <input
                      value={cancelReasonDraft}
                      onChange={(e) => setCancelReasonDraft(e.target.value)}
                      placeholder="Cancel / reject reason..."
                      className="h-9 flex-1 rounded-lg border border-[#E5E7EB] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void updateOrderStatus(activeOrder.id, 'Cancelled', {
                          cancellationReason: cancelReasonDraft || 'Cancelled by store admin',
                        })
                      }
                      className="rounded-lg border border-[#DC4545] px-3.5 py-2 font-semibold text-[#DC4545] hover:bg-[#DC4545] hover:text-white"
                    >
                      Cancel / Reject
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Returns & Exchanges Table */
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          {returnsList.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748B]">No return or exchange requests yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F8FA] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Pickup Status</th>
                    <th className="px-4 py-3">Refund Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {returnsList.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-bold text-[#172B4D]">{r.orderNumber}</td>
                      <td className="px-4 py-3 uppercase">{r.requestType}</td>
                      <td className="px-4 py-3 text-[#64748B]">{r.reason}</td>
                      <td className="px-4 py-3">
                        <select
                          value={r.pickupStatus}
                          onChange={(e) =>
                            void handleUpdateReturn(r.id, {
                              pickupStatus: e.target.value as ReturnRequestRecord['pickupStatus'],
                            })
                          }
                          className="rounded border border-[#E5E7EB] bg-white px-2 py-1 text-xs"
                        >
                          {['Requested', 'Scheduled', 'Picked Up', 'Completed'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={r.refundStatus}
                          onChange={(e) =>
                            void handleUpdateReturn(r.id, {
                              refundStatus: e.target.value as ReturnRequestRecord['refundStatus'],
                            })
                          }
                          className="rounded border border-[#E5E7EB] bg-white px-2 py-1 text-xs"
                        >
                          {['Pending', 'Initiated', 'Refunded', 'Not Applicable'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 2. PRODUCTS MANAGEMENT                                                     */
/* ========================================================================== */
interface ProductsProps {
  products: Product[];
  categories: Category[];
  globalSearch: string;
  role: Role;
  openCreateExternal?: boolean;
  onConsumeOpenCreate?: () => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export function AdminProductsSection({
  products,
  categories,
  globalSearch,
  role,
  openCreateExternal,
  onConsumeOpenCreate,
  onRefresh,
  onToast,
}: ProductsProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'incomplete_gallery'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [confirmDeleteProd, setConfirmDeleteProd] = useState<Product | null>(null);

  const [form, setForm] = useState({
    name: '',
    brand: 'VADIVASAL Studio',
    category: 'men',
    subcategory: 'Casual Shirts',
    sku: '',
    regularPrice: 1299,
    sellingPrice: 799,
    description: '',
    imagesText: '/src/assets/images/product_shirt_showcase_1798215828393.jpg',
    colorImages: {} as Record<string, string[]>,
    specifications: {} as Record<string, string>,
    status: 'active' as 'active' | 'inactive',
    featured: false,
    newArrival: true,
    bestseller: false,
    seoTitle: '',
    seoDescription: '',
    variants: [
      { id: '', size: 'M', color: 'Signature', colorHex: '#172B4D', stock: 10, sku: '' },
      { id: '', size: 'L', color: 'Signature', colorHex: '#172B4D', stock: 10, sku: '' },
    ] as ProductVariant[],
  });

  if (openCreateExternal && !modalOpen) {
    setEditingProd(null);
    setModalOpen(true);
    onConsumeOpenCreate?.();
  }

  const canDelete = role === 'super_admin' || role === 'admin';
  const effectiveQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (statusFilter === 'incomplete_gallery') {
        if (getProductGalleryCompleteness(p).complete) return false;
      } else if (statusFilter !== 'all' && p.status !== statusFilter) {
        return false;
      }
      if (effectiveQuery) {
        const hay = `${p.name} ${p.sku} ${p.brand} ${p.subcategory}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [products, catFilter, statusFilter, effectiveQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openEditModal = (p: Product) => {
    setEditingProd(p);
    setForm({
      name: p.name,
      brand: p.brand,
      category: p.category,
      subcategory: p.subcategory,
      sku: p.sku,
      regularPrice: p.regularPrice,
      sellingPrice: p.sellingPrice,
      description: p.description,
      imagesText: p.images.join('\n'),
      colorImages: Object.fromEntries(
        Array.from(new Set(p.variants.map((v) => v.color))).map((col) => [
          col,
          p.colorImages?.[col] || resolveProductColorImages(p, col),
        ])
      ),
      specifications: p.specifications ? { ...p.specifications } : {},
      status: p.status,
      featured: p.featured,
      newArrival: p.newArrival,
      bestseller: p.bestseller,
      seoTitle: p.seoTitle || '',
      seoDescription: p.seoDescription || '',
      variants: p.variants.map((v) => ({ ...v })),
    });
    setModalOpen(true);
  };

  const openNewModal = () => {
    setEditingProd(null);
    setForm({
      name: '',
      brand: 'VADIVASAL Studio',
      category: 'men',
      subcategory: 'Casual Shirts',
      sku: '',
      regularPrice: 1299,
      sellingPrice: 799,
      description: 'Comfortable everyday apparel crafted for Indian climate.',
      imagesText: '/src/assets/images/product_shirt_showcase_1798215828393.jpg',
      colorImages: {} as Record<string, string[]>,
      specifications: {} as Record<string, string>,
      status: 'active',
      featured: false,
      newArrival: true,
      bestseller: false,
      seoTitle: '',
      seoDescription: '',
      variants: [
        { id: '', size: 'M', color: 'Ivory', colorHex: '#F7F5F0', stock: 12, sku: '' },
        { id: '', size: 'L', color: 'Ivory', colorHex: '#F7F5F0', stock: 12, sku: '' },
      ],
    });
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const images = form.imagesText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (images.length === 0) {
      onToast('Provide at least one image URL.', 'error');
      return;
    }
    const cleanSku = form.sku.toUpperCase().trim();
    const variantsPayload = form.variants.map((v, idx) => ({
      ...(v.id ? { id: v.id } : {}),
      size: v.size.trim() || 'Free',
      color: v.color.trim() || 'Signature',
      colorHex: v.colorHex || '#172B4D',
      stock: Math.max(0, Number(v.stock) || 0),
      sku: v.sku.trim() || `${cleanSku}-${v.size || idx + 1}`.replace(/\s+/g, '').toUpperCase(),
    }));

    try {
      const cleanedColorImages: Record<string, string[]> = {};
      for (const [col, list] of Object.entries(form.colorImages)) {
        const clean = list.map((u) => u.trim()).filter(Boolean);
        if (clean.length > 0) cleanedColorImages[col] = clean;
      }
      const cleanedSpecs: Record<string, string> = {};
      for (const [k, v] of Object.entries(form.specifications)) {
        if (v.trim()) cleanedSpecs[k] = v.trim();
      }
      const payload = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        category: form.category,
        subcategory: form.subcategory.trim(),
        sku: cleanSku,
        regularPrice: Number(form.regularPrice),
        sellingPrice: Number(form.sellingPrice),
        description: form.description.trim() || form.name.trim(),
        images,
        colorImages: Object.keys(cleanedColorImages).length > 0 ? cleanedColorImages : undefined,
        specifications: Object.keys(cleanedSpecs).length > 0 ? cleanedSpecs : undefined,
        status: form.status,
        featured: form.featured,
        newArrival: form.newArrival,
        bestseller: form.bestseller,
        seoTitle: form.seoTitle.trim() || undefined,
        seoDescription: form.seoDescription.trim() || undefined,
        variants: variantsPayload,
      };
      if (editingProd) {
        await apiFetch(`/api/admin/products/${editingProd.id}`, {
          method: 'PUT',
          scope: 'admin',
          body: JSON.stringify(payload),
        });
        onToast('Product updated.', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          scope: 'admin',
          body: JSON.stringify(payload),
        });
        onToast('Product created.', 'success');
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save product.', 'error');
    }
  };

  const handleBulkVisibility = async (status: 'active' | 'inactive') => {
    for (const id of selectedIds) {
      await apiFetch(`/api/admin/products/${id}`, {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify({ status }),
      }).catch(() => {});
    }
    onToast(`Updated ${selectedIds.length} product(s) to ${status}.`, 'success');
    setSelectedIds([]);
    onRefresh();
  };

  const handleBulkCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        onToast('CSV must contain a header row and at least one product row.', 'error');
        return;
      }
      let created = 0;
      for (const line of lines.slice(1)) {
        const [name, sku, category, subcategory, brand, reg, sell, stock] = line.split(',').map((c) => c.trim());
        if (!name || !sku) continue;
        try {
          await apiFetch('/api/admin/products', {
            method: 'POST',
            scope: 'admin',
            body: JSON.stringify({
              name,
              sku: sku.toUpperCase(),
              category: category || 'men',
              subcategory: subcategory || 'Casual Shirts',
              brand: brand || 'VADIVASAL Studio',
              regularPrice: Number(reg) || 1299,
              sellingPrice: Number(sell) || 799,
              description: `${name} from VADIVASAL`,
              images: ['/src/assets/images/product_shirt_showcase_1798215828393.jpg'],
              variants: [
                { size: 'M', color: 'Standard', colorHex: '#172B4D', stock: Number(stock) || 10, sku: `${sku.toUpperCase()}-M` },
              ],
            }),
          });
          created += 1;
        } catch {
          // skip duplicate/invalid rows cleanly
        }
      }
      onToast(`Imported ${created} product(s) from CSV.`, created > 0 ? 'success' : 'info');
      onRefresh();
    };
    reader.readAsText(file);
  };

  const handleExportProducts = () => {
    downloadCsv(
      `vadivasal-products-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Name', 'SKU', 'Category', 'Subcategory', 'Brand', 'MRP', 'Selling Price', 'Status', 'Total Stock'],
      filtered.map((p) => [
        p.id,
        p.name,
        p.sku,
        p.category,
        p.subcategory,
        p.brand,
        p.regularPrice,
        p.sellingPrice,
        p.status,
        p.variants.reduce((s, v) => s + v.stock, 0),
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Products Catalog</h1>
          <p className="text-xs text-[#64748B]">Manage SKUs, pricing, SEO metadata, images, and variant stock.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA]">
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
            <input type="file" accept=".csv" onChange={handleBulkCsvUpload} className="sr-only" />
          </label>
          <button
            type="button"
            onClick={handleExportProducts}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#356AE6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172B4D]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, SKU, brand..."
            className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] pl-8 pr-3 text-xs outline-none focus:border-[#356AE6]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs outline-none focus:border-[#356AE6]"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as typeof statusFilter);
            setPage(1);
          }}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs outline-none focus:border-[#356AE6]"
        >
          <option value="all">All Visibility</option>
          <option value="active">Published (Active)</option>
          <option value="inactive">Draft (Inactive)</option>
          <option value="incomplete_gallery">Incomplete Gallery (&lt;5 imgs/colour)</option>
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#356AE6]/30 bg-[#356AE6]/5 px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#172B4D]">{selectedIds.length} product(s) selected</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleBulkVisibility('active')}
              className="rounded-lg bg-[#16A36A] px-3 py-1.5 font-semibold text-white"
            >
              Publish
            </button>
            <button
              type="button"
              onClick={() => void handleBulkVisibility('inactive')}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 font-semibold text-[#172B4D]"
            >
              Move to Draft
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={paged.length > 0 && paged.every((p) => selectedIds.includes(p.id))}
                    onChange={(e) => setSelectedIds(e.target.checked ? paged.map((p) => p.id) : [])}
                  />
                </th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">SKU</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Gallery</th>
                <th className="px-4 py-3 font-semibold">Visibility</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {paged.map((p) => {
                const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
                const gal = getProductGalleryCompleteness(p);
                return (
                  <tr key={p.id} className="hover:bg-[#F7F8FA]">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.images[0] || ''}
                          alt={p.name}
                          className="h-10 w-9 shrink-0 rounded-md border border-[#E5E7EB] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#172B4D]">{p.name}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {p.brand}
                            {p.featured ? ' · Featured' : ''}
                            {p.bestseller ? ' · Bestseller' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#64748B]">{p.sku}</td>
                    <td className="px-4 py-3 uppercase text-[#64748B]">{p.category} / {p.subcategory}</td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-[#172B4D]">{formatINR(p.sellingPrice)}</span>
                      {p.regularPrice > p.sellingPrice && (
                        <span className="ml-1.5 text-[11px] text-[#64748B] line-through">
                          {formatINR(p.regularPrice)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#172B4D]">
                      {totalStock} ({p.variants.length} vars)
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          gal.complete
                            ? 'border-[#16A36A]/25 bg-[#16A36A]/10 text-[#16A36A]'
                            : 'border-[#E9A23B]/40 bg-[#E9A23B]/15 text-[#9A6010]'
                        }`}
                      >
                        {gal.complete
                          ? `Complete (${gal.totalImages}/${gal.requiredImages})`
                          : `Incomplete (${gal.totalImages}/${gal.requiredImages})`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(p.status)}`}>
                        {p.status === 'active' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#172B4D] hover:border-[#356AE6]"
                        >
                          Edit
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProd(p)}
                            className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#DC4545] hover:bg-[#DC4545]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-4 py-3 text-xs text-[#64748B]">
          <span>Total: {filtered.length} product(s)</span>
          <div className="flex items-center gap-2">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-[#E5E7EB] px-2 py-1 text-xs"
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>{n}/page</option>
              ))}
            </select>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E5E7EB] px-3 py-1 disabled:opacity-40"
            >
              Prev
            </button>
            <span>{safePage} / {totalPages}</span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#E5E7EB] px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setModalOpen(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveProduct}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#172B4D]">
                {editingProd ? `Edit Product — ${editingProd.name}` : 'Create New Product'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-[#64748B] hover:bg-[#F7F8FA]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D]">Product Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none focus:border-[#356AE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">SKU *</label>
                <input
                  required
                  value={form.sku}
                  onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 font-mono outline-none focus:border-[#356AE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">Brand *</label>
                <input
                  required
                  value={form.brand}
                  onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none focus:border-[#356AE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 outline-none focus:border-[#356AE6]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name}</option>
                  ))}
                  {!categories.some((c) => c.slug === 'women') && (
                    <option value="women">Women&apos;s Wear</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">Subcategory *</label>
                <input
                  required
                  value={form.subcategory}
                  onChange={(e) => setForm((f) => ({ ...f, subcategory: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none focus:border-[#356AE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">Regular Price (MRP ₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.regularPrice}
                  onChange={(e) => setForm((f) => ({ ...f, regularPrice: Number(e.target.value) }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none focus:border-[#356AE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">Sale Price (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.sellingPrice}
                  onChange={(e) => setForm((f) => ({ ...f, sellingPrice: Number(e.target.value) }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none focus:border-[#356AE6]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D]">Product Images (one URL/path per line) *</label>
                <textarea
                  rows={2}
                  required
                  value={form.imagesText}
                  onChange={(e) => setForm((f) => ({ ...f, imagesText: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-2.5 font-mono outline-none focus:border-[#356AE6]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D]">Description *</label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-2.5 outline-none focus:border-[#356AE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">Visibility</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'active' | 'inactive' }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 outline-none"
                >
                  <option value="active">Published (Active)</option>
                  <option value="inactive">Draft (Inactive)</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-5">
                {[
                  { key: 'featured' as const, label: 'Featured' },
                  { key: 'newArrival' as const, label: 'New Arrival' },
                  { key: 'bestseller' as const, label: 'Bestseller' },
                ].map((flag) => (
                  <label key={flag.key} className="flex items-center gap-1.5 font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form[flag.key]}
                      onChange={(e) => setForm((f) => ({ ...f, [flag.key]: e.target.checked }))}
                    />
                    <span>{flag.label}</span>
                  </label>
                ))}
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">SEO Title</label>
                <input
                  value={form.seoTitle}
                  onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D]">SEO Description</label>
                <input
                  value={form.seoDescription}
                  onChange={(e) => setForm((f) => ({ ...f, seoDescription: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 outline-none"
                />
              </div>
            </div>

            {/* Variants Table */}
            <div className="mt-5 rounded-xl border border-[#E5E7EB] p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#172B4D]">Size &amp; Colour Variants</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      variants: [
                        ...f.variants,
                        { id: '', size: 'XL', color: 'Signature', colorHex: '#172B4D', stock: 10, sku: '' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#356AE6] px-2.5 py-1 font-semibold text-[#356AE6]"
                >
                  <Plus className="h-3 w-3" /> Add Variant
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {form.variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-5 gap-2">
                    <input
                      placeholder="Size"
                      value={v.size}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], size: e.target.value };
                        setForm((f) => ({ ...f, variants: next }));
                      }}
                      className="h-9 rounded border border-[#E5E7EB] px-2"
                    />
                    <input
                      placeholder="Color"
                      value={v.color}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], color: e.target.value };
                        setForm((f) => ({ ...f, variants: next }));
                      }}
                      className="h-9 rounded border border-[#E5E7EB] px-2"
                    />
                    <input
                      type="color"
                      value={v.colorHex}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], colorHex: e.target.value };
                        setForm((f) => ({ ...f, variants: next }));
                      }}
                      className="h-9 w-full rounded border border-[#E5E7EB] p-1"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Stock"
                      value={v.stock}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], stock: Number(e.target.value) };
                        setForm((f) => ({ ...f, variants: next }));
                      }}
                      className="h-9 rounded border border-[#E5E7EB] px-2"
                    />
                    <button
                      type="button"
                      disabled={form.variants.length <= 1}
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          variants: f.variants.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded border border-[#E5E7EB] text-[#DC4545] disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Product Highlights Specifications (used on 5th Infographic Slide) */}
            <div className="mt-5 rounded-xl border border-[#E5E7EB] p-4">
              <span className="font-semibold text-[#172B4D]">Product Highlights Specifications (5th Infographic)</span>
              <p className="text-[11px] text-[#64748B]">
                Displayed as callouts alongside the front product view. Leave blank to auto-read from stored description &amp; sizes.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {getSpecFieldsForCategory(form.category, form.subcategory).map((fieldLabel) => (
                  <div key={fieldLabel}>
                    <label className="block font-semibold text-[#475569]">{fieldLabel}</label>
                    <input
                      value={form.specifications[fieldLabel] || ''}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          specifications: { ...f.specifications, [fieldLabel]: e.target.value },
                        }))
                      }
                      placeholder={`Enter ${fieldLabel.toLowerCase()}...`}
                      className="mt-1 h-9 w-full rounded border border-[#E5E7EB] px-2.5 text-xs outline-none focus:border-[#356AE6]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Per-Colour 5-View Gallery */}
            <div className="mt-5 rounded-xl border border-[#E5E7EB] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#172B4D]">Per-Colour Multi-Angle Galleries (5 Views per Colour)</span>
                  <p className="text-[11px] text-[#64748B]">
                    Upload or assign all 5 category-specific angles for every colour variant.
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-4">
                {(() => {
                  const categorySlotLabels = getCategoryGallerySlotLabels(form.category, form.subcategory);
                  return Array.from(new Set(form.variants.map((v) => v.color.trim()).filter(Boolean))).map((colorName) => {
                  const list = form.colorImages[colorName] || [];
                  const slots = Math.max(5, list.length);
                  return (
                    <div key={colorName} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-bold text-[#172B4D]">{colorName}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            list.filter((x) => x.trim()).length >= 5
                              ? 'bg-[#16A36A]/10 text-[#16A36A]'
                              : 'bg-[#E9A23B]/15 text-[#9A6010]'
                          }`}
                        >
                          {list.filter((x) => x.trim()).length >= 5
                            ? `${list.filter((x) => x.trim()).length} / 5 Complete`
                            : `Incomplete (${list.filter((x) => x.trim()).length} / 5)`}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {Array.from({ length: slots }).map((_, idx) => (
                          <div key={idx} className="flex flex-wrap items-center gap-2">
                            {list[idx]?.trim() ? (
                              <img
                                src={list[idx].trim()}
                                alt={`${colorName} ${categorySlotLabels[idx] || idx + 1}`}
                                className="h-9 w-8 shrink-0 rounded border border-[#E5E7EB] bg-white object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-8 shrink-0 items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-white text-[9px] text-[#94A3B8]">
                                —
                              </div>
                            )}
                            <span className="w-36 shrink-0 text-[11px] font-semibold text-[#475569]">
                              {categorySlotLabels[idx] || `Angle ${idx + 1}`}
                            </span>
                            <input
                              placeholder="/images/products/..."
                              value={list[idx] || ''}
                              onChange={(e) => {
                                const next = [...list];
                                while (next.length <= idx) next.push('');
                                next[idx] = e.target.value;
                                setForm((f) => ({
                                  ...f,
                                  colorImages: { ...f.colorImages, [colorName]: next },
                                }));
                              }}
                              className="h-8 min-w-0 flex-1 rounded border border-[#E5E7EB] bg-white px-2.5 font-mono text-[11px]"
                            />
                            <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#172B4D] hover:border-[#356AE6]">
                              <Upload className="h-3 w-3" />
                              <span>{list[idx]?.trim() ? 'Replace' : 'Upload'}</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(ev) => {
                                  const file = ev.target.files?.[0];
                                  ev.target.value = '';
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = async () => {
                                    if (typeof reader.result !== 'string') return;
                                    try {
                                      const up = await apiFetch<{ url: string }>('/api/admin/products/upload-image', {
                                        method: 'POST',
                                        scope: 'admin',
                                        body: JSON.stringify({
                                          dataUrl: reader.result,
                                          filenameHint: `${form.sku || 'prod'}-${colorName}-${idx + 1}`,
                                        }),
                                      });
                                      const next = [...(form.colorImages[colorName] || [])];
                                      while (next.length <= idx) next.push('');
                                      next[idx] = up.url;
                                      setForm((f) => ({
                                        ...f,
                                        colorImages: { ...f.colorImages, [colorName]: next },
                                      }));
                                      onToast(`Uploaded ${categorySlotLabels[idx] || 'image'} for ${colorName}.`, 'success');
                                    } catch (err) {
                                      onToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }}
                              />
                            </label>
                            {list[idx]?.trim() && (
                              <button
                                type="button"
                                aria-label="Clear image"
                                onClick={() => {
                                  const next = [...list];
                                  next[idx] = '';
                                  setForm((f) => ({
                                    ...f,
                                    colorImages: { ...f.colorImages, [colorName]: next },
                                  }));
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#E5E7EB] bg-white text-[#DC4545] hover:bg-red-50"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                });
                })()}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-semibold text-[#64748B]">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-[#172B4D] px-5 py-2 font-semibold text-white hover:bg-[#356AE6]">
                {editingProd ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDeleteProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6">
            <h3 className="text-base font-bold text-[#172B4D]">Delete Product?</h3>
            <p className="mt-2 text-xs text-[#64748B]">
              Permanently remove <strong>{confirmDeleteProd.name}</strong> ({confirmDeleteProd.sku}) from catalog?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setConfirmDeleteProd(null)} className="rounded-lg border border-[#E5E7EB] px-4 py-2 font-semibold">
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/admin/products/${confirmDeleteProd.id}`, { method: 'DELETE', scope: 'admin' });
                  setConfirmDeleteProd(null);
                  onToast('Product deleted.', 'info');
                  onRefresh();
                }}
                className="rounded-lg bg-[#DC4545] px-4 py-2 font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 3. CATEGORIES MANAGEMENT                                                   */
/* ========================================================================== */
export function AdminCategoriesSection({
  categories,
  products,
  onRefresh,
  onToast,
}: {
  categories: Category[];
  products: Product[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({
    name: '',
    nameTa: '',
    description: '',
    image: '/src/assets/images/category_mens_wear_1798215826023.jpg',
    subcategoriesText: '',
    displayOrder: 1,
    active: true,
    seoTitle: '',
    seoDescription: '',
  });

  const openModal = (cat?: Category) => {
    setEditing(cat || null);
    setForm({
      name: cat?.name || '',
      nameTa: cat?.nameTa || '',
      description: cat?.description || '',
      image: cat?.image || '/src/assets/images/category_mens_wear_1798215826023.jpg',
      subcategoriesText: cat?.subcategories.join(', ') || '',
      displayOrder: cat?.displayOrder ?? categories.length + 1,
      active: cat?.active ?? true,
      seoTitle: cat?.seoTitle || '',
      seoDescription: cat?.seoDescription || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const subcategories = form.subcategoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: form.name.trim(),
      nameTa: form.nameTa.trim() || form.name.trim(),
      description: form.description.trim(),
      image: form.image.trim(),
      subcategories,
      displayOrder: Number(form.displayOrder),
      active: form.active,
      seoTitle: form.seoTitle.trim() || undefined,
      seoDescription: form.seoDescription.trim() || undefined,
    };
    try {
      if (editing) {
        await apiFetch(`/api/admin/categories/${editing.id}`, {
          method: 'PUT',
          scope: 'admin',
          body: JSON.stringify(payload),
        });
        onToast('Category updated.', 'success');
      } else {
        await apiFetch('/api/admin/categories', {
          method: 'POST',
          scope: 'admin',
          body: JSON.stringify(payload),
        });
        onToast('Category created.', 'success');
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Categories &amp; Collections</h1>
          <p className="text-xs text-[#64748B]">Configure storefronts, subcategories, display order, and SEO.</p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#356AE6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172B4D]"
        >
          <Plus className="h-4 w-4" />
          <span>New Category</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const prodCount = products.filter((p) => p.category === c.slug).length;
          return (
            <div key={c.id} className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
              <div className="h-36 w-full overflow-hidden bg-[#F7F8FA]">
                <img src={c.image} alt={c.name} className="h-full w-full object-cover" />
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#172B4D]">{c.name}</h3>
                    <div className="text-xs text-[#64748B]">Slug: {c.slug} · Order #{c.displayOrder}</div>
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(c.active ? 'active' : 'inactive')}`}>
                    {c.active ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-[#64748B]">{c.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.subcategories.map((sub) => (
                    <span key={sub} className="rounded-md bg-[#F7F8FA] px-2 py-0.5 text-[11px] text-[#172B4D]">
                      {sub}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-xs">
                  <span className="font-semibold text-[#172B4D]">{prodCount} assigned products</span>
                  <button
                    type="button"
                    onClick={() => openModal(c)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 font-semibold text-[#172B4D] hover:border-[#356AE6]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setModalOpen(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleSave} className="w-full max-w-lg rounded-2xl bg-white p-6 text-xs">
            <h2 className="text-base font-bold text-[#172B4D]">{editing ? `Edit ${editing.name}` : 'Create Category'}</h2>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold">Name *</label>
                  <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
                </div>
                <div>
                  <label className="block font-semibold">Tamil Name</label>
                  <input value={form.nameTa} onChange={(e) => setForm((f) => ({ ...f, nameTa: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
                </div>
              </div>
              <div>
                <label className="block font-semibold">Subcategories (comma-separated)</label>
                <input value={form.subcategoriesText} onChange={(e) => setForm((f) => ({ ...f, subcategoriesText: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Banner Image URL</label>
                <input value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-2.5" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold">Display Order</label>
                  <input type="number" value={form.displayOrder} onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
                </div>
                <label className="flex items-center gap-2 pt-5 font-semibold">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} />
                  <span>Enabled on Storefront</span>
                </label>
              </div>
              <div>
                <label className="block font-semibold">SEO Title</label>
                <input value={form.seoTitle} onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#172B4D] px-5 py-2 font-semibold text-white">Save Category</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 4. INVENTORY MANAGEMENT                                                    */
/* ========================================================================== */
export function AdminInventorySection({
  products,
  transactions,
  lowStockThreshold,
  onRefresh,
  onToast,
}: {
  products: Product[];
  transactions: InventoryTransaction[];
  lowStockThreshold: number;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [query, setQuery] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<{ product: Product; variant: ProductVariant } | null>(null);
  const [newStockVal, setNewStockVal] = useState(0);
  const [adjustReason, setAdjustReason] = useState('Restock shipment received');
  const [supplierName, setSupplierName] = useState('');

  const rows = useMemo(() => {
    const flat: Array<{ product: Product; variant: ProductVariant }> = [];
    for (const p of products) {
      for (const v of p.variants) {
        if (filter === 'low' && !(v.stock > 0 && v.stock <= lowStockThreshold)) continue;
        if (filter === 'out' && v.stock !== 0) continue;
        if (query.trim()) {
          const hay = `${p.name} ${v.sku} ${v.size} ${v.color}`.toLowerCase();
          if (!hay.includes(query.trim().toLowerCase())) continue;
        }
        flat.push({ product: p, variant: v });
      }
    }
    return flat;
  }, [products, filter, query, lowStockThreshold]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify({
          productId: adjustTarget.product.id,
          variantId: adjustTarget.variant.id,
          newStock: Math.max(0, Number(newStockVal)),
          reason: adjustReason.trim() || 'Manual adjustment',
          supplierName: supplierName.trim() || undefined,
        }),
      });
      onToast(`Stock updated for ${adjustTarget.variant.sku}.`, 'success');
      setAdjustTarget(null);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Stock adjustment failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Inventory &amp; Stock Control</h1>
          <p className="text-xs text-[#64748B]">
            Configurable low-stock threshold: <strong>{lowStockThreshold} units</strong> (editable in Store Settings).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-1">
            {[
              { id: 'all', label: 'All SKUs' },
              { id: 'low', label: 'Low Stock' },
              { id: 'out', label: 'Out of Stock' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id as typeof filter)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filter === f.id ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `vadivasal-stock-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Product', 'Variant SKU', 'Size', 'Colour', 'Stock'],
                rows.map((r) => [r.product.name, r.variant.sku, r.variant.size, r.variant.color, r.variant.stock])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Stock</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by product name, variant SKU, size or colour..."
          className="h-10 w-full max-w-md rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs outline-none focus:border-[#356AE6]"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#F7F8FA] text-[#64748B]">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Size / Colour</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {rows.slice(0, 80).map(({ product, variant }) => (
                <tr key={variant.id} className="hover:bg-[#F7F8FA]">
                  <td className="px-4 py-2.5 font-mono text-[#172B4D]">{variant.sku}</td>
                  <td className="px-4 py-2.5 font-medium text-[#172B4D]">{product.name}</td>
                  <td className="px-4 py-2.5 text-[#64748B]">{variant.size} · {variant.color}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                        variant.stock === 0
                          ? 'bg-[#DC4545]/10 text-[#DC4545]'
                          : variant.stock <= lowStockThreshold
                            ? 'bg-[#E9A23B]/15 text-[#9A6010]'
                            : 'bg-[#16A36A]/10 text-[#16A36A]'
                      }`}
                    >
                      {variant.stock}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustTarget({ product, variant });
                        setNewStockVal(variant.stock);
                      }}
                      className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 text-[11px] font-semibold text-[#172B4D] hover:border-[#356AE6]"
                    >
                      Restock / Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Movement History */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] px-5 py-3.5 text-sm font-semibold text-[#172B4D]">
          Recent Inventory Movements
        </div>
        <div className="divide-y divide-[#F1F5F9] px-5 text-xs">
          {transactions.slice(0, 15).map((tx) => (
            <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <span className="font-mono font-semibold text-[#172B4D]">{tx.sku}</span> — {tx.productName}
                <span className="ml-2 text-[#64748B]">
                  ({tx.reason}{tx.supplierName ? ` · Supplier: ${tx.supplierName}` : ''})
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className={tx.change >= 0 ? 'font-bold text-[#16A36A]' : 'font-bold text-[#DC4545]'}>
                  {tx.change >= 0 ? `+${tx.change}` : tx.change} ({tx.previousStock} → {tx.newStock})
                </span>
                <span className="text-[#64748B]">{new Date(tx.createdAt).toLocaleDateString('en-IN')}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setAdjustTarget(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleAdjustSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 text-xs">
            <h3 className="text-base font-bold text-[#172B4D]">Adjust Stock — {adjustTarget.variant.sku}</h3>
            <p className="mt-1 text-[#64748B]">{adjustTarget.product.name} ({adjustTarget.variant.size} · {adjustTarget.variant.color})</p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold">New Stock Quantity *</label>
                <input type="number" min={0} required value={newStockVal} onChange={(e) => setNewStockVal(Number(e.target.value))} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Reason *</label>
                <input required value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
              <div>
                <label className="block font-semibold">Supplier (Optional)</label>
                <input value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder="e.g. Tiruppur Knitwear Mills" className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#172B4D] px-5 py-2 font-semibold text-white">Save Stock</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
