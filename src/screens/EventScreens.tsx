import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { usePaymentSheet } from '@stripe/stripe-react-native';
import {
  BottomBar,
  Button,
  Card,
  Chip,
  ChipRow,
  Empty,
  Field,
  IconButton,
  KeyValue,
  ListSkeleton,
  Notice,
  ProgressBar,
  Screen,
  Skeleton,
  StatusPill,
  StepIndicator,
  Txt,
} from '../components/ui';
import { EventCard, eventDate, eventKind } from '../components/cards';
import { ResourceState } from '../components/ResourceState';
import { useResource } from '../hooks/useResource';
import { fetchDonationReceipt, fetchEvent, fetchEvents } from '../services/catalog';
import { confirmDonation, createDonation } from '../services/commerce';
import { api, errorMessage } from '../services/api';
import { isPaymentConfigured, presentPayment } from '../lib/pay';
import { money } from '../lib/money';
import { SITE } from '../lib/images';
import { useAppSelector } from '../store';
import { colors, fonts, radius, space, type } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Row = Record<string, any>;
const loadEvents = () => fetchEvents();
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'Appeal', label: 'Appeals' },
  { id: 'Event', label: 'Events' },
  { id: 'Poll', label: 'Polls' },
  { id: 'Live', label: 'Live' },
];

/* ------------------------------------------------------------------ */
/* Events list                                                         */
/* ------------------------------------------------------------------ */

export function EventsScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Events'>) {
  const resource = useResource(loadEvents);
  const [filter, setFilter] = useState('all');
  const events = (resource.data || []) as Row[];
  const shown = filter === 'all' ? events : events.filter(event => eventKind(event).label === filter);
  const featured = events.find(event => event.eventType === 'donation' && event.status !== 'ended');
  return (
    <Screen refreshing={resource.loading && events.length > 0} onRefresh={resource.reload}>
      <View style={styles.head}>
        <Txt variant="eyebrow">Be part of something</Txt>
        <Txt variant="display">Appeals & events</Txt>
      </View>
      {featured ? (
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('EventDetail', { slug: String(featured.slug || featured._id) })} style={({ pressed }) => [styles.featured, pressed && styles.pressed]}>
          <Image source={{ uri: featured.coverImage || featured.image || SITE.eventHero }} style={StyleSheet.absoluteFill} />
          <View style={styles.featuredShade} />
          <View style={styles.featuredCopy}>
            <StatusPill label="Featured appeal" tone="dark" icon="star-four-points" />
            <Text style={styles.featuredTitle} numberOfLines={2}>
              {featured.title}
            </Text>
            {Number(featured.donationGoal) > 0 ? (
              <>
                <ProgressBar value={Number(featured.donationRaised || 0) / Number(featured.donationGoal)} tone="light" />
                <Text style={styles.featuredMeta}>
                  {money(featured.donationRaised || 0)} raised of {money(featured.donationGoal)}
                </Text>
              </>
            ) : null}
          </View>
        </Pressable>
      ) : null}
      <ChipRow style={styles.filters}>
        {FILTERS.map(item => (
          <Chip key={item.id} label={item.label} active={filter === item.id} onPress={() => setFilter(item.id)} />
        ))}
      </ChipRow>
      <View style={styles.pad}>
        <ResourceState {...resource} skeleton="list" empty={!shown.length} icon="calendar-heart" title="Nothing here yet" body="New appeals and community events appear here." />
        {shown.map(event => (
          <EventCard key={String(event._id || event.slug)} event={event} wide style={styles.mb14} />
        ))}
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Event detail                                                        */
/* ------------------------------------------------------------------ */

