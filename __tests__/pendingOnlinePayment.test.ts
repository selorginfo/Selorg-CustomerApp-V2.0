import {
  PENDING_PAYMENT_RESUME_MS,
  clearPendingOnlinePayment,
  markPendingOnlinePaymentFailed,
  parsePendingOnlinePayment,
  readPendingOnlinePayment,
  savePendingOnlinePayment,
  paymentColdStart,
  shouldResumePaymentAfterRelaunch,
} from '../src/utils/pendingOnlinePayment';

const NOW = 1_700_000_000_000;

describe('online payment survives the splash relaunch', () => {
  beforeEach(() => {
    clearPendingOnlinePayment();
  });

  it('resumes only an open gateway or verification, not a finished failure', () => {
    const open = {
      orderId: 'ord-1',
      txnId: 'txn-1',
      signature: 'cart#online',
      phase: 'awaiting_gateway' as const,
      savedAt: NOW,
    };
    expect(shouldResumePaymentAfterRelaunch(open, NOW + 1000)).toBe(true);
    expect(
      shouldResumePaymentAfterRelaunch({ ...open, phase: 'verifying' }, NOW + 1000),
    ).toBe(true);
    expect(shouldResumePaymentAfterRelaunch({ ...open, phase: 'failed' }, NOW + 1000)).toBe(false);
    expect(shouldResumePaymentAfterRelaunch(null)).toBe(false);
    expect(
      shouldResumePaymentAfterRelaunch({ ...open, savedAt: NOW - PENDING_PAYMENT_RESUME_MS - 1 }, NOW),
    ).toBe(false);
  });

  it('rejects a corrupt stored record', () => {
    expect(parsePendingOnlinePayment(null)).toBeNull();
    expect(parsePendingOnlinePayment('not-json')).toBeNull();
    expect(parsePendingOnlinePayment(JSON.stringify({ phase: 'awaiting_gateway' }))).toBeNull();
    expect(parsePendingOnlinePayment(JSON.stringify({ orderId: 'ord-1', phase: 'nope' }))).toBeNull();
  });

  it('keeps the same order id across a process restart and clears it after payment', () => {
    savePendingOnlinePayment({
      orderId: 'ord-9',
      txnId: 'txn-9',
      signature: 'p1:v1:1#addr##0#online',
      phase: 'awaiting_gateway',
    });
    const restored = readPendingOnlinePayment();
    expect(restored?.orderId).toBe('ord-9');
    expect(restored?.txnId).toBe('txn-9');
    expect(shouldResumePaymentAfterRelaunch(restored)).toBe(true);

    markPendingOnlinePaymentFailed('ord-9');
    const failed = readPendingOnlinePayment();
    expect(failed?.orderId).toBe('ord-9');
    expect(failed?.phase).toBe('failed');
    expect(shouldResumePaymentAfterRelaunch(failed)).toBe(false);

    clearPendingOnlinePayment();
    expect(readPendingOnlinePayment()).toBeNull();
  });

  it('skips splash: reopen the same gateway, or verify a charge already at the bank', () => {
    const open = {
      orderId: 'ord-1',
      txnId: 'txn-1',
      signature: 'cart#online',
      phase: 'awaiting_gateway' as const,
      savedAt: NOW,
    };
    expect(paymentColdStart(open, false, NOW)).toBeNull();
    expect(paymentColdStart(open, true, NOW)).toEqual({
      orderId: 'ord-1',
      reopenGateway: true,
      resumeVerification: false,
    });
    expect(paymentColdStart({ ...open, phase: 'verifying' }, true, NOW)).toEqual({
      orderId: 'ord-1',
      reopenGateway: false,
      resumeVerification: true,
    });
    expect(paymentColdStart({ ...open, phase: 'failed' }, true, NOW)).toBeNull();
  });

  it('does not mark a different order failed', () => {
    savePendingOnlinePayment({
      orderId: 'ord-a',
      txnId: null,
      signature: 'resume:ord-a',
      phase: 'verifying',
    });
    markPendingOnlinePaymentFailed('ord-b');
    expect(readPendingOnlinePayment()?.phase).toBe('verifying');
    expect(readPendingOnlinePayment()?.orderId).toBe('ord-a');
  });
});
