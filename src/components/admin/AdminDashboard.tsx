import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  CreditCard,
  LogOut,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Users,
  Shield,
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
  Coupon,
  InventoryTransaction,
  Order,
  OrderStatus,
  PaymentRecord,
  Product,
  Role,
  SafeUser,
  StoreSettings,
} from '../../types';
import { apiFetch, formatINR, setAdminToken } from '../../lib/api';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'inventory'
  | 'offers'
  | 'customers'
  | 'payments'
  | 'settings'
  | 'team';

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

interface Props {
  onExitAdmin: () => void;
  onSettingsUpdated: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

interface OverviewData {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    pendingOrders: number;
    successfulPayments: number;
    failedPayments: number;
  };
  recentOrders: Order[];
  lowStockProducts: Product[];
  charts: {
    dailyRevenue: Array<{ date: string; revenue: number }>;
    ordersByStatus: Array<{ status: string; count: number }>;
    categoryPerformance: Array<{ category: string; revenue: number }>;
  };
}

export default function AdminDashboard({ onExitAdmin, onSettingsUpdated, onToast }: Props) {
  const [checking, setChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [admin, setAdmin] = useState<SafeUser | null>(null);
  const [tab, setTab] = useState<AdminTab>('overview');

  // Auth form
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Data states
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invTx, setInvTx] = useState<InventoryTransaction[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<Array<SafeUser & { orderCount: number; totalSpent: number }>>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [team, setTeam] = useState<SafeUser[]>([]);

  // Quick product creation state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    brand: 'VADIVASAL Studio',
    category: 'men' as 'men' | 'kids' | 'footwear',
    subcategory: 'Casual Shirts',
    sku: '',
    regularPrice: 1299,
    sellingPrice: 799,
    description: 'Comfortable everyday apparel crafted for Indian climate.',
    stock: 15,
    image: '/src/assets/images/product_shirt_showcase_1798215828393.jpg',
  });

  // Quick coupon creation state
  const [showAddCoupon, setShowAddCoupon] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    title: '',
    description: '',
    type: 'special_price' as 'percentage' | 'fixed' | 'special_price',
    value: 99,
    minPurchase: 0,
    requiresInstagramFollow: true,
    requiresInstagramTagCount: 0,
    terms: 'Limited stock campaign. Manual verification applies.',
  });

  // Team member form
  const [newMember, setNewMember] = useState({
    name: '',
    email: '',
    password: '',
    role: 'order_manager' as Role,
  });

  const checkStatus = () => {
    setChecking(true);
    apiFetch<{ setupRequired: boolean; admin: SafeUser | null }>('/api/auth/admin-status', { scope: 'admin' })
      .then((res) => {
        setSetupRequired(res.setupRequired);
        setAdmin(res.admin);
      })
      .finally(() => setChecking(false));
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const loadTabData = async (currentTab: AdminTab) => {
    if (!admin) return;
    try {
      if (currentTab === 'overview') {
        const res = await apiFetch<OverviewData>('/api/admin/overview', { scope: 'admin' });
        setOverview(res);
      } else if (currentTab === 'products') {
        const res = await apiFetch<{ products: Product[] }>('/api/admin/products', { scope: 'admin' });
        setProducts(res.products);
      } else if (currentTab === 'orders') {
        const res = await apiFetch<{ orders: Order[] }>('/api/admin/orders', { scope: 'admin' });
        setOrders(res.orders);
      } else if (currentTab === 'inventory') {
        const res = await apiFetch<{ products: Product[]; transactions: InventoryTransaction[] }>('/api/admin/inventory', {
          scope: 'admin',
        });
        setProducts(res.products);
        setInvTx(res.transactions);
      } else if (currentTab === 'offers') {
        const res = await apiFetch<{ coupons: Coupon[] }>('/api/admin/coupons', { scope: 'admin' });
        setCoupons(res.coupons);
      } else if (currentTab === 'customers') {
        const res = await apiFetch<{ customers: Array<SafeUser & { orderCount: number; totalSpent: number }> }>(
          '/api/admin/customers',
          { scope: 'admin' }
        );
        setCustomers(res.customers);
      } else if (currentTab === 'payments') {
        const res = await apiFetch<{ payments: PaymentRecord[] }>('/api/admin/payments', { scope: 'admin' });
        setPayments(res.payments);
      } else if (currentTab === 'settings') {
        const res = await apiFetch<{ settings: StoreSettings }>('/api/admin/settings', { scope: 'admin' });
        setSettings(res.settings);
      } else if (currentTab === 'team' && admin.role === 'super_admin') {
        const res = await apiFetch<{ team: SafeUser[] }>('/api/admin/team', { scope: 'admin' });
        setTeam(res.team);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load admin data.', 'error');
    }
  };

  useEffect(() => {
    if (admin) {
      void loadTabData(tab);
    }
  }, [admin, tab]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (setupRequired) {
        const res = await apiFetch<{ admin: SafeUser; token: string }>('/api/auth/admin-setup', {
          method: 'POST',
          scope: 'admin',
          body: JSON.stringify({ name: authName, email: authEmail, password: authPassword }),
        });
        setAdminToken(res.token);
        setAdmin(res.admin);
        setSetupRequired(false);
        onToast('Super Admin account initialized.', 'success');
      } else {
        const res = await apiFetch<{ admin: SafeUser; token: string }>('/api/auth/admin-login', {
          method: 'POST',
          scope: 'admin',
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
        setAdminToken(res.token);
        setAdmin(res.admin);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/admin-logout', { method: 'POST', scope: 'admin' });
    setAdminToken(null);
    setAdmin(null);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const sizes = newProd.category === 'footwear' ? ['UK 7', 'UK 8', 'UK 9'] : newProd.category === 'kids' ? ['3-4Y', '5-6Y', '7-8Y'] : ['M', 'L', 'XL'];
      await apiFetch('/api/admin/products', {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify({
          name: newProd.name,
          brand: newProd.brand,
          category: newProd.category,
          subcategory: newProd.subcategory,
          sku: newProd.sku.toUpperCase(),
          regularPrice: Number(newProd.regularPrice),
          sellingPrice: Number(newProd.sellingPrice),
          description: newProd.description,
          images: [newProd.image],
          status: 'active',
          featured: true,
          newArrival: true,
          bestseller: false,
          variants: sizes.map((s) => ({
            size: s,
            color: 'Signature',
            colorHex: '#2B2B2E',
            stock: Number(newProd.stock),
            sku: `${newProd.sku.toUpperCase()}-${s.replace(/\s+/g, '')}`,
          })),
        }),
      });
      setShowAddProduct(false);
      setNewProd({ ...newProd, name: '', sku: '' });
      onToast('Product added to catalog.', 'success');
      void loadTabData('products');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE', scope: 'admin' });
      onToast('Product deleted.', 'info');
      void loadTabData('products');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, orderStatus: OrderStatus, trackingNumber?: string, instagramVerified?: boolean) => {
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        scope: 'admin',
        body: JSON.stringify({ orderStatus, trackingNumber, instagramVerified }),
      });
      onToast(`Order updated to ${orderStatus}.`, 'success');
      void loadTabData('orders');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleAdjustStock = async (productId: string, variantId: string, newStock: number) => {
    try {
      await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify({ productId, variantId, newStock, reason: 'Manual admin stock update' }),
      });
      onToast('Stock adjusted.', 'success');
      void loadTabData('inventory');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Stock adjustment failed.', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const start = new Date().toISOString();
      const end = new Date(Date.now() + 30 * 86400_000).toISOString();
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify({
          ...newCoupon,
          value: Number(newCoupon.value),
          minPurchase: Number(newCoupon.minPurchase),
          requiresInstagramTagCount: Number(newCoupon.requiresInstagramTagCount),
          scope: 'all',
          startDate: start,
          endDate: end,
          usageLimit: 200,
          active: true,
        }),
      });
      setShowAddCoupon(false);
      setNewCoupon({ ...newCoupon, code: '', title: '', description: '' });
      onToast('Offer campaign created.', 'success');
      void loadTabData('offers');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create offer.', 'error');
    }
  };

  const handleToggleCoupon = async (c: Coupon) => {
    try {
      await apiFetch(`/api/admin/coupons/${c.id}`, {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify({ active: !c.active }),
      });
      void loadTabData('offers');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify(settings),
      });
      onSettingsUpdated();
      onToast('Store settings saved.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleRefund = async (paymentId: string) => {
    try {
      await apiFetch(`/api/admin/payments/${paymentId}/refund`, { method: 'POST', scope: 'admin' });
      onToast('Refund recorded.', 'success');
      void loadTabData('payments');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Refund failed.', 'error');
    }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/team', {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify(newMember),
      });
      setNewMember({ name: '', email: '', password: '', role: 'order_manager' });
      onToast('Admin team member added.', 'success');
      void loadTabData('team');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add team member.', 'error');
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F6F1] text-sm text-[#66635E]">
        Loading admin console...
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F6F1] p-6">
        <button
          type="button"
          onClick={onExitAdmin}
          className="mb-8 inline-flex items-center gap-2 text-xs text-[#66635E] hover:text-[#171717]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Storefront</span>
        </button>

        <div className="w-full max-w-md border border-[#E2DDD4] bg-white p-8">
          <div className="text-xs font-medium text-[#E87532]">
            {setupRequired ? 'First-Run Store Setup' : 'Admin Access'}
          </div>
          <h1 className="mt-1 font-display text-3xl text-[#171717]">
            {setupRequired ? 'Claim Admin Account' : 'Admin Sign In'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#66635E]">
            {setupRequired
              ? 'No admin password is set yet. Create the Super Admin account now (locks itself permanently once created).'
              : 'Sign in with your role-based admin credentials to manage inventory, offers, and orders.'}
          </p>

          {authError && (
            <div className="mt-4 border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">{authError}</div>
          )}

          <form onSubmit={handleAdminAuth} className="mt-6 space-y-3.5">
            {setupRequired && (
              <input
                type="text"
                required
                placeholder="Store Owner Name"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                className="h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
              />
            )}
            <input
              type="email"
              required
              placeholder="Admin Email"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
            />
            <input
              type="password"
              required
              minLength={setupRequired ? 8 : 1}
              placeholder={setupRequired ? 'Choose strong password (8+ chars)' : 'Password'}
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className="h-11 w-full border border-[#E2DDD4] px-3 text-sm outline-none focus:border-[#171717]"
            />
            <button
              type="submit"
              className="h-11 w-full bg-[#171717] text-sm font-medium text-white transition-colors hover:bg-[#E87532]"
            >
              {setupRequired ? 'Initialize Super Admin' : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3; roles?: Role[] }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'orders', label: 'Orders', icon: Package, roles: ['super_admin', 'admin', 'order_manager'] },
    { id: 'products', label: 'Products', icon: ShoppingBag },
    { id: 'inventory', label: 'Inventory', icon: Boxes, roles: ['super_admin', 'admin', 'inventory_manager'] },
    { id: 'offers', label: 'Offers', icon: Tag },
    { id: 'customers', label: 'Customers', icon: Users, roles: ['super_admin', 'admin', 'order_manager'] },
    { id: 'payments', label: 'Payments', icon: CreditCard, roles: ['super_admin', 'admin', 'order_manager'] },
    { id: 'settings', label: 'Settings', icon: Settings, roles: ['super_admin', 'admin'] },
    { id: 'team', label: 'Team Roles', icon: Shield, roles: ['super_admin'] },
  ];

  const allowedNav = navItems.filter((n) => !n.roles || n.roles.includes(admin.role));

  return (
    <div className="flex min-h-screen bg-[#F5F4F0] text-[#171717]">
      {/* Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#E2DDD4] bg-[#171717] text-white md:flex">
        <div className="border-b border-white/10 px-6 py-5">
          <div className="font-display text-xl tracking-wide">VADIVASAL</div>
          <div className="mt-0.5 text-xs text-white/60">Admin Workspace</div>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                  active ? 'bg-[#E87532] font-medium text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-4 text-xs">
          <div className="truncate font-medium">{admin.name}</div>
          <div className="text-white/50">{admin.role.replace('_', ' ')}</div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="flex-1 border border-white/20 py-1.5 text-center hover:bg-white/10"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center border border-white/20 px-2.5 hover:bg-white/10"
              aria-label="Sign out admin"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-x-hidden">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD4] bg-white px-6 py-4">
          <div className="text-sm text-[#66635E]">
            Admin <span aria-hidden="true">/</span>{' '}
            <span className="font-semibold capitalize text-[#171717]">{tab}</span>
          </div>
          <div className="flex items-center gap-3 md:hidden">
            <select
              value={tab}
              onChange={(e) => setTab(e.target.value as AdminTab)}
              className="border border-[#E2DDD4] px-2 py-1 text-xs"
            >
              {allowedNav.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <button type="button" onClick={onExitAdmin} className="text-xs underline">
              Store
            </button>
          </div>
          <div className="hidden text-xs text-[#66635E] md:block">
            {admin.email} · {admin.role.replace('_', ' ')}
          </div>
        </header>

        <main className="flex-1 p-6">
          {/* OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Verified Revenue', value: formatINR(overview.kpis.totalRevenue) },
                  { label: 'Total Orders', value: String(overview.kpis.totalOrders) },
                  { label: 'Pending Orders', value: String(overview.kpis.pendingOrders) },
                  { label: 'Total Products', value: String(overview.kpis.totalProducts) },
                  { label: 'Low Stock Items', value: String(overview.kpis.lowStockCount) },
                  { label: 'Registered Customers', value: String(overview.kpis.totalCustomers) },
                  { label: 'Successful Payments', value: String(overview.kpis.successfulPayments) },
                  { label: 'Failed Payments', value: String(overview.kpis.failedPayments) },
                ].map((k) => (
                  <div key={k.label} className="border border-[#E2DDD4] bg-white p-5">
                    <div className="text-xs text-[#66635E]">{k.label}</div>
                    <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#171717]">{k.value}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="border border-[#E2DDD4] bg-white p-5">
                  <h2 className="text-sm font-semibold text-[#171717]">Daily Revenue (INR)</h2>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.charts.dailyRevenue}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(val) => formatINR(Number(val))} />
                        <Bar dataKey="revenue" fill="#171717" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="border border-[#E2DDD4] bg-white p-5">
                  <h2 className="text-sm font-semibold text-[#171717]">Category Performance (INR)</h2>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.charts.categoryPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                        <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(val) => formatINR(Number(val))} />
                        <Bar dataKey="revenue" fill="#E87532" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="border border-[#E2DDD4] bg-white">
                <div className="border-b border-[#E2DDD4] px-5 py-4 text-sm font-semibold">Recent Orders</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2DDD4] bg-[#F8F6F1] text-[#66635E]">
                      <tr>
                        <th className="px-4 py-3">Order ID</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Payment</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {overview.recentOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[#F8F6F1]">
                          <td className="px-4 py-3 font-mono font-medium">{o.orderNumber}</td>
                          <td className="px-4 py-3">{o.customerName}</td>
                          <td className="px-4 py-3">{o.orderStatus}</td>
                          <td className="px-4 py-3 capitalize">{o.paymentStatus}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(o.totalAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {tab === 'products' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl">Product Catalog</h2>
                <button
                  type="button"
                  onClick={() => setShowAddProduct((s) => !s)}
                  className="inline-flex items-center gap-2 bg-[#171717] px-4 py-2 text-xs font-medium text-white hover:bg-[#E87532]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Product</span>
                </button>
              </div>

              {showAddProduct && (
                <form onSubmit={handleCreateProduct} className="grid gap-3 border border-[#E2DDD4] bg-white p-5 sm:grid-cols-3">
                  <input
                    required
                    placeholder="Product Name"
                    value={newProd.name}
                    onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <input
                    required
                    placeholder="SKU (e.g. VDV-SH-99)"
                    value={newProd.sku}
                    onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <select
                    value={newProd.category}
                    onChange={(e) => setNewProd({ ...newProd, category: e.target.value as 'men' | 'kids' | 'footwear' })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  >
                    <option value="men">Men's Wear</option>
                    <option value="kids">Kids' Wear</option>
                    <option value="footwear">Footwear</option>
                  </select>
                  <input
                    required
                    placeholder="Subcategory"
                    value={newProd.subcategory}
                    onChange={(e) => setNewProd({ ...newProd, subcategory: e.target.value })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="MRP"
                    value={newProd.regularPrice}
                    onChange={(e) => setNewProd({ ...newProd, regularPrice: Number(e.target.value) })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Selling Price"
                    value={newProd.sellingPrice}
                    onChange={(e) => setNewProd({ ...newProd, sellingPrice: Number(e.target.value) })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Initial Stock per Size"
                    value={newProd.stock}
                    onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <select
                    value={newProd.image}
                    onChange={(e) => setNewProd({ ...newProd, image: e.target.value })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs sm:col-span-2"
                  >
                    <option value="/src/assets/images/product_shirt_showcase_1798215828393.jpg">Studio Shirts Image</option>
                    <option value="/src/assets/images/product_denim_trousers_1798215830405.jpg">Denim & Trousers Image</option>
                    <option value="/src/assets/images/category_kids_wear_1798215827404.jpg">Kids Wear Image</option>
                    <option value="/src/assets/images/category_footwear_1798215826264.jpg">Footwear Image</option>
                  </select>
                  <button type="submit" className="h-10 bg-[#E87532] text-xs font-medium text-white hover:bg-[#C95F20]">
                    Save Product
                  </button>
                </form>
              )}

              <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2DDD4] bg-[#F8F6F1] text-[#66635E]">
                    <tr>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8F6F1]">
                        <td className="px-4 py-3 font-mono">{p.sku}</td>
                        <td className="px-4 py-3 font-medium">{p.name}</td>
                        <td className="px-4 py-3 capitalize">{p.category} · {p.subcategory}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(p.sellingPrice)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {p.variants.reduce((s, v) => s + v.stock, 0)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="text-red-700 hover:underline"
                            aria-label="Delete product"
                          >
                            <Trash2 className="inline h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl">Order Management</h2>
              <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2DDD4] bg-[#F8F6F1] text-[#66635E]">
                    <tr>
                      <th className="px-4 py-3">Order ID</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Instagram Offer</th>
                      <th className="px-4 py-3">Update Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono font-medium">{o.orderNumber}</td>
                        <td className="px-4 py-3">
                          <div>{o.customerName}</div>
                          <div className="text-[#66635E]">{o.customerMobile}</div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{formatINR(o.totalAmount)}</td>
                        <td className="px-4 py-3 capitalize">{o.paymentStatus}</td>
                        <td className="px-4 py-3">
                          {o.instagramHandleSubmitted ? (
                            <div className="space-y-1">
                              <div className="font-mono text-[#C95F20]">{o.instagramHandleSubmitted}</div>
                              <button
                                type="button"
                                onClick={() => handleOrderStatus(o.id, o.orderStatus, o.trackingNumber, !o.instagramVerified)}
                                className="underline"
                              >
                                {o.instagramVerified ? 'Verified' : 'Mark Verified'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[#66635E]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={o.orderStatus}
                            onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus, o.trackingNumber)}
                            className="border border-[#E2DDD4] bg-white px-2 py-1.5 text-xs"
                          >
                            {ALL_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl">Inventory Control</h2>
              <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2DDD4] bg-[#F8F6F1] text-[#66635E]">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Variant SKU</th>
                      <th className="px-4 py-3">Size / Color</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {products.slice(0, 10).flatMap((p) =>
                      p.variants.slice(0, 3).map((v) => (
                        <tr key={v.id} className={v.stock <= 5 ? 'bg-amber-50/60' : ''}>
                          <td className="px-4 py-2.5">{p.name}</td>
                          <td className="px-4 py-2.5 font-mono">{v.sku}</td>
                          <td className="px-4 py-2.5">{v.size} · {v.color}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{v.stock}</td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(p.id, v.id, v.stock + 5)}
                              className="border border-[#171717] px-2.5 py-1 text-[11px] hover:bg-[#171717] hover:text-white"
                            >
                              +5 Units
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border border-[#E2DDD4] bg-white">
                <div className="border-b border-[#E2DDD4] px-4 py-3 text-xs font-semibold">Recent Stock Movements</div>
                <div className="divide-y divide-[#EFECE6] text-xs">
                  {invTx.slice(0, 12).map((tx) => (
                    <div key={tx.id} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
                      <span>
                        <span className="font-mono">{tx.sku}</span> · {tx.reason}
                      </span>
                      <span className="font-mono tabular-nums">
                        {tx.previousStock} → {tx.newStock} ({tx.change >= 0 ? `+${tx.change}` : tx.change})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* OFFERS */}
          {tab === 'offers' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl">Promotional Campaigns & Coupons</h2>
                <button
                  type="button"
                  onClick={() => setShowAddCoupon((s) => !s)}
                  className="inline-flex items-center gap-2 bg-[#171717] px-4 py-2 text-xs font-medium text-white hover:bg-[#E87532]"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Campaign</span>
                </button>
              </div>

              {showAddCoupon && (
                <form onSubmit={handleCreateCoupon} className="grid gap-3 border border-[#E2DDD4] bg-white p-5 sm:grid-cols-3">
                  <input
                    required
                    placeholder="Code (e.g. FESTIVE15)"
                    value={newCoupon.code}
                    onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <input
                    required
                    placeholder="Campaign Title"
                    value={newCoupon.title}
                    onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <select
                    value={newCoupon.type}
                    onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as 'percentage' | 'fixed' | 'special_price' })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  >
                    <option value="special_price">Special Offer Price (₹)</option>
                    <option value="percentage">Percentage Off (%)</option>
                    <option value="fixed">Fixed Discount (₹)</option>
                  </select>
                  <input
                    required
                    type="number"
                    placeholder="Value"
                    value={newCoupon.value}
                    onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs"
                  />
                  <input
                    required
                    placeholder="Description"
                    value={newCoupon.description}
                    onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                    className="h-10 border border-[#E2DDD4] px-3 text-xs sm:col-span-2"
                  />
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={newCoupon.requiresInstagramFollow}
                      onChange={(e) => setNewCoupon({ ...newCoupon, requiresInstagramFollow: e.target.checked })}
                    />
                    <span>Requires Instagram Follow (Manual)</span>
                  </label>
                  <button type="submit" className="h-10 bg-[#E87532] text-xs font-medium text-white hover:bg-[#C95F20]">
                    Save Campaign
                  </button>
                </form>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {coupons.map((c) => (
                  <div key={c.id} className="border border-[#E2DDD4] bg-white p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-sm font-semibold text-[#C95F20]">{c.code}</div>
                        <h3 className="mt-1 font-medium text-[#171717]">{c.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c)}
                        className={`border px-3 py-1 text-xs ${
                          c.active ? 'border-emerald-700 text-emerald-800' : 'border-[#E2DDD4] text-[#66635E]'
                        }`}
                      >
                        {c.active ? 'Active' : 'Paused'}
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-[#66635E]">{c.terms}</p>
                    <div className="mt-3 text-xs tabular-nums text-[#66635E]">
                      Used: {c.usedCount} / {c.usageLimit}
                      {c.requiresInstagramFollow && ' · Manual Instagram verification required'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl">Customers</h2>
              <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2DDD4] bg-[#F8F6F1] text-[#66635E]">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Mobile</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {customers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#66635E]">
                          No registered customer accounts yet.
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-medium">{c.name}</td>
                          <td className="px-4 py-3">{c.email}</td>
                          <td className="px-4 py-3 font-mono">{c.mobile}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{c.orderCount}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(c.totalSpent)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PAYMENTS */}
          {tab === 'payments' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl">Payment Transactions</h2>
              <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2DDD4] bg-[#F8F6F1] text-[#66635E]">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Razorpay Payment ID</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3 text-right">Refund</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono">{p.orderNumber}</td>
                        <td className="px-4 py-3 font-mono">{p.razorpayPaymentId || '—'}</td>
                        <td className="px-4 py-3">{p.mode}</td>
                        <td className="px-4 py-3 capitalize">{p.status}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(p.amount)}</td>
                        <td className="px-4 py-3 text-right">
                          {p.status === 'paid' && (
                            <button
                              type="button"
                              onClick={() => handleRefund(p.id)}
                              className="text-xs underline hover:text-[#E87532]"
                            >
                              Record Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STORE SETTINGS */}
          {tab === 'settings' && settings && (
            <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-5 border border-[#E2DDD4] bg-white p-6">
              <h2 className="font-display text-2xl">Store & Delivery Settings</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs text-[#66635E]">Store Name</label>
                  <input
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#66635E]">Tamil Store Name</label>
                  <input
                    value={settings.storeNameTa}
                    onChange={(e) => setSettings({ ...settings, storeNameTa: e.target.value })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#66635E]">Instagram Handle</label>
                  <input
                    value={settings.instagramHandle}
                    onChange={(e) => setSettings({ ...settings, instagramHandle: e.target.value })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#66635E]">WhatsApp Number</label>
                  <input
                    value={settings.whatsappNumber}
                    onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-[#66635E]">Announcement Bar Text</label>
                  <input
                    value={settings.announcementBar}
                    onChange={(e) => setSettings({ ...settings, announcementBar: e.target.value })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#66635E]">Free Shipping Threshold (₹)</label>
                  <input
                    type="number"
                    value={settings.freeShippingThreshold}
                    onChange={(e) => setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#66635E]">Standard Shipping Charge (₹)</label>
                  <input
                    type="number"
                    value={settings.standardShippingCharge}
                    onChange={(e) => setSettings({ ...settings, standardShippingCharge: Number(e.target.value) })}
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-[#66635E]">Serviceable PIN Codes (comma-separated)</label>
                  <input
                    value={settings.serviceablePincodes.join(', ')}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        serviceablePincodes: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="mt-1 h-10 w-full border border-[#E2DDD4] px-3 font-mono text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={settings.codEnabled}
                    onChange={(e) => setSettings({ ...settings, codEnabled: e.target.checked })}
                  />
                  <span>Enable Cash on Delivery (COD)</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={settings.pickupEnabled}
                    onChange={(e) => setSettings({ ...settings, pickupEnabled: e.target.checked })}
                  />
                  <span>Enable In-Store Pickup</span>
                </label>
              </div>
              <button type="submit" className="h-11 bg-[#171717] px-6 text-sm font-medium text-white hover:bg-[#E87532]">
                Save Store Settings
              </button>
            </form>
          )}

          {/* TEAM ROLES */}
          {tab === 'team' && admin.role === 'super_admin' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl">Admin Team & Roles</h2>
              <form onSubmit={handleAddTeamMember} className="grid gap-3 border border-[#E2DDD4] bg-white p-5 sm:grid-cols-4">
                <input
                  required
                  placeholder="Name"
                  value={newMember.name}
                  onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                  className="h-10 border border-[#E2DDD4] px-3 text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={newMember.email}
                  onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                  className="h-10 border border-[#E2DDD4] px-3 text-xs"
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Password (8+ chars)"
                  value={newMember.password}
                  onChange={(e) => setNewMember({ ...newMember, password: e.target.value })}
                  className="h-10 border border-[#E2DDD4] px-3 text-xs"
                />
                <div className="flex gap-2">
                  <select
                    value={newMember.role}
                    onChange={(e) => setNewMember({ ...newMember, role: e.target.value as Role })}
                    className="h-10 flex-1 border border-[#E2DDD4] px-2 text-xs"
                  >
                    <option value="admin">Admin</option>
                    <option value="order_manager">Order Manager</option>
                    <option value="inventory_manager">Inventory Manager</option>
                  </select>
                  <button type="submit" className="bg-[#171717] px-4 text-xs text-white hover:bg-[#E87532]">
                    Add
                  </button>
                </div>
              </form>
              <div className="border border-[#E2DDD4] bg-white divide-y divide-[#EFECE6] text-xs">
                {team.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <span className="font-medium">{m.name}</span> · {m.email}
                    </div>
                    <span className="capitalize text-[#66635E]">{m.role.replace('_', ' ')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
