import crypto from 'crypto';
import type { Request, Response } from 'express';
import type { Role } from '../src/types';

// In-memory random fallback when SESSION_SECRET is not configured in env.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SECRET;
}

export const AUTH_COOKIE_NAME = 'vadivasal_session';
export const ADMIN_COOKIE_NAME = 'vadivasal_admin_session';

export interface SessionPayload {
  userId: string;
  email: string;
  role: Role;
  exp: number; // unix seconds
  scope: 'customer' | 'admin';
  tokenVersion?: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function signSession(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySession(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expected = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function setHttpOnlyCookie(res: Response, name: string, token: string, maxAgeSeconds = 60 * 60 * 24 * 7): void {
  res.append(
    'Set-Cookie',
    `${name}=${encodeURIComponent(token)}; Max-Age=${maxAgeSeconds}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearHttpOnlyCookie(res: Response, name: string): void {
  res.append(
    'Set-Cookie',
    `${name}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function extractTokenFromRequest(req: Request, scope: 'customer' | 'admin'): { token?: string; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const headerScope = req.headers['x-auth-scope'];
    if (!headerScope || headerScope === scope) {
      return { token: authHeader.slice(7).trim(), viaCookie: false };
    }
  }
  const cookieName = scope === 'admin' ? ADMIN_COOKIE_NAME : AUTH_COOKIE_NAME;
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  const cookieToken = cookies?.[cookieName];
  if (cookieToken) {
    return { token: cookieToken, viaCookie: true };
  }
  return { viaCookie: false };
}

export function verifyCsrfOrigin(req: Request): boolean {
  // Custom header from SPA fetch indicates same-origin CORS-checked call.
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const expectedHost = forwardedHost || req.headers.host;
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

export function isAdminRole(role: Role): boolean {
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'order_manager' ||
    role === 'inventory_manager' ||
    role === 'marketing_manager' ||
    role === 'support_executive' ||
    role === 'finance_manager'
  );
}
