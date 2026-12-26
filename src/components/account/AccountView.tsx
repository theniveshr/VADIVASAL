import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Heart,
  HelpCircle,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type {
  Address,
  CommunicationPreferences,
  Coupon,
  Order,
  OrderStatus,
  PaymentRecord,
  Product,
  ReturnRequestRecord,
  SafeUser,
  SizePreferences,
  StoreSettings,
  SupportTicketRecord,
} from '@/types';
import { apiFetch, formatINR } from '@/services/api';
import type { Lang } from '@/data/i18n';
import {
  COUNTRY_CODES,
  INDIAN_STATES,
  isValidEmail,
  isValidPinCode,
  normalizeIndianMobile,
} from '@/utils/validation';
import { scrollToFieldById } from '@/utils/scrollToError';
import SafeImage from '@/components/ui/SafeImage';

export type AccountTabId =
  | 'profile'
  | 'addresses'
  | 'orders'
  | 'wishlist'
  | 'payments'
  | 'returns'
  | 'notifications'
  | 'security'
  | 'support'
  | 'password';

interface Props {
  user: SafeUser | null;
  lang?: Lang;
  initialTab?: AccountTabId;
  products?: Product[];
  wishlistedIds?: string[];
  coupons?: Coupon[];
  settings?: StoreSettings;
  onChangeLang?: (lang: Lang) => void;
  onRequireLogin: () => void;
  onRequireRegister?: () => void;
  onLogout: () => void;
  onLogoutAll?: () => void;
  onProfileUpdated: (user: SafeUser) => void;
  onReorderComplete: () => void;
  onToggleWishlist?: (productId: string) => void;
  onQuickAddToBag?: (product: Product) => void;
  onSelectProduct?: (productId: string) => void;
  onOpenPolicy?: (title: string, body: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const TRACKING_STEPS: OrderStatus[] = [
  'Confirmed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

const DEFAULT_COMM_PREFS: CommunicationPreferences = {
  emailNotifications: true,
  smsNotifications: true,
  whatsappNotifications: false,
  orderUpdates: true,
  promotionalOffers: true,
  newCollections: true,
};

const RETURN_REASONS = [
  'Size or fit issue',
  'Colour or fabric differed from expectation',
  'Received wrong item or size',
  'Item arrived damaged / defective',
  'Changed my mind',
];

const FAQS = [
  {
    q: 'How long does delivery take from your Kalayarkoil showroom?',
    a: 'Local Kalayarkoil & Sivaganga deliveries arrive in 1–2 business days. Other serviceable Tamil Nadu PIN codes typically take 3–5 business days.',
  },
  {
    q: 'How do ₹1 and ₹49 Instagram campaign offers work?',
    a: 'Eligible campaign SKUs require submitting your Instagram handle at checkout. Store staff manually verify Instagram follow & friend-tag eligibility before dispatch.',
  },
  {
    q: 'What is your return & exchange policy?',
    a: 'Unused garments with original tags may be returned or exchanged within 7 days of delivery. Campaign clearance items under ₹1 / ₹49 follow campaign-specific rules.',
  },
];

function stripCountryPrefix(rawMobile: string, code = '+91'): string {
  return normalizeIndianMobile(rawMobile, code).digits;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPrintableDocument(title: string, htmlBody: string) {
  const win = window.open('', '_blank', 'width=860,height=720');
  if (!win) return false;
  win.document.open();
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1E293B; padding: 36px; max-width: 760px; margin: 0 auto; }
    .brand-bar { display: flex; align-items: center; gap: 14px; margin-bottom: 10px; }
    .brand-bar img { width: 48px; height: 48px; object-fit: contain; }
    .brand-tagline { font-size: 10px; font-weight: 700; letter-spacing: 0.2em; color: #F5A623; text-transform: uppercase; margin-bottom: 2px; }
    h1 { color: #264B82; font-size: 22px; letter-spacing: 0.14em; margin: 0 0 2px; }
    .muted { color: #6B7280; font-size: 13px; }
    .grid { display: flex; justify-content: space-between; gap: 20px; margin: 22px 0; border-top: 1px solid #E5E7EB; border-bottom: 1px solid #E5E7EB; padding: 14px 0; font-size: 13px; line-height: 1.6; }
    table { width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #E5E7EB; }
    th { text-transform: uppercase; font-size: 11px; letter-spacing: 0.1em; color: #264B82; }
    .right { text-align: right; }
    .totals { max-width: 300px; margin-left: auto; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { font-weight: bold; font-size: 16px; color: #264B82; border-top: 1px solid #264B82; padding-top: 8px; margin-top: 6px; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  ${htmlBody}
  <p style="margin-top:28px"><button onclick="window.print()" style="background:#264B82;color:#fff;border:none;padding:10px 20px;cursor:pointer;font-size:12px;letter-spacing:0.12em;">PRINT / SAVE PDF</button></p>
</body>
</html>`);
  win.document.close();
  return true;
}

export default function AccountView({
  user,
  lang = 'en',
  initialTab = 'profile',
  products = [],
  wishlistedIds = [],
  coupons = [],
  settings,
  onChangeLang,
  onRequireLogin,
  onRequireRegister,
  onLogout,
  onLogoutAll,
  onProfileUpdated,
  onReorderComplete,
  onToggleWishlist,
  onQuickAddToBag,
  onSelectProduct,
  onOpenPolicy,
  onToast,
}: Props) {
  const normalizeTab = (t: AccountTabId): Exclude<AccountTabId, 'password'> =>
    t === 'password' ? 'security' : t;

  const [tab, setTab] = useState<Exclude<AccountTabId, 'password'>>(() => normalizeTab(initialTab));

  useEffect(() => {
    setTab(normalizeTab(initialTab));
  }, [initialTab]);

  // Core data states
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequestRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Personal Information states
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [countryCode, setCountryCode] = useState(user?.countryCode || '+91');
  const [mobile, setMobile] = useState(user ? stripCountryPrefix(user.mobile, user.countryCode) : '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Prefer not to say' | ''>(user?.gender || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta'>(user?.preferredLanguage || lang);
  const [sizePrefs, setSizePrefs] = useState<SizePreferences>(user?.sizePreferences || {});
  const [commPrefs, setCommPrefs] = useState<CommunicationPreferences>(
    user?.communicationPreferences || DEFAULT_COMM_PREFS
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // OTP state
  const [mobileOtpTarget, setMobileOtpTarget] = useState('');
  const [mobileDemoOtp, setMobileDemoOtp] = useState('');
  const [mobileOtpCode, setMobileOtpCode] = useState('');
  const [emailOtpTarget, setEmailOtpTarget] = useState('');
  const [emailDemoOtp, setEmailDemoOtp] = useState('');
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState<'mobile' | 'email' | null>(null);

  // Orders & Returns UI states
  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'delivered' | 'other'>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [returnModalOrder, setReturnModalOrder] = useState<string | null>(null);
  const [returnType, setReturnType] = useState<'return' | 'exchange'>('return');
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]);
  const [returnDetails, setReturnDetails] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Security states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Support ticket states
  const [ticketOrderNum, setTicketOrderNum] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Address Form state
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: user?.name || '',
    mobile: user ? stripCountryPrefix(user.mobile, user.countryCode) : '',
    alternateMobile: '',
    email: user?.email || '',
    houseNo: '',
    street: '',
    area: '',
    landmark: '',
    city: '',
    district: '',
    state: 'Tamil Nadu',
    country: 'India',
    pincode: '',
    addressType: 'Home' as 'Home' | 'Work' | 'Other',
    isDefault: false,
  });

  const resetAddressForm = () => {
    setEditingAddressId(null);
    setAddrForm({
      fullName: user?.name || '',
      mobile: user ? stripCountryPrefix(user.mobile, user.countryCode) : '',
      alternateMobile: '',
      email: user?.email || '',
      houseNo: '',
      street: '',
      area: '',
      landmark: '',
      city: '',
      district: '',
      state: 'Tamil Nadu',
      country: 'India',
      pincode: '',
      addressType: 'Home',
      isDefault: addresses.length === 0,
    });
  };

  const loadAccountData = () => {
    if (!user) return;
    setLoadingOrders(true);
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => setOrders(res.orders))
      .catch(() => {})
      .finally(() => setLoadingOrders(false));

    apiFetch<{ addresses: Address[] }>('/api/addresses')
      .then((res) => {
        const sorted = [...res.addresses].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
        if (sorted.length > 0 && !sorted.some((a) => a.isDefault)) {
          sorted[0] = { ...sorted[0], isDefault: true };
        }
        setAddresses(sorted);
      })
      .catch(() => {});

    apiFetch<{ payments: PaymentRecord[] }>('/api/payments/my')
      .then((res) => setPayments(res.payments))
      .catch(() => {});

    apiFetch<{ returns: ReturnRequestRecord[] }>('/api/returns/my')
      .then((res) => setReturnsList(res.returns))
      .catch(() => {});

    apiFetch<{ tickets: SupportTicketRecord[] }>('/api/support/tickets')
      .then((res) => setTickets(res.tickets))
      .catch(() => {});
  };

  useEffect(() => {
    if (user) {
      const cc = user.countryCode || '+91';
      setName(user.name);
      setEmail(user.email);
      setCountryCode(cc);
      setMobile(stripCountryPrefix(user.mobile, cc));
      setAvatarUrl(user.avatarUrl || '');
      setDateOfBirth(user.dateOfBirth || '');
      setGender(user.gender || '');
      setPreferredLanguage(user.preferredLanguage || lang);
      setSizePrefs(user.sizePreferences || {});
      setCommPrefs(user.communicationPreferences || DEFAULT_COMM_PREFS);
      setAddrForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name,
        mobile: prev.mobile || stripCountryPrefix(user.mobile, cc),
        email: prev.email || user.email,
      }));
      loadAccountData();
    }
  }, [user]);

  const mobileCheck = useMemo(() => normalizeIndianMobile(mobile, countryCode), [mobile, countryCode]);
  const existingDigits = user ? stripCountryPrefix(user.mobile, user.countryCode || '+91') : '';
  const mobileChanged = Boolean(user && mobileCheck.digits !== existingDigits);
  const emailChanged = Boolean(user && email.trim().toLowerCase() !== user.email.toLowerCase());

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistedIds.includes(p.id)),
    [products, wishlistedIds]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'active') {
        return !['Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(o.orderStatus);
      }
      if (orderFilter === 'delivered') return o.orderStatus === 'Delivered';
      if (orderFilter === 'other') {
        return ['Cancelled', 'Return Requested', 'Returned', 'Refunded'].includes(o.orderStatus);
      }
      return true;
    });
  }, [orders, orderFilter]);

  const deliveredOrdersForReturn = useMemo(
    () => orders.filter((o) => o.orderStatus === 'Delivered'),
    [orders]
  );

  if (!user) {
    return (
      <section className="mx-auto max-w-xl px-6 py-24 text-center">
        <UserIcon className="mx-auto h-11 w-11 stroke-[1.25] text-[#888888]" />
        <h1 className="mt-4 font-display text-4xl font-bold text-[#264B82]">Customer Account</h1>
        <p className="mt-2 text-base font-light text-[#888888]">
          Sign in or register to view order history, track deliveries, and manage saved addresses.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRequireLogin}
            className="min-h-[44px] rounded-xl bg-[#264B82] px-7 py-3 text-sm font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B]"
          >
            Sign In
          </button>
          {onRequireRegister && (
            <button
              type="button"
              onClick={onRequireRegister}
              className="min-h-[44px] rounded-xl border border-[#264B82] px-7 py-3 text-sm font-semibold uppercase tracking-[0.16em] text-[#264B82] hover:bg-[#F7F5F0]"
            >
              Create Account
            </button>
          )}
        </div>
      </section>
    );
  }

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose an image file (JPG, PNG, WebP).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setAvatarUrl(dataUrl);
        onToast('Profile photo ready. Click "Save Personal Details" to keep it.', 'info');
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const sendProfileOtp = async (channel: 'mobile' | 'email') => {
    setOtpBusy(channel);
    try {
      const value = channel === 'mobile' ? mobileCheck.digits : email.trim().toLowerCase();
      const res = await apiFetch<{ target: string; demoOtp?: string }>('/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({
          channel,
          value,
          countryCode,
          purpose:
            (channel === 'mobile' && mobileChanged) || (channel === 'email' && emailChanged)
              ? 'profile_update'
              : 'verify_existing',
        }),
      });
      if (channel === 'mobile') {
        setMobileOtpTarget(res.target);
        setMobileDemoOtp(res.demoOtp || '');
        setMobileOtpCode('');
      } else {
        setEmailOtpTarget(res.target);
        setEmailDemoOtp(res.demoOtp || '');
        setEmailOtpCode('');
      }
      onToast(`Verification code generated for ${res.target}`, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send OTP.', 'error');
    } finally {
      setOtpBusy(null);
    }
  };

  const verifyProfileOtp = async (channel: 'mobile' | 'email') => {
    const code = (channel === 'mobile' ? mobileOtpCode : emailOtpCode).trim();
    if (!/^\d{6}$/.test(code)) {
      onToast('Enter the 6-digit verification code.', 'error');
      return;
    }
    setOtpBusy(channel);
    try {
      const value = channel === 'mobile' ? mobileCheck.digits : email.trim().toLowerCase();
      const res = await apiFetch<{ verified: boolean; user?: SafeUser }>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          channel,
          value,
          countryCode,
          code,
          applyToProfile: true,
        }),
      });
      if (res.user) onProfileUpdated(res.user);
      if (channel === 'mobile') {
        setMobileOtpTarget('');
        setMobileDemoOtp('');
        setMobileOtpCode('');
      } else {
        setEmailOtpTarget('');
        setEmailDemoOtp('');
        setEmailOtpCode('');
      }
      onToast(`${channel === 'mobile' ? 'Mobile number' : 'Email'} verified and updated.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'OTP verification failed.', 'error');
    } finally {
      setOtpBusy(null);
    }
  };

  const saveProfilePayload = async (
    nextPrefs?: CommunicationPreferences,
    successMsg = 'Personal details saved.'
  ) => {
    const cleanName = name.replace(/\s+/g, ' ').trim();
    if (cleanName.length < 2) {
      onToast('Full name is required.', 'error');
      window.setTimeout(() => scrollToFieldById('acc-name', true), 40);
      return;
    }
    if (!isValidEmail(email)) {
      onToast('Please enter a valid email address.', 'error');
      return;
    }
    if (!mobileCheck.valid) {
      onToast('Please enter a valid 10-digit Indian mobile number.', 'error');
      return;
    }
    if (mobileChanged && user.mobileVerified) {
      onToast('Verify your new mobile number via OTP first before saving.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: SafeUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: cleanName,
          email: email.trim().toLowerCase(),
          countryCode,
          mobile: mobileCheck.digits,
          avatarUrl: avatarUrl || null,
          dateOfBirth: dateOfBirth || null,
          gender,
          preferredLanguage,
          sizePreferences: sizePrefs,
          communicationPreferences: nextPrefs || commPrefs,
        }),
      });
      onProfileUpdated(res.user);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2600);
      if (onChangeLang && preferredLanguage !== lang) {
        onChangeLang(preferredLanguage);
      }
      onToast(
        emailChanged ? 'Profile updated. Please verify your updated email address.' : successMsg,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfilePayload(commPrefs, 'Personal information saved.');
  };

  const handleResetProfile = () => {
    if (!user) return;
    setName(user.name || '');
    setEmail(user.email || '');
    setCountryCode(user.countryCode || '+91');
    setMobile(stripCountryPrefix(user.mobile, user.countryCode));
    setAvatarUrl(user.avatarUrl || '');
    setDateOfBirth(user.dateOfBirth || '');
    setGender(user.gender || '');
    setPreferredLanguage(user.preferredLanguage || lang);
    setSizePrefs(user.sizePreferences || {});
    setEmailOtpTarget('');
    setMobileOtpTarget('');
    setJustSaved(false);
    onToast('Unsaved profile edits discarded.', 'info');
  };

  const handleSaveCommPreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfilePayload(commPrefs, 'Communication & size preferences saved.');
  };

  // Address actions
  const handleStartAddAddress = () => {
    resetAddressForm();
    setAddressFormOpen(true);
  };

  const handleStartEditAddress = (addr: Address) => {
    setEditingAddressId(addr.id);
    setAddrForm({
      fullName: addr.fullName,
      mobile: stripCountryPrefix(addr.mobile, '+91'),
      alternateMobile: addr.alternateMobile ? stripCountryPrefix(addr.alternateMobile, '+91') : '',
      email: addr.email,
      houseNo: addr.houseNo,
      street: addr.street,
      area: addr.area,
      landmark: addr.landmark || '',
      city: addr.city,
      district: addr.district || '',
      state: addr.state || 'Tamil Nadu',
      country: addr.country || 'India',
      pincode: addr.pincode,
      addressType: addr.addressType || 'Home',
      isDefault: Boolean(addr.isDefault),
    });
    setAddressFormOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const addrMobile = normalizeIndianMobile(addrForm.mobile, '+91');
    if (addrForm.fullName.trim().length < 2) {
      onToast('Recipient full name is required.', 'error');
      return;
    }
    if (!addrMobile.valid) {
      onToast('Enter a valid 10-digit Indian mobile number.', 'error');
      return;
    }
    if (addrForm.alternateMobile.trim()) {
      const altCheck = normalizeIndianMobile(addrForm.alternateMobile, '+91');
      if (!altCheck.valid) {
        onToast('Alternate mobile must be a valid 10-digit Indian number.', 'error');
        return;
      }
    }
    if (
      !addrForm.houseNo.trim() ||
      !addrForm.street.trim() ||
      !addrForm.area.trim() ||
      !addrForm.city.trim() ||
      !addrForm.district.trim() ||
      !addrForm.state.trim()
    ) {
      onToast('Please complete all required delivery address fields.', 'error');
      return;
    }
    if (!isValidPinCode(addrForm.pincode)) {
      onToast('Enter a valid 6-digit Indian PIN code.', 'error');
      return;
    }

    setSavingAddr(true);
    try {
      const payload = {
        fullName: addrForm.fullName.trim(),
        mobile: addrMobile.digits,
        alternateMobile: addrForm.alternateMobile.trim() || undefined,
        email: (addrForm.email || user.email).trim().toLowerCase(),
        houseNo: addrForm.houseNo.trim(),
        street: addrForm.street.trim(),
        area: addrForm.area.trim(),
        landmark: addrForm.landmark.trim() || undefined,
        city: addrForm.city.trim(),
        district: addrForm.district.trim(),
        state: addrForm.state.trim(),
        country: addrForm.country.trim() || 'India',
        pincode: addrForm.pincode.trim(),
        addressType: addrForm.addressType,
        isDefault: addrForm.isDefault,
      };
      if (editingAddressId) {
        await apiFetch(`/api/addresses/${editingAddressId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onToast('Delivery address updated.', 'success');
      } else {
        await apiFetch('/api/addresses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onToast('New delivery address added.', 'success');
      }
      setAddressFormOpen(false);
      resetAddressForm();
      loadAccountData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save address.', 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleSetDefaultAddress = async (id: string) => {
    try {
      await apiFetch(`/api/addresses/${id}/default`, { method: 'PATCH' });
      onToast('Default delivery address updated.', 'success');
      loadAccountData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to set default address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await apiFetch(`/api/addresses/${id}`, { method: 'DELETE' });
      onToast('Address deleted.', 'info');
      loadAccountData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete address.', 'error');
    }
  };

  // Orders & Returns actions
  const handleCancelOrder = async (orderNumber: string) => {
    try {
      await apiFetch(`/api/orders/${orderNumber}/cancel`, { method: 'POST' });
      onToast(`Order ${orderNumber} cancelled.`, 'info');
      loadAccountData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to cancel order.', 'error');
    }
  };

  const handleSubmitReturnRequest = async (orderNumber: string) => {
    setSubmittingReturn(true);
    try {
      await apiFetch(`/api/orders/${orderNumber}/return`, {
        method: 'POST',
        body: JSON.stringify({
          requestType: returnType,
          reason: returnReason,
          details: returnDetails.trim() || undefined,
        }),
      });
      onToast(
        `${returnType === 'exchange' ? 'Exchange' : 'Return'} request submitted for ${orderNumber}.`,
        'success'
      );
      setReturnModalOrder(null);
      setReturnDetails('');
      loadAccountData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to submit return request.', 'error');
    } finally {
      setSubmittingReturn(false);
    }
  };

  const handleReorder = async (orderNumber: string) => {
    try {
      await apiFetch(`/api/orders/${orderNumber}/reorder`, { method: 'POST' });
      onToast('Available items added to your shopping bag.', 'success');
      onReorderComplete();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reorder failed.', 'error');
    }
  };

  const handleDownloadInvoice = (order: Order) => {
    const rows = order.items
      .map(
        (it) =>
          `<tr>
            <td>${escapeHtml(it.name)}<div class="muted">Size: ${escapeHtml(it.size)} · Colour: ${escapeHtml(it.color)} · SKU: ${escapeHtml(it.sku)}</div></td>
            <td class="right">${it.quantity}</td>
            <td class="right">${formatINR(it.unitPrice)}</td>
            <td class="right">${formatINR(it.lineTotal)}</td>
          </tr>`
      )
      .join('');
    const ok = openPrintableDocument(
      `VADIVASAL Invoice ${order.orderNumber}`,
      `<div class="brand-bar">
         <img src="${window.location.origin}/images/vadivasal-logo-navy.png" alt="VADIVASAL" />
         <div>
           <h1>VADIVASAL</h1>
           <div class="brand-tagline">STYLE THAT MOVES YOU</div>
           <div class="muted">${escapeHtml(settings?.address || 'Kalayarkoil, Sivaganga District, Tamil Nadu 630551')}</div>
         </div>
       </div>
       <div class="grid">
         <div>
           <strong>Invoice / Order #${escapeHtml(order.orderNumber)}</strong><br/>
           Date: ${escapeHtml(new Date(order.createdAt).toLocaleDateString('en-IN'))}<br/>
           Payment: ${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'} (${escapeHtml(order.paymentStatus.toUpperCase())})
         </div>
         <div>
           <strong>Billed & Shipped To</strong><br/>
           ${escapeHtml(order.shippingAddress.fullName)}<br/>
           ${escapeHtml(order.shippingAddress.houseNo)}, ${escapeHtml(order.shippingAddress.street)}, ${escapeHtml(order.shippingAddress.area)}<br/>
           ${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(order.shippingAddress.state)} - ${escapeHtml(order.shippingAddress.pincode)}<br/>
           Mobile: ${escapeHtml(order.shippingAddress.mobile)}
         </div>
       </div>
       <table>
         <thead><tr><th>Item</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Total</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>
       <div class="totals">
         <div><span>Subtotal</span><span>${formatINR(order.subtotal)}</span></div>
         ${order.discountAmount > 0 ? `<div><span>Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</span><span>-${formatINR(order.discountAmount)}</span></div>` : ''}
         <div><span>Shipping</span><span>${order.shippingCharge === 0 ? 'Complimentary' : formatINR(order.shippingCharge)}</span></div>
         <div><span>GST Included</span><span>${formatINR(order.taxAmount)}</span></div>
         <div class="grand"><span>Total</span><span>${formatINR(order.totalAmount)}</span></div>
       </div>`
    );
    if (!ok) onToast('Please allow pop-ups to preview and print your invoice.', 'info');
  };

  const handleDownloadPaymentReceipt = (pay: PaymentRecord) => {
    const ok = openPrintableDocument(
      `VADIVASAL Receipt ${pay.orderNumber}`,
      `<div class="brand-bar">
         <img src="${window.location.origin}/images/vadivasal-logo-navy.png" alt="VADIVASAL" />
         <div>
           <h1>VADIVASAL — PAYMENT RECEIPT</h1>
           <div class="brand-tagline">STYLE THAT MOVES YOU</div>
           <div class="muted">Issued for Order #${escapeHtml(pay.orderNumber)}</div>
         </div>
       </div>
       <div class="grid">
         <div>
           <strong>Transaction Reference</strong><br/>
           Payment ID: ${escapeHtml(pay.razorpayPaymentId || pay.id)}<br/>
           ${pay.razorpayOrderId ? `Gateway Order: ${escapeHtml(pay.razorpayOrderId)}<br/>` : ''}
           Date: ${escapeHtml(new Date(pay.createdAt).toLocaleString('en-IN'))}
         </div>
         <div>
           <strong>Customer & Method</strong><br/>
           ${escapeHtml(pay.customerName)}<br/>
           Method: ${pay.method === 'cod' ? 'Cash on Delivery' : 'Online Payment Mode'}<br/>
           Status: ${escapeHtml(pay.status.toUpperCase())}
         </div>
       </div>
       <div class="totals">
         <div class="grand"><span>Amount</span><span>${formatINR(pay.amount)}</span></div>
       </div>`
    );
    if (!ok) onToast('Please allow pop-ups to download the receipt.', 'info');
  };

  // Security actions
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      onToast('New password must be at least 6 characters.', 'error');
      window.setTimeout(() => scrollToFieldById('acc-new-pw', true), 40);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      onToast('New password and confirmation do not match.', 'error');
      window.setTimeout(() => scrollToFieldById('acc-confirm-pw', true), 40);
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onToast('Password updated successfully.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRequestPasswordReset = async () => {
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-request', {
        method: 'POST',
        body: JSON.stringify({ email: user.email }),
      });
      onToast(res.message, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to request password reset.', 'error');
    }
  };

  const handleLogoutAllDevices = async () => {
    try {
      await apiFetch('/api/auth/logout-all', { method: 'POST' });
      onToast('Signed out from all devices.', 'info');
      if (onLogoutAll) onLogoutAll();
      else onLogout();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to revoke active sessions.', 'error');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) {
      onToast('Enter your current password to confirm account deletion.', 'error');
      return;
    }
    setDeletingAccount(true);
    try {
      await apiFetch('/api/auth/delete-account', {
        method: 'POST',
        body: JSON.stringify({ password: deletePassword }),
      });
      onToast('Your account has been deactivated.', 'info');
      if (onLogoutAll) onLogoutAll();
      else onLogout();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete account.', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  // Support actions
  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketSubject.trim().length < 3 || ticketMessage.trim().length < 10) {
      onToast('Please enter a subject and at least 10 characters describing your query.', 'error');
      window.setTimeout(
        () => scrollToFieldById(ticketSubject.trim().length < 3 ? 'acc-ticket-subject' : 'acc-ticket-msg', true),
        40
      );
      return;
    }
    setSubmittingTicket(true);
    try {
      await apiFetch('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({
          orderNumber: ticketOrderNum || undefined,
          subject: ticketSubject.trim(),
          message: ticketMessage.trim(),
        }),
      });
      setTicketOrderNum('');
      setTicketSubject('');
      setTicketMessage('');
      onToast('Support request submitted. Our Kalayarkoil team will review it shortly.', 'success');
      loadAccountData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to submit support request.', 'error');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    onToast(`Copied code ${code}`, 'success');
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
  };

  const navItems: Array<{
    id: Exclude<AccountTabId, 'password'>;
    label: string;
    icon: typeof UserIcon;
    badge?: number;
  }> = [
    { id: 'profile', label: 'Personal Information', icon: UserIcon },
    { id: 'addresses', label: 'My Addresses', icon: MapPin, badge: addresses.length || undefined },
    { id: 'orders', label: 'My Orders', icon: Package, badge: orders.length || undefined },
    { id: 'wishlist', label: 'My Wishlist', icon: Heart, badge: wishlistedProducts.length || undefined },
    { id: 'payments', label: 'Payment History', icon: CreditCard },
    { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw, badge: returnsList.length || undefined },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security & Password', icon: KeyRound },
    { id: 'support', label: 'Customer Support', icon: HelpCircle },
  ];

  const activeOrdersCount = orders.filter(
    (o) => !['Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(o.orderStatus)
  ).length;
  const profileChecklist = [
    Boolean(name.trim()),
    Boolean(email.trim()),
    Boolean(mobile.trim()),
    Boolean(dateOfBirth),
    Boolean(gender),
    Boolean(avatarUrl),
    Boolean(sizePrefs.shirtSize || sizePrefs.trouserSize || sizePrefs.footwearSize),
    addresses.length > 0,
  ];
  const profileCompletionPct = Math.round(
    (profileChecklist.filter(Boolean).length / profileChecklist.length) * 100
  );
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <section className="min-h-[75vh] bg-[#FAF9F6] px-4 py-8 text-[#1E293B] sm:px-6 md:px-10 md:py-12">
      <div className="mx-auto max-w-[1440px]">
        {/* Page Header & Quick Stats Strip */}
        <header className="flex flex-col justify-between gap-6 border-b border-slate-200/80 pb-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#264082]">MY ACCOUNT</p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#264082] sm:text-4xl">
              Customer Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Welcome back, <span className="font-semibold text-[#264082]">{firstName}</span>. Manage your profile,
              orders, addresses, and sizing defaults.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:shrink-0">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-sm transition-all hover:border-[#264082]/40"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Active Orders
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[#264082]">{activeOrdersCount}</div>
            </button>

            <button
              type="button"
              onClick={() => setTab('wishlist')}
              className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-sm transition-all hover:border-[#264082]/40"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Wishlist
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[#264082]">
                {wishlistedProducts.length}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('addresses')}
              className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-sm transition-all hover:border-[#264082]/40"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Saved Addresses
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[#264082]">{addresses.length}</div>
            </button>

            <button
              type="button"
              onClick={() => setTab('profile')}
              className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-sm transition-all hover:border-[#264082]/40"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                <span>Profile</span>
                <span className="font-bold text-[#264082]">{profileCompletionPct}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#264082] transition-all duration-500"
                  style={{ width: `${profileCompletionPct}%` }}
                />
              </div>
            </button>
          </div>
        </header>

        {/* Responsive Mobile / Tablet Horizontal Pill Tab Bar */}
        <nav
          aria-label="Account sections mobile"
          className="mt-5 flex gap-2 overflow-x-auto pb-2 no-scrollbar lg:hidden"
        >
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition-all ${
                  active
                    ? 'border-[#264082] bg-[#264082] text-white shadow-sm'
                    : 'border-slate-200/80 bg-white text-slate-700 hover:border-[#264082]/50 hover:text-[#264082]'
                }`}
              >
                <item.icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#264082]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </nav>

        {/* Two-Column Dashboard Layout */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:mt-8 lg:grid-cols-12">
          {/* LEFT SIDEBAR NAVIGATION (Desktop) */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              {/* Luxury Member Identity Header */}
              <div className="border-b border-slate-200/70 bg-gradient-to-br from-[#264082]/[0.08] via-[#FAF9F6] to-white p-6">
                <div className="flex items-start gap-3.5">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={user.name}
                      className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover ring-2 ring-[#264082]/20"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#264082]/10 text-base font-bold tracking-wider text-[#264082] ring-2 ring-[#264082]/15">
                      {getInitials(user.name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-[15px] font-bold leading-snug text-[#264082]">
                      {user.name}
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-500">{user.email}</div>
                    <div className="mt-0.5 text-xs font-medium tabular-nums text-slate-600">{user.mobile}</div>
                  </div>
                </div>
              </div>

              {/* Inset Pill Navigation Links */}
              <nav aria-label="Account sections" className="p-2.5 space-y-1">
                {navItems.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`group flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.1em] transition-all ${
                        active
                          ? 'bg-[#264082] text-white shadow-sm'
                          : 'text-slate-700 hover:bg-slate-100/80 hover:text-[#264082]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <item.icon
                          className={`h-4 w-4 shrink-0 stroke-[1.7] transition-colors ${
                            active ? 'text-white' : 'text-slate-500 group-hover:text-[#264082]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="ml-2 flex shrink-0 items-center gap-1.5">
                        {item.badge !== undefined && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                              active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#264082]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-all ${
                            active
                              ? 'text-white/90'
                              : 'text-slate-400 opacity-0 group-hover:translate-x-0.5 group-hover:opacity-100'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="border-t border-slate-200/70 p-2.5">
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.1em] text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-4 w-4 shrink-0 stroke-[1.7]" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          {/* RIGHT CONTENT AREA */}
          <div className="min-w-0 lg:col-span-9">
            {/* 1. PERSONAL INFORMATION */}
            {tab === 'profile' && (
              <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#264082] sm:text-[26px]">
                      Personal Information
                    </h2>
                    <p className="mt-1 text-sm font-light text-slate-500">
                      Manage your identity, profile photo, verification status, and sizing defaults.
                    </p>
                  </div>

                  {/* Actionable Verification Chips */}
                  <div className="flex flex-wrap gap-2">
                    {user.mobileVerified ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Mobile Verified</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={otpBusy === 'mobile' || !mobileCheck.valid}
                        onClick={() => void sendProfileOtp('mobile')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-700 transition-colors hover:bg-amber-100/80 disabled:opacity-60"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>Mobile Unverified</span>
                        <span className="ml-0.5 font-bold underline underline-offset-2">
                          {otpBusy === 'mobile' ? 'Sending...' : 'Verify now →'}
                        </span>
                      </button>
                    )}

                    {user.emailVerified ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Email Verified</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={otpBusy === 'email' || !isValidEmail(email)}
                        onClick={() => void sendProfileOtp('email')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-700 transition-colors hover:bg-amber-100/80 disabled:opacity-60"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>Email Unverified</span>
                        <span className="ml-0.5 font-bold underline underline-offset-2">
                          {otpBusy === 'email' ? 'Sending...' : 'Verify now →'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Interactive Profile Picture Container */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/60 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-4">
                    <label className="group relative block h-20 w-20 shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-white shadow-sm ring-2 ring-[#264082]/15">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={name || user.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#264082]/10 text-xl font-bold text-[#264082]">
                          {getInitials(name || user.name)}
                        </div>
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera className="h-5 w-5" />
                      </span>
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} className="sr-only" />
                    </label>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#264082]">
                        Profile Photo (Optional)
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Click the avatar or button to update. JPG, PNG, or WebP up to 2MB.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#264082] bg-white px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#264082] transition-colors hover:bg-[#264082] hover:text-white">
                      <Camera className="h-3.5 w-3.5" />
                      <span>Upload Photo</span>
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} className="sr-only" />
                    </label>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold uppercase tracking-[0.12em] text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="mt-7 space-y-8">
                  {/* Section A: Identity Details */}
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#264082]">
                      1. Identity Details
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Full Name *
                        </label>
                        <input
                          id="acc-name"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-sm text-[#1E293B] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={dateOfBirth}
                          onChange={(e) => setDateOfBirth(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-sm text-[#1E293B] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Gender / Style Preference
                        </label>
                        <select
                          value={gender}
                          onChange={(e) =>
                            setGender(e.target.value as 'Male' | 'Female' | 'Prefer not to say' | '')
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-sm text-[#1E293B] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                        >
                          <option value="">Select</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Prefer not to say">Prefer not to say</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Preferred Language
                        </label>
                        <select
                          value={preferredLanguage}
                          onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'ta')}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-sm text-[#1E293B] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                        >
                          <option value="en">English</option>
                          <option value="ta">தமிழ் (Tamil)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Section B: Contact Information */}
                  <div className="border-t border-slate-100 pt-6">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#264082]">
                      2. Contact Information
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                      {/* Email Address + Inline Status */}
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                            Email Address *
                          </label>
                          {user.emailVerified && !emailChanged ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                            </span>
                          ) : (
                            isValidEmail(email) && (
                              <button
                                type="button"
                                disabled={otpBusy === 'email'}
                                onClick={() => void sendProfileOtp('email')}
                                className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 underline underline-offset-4 hover:text-[#264082]"
                              >
                                {otpBusy === 'email' ? 'Sending...' : emailChanged ? 'Verify New Email →' : 'Verify now →'}
                              </button>
                            )
                          )}
                        </div>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setEmailOtpTarget('');
                          }}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-sm text-[#1E293B] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                        />
                        {emailChanged && (
                          <p className="mt-1.5 text-xs text-amber-700">
                            Changing your email requires re-verification after saving.
                          </p>
                        )}

                        {emailOtpTarget && (
                          <div className="mt-3 space-y-2 rounded-xl border border-[#B8D8F8] bg-[#B8D8F8]/15 p-4">
                            <div className="flex items-center justify-between text-xs text-[#264082]">
                              <span>Code sent to {emailOtpTarget}</span>
                              {emailDemoOtp && (
                                <span className="font-mono font-bold">OTP: {emailDemoOtp}</span>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                maxLength={6}
                                placeholder="6-digit OTP"
                                value={emailOtpCode}
                                onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#264082]"
                              />
                              <button
                                type="button"
                                disabled={otpBusy === 'email'}
                                onClick={() => void verifyProfileOtp('email')}
                                className="rounded-lg bg-[#264082] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#1e3369]"
                              >
                                Verify Email
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Mobile Number + Inline Status */}
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                            Mobile Number *
                          </label>
                          {user.mobileVerified && !mobileChanged ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                            </span>
                          ) : (
                            mobileCheck.valid && (
                              <button
                                type="button"
                                disabled={otpBusy === 'mobile'}
                                onClick={() => void sendProfileOtp('mobile')}
                                className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 underline underline-offset-4 hover:text-[#264082]"
                              >
                                {otpBusy === 'mobile'
                                  ? 'Sending...'
                                  : mobileChanged
                                    ? 'Verify New Number →'
                                    : 'Verify now →'}
                              </button>
                            )
                          )}
                        </div>
                        <div className="mt-1.5 flex gap-2">
                          <select
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50/40 px-3 py-3 text-sm font-semibold text-[#264082] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                          >
                            {COUNTRY_CODES.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.code}
                              </option>
                            ))}
                          </select>
                          <input
                            required
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={mobile}
                            onChange={(e) => {
                              setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                              setMobileOtpTarget('');
                            }}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-sm text-[#1E293B] outline-none transition-all focus:border-[#264082] focus:bg-white focus:ring-2 focus:ring-[#264082]/15"
                          />
                        </div>
                        {mobileChanged && user.mobileVerified && (
                          <p className="mt-1.5 text-xs text-amber-700">
                            Your verified mobile number ({user.mobile}) remains active until the new number is verified via OTP.
                          </p>
                        )}

                        {mobileOtpTarget && (
                          <div className="mt-3 space-y-2 rounded-xl border border-[#B8D8F8] bg-[#B8D8F8]/15 p-4">
                            <div className="flex items-center justify-between text-xs text-[#264082]">
                              <span>OTP sent to {mobileOtpTarget}</span>
                              {mobileDemoOtp && (
                                <span className="font-mono font-bold">OTP: {mobileDemoOtp}</span>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                maxLength={6}
                                placeholder="6-digit OTP"
                                value={mobileOtpCode}
                                onChange={(e) => setMobileOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#264082]"
                              />
                              <button
                                type="button"
                                disabled={otpBusy === 'mobile'}
                                onClick={() => void verifyProfileOtp('mobile')}
                                className="rounded-lg bg-[#264082] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#1e3369]"
                              >
                                Verify &amp; Save
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Section C: Sizing Defaults (Interactive Fashion Pills) */}
                  <div className="border-t border-slate-100 pt-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#264082]">
                          3. Saved Sizing Defaults (Optional)
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Tap your usual sizes for tailored recommendations across Men&apos;s Wear &amp; Shoe Mart.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Shirt / Top Size
                        </label>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {['S', 'M', 'L', 'XL', 'XXL', '3XL'].map((s) => {
                            const active = sizePrefs.shirtSize === s;
                            return (
                              <button
                                key={s}
                                type="button"
                                onClick={() =>
                                  setSizePrefs((p) => ({ ...p, shirtSize: active ? '' : s }))
                                }
                                className={`min-w-[48px] rounded-lg border px-3 py-2 text-xs font-semibold uppercase tabular-nums transition-all ${
                                  active
                                    ? 'border-[#264082] bg-[#264082] text-white shadow-sm'
                                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-[#264082]/60 hover:bg-white'
                                }`}
                              >
                                {s}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Footwear Size (UK)
                        </label>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'].map((s) => {
                            const active = sizePrefs.footwearSize === s;
                            return (
                              <button
                                key={s}
                                type="button"
                                onClick={() =>
                                  setSizePrefs((p) => ({ ...p, footwearSize: active ? '' : s }))
                                }
                                className={`rounded-lg border px-3 py-2 text-xs font-semibold uppercase tabular-nums transition-all ${
                                  active
                                    ? 'border-[#264082] bg-[#264082] text-white shadow-sm'
                                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-[#264082]/60 hover:bg-white'
                                }`}
                              >
                                {s}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
                          Trouser / Denim Waist
                        </label>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {['28', '30', '32', '34', '36', '38'].map((s) => {
                            const active = sizePrefs.trouserSize === s;
                            return (
                              <button
                                key={s}
                                type="button"
                                onClick={() =>
                                  setSizePrefs((p) => ({ ...p, trouserSize: active ? '' : s }))
                                }
                                className={`min-w-[48px] rounded-lg border px-3 py-2 text-xs font-semibold tabular-nums transition-all ${
                                  active
                                    ? 'border-[#264082] bg-[#264082] text-white shadow-sm'
                                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-[#264082]/60 hover:bg-white'
                                }`}
                              >
                                {s}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean Save Action Footer Bar */}
                  <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
                    <div className="text-xs">
                      {justSaved && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                          <Check className="h-3.5 w-3.5" />
                          Changes saved
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleResetProfile}
                        className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                      >
                        Cancel / Reset
                      </button>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#264082] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-sm transition-all hover:bg-[#1e3369] disabled:opacity-60"
                      >
                        {savingProfile ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* 2. MY ADDRESSES */}
            {tab === 'addresses' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#264082]">My Delivery Addresses</h2>
                    <p className="mt-1 text-sm font-light text-slate-500">
                      Add, edit, or select your default address for faster checkout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartAddAddress}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#264082] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-sm transition-colors hover:bg-[#1e3369]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add New Address</span>
                  </button>
                </div>

                {addressFormOpen && (
                  <form onSubmit={handleSaveAddress} className="rounded-xl border border-[#264B82] bg-white p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-4">
                      <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#264B82]">
                        {editingAddressId ? 'Edit Delivery Address' : 'Add Delivery Address'}
                      </h3>
                      <div className="flex gap-2">
                        {(['Home', 'Work', 'Other'] as const).map((tOpt) => (
                          <button
                            key={tOpt}
                            type="button"
                            onClick={() => setAddrForm((p) => ({ ...p, addressType: tOpt }))}
                            className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${
                              addrForm.addressType === tOpt
                                ? 'border-[#264B82] bg-[#264B82] text-white'
                                : 'border-[#E5E5E5] text-[#888888]'
                            }`}
                          >
                            {tOpt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          Full Name *
                        </label>
                        <input
                          required
                          value={addrForm.fullName}
                          onChange={(e) => setAddrForm((p) => ({ ...p, fullName: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          Mobile Number *
                        </label>
                        <input
                          required
                          maxLength={10}
                          inputMode="numeric"
                          placeholder="10-digit mobile"
                          value={addrForm.mobile}
                          onChange={(e) =>
                            setAddrForm((p) => ({
                              ...p,
                              mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#888888]">
                          Alternate Mobile (Optional)
                        </label>
                        <input
                          maxLength={10}
                          inputMode="numeric"
                          placeholder="10-digit alternate mobile"
                          value={addrForm.alternateMobile}
                          onChange={(e) =>
                            setAddrForm((p) => ({
                              ...p,
                              alternateMobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          House / Flat / Building Number *
                        </label>
                        <input
                          required
                          value={addrForm.houseNo}
                          onChange={(e) => setAddrForm((p) => ({ ...p, houseNo: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          Street / Road Name *
                        </label>
                        <input
                          required
                          value={addrForm.street}
                          onChange={(e) => setAddrForm((p) => ({ ...p, street: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          Area / Locality *
                        </label>
                        <input
                          required
                          value={addrForm.area}
                          onChange={(e) => setAddrForm((p) => ({ ...p, area: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#888888]">
                          Landmark (Optional)
                        </label>
                        <input
                          value={addrForm.landmark}
                          onChange={(e) => setAddrForm((p) => ({ ...p, landmark: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          City / Town *
                        </label>
                        <input
                          required
                          value={addrForm.city}
                          onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          District *
                        </label>
                        <input
                          required
                          value={addrForm.district}
                          onChange={(e) => setAddrForm((p) => ({ ...p, district: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          State *
                        </label>
                        <select
                          value={addrForm.state}
                          onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] bg-white px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          Country *
                        </label>
                        <input
                          required
                          value={addrForm.country}
                          onChange={(e) => setAddrForm((p) => ({ ...p, country: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82]">
                          PIN Code *
                        </label>
                        <input
                          required
                          maxLength={6}
                          inputMode="numeric"
                          value={addrForm.pincode}
                          onChange={(e) =>
                            setAddrForm((p) => ({
                              ...p,
                              pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm text-[#1E293B] outline-none focus:border-[#264B82]"
                        />
                      </div>
                    </div>

                    <label className="mt-5 flex items-center gap-2 text-sm text-[#1E293B]">
                      <input
                        type="checkbox"
                        checked={addrForm.isDefault}
                        onChange={(e) => setAddrForm((p) => ({ ...p, isDefault: e.target.checked }))}
                        className="h-4 w-4 accent-[#264B82]"
                      />
                      <span>Set as default delivery address</span>
                    </label>

                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={savingAddr}
                        className="min-h-[44px] rounded-lg bg-[#264B82] px-6 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B] disabled:opacity-60"
                      >
                        {savingAddr ? 'Saving...' : editingAddressId ? 'Update Address' : 'Save Address'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddressFormOpen(false);
                          resetAddressForm();
                        }}
                        className="min-h-[44px] rounded-lg border border-[#E5E5E5] px-6 text-xs font-semibold uppercase tracking-[0.16em] text-[#888888] hover:text-[#1E293B]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {addresses.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
                    <MapPin className="mx-auto h-9 w-9 text-slate-400" />
                    <p className="mt-3 text-sm text-slate-500">No saved addresses yet. Add one above for faster checkout.</p>
                  </div>
                ) : (
                  <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {addresses.map((a) => (
                      <div
                        key={a.id}
                        className={`flex w-[245px] min-h-[235px] shrink-0 snap-start flex-col justify-between rounded-xl border bg-white p-4 sm:w-[260px] sm:min-h-[245px] ${
                          a.isDefault ? 'border-[#264B82] bg-[#B8D8F8]/10' : 'border-[#E5E5E5]'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="rounded-md border border-[#E5E5E5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#264B82]">
                              {a.addressType || 'Home'}
                            </span>
                            {a.isDefault && (
                              <span className="rounded-full bg-[#264B82] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-2 truncate font-semibold text-[#264B82]">{a.fullName}</p>
                          <p className="mt-0.5 text-xs text-[#1E293B]">{a.mobile}</p>
                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#6B6B6B]">
                            {a.houseNo}, {a.street}, {a.area}
                            {a.landmark ? `, near ${a.landmark}` : ''}
                            <br />
                            {a.city}
                            {a.district ? `, ${a.district}` : ''}, {a.state} – {a.pincode}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#E5E5E5] pt-2.5">
                          <button
                            type="button"
                            onClick={() => handleStartEditAddress(a)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E5E5] px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#264B82] hover:border-[#264B82]"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          {!a.isDefault && (
                            <button
                              type="button"
                              onClick={() => void handleSetDefaultAddress(a.id)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E5E5] px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#264B82] hover:border-[#264B82]"
                            >
                              <Star className="h-3 w-3" />
                              <span>Default</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteAddress(a.id)}
                            className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[10px] font-semibold uppercase tracking-wider text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. MY ORDERS */}
            {tab === 'orders' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#264082]">My Orders</h2>
                    <p className="mt-1 text-sm font-light text-slate-500">
                      Track delivery progress, download invoices, cancel, return, or reorder items.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'active', label: 'In Progress' },
                      { id: 'delivered', label: 'Delivered' },
                      { id: 'other', label: 'Cancelled / Returns' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderFilter(f.id as typeof orderFilter)}
                        className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                          orderFilter === f.id
                            ? 'border-[#264B82] bg-[#264B82] text-white'
                            : 'border-[#E5E5E5] text-[#888888] hover:border-[#264B82] hover:text-[#264B82]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingOrders ? (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center text-sm text-slate-500 shadow-sm">
                    Loading your orders...
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
                    <Package className="mx-auto h-10 w-10 text-slate-400" />
                    <p className="mt-3 text-base text-[#1E293B]">No orders found in this view.</p>
                  </div>
                ) : (
                  filteredOrders.map((order) => {
                    const stepIdx = TRACKING_STEPS.indexOf(order.orderStatus);
                    const isExpanded = expandedOrderId === order.id;
                    const canCancel = ![
                      'Shipped',
                      'Out for Delivery',
                      'Delivered',
                      'Cancelled',
                      'Return Requested',
                      'Returned',
                      'Refunded',
                    ].includes(order.orderStatus);

                    return (
                      <div key={order.id} className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E5E5] pb-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="font-mono text-sm font-bold text-[#264B82]">
                                {order.orderNumber}
                              </span>
                              <span className="rounded-full bg-[#B8D8F8]/35 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#264B82]">
                                {order.orderStatus}
                              </span>
                              <span className="rounded-full border border-[#E5E5E5] px-2.5 py-0.5 text-[11px] uppercase text-[#888888]">
                                {order.paymentMethod === 'cod' ? 'COD' : 'Online Payment'} · {order.paymentStatus}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-[#888888]">
                              Placed on {new Date(order.createdAt).toLocaleDateString('en-IN')}
                              {order.trackingNumber ? ` · Tracking #${order.trackingNumber}` : ''}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold text-[#264B82]">{formatINR(order.totalAmount)}</div>
                            {order.couponCode && (
                              <span className="text-xs text-[#264B82]">Coupon: {order.couponCode}</span>
                            )}
                          </div>
                        </div>

                        {/* 4-Stage Tracking Stepper */}
                        {!['Cancelled', 'Return Requested', 'Returned', 'Refunded'].includes(
                          order.orderStatus
                        ) && (
                          <div className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {TRACKING_STEPS.map((st, idx) => {
                              const currentMapped =
                                order.orderStatus === 'Processing' || order.orderStatus === 'Packed'
                                  ? 0
                                  : stepIdx;
                              const done = currentMapped >= idx;
                              return (
                                <div key={st} className="space-y-1.5">
                                  <div
                                    className={`h-1.5 w-full rounded-full ${done ? 'bg-[#264B82]' : 'bg-[#E5E5E5]'}`}
                                  />
                                  <div
                                    className={`text-[11px] font-semibold uppercase tracking-wider ${
                                      done ? 'text-[#264B82]' : 'text-[#888888]'
                                    }`}
                                  >
                                    {st}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Order Items */}
                        <div className="mt-4 divide-y divide-[#E5E5E5]">
                          {order.items.map((item, i) => (
                            <div key={i} className="flex items-center gap-4 py-3 text-sm">
                              <SafeImage
                                src={item.image}
                                alt={item.name}
                                className="h-16 w-14 shrink-0 rounded-lg border border-[#E5E5E5] object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-semibold text-[#1E293B]">{item.name}</div>
                                <div className="mt-0.5 text-xs text-[#888888]">
                                  Size: {item.size} · Colour: {item.color} · Qty: {item.quantity}
                                </div>
                              </div>
                              <div className="font-semibold text-[#264B82]">{formatINR(item.lineTotal)}</div>
                            </div>
                          ))}
                        </div>

                        {/* Actions Bar */}
                        <div className="mt-4 flex flex-wrap gap-2.5 border-t border-[#E5E5E5] pt-4">
                          <button
                            type="button"
                            onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                            className="min-h-[38px] rounded-lg border border-[#E5E5E5] px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:border-[#264B82]"
                          >
                            {isExpanded ? 'Hide Details' : 'View Details & Track'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadInvoice(order)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E5E5] px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:border-[#264B82]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Invoice</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReorder(order.orderNumber)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#264B82] px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-[#264B82] hover:text-white"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Reorder</span>
                          </button>
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => void handleCancelOrder(order.orderNumber)}
                              className="min-h-[38px] rounded-lg border border-red-200 px-4 text-xs font-semibold uppercase tracking-wider text-red-700 hover:bg-red-50"
                            >
                              Cancel Order
                            </button>
                          )}
                          {order.orderStatus === 'Delivered' && (
                            <button
                              type="button"
                              onClick={() =>
                                setReturnModalOrder(
                                  returnModalOrder === order.orderNumber ? null : order.orderNumber
                                )
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E5E5] px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:border-[#264B82]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Return / Exchange</span>
                            </button>
                          )}
                        </div>

                        {/* Return / Exchange Inline Request Form */}
                        {returnModalOrder === order.orderNumber && (
                          <div className="mt-4 rounded-xl border border-[#264B82] bg-[#F7F7F5] p-4">
                            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#264B82]">
                              Return or Exchange Request — {order.orderNumber}
                            </h4>
                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="block text-xs font-semibold text-[#264B82]">Request Type</label>
                                <select
                                  value={returnType}
                                  onChange={(e) => setReturnType(e.target.value as 'return' | 'exchange')}
                                  className="mt-1 h-10 w-full rounded-lg border border-[#D5CFC6] bg-white px-3 text-sm outline-none"
                                >
                                  <option value="return">Return &amp; Refund</option>
                                  <option value="exchange">Size / Item Exchange</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-[#264B82]">Reason</label>
                                <select
                                  value={returnReason}
                                  onChange={(e) => setReturnReason(e.target.value)}
                                  className="mt-1 h-10 w-full rounded-lg border border-[#D5CFC6] bg-white px-3 text-sm outline-none"
                                >
                                  {RETURN_REASONS.map((r) => (
                                    <option key={r} value={r}>
                                      {r}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <textarea
                              rows={2}
                              placeholder="Optional notes (e.g. preferred replacement size or condition details)..."
                              value={returnDetails}
                              onChange={(e) => setReturnDetails(e.target.value)}
                              className="mt-3 w-full rounded-lg border border-[#D5CFC6] bg-white p-3 text-sm outline-none"
                            />
                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                disabled={submittingReturn}
                                onClick={() => void handleSubmitReturnRequest(order.orderNumber)}
                                className="min-h-[40px] rounded-lg bg-[#264B82] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#1E293B]"
                              >
                                {submittingReturn ? 'Submitting...' : 'Submit Request'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReturnModalOrder(null)}
                                className="min-h-[40px] rounded-lg border border-[#E5E5E5] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#888888]"
                              >
                                Close
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Expanded Order Timeline & Delivery Address */}
                        {isExpanded && (
                          <div className="mt-4 grid grid-cols-1 gap-5 rounded-xl border-t border-[#E5E5E5] bg-[#F7F7F5] p-4 sm:grid-cols-2">
                            <div>
                              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#264B82]">
                                Delivery Details
                              </h4>
                              <p className="mt-2 text-xs leading-relaxed text-[#1E293B]">
                                {order.shippingAddress.fullName} ({order.shippingAddress.mobile})
                                <br />
                                {order.shippingAddress.houseNo}, {order.shippingAddress.street},{' '}
                                {order.shippingAddress.area}
                                <br />
                                {order.shippingAddress.city}, {order.shippingAddress.state} –{' '}
                                {order.shippingAddress.pincode}
                              </p>
                              {order.estimatedDelivery && (
                                <p className="mt-2 text-xs text-[#264B82]">
                                  Estimated Delivery: {order.estimatedDelivery}
                                </p>
                              )}
                            </div>
                            <div>
                              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#264B82]">
                                Status History
                              </h4>
                              <ul className="mt-2 space-y-2 text-xs">
                                {order.statusHistory.map((sh, idx) => (
                                  <li key={idx} className="flex justify-between gap-2 text-[#1E293B]">
                                    <span>
                                      <strong>{sh.status}</strong> — {sh.note}
                                    </span>
                                    <span className="shrink-0 text-[#888888]">
                                      {new Date(sh.timestamp).toLocaleDateString('en-IN')}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* 4. MY WISHLIST */}
            {tab === 'wishlist' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h2 className="font-display text-2xl font-bold text-[#264082]">
                    My Wishlist ({wishlistedProducts.length})
                  </h2>
                  <p className="mt-1 text-sm font-light text-slate-500">
                    Check live pricing, in-stock sizes, and move saved pieces straight to your bag.
                  </p>
                </div>

                {wishlistedProducts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
                    <Heart className="mx-auto h-10 w-10 text-[#888888]" />
                    <p className="mt-3 text-base text-[#1E293B]">No saved items in your wishlist yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {wishlistedProducts.map((p) => {
                      const availableSizes = Array.from(
                        new Set(p.variants.filter((v) => v.stock > 0).map((v) => v.size))
                      );
                      return (
                        <div key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                          <button
                            type="button"
                            onClick={() => onSelectProduct?.(p.id)}
                            className="aspect-[3/4] w-full overflow-hidden rounded-t-xl bg-[#F7F7F5]"
                          >
                            <SafeImage
                              src={p.images[0] || ''}
                              alt={p.name}
                              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                            />
                          </button>
                          <div className="flex flex-1 flex-col justify-between p-4">
                            <div>
                              <p className="text-[11px] uppercase tracking-[0.14em] text-[#888888]">
                                {p.category} · {p.subcategory}
                              </p>
                              <button
                                type="button"
                                onClick={() => onSelectProduct?.(p.id)}
                                className="mt-1 text-left text-sm font-semibold text-[#264B82] hover:underline"
                              >
                                {p.name}
                              </button>
                              <div className="mt-2 flex items-baseline gap-2">
                                <span className="text-base font-bold text-[#264B82]">
                                  {formatINR(p.sellingPrice)}
                                </span>
                                {p.regularPrice > p.sellingPrice && (
                                  <span className="text-xs text-[#888888] line-through">
                                    {formatINR(p.regularPrice)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-2 text-xs text-[#888888]">
                                {availableSizes.length > 0
                                  ? `In stock: ${availableSizes.join(', ')}`
                                  : 'Currently out of stock'}
                              </p>
                            </div>

                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                disabled={availableSizes.length === 0}
                                onClick={() => onQuickAddToBag?.(p)}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#264B82] px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#1E293B] disabled:opacity-40"
                              >
                                <ShoppingBag className="h-3.5 w-3.5" />
                                <span>Move to Bag</span>
                              </button>
                              {onToggleWishlist && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${p.name} from wishlist`}
                                  onClick={() => onToggleWishlist(p.id)}
                                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E5E5E5] px-3 text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 5. PAYMENT HISTORY */}
            {tab === 'payments' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h2 className="font-display text-2xl font-bold text-[#264082]">Payment History</h2>
                  <p className="mt-1 text-sm font-light text-slate-500">
                    View transaction records, refund statuses, and download payment receipts.
                  </p>
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#B8D8F8] bg-[#B8D8F8]/20 px-4 py-3 text-xs text-[#264082]">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Payments are processed securely via encrypted online payment tokenization. VADIVASAL never stores raw card numbers, CVV codes, or UPI PINs.
                    </span>
                  </div>
                </div>

                {payments.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
                    <CreditCard className="mx-auto h-10 w-10 text-slate-400" />
                    <p className="mt-3 text-sm text-slate-500">No payment transactions recorded yet.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                    {payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="flex flex-wrap items-center justify-between gap-4 p-5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-sm font-bold text-[#264B82]">
                              {pay.razorpayPaymentId || pay.id}
                            </span>
                            <span className="rounded-full border border-[#E5E5E5] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#264B82]">
                              {pay.status}
                            </span>
                            {pay.refundStatus && pay.refundStatus !== 'none' && (
                              <span className="rounded-full bg-[#B8D8F8]/30 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#264B82]">
                                Refund: {pay.refundStatus}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#888888]">
                            Order {pay.orderNumber} · {pay.method === 'cod' ? 'Cash on Delivery' : 'Online Payment'} ·{' '}
                            {new Date(pay.createdAt).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-base font-bold text-[#264B82]">{formatINR(pay.amount)}</span>
                          <button
                            type="button"
                            onClick={() => handleDownloadPaymentReceipt(pay)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#264B82] px-3.5 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-[#264B82] hover:text-white"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Receipt</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 6. RETURNS & REFUNDS */}
            {tab === 'returns' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h2 className="font-display text-2xl font-bold text-[#264082]">Returns &amp; Refunds</h2>
                  <p className="mt-1 text-sm font-light text-slate-500">
                    Track return pickup progress and refund statuses, or request a return/exchange on delivered orders.
                  </p>
                </div>

                {deliveredOrdersForReturn.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#264082]">
                      Eligible Delivered Orders
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {deliveredOrdersForReturn.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            setTab('orders');
                            setReturnModalOrder(o.orderNumber);
                          }}
                          className="rounded-lg border border-[#264082] bg-white px-4 py-2 text-xs font-semibold text-[#264082] hover:bg-[#264082] hover:text-white"
                        >
                          Request Return / Exchange for {o.orderNumber}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {returnsList.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
                    <RotateCcw className="mx-auto h-10 w-10 text-slate-400" />
                    <p className="mt-3 text-sm text-slate-500">
                      No return or exchange requests submitted yet.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                    {returnsList.map((ret) => (
                      <div key={ret.id} className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <span className="font-mono text-sm font-bold text-[#264B82]">{ret.orderNumber}</span>
                            <span className="ml-2.5 rounded-full border border-[#E5E5E5] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#264B82]">
                              {ret.requestType}
                            </span>
                            <span className="ml-2 rounded-full bg-[#B8D8F8]/30 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#264B82]">
                              Pickup: {ret.pickupStatus}
                            </span>
                          </div>
                          <div className="text-right">
                            {ret.refundAmount > 0 && (
                              <span className="text-sm font-bold text-[#264B82]">
                                Refund {formatINR(ret.refundAmount)} ·{' '}
                              </span>
                            )}
                            <span className="text-xs font-semibold uppercase text-[#888888]">
                              {ret.refundStatus}
                            </span>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-[#1E293B]">Reason: {ret.reason}</p>
                        {ret.details && <p className="mt-1 text-xs text-[#888888]">{ret.details}</p>}
                        <p className="mt-2 text-xs text-[#888888]">
                          Submitted on {new Date(ret.createdAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 7. NOTIFICATIONS & COUPONS */}
            {tab === 'notifications' && (
              <div className="space-y-6">
                <form onSubmit={handleSaveCommPreferences} className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm md:p-8">
                  <h2 className="font-display text-2xl font-bold text-[#264B82]">
                    Communication Preferences
                  </h2>
                  <p className="mt-1 text-sm font-light text-[#888888]">
                    Control how VADIVASAL contacts you about orders, seasonal drops, and reopening campaigns.
                  </p>

                  <div className="mt-6 divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
                    {[
                      {
                        key: 'orderUpdates' as const,
                        title: 'Order & Delivery Updates',
                        desc: 'Receive confirmations, dispatch tracking, and delivery alerts.',
                      },
                      {
                        key: 'emailNotifications' as const,
                        title: 'Email Notifications',
                        desc: 'Receipts, account notices, and seasonal lookbooks.',
                      },
                      {
                        key: 'smsNotifications' as const,
                        title: 'SMS Notifications',
                        desc: 'Delivery PIN & courier updates via SMS.',
                      },
                      {
                        key: 'whatsappNotifications' as const,
                        title: 'WhatsApp Notifications (With Consent)',
                        desc: 'Order assistance and store updates on WhatsApp.',
                      },
                      {
                        key: 'promotionalOffers' as const,
                        title: 'Promotional Offers',
                        desc: 'Grand opening drops and verified member offers.',
                      },
                      {
                        key: 'newCollections' as const,
                        title: 'New Collection Announcements',
                        desc: 'Early notice when new menswear, kidswear, and Shoe Mart styles arrive.',
                      },
                    ].map((pref) => (
                      <label
                        key={pref.key}
                        className="flex cursor-pointer items-center justify-between gap-4 py-4"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#264B82]">{pref.title}</div>
                          <div className="text-xs text-[#888888]">{pref.desc}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={commPrefs[pref.key]}
                          onChange={(e) =>
                            setCommPrefs((p) => ({ ...p, [pref.key]: e.target.checked }))
                          }
                          className="h-5 w-5 shrink-0 accent-[#264B82]"
                        />
                      </label>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="mt-6 min-h-[46px] rounded-xl bg-[#264B82] px-7 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B] disabled:opacity-60"
                  >
                    {savingProfile ? 'SAVING...' : 'SAVE PREFERENCES'}
                  </button>
                </form>

                {coupons.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#264B82]">
                      Active Store Offers &amp; Coupons
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {coupons
                        .filter((c) => c.active)
                        .map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start justify-between gap-3 rounded-xl border border-[#E5E5E5] p-4"
                          >
                            <div>
                              <span className="inline-block rounded-md bg-[#B8D8F8]/35 px-2.5 py-0.5 font-mono text-xs font-bold text-[#264B82]">
                                {c.code}
                              </span>
                              <div className="mt-1.5 text-sm font-semibold text-[#1E293B]">{c.title}</div>
                              <p className="mt-1 text-xs text-[#888888]">{c.description}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyCoupon(c.code)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#264B82] px-3 py-1.5 text-[11px] font-semibold uppercase text-[#264B82] hover:bg-[#264B82] hover:text-white"
                            >
                              {copiedCode === c.code ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{copiedCode === c.code ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 8. SECURITY & PASSWORD */}
            {tab === 'security' && (
              <div className="space-y-6">
                <form onSubmit={handlePasswordChange} className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm md:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#264B82]">Security &amp; Password</h2>
                      <p className="mt-1 text-sm font-light text-[#888888]">
                        Update your password and manage active sign-in sessions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRequestPasswordReset()}
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82] underline underline-offset-4 hover:text-[#1E293B]"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  <div className="mt-6 max-w-md space-y-5">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                        Current Password
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm outline-none focus:border-[#264B82]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                        New Password (Min 6 characters)
                      </label>
                      <input
                        id="acc-new-pw"
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm outline-none focus:border-[#264B82]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                        Confirm New Password
                      </label>
                      <input
                        id="acc-confirm-pw"
                        type="password"
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm outline-none focus:border-[#264B82]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="min-h-[46px] rounded-xl bg-[#264B82] px-7 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B] disabled:opacity-60"
                    >
                      {savingPassword ? 'UPDATING...' : 'UPDATE PASSWORD'}
                    </button>
                  </div>
                </form>

                {/* Active Sessions & Sign Out All */}
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#264B82]">
                    Active Sessions &amp; Login Activity
                  </h3>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E5E5] bg-[#F7F7F5] p-4 text-sm">
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-[#264B82]">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Current Browser Session</span>
                      </div>
                      <p className="mt-1 text-xs text-[#888888]">
                        {user.lastLoginAt
                          ? `Last signed in: ${new Date(user.lastLoginAt).toLocaleString('en-IN')}`
                          : `Member since ${new Date(user.createdAt).toLocaleDateString('en-IN')}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleLogoutAllDevices()}
                      className="min-h-[40px] rounded-lg border border-[#264B82] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#264B82] hover:bg-[#264B82] hover:text-white"
                    >
                      Logout From All Devices
                    </button>
                  </div>
                </div>

                {/* Delete Account Request */}
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-red-700">
                        <ShieldAlert className="h-4 w-4" />
                        <span>Deactivate / Delete Account</span>
                      </h3>
                      <p className="mt-1 text-xs text-[#888888]">
                        Deactivating your account signs you out and prevents future sign-ins.
                      </p>
                    </div>
                    {!confirmDeleteOpen && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-red-700 hover:bg-red-50"
                      >
                        Request Deletion
                      </button>
                    )}
                  </div>

                  {confirmDeleteOpen && (
                    <form onSubmit={handleDeleteAccount} className="mt-4 max-w-md space-y-3 border-t border-[#E5E5E5] pt-4">
                      <label className="block text-xs font-semibold text-[#1E293B]">
                        Confirm your current password to deactivate account
                      </label>
                      <input
                        type="password"
                        required
                        placeholder="Current password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        className="h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm outline-none focus:border-red-700"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={deletingAccount}
                          className="min-h-[40px] rounded-lg bg-red-700 px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-red-800 disabled:opacity-60"
                        >
                          {deletingAccount ? 'Processing...' : 'Confirm Delete Account'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteOpen(false);
                            setDeletePassword('');
                          }}
                          className="min-h-[40px] rounded-lg border border-[#E5E5E5] px-4 text-xs font-semibold uppercase tracking-wider text-[#888888]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* 9. CUSTOMER SUPPORT */}
            {tab === 'support' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h2 className="font-display text-2xl font-bold text-[#264B82]">Customer Support</h2>
                  <p className="mt-1 text-sm font-light text-[#888888]">
                    Reach our Kalayarkoil showroom directly, review FAQs, or report an order issue.
                  </p>
                  <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E5E5E5] pt-5 text-sm sm:grid-cols-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#264B82]">Store Phone</div>
                      <div className="mt-1 text-[#1E293B]">{settings?.phones.join(' · ') || '+91 98650 00000'}</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#264B82]">Email</div>
                      <div className="mt-1 text-[#1E293B]">{settings?.email || 'support@vadivasal.store'}</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#264B82]">Store Hours</div>
                      <div className="mt-1 text-[#1E293B]">{settings?.openingHours || '9:30 AM – 9:30 PM Daily'}</div>
                    </div>
                  </div>
                  {onOpenPolicy && settings && (
                    <div className="mt-5 flex flex-wrap gap-3 border-t border-[#E5E5E5] pt-4">
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('Return & Refund Policy', settings.returnPolicyText)}
                        className="text-xs font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-4"
                      >
                        Return &amp; Refund Policy
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('Privacy Policy', settings.privacyPolicyText)}
                        className="text-xs font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-4"
                      >
                        Privacy Policy
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('Terms & Conditions', settings.termsText)}
                        className="text-xs font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-4"
                      >
                        Terms &amp; Conditions
                      </button>
                    </div>
                  )}
                </div>

                {/* Help Centre / FAQs */}
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#264B82]">
                    Frequently Asked Questions
                  </h3>
                  <div className="mt-4 divide-y divide-[#E5E5E5]">
                    {FAQS.map((faq, idx) => (
                      <div key={idx} className="py-3">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(openFaqIdx === idx ? null : idx)}
                          className="flex w-full items-center justify-between text-left text-sm font-semibold text-[#264B82]"
                        >
                          <span>{faq.q}</span>
                          <span className="ml-3 text-base">{openFaqIdx === idx ? '−' : '+'}</span>
                        </button>
                        {openFaqIdx === idx && (
                          <p className="mt-2 text-sm leading-relaxed text-[#888888]">{faq.a}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Report an Order Issue / Raise a Complaint */}
                <form onSubmit={handleSubmitTicket} className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#264B82]">
                    <MessageSquare className="h-4 w-4" />
                    <span>Report an Order Issue / Raise a Support Request</span>
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#264B82]">Related Order (Optional)</label>
                      <select
                        value={ticketOrderNum}
                        onChange={(e) => setTicketOrderNum(e.target.value)}
                        className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] bg-white px-3 text-sm outline-none focus:border-[#264B82]"
                      >
                        <option value="">General Inquiry</option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.orderNumber}>
                            {o.orderNumber} ({formatINR(o.totalAmount)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#264B82]">Subject *</label>
                      <input
                        id="acc-ticket-subject"
                        required
                        placeholder="e.g. Delivery update, Instagram verification, size help"
                        value={ticketSubject}
                        onChange={(e) => setTicketSubject(e.target.value)}
                        className="mt-1 h-11 w-full rounded-lg border border-[#D5CFC6] px-3 text-sm outline-none focus:border-[#264B82]"
                      />
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-xs font-semibold text-[#264B82]">Message *</label>
                    <textarea
                      id="acc-ticket-msg"
                      required
                      rows={3}
                      placeholder="Describe how our team can assist you..."
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D5CFC6] p-3 text-sm outline-none focus:border-[#264B82]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingTicket}
                    className="mt-4 min-h-[44px] rounded-lg bg-[#264B82] px-7 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#1E293B] disabled:opacity-60"
                  >
                    {submittingTicket ? 'SUBMITTING...' : 'SUBMIT SUPPORT REQUEST'}
                  </button>

                  {tickets.length > 0 && (
                    <div className="mt-6 border-t border-[#E5E5E5] pt-5">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#264B82]">
                        Your Recent Support Requests
                      </p>
                      <div className="mt-3 divide-y divide-[#E5E5E5]">
                        {tickets.map((tkt) => (
                          <div key={tkt.id} className="py-3 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#1E293B]">{tkt.subject}</span>
                              <span className="rounded-full border border-[#E5E5E5] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#264B82]">
                                {tkt.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#888888]">{tkt.message}</p>
                            <p className="mt-1 text-[11px] text-[#888888]">
                              {tkt.orderNumber ? `Order ${tkt.orderNumber} · ` : ''}
                              {new Date(tkt.createdAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
