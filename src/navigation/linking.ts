import type { LinkingOptions } from '@react-navigation/native';
import { SITE_URL } from '@env';
import type { RootStackParamList } from './types';

const site = (SITE_URL || 'https://www.angelpage.shop').replace(/\/$/, '');

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['angelpage://', site, 'https://www.angelpage.shop', 'https://angelpage.shop'],
  config: {
    screens: {
      Product: 'product/:slug',
      Shop: 'shop/:category/:subcategory',
      CharityStore: 'charity/store/:storefrontId',
      Donate: 'events/:slug/donate',
      EventDetail: 'events/:slug',
      Reels: 'reels',
      BlogPost: 'blog/:slug',
      Chat: 'messaging/chat/:conversationId',
      ResetPassword: 'auth/reset-password',
      VerifyEmail: 'auth/verify-email',
      Home: '',
    },
  },
};
