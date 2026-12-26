import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  IndianRupee,
  Package,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR } from '@/services/api';
import { statusBadgeClass, type AdminTab, type OverviewData, type OverviewRange } from './adminUtils';

interface Props {
  overview: OverviewData;
  range: OverviewRange;
  onChangeRange: (r: OverviewRange) => void;
  onNavigateTab: (t: AdminTab) => void;
}

const CHART_COLORS = ['#356AE6', '#16A36A', '#E9A23B', '#DC4545', '#172B4D', '#6366F1', '#0EA5E9'];

const RANGE_OPTIONS: Array<{ id: OverviewRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
  { id: '12m', label: '12 Months' },
];

export default function AdminOverviewSection({
  overview,
  range,
  onChangeRange,
  onNavigateTab,
}: Props) {
  const { kpis, charts, recentOrders, lowStockProducts, recentActivities } = overview;

  const kpiCards: Array<{
    label: string;
    value: string;
    delta?: number | null;
    icon: typeof IndianRupee;
    iconBg: string;
    target: AdminTab;
    subtext: string;
  }> = [
    {
      label: 'Total Revenue',
      value: formatINR(kpis.totalRevenue),
      delta: kpis.revenueDelta,
      icon: IndianRupee,
      iconBg: 'bg-[#356AE6]/10 text-[#356AE6]',
      target: 'payments',
      subtext: 'Verified paid & delivered sales',
    },
    {
      label: 'Total Orders',
      value: String(kpis.totalOrders),
      delta: kpis.ordersDelta,
      icon: Package,
      iconBg: 'bg-[#172B4D]/10 text-[#172B4D]',
      target: 'orders',
      subtext: 'All orders received',
    },
    {
      label: 'Total Customers',
      value: String(kpis.totalCustomers),
      delta: kpis.customersDelta,
      icon: Users,
      iconBg: 'bg-[#16A36A]/10 text-[#16A36A]',
      target: 'customers',
      subtext: 'Registered accounts',
    },
    {
      label: 'Active Products',
      value: String(kpis.activeProducts),
      icon: ShoppingBag,
      iconBg: 'bg-[#356AE6]/10 text-[#356AE6]',
      target: 'products',
      subtext: `${kpis.totalProducts} total in catalog`,
    },
    {
      label: 'Pending Orders',
      value: String(kpis.pendingOrders),
      icon: Clock,
      iconBg: 'bg-[#E9A23B]/15 text-[#9A6010]',
      target: 'orders',
      subtext: 'Awaiting fulfillment',
    },
    {
      label: 'Average Order Value',
      value: formatINR(kpis.averageOrderValue),
      delta: kpis.aovDelta,
      icon: TrendingUp,
      iconBg: 'bg-[#16A36A]/10 text-[#16A36A]',
      target: 'analytics',
      subtext: 'Revenue per successful order',
    },
    {
      label: 'Refunds',
      value: formatINR(kpis.totalRefunded),
      icon: RotateCcw,
      iconBg: 'bg-[#DC4545]/10 text-[#DC4545]',
      target: 'payments',
      subtext: 'Total refunded amount',
    },
    {
      label: 'Low Stock Products',
      value: String(kpis.lowStockCount),
      icon: AlertTriangle,
      iconBg: 'bg-[#E9A23B]/15 text-[#DC4545]',
      target: 'inventory',
      subtext: `${kpis.outOfStockCount} out-of-stock variants`,
    },
  ];

  const invBarData = charts.inventoryHealth.byCategory;

  return (
    <div className="space-y-6">
      {/* Top Toolbar & Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Sales &amp; Operations Overview</h1>
          <p className="text-xs text-[#64748B]">
            Live store performance calculated directly from your database records.
          </p>
        </div>

        <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto no-scrollbar rounded-xl border border-[#E5E7EB] bg-white p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeRange(opt.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                range === opt.id
                  ? 'bg-[#172B4D] text-white'
                  : 'text-[#64748B] hover:text-[#172B4D]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1 & 2: 8 Clickable KPI Summary Cards (2 per row on mobile, 4 per row on xl) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const positive = (card.delta ?? 0) >= 0;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.target)}
              className="group flex min-w-0 flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-left transition-all hover:border-[#356AE6]/50 sm:p-5"
            >
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <span className="block truncate text-xs font-medium text-[#64748B]">{card.label}</span>
                  <div className="mt-1.5 truncate text-lg font-bold tabular-nums text-[#172B4D] sm:text-2xl">
                    {card.value}
                  </div>
                </div>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${card.iconBg}`}>
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 text-xs">
                <span className="min-w-0 truncate text-[#64748B]">{card.subtext}</span>
                {card.delta !== undefined && card.delta !== null && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${
                      positive
                        ? 'bg-[#16A36A]/10 text-[#16A36A]'
                        : 'bg-[#DC4545]/10 text-[#DC4545]'
                    }`}
                  >
                    {positive ? (
                      <ArrowUpRight className="h-3 w-3" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" />
                    )}
                    {Math.abs(card.delta)}%
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Second Row: Revenue Trend (65%) + Order Status Distribution (35%) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#172B4D]">Revenue &amp; Sales Trend (₹)</h2>
              <p className="text-xs text-[#64748B]">Current period vs preceding period</p>
            </div>
          </div>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.revenueTrend}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#356AE6" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#356AE6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip formatter={(v) => formatINR(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="currentRevenue"
                  name="Current Period"
                  stroke="#356AE6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#revFill)"
                />
                <Area
                  type="monotone"
                  dataKey="previousRevenue"
                  name="Previous Period"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#172B4D]">Order Status Distribution</h2>
          <p className="text-xs text-[#64748B]">Current breakdown across all orders</p>
          {charts.ordersByStatus.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-xs text-[#64748B]">
              No orders recorded yet.
            </div>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.ordersByStatus}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={2}
                  >
                    {charts.ordersByStatus.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Third Row: Orders Overview Bar Chart (50%) + Payment Methods Donut (50%) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-sm font-semibold text-[#172B4D]">Orders Overview</h2>
          <p className="text-xs text-[#64748B]">Placed vs delivered vs cancelled volume</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.ordersTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="placed" name="Placed" fill="#172B4D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="delivered" name="Delivered" fill="#16A36A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="cancelled" name="Cancelled" fill="#DC4545" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-sm font-semibold text-[#172B4D]">Payment Methods</h2>
          <p className="text-xs text-[#64748B]">Razorpay, Cash on Delivery &amp; failures</p>
          {charts.paymentMethods.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
              No payment records yet.
            </div>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.paymentMethods}
                    dataKey="count"
                    nameKey="method"
                    innerRadius={50}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {charts.paymentMethods.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Fourth Row: Top Selling Products + Inventory Health */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#172B4D]">Top Selling Products</h2>
              <p className="text-xs text-[#64748B]">Ranked by revenue generated</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs font-semibold text-[#356AE6] hover:underline"
            >
              All Products
            </button>
          </div>
          {charts.topSellingProducts.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
              No product sales recorded yet.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart layout="vertical" data={charts.topSellingProducts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={130}
                      tick={{ fontSize: 11, fill: '#172B4D' }}
                    />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Bar dataKey="revenue" name="Revenue" fill="#356AE6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="divide-y divide-[#F1F5F9] text-xs">
                {charts.topSellingProducts.slice(0, 4).map((p) => (
                  <div key={p.productId} className="flex items-center justify-between py-2">
                    <span className="truncate pr-3 font-medium text-[#172B4D]">{p.name}</span>
                    <span className="shrink-0 text-[#64748B]">
                      {p.unitsSold} sold · <strong className="text-[#172B4D]">{formatINR(p.revenue)}</strong> · Stock:{' '}
                      {p.stockRemaining}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#172B4D]">Inventory Health &amp; Alerts</h2>
              <p className="text-xs text-[#64748B]">
                In stock ({charts.inventoryHealth.inStock}) · Low ({charts.inventoryHealth.lowStock}) · Out ({charts.inventoryHealth.outOfStock})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs font-semibold text-[#356AE6] hover:underline"
            >
              Manage Stock
            </button>
          </div>
          <div className="mt-4 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={invBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="inStock" name="In Stock" fill="#16A36A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="lowStock" name="Low Stock" fill="#E9A23B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outOfStock" name="Out of Stock" fill="#DC4545" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 divide-y divide-[#F1F5F9] text-xs">
            {lowStockProducts.slice(0, 4).map((lp) => {
              const minStock = Math.min(...lp.variants.map((v) => v.stock));
              return (
                <div key={lp.id} className="flex items-center justify-between py-2">
                  <span className="truncate font-medium text-[#172B4D]">{lp.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      minStock === 0
                        ? 'bg-[#DC4545]/10 text-[#DC4545]'
                        : 'bg-[#E9A23B]/15 text-[#9A6010]'
                    }`}
                  >
                    Min stock: {minStock}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Orders & Latest Audit Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E7EB] bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
            <h2 className="text-sm font-semibold text-[#172B4D]">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-semibold text-[#356AE6] hover:underline"
            >
              View All Orders →
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">No orders to display.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F8FA] text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Order ID</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#F7F8FA]">
                      <td className="px-5 py-3 font-mono font-semibold text-[#172B4D]">{o.orderNumber}</td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#172B4D]">{o.customerName}</div>
                        <div className="text-[11px] text-[#64748B]">{o.customerMobile}</div>
                      </td>
                      <td className="px-5 py-3 font-semibold text-[#172B4D]">{formatINR(o.totalAmount)}</td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusBadgeClass(o.orderStatus)}`}>
                          {o.orderStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
            <h2 className="text-sm font-semibold text-[#172B4D]">Latest Activities</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('team')}
              className="text-xs font-semibold text-[#356AE6] hover:underline"
            >
              Audit Logs
            </button>
          </div>
          {recentActivities.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Store changes will appear here automatically.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9] px-5 py-2">
              {recentActivities.map((act) => (
                <div key={act.id} className="py-3 text-xs">
                  <div className="font-medium text-[#172B4D]">{act.summary}</div>
                  <div className="mt-0.5 text-[11px] text-[#64748B]">
                    {act.actorEmail} · {new Date(act.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
