import { Platform } from 'react-native';

/**
 * Angelpage design tokens, v2.
 * Brand colours match the website (`styles/ap-design.css`); everything else is
 * tuned for a calm, editorial phone experience.
 */
export const colors = {
  // Brand
  primary: '#611192',
  primaryDark: '#3B055C',
  primaryDeep: '#24033A',
  primarySoft: '#F2E8F8',
  primaryWash: '#FCF6FF',
  primaryLine: '#E2CFEF',
  lilac: '#C9A2E4',

  // Neutrals
  ink: '#0B0112',
  text: '#1C1522',
  body: '#4A4550',
  muted: '#7A7280',
  faint: '#A9A2AE',
  line: '#ECE8EE',
  lineStrong: '#DCD5E0',
  canvas: '#F8F6F9',
  surface: '#FFFFFF',
  white: '#FFFFFF',
  black: '#000000',

  // Feedback
  danger: '#D4002E',
  dangerBg: '#FDECEF',
  ok: '#00805F',
  okBg: '#E3F5EE',
  warn: '#A15C00',
  warnBg: '#FFF3E0',
  info: '#1B264F',
  infoBg: '#EAEEF8',
  gold: '#E9B949',

  // Overlays
  scrim: 'rgba(11, 1, 18, 0.55)',
  glass: 'rgba(255, 255, 255, 0.92)',
  glassDark: 'rgba(20, 8, 30, 0.55)',
  shadow: 'rgba(36, 3, 58, 0.10)',
};

export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  screen: 20,
  tab: 92,
};

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  pill: 999,
};

const family = {
  display: 'Lustria-Regular',
  regular: 'Poppins-Regular',
  medium: 'Poppins-Medium',
  semibold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
};

export const fonts = family;

/** Text styles. Poppins carries its weight in the file, so fontWeight stays unset. */
export const type = {
  hero: { fontFamily: family.display, fontSize: 38, lineHeight: 44, color: colors.ink, letterSpacing: -0.6 },
  display: { fontFamily: family.display, fontSize: 32, lineHeight: 38, color: colors.ink, letterSpacing: -0.5 },
  h1: { fontFamily: family.display, fontSize: 27, lineHeight: 33, color: colors.ink, letterSpacing: -0.3 },
  h2: { fontFamily: family.semibold, fontSize: 20, lineHeight: 27, color: colors.ink, letterSpacing: -0.2 },
  h3: { fontFamily: family.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  body: { fontFamily: family.regular, fontSize: 15, lineHeight: 23, color: colors.body },
  bodyStrong: { fontFamily: family.medium, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: family.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  smallStrong: { fontFamily: family.semibold, fontSize: 13, lineHeight: 18, color: colors.text },
  caption: { fontFamily: family.medium, fontSize: 11.5, lineHeight: 15, color: colors.muted },
  eyebrow: { fontFamily: family.semibold, fontSize: 11, lineHeight: 14, color: colors.primary, letterSpacing: 1.4, textTransform: 'uppercase' as const },
  price: { fontFamily: family.semibold, fontSize: 16, lineHeight: 20, color: colors.ink },
  button: { fontFamily: family.semibold, fontSize: 15, lineHeight: 20 },
  label: { fontFamily: family.medium, fontSize: 13, lineHeight: 18, color: colors.body },
};

export const shadow = {
  card: Platform.select({
    ios: { shadowColor: '#24033A', shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
    default: { elevation: 2 },
  }),
  raised: Platform.select({
    ios: { shadowColor: '#24033A', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 12 } },
    default: { elevation: 8 },
  }),
  bar: Platform.select({
    ios: { shadowColor: '#24033A', shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: -6 } },
    default: { elevation: 12 },
  }),
};

/** Order and payment statuses from the backend, in plain words and a tone. */
export const ORDER_STATUS: Record<string, { label: string; tone: 'neutral' | 'info' | 'ok' | 'warn' | 'danger' }> = {
  OrderPlaced: { label: 'Awaiting payment', tone: 'warn' },
  OrderConfirmed: { label: 'Ready to ship', tone: 'info' },
  LabelCreated: { label: 'Label ready', tone: 'info' },
  ItemShipped: { label: 'Shipped', tone: 'info' },
  PickedUp: { label: 'Picked up', tone: 'info' },
  InTransit: { label: 'In transit', tone: 'info' },
  OutForDelivery: { label: 'Out for delivery', tone: 'info' },
  Delivered: { label: 'Delivered', tone: 'ok' },
  SalesProceeds: { label: 'Completed', tone: 'ok' },
  LabelFailed: { label: 'Label failed', tone: 'danger' },
  ShipStationOrderFailed: { label: 'Shipping issue', tone: 'danger' },
  OrderCancel: { label: 'Cancelled', tone: 'neutral' },
};

export function orderStatus(status?: unknown) {
  const key = String(status || '');
  return ORDER_STATUS[key] || { label: key.replace(/([a-z])([A-Z])/g, '$1 $2') || 'Order', tone: 'neutral' as const };
}
