import crypto from 'crypto';
import { getSigningSecret } from './auth';

export function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
  const hasLiveTestKeys = Boolean(keyId && keySecret);
  return {
    keyId,
    keySecret,
    webhookSecret,
    hasLiveTestKeys,
    mode: hasLiveTestKeys ? ('live_test_api' as const) : ('demo_test_simulation' as const),
  };
}

export async function createRazorpayOrder(params: {
  amountInRupees: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: 'INR'; mode: 'live_test_api' | 'demo_test_simulation'; keyId?: string }> {
  const cfg = getRazorpayConfig();
  const amountPaise = Math.round(params.amountInRupees * 100);

  if (cfg.hasLiveTestKeys) {
    const auth = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: params.receipt,
        notes: params.notes || {},
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Razorpay order creation failed (${resp.status}): ${text}`);
    }

    const data = (await resp.json()) as { id: string; amount: number; currency: 'INR' };
    return {
      id: data.id,
      amount: data.amount,
      currency: 'INR',
      mode: 'live_test_api',
      keyId: cfg.keyId,
    };
  }

  // Test-mode demo fallback when Razorpay keys are not yet configured in environment secrets.
  const demoId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
  return {
    id: demoId,
    amount: amountPaise,
    currency: 'INR',
    mode: 'demo_test_simulation',
  };
}

export function generateExpectedPaymentSignature(razorpayOrderId: string, razorpayPaymentId: string): string {
  const cfg = getRazorpayConfig();
  const secret = cfg.hasLiveTestKeys ? cfg.keySecret : getSigningSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

export function verifyRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string
): boolean {
  if (!razorpayOrderId || !razorpayPaymentId || !signature) return false;
  try {
    const expected = generateExpectedPaymentSignature(razorpayOrderId, razorpayPaymentId);
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
  const cfg = getRazorpayConfig();
  if (!signatureHeader) return false;
  const secret = cfg.webhookSecret || (cfg.hasLiveTestKeys ? cfg.keySecret : getSigningSecret());
  try {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signatureHeader, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
