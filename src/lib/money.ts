export const CHARITY_SHARE_PERCENT = 90;
export const PLATFORM_FEE_PERCENT = 10;
export const PLATFORM_FEE_RATE = PLATFORM_FEE_PERCENT / 100;

export type ProfitSplit = {
  platformFee: number;
  distributable: number;
  sellerProfit: number;
  charityProfit: number;
  sellerSharePercent: number;
};

export function roundMoney(value: number) {
  return Math.round(Number(value) * 100) / 100;
}

/** Platform fee first. The seller share is a percent of what remains. */
export function calculateProfitSplit(price: number, sellerSharePercent = 0): ProfitSplit {
  const numericPrice = Number(price) || 0;
  const pct = Math.min(100, Math.max(0, Number(sellerSharePercent) || 0));
  const platformFee = roundMoney(numericPrice * PLATFORM_FEE_RATE);
  const distributable = roundMoney(numericPrice - platformFee);
  const sellerProfit = roundMoney(distributable * (pct / 100));
  const charityProfit = roundMoney(distributable - sellerProfit);
  return { platformFee, distributable, sellerProfit, charityProfit, sellerSharePercent: pct };
}

export function currencySymbol(country?: string) {
  const value = (country || '').trim().toLowerCase();
  if (value === 'canada' || value === 'ca') return 'CA$';
  if (
    value === 'united kingdom' ||
    value === 'uk' ||
    value === 'great britain' ||
    value === 'gb'
  ) {
    return '£';
  }
  return '$';
}

export function money(value: number | string | undefined | null, country = 'United States') {
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currencySymbol(country)}${safe.toFixed(2)}`;
}
