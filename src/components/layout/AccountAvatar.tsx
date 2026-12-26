import { useEffect, useRef, useState } from 'react';
import { User as UserIcon } from 'lucide-react';
import type { SafeUser } from '@/types';
import { copy, type Lang } from '@/data/i18n';

interface Props {
  user: SafeUser | null;
  hasAdminSession?: boolean;
  lang: Lang;
  inverted?: boolean;
  onGoLogin: () => void;
  onGoAccount: (tab?: 'orders' | 'addresses' | 'profile') => void;
  onGoWishlist: () => void;
  onGoAdmin?: () => void;
  onLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AccountAvatar({
  user,
  hasAdminSession = false,
  lang,
  inverted = false,
  onGoLogin,
  onGoAccount,
  onGoWishlist,
  onGoAdmin,
  onLogout,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const t = copy[lang];

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) {
    return (
      <button
        type="button"
        onClick={onGoLogin}
        aria-label={t.signIn}
        className={`flex h-8 w-8 items-center justify-center transition-colors sm:h-9 sm:w-9 ${
          inverted ? 'text-white hover:text-white/75' : 'text-[#264B82] hover:text-[#1E293B]'
        }`}
      >
        <UserIcon className="h-[21px] w-[21px] stroke-[2.25] sm:h-6 sm:w-6" />
      </button>
    );
  }

  const initials = getInitials(user.name);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.myAccount}
        className={`flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 text-[11px] font-bold tracking-wider transition-colors sm:h-9 sm:w-9 sm:text-xs ${
          inverted
            ? 'border-white bg-transparent text-white hover:bg-white hover:text-[#264B82]'
            : 'border-[#264B82] bg-white text-[#264B82] hover:bg-[#264B82] hover:text-white'
        }`}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2.5 w-52 overflow-hidden rounded-xl border border-[#E5E5E5] bg-white py-1.5 shadow-lg"
        >
          <div className="border-b border-[#E5E5E5] px-4 py-2.5">
            <div className="truncate text-xs font-semibold text-[#264B82]">{user.name}</div>
            <div className="truncate text-[11px] text-[#888888]">{user.email}</div>
          </div>

          {hasAdminSession && onGoAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onGoAdmin();
              }}
              className="block w-full border-b border-[#E5E5E5] bg-[#FAF8F5] px-4 py-2.5 text-left text-xs font-bold uppercase tracking-[0.12em] text-[#264B82] hover:bg-[#264B82] hover:text-white"
            >
              Admin Dashboard
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onGoAccount('profile');
            }}
            className="block w-full px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82] hover:bg-[#F7F7F5]"
          >
            {t.myAccount}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onGoAccount('orders');
            }}
            className="block w-full px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82] hover:bg-[#F7F7F5]"
          >
            {t.myOrders}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onGoWishlist();
            }}
            className="block w-full px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82] hover:bg-[#F7F7F5]"
          >
            {t.myWishlist}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onGoAccount('addresses');
            }}
            className="block w-full px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.12em] text-[#264B82] hover:bg-[#F7F7F5]"
          >
            {t.addresses}
          </button>
          <div className="mt-1 border-t border-[#E5E5E5] pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="block w-full px-4 py-2.5 text-left text-xs uppercase tracking-[0.12em] text-[#A66B4F] hover:bg-[#F7F7F5]"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
