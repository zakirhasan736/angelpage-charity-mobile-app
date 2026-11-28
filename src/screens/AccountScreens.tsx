import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Empty,
  Field,
  Notice,
  PoweredBy,
  Screen,
} from '../components/ui';
import {
  AffiliateTools,
  CommunityTools,
  IntegrationTools,
  ListingTools,
  PayoutTools,
  ProfileTools,
  TeamTools,
} from '../components/AccountTools';
import { ResourceState } from '../components/ResourceState';
import { useResource } from '../hooks/useResource';
import { money } from '../lib/money';
import { CaptureActions, VoiceNoteButton } from '../components/CameraStudio';
import { colors, space } from '../theme';
import { deleteAccount, saveSession } from '../services/auth';
import {
  confirmDelivery,
  createShippingLabel,
  fetchBought,
  fetchConversation,
  fetchConversations,
  fetchEarnings,
  fetchOverview,
  fetchSold,
  markOrderShipped,
  openDispute,
  sendMessage,
  uploadGallery,
} from '../services/commerce';
import { errorMessage } from '../services/api';
import {
  joinConversation,
  leaveConversation,
  onRealtime,
} from '../services/realtime';
import { setUser, useAppDispatch, useAppSelector } from '../store';
import type { LocalFile } from '../types';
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

