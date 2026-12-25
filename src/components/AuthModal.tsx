import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { SafeUser } from '../types';
import { apiFetch, setCustomerToken } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: SafeUser) => void;
}

export default function AuthModal({ open, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-request', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setNotice(res.message);
      } else if (mode === 'register') {
        const res = await apiFetch<{ user: SafeUser; token: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, mobile, password }),
        });
        setCustomerToken(res.token);
        onSuccess(res.user);
        onClose();
      } else {
        const res = await apiFetch<{ user: SafeUser; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setCustomerToken(res.token);
        onSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50"
          />
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="relative z-10 w-full max-w-md border border-[#E2DDD4] bg-[#F8F6F1] p-8 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 p-1.5 text-[#66635E] hover:text-[#171717]"
              aria-label="Close sign in"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="font-display text-2xl text-[#171717]">
              {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
            </h2>
            <p className="mt-1 text-sm text-[#66635E]">
              {mode === 'login'
                ? 'Access your saved bag, wishlist, and order tracking.'
                : mode === 'register'
                ? 'Register to place orders and track deliveries.'
                : 'Enter your registered email address.'}
            </p>

            {error && (
              <div className="mt-4 border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</div>
            )}
            {notice && (
              <div className="mt-4 border border-[#E2DDD4] bg-white px-3 py-2 text-xs text-[#171717]">{notice}</div>
            )}

            <form onSubmit={submit} className="mt-5 space-y-3.5">
              {mode === 'register' && (
                <>
                  <input
                    type="text"
                    required
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 w-full border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile number (10 digits)"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="h-11 w-full border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
                  />
                </>
              )}
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
              />
              {mode !== 'forgot' && (
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full border border-[#E2DDD4] bg-white px-3 text-sm outline-none focus:border-[#171717]"
                />
              )}

              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full bg-[#171717] text-sm font-medium text-white transition-colors hover:bg-[#E87532] disabled:opacity-60"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                  ? 'Create Account'
                  : 'Request Reset'}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between text-xs text-[#66635E]">
              {mode === 'login' ? (
                <>
                  <button type="button" onClick={() => setMode('register')} className="hover:text-[#171717]">
                    New customer? Create account
                  </button>
                  <button type="button" onClick={() => setMode('forgot')} className="hover:text-[#171717]">
                    Forgot password?
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setMode('login')} className="hover:text-[#171717]">
                  Back to Sign In
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
