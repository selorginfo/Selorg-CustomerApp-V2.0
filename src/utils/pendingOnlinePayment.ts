import { mmkvStorage } from '../lib/storage';

/** In-flight online payment. Survives the splash reload when Android recreates the activity. */
export type PendingOnlinePaymentPhase = 'awaiting_gateway' | 'verifying' | 'failed';

export interface PendingOnlinePayment {
  orderId: string;
  txnId: string | null;
  signature: string;
  phase: PendingOnlinePaymentPhase;
  savedAt: number;
}

const STORAGE_KEY = 'pendingOnlinePayment';
/** Don't pull a shopper back into checkout days later. The order id can still be reused. */
export const PENDING_PAYMENT_RESUME_MS = 36 * 60 * 60 * 1000;

export function shouldResumePaymentAfterRelaunch(
  pending: PendingOnlinePayment | null | undefined,
  now = Date.now(),
): pending is PendingOnlinePayment {
  if (!pending?.orderId) return false;
  if (pending.phase !== 'awaiting_gateway' && pending.phase !== 'verifying') return false;
  if (!Number.isFinite(pending.savedAt)) return false;
  return now - pending.savedAt <= PENDING_PAYMENT_RESUME_MS;
}

/**
 * Where a recreated activity should land. Splash is only for a real launch.
 * `reopenGateway` reuses the same unpaid order (the server keeps the open txn).
 * `resumeVerification` is a charge that may already be at the bank — do not open another session.
 */
export interface PaymentColdStart {
  orderId: string;
  reopenGateway: boolean;
  resumeVerification: boolean;
}

export function paymentColdStart(
  pending: PendingOnlinePayment | null | undefined,
  hasCustomerSession: boolean,
  now = Date.now(),
): PaymentColdStart | null {
  if (!hasCustomerSession || !shouldResumePaymentAfterRelaunch(pending, now)) return null;
  const verify = pending.phase === 'verifying';
  return {
    orderId: pending.orderId,
    reopenGateway: !verify,
    resumeVerification: verify,
  };
}

export function parsePendingOnlinePayment(raw: string | null | undefined): PendingOnlinePayment | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingOnlinePayment>;
    const orderId = String(value.orderId || '').trim();
    const phase = value.phase;
    if (!orderId) return null;
    if (phase !== 'awaiting_gateway' && phase !== 'verifying' && phase !== 'failed') return null;
    const savedAt = Number(value.savedAt);
    return {
      orderId,
      txnId: value.txnId ? String(value.txnId) : null,
      signature: String(value.signature || `resume:${orderId}`),
      phase,
      savedAt: Number.isFinite(savedAt) ? savedAt : 0,
    };
  } catch {
    return null;
  }
}

export function readPendingOnlinePayment(): PendingOnlinePayment | null {
  return parsePendingOnlinePayment(mmkvStorage.getItem(STORAGE_KEY));
}

export function savePendingOnlinePayment(
  payment: Omit<PendingOnlinePayment, 'savedAt'> & { savedAt?: number },
): void {
  const orderId = String(payment.orderId || '').trim();
  if (!orderId) return;
  const record: PendingOnlinePayment = {
    orderId,
    txnId: payment.txnId ? String(payment.txnId) : null,
    signature: payment.signature || `resume:${orderId}`,
    phase: payment.phase,
    savedAt: payment.savedAt ?? Date.now(),
  };
  mmkvStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}

export function clearPendingOnlinePayment(): void {
  mmkvStorage.removeItem(STORAGE_KEY);
}

/** Keep the order id so retry does not create a second order, but do not reopen splash into checkout. */
export function markPendingOnlinePaymentFailed(orderId: string): void {
  const current = readPendingOnlinePayment();
  if (current && current.orderId !== orderId) return;
  savePendingOnlinePayment({
    orderId,
    txnId: current?.txnId ?? null,
    signature: current?.signature || `resume:${orderId}`,
    phase: 'failed',
    savedAt: current?.savedAt,
  });
}
