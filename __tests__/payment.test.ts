import { presentPayment } from '../src/lib/pay';

jest.mock('@stripe/stripe-react-native', () => ({
  usePaymentSheet: jest.fn(),
}));

it.each([
  ['United States', 'USD'],
  ['Canada', 'CAD'],
  ['United Kingdom', 'GBP'],
])('uses the checkout currency for %s', async (country, currencyCode) => {
  const sheet = {
    initPaymentSheet: jest.fn().mockResolvedValue({}),
    presentPaymentSheet: jest.fn().mockResolvedValue({}),
  };
  const result = await presentPayment(
    sheet,
    'pi_example_secret_example',
    country,
  );
  expect(sheet.initPaymentSheet).toHaveBeenCalledWith(
    expect.objectContaining({
      googlePay: expect.objectContaining({ currencyCode }),
    }),
  );
  expect(result).toBe('pi_example');
});

it('does not present a sheet after initialisation fails', async () => {
  const sheet = {
    initPaymentSheet: jest
      .fn()
      .mockResolvedValue({ error: { message: 'Unavailable' } }),
    presentPaymentSheet: jest.fn(),
  };
  await expect(
    presentPayment(sheet, 'pi_example_secret_example'),
  ).rejects.toThrow('Unavailable');
  expect(sheet.presentPaymentSheet).not.toHaveBeenCalled();
});

it('reports cancellation without returning a successful payment intent', async () => {
  const sheet = {
    initPaymentSheet: jest.fn().mockResolvedValue({}),
    presentPaymentSheet: jest
      .fn()
      .mockResolvedValue({ error: { code: 'Canceled' } }),
  };
  await expect(
    presentPayment(sheet, 'pi_example_secret_example'),
  ).rejects.toThrow('Payment cancelled.');
});
