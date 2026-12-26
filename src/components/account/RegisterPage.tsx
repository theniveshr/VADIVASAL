import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, MapPin, ShieldCheck, ShoppingBag, User as UserIcon } from 'lucide-react';
import type { SafeUser } from '@/types';
import { apiFetch, setCustomerToken } from '@/services/api';
import { copy, type Lang } from '@/data/i18n';
import { scrollToFieldById } from '@/utils/scrollToError';
import {
  COUNTRY_CODES,
  INDIAN_STATES,
  isValidEmail,
  isValidPinCode,
  normalizeIndianMobile,
} from '@/utils/validation';

interface Props {
  user: SafeUser | null;
  lang?: Lang;
  promptMessage?: string;
  onSuccess: (user: SafeUser) => void;
  onGoLogin: () => void;
  onGoHome: () => void;
  onGoAccount: () => void;
  onOpenTerms?: () => void;
}

function getPasswordStrength(pw: string): { label: string; score: number } {
  if (!pw) return { label: '', score: 0 };
  let score = 1;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) && pw.length >= 10) score += 1;
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  return { label: labels[score], score };
}

type FieldErrors = Partial<
  Record<
    | 'name'
    | 'email'
    | 'mobile'
    | 'password'
    | 'confirmPassword'
    | 'houseNo'
    | 'street'
    | 'area'
    | 'city'
    | 'district'
    | 'state'
    | 'pincode'
    | 'terms',
    string
  >
>;

