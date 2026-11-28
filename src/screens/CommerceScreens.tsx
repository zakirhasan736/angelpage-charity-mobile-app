import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { usePaymentSheet } from '@stripe/stripe-react-native';
import { STRIPE_PUBLISHABLE_KEY } from '@env';
import { Button, Empty, Field, Notice, Screen } from '../components/ui';
import { colors, space } from '../theme';
import { COUNTRIES } from '../content/site';
import { money } from '../lib/money';
import { presentPayment } from '../lib/pay';
import { changeQty, removeLine, useAppDispatch, useAppSelector } from '../store';
import { createOrder, removeServerCart, saveLocalCart, updateOrderStatus, updateServerQty } from '../services/commerce';
import { errorMessage } from '../services/api';
import { SITE } from '../lib/images';
import { charityName, productId, productImage } from '../types';
import type { RootStackParamList } from '../navigation/types';

export function CartScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Cart'>) {
  const dispatch = useAppDispatch();
  const lines = useAppSelector(state => state.cart.lines);
  const user = useAppSelector(state => state.session.user);
  const total = lines.reduce((sum, line) => sum + Number(line.product.price || 0) * line.quantity, 0);

  const update = async (id: string, delta: number) => {
    dispatch(changeQty({ id, delta }));
    const next = lines
      .map(line => productId(line.product) === id ? { ...line, quantity: line.quantity + delta } : line)
      .filter(line => line.quantity > 0);
    await saveLocalCart(next);
    if (user) {
      if (next.find(line => productId(line.product) === id)) await updateServerQty(user.id, id, delta).catch(() => undefined);
      else await removeServerCart(user.id, id).catch(() => undefined);
    }
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Basket</Text>
        {lines.length === 0 ? <Empty title="Your basket is empty" body="Shop pre-loved finds. Every listing shows the charity share." /> : lines.map(line => {
          const id = productId(line.product);
          return (
            <View key={id} style={styles.line}>
              {productImage(line.product) ? <Image source={{ uri: productImage(line.product) }} style={styles.thumb} /> : <Image source={{ uri: SITE.productPlaceholder }} style={styles.thumb} />}
              <View style={styles.flex}>
                <Text style={styles.name}>{line.product.name}</Text>
                <Text style={styles.meta}>{charityName(line.product)}</Text>
                <Text style={styles.price}>{money(line.product.price)}</Text>
                <View style={styles.qty}>
                  <Pressable onPress={() => update(id, -1)} style={styles.qtyBtn}><Text>-</Text></Pressable>
                  <Text style={styles.qtyText}>{line.quantity}</Text>
                  <Pressable onPress={() => update(id, 1)} style={styles.qtyBtn}><Text>+</Text></Pressable>
                  <Pressable onPress={async () => {
                    dispatch(removeLine(id));
                    await saveLocalCart(lines.filter(item => productId(item.product) !== id));
                    if (user) await removeServerCart(user.id, id).catch(() => undefined);
                  }}><Text style={styles.remove}>Remove</Text></Pressable>
                </View>
              </View>
            </View>
          );
        })}
        {lines.length ? (
          <>
            <Text style={styles.total}>Items {money(total)}</Text>
            <Text style={styles.meta}>Shipping is confirmed when you pay. Tax follows your country.</Text>
            <Button label="Checkout" onPress={() => navigation.navigate('Checkout')} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

export function CheckoutScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Checkout'>) {
  const sheet = usePaymentSheet();
  const user = useAppSelector(state => state.session.user);
  const lines = useAppSelector(state => state.cart.lines);
  const dispatch = useAppDispatch();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [country, setCountry] = useState('United States');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((sum, line) => sum + Number(line.product.price || 0) * line.quantity, 0);

  const pay = async () => {
    if (!lines.length) return;
    if (!name || !address || !city || !postcode || (!user && !email)) {
      setError('Add the name, email, and shipping address.');
      return;
    }
    if (!STRIPE_PUBLISHABLE_KEY) {
      setError('Add STRIPE_PUBLISHABLE_KEY to .env, then rebuild the app, before a card can be charged.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const shippingAddress = { name, address, city, country, postcode, email: email || user?.email || '' };
      const payload = {
        ...(user ? { buyerId: user.id } : { guestEmail: email.trim(), guestName: name.trim() }),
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
      const created = await createOrder(user ? '/order/create' : '/order/guest-create', payload);
      if (!created.clientSecret || !created.order?._id) throw new Error('Checkout did not return a payment.');
      let intentId = '';
      try {
        intentId = await presentPayment(sheet, created.clientSecret);
      } catch (payError) {
        const cancelled = payError instanceof Error && payError.message === 'Payment cancelled.';
        if (!cancelled) {
          await updateOrderStatus({
            orderId: created.order._id,
            status: 'OrderPlaced',
            paymentStatus: 'Failed',
            paymentConfirmed: false,
            ...(created.guestAccessToken ? { guestToken: created.guestAccessToken } : {}),
          }, created.guestAccessToken);
        }
        throw payError;
      }
      await updateOrderStatus({
        orderId: created.order._id,
        status: 'OrderConfirmed',
        paymentStatus: 'Paid',
        paymentConfirmed: true,
        paymentIntentId: intentId,
        ...(created.guestAccessToken ? { guestToken: created.guestAccessToken } : {}),
      }, created.guestAccessToken);
      dispatch({ type: 'cart/setLines', payload: [] });
      await saveLocalCart([]);
      setDone('Payment received. Your order is confirmed.');
    } catch (reason) {
      setError(errorMessage(reason, 'Checkout could not be completed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Secure checkout</Text>
        <Image source={{ uri: SITE.donation }} style={styles.hero} />
        <Text style={styles.meta}>Ships to the United States, Canada, and the United Kingdom.</Text>
        {error ? <Notice text={error} /> : null}
        {done ? <Notice text={done} tone="ok" /> : null}
        <Field label="Full name" value={name} onChangeText={setName} />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Field label="Address" value={address} onChangeText={setAddress} />
        <Field label="City" value={city} onChangeText={setCity} />
        <Field label="Postcode" value={postcode} onChangeText={setPostcode} />
        <Text style={styles.meta}>Country</Text>
        <View style={styles.countries}>
          {COUNTRIES.map(item => (
            <Pressable key={item} onPress={() => setCountry(item)} style={[styles.country, country === item && styles.countryOn]}>
              <Text style={country === item ? styles.countryTextOn : styles.countryText}>{item}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.meta}>Pay with a card, Apple Pay on iPhone, or Google Pay on Android.</Text>
        <Text style={styles.total}>Pay {money(total, country)}</Text>
        <Button label="Pay now" onPress={pay} loading={busy} />
        {done ? <View style={styles.gap}><Button label="Back to shop" tone="ghost" onPress={() => navigation.navigate('Shop')} /></View> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.screen },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  line: { flexDirection: 'row', gap: 12, marginBottom: 14, backgroundColor: colors.white, borderRadius: 16, padding: 10, borderWidth: 1, borderColor: colors.line },
  thumb: { width: 72, height: 72, borderRadius: 12, backgroundColor: colors.primarySoft },
  hero: { width: '100%', height: 140, borderRadius: 16, marginVertical: 12 },
  flex: { flex: 1 },
  name: { fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted, marginTop: 2, marginBottom: 8 },
  price: { fontWeight: '700', color: colors.ink },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  qtyBtn: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontWeight: '700' },
  remove: { color: colors.danger, marginLeft: 8 },
  total: { fontSize: 18, fontWeight: '700', color: colors.ink, marginVertical: 12 },
  countries: { gap: 8, marginBottom: 12 },
  country: { padding: 12, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  countryOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  countryText: { color: colors.body },
  countryTextOn: { color: colors.primary, fontWeight: '700' },
  gap: { marginTop: 10 },
});
