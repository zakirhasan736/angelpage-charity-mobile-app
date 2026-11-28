import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Empty, Field, Loading, Notice, PoweredBy, ProductCard, Screen } from '../components/ui';
import { CaptureActions, VoiceNoteButton } from '../components/CameraStudio';
import { colors, space } from '../theme';
import { deleteAccount, saveSession } from '../services/auth';
import { confirmDelivery, createShippingLabel, fetchAffiliate, fetchBought, fetchConversation, fetchConversations, fetchEarnings, fetchMyListings, fetchNotifications, fetchOverview, fetchProfile, fetchSold, markOrderShipped, openDispute, sendMessage, uploadGallery } from '../services/commerce';
import { errorMessage } from '../services/api';
import { joinConversation, leaveConversation, onRealtime } from '../services/realtime';
import { setUser, useAppDispatch, useAppSelector } from '../store';
import type { LocalFile, Product } from '../types';
import { displayName } from '../types';
import type { RootStackParamList } from '../navigation/types';

const USER_TABS = [
  { id: 'Overview', label: 'Analytics' },
  { id: 'Account', label: 'Account' },
  { id: 'Listings', label: 'Listings' },
  { id: 'Affiliate', label: 'Affiliate' },
  { id: 'Gallery', label: 'Gallery' },
  { id: 'Sold', label: 'Sold' },
  { id: 'Bought', label: 'Bought' },
  { id: 'Messages', label: 'Messages' },
  { id: 'Notifications', label: 'Notifications' },
  { id: 'Earnings', label: 'Earnings' },
];
const CHARITY_TABS = [
  { id: 'Overview', label: 'Analytics' },
  { id: 'Account', label: 'Account' },
  { id: 'Listings', label: 'Listings' },
  { id: 'Affiliate', label: 'Product sync' },
  { id: 'Gallery', label: 'Gallery' },
  { id: 'Sold', label: 'Sold' },
  { id: 'Payouts', label: 'Payouts' },
  { id: 'Community', label: 'Community' },
  { id: 'Messages', label: 'Messages' },
  { id: 'Notifications', label: 'Notifications' },
  { id: 'Team', label: 'Team' },
];

