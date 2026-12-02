import type { LinkingOptions } from '@react-navigation/native';
import { SITE_URL } from '@env';
import type { RootStackParamList } from './types';

const site = (SITE_URL || 'https://www.angelpage.shop').replace(/\/$/, '');

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    'angelpage://',
    site,
    'https://www.angelpage.shop',
    'https://angelpage.shop',
  ],
  config: {
    screens: {
      Sell: 'product/post-product',
      Product: 'product/:slug',
      Shop: { path: 'shop/:category?/:subcategory?', alias: ['product'] },
      CharityList: 'charity/find-a-charity',
      CharityDetail: 'charity/find-a-charity/:charityId',
      Events: 'events',
      Blog: 'blog',
      Favorites: 'favourite',
      Messages: 'messaging/chat',
      Login: 'auth/login',
      Register: 'auth/register',
      Checkout: 'checkout',
      About: 'about',
      Contact: 'contact',
      Faq: 'faq',
      HowItWorks: 'how-it-works',
      CharityStore: 'charity/store/:storefrontId',
      Donate: 'events/:slug/donate',
      EventDetail: 'events/:slug',
      Reels: 'reels',
      BlogPost: 'blog/:slug',
      Chat: 'messaging/chat/:conversationId',
      ResetPassword: 'auth/reset-password',
      VerifyEmail: 'auth/verify-email',
      Notifications: 'notifications',
      Account: 'user/account/:userid?',
      Cart: 'basket',
      DonationSuccess: 'events/donation/success',
      Legal: 'legal/:kind',
      Home: '',
    },
  },
};
