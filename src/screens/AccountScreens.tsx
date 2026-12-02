import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Image, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Avatar,
  BottomBar,
  Button,
  Card,
  Chip,
  Empty,
  Field,
  IconButton,
  KeyValue,
  ListGroup,
  ListRow,
  ListSkeleton,
  Notice,
  PoweredBy,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  StatusPill,
  Txt,
} from '../components/ui';
import { AffiliateTools, CommunityTools, IntegrationTools, ListingTools, PayoutTools, ProfileTools, TeamTools } from '../components/AccountTools';
import { EarningsPanel, orderImage, OrdersPanel, OverviewPanel, ProfilePhoto, SecurityTools, SocialTools, StoriesPanel } from '../components/AccountPanels';
import { timeAgo } from '../components/cards';
import { ResourceState } from '../components/ResourceState';
import { CaptureActions, VoiceNoteButton } from '../components/CameraStudio';
import { useResource } from '../hooks/useResource';
import { money } from '../lib/money';
import { colors, fonts, orderStatus, radius, shadow, space, type } from '../theme';
import { deleteAccount, saveSession } from '../services/auth';
import {
  confirmDelivery,
  createShippingLabel,
  fetchConversation,
  fetchConversations,
  fetchOrder,
  fetchOverview,
  markOrderShipped,
  openDispute,
  sendMessage,
  trackOrder,
  uploadGallery,
} from '../services/commerce';
import { errorMessage } from '../services/api';
import { emitTyping, joinConversation, leaveConversation, onRealtime } from '../services/realtime';
import { setUser, useAppDispatch, useAppSelector } from '../store';
import { displayName, type LocalFile, type SessionUser } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Row = Record<string, any>;

/* ------------------------------------------------------------------ */
/* Sections by role                                                    */
/* ------------------------------------------------------------------ */

type Section = { id: string; title: string; icon: string; subtitle?: string; permission?: string; roles?: 'user' | 'charity' | 'owner' };