export function EventDetailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'EventDetail'>) {
  const resource = useResource(useCallback(() => fetchEvent(route.params.slug), [route.params.slug]));
  const [error, setError] = useState('');
  const [voted, setVoted] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const event = resource.data as Row | undefined;
  if (!event)
    return (
      <Screen title="Appeal">
        {resource.loading ? (
          <>
            <Skeleton style={styles.cover} />
            <ListSkeleton rows={3} />
          </>
        ) : (
          <ResourceState {...resource} />
        )}
      </Screen>
    );
  const kind = eventKind(event);
  const options = (event.pollOptions || []) as { text: string; votes: number }[];
  const totalVotes = options.reduce((sum, option) => sum + (Number(option.votes) || 0), 0);
  const raised = Number(event.donationRaised || 0);
  const goal = Number(event.donationGoal || 0);
  const ended = event.status === 'ended';
  const donation = event.eventType === 'donation';
  const date = eventDate(event);
  const share = () => Share.share({ message: `${event.title} · https://www.angelpage.shop/events/${event.slug || ''}` }).catch(() => undefined);
  const vote = async (index: number) => {
    setBusy(true);
    setError('');
    try {
      await api.post(`/events/${event._id}/poll/vote`, { optionIndex: index });
      setVoted(index);
      resource.reload();
    } catch (reason) {
      setError(errorMessage(reason, 'Your vote was not recorded.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      title=""
      refreshing={resource.loading}
      onRefresh={resource.reload}
      right={<IconButton icon="share-variant-outline" label="Share" tone="soft" onPress={share} />}
      footer={
        donation ? (
          <BottomBar>
            <Button label={ended ? 'Appeal ended' : 'Donate now'} icon="hand-heart" disabled={ended} onPress={() => navigation.navigate('Donate', { slug: route.params.slug })} />
          </BottomBar>
        ) : event.liveStreamUrl ? (
          <BottomBar>
            <Button label="Join live session" icon="access-point" onPress={() => Linking.openURL(String(event.liveStreamUrl)).catch(reason => setError(errorMessage(reason, 'This session could not be opened.')))} />
          </BottomBar>
        ) : null
      }
    >
      <View style={styles.pad}>
        <Image source={{ uri: String(event.coverImage || event.image || SITE.eventHero) }} style={styles.cover} />
        <View style={styles.tags}>
          <StatusPill label={kind.label} tone="brand" icon={kind.icon} />
          {ended ? <StatusPill label="Ended" tone="neutral" /> : null}
        </View>
        <Txt variant="h1" style={styles.mt8}>
          {String(event.title || 'Event')}
        </Txt>
        {event.charity?.charityName || event.charityName ? (
          <Pressable onPress={() => event.charity?._id && navigation.navigate('CharityDetail', { charityId: String(event.charity._id) })} style={styles.by}>
            <Icon name="hand-heart" size={15} color={colors.primary} />
            <Text style={styles.byText}>{event.charity?.charityName || event.charityName}</Text>
          </Pressable>
        ) : null}
        {error ? <Notice text={error} style={styles.mt12} /> : null}

        {donation ? (
          <Card style={styles.mt16}>
            <View style={styles.raisedRow}>
              <Text style={styles.raised}>{money(raised)}</Text>
              {goal > 0 ? <Txt variant="small">raised of {money(goal)}</Txt> : <Txt variant="small">raised so far</Txt>}
            </View>
            {goal > 0 ? (
              <>
                <ProgressBar value={raised / goal} height={10} />
                <Txt variant="caption" style={styles.mt8}>
                  {Math.round((raised / goal) * 100)}% funded
                  {event.donationCount ? ` · ${event.donationCount} donors` : ''}
                </Txt>
              </>
            ) : null}
          </Card>
        ) : null}

        {date || event.location ? (
          <Card style={styles.mt16}>
            {date ? (
              <View style={styles.info}>
                <View style={styles.infoIcon}>
                  <Icon name="calendar-blank-outline" size={20} color={colors.primary} />
                </View>
                <View style={styles.flex}>
                  <Txt variant="h3">{date}</Txt>
                  {event.startAt ? <Txt variant="caption">{new Date(String(event.startAt)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Txt> : null}
                </View>
              </View>
            ) : null}
            {event.location ? (
              <View style={[styles.info, date ? styles.mt12 : null]}>
                <View style={styles.infoIcon}>
                  <Icon name="map-marker-outline" size={20} color={colors.primary} />
                </View>
                <Txt variant="h3" style={styles.flex}>
                  {String(event.location)}
                </Txt>
              </View>
            ) : null}
          </Card>
        ) : null}

        <Txt variant="body" style={styles.mt16}>
          {String(event.description || event.excerpt || event.summary || '')}
        </Txt>

        {event.pollQuestion && options.length ? (
          <Card style={styles.mt16}>
            <Txt variant="eyebrow">Community poll</Txt>
            <Txt variant="h2" style={styles.mt8}>
              {String(event.pollQuestion)}
            </Txt>
            {options.map((option, index) => {
              const pct = totalVotes ? Math.round(((Number(option.votes) || 0) / totalVotes) * 100) : 0;
              const showResults = voted !== null || ended;
              return (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityLabel={`${option.text}, ${option.votes || 0} votes`}
                  disabled={busy || voted !== null || ended}
                  onPress={() => vote(index)}
                  style={[styles.pollOption, voted === index && styles.pollOn]}
                >
                  {showResults ? <View style={[styles.pollFill, { width: `${pct}%` }]} /> : null}
                  <Text style={styles.pollText}>{option.text}</Text>
                  {showResults ? <Text style={styles.pollPct}>{pct}%</Text> : <Icon name="circle-outline" size={20} color={colors.faint} />}
                </Pressable>
              );
            })}
            <Txt variant="caption" style={styles.mt8}>
              {totalVotes} vote{totalVotes === 1 ? '' : 's'}
            </Txt>
            {voted !== null ? <Notice tone="ok" text="Thank you. Your vote has been recorded." style={styles.mt12} /> : null}
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Donate: amount → details → pay                                      */
/* ------------------------------------------------------------------ */

const AMOUNTS = [10, 20, 50, 100];

export function DonateScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'Donate'>) {
  const sheet = usePaymentSheet();
  const user = useAppSelector(state => state.session.user);
  const [event, setEvent] = useState<Row | null>(null);
  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState(String(route.params.amount || 20));
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [anonymous, setAnonymous] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    fetchEvent(route.params.slug)
      .then(item => live && setEvent(item as Row))
      .catch(reason => live && setError(errorMessage(reason, 'This appeal could not be opened.')));
    return () => {
      live = false;
    };
  }, [route.params.slug]);
  const value = Number(amount);
  const validAmount = Number.isFinite(value) && value > 0;

  const next = () => {
    setError('');
    if (step === 0 && !validAmount) {
      setError('Choose or enter an amount.');
      return;
    }
    if (step === 1 && (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      setError('Add your name and a valid email for the receipt.');
      return;
    }
    setStep(step + 1);
  };

  const pay = async () => {
    if (!event?._id || busy) return;
    if (!validAmount || !name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid amount, your name and email address.');
      return;
    }
    if (!isPaymentConfigured()) {
      setError('Donations are temporarily unavailable. Please try again later.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const fundId = event.funds?.[0]?._id || event.fundId;
      const created = await createDonation(String(event._id), {
        amount: value,
        donorName: name.trim(),
        donorEmail: email.trim(),
        donorUserId: user?.id,
        isAnonymous: anonymous,
        ...(fundId ? { fundId } : {}),
      });
      if (!created.clientSecret || !created.donation?._id) throw new Error('Donation could not start.');
      const intentId = await presentPayment(sheet, created.clientSecret);
      await confirmDonation(created.donation._id, intentId);
      navigation.replace('DonationSuccess', { slug: route.params.slug, donationId: created.donation._id, amount: value, title: String(event.title || '') });
    } catch (reason) {
      setError(errorMessage(reason, 'The donation was not completed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="Donate"
      footer={
        <BottomBar>
          <View style={styles.footer}>
            {step > 0 ? <Button label="Back" tone="ghost" onPress={() => setStep(step - 1)} style={styles.backBtn} /> : null}
            {step < 2 ? (
              <Button label="Continue" iconRight="arrow-right" onPress={next} disabled={!event} style={styles.flex} />
            ) : (
              <Button label={`Donate ${validAmount ? money(value) : ''}`} icon="lock-outline" loading={busy} disabled={!event} onPress={pay} style={styles.flex} />
            )}
          </View>
        </BottomBar>
      }
    >
      <View style={styles.pad}>
        <StepIndicator steps={['Amount', 'Details', 'Review']} current={step} onStep={setStep} />
        {event ? (
          <View style={styles.donateHead}>
            <Image source={{ uri: event.coverImage || SITE.donation }} style={styles.donateThumb} />
            <View style={styles.flex}>
              <Txt variant="caption">You're supporting</Txt>
              <Txt variant="h3" numberOfLines={2}>
                {String(event.title || '')}
              </Txt>
            </View>
          </View>
        ) : (
          <Skeleton style={styles.donateSkeleton} />
        )}
        {error ? <Notice text={error} /> : null}

        {step === 0 ? (
          <>
            <Txt variant="h2">How much would you like to give?</Txt>
            <View style={styles.amounts}>
              {AMOUNTS.map(item => (
                <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: value === item }} onPress={() => setAmount(String(item))} style={[styles.amount, value === item && styles.amountOn]}>
                  <Text style={[styles.amountText, value === item && styles.amountTextOn]}>{money(item)}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Or enter an amount (USD)" icon="currency-usd" value={amount} onChangeText={text => setAmount(text.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Txt variant="h2" style={styles.mb14}>
              Your details
            </Txt>
            <Field label="Name" icon="account-outline" value={name} onChangeText={setName} autoComplete="name" />
            <Field label="Email for your receipt" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: anonymous }} onPress={() => setAnonymous(!anonymous)} style={styles.check}>
              <Icon name={anonymous ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={anonymous ? colors.primary : colors.faint} />
              <View style={styles.flex}>
                <Txt variant="bodyStrong">Give anonymously</Txt>
                <Txt variant="caption">Your name won't be shown publicly.</Txt>
              </View>
            </Pressable>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Txt variant="h2" style={styles.mb14}>
              Review your gift
            </Txt>
            <Card>
              <KeyValue label="Donation" value={money(value)} strong />
              <KeyValue label="Name" value={anonymous ? `${name} (anonymous)` : name} />
              <KeyValue label="Receipt to" value={email} last />
            </Card>
            <View style={styles.secure}>
              <Icon name="shield-lock-outline" size={18} color={colors.ok} />
              <Txt variant="caption" style={styles.flex}>
                Secure payment with Stripe. Card, Apple Pay or Google Pay.
              </Txt>
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Donation confirmed                                                  */
/* ------------------------------------------------------------------ */

export function DonationSuccessScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'DonationSuccess'>) {
  const { donationId, amount, title, slug } = route.params;
  const [receipt, setReceipt] = useState<Row | null>(null);
  useEffect(() => {
    if (!donationId) return;
    fetchDonationReceipt(donationId)
      .then(setReceipt)
      .catch(() => undefined);
  }, [donationId]);
  const total = useMemo(() => Number(receipt?.amount ?? amount ?? 0), [receipt, amount]);
  return (
    <Screen header="none" background={colors.white}>
      <View style={styles.success}>
        <View style={styles.successHalo}>
          <View style={styles.successIcon}>
            <Icon name="hand-heart" size={42} color={colors.white} />
          </View>
        </View>
        <Txt variant="eyebrow" center>
          Donation received
        </Txt>
        <Txt variant="display" center>
          Thank you for your kindness
        </Txt>
        <Txt variant="body" center>
          Your gift of {money(total)} {title ? `to ${title}` : ''} is on its way. A receipt has been emailed to you.
        </Txt>
        <Card style={styles.receipt}>
          <KeyValue label="Amount" value={money(total)} strong />
          {receipt?.receiptNumber || donationId ? <KeyValue label="Receipt" value={String(receipt?.receiptNumber || `#${String(donationId).slice(-8).toUpperCase()}`)} /> : null}
          {receipt?.charityName ? <KeyValue label="Charity" value={String(receipt.charityName)} /> : null}
          <KeyValue label="Date" value={new Date(receipt?.date || receipt?.createdAt || Date.now()).toLocaleDateString()} last />
        </Card>
        <Button label="Share this appeal" icon="share-variant-outline" tone="ghost" onPress={() => Share.share({ message: `I just gave to ${title || 'a cause'} on Angelpage · https://www.angelpage.shop/events/${slug || ''}` }).catch(() => undefined)} />
        <Button label="Back to appeals" onPress={() => navigation.navigate('Events')} />
        <Button label="Go home" tone="link" onPress={() => navigation.navigate('Home')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen },
  head: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 16 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mb14: { marginBottom: 14 },
  featured: { marginHorizontal: space.screen, height: 240, borderRadius: radius.xl, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.primaryDark },
  featuredShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(36,3,58,0.5)' },
  featuredCopy: { padding: 20, gap: 10 },
  featuredTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.white },
  featuredMeta: { fontFamily: fonts.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.85)' },
  filters: { paddingVertical: 16 },
  cover: { width: '100%', height: 220, borderRadius: radius.xl, backgroundColor: colors.primarySoft },
  tags: { flexDirection: 'row', gap: 8, marginTop: 16 },
  by: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  byText: { ...type.smallStrong, color: colors.primary },
  raisedRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 12 },
  raised: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  pollOption: { marginTop: 10, minHeight: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, overflow: 'hidden' },
  pollOn: { borderColor: colors.primary },
  pollFill: { ...StyleSheet.absoluteFillObject, right: undefined, backgroundColor: colors.primarySoft },
  pollText: { flex: 1, ...type.bodyStrong },
  pollPct: { ...type.smallStrong, color: colors.primary },
  footer: { flexDirection: 'row', gap: 10 },
  backBtn: { paddingHorizontal: 24 },
  donateHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 20, padding: 12, borderRadius: radius.lg, backgroundColor: colors.white },
  donateThumb: { width: 60, height: 60, borderRadius: 14, backgroundColor: colors.primarySoft },
  donateSkeleton: { height: 84, borderRadius: radius.lg, marginVertical: 20 },
  amounts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 18 },
  amount: { width: '48%', flexGrow: 1, height: 68, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  amountOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  amountText: { fontFamily: fonts.semibold, fontSize: 22, color: colors.ink },
  amountTextOn: { color: colors.white },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.white },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  success: { flex: 1, paddingHorizontal: space.screen, paddingTop: 72, gap: 12 },
  successHalo: { alignSelf: 'center', width: 132, height: 132, borderRadius: 66, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  successIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  receipt: { marginVertical: 12 },
});
