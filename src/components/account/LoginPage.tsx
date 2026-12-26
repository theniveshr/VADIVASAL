import { useEffect, useState } from 'react';
import { Eye, EyeOff, ShoppingBag } from 'lucide-react';
import type { SafeUser } from '@/types';
import { apiFetch, setAdminToken, setCustomerToken } from '@/services/api';
import { copy, type Lang } from '@/data/i18n';
import { scrollToFieldById } from '@/utils/scrollToError';

interface Props {
  user: SafeUser | null;
  lang?: Lang;
  promptMessage?: string;
  onSuccess: (user: SafeUser, authMeta?: { isAdmin?: boolean; redirectTo?: string }) => void;
  onGoRegister: () => void;
  onGoHome: () => void;
  onGoAccount: () => void;
  onGoAdmin?: () => void;
}

export default function LoginPage({
  user,
  lang = 'en',
  promptMessage,
  onSuccess,
  onGoRegister,
  onGoHome,
  onGoAccount,
  onGoAdmin,
}: Props) {
  const t = copy[lang];
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (error) {
      window.setTimeout(() => scrollToFieldById('login-error-banner', false), 40);
    }
  }, [error]);

  if (user) {
    return (
      <section className="bg-white px-5 py-20 md:py-24">
        <div className="mx-auto max-w-[440px] text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-[#A65B35]">VADIVASAL ACCOUNT</p>
          <h1 className="mt-3 font-display text-4xl text-[#111111] md:text-5xl">You&apos;re signed in.</h1>
          <p className="mt-3 text-base text-[#44413D]">
            Signed in as <span className="text-[#111111]">{user.name}</span> ({user.email}).
          </p>
          <div className="mt-8 space-y-3">
            {user.role !== 'customer' && onGoAdmin ? (
              <button
                type="button"
                onClick={onGoAdmin}
                className="h-12 w-full bg-[#111111] text-[13px] uppercase tracking-[0.18em] text-white transition-colors duration-250 hover:bg-[#264B82]"
              >
                OPEN ADMIN DASHBOARD
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoAccount}
                className="h-12 w-full bg-[#111111] text-[13px] uppercase tracking-[0.18em] text-white transition-colors duration-250 hover:bg-[#A65B35]"
              >
                GO TO MY ACCOUNT
              </button>
            )}
            <button
              type="button"
              onClick={onGoHome}
              className="h-12 w-full border border-[#111111] bg-white text-[13px] uppercase tracking-[0.18em] text-[#111111] transition-colors duration-250 hover:bg-[#F7F5F0]"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        </div>
      </section>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      window.setTimeout(() => scrollToFieldById('login-email', true), 40);
      return;
    }
    if (!forgotMode && !password) {
      setError('Please enter your password.');
      window.setTimeout(() => scrollToFieldById('login-password', true), 40);
      return;
    }

    setLoading(true);
    try {
      if (forgotMode) {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-request', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });
        setNotice(res.message);
      } else {
        const res = await apiFetch<{
          user: SafeUser;
          token: string;
          adminToken?: string;
          isAdmin?: boolean;
          redirectTo?: string;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        });
        setCustomerToken(res.token);
        if (res.isAdmin && res.adminToken) {
          setAdminToken(res.adminToken);
        } else {
          setAdminToken(null);
        }
        onSuccess(res.user, { isAdmin: Boolean(res.isAdmin), redirectTo: res.redirectTo });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white px-5 py-12 sm:px-6 md:py-18">
      <div className="mx-auto w-full max-w-[440px]">
        {promptMessage && (
          <div className="mb-8 flex items-start gap-3 rounded-r-xl border-l-2 border-[#A65B35] bg-[#F7F5F0] px-4 py-3.5 text-sm leading-relaxed text-[#111111]">
            <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0 text-[#A65B35]" />
            <span>{promptMessage}</span>
          </div>
        )}

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#264B82]">{t.authAccountLabel}</p>
        <h1 className="mt-2 font-display text-4xl font-bold leading-tight text-[#264B82] md:text-[50px]">
          {forgotMode ? 'Reset password.' : t.authWelcomeBack}
        </h1>
        <p className="mt-3 text-base font-light leading-relaxed text-[#888888]">
          {forgotMode
            ? 'Enter your registered email address to request a password reset.'
            : t.authLoginSub}
        </p>

        {error && (
          <div
            id="login-error-banner"
            data-error-alert="true"
            role="alert"
            className="mt-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-6 rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] px-4 py-3 text-sm text-[#111111]">
            {notice}
          </div>
        )}

        <form onSubmit={submit} noValidate className="mt-8 space-y-6">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-[0.15em] text-[#264B82]">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-12 w-full border-b border-[#D5CFC6] bg-white px-0 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
            />
          </div>

          {!forgotMode && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold uppercase tracking-[0.15em] text-[#264B82]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setError('');
                    setNotice('');
                  }}
                  className="text-xs text-[#888888] underline underline-offset-4 transition-colors hover:text-[#264B82]"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 w-full border-b border-[#D5CFC6] bg-white px-0 pr-10 text-base text-[#1E293B] placeholder:text-[#888888] outline-none transition-colors focus:border-[#264B82]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-[#6E6A64] transition-colors hover:text-[#111111]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="h-13 w-full rounded-xl bg-[#111111] text-[13px] uppercase tracking-[0.18em] text-white transition-colors duration-250 hover:bg-[#A65B35] disabled:opacity-60"
            >
              {loading ? 'PLEASE WAIT...' : forgotMode ? 'REQUEST RESET' : 'SIGN IN'}
            </button>
          </div>
        </form>

        <div className="mt-8 border-t border-[#E5E0D8] pt-6">
          {forgotMode ? (
            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError('');
                setNotice('');
              }}
              className="h-12 w-full rounded-xl border border-[#111111] bg-white text-[13px] uppercase tracking-[0.18em] text-[#111111] transition-colors duration-250 hover:bg-[#F7F5F0]"
            >
              BACK TO SIGN IN
            </button>
          ) : (
            <>
              <p className="text-sm text-[#888888]">New to VADIVASAL?</p>
              <button
                type="button"
                onClick={onGoRegister}
                className="mt-3 h-12 w-full rounded-xl border border-[#264B82] bg-white text-[13px] font-semibold uppercase tracking-[0.18em] text-[#264B82] transition-colors duration-250 hover:bg-[#264B82] hover:text-white"
              >
                CREATE AN ACCOUNT
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
