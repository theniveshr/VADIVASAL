import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FolderTree,
  Globe,
  HelpCircle,
  LineChart,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminLoginHistoryRecord,
  AuditLogRecord,
  Category,
  Coupon,
  InventoryTransaction,
  NewsletterRecord,
  Order,
  PaymentRecord,
  Product,
  ReturnRequestRecord,
  Role,
  SafeUser,
  StoreSettings,
  SupportTicketRecord,
} from '@/types';
import { apiFetch, setAdminToken } from '@/services/api';
import AdminOverviewSection from './AdminOverviewSection';
import {
  AdminCategoriesSection,
  AdminInventorySection,
  AdminOrdersSection,
  AdminProductsSection,
} from './AdminOrdersCatalogSections';
import {
  AdminAnalyticsSection,
  AdminCustomersSection,
  AdminNotificationsSection,
  AdminOffersSection,
  AdminPaymentsSection,
  AdminSettingsSection,
  AdminSupportSection,
  AdminTeamSection,
} from './AdminOperationsSections';
import AdminContentCmsSection from './AdminContentCmsSection';
import {
  ROLE_META,
  type AdminNotification,
  type AdminTab,
  type OverviewData,
  type OverviewRange,
} from './adminUtils';

interface Props {
  customerUser?: SafeUser | null;
  onExitAdmin: () => void;
  onSettingsUpdated: () => void;
  onAdminSessionChange?: (admin: SafeUser | null) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const VALID_ADMIN_TABS: AdminTab[] = [
  'overview',
  'orders',
  'products',
  'categories',
  'inventory',
  'offers',
  'customers',
  'payments',
  'analytics',
  'cms',
  'settings',
  'team',
  'notifications',
  'support',
];

function getInitialAdminTab(): AdminTab {
  const seg = window.location.pathname.replace(/^\/admin\/?/, '').split('/')[0] as AdminTab;
  return VALID_ADMIN_TABS.includes(seg) ? seg : 'overview';
}

export default function AdminDashboard({
  customerUser,
  onExitAdmin,
  onSettingsUpdated,
  onAdminSessionChange,
  onToast,
}: Props) {
  const [checking, setChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [admin, setAdmin] = useState<SafeUser | null>(null);
  const [tab, setTab] = useState<AdminTab>(() => getInitialAdminTab());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loadingTab, setLoadingTab] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [overviewRange, setOverviewRange] = useState<OverviewRange>('30d');

  // Topbar popovers & quick actions
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [openCreateProductModal, setOpenCreateProductModal] = useState(false);
  const [openCreateCouponModal, setOpenCreateCouponModal] = useState(false);

  // Auth form
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Data stores
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequestRecord[]>([]);
  const [invTx, setInvTx] = useState<InventoryTransaction[]>([]);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<
    Array<SafeUser & { orderCount: number; totalSpent: number; addressCount?: number }>
  >([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [team, setTeam] = useState<SafeUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loginHistory, setLoginHistory] = useState<AdminLoginHistoryRecord[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [newsletter, setNewsletter] = useState<NewsletterRecord[]>([]);

  const checkStatus = () => {
    setChecking(true);
    apiFetch<{ setupRequired: boolean; admin: SafeUser | null }>('/api/auth/admin-status', { scope: 'admin' })
      .then((res) => {
        setSetupRequired(res.setupRequired);
        setAdmin(res.admin);
        onAdminSessionChange?.(res.admin);
      })
      .finally(() => setChecking(false));
  };

  useEffect(() => {
    checkStatus();
  }, []);

  useEffect(() => {
    if (!admin) return;
    const expectedPath = tab === 'overview' ? '/admin' : `/admin/${tab}`;
    if (window.location.pathname !== expectedPath) {
      window.history.pushState({}, '', expectedPath);
    }
  }, [admin, tab]);

  const refreshNotifications = async () => {
    if (!admin) return;
    try {
      const res = await apiFetch<{ notifications: AdminNotification[]; unreadCount: number }>(
        '/api/admin/notifications',
        { scope: 'admin' }
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore background notification errors
    }
  };

  const loadTabData = async (currentTab: AdminTab, rangeOverride = overviewRange) => {
    if (!admin) return;
    setLoadingTab(true);
    try {
      if (currentTab === 'overview') {
        const res = await apiFetch<OverviewData>(`/api/admin/overview?range=${rangeOverride}`, { scope: 'admin' });
        setOverview(res);
      } else if (currentTab === 'orders') {
        const [ordRes, retRes] = await Promise.all([
          apiFetch<{ orders: Order[] }>('/api/admin/orders', { scope: 'admin' }),
          apiFetch<{ returns: ReturnRequestRecord[] }>('/api/admin/returns', { scope: 'admin' }).catch(() => ({ returns: [] })),
        ]);
        setOrders(ordRes.orders);
        setReturnsList(retRes.returns);
      } else if (currentTab === 'products' || currentTab === 'categories') {
        const [prRes, catRes] = await Promise.all([
          apiFetch<{ products: Product[] }>('/api/admin/products', { scope: 'admin' }),
          apiFetch<{ categories: Category[] }>('/api/admin/categories', { scope: 'admin' }),
        ]);
        setProducts(prRes.products);
        setCategories(catRes.categories);
      } else if (currentTab === 'inventory') {
        const res = await apiFetch<{
          products: Product[];
          transactions: InventoryTransaction[];
          lowStockThreshold?: number;
        }>('/api/admin/inventory', { scope: 'admin' });
        setProducts(res.products);
        setInvTx(res.transactions);
        if (res.lowStockThreshold) setLowStockThreshold(res.lowStockThreshold);
      } else if (currentTab === 'offers') {
        const [cpRes, prRes, catRes, ordRes] = await Promise.all([
          apiFetch<{ coupons: Coupon[] }>('/api/admin/coupons', { scope: 'admin' }),
          apiFetch<{ products: Product[] }>('/api/admin/products', { scope: 'admin' }),
          apiFetch<{ categories: Category[] }>('/api/admin/categories', { scope: 'admin' }),
          apiFetch<{ orders: Order[] }>('/api/admin/orders', { scope: 'admin' }).catch(() => ({ orders: [] })),
        ]);
        setCoupons(cpRes.coupons);
        setProducts(prRes.products);
        setCategories(catRes.categories);
        setOrders(ordRes.orders);
      } else if (currentTab === 'customers') {
        const res = await apiFetch<{
          customers: Array<SafeUser & { orderCount: number; totalSpent: number; addressCount?: number }>;
        }>('/api/admin/customers', { scope: 'admin' });
        setCustomers(res.customers);
      } else if (currentTab === 'payments') {
        const res = await apiFetch<{ payments: PaymentRecord[]; returns?: ReturnRequestRecord[] }>(
          '/api/admin/payments',
          { scope: 'admin' }
        );
        setPayments(res.payments);
        setReturnsList(res.returns || []);
      } else if (currentTab === 'analytics') {
        const [ovRes, ordRes, cpRes] = await Promise.all([
          apiFetch<OverviewData>(`/api/admin/overview?range=${rangeOverride}`, { scope: 'admin' }),
          apiFetch<{ orders: Order[] }>('/api/admin/orders', { scope: 'admin' }).catch(() => ({ orders: [] })),
          apiFetch<{ coupons: Coupon[] }>('/api/admin/coupons', { scope: 'admin' }),
        ]);
        setOverview(ovRes);
        setOrders(ordRes.orders);
        setCoupons(cpRes.coupons);
      } else if (currentTab === 'settings' || currentTab === 'cms') {
        const res = await apiFetch<{ settings: StoreSettings }>('/api/admin/settings', { scope: 'admin' });
        setSettings(res.settings);
      } else if (currentTab === 'team' && admin.role === 'super_admin') {
        const res = await apiFetch<{
          team: SafeUser[];
          auditLogs: AuditLogRecord[];
          loginHistory: AdminLoginHistoryRecord[];
        }>('/api/admin/team', { scope: 'admin' });
        setTeam(res.team);
        setAuditLogs(res.auditLogs || []);
        setLoginHistory(res.loginHistory || []);
      } else if (currentTab === 'notifications') {
        await refreshNotifications();
      } else if (currentTab === 'support') {
        const [supRes, retRes] = await Promise.all([
          apiFetch<{ tickets: SupportTicketRecord[]; newsletter: NewsletterRecord[] }>('/api/admin/support', { scope: 'admin' }),
          apiFetch<{ returns: ReturnRequestRecord[] }>('/api/admin/returns', { scope: 'admin' }).catch(() => ({ returns: [] })),
        ]);
        setTickets(supRes.tickets);
        setNewsletter(supRes.newsletter);
        setReturnsList(retRes.returns);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load admin data.', 'error');
    } finally {
      setLoadingTab(false);
    }
  };

  useEffect(() => {
    if (admin) {
      void loadTabData(tab, overviewRange);
      void refreshNotifications();
    }
  }, [admin, tab, overviewRange]);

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
        onAdminSessionChange?.(res.admin);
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
        onAdminSessionChange?.(res.admin);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/admin-logout', { method: 'POST', scope: 'admin' });
    setAdminToken(null);
    setAdmin(null);
    onAdminSessionChange?.(null);
  };

  const handleMarkNotificationsRead = async (ids: string[]) => {
    try {
      await apiFetch('/api/admin/notifications/read', {
        method: 'POST',
        scope: 'admin',
        body: JSON.stringify({ ids }),
      });
      await refreshNotifications();
    } catch {
      // ignore
    }
  };

  if (checking) {
    return <div className="admin-console flex min-h-screen items-center justify-center bg-[#F7F8FA] text-base text-[#64748B]">Loading VADIVASAL Commerce Console...</div>;
  }

  if (!admin && customerUser && customerUser.role === 'customer') {
    return (
      <div className="admin-console flex min-h-screen items-center justify-center bg-[#F7F8FA] px-4 py-12 font-sans">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DC4545]/10 text-[#DC4545]">
            <Shield className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#DC4545]">403 · Unauthorized</p>
          <h1 className="mt-2 text-2xl font-bold text-[#172B4D]">Administrator Access Required</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
            Your customer account ({customerUser.email}) does not have permission to access the VADIVASAL Admin Console or its routes.
          </p>
          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-6 h-11 w-full rounded-xl bg-[#172B4D] text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#356AE6]"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="admin-console flex min-h-screen items-center justify-center bg-[#F7F8FA] px-4 py-12 font-sans">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#356AE6]">VADIVASAL</p>
              <h1 className="mt-1 text-2xl font-bold text-[#172B4D]">
                {setupRequired ? 'Initialize Store Owner' : 'Commerce Console Sign In'}
              </h1>
            </div>
            <Shield className="h-7 w-7 text-[#172B4D]" />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
            {setupRequired
              ? 'Create the first Super Admin account to manage products, orders, inventory, and team permissions.'
              : 'Sign in with your administrator or employee credentials.'}
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/10 px-4 py-2.5 text-xs text-[#DC4545]">
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="mt-6 space-y-4 text-xs">
            {setupRequired && (
              <div>
                <label className="block font-semibold text-[#172B4D]">Full Name</label>
                <input
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Store Owner"
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#356AE6]"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold text-[#172B4D]">Work Email</label>
              <input
                required
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="admin@vadivasal.store"
                className="mt-1 h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#356AE6]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#172B4D]">Password</label>
              <input
                required
                type="password"
                minLength={setupRequired ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder={setupRequired ? 'Minimum 8 characters' : 'Enter password'}
                className="mt-1 h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#356AE6]"
              />
            </div>
            <button
              type="submit"
              className="h-11 w-full rounded-xl bg-[#172B4D] text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#356AE6]"
            >
              {setupRequired ? 'Initialize Super Admin' : 'Sign In to Console'}
            </button>
          </form>

          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172B4D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof BarChart3;
    roles?: Role[];
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'orders', label: 'Orders', icon: Package, roles: ['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager'] },
    { id: 'products', label: 'Products', icon: ShoppingBag, roles: ['super_admin', 'admin', 'inventory_manager'] },
    { id: 'categories', label: 'Categories', icon: FolderTree, roles: ['super_admin', 'admin', 'marketing_manager'] },
    { id: 'inventory', label: 'Inventory', icon: Boxes, roles: ['super_admin', 'admin', 'inventory_manager'] },
    { id: 'offers', label: 'Offers & Coupons', icon: Tag, roles: ['super_admin', 'admin', 'marketing_manager'] },
    { id: 'customers', label: 'Customers', icon: Users, roles: ['super_admin', 'admin', 'order_manager', 'support_executive', 'finance_manager'] },
    { id: 'payments', label: 'Payments & Refunds', icon: CreditCard, roles: ['super_admin', 'admin', 'order_manager', 'finance_manager'] },
    { id: 'analytics', label: 'Analytics & Reports', icon: LineChart, roles: ['super_admin', 'admin', 'marketing_manager', 'finance_manager'] },
    { id: 'cms', label: 'Website Content & FAQs', icon: Globe, roles: ['super_admin', 'admin', 'marketing_manager'] },
    { id: 'settings', label: 'Store Settings', icon: Settings, roles: ['super_admin', 'admin'] },
    { id: 'team', label: 'Team & Roles', icon: Shield, roles: ['super_admin'] },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined },
    { id: 'support', label: 'Support & Enquiries', icon: HelpCircle, roles: ['super_admin', 'admin', 'support_executive', 'order_manager'] },
  ];

  const allowedNav = navItems.filter((n) => !n.roles || n.roles.includes(admin.role));
  const currentNavLabel = allowedNav.find((n) => n.id === tab)?.label || 'Overview';
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const renderSidebar = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white text-[#172B4D]">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-4">
        {(!sidebarCollapsed || isMobile) ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/images/vadivasal-logo-navy.png"
              alt="VADIVASAL"
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="text-base font-extrabold tracking-[0.14em] text-[#172B4D]">VADIVASAL</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#356AE6]">Commerce Console</div>
            </div>
          </div>
        ) : (
          <img
            src="/images/vadivasal-logo-navy.png"
            alt="VADIVASAL"
            className="mx-auto h-7 w-7 shrink-0 object-contain"
          />
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#64748B] hover:text-[#172B4D]"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
        {isMobile && (
          <button type="button" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-1.5 text-[#64748B]">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {allowedNav.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileNavOpen(false);
              }}
              title={sidebarCollapsed && !isMobile ? item.label : undefined}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#172B4D] font-semibold text-white'
                  : 'text-[#64748B] hover:bg-[#F7F8FA] hover:text-[#172B4D]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-[#64748B]'}`} />
                {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </span>
              {(!sidebarCollapsed || isMobile) && item.badge !== undefined && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-[#356AE6] text-white' : 'bg-[#DC4545] text-white'}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#E5E7EB] p-3">
        {(!sidebarCollapsed || isMobile) ? (
          <div className="rounded-xl bg-[#F7F8FA] p-3 text-xs">
            <div className="truncate font-bold text-[#172B4D]">{admin.name}</div>
            <div className="text-[11px] font-medium text-[#356AE6]">
              {ROLE_META[admin.role as Exclude<Role, 'customer'>]?.label || admin.role}
            </div>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={onExitAdmin}
                className="flex-1 rounded-lg border border-[#E5E7EB] bg-white py-1.5 text-[11px] font-semibold text-[#172B4D] hover:border-[#356AE6]"
              >
                Storefront
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out admin"
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[#DC4545] hover:bg-[#DC4545]/10"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="flex w-full justify-center rounded-xl p-2 text-[#DC4545] hover:bg-[#DC4545]/10"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="admin-console flex min-h-screen bg-[#F7F8FA] font-sans text-[#172B4D]">
      {/* Fixed Collapsible Desktop Sidebar */}
      <aside className={`hidden shrink-0 border-r border-[#E5E7EB] bg-white transition-all duration-200 lg:block ${sidebarCollapsed ? 'w-[76px]' : 'w-72'}`}>
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 h-full w-72 border-r border-[#E5E7EB] bg-white">{renderSidebar(true)}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex flex-nowrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#172B4D] lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 truncate text-[11px] font-medium text-[#64748B]">
              <span className="hidden sm:inline">VADIVASAL <span className="mx-1">/</span></span>
              <span className="font-semibold text-[#172B4D] sm:font-medium">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-2.5 md:flex-1 md:gap-3">
            {/* Global Search */}
            <div className="relative hidden w-full max-w-xs md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Quick filter orders, products, customers..."
                className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-8 pr-3 text-xs outline-none focus:border-[#356AE6]"
              />
            </div>

            <span className="hidden shrink-0 whitespace-nowrap text-xs font-medium text-[#64748B] xl:inline">{todayFormatted}</span>

            {/* Quick Create Menu */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen((o) => !o);
                  setNotifPopoverOpen(false);
                  setProfileMenuOpen(false);
                }}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#356AE6] px-2.5 text-xs font-semibold text-white hover:bg-[#172B4D] sm:px-3"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Quick Create</span>
              </button>
              {quickAddOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-xl border border-[#E5E7EB] bg-white py-1.5 text-xs shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      setTab('products');
                      setOpenCreateProductModal(true);
                    }}
                    className="block w-full px-4 py-2 text-left font-medium text-[#172B4D] hover:bg-[#F7F8FA]"
                  >
                    + Add Product
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      setTab('offers');
                      setOpenCreateCouponModal(true);
                    }}
                    className="block w-full px-4 py-2 text-left font-medium text-[#172B4D] hover:bg-[#F7F8FA]"
                  >
                    + Create Coupon
                  </button>
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifPopoverOpen((o) => !o);
                  setQuickAddOpen(false);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#172B4D] hover:border-[#356AE6]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC4545] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifPopoverOpen && (
                <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs shadow-lg sm:w-80">
                  <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
                    <span className="font-bold text-[#172B4D]">Store Alerts ({unreadCount})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifPopoverOpen(false);
                        setTab('notifications');
                      }}
                      className="font-semibold text-[#356AE6] hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  <div className="mt-2 max-h-60 divide-y divide-[#F1F5F9] overflow-y-auto">
                    {notifications.slice(0, 5).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifPopoverOpen(false);
                          if (!n.read) void handleMarkNotificationsRead([n.id]);
                          setTab(n.targetTab);
                        }}
                        className="block w-full py-2 text-left hover:bg-[#F7F8FA]"
                      >
                        <div className="font-semibold text-[#172B4D]">{n.title}</div>
                        <div className="text-[11px] text-[#64748B]">{n.detail}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotifPopoverOpen(false);
                  setQuickAddOpen(false);
                }}
                className="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#E5E7EB] bg-white px-2 text-xs font-semibold text-[#172B4D] sm:px-2.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#172B4D] text-[10px] font-bold text-white">
                  {admin.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline">{admin.name}</span>
              </button>
              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#E5E7EB] bg-white py-2 text-xs shadow-lg">
                  <div className="border-b border-[#F1F5F9] px-4 pb-2">
                    <div className="font-bold text-[#172B4D]">{admin.name}</div>
                    <div className="text-[11px] text-[#356AE6]">{ROLE_META[admin.role as Exclude<Role, 'customer'>]?.label}</div>
                  </div>
                  <button type="button" onClick={onExitAdmin} className="block w-full px-4 py-2 text-left hover:bg-[#F7F8FA]">View Storefront</button>
                  <button type="button" onClick={handleLogout} className="block w-full px-4 py-2 text-left text-[#DC4545] hover:bg-[#F7F8FA]">Sign Out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-3.5 sm:p-6 md:p-8">
          {loadingTab && (
            <div className="mb-4 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs text-[#64748B]">
              Syncing live store data...
            </div>
          )}

          {tab === 'overview' && overview && (
            <AdminOverviewSection
              overview={overview}
              range={overviewRange}
              onChangeRange={(r) => setOverviewRange(r)}
              onNavigateTab={(t) => setTab(t)}
            />
          )}

          {tab === 'orders' && (
            <AdminOrdersSection
              orders={orders}
              returnsList={returnsList}
              globalSearch={globalSearch}
              onRefresh={() => void loadTabData('orders')}
              onToast={onToast}
            />
          )}

          {tab === 'products' && (
            <AdminProductsSection
              products={products}
              categories={categories}
              globalSearch={globalSearch}
              role={admin.role}
              openCreateExternal={openCreateProductModal}
              onConsumeOpenCreate={() => setOpenCreateProductModal(false)}
              onRefresh={() => void loadTabData('products')}
              onToast={onToast}
            />
          )}

          {tab === 'categories' && (
            <AdminCategoriesSection
              categories={categories}
              products={products}
              onRefresh={() => void loadTabData('categories')}
              onToast={onToast}
            />
          )}

          {tab === 'inventory' && (
            <AdminInventorySection
              products={products}
              transactions={invTx}
              lowStockThreshold={lowStockThreshold}
              onRefresh={() => void loadTabData('inventory')}
              onToast={onToast}
            />
          )}

          {tab === 'offers' && (
            <AdminOffersSection
              coupons={coupons}
              orders={orders}
              products={products}
              categories={categories}
              openCreateExternal={openCreateCouponModal}
              onConsumeOpenCreate={() => setOpenCreateCouponModal(false)}
              onRefresh={() => void loadTabData('offers')}
              onToast={onToast}
            />
          )}

          {tab === 'customers' && (
            <AdminCustomersSection
              customers={customers}
              globalSearch={globalSearch}
              onRefresh={() => void loadTabData('customers')}
              onToast={onToast}
            />
          )}

          {tab === 'payments' && (
            <AdminPaymentsSection
              payments={payments}
              returnsList={returnsList}
              role={admin.role}
              onRefresh={() => void loadTabData('payments')}
              onToast={onToast}
            />
          )}

          {tab === 'analytics' && (
            <AdminAnalyticsSection overview={overview} orders={orders} coupons={coupons} />
          )}

          {tab === 'cms' && settings && (
            <AdminContentCmsSection
              settings={settings}
              onSettingsUpdated={() => {
                onSettingsUpdated();
                void loadTabData('cms');
              }}
              onToast={onToast}
            />
          )}

          {tab === 'settings' && settings && (
            <AdminSettingsSection
              settings={settings}
              role={admin.role}
              onSettingsUpdated={() => {
                onSettingsUpdated();
                void loadTabData('settings');
              }}
              onToast={onToast}
            />
          )}

          {tab === 'team' && admin.role === 'super_admin' && (
            <AdminTeamSection
              team={team}
              auditLogs={auditLogs}
              loginHistory={loginHistory}
              currentAdminId={admin.id}
              onRefresh={() => void loadTabData('team')}
              onToast={onToast}
            />
          )}

          {tab === 'notifications' && (
            <AdminNotificationsSection
              notifications={notifications}
              onMarkRead={(ids) => void handleMarkNotificationsRead(ids)}
              onNavigateTab={(t) => setTab(t)}
            />
          )}

          {tab === 'support' && (
            <AdminSupportSection
              tickets={tickets}
              newsletter={newsletter}
              returnsList={returnsList}
              onRefresh={() => void loadTabData('support')}
              onToast={onToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}