export function AccountScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Account'>) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const [tab, setTab] = useState('Overview');
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [affiliate, setAffiliate] = useState<{ connections: Record<string, unknown>[]; products: Record<string, unknown>[] } | null>(null);
  const [notes, setNotesList] = useState<Record<string, unknown>[]>([]);
  const [listings, setListings] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Record<string, unknown>[]>([]);
  const [earnings, setEarnings] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const charity = user?.role === 'CHARITY' || user?.role === 'CHARITY_STAFF';
  const tabs = charity ? CHARITY_TABS : USER_TABS;
  const admin = user?.role === 'ADMIN' || user?.role?.endsWith('_ADMIN');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError('');
    const task = tab === 'Overview'
      ? fetchOverview().then(setOverview)
      : tab === 'Account'
        ? fetchProfile().then(data => setProfile((data?.user || data) as Record<string, unknown>))
        : tab === 'Listings' || tab === 'Gallery'
          ? fetchMyListings().then(setListings)
          : tab === 'Sold'
            ? fetchSold(user.id).then(setOrders)
            : tab === 'Bought'
              ? fetchBought(user.id).then(setOrders)
              : tab === 'Earnings'
                ? fetchEarnings().then(setEarnings)
                : tab === 'Affiliate'
                  ? fetchAffiliate().then(setAffiliate)
                  : tab === 'Notifications'
                    ? fetchNotifications().then(items => setNotesList(items as Record<string, unknown>[]))
                    : Promise.resolve();
    task.catch(reason => setError(errorMessage(reason, 'This section could not load.'))).finally(() => setLoading(false));
  }, [tab, user]);

  if (!user) return <Screen><Empty title="Sign in" body="Your dashboard opens after you sign in." /></Screen>;

  const signOut = async () => {
    await saveSession(null);
    dispatch(setUser(null));
    navigation.navigate('Home');
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>{displayName(user)}</Text>
        <Text style={styles.meta}>{user.role.replace(/_/g, ' ')}</Text>
        {admin ? <Button label="Admin" onPress={() => navigation.navigate('Admin')} /> : null}
        <View style={styles.tabs}>
          {tabs.map(item => (
            <Pressable key={item.id} onPress={() => setTab(item.id)} style={[styles.tab, tab === item.id && styles.tabOn]}>
              <Text style={[styles.tabText, tab === item.id && styles.tabTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        {error ? <Notice text={error} /> : null}
        {loading ? <Loading /> : null}
        {tab === 'Overview' && overview ? <WeekStats data={overview} /> : null}
        {tab === 'Account' && profile ? (
          <View>
            <Text style={styles.body}>{String(profile.firstName || profile.name || displayName(user))}</Text>
            <Text style={styles.body}>{String(profile.email || user.email || '')}</Text>
            <Text style={styles.body}>{String(profile.role || user.role)}</Text>
          </View>
        ) : null}
        {tab === 'Affiliate' && affiliate ? (
          <View>
            <Text style={styles.body}>{affiliate.connections.length} partner connection{affiliate.connections.length === 1 ? '' : 's'} · {affiliate.products.length} partner listing{affiliate.products.length === 1 ? '' : 's'}</Text>
            {affiliate.connections.map(item => (
              <Text key={String(item._id || item.id)} style={styles.body}>{String(item.provider || item.name || 'Partner')}</Text>
            ))}
          </View>
        ) : null}
        {tab === 'Notifications' ? (
          notes.length ? notes.map(item => (
            <Text key={String(item._id)} style={styles.body}>{String(item.title || item.message || 'Notification')}</Text>
          )) : <Empty title="No notifications" body="Alerts from orders, messages and charities show up here." />
        ) : null}
        {tab === 'Community' ? <Button label="Open events" onPress={() => navigation.navigate('Events')} /> : null}
        {tab === 'Listings' ? (
          listings.length ? listings.map(product => <ProductCard key={String(product._id)} product={product} />) : <Empty title="No listings" body="Use the plus button to sell an item for a charity." />
        ) : null}
        {(tab === 'Sold' || tab === 'Bought') && !loading ? (
          orders.length ? orders.map(order => (
            <OrderCard
              key={String(order._id || order.orderId)}
              order={order}
              kind={tab === 'Sold' ? 'sold' : 'bought'}
              onError={setError}
            />
          )) : <Empty title={`No ${tab.toLowerCase()} orders`} body="Orders from the website and this app show up together." />
        ) : null}
        {tab === 'Earnings' && earnings ? <WeekStats data={earnings} /> : null}
        {tab === 'Messages' ? <Button label="Open messages" onPress={() => navigation.navigate('Messages')} /> : null}
        {tab === 'Gallery' ? <Button label="Record a reel" onPress={() => navigation.navigate('ReelComposer')} /> : null}
        {tab === 'Payouts' ? <Text style={styles.body}>Payouts and banking stay on the charity account. Connect Stripe from the website, then sales paid out there appear in Earnings.</Text> : null}
        {tab === 'Team' ? <Text style={styles.body}>Invite staff from the charity account on the website. Staff sign in here with the Charity role and the permissions you gave them.</Text> : null}
        <Pressable onPress={() => navigation.navigate('Notifications')}><Text style={styles.link}>Notifications</Text></Pressable>
        <Pressable onPress={signOut}><Text style={styles.link}>Sign out</Text></Pressable>
        <Pressable onPress={async () => {
          try {
            await deleteAccount();
            await signOut();
          } catch (reason) {
            setError(errorMessage(reason, 'The account was not deleted.'));
          }
        }}><Text style={styles.danger}>Delete account</Text></Pressable>
        <PoweredBy />
      </View>
    </Screen>
  );
}

function OrderCard({
  order,
  kind,
  onError,
}: {
  order: Record<string, unknown>;
  kind: 'sold' | 'bought';
  onError: (message: string) => void;
}) {
  const id = String(order._id || order.orderId || '');
  const status = String(order.status || 'Order');
  const [tracking, setTracking] = useState('');
  const [carrier, setCarrier] = useState('usps');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const label = order.label_download as { pdf?: string; href?: string } | string | undefined;
  const labelUrl = typeof label === 'string' ? label : label?.pdf || label?.href || '';

  const run = async (task: () => Promise<{ message?: string } | void>, fallback: string) => {
    setBusy(true);
    try {
      const result = await task();
      setDone(result?.message || 'Saved.');
    } catch (reason) {
      onError(errorMessage(reason, fallback));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{String(order.productName || order.orderNumber || status)}</Text>
      <Text style={styles.body}>{status}{order.trackingNumber ? ` · ${String(order.trackingNumber)}` : ''}</Text>
      {done ? <Notice text={done} tone="ok" /> : null}
      {kind === 'sold' && (status === 'OrderConfirmed' || status === 'LabelFailed') ? (
        <Button label="Create shipping label" loading={busy} onPress={() => run(async () => {
          const result = await createShippingLabel(id);
          const pdf = result.label_download?.pdf || result.order?.label_download?.pdf;
          if (pdf) await Linking.openURL(pdf);
          return result;
        }, 'The shipping label was not created.')} />
      ) : null}
      {kind === 'sold' && labelUrl ? <Button label="Open label" tone="ghost" onPress={() => Linking.openURL(labelUrl)} /> : null}
      {kind === 'sold' && (status === 'LabelCreated' || status === 'OrderConfirmed') ? (
        <>
          <Field label="Tracking number" value={tracking} onChangeText={setTracking} />
          <Field label="Carrier code" value={carrier} onChangeText={setCarrier} />
          <Button label="Confirm shipped" tone="dark" loading={busy} onPress={() => run(() => markOrderShipped(id, tracking, carrier), 'The order was not marked shipped.')} />
        </>
      ) : null}
      {kind === 'bought' && (status === 'ItemShipped' || status === 'InTransit' || status === 'OutForDelivery') ? (
        <Button label="I've received it" loading={busy} onPress={() => run(() => confirmDelivery(id), 'Delivery was not confirmed.')} />
      ) : null}
      {order.disputeStatus !== 'OPEN' && status !== 'OrderPlaced' ? (
        <>
          <Field label="Problem with this order" value={notes} onChangeText={setNotes} />
          <Button label="Open a dispute" tone="ghost" loading={busy} onPress={() => run(() => openDispute(id, notes), 'The dispute was not opened.')} />
        </>
      ) : null}
    </View>
  );
}

export function MessagesScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Messages'>) {
  const user = useAppSelector(state => state.session.user);
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    fetchConversations(user.id).then(setItems).catch(reason => setError(errorMessage(reason, 'Messages could not load.')));
  }, [user]);
  if (!user) return <Screen><Empty title="Sign in to message" body="Conversations with buyers and sellers live in your account." /></Screen>;
  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Messages</Text>
        {error ? <Notice text={error} /> : null}
        {items.length === 0 ? <Empty title="No conversations" body="Message a seller from a product page on the website, or reply here when one starts." /> : items.map(item => {
          const id = String(item.conversationId || item._id || '');
          const participants = (item.participants || []) as { participantId?: string; participantType?: string }[];
          const other = participants.find(person => String(person.participantId) !== user.id);
          const snapshot = item.productSnapshot as { name?: string } | undefined;
          const person = item.otherParticipant as { firstName?: string; charityName?: string } | undefined;
          const title = snapshot?.name || person?.charityName || person?.firstName || 'Conversation';
          return (
            <Pressable key={id} style={styles.card} onPress={() => navigation.navigate('Chat', {
              conversationId: id,
              title,
              recipientId: String(other?.participantId || ''),
              recipientType: String(other?.participantType || 'USER'),
            })}>
              <Text style={styles.cardTitle}>{title}</Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

export function ChatScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Chat'>) {
  const user = useAppSelector(state => state.session.user);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState<string[]>([]);

  useEffect(() => {
    const id = route.params.conversationId;
    joinConversation(id);
    fetchConversation(id)
      .then(data => {
        const lines = (data.messages || []).map(message => String(message.content || '')).filter(Boolean);
        setSent(lines);
      })
      .catch(reason => setError(errorMessage(reason, 'This conversation could not be opened.')));
    const stop = onRealtime('new-message', payload => {
      if (String(payload.conversationId || '') !== id) return;
      const message = payload.message as { content?: string; sender?: string } | undefined;
      const content = String(message?.content || '');
      if (!content || String(message?.sender || '') === user?.id) return;
      setSent(current => current.includes(content) ? current : [...current, content]);
    });
    return () => {
      stop();
      leaveConversation(id);
    };
  }, [route.params.conversationId, user?.id]);

  const deliver = async (content: string) => {
    if (!user || !route.params.recipientId || !route.params.recipientType) {
      setError('Open this chat from a seller on a listing so we know who receives it.');
      return;
    }
    await sendMessage({
      conversationId: route.params.conversationId,
      senderId: user.id,
      senderType: user.role,
      recipientId: route.params.recipientId,
      recipientType: route.params.recipientType,
      content,
    });
    setSent(current => [...current, content]);
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>{route.params.title}</Text>
        {error ? <Notice text={error} /> : null}
        {sent.map(line => <Text key={line} style={styles.bubble}>{line}</Text>)}
        <Text style={styles.meta}>Voice notes upload to your gallery, then the link is sent in the chat.</Text>
        <CaptureActions
          onPhoto={async file => {
            try {
              const uploaded = await uploadGallery(file, 'Photo', '', 'photo');
              const url = uploaded?.item?.media?.url || uploaded?.media?.url || 'Photo shared';
              await deliver(String(url));
            } catch (reason) {
              setError(errorMessage(reason, 'The photo was not sent.'));
            }
          }}
          onVideo={async file => {
            try {
              const uploaded = await uploadGallery(file, 'Video', '', 'reel');
              const url = uploaded?.item?.media?.url || uploaded?.media?.url || 'Video shared';
              await deliver(String(url));
            } catch (reason) {
              setError(errorMessage(reason, 'The video was not sent.'));
            }
          }}
        />
        <View style={styles.gap}>
          <VoiceNoteButton onFile={async (file: LocalFile) => {
            try {
              const uploaded = await uploadGallery(file, 'Voice note', '', 'reel');
              const url = uploaded?.item?.media?.url || uploaded?.media?.url || '';
              if (url) await deliver(url);
            } catch (reason) {
              setError(errorMessage(reason, 'The voice note was not uploaded.'));
            }
          }} />
        </View>
        <Field label="Message" value={text} onChangeText={setText} multiline />
        <Button label="Send" onPress={() => deliver(text).then(() => setText('')).catch(reason => setError(errorMessage(reason, 'Message not sent.')))} />
      </View>
    </Screen>
  );
}

export function ReelComposerScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'ReelComposer'>) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<LocalFile | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>New reel</Text>
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="A short title" />
        <Text style={styles.body}>Record video with the microphone on, or attach a voice note. Stories wait for review before they are public, the same as the website.</Text>
        {error ? <Notice text={error} /> : null}
        {done ? <Notice text={done} tone="ok" /> : null}
        <CaptureActions onPhoto={setFile} onVideo={setFile} />
        <View style={styles.gap}><VoiceNoteButton onFile={setFile} /></View>
        <Text style={styles.meta}>{file ? file.name : 'No media yet'}</Text>
        <Button label="Share with Angelpage" loading={busy} onPress={async () => {
          if (!file) return;
          setBusy(true);
          try {
            await uploadGallery(file, title || 'Community story', '', file.type.startsWith('video') || file.type.startsWith('audio') ? 'reel' : 'photo');
            setDone('Submitted for review.');
            navigation.navigate('Reels');
          } catch (reason) {
            setError(errorMessage(reason, 'The story was not uploaded.'));
          } finally {
            setBusy(false);
          }
        }} />
      </View>
    </Screen>
  );
}

function WeekStats({ data }: { data: Record<string, unknown> }) {
  const current = data.current as { week?: { sold?: number; revenue?: number; charityProfit?: number } } | undefined;
  const week = current?.week;
  if (!week) {
    return <Text style={styles.body}>Figures appear here once you have sales or purchases.</Text>;
  }
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>This week</Text>
      <Text style={styles.body}>Orders {week.sold ?? 0}</Text>
      <Text style={styles.body}>Amount {week.revenue ?? 0}</Text>
      <Text style={styles.body}>Charity {week.charityProfit ?? 0}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.screen },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted, marginBottom: 10, marginTop: 4 },
  body: { color: colors.body, lineHeight: 22, marginVertical: 8 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  tab: { paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.body, fontWeight: '700' },
  tabTextOn: { color: colors.white },
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 },
  cardTitle: { fontWeight: '700', color: colors.ink },
  link: { marginTop: 16, color: colors.primary, fontWeight: '700' },
  danger: { marginTop: 16, color: colors.danger, fontWeight: '700' },
  bubble: { alignSelf: 'flex-end', backgroundColor: colors.primarySoft, color: colors.ink, padding: 10, borderRadius: 14, marginBottom: 8 },
  gap: { height: 10 },
});