export function AccountScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Account'>) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const charity = user?.role === 'CHARITY' || user?.role === 'CHARITY_STAFF';
  const tabs = (charity ? CHARITY_TABS : USER_TABS).filter(item => {
    if (user?.role !== 'CHARITY_STAFF') return true;
    // Owner profile/team endpoints do not support staff identities.
    if (['Account', 'Team'].includes(item.id)) return false;
    const permission =
      (
        {
          Overview: 'analytics',
          Affiliate: 'listings',
          Gallery: 'community',
        } as Record<string, string>
      )[item.id] || item.id.toLowerCase();
    return (user.permissions || []).includes(permission);
  });
  const [selected, setSelected] = useState('Overview');
  const tab = tabs.some(item => item.id === selected)
    ? selected
    : tabs[0]?.id || '';
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const resource = useResource(
    useCallback(async () => {
      if (!user) return null;
      if (tab === 'Overview') return fetchOverview();
      if (tab === 'Earnings') return fetchEarnings();
      if (tab === 'Sold')
        return { orders: await fetchSold(user.charityId || user.id) };
      if (tab === 'Bought') return { orders: await fetchBought(user.id) };

      return null;
    }, [tab, user]),
    Boolean(user),
  );
  if (!user)
    return (
      <Screen>
        <Empty
          title="Your Angelpage"
          body="Sign in to manage your profile, listings and orders."
          action="Sign in"
          onAction={() => navigation.navigate('Login')}
        />
      </Screen>
    );
  const admin = user.role === 'ADMIN' || user.role.endsWith('_ADMIN');
  const signOut = async () => {
    await saveSession(null);
    dispatch(setUser(null));
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };
  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account. This action cannot be undone.',
      [
        { text: 'Keep account', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
              await signOut();
            } catch (reason) {
              setError(errorMessage(reason, 'The account was not deleted.'));
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  const data = resource.data as Record<string, any> | null | undefined;
  return (
    <Screen refreshing={resource.loading} onRefresh={resource.reload}>
      <View style={styles.pad}>
        <View style={styles.profileHero}>
          <Text style={styles.profileEyebrow}>YOUR ANGELPAGE</Text>
          <Text style={styles.profileName}>{displayName(user)}</Text>
          <Text style={styles.profileSubtitle}>
            Manage your impact, one good deed at a time.
          </Text>
        </View>
        <View style={styles.quickActions}>
          <Button
            label="Messages"
            tone="ghost"
            onPress={() => navigation.navigate('Messages')}
          />
          <Button
            label="Notifications"
            tone="ghost"
            onPress={() => navigation.navigate('Notifications')}
          />
        </View>
        {admin ? (
          <Button
            label="Open admin workspace"
            onPress={() => navigation.navigate('Admin')}
          />
        ) : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {tabs.map(item => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item.id }}
              key={item.id}
              onPress={() => setSelected(item.id)}
              style={[styles.tab, tab === item.id && styles.tabOn]}
            >
              <Text
                style={[styles.tabText, tab === item.id && styles.tabTextOn]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        {error ? <Notice text={error} /> : null}
        <ResourceState {...resource} />
        {!resource.loading && !resource.error ? (
          <>
            {(tab === 'Overview' || tab === 'Earnings') && data ? (
              <WeekStats data={data} />
            ) : null}
            {tab === 'Account' ? <ProfileTools user={user} /> : null}
            {tab === 'Listings' ? <ListingTools /> : null}
            {tab === 'Affiliate' ? (
              charity ? (
                <IntegrationTools />
              ) : (
                <AffiliateTools />
              )
            ) : null}
            {tab === 'Sold' || tab === 'Bought' ? (
              data?.orders?.length ? (
                data.orders.map((order: Record<string, unknown>) => (
                  <OrderCard
                    key={String(order._id || order.orderId)}
                    order={order}
                    kind={tab === 'Sold' ? 'sold' : 'bought'}
                    onError={setError}
                  />
                ))
              ) : (
                <Empty
                  title="No orders yet"
                  body="Orders from the website and app appear together here."
                />
              )
            ) : null}
            {tab === 'Messages' ? (
              <Button
                label="Open inbox"
                onPress={() => navigation.navigate('Messages')}
              />
            ) : null}
            {tab === 'Notifications' ? (
              <Button
                label="View notifications"
                onPress={() => navigation.navigate('Notifications')}
              />
            ) : null}
            {tab === 'Gallery' ? (
              <View style={styles.quickActions}>
                <Button
                  label="Create a story"
                  onPress={() => navigation.navigate('ReelComposer')}
                />
                <Button
                  label="View community"
                  tone="ghost"
                  onPress={() => navigation.navigate('Reels')}
                />
              </View>
            ) : null}
            {tab === 'Community' ? <CommunityTools /> : null}
            {tab === 'Payouts' ? <PayoutTools user={user} /> : null}
            {tab === 'Team' && user.role === 'CHARITY' ? <TeamTools /> : null}
          </>
        ) : null}
        <View style={styles.settings}>
          <Button
            label="Sign out"
            tone="ghost"
            onPress={() =>
              signOut().catch(reason =>
                setError(errorMessage(reason, 'Could not sign out.')),
              )
            }
          />
          <Button
            label="Delete account"
            tone="ghost"
            disabled={deleting}
            onPress={confirmDelete}
          />
        </View>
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
  const label = order.label_download as
    | { pdf?: string; href?: string }
    | string
    | undefined;
  const labelUrl =
    typeof label === 'string' ? label : label?.pdf || label?.href || '';

  const run = async (
    task: () => Promise<{ message?: string } | void>,
    fallback: string,
  ) => {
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
      <Text style={styles.cardTitle}>
        {String(order.productName || order.orderNumber || status)}
      </Text>
      <Text style={styles.body}>
        {status}
        {order.trackingNumber ? ` · ${String(order.trackingNumber)}` : ''}
      </Text>
      {done ? <Notice text={done} tone="ok" /> : null}
      {kind === 'sold' &&
      (status === 'OrderConfirmed' || status === 'LabelFailed') ? (
        <Button
          label="Create shipping label"
          loading={busy}
          onPress={() =>
            run(async () => {
              const result = await createShippingLabel(id);
              const pdf =
                result.label_download?.pdf || result.order?.label_download?.pdf;
              if (pdf) await Linking.openURL(pdf);
              return result;
            }, 'The shipping label was not created.')
          }
        />
      ) : null}
      {kind === 'sold' && labelUrl ? (
        <Button
          label="Open label"
          tone="ghost"
          onPress={() => Linking.openURL(labelUrl)}
        />
      ) : null}
      {kind === 'sold' &&
      (status === 'LabelCreated' || status === 'OrderConfirmed') ? (
        <>
          <Field
            label="Tracking number"
            value={tracking}
            onChangeText={setTracking}
          />
          <Field
            label="Carrier code"
            value={carrier}
            onChangeText={setCarrier}
          />
          <Button
            label="Confirm shipped"
            tone="dark"
            loading={busy}
            onPress={() =>
              run(
                () => markOrderShipped(id, tracking, carrier),
                'The order was not marked shipped.',
              )
            }
          />
        </>
      ) : null}
      {kind === 'bought' &&
      (status === 'ItemShipped' ||
        status === 'InTransit' ||
        status === 'OutForDelivery') ? (
        <Button
          label="I've received it"
          loading={busy}
          onPress={() =>
            run(() => confirmDelivery(id), 'Delivery was not confirmed.')
          }
        />
      ) : null}
      {order.disputeStatus !== 'OPEN' && status !== 'OrderPlaced' ? (
        <>
          <Field
            label="Problem with this order"
            value={notes}
            onChangeText={setNotes}
          />
          <Button
            label="Open a dispute"
            tone="ghost"
            loading={busy}
            onPress={() =>
              run(() => openDispute(id, notes), 'The dispute was not opened.')
            }
          />
        </>
      ) : null}
    </View>
  );
}

export function MessagesScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Messages'>) {
  const user = useAppSelector(state => state.session.user);
  const resource = useResource(
    useCallback(() => fetchConversations(user?.id || ''), [user?.id]),
    Boolean(user),
  );
  const items = resource.data || [];
  if (!user)
    return (
      <Screen>
        <Empty
          title="Sign in to message"
          body="Conversations with buyers and sellers live in your account."
        />
      </Screen>
    );
  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Messages</Text>
        <ResourceState {...resource} />
        {!resource.loading && !resource.error && items.length === 0 ? (
          <Empty
            title="No conversations"
            body="Message a seller from a listing to start a conversation."
          />
        ) : (
          items.map(item => {
            const id = String(item.conversationId || item._id || '');
            const participants = (item.participants || []) as {
              participantId?: string;
              participantType?: string;
            }[];
            const other = participants.find(
              person => String(person.participantId) !== user.id,
            );
            const snapshot = item.productSnapshot as
              | { name?: string }
              | undefined;
            const person = item.otherParticipant as
              | { firstName?: string; charityName?: string }
              | undefined;
            const title =
              snapshot?.name ||
              person?.charityName ||
              person?.firstName ||
              'Conversation';
            return (
              <Pressable
                key={id}
                style={styles.card}
                onPress={() =>
                  navigation.navigate('Chat', {
                    conversationId: id,
                    title,
                    recipientId: String(other?.participantId || ''),
                    recipientType: String(other?.participantType || 'USER'),
                  })
                }
              >
                <Text style={styles.cardTitle}>{title}</Text>
              </Pressable>
            );
          })
        )}
      </View>
    </Screen>
  );
}

export function ChatScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, 'Chat'>) {
  const user = useAppSelector(state => state.session.user);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [recipient, setRecipient] = useState({
    id: route.params.recipientId || '',
    type: route.params.recipientType || 'USER',
  });
  const [sent, setSent] = useState<
    { id: string; content: string; mine: boolean }[]
  >([]);

  useEffect(() => {
    const id = route.params.conversationId;
    joinConversation(id);
    fetchConversation(id)
      .then(data => {
        const participants = (data.conversation?.participants || []) as {
          participantId?: string;
          participantType?: string;
        }[];
        const other = participants.find(
          item => String(item.participantId) !== user?.id,
        );
        if (other?.participantId)
          setRecipient({
            id: String(other.participantId),
            type: String(other.participantType || 'USER'),
          });
        const lines = (data.messages || []).map((message, index) => ({
          id: String(message._id || index),
          content: String(message.content || ''),
          mine:
            String(
              typeof message.sender === 'object'
                ? (message.sender as { _id?: string })?._id
                : message.sender || message.senderId || '',
            ) === user?.id,
        }));
        setSent(lines);
      })
      .catch(reason =>
        setError(
          errorMessage(reason, 'This conversation could not be opened.'),
        ),
      );
    const stop = onRealtime('new-message', payload => {
      if (String(payload.conversationId || '') !== id) return;
      const message = payload.message as
        | {
            _id?: string;
            content?: string;
            sender?: string | { _id?: string };
            senderId?: string;
          }
        | undefined;
      const content = String(message?.content || '');
      if (
        !content ||
        String(
          typeof message?.sender === 'object'
            ? message.sender._id
            : message?.senderId || message?.sender || '',
        ) === user?.id
      )
        return;
      const messageId = String(message?._id || Date.now());
      setSent(current =>
        current.some(item => item.id === messageId)
          ? current
          : [...current, { id: messageId, content, mine: false }],
      );
    });
    return () => {
      stop();
      leaveConversation(id);
    };
  }, [route.params.conversationId, user?.id]);

  const deliver = async (content: string) => {
    if (!user || !recipient.id || !recipient.type) {
      throw new Error(
        'Reopen this conversation from your inbox before sending a message.',
      );
    }
    const response = await sendMessage({
      conversationId: route.params.conversationId,
      senderId: user.id,
      senderType: user.role,
      recipientId: recipient.id,
      recipientType: recipient.type,
      content,
    });
    setSent(current => [
      ...current,
      { id: String(response?.data?._id || Date.now()), content, mine: true },
    ]);
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>{route.params.title}</Text>
        {error ? <Notice text={error} /> : null}
        {sent.map(line => (
          <Text
            key={line.id}
            selectable
            style={[styles.bubble, !line.mine && styles.incomingBubble]}
          >
            {line.content}
          </Text>
        ))}
        <Text style={styles.meta}>
          Voice notes upload to your gallery, then the link is sent in the chat.
        </Text>
        <CaptureActions
          onPhoto={async file => {
            try {
              const uploaded = await uploadGallery(file, 'Photo', '', 'photo');
              const url =
                uploaded?.item?.media?.url ||
                uploaded?.media?.url ||
                'Photo shared';
              await deliver(String(url));
            } catch (reason) {
              setError(errorMessage(reason, 'The photo was not sent.'));
            }
          }}
          onVideo={async file => {
            try {
              const uploaded = await uploadGallery(file, 'Video', '', 'reel');
              const url =
                uploaded?.item?.media?.url ||
                uploaded?.media?.url ||
                'Video shared';
              await deliver(String(url));
            } catch (reason) {
              setError(errorMessage(reason, 'The video was not sent.'));
            }
          }}
        />
        <View style={styles.gap}>
          <VoiceNoteButton
            onFile={async (file: LocalFile) => {
              try {
                const uploaded = await uploadGallery(
                  file,
                  'Voice note',
                  '',
                  'reel',
                );
                const url =
                  uploaded?.item?.media?.url || uploaded?.media?.url || '';
                if (url) await deliver(url);
              } catch (reason) {
                setError(
                  errorMessage(reason, 'The voice note was not uploaded.'),
                );
              }
            }}
          />
        </View>
        <Field label="Message" value={text} onChangeText={setText} multiline />
        <Button
          label="Send message"
          loading={sending}
          disabled={!text.trim()}
          onPress={async () => {
            setSending(true);
            setError('');
            try {
              await deliver(text.trim());
              setText('');
            } catch (reason) {
              setError(errorMessage(reason, 'Message not sent.'));
            } finally {
              setSending(false);
            }
          }}
        />
      </View>
    </Screen>
  );
}

export function ReelComposerScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'ReelComposer'>) {
  const user = useAppSelector(state => state.session.user);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<LocalFile | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user)
    return (
      <Screen>
        <Empty
          title="Share your story"
          body="Sign in to share with the Angelpage community."
          action="Sign in"
          onAction={() => navigation.navigate('Login')}
        />
      </Screen>
    );
  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>New reel</Text>
        <Field
          label="Title"
          value={title}
          onChangeText={setTitle}
          placeholder="A short title"
        />
        <Text style={styles.body}>
          Record video with the microphone on, or attach a voice note. Stories
          wait for review before they are public, the same as the website.
        </Text>
        {error ? <Notice text={error} /> : null}
        {done ? <Notice text={done} tone="ok" /> : null}
        <CaptureActions onPhoto={setFile} onVideo={setFile} />
        <View style={styles.gap}>
          <VoiceNoteButton onFile={setFile} />
        </View>
        <Text style={styles.meta}>{file ? file.name : 'No media yet'}</Text>
        <Button
          label="Share with Angelpage"
          disabled={!file}
          loading={busy}
          onPress={async () => {
            if (!file) return;
            setBusy(true);
            try {
              await uploadGallery(
                file,
                title || 'Community story',
                '',
                file.type.startsWith('video') || file.type.startsWith('audio')
                  ? 'reel'
                  : 'photo',
              );
              setDone('Submitted for review.');
              navigation.navigate('Reels');
            } catch (reason) {
              setError(errorMessage(reason, 'The story was not uploaded.'));
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
    </Screen>
  );
}

function WeekStats({ data }: { data: Record<string, unknown> }) {
  const seller = data.seller as
    | { revenue?: number; itemsSold?: number; charityProfit?: number }
    | undefined;
  const buyer = data.buyer as
    | { itemsBought?: number; moneySpent?: number }
    | undefined;
  const earnings = 'totalEarned' in data;
  const stats = earnings
    ? [
        ['Total earned', money(Number(data.totalEarned || 0))],
        ['Awaiting release', money(Number(data.pendingEscrow || 0))],
        ['Released', money(Number(data.releasedEscrow || 0))],
        ['In dispute', money(Number(data.disputedAmount || 0))],
      ]
    : [
        ['Sales', money(seller?.revenue || 0)],
        ['Items sold', String(seller?.itemsSold || 0)],
        ['For charity', money(seller?.charityProfit || 0)],
        ['Items bought', String(buyer?.itemsBought || 0)],
      ];
  return (
    <View>
      <Text style={styles.cardTitle}>
        {earnings
          ? 'Your earnings'
          : `Your impact · ${String(data.period || 'week')}`}
      </Text>
      <View style={styles.statGrid}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.statCard}>
            <Text style={styles.meta}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  statCard: {
    width: '48%',
    padding: 18,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  statValue: { color: colors.primary, fontSize: 25, fontWeight: '700' },
  profileHero: {
    padding: 22,
    borderRadius: 24,
    backgroundColor: colors.primaryDark,
    gap: 8,
  },
  profileEyebrow: {
    color: '#E4C9F4',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  profileName: { color: colors.white, fontSize: 28, fontWeight: '700' },
  profileSubtitle: { color: '#EFE0F7', lineHeight: 21 },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 16,
  },
  settings: {
    gap: 12,
    marginTop: 32,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  incomingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pad: { padding: space.screen },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted, marginBottom: 10, marginTop: 4 },
  body: { color: colors.body, lineHeight: 22, marginVertical: 8 },
  tabs: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  tab: {
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    justifyContent: 'center',
  },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.body, fontWeight: '700' },
  tabTextOn: { color: colors.white },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontWeight: '700', color: colors.ink },
  link: { marginTop: 16, color: colors.primary, fontWeight: '700' },
  danger: { marginTop: 16, color: colors.danger, fontWeight: '700' },
  bubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primarySoft,
    color: colors.ink,
    padding: 10,
    borderRadius: 14,
    marginBottom: 8,
  },
  gap: { height: 10 },
});
