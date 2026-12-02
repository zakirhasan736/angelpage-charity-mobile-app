export type RootStackParamList = {
  Home: undefined;
  Shop:
    | {
        category?: string;
        subcategory?: string;
        title?: string;
        query?: string;
      }
    | undefined;
  Sell: { charityId?: string; charityName?: string; editId?: string } | undefined;
  Favorites: undefined;
  Account: { tab?: string } | undefined;
  Login: { intent?: 'sell' | 'story' } | undefined;
  Register: { intent?: 'sell' | 'story' } | undefined;
  ResetPassword: { token?: string } | undefined;
  VerifyEmail: { intent?: 'sell' | 'story'; email: string; role?: string };
  Mfa: {
    intent?: 'sell' | 'story';
    mfaToken: string;
    method?: string;
    emailHint?: string;
  };
  Menu: undefined;
  Search: { photoQuery?: string } | undefined;
  Product: { slug: string };
  Cart: undefined;
  Checkout: undefined;
  CharityList: undefined;
  CharityDetail: { charityId: string };
  CharityStore: { storefrontId: string; name?: string };
  Events: undefined;
  EventDetail: { slug: string };
  Donate: { slug: string; amount?: number };
  Blog: undefined;
  BlogPost: { slug: string };
  Reels: { item?: string; tag?: string; charityId?: string } | undefined;
  ReelComposer: undefined;
  Messages: undefined;
  Chat: {
    conversationId: string;
    title?: string;
    recipientId?: string;
    recipientType?: string;
  };
  Notifications: undefined;
  HowItWorks: undefined;
  About: undefined;
  Faq: undefined;
  Contact: undefined;
  Legal: { kind: 'terms' | 'privacy' | 'cookies' };
  Admin: undefined;
  Categories: undefined;
  AccountSection: { section: string; title?: string };
  OrderDetail: { orderId: string; kind: 'sold' | 'bought'; order?: Record<string, unknown> };
  DonationSuccess: { slug?: string; donationId?: string; amount?: number; title?: string };
};
