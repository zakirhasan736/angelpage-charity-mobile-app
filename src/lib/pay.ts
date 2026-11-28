import { usePaymentSheet } from '@stripe/stripe-react-native';
import { STRIPE_PUBLISHABLE_KEY } from '@env';

type Sheet = Pick<ReturnType<typeof usePaymentSheet>, 'initPaymentSheet' | 'presentPaymentSheet'>;

export function paymentIntentId(clientSecret: string) {
  return clientSecret.split('_secret_')[0];
}

/** Card, Apple Pay on iPhone, and Google Pay on Android. */
export async function presentPayment(sheet: Sheet, clientSecret: string) {
  const live = String(STRIPE_PUBLISHABLE_KEY || '').startsWith('pk_live');
  const ready = await sheet.initPaymentSheet({
    merchantDisplayName: 'Angelpage',
    paymentIntentClientSecret: clientSecret,
    returnURL: 'angelpage://stripe-redirect',
    applePay: { merchantCountryCode: 'US' },
    googlePay: { merchantCountryCode: 'US', currencyCode: 'USD', testEnv: !live },
  });
  if (ready.error) throw new Error(ready.error.message);
  const presented = await sheet.presentPaymentSheet();
  if (presented.error) {
    if (presented.error.code === 'Canceled') throw new Error('Payment cancelled.');
    throw new Error(presented.error.message);
  }
  return paymentIntentId(clientSecret);
}
