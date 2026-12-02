import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { usePaymentSheet } from '@stripe/stripe-react-native';
import {
  BottomBar,
  Button,
  Card,
  Chip,
  Empty,
  Field,
  KeyValue,
  Notice,
  QtyStepper,
  Screen,
  StepIndicator,
  Txt,
} from '../components/ui';
import { colors, fonts, radius, space, type } from '../theme';
import { COUNTRIES } from '../content/site';
import { calculateProfitSplit, money } from '../lib/money';
import { isPaymentConfigured, presentPayment } from '../lib/pay';
import { changeQty, useAppDispatch, useAppSelector } from '../store';
import { createOrder, removeServerCart, saveLocalCart, updateOrderStatus, updateServerQty } from '../services/commerce';
import { api, errorMessage } from '../services/api';
import { SITE } from '../lib/images';
import { charityName, productId, productImage } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Row = Record<string, any>;

function useBasketTotals() {
  const lines = useAppSelector(state => state.cart.lines);
  const total = lines.reduce((sum, line) => sum + Number(line.product.price || 0) * line.quantity, 0);
  const charity = lines.reduce((sum, line) => sum + calculateProfitSplit(Number(line.product.price || 0) * line.quantity, line.product.sellerSharePercent || 0).charityProfit, 0);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  return { lines, total, charity, count };
}

/* ------------------------------------------------------------------ */
/* Basket                                                              */
/* ------------------------------------------------------------------ */

