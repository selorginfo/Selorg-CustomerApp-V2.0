# Customer App — Online Payment Splash Fix

## Root cause

Pay Online opens Paynimo in a separate Android activity (`WLCheckoutActivity`). UPI apps and bank 3-D Secure do the same: the shopper leaves `MainActivity`.

`MainActivity` is `singleTask`, and `onCreate` always calls `super.onCreate(null)`, so a recreated activity does not restore the React Navigation stack. The stack’s initial route is Splash. The gateway session (`payState`, order id, txn id) lived only in memory, so the relaunch looked like a fresh start: Splash, then Home. The open order was still unpaid on the server, and a second Pay Online could create another payment attempt.

This is not a Splash navigation bug by itself. Splash is what the process shows after the payment activity destroys the JS runtime. iOS uses the hosted WebView, but the same in-memory session is lost if iOS jetsam-kills the app while UPI or the bank page is in front.

## Files modified

- `src/utils/pendingOnlinePayment.ts` (new)
- `src/context/OrdersContext.tsx`
- `src/screens/Splash/index.tsx`
- `src/screens/orders/PaymentScreen.tsx`
- `src/screens/common/NoInternet.tsx`
- `src/navigation/types.ts`
- `__tests__/pendingOnlinePayment.test.ts` (new)

No backend routes, Paynimo credentials, or checkout UI were changed.

## Fixes implemented

- The unpaid online order id, txn id, cart signature, and phase (`awaiting_gateway`, `verifying`, or `failed`) are written to MMKV **before** Paynimo is shown, and again when verification is still open.
- After a relaunch, Splash does not hold for 1.2s and does not send the shopper to Home. It opens Payment with `resumeVerification` for that same order.
- Resume only calls the existing `/payments/worldline/status` (and order) checks. It does not call `/payments/worldline/session` until the shopper taps Pay again.
- Paid status uses the existing path to Order Confirmation (`confirmedPaid`). Failed or cancelled status uses the existing failure sheet and marks the stored attempt `failed`, so the next cold start is a normal launch. The order id is kept so retry reuses it.
- A still-pending charge stays on “Confirming payment”, with Check payment status and View my orders. Abort is still refused while the bank may have authorized.
- A successful capture clears the stored attempt and the cart, same as before. Logout clears it so another account cannot resume it.
- If No Internet is the only screen and an attempt is still open, Try again goes to Payment verification, not Splash.
- Cash and wallet still do not open Paynimo. Switching away from an in-flight card/UPI attempt still follows `switchFromOnlineDecision`.

## Payment scenarios tested

Automated (Jest), not a live bank charge:

| Scenario | Result |
| --- | --- |
| Stored `awaiting_gateway` / `verifying` should resume | Pass |
| Stored `failed`, corrupt JSON, or an attempt older than 36 hours should not resume | Pass |
| Failed mark keeps the same order id and does not retarget a different order | Pass |
| Clear after success removes the record | Pass |
| Existing Paynimo attempt, return URL, status watch, SDK result, and checkout navigation tests | Pass (71 tests) |

Live UPI, card, and net-banking were **not** charged from this environment. There is no device session here that can complete a real Worldline payment without a shopper, a bank app, and a real debit. The resume path uses the same status APIs the app already uses after a normal gateway return.

## Android and iOS test results

- **Android:** Root cause is the `singleTask` activity plus `onCreate(null)` when Paynimo or a UPI app is in front. The JS resume path covers that relaunch. A new release APK with this fix was not rebuilt in this pass. The previously built `selorg-customer-app-2.1.2.apk` does **not** include this fix.
- **iOS:** The same MMKV record and Splash → Payment verification path run after a WebView/UPI kill. Not installed on a device in this pass.

## Regression test results

```
npx jest pendingOnlinePayment paymentAttempt worldlineReturn worldlineNativeCheckout worldlineSdk paynimoCheckout checkoutNavigation worldlineStatusWatch
```

8 suites, 71 tests, all passed. Covers duplicate-order reuse rules, gateway result classification, and the new relaunch record.

## Remaining issues

- A process death still shows the native boot window until JavaScript starts. After that, the shopper is on payment verification, not the branded Splash hold and not Home.
- A live UPI, credit/debit card, and cancel/background return still need a device pass against `https://api.selorg.com` before this is called proven in production.
- Install a build that contains this change. The APK generated earlier today does not.