const GROUPS: { title: string; items: Section[] }[] = [
  {
    title: 'Selling',
    items: [
      { id: 'overview', title: 'Analytics', icon: 'chart-box-outline', subtitle: 'Revenue, orders and impact', permission: 'analytics' },
      { id: 'listings', title: 'My listings', icon: 'tag-outline', subtitle: 'Edit, pause or relist', permission: 'listings' },
      { id: 'sold', title: 'Sold', icon: 'package-variant', subtitle: 'Ship orders and print labels', permission: 'sold' },
      { id: 'earnings', title: 'Earnings', icon: 'cash-multiple', subtitle: 'Escrow and released funds', roles: 'user' },
      { id: 'payouts', title: 'Payouts', icon: 'bank-outline', subtitle: 'Stripe payouts', roles: 'charity', permission: 'payouts' },
      { id: 'social', title: 'Social posting', icon: 'share-variant-outline', subtitle: 'Share listings to your accounts', permission: 'listings' },
    ],
  },
  {
    title: 'Shopping',
    items: [
      { id: 'bought', title: 'Purchases', icon: 'shopping-outline', subtitle: 'Track and confirm delivery', roles: 'user' },
      { id: 'saved', title: 'Saved', icon: 'heart-outline', roles: 'user' },
    ],
  },
  {
    title: 'Community',
    items: [
      { id: 'stories', title: 'My stories', icon: 'play-box-multiple-outline', permission: 'community' },
      { id: 'community', title: 'Events & journal', icon: 'calendar-heart', roles: 'charity', permission: 'community' },
      { id: 'messages', title: 'Messages', icon: 'message-text-outline', permission: 'messages' },
      { id: 'notifications', title: 'Notifications', icon: 'bell-outline', permission: 'notifications' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { id: 'affiliate', title: 'Affiliate links', icon: 'link-variant', subtitle: 'Partner product feeds', roles: 'user' },
      { id: 'integration', title: 'Product sync', icon: 'sync', subtitle: 'Connect your shop system', roles: 'charity', permission: 'listings' },
      { id: 'team', title: 'Team', icon: 'account-group-outline', subtitle: 'Staff and permissions', roles: 'owner' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { id: 'profile', title: 'Profile & addresses', icon: 'account-edit-outline', roles: 'owner' },
      { id: 'security', title: 'Security', icon: 'shield-lock-outline', subtitle: 'Two-step sign-in and sessions', roles: 'owner' },
    ],
  },
];

function sectionsFor(user: SessionUser) {
  const charity = user.role === 'CHARITY' || user.role === 'CHARITY_STAFF';
  const staff = user.role === 'CHARITY_STAFF';
  const allowed = (item: Section) => {
    if (item.roles === 'user' && charity) return false;
    if (item.roles === 'charity' && !charity) return false;
    // Owner profile/team endpoints do not support staff identities.
    if (item.roles === 'owner' && staff) return false;
    if (item.id === 'team' && user.role !== 'CHARITY') return false;
    if (staff) return (user.permissions || []).includes(item.permission || item.id);
    return true;
  };
  return GROUPS.map(group => ({ ...group, items: group.items.filter(allowed) })).filter(group => group.items.length);
}

const ALL_SECTIONS = GROUPS.flatMap(group => group.items);
const loadMonth = () => fetchOverview('month');

/* ------------------------------------------------------------------ */
/* Account hub                                                         */
/* ------------------------------------------------------------------ */

export function AccountScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Account'>) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const unread = useAppSelector(state => (state as { ui?: { unread?: number } }).ui?.unread || 0);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const staffCanSeeStats = !user || user.role !== 'CHARITY_STAFF' || (user.permissions || []).includes('analytics');
  const resource = useResource(loadMonth, Boolean(user) && staffCanSeeStats);

  if (!user)
    return (
      <Screen>
        <Empty icon="account-circle-outline" title="Your Angelpage" body="Sign in to manage your profile, listings and orders." action="Sign in" onAction={() => navigation.navigate('Login')} secondary="Create an account" onSecondary={() => navigation.navigate('Register')} />
      </Screen>
    );

  const admin = user.role === 'ADMIN' || user.role.endsWith('_ADMIN');
  const charity = user.role === 'CHARITY' || user.role === 'CHARITY_STAFF';
  const seller = (resource.data?.seller || {}) as Row;
  const groups = sectionsFor(user);
  const open = (section: Section) => {
    if (section.id === 'messages') navigation.navigate('Messages');
    else if (section.id === 'notifications') navigation.navigate('Notifications');
    else if (section.id === 'saved') navigation.navigate('Favorites');
    else navigation.navigate('AccountSection', { section: section.id, title: section.title });
  };
  const signOut = async () => {
    await saveSession(null);
    dispatch(setUser(null));
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };
  const confirmDelete = () =>
    Alert.alert('Delete your account?', 'This permanently deletes your account. This action cannot be undone.', [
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
    ]);
  const roleLabel = admin ? 'Admin' : user.role === 'CHARITY' ? 'Charity' : user.role === 'CHARITY_STAFF' ? 'Charity team' : 'Member';

  return (
    <Screen refreshing={resource.loading && Boolean(resource.data)} onRefresh={resource.reload}>
      <View style={styles.pad}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Avatar uri={user.profileImage} name={displayName(user)} size={64} />
            <View style={styles.flex}>
              <Text style={styles.heroName} numberOfLines={1}>
                {displayName(user)}
              </Text>
              <Text style={styles.heroEmail} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
            <StatusPill label={roleLabel} tone="dark" icon={charity ? 'hand-heart' : admin ? 'shield-crown-outline' : 'account'} />
          </View>
          {staffCanSeeStats ? (
            <View style={styles.heroStats}>
              {[
                ['Revenue', money(seller.revenue || 0)],
                [charity ? 'Raised' : 'For charity', money(seller.charityProfit || 0)],
                ['Sold', String(seller.itemsSold || 0)],
              ].map(([label, value]) => (
                <View key={label} style={styles.heroStat}>
                  <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
                    {value}
                  </Text>
                  <Text style={styles.heroStatLabel}>{label}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <Text style={styles.heroCaption}>This month</Text>
        </View>

        {error ? <Notice text={error} /> : null}

        {admin ? (
          <Card tone="dark" onPress={() => navigation.navigate('Admin')} style={styles.adminCard}>
            <View style={styles.adminIcon}>
              <Icon name="shield-crown-outline" size={24} color={colors.white} />
            </View>
            <View style={styles.flex}>
              <Txt variant="h3" color={colors.white}>
                Admin console
              </Txt>
              <Txt variant="small" color="rgba(255,255,255,0.75)">
                Review queues and operations
              </Txt>
            </View>
            <Icon name="chevron-right" size={24} color={colors.white} />
          </Card>
        ) : null}

        <View style={styles.quick}>
          {[
            { icon: 'plus-circle-outline', label: 'Sell', go: () => navigation.navigate('Sell') },
            charity
              ? { icon: 'storefront-outline', label: 'Listings', go: () => navigation.navigate('AccountSection', { section: 'listings', title: 'My listings' }) }
              : { icon: 'package-variant-closed', label: 'Orders', go: () => navigation.navigate('AccountSection', { section: 'bought', title: 'Purchases' }) },
            { icon: 'message-text-outline', label: 'Inbox', go: () => navigation.navigate('Messages'), badge: unread },
            { icon: 'video-plus-outline', label: 'Story', go: () => navigation.navigate('ReelComposer') },
          ].map(item => (
            <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={item.go} style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
              <View style={styles.quickIcon}>
                <Icon name={item.icon} size={22} color={colors.primary} />
                {'badge' in item && item.badge ? <View style={styles.quickDot} /> : null}
              </View>
              <Text style={styles.quickText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        {groups.map(group => (
          <ListGroup key={group.title} title={group.title}>
            {group.items.map((item, index) => (
              <ListRow key={item.id} icon={item.icon} title={item.title} subtitle={item.subtitle} badge={item.id === 'messages' || item.id === 'notifications' ? unread : undefined} last={index === group.items.length - 1} onPress={() => open(item)} />
            ))}
          </ListGroup>
        ))}

        <ListGroup title="Help">
          <ListRow icon="help-circle-outline" title="Help & FAQ" onPress={() => navigation.navigate('Faq')} />
          <ListRow icon="email-outline" title="Contact support" onPress={() => navigation.navigate('Contact')} />
          <ListRow icon="file-document-outline" title="Terms & privacy" onPress={() => navigation.navigate('Legal', { kind: 'terms' })} last />
        </ListGroup>

        <View style={styles.settings}>
          <Button label="Sign out" tone="ghost" icon="logout" onPress={() => signOut().catch(reason => setError(errorMessage(reason, 'Could not sign out.')))} />
          <Button label="Delete account" tone="link" disabled={deleting} onPress={confirmDelete} />
        </View>
        <PoweredBy />
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* One account section                                                 */
/* ------------------------------------------------------------------ */

export function AccountSectionScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'AccountSection'>) {
  const user = useAppSelector(state => state.session.user);
  const id = route.params.section;
  const title = route.params.title || ALL_SECTIONS.find(item => item.id === id)?.title || 'Account';
  if (!user)
    return (
      <Screen title={title}>
        <Empty icon="lock-outline" title="Sign in to continue" body="This part of your account needs you to sign in." action="Sign in" onAction={() => navigation.navigate('Login')} />
      </Screen>
    );
  const allowed = sectionsFor(user).some(group => group.items.some(item => item.id === id)) || id === 'addresses';
  const charity = user.role === 'CHARITY' || user.role === 'CHARITY_STAFF';
  let body: React.ReactNode = null;
  if (!allowed) body = <Empty icon="lock-outline" title="Not available" body="Your account does not have access to this section." />;
  else if (id === 'overview') body = <OverviewPanel user={user} />;
  else if (id === 'earnings') body = <EarningsPanel />;
  else if (id === 'sold' || id === 'bought') body = <OrdersPanel user={user} kind={id} />;
  else if (id === 'listings')
    body = (
      <>
        <Button label="List a new item" icon="plus" onPress={() => navigation.navigate('Sell')} style={styles.mb16} />
        <ListingTools />
      </>
    );
  else if (id === 'profile')
    body = (
      <>
        <ProfilePhoto user={user} />
        <ProfileTools user={user} />
      </>
    );
  else if (id === 'security') body = <SecurityTools user={user} />;
  else if (id === 'affiliate') body = charity ? <IntegrationTools /> : <AffiliateTools />;
  else if (id === 'integration') body = <IntegrationTools />;
  else if (id === 'payouts') body = <PayoutTools user={user} />;
  else if (id === 'community') body = <CommunityTools />;
  else if (id === 'team') body = <TeamTools />;
  else if (id === 'social') body = <SocialTools />;
  else if (id === 'stories') body = <StoriesPanel />;
  else body = <Empty icon="tools" title="Coming soon" body="This section is not available in the app yet." />;
  return (
    <Screen title={title}>
      <View style={styles.pad}>{body}</View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Order detail                                                        */
/* ------------------------------------------------------------------ */

const STEPS = ['OrderConfirmed', 'ItemShipped', 'InTransit', 'Delivered'];
const STEP_LABELS = ['Paid', 'Shipped', 'In transit', 'Delivered'];
function stepIndex(status: string) {
  if (['SalesProceeds', 'Delivered'].includes(status)) return 3;
  if (['InTransit', 'OutForDelivery', 'PickedUp'].includes(status)) return 2;
  if (['ItemShipped', 'LabelCreated'].includes(status)) return status === 'LabelCreated' ? 0 : 1;
  if (status === 'OrderConfirmed') return 0;
  return -1;
}

export function OrderDetailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'OrderDetail'>) {
  const { kind } = route.params;
  const [order, setOrder] = useState<Row | null>((route.params.order as Row) || null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<'ship' | 'dispute' | null>(null);
  const [tracking, setTracking] = useState('');
  const [carrier, setCarrier] = useState('usps');
  const [notes, setNotes] = useState('');
  const [track, setTrack] = useState<Row | null>(null);
  const id = String(order?.orderId || order?._id || route.params.orderId);

  useEffect(() => {
    if (route.params.order) return;
    let live = true;
    fetchOrder(route.params.orderId)
      .then(item => live && setOrder(item))
      .catch(reason => live && setError(errorMessage(reason, 'This order could not be opened.')));
    return () => {
      live = false;
    };
  }, [route.params.order, route.params.orderId]);

  if (!order)
    return (
      <Screen title="Order">
        {error ? <Empty icon="package-variant-remove" title="Order unavailable" body={error} /> : <ListSkeleton rows={4} />}
      </Screen>
    );

  const status = String(order.status || '');
  const pill = orderStatus(status);
  const step = stepIndex(status);
  const label = order.label_download as { pdf?: string; href?: string } | string | undefined;
  const labelUrl = typeof label === 'string' ? label : label?.pdf || label?.href || '';
  const trackingUrl = String(order.tracking_url || track?.tracking_url || track?.trackingUrl || '');
  const image = orderImage(order);
  const address = (order.shippingAddress || {}) as Row;
  const run = async (task: () => Promise<{ message?: string } | void>, fallback: string, patch?: Row) => {
    setBusy(true);
    setError('');
    try {
      const result = await task();
      setNote(result?.message || 'Saved.');
      if (patch) setOrder(current => ({ ...(current || {}), ...patch }));
      setSheet(null);
    } catch (reason) {
      setError(errorMessage(reason, fallback));
    } finally {
      setBusy(false);
    }
  };
  const canShip = kind === 'sold' && ['OrderConfirmed', 'LabelCreated', 'LabelFailed', 'ShipStationOrderFailed'].includes(status);
  const canReceive = kind === 'bought' && ['ItemShipped', 'InTransit', 'OutForDelivery', 'PickedUp'].includes(status);
  const canDispute = kind === 'bought' && !['OrderCancel', 'SalesProceeds', 'OrderPlaced'].includes(status);

  return (
    <Screen
      title={`Order #${id.slice(-6).toUpperCase()}`}
      footer={
        canShip || canReceive ? (
          <BottomBar>
            {canShip ? (
              <Button label="Mark as shipped" icon="truck-fast-outline" onPress={() => setSheet('ship')} />
            ) : (
              <Button
                label="I've received it"
                icon="check-circle-outline"
                loading={busy}
                onPress={() => run(() => confirmDelivery(id), 'Could not confirm delivery.', { status: 'Delivered' })}
              />
            )}
          </BottomBar>
        ) : null
      }
    >
      <View style={styles.pad}>
        <Card style={styles.orderHead}>
          {image ? <Image source={{ uri: image }} style={styles.orderImage} /> : <View style={[styles.orderImage, styles.center]}><Icon name="package-variant" size={28} color={colors.primary} /></View>}
          <View style={styles.flex}>
            <Txt variant="h3" numberOfLines={2}>
              {String(order.productName || 'Order')}
            </Txt>
            <Txt variant="caption">
              {kind === 'sold' ? `Buyer: ${order.buyerName || '—'}` : `Seller: ${order.sellerName || order.charityName || '—'}`}
            </Txt>
            <View style={styles.mt8}>
              <StatusPill label={pill.label} tone={pill.tone} />
            </View>
          </View>
        </Card>
        {error ? <Notice text={error} /> : null}
        {note ? <Notice text={note} tone="ok" /> : null}

        {step >= 0 ? (
          <Card style={styles.mb16}>
            <Txt variant="h3" style={styles.mb12}>
              Progress
            </Txt>
            {STEP_LABELS.map((item, index) => {
              const done = index <= step;
              return (
                <View key={item} style={styles.progressRow}>
                  <View style={styles.progressRail}>
                    <View style={[styles.progressDot, done && styles.progressDotOn]}>{done ? <Icon name="check" size={13} color={colors.white} /> : null}</View>
                    {index < STEP_LABELS.length - 1 ? <View style={[styles.progressLine, index < step && styles.progressLineOn]} /> : null}
                  </View>
                  <Text style={[styles.progressText, done && styles.progressTextOn]}>{item}</Text>
                </View>
              );
            })}
            {order.trackingNumber ? <KeyValue label="Tracking" value={String(order.trackingNumber)} last /> : null}
            {trackingUrl ? <Button label="Track parcel" icon="map-marker-path" tone="secondary" size="md" onPress={() => Linking.openURL(trackingUrl)} style={styles.mt8} /> : null}
            {!trackingUrl && order.trackingNumber ? (
              <Button
                label="Check tracking"
                icon="refresh"
                tone="ghost"
                size="md"
                loading={busy}
                onPress={() =>
                  run(async () => {
                    setTrack(await trackOrder(id));
                  }, 'Tracking is not available yet.')
                }
                style={styles.mt8}
              />
            ) : null}
          </Card>
        ) : null}

        <Card style={styles.mb16}>
          <KeyValue label="Item price" value={money(order.totalProductCost || order.price)} />
          {order.quantity ? <KeyValue label="Quantity" value={String(order.quantity)} /> : null}
          {order.charityProfit ? <KeyValue label="To charity" value={money(order.charityProfit)} /> : null}
          <KeyValue label="Ordered" value={order.orderDate || order.createdAt ? new Date(order.orderDate || order.createdAt).toLocaleDateString() : '—'} last />
        </Card>

        {address.address || address.city ? (
          <Card style={styles.mb16}>
            <Txt variant="h3">Ship to</Txt>
            <Txt variant="body">{[address.name, address.address, [address.city, address.state, address.postcode].filter(Boolean).join(' '), address.country].filter(Boolean).join('\n')}</Txt>
          </Card>
        ) : null}

        {kind === 'sold' ? (
          <ListGroup title="Shipping">
            <ListRow
              icon="printer-outline"
              title={labelUrl ? 'Open shipping label' : 'Create shipping label'}
              subtitle={labelUrl ? 'PDF label for your parcel' : 'Prepaid label with tracking'}
              onPress={() =>
                labelUrl
                  ? Linking.openURL(labelUrl)
                  : run(async () => {
                      const result = await createShippingLabel(id);
                      const pdf = result.label_download?.pdf || result.order?.label_download?.pdf;
                      if (pdf) {
                        setOrder(current => ({ ...(current || {}), label_download: { pdf } }));
                        await Linking.openURL(pdf);
                      }
                      return result;
                    }, 'The label could not be created.')
              }
              last
            />
          </ListGroup>
        ) : null}

        {canDispute ? (
          <ListGroup title="Need help?">
            <ListRow icon="alert-circle-outline" title="Problem with this order" subtitle="Open a dispute and pause the payout" onPress={() => setSheet('dispute')} />
            <ListRow icon="message-text-outline" title="Message the seller" onPress={() => navigation.navigate('Messages')} last />
          </ListGroup>
        ) : null}
      </View>

      <Sheet
        visible={sheet === 'ship'}
        onClose={() => setSheet(null)}
        title="Mark as shipped"
        footer={
          <Button
            label="Confirm shipped"
            loading={busy}
            disabled={!tracking.trim()}
            onPress={() => run(() => markOrderShipped(id, tracking.trim(), carrier), 'Could not mark as shipped.', { status: 'ItemShipped', trackingNumber: tracking.trim() })}
          />
        }
      >
        <Txt variant="small" style={styles.mb16}>
          Add the tracking number so the buyer can follow the parcel.
        </Txt>
        <Field label="Tracking number" icon="barcode" value={tracking} onChangeText={setTracking} autoCapitalize="characters" />
        <Txt variant="label">Carrier</Txt>
        <View style={styles.chips}>
          {['usps', 'ups', 'fedex', 'dhl', 'royal_mail', 'canada_post'].map(item => (
            <Chip key={item} label={item.replace('_', ' ').toUpperCase()} active={carrier === item} onPress={() => setCarrier(item)} />
          ))}
        </View>
      </Sheet>
      <Sheet
        visible={sheet === 'dispute'}
        onClose={() => setSheet(null)}
        title="Open a dispute"
        footer={<Button label="Submit dispute" tone="danger" loading={busy} disabled={!notes.trim()} onPress={() => run(() => openDispute(id, notes.trim()), 'The dispute could not be opened.')} />}
      >
        <Txt variant="small" style={styles.mb16}>
          Tell us what went wrong. The payout is paused while we look into it.
        </Txt>
        <Field label="What happened?" value={notes} onChangeText={setNotes} multiline />
      </Sheet>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

export function MessagesScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Messages'>) {
  const user = useAppSelector(state => state.session.user);
  const resource = useResource(
    useCallback(() => fetchConversations(user?.id || ''), [user?.id]),
    Boolean(user),
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  if (!user)
    return (
      <Screen title="Messages">
        <Empty icon="message-text-outline" title="Sign in to message" body="Conversations with buyers and sellers live in your account." action="Sign in" onAction={() => navigation.navigate('Login')} />
      </Screen>
    );
  const needle = query.trim().toLowerCase();
  const items = ((resource.data || []) as Row[])
    .map(item => {
      const participants = (item.participants || []) as { participantId?: string; participantType?: string }[];
      const other = participants.find(person => String(person.participantId) !== user.id);
      const person = (item.otherParticipant || {}) as Row;
      const snapshot = (item.productSnapshot || {}) as Row;
      const name = person.charityName || [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Angelpage member';
      const last = item.lastMessage as Row | string | undefined;
      return {
        id: String(item.conversationId || item._id || ''),
        name,
        product: String(snapshot.name || ''),
        avatar: person.profileImage,
        preview: typeof last === 'string' ? last : String(last?.content || ''),
        time: String((typeof last === 'object' && last?.createdAt) || item.updatedAt || ''),
        unread: Number(item.unreadCount || 0),
        recipientId: String(other?.participantId || person._id || ''),
        recipientType: String(other?.participantType || 'USER'),
      };
    })
    .filter(item => (filter === 'all' || item.unread > 0) && (!needle || `${item.name} ${item.product}`.toLowerCase().includes(needle)));
  return (
    <Screen title="Messages" refreshing={resource.loading && Boolean(resource.data)} onRefresh={resource.reload}>
      <View style={styles.pad}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search conversations" />
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'All' },
            { id: 'unread', label: 'Unread' },
          ]}
          style={styles.mt16}
        />
        <View style={styles.mt16}>
          <ResourceState {...resource} skeleton="list" empty={!items.length} icon="message-text-outline" title="No conversations" body="Message a seller from a listing to start a conversation." action="Browse the shop" onAction={() => navigation.navigate('Shop')} />
        </View>
        {items.length ? (
          <View style={styles.inbox}>
            {items.map((item, index) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => navigation.navigate('Chat', { conversationId: item.id, title: item.name, recipientId: item.recipientId, recipientType: item.recipientType })}
                style={({ pressed }) => [styles.thread, index < items.length - 1 && styles.threadLine, pressed && styles.threadPressed]}
              >
                <Avatar uri={item.avatar} name={item.name} size={52} />
                <View style={styles.flex}>
                  <View style={styles.threadTop}>
                    <Text style={[styles.threadName, item.unread > 0 && styles.bold]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.threadTime}>{timeAgo(item.time)}</Text>
                  </View>
                  {item.product ? (
                    <Text style={styles.threadProduct} numberOfLines={1}>
                      {item.product}
                    </Text>
                  ) : null}
                  <View style={styles.threadTop}>
                    <Text style={[styles.threadPreview, item.unread > 0 && styles.threadPreviewOn]} numberOfLines={1}>
                      {item.preview || 'Say hello'}
                    </Text>
                    {item.unread ? (
                      <View style={styles.unread}>
                        <Text style={styles.unreadText}>{item.unread}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Chat                                                                */
/* ------------------------------------------------------------------ */

type Line = { id: string; content: string; mine: boolean; at?: string };
const isMedia = (value: string) => /^https?:\/\/\S+\.(jpe?g|png|gif|webp|heic)(\?\S*)?$/i.test(value);

export function ChatScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Chat'>) {
  const insets = useSafeAreaInsets();
  const user = useAppSelector(state => state.session.user);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const [attach, setAttach] = useState(false);
  const [product, setProduct] = useState<Row | null>(null);
  const [recipient, setRecipient] = useState({ id: route.params.recipientId || '', type: route.params.recipientType || 'USER' });
  const [lines, setLines] = useState<Line[]>([]);
  const [loading, setLoading] = useState(true);
  const list = useRef<FlatList<Line>>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = route.params.conversationId;

  useEffect(() => {
    joinConversation(id);
    fetchConversation(id)
      .then(data => {
        const participants = (data.conversation?.participants || []) as { participantId?: string; participantType?: string }[];
        const other = participants.find(item => String(item.participantId) !== user?.id);
        if (other?.participantId) setRecipient({ id: String(other.participantId), type: String(other.participantType || 'USER') });
        setProduct((data.conversation?.productSnapshot as Row) || null);
        setLines(
          (data.messages || []).map((message, index) => ({
            id: String(message._id || index),
            content: String(message.content || ''),
            at: String(message.createdAt || ''),
            mine: String(typeof message.sender === 'object' ? (message.sender as { _id?: string })?._id : message.sender || message.senderId || '') === user?.id,
          })),
        );
      })
      .catch(reason => setError(errorMessage(reason, 'This conversation could not be opened.')))
      .finally(() => setLoading(false));
    const stopMessages = onRealtime('new-message', payload => {
      if (String(payload.conversationId || '') !== id) return;
      const message = payload.message as { _id?: string; content?: string; sender?: string | { _id?: string }; senderId?: string; createdAt?: string } | undefined;
      const content = String(message?.content || '');
      if (!content || String(typeof message?.sender === 'object' ? message.sender._id : message?.senderId || message?.sender || '') === user?.id) return;
      const messageId = String(message?._id || Date.now());
      setTyping(false);
      setLines(current => (current.some(item => item.id === messageId) ? current : [...current, { id: messageId, content, mine: false, at: message?.createdAt }]));
    });
    const stopTyping = onRealtime('user-typing', payload => {
      if (String(payload.conversationId || '') !== id || String(payload.userId || '') === user?.id) return;
      setTyping(Boolean(payload.isTyping));
    });
    return () => {
      stopMessages();
      stopTyping();
      leaveConversation(id);
    };
  }, [id, user?.id]);

  const onType = (value: string) => {
    setText(value);
    if (!user) return;
    emitTyping(id, user.id, true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(id, user.id, false), 1500);
  };

  const deliver = async (content: string) => {
    if (!user || !recipient.id || !recipient.type) throw new Error('Reopen this conversation from your inbox before sending a message.');
    const response = await sendMessage({ conversationId: id, senderId: user.id, senderType: user.role, recipientId: recipient.id, recipientType: recipient.type, content });
    setLines(current => [...current, { id: String(response?.data?._id || Date.now()), content, mine: true, at: new Date().toISOString() }]);
  };

  const share = async (file: LocalFile, label: string, kind: string) => {
    setAttach(false);
    setSending(true);
    try {
      const uploaded = await uploadGallery(file, label, '', kind);
      const url = uploaded?.item?.media?.url || uploaded?.media?.url || '';
      if (url) await deliver(String(url));
    } catch (reason) {
      setError(errorMessage(reason, `The ${label.toLowerCase()} was not sent.`));
    } finally {
      setSending(false);
    }
  };

  const send = async () => {
    const content = text.trim();
    if (!content) return;
    setSending(true);
    setError('');
    try {
      await deliver(content);
      setText('');
      if (user) emitTyping(id, user.id, false);
    } catch (reason) {
      setError(errorMessage(reason, 'Message not sent.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen title={route.params.title || 'Chat'} scroll={false} background={colors.canvas}>
      {product?.name ? (
        <View style={styles.chatProduct}>
          {product.image || product.images?.[0]?.url ? <Image source={{ uri: product.image || product.images?.[0]?.url }} style={styles.chatProductImage} /> : <Icon name="tag-outline" size={20} color={colors.primary} />}
          <View style={styles.flex}>
            <Text style={styles.threadName} numberOfLines={1}>
              {product.name}
            </Text>
            {product.price ? <Txt variant="caption">{money(product.price)}</Txt> : null}
          </View>
        </View>
      ) : null}
      {error ? <Notice text={error} style={styles.chatNotice} /> : null}
      {loading ? <ListSkeleton rows={4} /> : null}
      <FlatList
        ref={list}
        data={lines}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.chatList}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={!loading ? <Txt variant="small" center style={styles.chatEmpty}>Say hello and ask anything about the item.</Txt> : null}
        renderItem={({ item }) => (
          <View style={[styles.bubbleRow, item.mine && styles.bubbleRowMine]}>
            <View style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleTheirs]}>
              {isMedia(item.content) ? (
                <Image source={{ uri: item.content }} style={styles.bubbleImage} />
              ) : /^https?:\/\//.test(item.content) ? (
                <Text style={[styles.bubbleText, item.mine && styles.bubbleTextMine, styles.underline]} onPress={() => Linking.openURL(item.content)}>
                  {item.content}
                </Text>
              ) : (
                <Text selectable style={[styles.bubbleText, item.mine && styles.bubbleTextMine]}>
                  {item.content}
                </Text>
              )}
              {item.at ? <Text style={[styles.bubbleTime, item.mine && styles.bubbleTimeMine]}>{new Date(item.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text> : null}
            </View>
          </View>
        )}
        ListFooterComponent={typing ? <Txt variant="caption" style={styles.typing}>typing…</Txt> : null}
      />
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <IconButton icon="plus" label="Attach" tone="outline" size={42} onPress={() => setAttach(true)} />
        <TextInput accessibilityLabel="Message" value={text} onChangeText={onType} placeholder="Message" placeholderTextColor={colors.faint} multiline style={styles.composerInput} />
        <IconButton icon="send" label="Send message" tone="solid" size={42} disabled={!text.trim() || sending} onPress={send} />
      </View>
      <Sheet visible={attach} onClose={() => setAttach(false)} title="Share in chat">
        <Txt variant="small" style={styles.mb16}>
          Photos, videos and voice notes upload to your gallery, then the link is sent.
        </Txt>
        <CaptureActions onPhoto={file => share(file, 'Photo', 'photo')} onVideo={file => share(file, 'Video', 'reel')} />
        <View style={styles.mt16}>
          <VoiceNoteButton onFile={file => share(file, 'Voice note', 'reel')} />
        </View>
        <View style={styles.mb16} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: space.screen, paddingTop: 4 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  bold: { fontFamily: fonts.semibold },
  underline: { textDecorationLine: 'underline' },
  mt8: { marginTop: 8 },
  mt16: { marginTop: 16 },
  mb12: { marginBottom: 12 },
  mb16: { marginBottom: 16 },
  hero: { padding: 20, borderRadius: radius.xl, backgroundColor: colors.primaryDark, marginBottom: 16, ...shadow.raised },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroName: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.white },
  heroEmail: { fontFamily: fonts.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  heroStats: { flexDirection: 'row', marginTop: 20, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: radius.lg, paddingVertical: 14 },
  heroStat: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  heroStatValue: { fontFamily: fonts.semibold, fontSize: 18, color: colors.white },
  heroStatLabel: { fontFamily: fonts.medium, fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  heroCaption: { fontFamily: fonts.regular, fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 10, textAlign: 'center' },
  adminCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16, backgroundColor: colors.ink },
  adminIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  quick: { flexDirection: 'row', gap: 10 },
  quickItem: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.white, ...shadow.card },
  quickIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  quickDot: { position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.primarySoft },
  quickText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  settings: { marginTop: 28, gap: 6 },
  orderHead: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 16 },
  orderImage: { width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  progressRow: { flexDirection: 'row', gap: 12, minHeight: 40 },
  progressRail: { alignItems: 'center', width: 22 },
  progressDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  progressDotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  progressLine: { flex: 1, width: 2, backgroundColor: colors.line },
  progressLineOn: { backgroundColor: colors.primary },
  progressText: { ...type.body, color: colors.faint, marginTop: 0 },
  progressTextOn: { color: colors.ink, fontFamily: fonts.medium },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 12 },
  inbox: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  threadLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  threadPressed: { backgroundColor: colors.primaryWash },
  threadTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  threadName: { flex: 1, ...type.bodyStrong },
  threadTime: { ...type.caption },
  threadProduct: { ...type.caption, color: colors.primary },
  threadPreview: { flex: 1, ...type.small },
  threadPreviewOn: { color: colors.ink, fontFamily: fonts.medium },
  unread: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  unreadText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 11 },
  chatProduct: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: space.screen, marginBottom: 8, padding: 10, borderRadius: radius.md, backgroundColor: colors.white },
  chatProductImage: { width: 40, height: 40, borderRadius: 10 },
  chatNotice: { marginHorizontal: space.screen },
  chatList: { paddingHorizontal: space.screen, paddingVertical: 12, gap: 6, flexGrow: 1 },
  chatEmpty: { marginTop: 40 },
  bubbleRow: { flexDirection: 'row' },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: colors.white, borderBottomLeftRadius: 6 },
  bubbleText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  bubbleTextMine: { color: colors.white },
  bubbleImage: { width: 200, height: 200, borderRadius: 14 },
  bubbleTime: { fontFamily: fonts.regular, fontSize: 10, color: colors.faint, marginTop: 4, alignSelf: 'flex-end' },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.7)' },
  typing: { marginTop: 6, marginLeft: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 10, backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: 21, backgroundColor: colors.canvas, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
});