export default function RegisterPage({
  user,
  lang = 'en',
  promptMessage,
  onSuccess,
  onGoLogin,
  onGoHome,
  onGoAccount,
  onOpenTerms,
}: Props) {
  const t = copy[lang];

  // Step 1: Personal Details
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Mobile OTP state
  const [otpSentTarget, setOtpSentTarget] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [mobileVerifiedTarget, setMobileVerifiedTarget] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');

  // Step 2: Delivery Address
  const [houseNo, setHouseNo] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('');
  const [addressType, setAddressType] = useState<'Home' | 'Work'>('Home');

  const [step, setStep] = useState<1 | 2>(1);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const mobileStatus = useMemo(() => normalizeIndianMobile(mobile, countryCode), [mobile, countryCode]);
  const isCurrentMobileVerified = Boolean(mobileVerifiedTarget && mobileVerifiedTarget === mobileStatus.formatted);

  if (user) {
    return (
      <section className="bg-white px-5 py-20 md:py-24">
        <div className="mx-auto max-w-[460px] text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#264B82]">VADIVASAL ACCOUNT</p>
          <h1 className="mt-3 font-display text-4xl font-bold text-[#264B82] md:text-5xl">Active account detected.</h1>
          <p className="mt-3 text-base text-[#888888]">
            Signed in as <span className="font-semibold text-[#264B82]">{user.name}</span> ({user.email}).
          </p>
          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={onGoAccount}
              className="h-12 w-full bg-[#264B82] text-[13px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#1E293B]"
            >
              GO TO MY ACCOUNT
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="h-12 w-full border border-[#264B82] bg-white text-[13px] font-semibold uppercase tracking-[0.18em] text-[#264B82] transition-colors hover:bg-[#F7F5F0]"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSendMobileOtp = async () => {
    setOtpError('');
    if (!mobileStatus.valid) {
      setFieldErrors((prev) => ({
        ...prev,
        mobile: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
      }));
      return;
    }
    setOtpLoading(true);
    try {
      const res = await apiFetch<{ target: string; demoOtp?: string }>('/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({
          channel: 'mobile',
          value: mobile,
          countryCode,
          purpose: 'register',
        }),
      });
      setOtpSentTarget(res.target);
      setDemoOtpHint(res.demoOtp || '');
      setOtpInput('');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyMobileOtp = async () => {
    setOtpError('');
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setOtpError('Enter the 6-digit OTP code.');
      return;
    }
    setOtpLoading(true);
    try {
      const res = await apiFetch<{ verified: boolean; target: string }>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          channel: 'mobile',
          value: mobile,
          countryCode,
          code: otpInput.trim(),
        }),
      });
      if (res.verified) {
        setMobileVerifiedTarget(res.target);
        setOtpSentTarget('');
        setDemoOtpHint('');
        setOtpInput('');
      }
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setOtpLoading(false);
    }
  };

  const validatePersonalDetails = (): FieldErrors => {
    const errs: FieldErrors = {};
    const cleanName = name.replace(/\s+/g, ' ').trim();
    if (cleanName.length < 2) errs.name = 'Full name is required (at least 2 characters).';
    if (!isValidEmail(email)) errs.email = 'Please enter a valid email address.';
    if (!mobileStatus.valid) errs.mobile = 'Enter a valid 10-digit Indian mobile number (starts with 6–9).';
    if (password.length < 6) errs.password = 'Password must be at least 6 characters.';
    if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match.';
    return errs;
  };

  const validateAddressDetails = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!houseNo.trim()) errs.houseNo = 'House / Door number is required.';
    if (street.trim().length < 2) errs.street = 'Street / Road name is required.';
    if (area.trim().length < 2) errs.area = 'Area / Locality is required.';
    if (city.trim().length < 2) errs.city = 'Village / Town / City is required.';
    if (district.trim().length < 2) errs.district = 'District is required.';
    if (stateName.trim().length < 2) errs.state = 'State is required.';
    if (!isValidPinCode(pincode)) errs.pincode = 'Enter a valid 6-digit Indian PIN code.';
    if (!acceptedTerms) errs.terms = 'Please accept the terms and privacy policy to continue.';
    return errs;
  };

  const focusFirstFieldError = (errs: FieldErrors) => {
    const map: Array<[keyof FieldErrors, string]> = [
      ['name', 'reg-name'],
      ['email', 'reg-email'],
      ['mobile', 'reg-mobile'],
      ['password', 'reg-password'],
      ['confirmPassword', 'reg-confirm'],
      ['houseNo', 'reg-house'],
      ['street', 'reg-street'],
      ['area', 'reg-area'],
      ['city', 'reg-city'],
      ['district', 'reg-district'],
      ['state', 'reg-state'],
      ['pincode', 'reg-pin'],
      ['terms', 'reg-terms-box'],
    ];
    for (const [k, id] of map) {
      if (errs[k]) {
        window.setTimeout(() => scrollToFieldById(id, k !== 'terms'), 50);
        return;
      }
    }
    window.setTimeout(() => scrollToFieldById('reg-error-banner', false), 50);
  };

  const handleContinueToAddress = () => {
    setError('');
    const personalErrs = validatePersonalDetails();
    setFieldErrors((prev) => ({
      ...prev,
      name: personalErrs.name,
      email: personalErrs.email,
      mobile: personalErrs.mobile,
      password: personalErrs.password,
      confirmPassword: personalErrs.confirmPassword,
    }));
    if (Object.keys(personalErrs).length > 0) {
      setError('Please complete your personal details before continuing to delivery address.');
      focusFirstFieldError(personalErrs);
      return;
    }
    setStep(2);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleContinueToAddress();
      return;
    }

    setError('');
    const personalErrs = validatePersonalDetails();
    if (Object.keys(personalErrs).length > 0) {
      setFieldErrors(personalErrs);
      setStep(1);
      setError('Please review your personal details.');
      focusFirstFieldError(personalErrs);
      return;
    }

    const addressErrs = validateAddressDetails();
    setFieldErrors(addressErrs);
    if (Object.keys(addressErrs).length > 0) {
      setError('Please review the highlighted delivery address fields below.');
      focusFirstFieldError(addressErrs);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ user: SafeUser; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.replace(/\s+/g, ' ').trim(),
          email: email.trim().toLowerCase(),
          countryCode,
          mobile: mobileStatus.digits,
          password,
          mobileOtp: otpInput.trim() || undefined,
          address: {
            houseNo: houseNo.trim(),
            street: street.trim(),
            area: area.trim(),
            landmark: landmark.trim() || undefined,
            city: city.trim(),
            district: district.trim(),
            state: stateName.trim(),
            pincode: pincode.trim(),
            addressType,
          },
        }),
      });
      setCustomerToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account. Please try again.');
      window.setTimeout(() => scrollToFieldById('reg-error-banner', false), 50);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white px-4 py-10 sm:px-6 md:py-14">
      <div className="mx-auto w-full max-w-[780px]">
        {promptMessage && (
          <div className="mb-8 flex items-start gap-3 rounded-r-xl border-l-2 border-[#264B82] bg-[#F7F5F0] px-4 py-3.5 text-sm leading-relaxed text-[#1E293B]">
            <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0 text-[#264B82]" />
            <span>{promptMessage}</span>
          </div>
        )}

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#264B82]">{t.authAccountLabel}</p>
        <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-[#264B82] sm:text-4xl md:text-[46px]">
          {t.authCreateTitle}
        </h1>
        <p className="mt-2.5 text-base font-light leading-relaxed text-[#888888]">
          {t.authRegisterSub}
        </p>

        {error && (
          <div
            id="reg-error-banner"
            data-error-alert="true"
            role="alert"
            className="mt-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {/* Two-Step Progress Indicator */}
        {/* <div className="mt-8 grid grid-cols-2 border border-[#E5E5E5] bg-white" role="tablist" aria-label="Registration Steps">
          <button
            type="button"
            role="tab"
            aria-selected={step === 1}
            onClick={() => {
              setError('');
              setStep(1);
            }}
            className={`flex items-center justify-center gap-2 border-r border-[#E5E5E5] px-3 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
              step === 1
                ? 'bg-[#264B82] text-white'
                : 'bg-[#F7F5F0] text-[#264B82] hover:bg-[#EEEAE2]'
            }`}
          >
            {step === 2 ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <UserIcon className="h-4 w-4 shrink-0" />}
            <span>1. Personal Details</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={step === 2}
            onClick={handleContinueToAddress}
            className={`flex items-center justify-center gap-2 px-3 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
              step === 2
                ? 'bg-[#264B82] text-white'
                : 'bg-white text-[#888888] hover:text-[#264B82]'
            }`}
          >
            <MapPin className="h-4 w-4 shrink-0" />
            <span>2. Delivery Address</span>
          </button>
        </div> */}

        <form onSubmit={submit} noValidate className="mt-6 space-y-8">
          {step === 1 && (
            <>
              {/* STEP 1 — PERSONAL DETAILS */}
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-8">
                <div className="mb-6 flex items-center gap-2.5 border-b border-[#E5E5E5] pb-4">
                  <UserIcon className="h-4 w-4 text-[#264B82]" />
                  <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#264B82]">
                    STEP 1 — PERSONAL DETAILS
                  </h2>
                </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="reg-name" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.name && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Email Address *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.email && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.email}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="reg-mobile" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                    Mobile Number *
                  </label>
                  {isCurrentMobileVerified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      OTP Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={otpLoading || !mobileStatus.valid}
                      onClick={handleSendMobileOtp}
                      className="text-[11px] font-semibold uppercase tracking-wider text-[#264B82] underline underline-offset-4 hover:text-[#1E293B] disabled:opacity-40"
                    >
                      {otpLoading ? 'Sending...' : 'Verify via OTP'}
                    </button>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-2 border-b border-[#D5CFC6] focus-within:border-[#264B82]">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="h-12 bg-white pr-1 text-sm font-semibold text-[#264B82] outline-none"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                  <input
                    id="reg-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    autoComplete="tel-national"
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d\s-]/g, '');
                      setMobile(cleaned);
                      if (fieldErrors.mobile) setFieldErrors((p) => ({ ...p, mobile: undefined }));
                    }}
                    className="h-12 min-w-0 flex-1 bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none"
                  />
                </div>
                {mobile.length > 0 && !mobileStatus.valid && !fieldErrors.mobile && (
                  <p className="mt-1.5 text-xs text-[#888888]">
                    Enter a valid 10-digit Indian mobile number starting with 6–9.
                  </p>
                )}
                {fieldErrors.mobile && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.mobile}</p>}

                {otpSentTarget && !isCurrentMobileVerified && (
                  <div className="mt-3 rounded-xl border border-[#B8D8F8] bg-[#B8D8F8]/20 p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#264B82]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Verify {otpSentTarget}</span>
                    </div>
                    {demoOtpHint && (
                      <p className="mt-1 font-mono text-[11px] text-[#264B82]">
                        Demo OTP (no SMS gateway configured): <span className="font-bold">{demoOtpHint}</span>
                      </p>
                    )}
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit OTP"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                        className="h-10 min-w-0 flex-1 rounded-lg border border-[#264B82] bg-white px-2.5 text-xs outline-none"
                      />
                      <button
                        type="button"
                        disabled={otpLoading}
                        onClick={handleVerifyMobileOtp}
                        className="h-10 rounded-lg bg-[#264B82] px-4 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#1E293B]"
                      >
                        Verify
                      </button>
                    </div>
                    {otpError && <p className="mt-1.5 text-xs text-red-700">{otpError}</p>}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Password *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    className="h-12 w-full border-b border-[#D5CFC6] bg-white px-0 pr-10 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-[#888888] transition-colors hover:text-[#264B82]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password && (
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="grid flex-1 grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          className={`h-[3px] ${
                            strength.score >= lvl ? 'bg-[#264B82]' : 'bg-[#E5E0D8]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#264B82]">
                      {strength.label}
                    </span>
                  </div>
                )}
                {fieldErrors.password && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.password}</p>}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Confirm Password *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                    }}
                    className="h-12 w-full border-b border-[#D5CFC6] bg-white px-0 pr-10 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-[#888888] transition-colors hover:text-[#264B82]"
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1.5 text-xs text-red-700">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>
          </div>

              <button
                type="submit"
                className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#264B82] px-6 text-[13px] font-semibold uppercase tracking-[0.18em] text-white transition-colors duration-250 hover:bg-[#1E293B]"
              >
                <span>CONTINUE TO DELIVERY ADDRESS</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}

          {step === 2 && (
            <>
              {/* Compact Step 1 Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#F7F5F0] px-4 py-3 text-sm text-[#1E293B]">
                <div className="min-w-0">
                  <span className="font-semibold text-[#264B82]">{name.trim()}</span>
                  <span className="mx-2 text-[#888888]">·</span>
                  <span>{email.trim().toLowerCase()}</span>
                  <span className="mx-2 text-[#888888]">·</span>
                  <span>{mobileStatus.formatted}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep(1);
                  }}
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82] underline underline-offset-4 hover:text-[#1E293B]"
                >
                  Edit Personal Details
                </button>
              </div>

              {/* STEP 2 — DELIVERY ADDRESS */}
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#264B82]" />
                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#264B82]">
                  STEP 2 — DELIVERY ADDRESS
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {(['Home', 'Work'] as const).map((typeOpt) => (
                  <button
                    key={typeOpt}
                    type="button"
                    onClick={() => setAddressType(typeOpt)}
                    className={`min-h-[36px] rounded-lg border px-3.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      addressType === typeOpt
                        ? 'border-[#264B82] bg-[#264B82] text-white'
                        : 'border-[#E5E5E5] bg-white text-[#888888] hover:border-[#264B82] hover:text-[#264B82]'
                    }`}
                  >
                    {typeOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-house" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  House / Door Number *
                </label>
                <input
                  id="reg-house"
                  type="text"
                  required
                  placeholder="Door No. / Flat / Building"
                  value={houseNo}
                  onChange={(e) => {
                    setHouseNo(e.target.value);
                    if (fieldErrors.houseNo) setFieldErrors((p) => ({ ...p, houseNo: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.houseNo && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.houseNo}</p>}
              </div>

              <div>
                <label htmlFor="reg-street" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Street / Road Name *
                </label>
                <input
                  id="reg-street"
                  type="text"
                  required
                  placeholder="Street or Main Road name"
                  value={street}
                  onChange={(e) => {
                    setStreet(e.target.value);
                    if (fieldErrors.street) setFieldErrors((p) => ({ ...p, street: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.street && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.street}</p>}
              </div>

              <div>
                <label htmlFor="reg-area" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Area / Locality *
                </label>
                <input
                  id="reg-area"
                  type="text"
                  required
                  placeholder="Area / Colony / Locality"
                  value={area}
                  onChange={(e) => {
                    setArea(e.target.value);
                    if (fieldErrors.area) setFieldErrors((p) => ({ ...p, area: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.area && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.area}</p>}
              </div>

              <div>
                <label htmlFor="reg-landmark" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#888888]">
                  Landmark (Optional)
                </label>
                <input
                  id="reg-landmark"
                  type="text"
                  placeholder="Near temple, bus stand, school..."
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
              </div>

              <div>
                <label htmlFor="reg-city" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  Village / Town / City *
                </label>
                <input
                  id="reg-city"
                  type="text"
                  required
                  placeholder="e.g. Kalayarkoil"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.city && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.city}</p>}
              </div>

              <div>
                <label htmlFor="reg-district" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  District *
                </label>
                <input
                  id="reg-district"
                  type="text"
                  required
                  placeholder="e.g. Sivaganga"
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    if (fieldErrors.district) setFieldErrors((p) => ({ ...p, district: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.district && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.district}</p>}
              </div>

              <div>
                <label htmlFor="reg-state" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  State *
                </label>
                <select
                  id="reg-state"
                  value={stateName}
                  onChange={(e) => {
                    setStateName(e.target.value);
                    if (fieldErrors.state) setFieldErrors((p) => ({ ...p, state: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] outline-none transition-colors focus:border-[#264B82]"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {fieldErrors.state && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.state}</p>}
              </div>

              <div>
                <label htmlFor="reg-pin" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#264B82]">
                  PIN Code *
                </label>
                <input
                  id="reg-pin"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="6-digit PIN (e.g. 630551)"
                  value={pincode}
                  onChange={(e) => {
                    setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (fieldErrors.pincode) setFieldErrors((p) => ({ ...p, pincode: undefined }));
                  }}
                  className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                {fieldErrors.pincode && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.pincode}</p>}
              </div>
            </div>
          </div>

          <div>
            <label id="reg-terms-box" className="flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed text-[#1E293B]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  if (fieldErrors.terms) setFieldErrors((p) => ({ ...p, terms: undefined }));
                }}
                className="mt-1 h-4 w-4 accent-[#264B82]"
              />
              <span>
                I agree to the VADIVASAL{' '}
                {onOpenTerms ? (
                  <button
                    type="button"
                    onClick={onOpenTerms}
                    className="font-semibold text-[#264B82] underline underline-offset-4 hover:text-[#1E293B]"
                  >
                    Terms &amp; Privacy Policy
                  </button>
                ) : (
                  'Terms & Privacy Policy'
                )}
                . This first delivery address will be saved as your default delivery address.
              </span>
            </label>
            {fieldErrors.terms && <p className="mt-1.5 text-xs text-red-700">{fieldErrors.terms}</p>}
          </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep(1);
                  }}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#264B82] bg-white px-6 text-[13px] font-semibold uppercase tracking-[0.16em] text-[#264B82] transition-colors hover:bg-[#F7F5F0] sm:w-auto"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>BACK</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[52px] flex-1 items-center justify-center rounded-xl bg-[#264B82] px-6 text-[13px] font-semibold uppercase tracking-[0.18em] text-white transition-colors duration-250 hover:bg-[#1E293B] disabled:opacity-60"
                >
                  {loading ? 'CREATING MY ACCOUNT...' : 'CREATE MY ACCOUNT'}
                </button>
              </div>
            </>
          )}
        </form>

        <div className="mt-8 border-t border-[#E5E0D8] pt-6">
          <p className="text-sm text-[#888888]">Already have an account?</p>
          <button
            type="button"
            onClick={onGoLogin}
            className="mt-3 min-h-[48px] w-full rounded-xl border border-[#264B82] bg-white text-[13px] font-semibold uppercase tracking-[0.18em] text-[#264B82] transition-colors duration-250 hover:bg-[#264B82] hover:text-white"
          >
            SIGN IN
          </button>
        </div>
      </div>
    </section>
  );
}
