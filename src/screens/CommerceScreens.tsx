import React, { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { usePaymentSheet } from '@stripe/stripe-react-native';
import { Button, Empty, Field, Notice, Screen } from '../components/ui';
import { colors, space } from '../theme';
import { COUNTRIES } from '../content/site';
import { money } from '../lib/money';
import { isPaymentConfigured, presentPayment } from '../lib/pay';
import { changeQty, useAppDispatch, useAppSelector } from '../store';
import {
  createOrder,
  removeServerCart,
  saveLocalCart,
  updateOrderStatus,
  updateServerQty,
} from '../services/commerce';
import { errorMessage } from '../services/api';
import { SITE } from '../lib/images';
import { charityName, productId, productImage } from '../types';
import type { RootStackParamList } from '../navigation/types';

export function CartScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Cart'>) {
  const dispatch = useAppDispatch();
  const lines = useAppSelector(state => state.cart.lines);
  const user = useAppSelector(state => state.session.user);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const total = lines.reduce(
    (sum, line) => sum + Number(line.product.price || 0) * line.quantity,
    0,
  );

  const update = async (id: string, delta: number) => {
    if (updating) return;
    const line = lines.find(item => productId(item.product) === id);
    if (!line) return;
    const nextQuantity = line.quantity + delta;
    if (
      typeof line.product.stockRemaining === 'number' &&
      nextQuantity > line.product.stockRemaining
    ) {
      setError('That is all the stock available for this item.');
      return;
    }
    setUpdating(true);
    setError('');
    try {
      if (user) {
        if (nextQuantity > 0) await updateServerQty(user.id, id, delta);
        else await removeServerCart(user.id, id);
      }
      const next = lines
        .map(item =>
          productId(item.product) === id
            ? { ...item, quantity: nextQuantity }
            : item,
        )
        .filter(item => item.quantity > 0);
      await saveLocalCart(next);
      dispatch(changeQty({ id, delta }));
    } catch (reason) {
      setError(errorMessage(reason, 'Your basket could not be updated.'));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Your basket</Text>
        {error ? <Notice text={error} /> : null}
        {lines.length === 0 ? (
          <Empty
            title="Your next good find awaits"
            body="Shop pre-loved finds. Every listing shows the charity share."
            action="Explore the shop"
            onAction={() => navigation.navigate('Shop')}
          />
        ) : (
          lines.map(line => {
            const id = productId(line.product);
            return (
              <View key={id} style={styles.line}>
                {productImage(line.product) ? (
                  <Image
                    source={{ uri: productImage(line.product) }}
                    style={styles.thumb}
                  />
                ) : (
                  <Image
                    source={{ uri: SITE.productPlaceholder }}
                    style={styles.thumb}
                  />
                )}
                <View style={styles.flex}>
                  <Text style={styles.name}>{line.product.name}</Text>
                  <Text style={styles.meta}>{charityName(line.product)}</Text>
                  <Text style={styles.price}>{money(line.product.price)}</Text>
                  <View style={styles.qty}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease quantity of ${line.product.name}`}
                      disabled={updating}
                      onPress={() => update(id, -1)}
                      style={styles.qtyBtn}
                    >
                      <Text>-</Text>
                    </Pressable>
                    <Text style={styles.qtyText}>{line.quantity}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Increase quantity of ${line.product.name}`}
                      disabled={updating}
                      onPress={() => update(id, 1)}
                      style={styles.qtyBtn}
                    >
                      <Text>+</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${line.product.name}`}
                      disabled={updating}
                      onPress={() => update(id, -line.quantity)}
                    >
                      <Text style={styles.remove}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}
        {lines.length ? (
          <>
            <Text style={styles.total}>Items {money(total)}</Text>
            <Text style={styles.meta}>
              Shipping is confirmed when you pay. Tax follows your country.
            </Text>
            <Button
              label="Checkout"
              onPress={() => navigation.navigate('Checkout')}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

export function CheckoutScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Checkout'>) {
  const sheet = usePaymentSheet();
  const user = useAppSelector(state => state.session.user);
  const lines = useAppSelector(state => state.cart.lines);
  const dispatch = useAppDispatch();
  const paymentLock = useRef(false);
  const paidOrder = useRef<{
    orderId: string;
    paymentIntentId: string;
    guestToken?: string;
  } | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [country, setCountry] = useState('United States');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const total = lines.reduce(
    (sum, line) => sum + Number(line.product.price || 0) * line.quantity,
    0,
  );

  const finishPaidOrder = async () => {
    const payment = paidOrder.current;
    if (!payment) return;
    await updateOrderStatus(
      {
        ...payment,
        status: 'OrderConfirmed',
        paymentStatus: 'Paid',
        paymentConfirmed: true,
      },
      payment.guestToken,
    );
    // Confirmation must not become a second payment if local storage fails.
    setDone('Payment received. Your order is confirmed.');
    setNeedsConfirmation(false);
    dispatch({ type: 'cart/setLines', payload: [] });
    await saveLocalCart([]).catch(() => undefined);
  };

  const pay = async () => {
    if (!lines.length || paymentLock.current || done) return;
    if (
      !name.trim() ||
      !address.trim() ||
      !city.trim() ||
      !postcode.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      setError('Add the name, email, and shipping address.');
      return;
    }
    if (!isPaymentConfigured()) {
      setError(
        'Payments are temporarily unavailable. Your basket is saved; please try again later.',
      );
      return;
    }
    paymentLock.current = true;
    setBusy(true);
    setError('');
    try {
      if (paidOrder.current) {
        await finishPaidOrder();
        return;
      }
      const shippingAddress = {
        name,
        address,
        city,
        country,
        postcode,
        email: email || user?.email || '',
      };
      const payload = {
        ...(user
          ? { buyerId: user.id }
          : { guestEmail: email.trim(), guestName: name.trim() }),
        products: lines.map(line => ({
          productId: productId(line.product),
          name: line.product.name,
          price: line.product.price,
          quantity: line.quantity,
        })),
        totalAmount: total,
        shipmentCost: 0,
        grandTotal: total,
        shippingAddress,
        paymentMethod: {
          nameAccountHolder: name,
          accountNumber: 'stripe',
          expiryDate: 'N/A',
          cvvNumber: 'N/A',
          useShippingAsBilling: true,
          billingAddress: { name, address, city, country, postCode: postcode },
        },
      };
      const created = await createOrder(
        user ? '/order/create' : '/order/guest-create',
        payload,
      );
      if (!created.clientSecret || !created.order?._id)
        throw new Error('Checkout did not return a payment.');
      let intentId = '';
      try {
        intentId = await presentPayment(sheet, created.clientSecret, country);
      } catch (payError) {
        const cancelled =
          payError instanceof Error &&
          payError.message === 'Payment cancelled.';
        if (!cancelled) {
          await updateOrderStatus(
            {
              orderId: created.order._id,
              status: 'OrderPlaced',
              paymentStatus: 'Failed',
              paymentConfirmed: false,
              ...(created.guestAccessToken
                ? { guestToken: created.guestAccessToken }
                : {}),
            },
            created.guestAccessToken,
          );
        }
        throw payError;
      }
      paidOrder.current = {
        orderId: created.order._id,
        paymentIntentId: intentId,
        guestToken: created.guestAccessToken,
      };
      setNeedsConfirmation(true);
      await finishPaidOrder();
    } catch (reason) {
      setError(
        paidOrder.current
          ? 'Your payment was submitted, but order confirmation has not finished. Tap Confirm order to check it without paying again.'
          : errorMessage(reason, 'Checkout could not be completed.'),
      );
    } finally {
      paymentLock.current = false;
      setBusy(false);
    }
  };

  if (done)
    return (
      <Screen>
        <View style={styles.pad}>
          <Empty
            title="Thank you for making a difference"
            body={done}
            action="Keep exploring"
            onAction={() => navigation.navigate('Shop')}
          />
          {user ? (
            <Button
              label="View your orders"
              tone="ghost"
              onPress={() => navigation.navigate('Account')}
            />
          ) : null}
        </View>
      </Screen>
    );
  if (!lines.length)
    return (
      <Screen>
        <Empty
          title="Your basket is empty"
          body="Add an item before checking out."
          action="Shop for good"
          onAction={() => navigation.navigate('Shop')}
        />
      </Screen>
    );

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Secure checkout</Text>
        <View style={styles.summary}>
          {lines.map(line => (
            <Text key={productId(line.product)} style={styles.meta}>
              {line.quantity} × {line.product.name} ·{' '}
              {money(Number(line.product.price) * line.quantity, country)}
            </Text>
          ))}
        </View>
        <Image source={{ uri: SITE.donation }} style={styles.hero} />
        <Text style={styles.meta}>
          Ships to the United States, Canada, and the United Kingdom.
        </Text>
        {error ? <Notice text={error} /> : null}
        {done ? <Notice text={done} tone="ok" /> : null}
        <Field label="Full name" value={name} onChangeText={setName} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
        />
        <Field label="Address" value={address} onChangeText={setAddress} />
        <Field label="City" value={city} onChangeText={setCity} />
        <Field label="Postcode" value={postcode} onChangeText={setPostcode} />
        <Text style={styles.meta}>Country</Text>
        <View style={styles.countries}>
          {COUNTRIES.map(item => (
            <Pressable
              key={item}
              onPress={() => setCountry(item)}
              style={[styles.country, country === item && styles.countryOn]}
            >
              <Text
                style={
                  country === item ? styles.countryTextOn : styles.countryText
                }
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.meta}>
          Pay with a card, Apple Pay on iPhone, or Google Pay on Android.
        </Text>
        <Text style={styles.total}>Pay {money(total, country)}</Text>
        <Button
          label={needsConfirmation ? 'Confirm order' : 'Pay now'}
          onPress={pay}
          loading={busy}
        />
        {done ? (
          <View style={styles.gap}>
            <Button
              label="Back to shop"
              tone="ghost"
              onPress={() => navigation.navigate('Shop')}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    marginVertical: 12,
  },
  pad: { padding: space.screen },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 8,
  },
  line: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  hero: { width: '100%', height: 140, borderRadius: 16, marginVertical: 12 },
  flex: { flex: 1 },
  name: { fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted, marginTop: 2, marginBottom: 8 },
  price: { fontWeight: '700', color: colors.ink },
  qty: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  qtyBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: { fontWeight: '700' },
  remove: { color: colors.danger, marginLeft: 8 },
  total: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
    marginVertical: 12,
  },
  countries: { gap: 8, marginBottom: 12 },
  country: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  countryOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  countryText: { color: colors.body },
  countryTextOn: { color: colors.primary, fontWeight: '700' },
  gap: { marginTop: 10 },
});
