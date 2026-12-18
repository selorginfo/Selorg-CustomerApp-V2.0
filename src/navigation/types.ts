import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  HomeTab: undefined;
  CategoriesTab: undefined;
  OrdersTab: undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;

  EnterMobile: { mode: 'login' | 'signup' } | undefined;
  Otp: undefined;
  ProfileSetup: undefined;
  LocationPermission: undefined;

  Main: NavigatorScreenParams<MainTabParamList> | undefined;

  /** `q` pre-fills the query (e.g. text typed in the Categories search). */
  Search: { q?: string } | undefined;
  CategoryProducts: { categoryId: string; sub?: string };
  Collection: { collectionKey: string; title?: string };

  ProductDetail: { productId: string };
  Reviews: { productId: string };
  WriteReview: { productId: string };

  Cart: undefined;
  Checkout: undefined;
  Addresses: { fromCheckout?: boolean } | undefined;
  AddAddress: { addressId?: string } | undefined;
  Payment:
    | {
        method?: 'online' | 'cod' | 'wallet';
        receiver?: { name?: string; phone?: string };
        /** Pay this unpaid online order instead of creating another one. */
        orderId?: string;
        /**
         * Activity was recreated after the bank may already have the charge.
         * Verify this order. Do not open another gateway session.
         */
        resumeVerification?: boolean;
        /**
         * Activity was recreated while Paynimo was opening. Open the gateway
         * for this same order. Do not create another order.
         */
        reopenGateway?: boolean;
      }
    | undefined;
  OrderPlaced: {
    orderId: string;
    txnId?: string;
    paidAmount?: number;
    paymentMethodLabel?: string;
    /** Set when payment status already confirmed — do not show unpaid UI while order fetch lags. */
    confirmedPaid?: boolean;
  };

  /** orderId of the order to track; falls back to the current active order. */
  Tracking: { orderId?: string } | undefined;
  Orders: undefined;
  OrderDetail: { orderId: string };
  Invoice: { orderId: string };
  RateOrder: { orderId: string };
  RatingSuccess: undefined;

  Refunds: undefined;
  RefundDetail: { refundId: string };
  ReturnRequest: { orderId: string };

  Account: undefined;
  EditProfile: undefined;
  Settings: undefined;
  Wallet: undefined;
  Notifications: undefined;
  Support: undefined;
  TicketDetail: { ticketId: string };
  Legal: { type: 'terms' | 'privacy' };
  Wishlist: undefined;

  NoInternet: undefined;
};
