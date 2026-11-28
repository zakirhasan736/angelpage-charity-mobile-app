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
  Sell: undefined;
  Favorites: undefined;
  Account: undefined;
  Login: { intent?: 'sell' } | undefined;
  Register: { intent?: 'sell' } | undefined;
  ResetPassword: { token?: string } | undefined;
  VerifyEmail: { intent?: 'sell'; email: string; role?: string };
  Mfa: {
    intent?: 'sell';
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
  Donate: { slug: string };
  Blog: undefined;
  BlogPost: { slug: string };
  Reels: { item?: string } | undefined;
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
};
