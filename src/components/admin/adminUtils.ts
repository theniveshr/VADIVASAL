import type { Order, Role } from '../../types';
import { formatINR } from '../../lib/api';

export type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'offers'
  | 'customers'
  | 'payments'
  | 'analytics'
  | 'cms'
  | 'settings'
  | 'team'
  | 'notifications'
  | 'support';

export type OverviewRange = 'today' | '7d' | '30d' | '90d' | '12m';

export interface OverviewData {
  range: OverviewRange;
  kpis: {
    totalRevenue: number;
    revenueDelta: number | null;
    totalOrders: number;
    ordersDelta: number | null;
    totalCustomers: number;
    customersDelta: number | null;
    totalProducts: number;
    activeProducts: number;
    pendingOrders: number;
    averageOrderValue: number;
    aovDelta: number | null;
    totalRefunded: number;
    lowStockCount: number;
    outOfStockCount: number;
    successfulPayments: number;
    failedPayments: number;
  };
  recentOrders: Order[];
  lowStockProducts: Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    variants: Array<{ id: string; size: string; color: string; stock: number; sku: string }>;
  }>;
  recentActivities: Array<{
    id: string;
    actorEmail: string;
    actorRole: Role;
    action: string;
    targetType: string;
    summary: string;
    createdAt: string;
  }>;
  charts: {
    revenueTrend: Array<{ label: string; currentRevenue: number; previousRevenue: number }>;
    ordersTrend: Array<{ label: string; placed: number; delivered: number; cancelled: number }>;
    ordersByStatus: Array<{ status: string; count: number }>;
    topSellingProducts: Array<{
      productId: string;
      name: string;
      unitsSold: number;
      revenue: number;
      stockRemaining: number;
    }>;
    paymentMethods: Array<{ method: string; count: number }>;
    inventoryHealth: {
      inStock: number;
      lowStock: number;
      outOfStock: number;
      byCategory: Array<{ category: string; inStock: number; lowStock: number; outOfStock: number }>;
    };
    categoryPerformance: Array<{ category: string; revenue: number }>;
  };
}

export interface AdminNotification {
  id: string;
  type: 'order' | 'payment' | 'stock' | 'return' | 'support';
  severity: 'info' | 'warning' | 'danger';
  title: string;
  detail: string;
  timestamp: string;
  targetTab: AdminTab;
  read: boolean;
}

export const ROLE_META: Record<
  Exclude<Role, 'customer'>,
  { label: string; scope: string }
> = {
  super_admin: { label: 'Super Admin', scope: 'Full system access, team roles & database backups' },
  admin: { label: 'Admin', scope: 'Full store operations, settings, products, orders & refunds' },
  order_manager: { label: 'Order Manager', scope: 'Orders, shipping tracking, returns & customer lookup' },
  inventory_manager: { label: 'Inventory Manager', scope: 'Products, stock levels & restock history' },
  marketing_manager: { label: 'Marketing Manager', scope: 'Offers, coupons, analytics & store banners' },
  support_executive: { label: 'Support Executive', scope: 'Customer accounts, enquiries & return requests' },
  finance_manager: { label: 'Finance Manager', scope: 'Payments, Razorpay reconciliation, refunds & reports' },
};

export function statusBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === 'delivered' || s === 'paid' || s === 'confirmed' || s === 'resolved' || s === 'active') {
    return 'bg-[#16A36A]/10 text-[#16A36A] border-[#16A36A]/25';
  }
  if (s === 'cancelled' || s === 'failed' || s === 'refunded' || s === 'inactive' || s === 'blocked') {
    return 'bg-[#DC4545]/10 text-[#DC4545] border-[#DC4545]/25';
  }
  if (s.includes('pending') || s.includes('return') || s === 'open' || s === 'in review') {
    return 'bg-[#E9A23B]/15 text-[#9A6010] border-[#E9A23B]/35';
  }
  return 'bg-[#356AE6]/10 text-[#356AE6] border-[#356AE6]/25';
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printAdminOrderInvoice(order: Order, storeAddress = 'Kalayarkoil, Sivaganga District, Tamil Nadu 630551') {
  const win = window.open('', '_blank', 'width=840,height=720');
  if (!win) return false;
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = order.items
    .map(
      (it) =>
        `<tr><td>${esc(it.name)}<br/><small style="color:#64748B">Size: ${esc(it.size)} · Colour: ${esc(it.color)} · SKU: ${esc(it.sku)}</small></td><td style="text-align:right">${it.quantity}</td><td style="text-align:right">${formatINR(it.unitPrice)}</td><td style="text-align:right">${formatINR(it.lineTotal)}</td></tr>`
    )
    .join('');

  win.document.open();
  win.document.write(`<!doctype html>
<html><head><meta charset="utf-8"/><title>Invoice ${esc(order.orderNumber)}</title>
<style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#172B4D;max-width:780px;margin:0 auto}h1{margin:0 0 4px;font-size:20px;letter-spacing:.1em}table{width:100%;border-collapse:collapse;margin:20px 0;font-size:13px}th,td{padding:10px 8px;border-bottom:1px solid #E5E7EB;text-align:left}th{font-size:11px;text-transform:uppercase;color:#64748B}.box{display:flex;justify-content:space-between;gap:24px;border-y:1px solid #E5E7EB;padding:14px 0;margin:16px 0;font-size:13px;line-height:1.6}@media print{button{display:none}}</style></head>
<body><h1>VADIVASAL — TAX / ORDER INVOICE</h1><div style="color:#64748B;font-size:12px">${esc(storeAddress)}</div>
<div class="box"><div><strong>Order #${esc(order.orderNumber)}</strong><br/>Date: ${esc(new Date(order.createdAt).toLocaleString('en-IN'))}<br/>Status: ${esc(order.orderStatus)}<br/>Payment: ${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay'} (${esc(order.paymentStatus)})</div>
<div><strong>Ship To</strong><br/>${esc(order.shippingAddress.fullName)}<br/>${esc(order.shippingAddress.houseNo)}, ${esc(order.shippingAddress.street)}, ${esc(order.shippingAddress.area)}<br/>${esc(order.shippingAddress.city)}, ${esc(order.shippingAddress.state)} - ${esc(order.shippingAddress.pincode)}<br/>Phone: ${esc(order.shippingAddress.mobile)}</div></div>
<table><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit</th><th style="text-align:right">Total</th></tr></thead><tbody>${rows}</tbody></table>
<div style="max-width:280px;margin-left:auto;font-size:13px;line-height:1.9">
<div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>${formatINR(order.subtotal)}</span></div>
${order.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:#16A36A"><span>Discount</span><span>-${formatINR(order.discountAmount)}</span></div>` : ''}
<div style="display:flex;justify-content:space-between"><span>Shipping</span><span>${order.shippingCharge === 0 ? 'Free' : formatINR(order.shippingCharge)}</span></div>
<div style="display:flex;justify-content:space-between"><span>Tax</span><span>${formatINR(order.taxAmount)}</span></div>
<div style="display:flex;justify-content:space-between;font-weight:700;font-size:16px;border-top:2px solid #172B4D;padding-top:6px;margin-top:6px"><span>Grand Total</span><span>${formatINR(order.totalAmount)}</span></div></div>
<p><button onclick="window.print()" style="background:#172B4D;color:#fff;border:none;padding:10px 18px;border-radius:8px;cursor:pointer;font-size:12px">Print / Save PDF</button></p></body></html>`);
  win.document.close();
  return true;
}
