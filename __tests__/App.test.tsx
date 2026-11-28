import { calculateProfitSplit } from '../src/lib/money';

test('keeps the website split: 10% fee, then the seller share of the rest', () => {
  const split = calculateProfitSplit(40, 0);
  expect(split.platformFee).toBe(4);
  expect(split.charityProfit).toBe(36);
  expect(split.sellerProfit).toBe(0);

  const shared = calculateProfitSplit(40, 50);
  expect(shared.sellerProfit).toBe(18);
  expect(shared.charityProfit).toBe(18);
});