export function CartScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Cart'>) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const { lines, total, charity, count } = useBasketTotals();
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);

  const update = async (id: string, delta: number) => {
    if (updating) return;
    const line = lines.find(item => productId(item.product) === id);
    if (!line) return;
    const nextQuantity = line.quantity + delta;
    if (typeof line.product.stockRemaining === 'number' && nextQuantity > line.product.stockRemaining) {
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
      const next = lines.map(item => (productId(item.product) === id ? { ...item, quantity: nextQuantity } : item)).filter(item => item.quantity > 0);
      await saveLocalCart(next);
      dispatch(changeQty({ id, delta }));
    } catch (reason) {
      setError(errorMessage(reason, 'Your basket could not be updated.'));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Screen
      title={count ? `Basket (${count})` : 'Basket'}
      footer={
        lines.length ? (
          <BottomBar>
            <View style={styles.barRow}>
              <View>
                <Txt variant="caption">Items total</Txt>
                <Text style={styles.barTotal}>{money(total)}</Text>
              </View>
              <Button label="Checkout" iconRight="arrow-right" onPress={() => navigation.navigate('Checkout')} style={styles.flex} />
            </View>
          </BottomBar>
        ) : null
      }
    >
      <View style={styles.pad}>
        {error ? <Notice text={error} /> : null}
        {lines.length === 0 ? (
          <Empty
            icon="shopping-outline"
            title="Your next good find awaits"
            body="Shop pre-loved finds. Every listing shows the charity share."
            action="Explore the shop"
            onAction={() => navigation.navigate('Shop')}
            secondary="Browse charities"
            onSecondary={() => navigation.navigate('CharityList')}
          />
        ) : (
          <>
            <Card tone="soft" style={styles.impact}>
              <View style={styles.impactIcon}>
                <Icon name="hand-heart" size={22} color={colors.white} />
              </View>
              <View style={styles.flex}>
                <Txt variant="h3">{money(charity)} goes to charity</Txt>
                <Txt variant="small">From this basket, once your order is confirmed.</Txt>
              </View>
            </Card>
            {lines.map(line => {
              const id = productId(line.product);
              return (
                <View key={id} style={styles.line}>
                  <Image source={{ uri: productImage(line.product) || SITE.productPlaceholder }} style={styles.thumb} />
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={styles.lineCharity}>
                      {charityName(line.product)}
                    </Text>
                    <Text numberOfLines={2} style={styles.lineName}>
                      {line.product.name}
                    </Text>
                    <Text style={styles.linePrice}>{money(line.product.price)}</Text>
                    <View style={styles.lineActions}>
                      <QtyStepper value={line.quantity} label={String(line.product.name)} disabled={updating} onChange={delta => update(id, delta)} min={1} />
                      <Button label="Remove" tone="link" size="sm" accessibilityLabel={`Remove ${line.product.name}`} disabled={updating} onPress={() => update(id, -line.quantity)} />
                    </View>
                  </View>
                </View>
              );
            })}
            <Card style={styles.summary}>
              <KeyValue label="Items" value={money(total)} />
              <KeyValue label="Delivery" value="Arranged by seller" />
              <KeyValue label="Total" value={money(total)} strong last />
            </Card>
            <View style={styles.trust}>
              <Icon name="lock-outline" size={16} color={colors.muted} />
              <Txt variant="caption">Secure payment with Stripe · Tax follows your country</Txt>
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Checkout                                                            */
/* ------------------------------------------------------------------ */

export function CheckoutScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Checkout'>) {
  const sheet = usePaymentSheet();
  const user = useAppSelector(state => state.session.user);
  const { lines, total, charity } = useBasketTotals();
  const dispatch = useAppDispatch();
  const paymentLock = useRef(false);
  const paidOrder = useRef<{ orderId: string; paymentIntentId: string; guestToken?: string } | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postcode, setPostcode] = useState('');
  const [country, setCountry] = useState('United States');
  const [saved, setSaved] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<{ total: number; charity: number; count: number; orderId: string } | null>(null);

  // Saved addresses from the profile, like the website checkout. Optional.
  useEffect(() => {
    if (!user) return;
    const base = user.role === 'CHARITY' ? '/charity' : '/users';
    let live = true;
    Promise.resolve()
      .then(() => api.get(base + '/profile'))
      .then(response => {
        const list = (response?.data?.user?.addresses || []) as Row[];
        if (live && Array.isArray(list)) setSaved(list);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [user]);

  const applyAddress = (item: Row) => {
    setAddress(String(item.street || item.address || item.addressLine1 || ''));
    setCity(String(item.city || ''));
    setState(String(item.state || item.region || ''));
    setPostcode(String(item.postalCode || item.postcode || item.zip || ''));
    if (COUNTRIES.includes(item.country)) setCountry(item.country);
  };

  const finishPaidOrder = async () => {
    const payment = paidOrder.current;
    if (!payment) return;
    await updateOrderStatus({ ...payment, status: 'OrderConfirmed', paymentStatus: 'Paid', paymentConfirmed: true }, payment.guestToken);
    // Confirmation must not become a second payment if local storage fails.
    setConfirmed({ total, charity, count: lines.reduce((sum, line) => sum + line.quantity, 0), orderId: payment.orderId });
    setDone('Payment received. Your order is confirmed.');
    setNeedsConfirmation(false);
    dispatch({ type: 'cart/setLines', payload: [] });
    await saveLocalCart([]).catch(() => undefined);
  };

  const pay = async () => {
    if (!lines.length || paymentLock.current || done) return;
    if (!name.trim() || !address.trim() || !city.trim() || !postcode.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Add the name, email, and shipping address.');
      return;
    }
    if (!isPaymentConfigured()) {
      setError('Payments are temporarily unavailable. Your basket is saved; please try again later.');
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
      const shippingAddress = { name, address, city, state, country, postcode, email: email || user?.email || '' };
      const payload = {
        ...(user ? { buyerId: user.id } : { guestEmail: email.trim(), guestName: name.trim() }),
        products: lines.map(line => ({ productId: productId(line.product), name: line.product.name, price: line.product.price, quantity: line.quantity })),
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
          billingAddress: { name, address, city, state, country, postCode: postcode },
        },
      };
      const created = await createOrder(user ? '/order/create' : '/order/guest-create', payload);
      if (!created.clientSecret || !created.order?._id) throw new Error('Checkout did not return a payment.');
      let intentId = '';
      try {
        intentId = await presentPayment(sheet, created.clientSecret, country);
      } catch (payError) {
        const cancelled = payError instanceof Error && payError.message === 'Payment cancelled.';
        if (!cancelled) {
          await updateOrderStatus(
            {
              orderId: created.order._id,
              status: 'OrderPlaced',
              paymentStatus: 'Failed',
              paymentConfirmed: false,
              ...(created.guestAccessToken ? { guestToken: created.guestAccessToken } : {}),
            },
            created.guestAccessToken,
          );
        }
        throw payError;
      }
      paidOrder.current = { orderId: created.order._id, paymentIntentId: intentId, guestToken: created.guestAccessToken };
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
      <Screen header="none" background={colors.white}>
        <View style={styles.success}>
          <View style={styles.successHalo}>
            <View style={styles.successIcon}>
              <Icon name="check" size={44} color={colors.white} />
            </View>
          </View>
          <Txt variant="eyebrow" center>
            Order confirmed
          </Txt>
          <Txt variant="display" center style={styles.successTitle}>
            Thank you for making a difference
          </Txt>
          <Txt variant="body" center>
            {done}
          </Txt>
          {confirmed ? (
            <Card style={styles.receipt}>
              <KeyValue label="Order" value={`#${confirmed.orderId.slice(-8).toUpperCase()}`} />
              <KeyValue label="Items" value={String(confirmed.count)} />
              <KeyValue label="Paid" value={money(confirmed.total, country)} />
              <KeyValue label="To charity" value={money(confirmed.charity, country)} strong last />
            </Card>
          ) : null}
          <Card tone="soft" style={styles.next}>
            <Txt variant="h3">What happens next</Txt>
            {[
              ['email-check-outline', `A receipt is on its way to ${email || 'your email'}.`],
              ['truck-delivery-outline', 'The seller ships your item and adds tracking.'],
              ['hand-heart-outline', 'The charity share is released once it arrives.'],
            ].map(([icon, text]) => (
              <View key={icon} style={styles.nextRow}>
                <Icon name={icon} size={20} color={colors.primary} />
                <Txt variant="small" style={styles.flex}>
                  {text}
                </Txt>
              </View>
            ))}
          </Card>
          {user ? <Button label="Track your order" icon="package-variant" onPress={() => navigation.navigate('AccountSection', { section: 'bought', title: 'Purchases' })} /> : null}
          <Button label="Keep exploring" tone="ghost" onPress={() => navigation.navigate('Shop')} />
          {!user ? <Button label="Create an account to track it" tone="link" onPress={() => navigation.navigate('Register')} /> : null}
        </View>
      </Screen>
    );
  if (!lines.length)
    return (
      <Screen title="Checkout">
        <Empty icon="shopping-outline" title="Your basket is empty" body="Add an item before checking out." action="Shop for good" onAction={() => navigation.navigate('Shop')} />
      </Screen>
    );

  return (
    <Screen
      title="Secure checkout"
      right={<Icon name="lock" size={20} color={colors.ok} style={styles.lock} />}
      footer={
        <BottomBar>
          <View style={styles.barRow}>
            <View>
              <Txt variant="caption">Total</Txt>
              <Text style={styles.barTotal}>{money(total, country)}</Text>
            </View>
            <Button label={needsConfirmation ? 'Confirm order' : 'Pay now'} icon={needsConfirmation ? 'check' : 'lock-outline'} onPress={pay} loading={busy} style={styles.flex} />
          </View>
        </BottomBar>
      }
    >
      <View style={styles.pad}>
        <StepIndicator steps={['Basket', 'Details', 'Payment']} current={needsConfirmation ? 2 : 1} />
        <Card style={styles.orderCard}>
          {lines.map(line => (
            <View key={productId(line.product)} style={styles.orderLine}>
              <Image source={{ uri: productImage(line.product) || SITE.productPlaceholder }} style={styles.orderThumb} />
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.lineName}>
                  {line.product.name}
                </Text>
                <Txt variant="caption">Qty {line.quantity}</Txt>
              </View>
              <Text style={styles.linePrice}>{money(Number(line.product.price) * line.quantity, country)}</Text>
            </View>
          ))}
          <View style={styles.giveRow}>
            <Icon name="hand-heart" size={16} color={colors.ok} />
            <Text style={styles.giveText}>{money(charity, country)} of this order goes to charity</Text>
          </View>
        </Card>
        {error ? <Notice text={error} /> : null}

        <Txt variant="h2" style={styles.sectionTitle}>
          Contact
        </Txt>
        <Field label="Full name" icon="account-outline" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        <Field label="Email" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />

        <Txt variant="h2" style={styles.sectionTitle}>
          Shipping address
        </Txt>
        {saved.length ? (
          <View style={styles.savedRow}>
            {saved.slice(0, 4).map((item, index) => (
              <Chip key={String(item._id || index)} icon="map-marker-outline" label={String(item.label || item.city || `Address ${index + 1}`)} onPress={() => applyAddress(item)} />
            ))}
          </View>
        ) : null}
        <Field label="Address" icon="home-outline" value={address} onChangeText={setAddress} autoComplete="street-address" textContentType="fullStreetAddress" />
        <View style={styles.twoCol}>
          <View style={styles.flex}>
            <Field label="City" value={city} onChangeText={setCity} textContentType="addressCity" />
          </View>
          <View style={styles.flex}>
            <Field label="State" value={state} onChangeText={setState} textContentType="addressState" />
          </View>
        </View>
        <Field label="ZIP / Postcode" value={postcode} onChangeText={setPostcode} autoCapitalize="characters" textContentType="postalCode" />
        <Txt variant="label">Country</Txt>
        <View style={styles.savedRow}>
          {COUNTRIES.map(item => (
            <Chip key={item} label={item} active={country === item} onPress={() => setCountry(item)} />
          ))}
        </View>

        <Card style={styles.summary}>
          <KeyValue label="Items" value={money(total, country)} />
          <KeyValue label="Delivery" value="Arranged by seller" />
          <KeyValue label="Total" value={money(total, country)} strong last />
        </Card>
        <View style={styles.payMethods}>
          {['credit-card-outline', 'apple', 'google'].map(icon => (
            <View key={icon} style={styles.payIcon}>
              <Icon name={icon} size={20} color={colors.ink} />
            </View>
          ))}
          <Txt variant="caption" style={styles.flex}>
            Card, Apple Pay on iPhone or Google Pay on Android. Ships to the US, Canada and the UK.
          </Txt>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen, paddingTop: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  barTotal: { fontFamily: fonts.semibold, fontSize: 20, color: colors.ink },
  impact: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  impactIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  thumb: { width: 96, height: 116, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  lineCharity: { ...type.caption, color: colors.primary },
  lineName: { ...type.bodyStrong, marginTop: 2 },
  linePrice: { ...type.price, marginTop: 4 },
  lineActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  summary: { marginTop: 20 },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  lock: { marginRight: 12 },
  orderCard: { marginTop: 20, marginBottom: 16, gap: 12 },
  orderLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orderThumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.primarySoft },
  giveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  giveText: { ...type.smallStrong, color: colors.ok },
  sectionTitle: { marginTop: 12, marginBottom: 14 },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16, marginTop: 8 },
  twoCol: { flexDirection: 'row', gap: 12 },
  payMethods: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 },
  payIcon: { width: 38, height: 28, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  success: { flex: 1, paddingHorizontal: space.screen, paddingTop: 72, gap: 12 },
  successHalo: { alignSelf: 'center', width: 132, height: 132, borderRadius: 66, backgroundColor: colors.okBg, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  successIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.ok, alignItems: 'center', justifyContent: 'center' },
  successTitle: { marginBottom: 4 },
  receipt: { marginTop: 12 },
  next: { gap: 12, marginBottom: 8 },
  nextRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
});
