/** Screens that own the whole display: no tab bar, no floating chrome. */
export const FOCUSED_ROUTES = new Set([
  'Login',
  'Register',
  'ResetPassword',
  'VerifyEmail',
  'Mfa',
  'Sell',
  'Cart',
  'Checkout',
  'Donate',
  'DonationSuccess',
  'Chat',
  'ReelComposer',
  'Reels',
  'Product',
  'OrderDetail',
]);

/** The places the tab bar points to. They show the brand header instead of a back button. */
export const ROOT_ROUTES = new Set(['Home', 'Shop', 'Favorites', 'Account', 'CharityList']);
