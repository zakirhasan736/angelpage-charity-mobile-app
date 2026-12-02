import React, { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useResource } from '../hooks/useResource';
import { api, errorMessage, setApiTokens } from '../services/api';
import { saveSession } from '../services/auth';
import {
  cancelSocial,
  disableMfa,
  enableEmailMfa,
  enableTotp,
  fetchBought,
  fetchEarnings,
  fetchMfa,
  fetchMyListings,
  fetchOverview,
  fetchSocialActivity,
  fetchSold,
  newRecoveryCodes,
  postToSocial,
  revokeOtherSessions,
  scheduleSocial,
  sendMfaEmail,
  startTotp,
} from '../services/commerce';
import { fetchMyStories } from '../services/stories';
import { storyPoster } from '../lib/stories';
import { money } from '../lib/money';
import { setUser, showToast, useAppDispatch } from '../store';
import { colors, fonts, orderStatus, radius, type } from '../theme';
import type { SessionUser } from '../types';
import { ResourceState } from './ResourceState';
import { CodeInput } from './CodeInput';
import { pickPhoto } from './CameraStudio';
import { useAction } from './AccountTools';
import { timeAgo } from './cards';
import {
  Avatar,
  Button,
  Card,
  Chip,
  ChipRow,
  Empty,
  Field,
  KeyValue,
  ListGroup,
  ListRow,
  ListSkeleton,
  Notice,
  Segmented,
  StatCard,
  StatusPill,
  Txt,
  useNav,
} from './ui';

type Row = Record<string, any>;
const profileBase = (role: string) => (role === 'CHARITY' ? '/charity' : role === 'ADMIN' ? '/admin' : '/users');

/* ------------------------------------------------------------------ */
/* Profile photo                                                       */
/* ------------------------------------------------------------------ */

export function ProfilePhoto({ user }: { user: SessionUser }) {
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);
  const change = async () => {
    const file = await pickPhoto();
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('profileImage', file as unknown as Blob);
      const { data } = await api.put(`${profileBase(user.role)}/profile`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      const image = data?.user?.profileImage || data?.charity?.profileImage || data?.profileImage;
      const updated = { ...user, profileImage: image || file.uri };
      await saveSession(updated);
      dispatch(setUser(updated));
      dispatch(showToast({ text: 'Photo updated', tone: 'ok' }));
    } catch (reason) {
      dispatch(showToast({ text: errorMessage(reason, 'Photo could not be uploaded.'), tone: 'error' }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={styles.photoCard}>
      <Avatar uri={user.profileImage} name={user.name || user.email} size={72} />
      <View style={styles.flex}>
        <Txt variant="h3">Profile photo</Txt>
        <Txt variant="small">Shown on your listings, reviews and messages.</Txt>
        <Button label={busy ? 'Uploading…' : 'Change photo'} icon="camera-outline" size="sm" tone="secondary" loading={busy} onPress={change} style={styles.photoButton} />
      </View>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

type Period = 'week' | 'month' | 'year';

function BarChart({ points }: { points: { label: string; revenue: number; orders?: number }[] }) {
  const max = Math.max(1, ...points.map(point => point.revenue || 0));
  if (!points.length) return <Txt variant="small">No sales in this period yet.</Txt>;
  return (
    <View style={styles.chart} accessibilityLabel={`Revenue chart, highest ${money(max)}`}>
      {points.slice(-12).map((point, index) => (
        <View key={`${point.label}-${index}`} style={styles.barCol}>
          <View style={styles.barTrack}>
            <View style={[styles.bar, { height: `${Math.max(4, (point.revenue / max) * 100)}%` }]} />
          </View>
          <Text numberOfLines={1} style={styles.barLabel}>
            {point.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function OverviewPanel({ user }: { user: SessionUser }) {
  const navigation = useNav();
  const [period, setPeriod] = useState<Period>('month');
  const resource = useResource(useCallback(() => fetchOverview(period), [period]));
  const data = (resource.data || {}) as Row;
  const seller = (data.seller || {}) as Row;
  const buyer = (data.buyer || {}) as Row;
  const series = (period === 'week' ? seller.weeklyData : period === 'year' ? seller.yearlyData : seller.monthlyData) || [];
  const status = (seller.statusSummary || {}) as Row;
  const activity = (seller.recentActivity || []) as Row[];
  return (
    <View style={styles.stack}>
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { id: 'week', label: 'Week' },
          { id: 'month', label: 'Month' },
          { id: 'year', label: 'Year' },
        ]}
      />
      {resource.loading && !resource.data ? <ListSkeleton rows={3} /> : null}
      <ResourceState loading={false} error={resource.error} reload={resource.reload} />
      {resource.data ? (
        <>
          <View style={styles.statGrid}>
            <StatCard tone="brand" icon="cash-multiple" label="Revenue" value={money(seller.revenue)} />
            <StatCard icon="hand-heart" label={user.role === 'CHARITY' ? 'Raised' : 'For charity'} value={money(seller.charityProfit)} />
            <StatCard icon="package-variant-closed" label="Items sold" value={String(seller.itemsSold || 0)} onPress={() => navigation.navigate('AccountSection', { section: 'sold' })} />
            <StatCard icon="shopping-outline" label="Bought" value={String(buyer.totalOrders || buyer.orderCount || buyer.itemsBought || 0)} onPress={() => navigation.navigate('AccountSection', { section: 'bought' })} />
          </View>
          <Card>
            <Txt variant="h3">Revenue</Txt>
            <Txt variant="small">Sales by {period === 'year' ? 'month' : 'day'}</Txt>
            <BarChart points={(series as Row[]).map(point => ({ label: String(point.label || ''), revenue: Number(point.revenue) || 0, orders: Number(point.orders) || 0 }))} />
          </Card>
          {Object.keys(status).length ? (
            <Card>
              <Txt variant="h3">Orders by status</Txt>
              <View style={styles.statusWrap}>
                {Object.entries(status).map(([key, count]) => (
                  <StatusPill key={key} label={`${orderStatus(key).label} · ${count}`} tone={orderStatus(key).tone} />
                ))}
              </View>
            </Card>
          ) : null}
          {data.messaging ? (
            <ListGroup>
              <ListRow icon="message-text-outline" title="Messages" subtitle={`${data.messaging.conversationCount || 0} conversations`} badge={Number(data.messaging.unreadCount) || 0} onPress={() => navigation.navigate('Messages')} />
              <ListRow icon="tag-outline" title="Live listings" value={String(data.listings?.live ?? 0)} onPress={() => navigation.navigate('AccountSection', { section: 'listings' })} last />
            </ListGroup>
          ) : null}
          {activity.length ? (
            <ListGroup title="Recent activity">
              {activity.slice(0, 6).map((item, index) => (
                <ListRow
                  key={String(item._id || index)}
                  icon="lightning-bolt-outline"
                  title={String(item.productName || item.title || item.message || 'Order update')}
                  subtitle={[orderStatus(item.status).label, timeAgo(item.createdAt || item.date)].filter(Boolean).join(' · ')}
                  value={item.amount || item.totalProductCost ? money(item.amount || item.totalProductCost) : undefined}
                  chevron={false}
                  last={index === Math.min(activity.length, 6) - 1}
                />
              ))}
            </ListGroup>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Earnings                                                            */
/* ------------------------------------------------------------------ */

export function EarningsPanel() {
  const resource = useResource(fetchEarnings);
  const data = (resource.data || {}) as Row;
  const recent = (data.recentOrders || []) as Row[];
  return (
    <View style={styles.stack}>
      <ResourceState {...resource} skeleton="list" />
      {resource.data ? (
        <>
          <Card tone="dark" style={styles.earnHero}>
            <Txt variant="eyebrow" color={colors.lilac}>
              Total earned
            </Txt>
            <Text style={styles.earnValue}>{money(data.totalEarned)}</Text>
            <Txt variant="small" color="rgba(255,255,255,0.75)">
              Across {data.orderCount || 0} orders. Funds release from escrow after delivery.
            </Txt>
          </Card>
          <View style={styles.statGrid}>
            <StatCard icon="timer-sand" label="In escrow" value={money(data.pendingEscrow)} />
            <StatCard icon="check-circle-outline" label="Released" value={money(data.releasedEscrow)} />
            <StatCard icon="alert-circle-outline" label="Disputed" value={money(data.disputedAmount)} />
            <StatCard icon="receipt" label="Orders" value={String(data.orderCount || 0)} />
          </View>
          {recent.length ? (
            <ListGroup title="Recent orders">
              {recent.map((order, index) => (
                <ListRow
                  key={String(order._id || index)}
                  icon="receipt"
                  title={String(order.productName || order.orderNumber || `Order ${String(order._id || '').slice(-6)}`)}
                  subtitle={orderStatus(order.status || order.escrowStatus).label}
                  value={money(order.amount || order.totalAmount || order.sellerProfit)}
                  chevron={false}
                  last={index === recent.length - 1}
                />
              ))}
            </ListGroup>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export function orderImage(order: Row) {
  const images = order.productImages || order.images || order.product?.images;
  const first = Array.isArray(images) ? images[0] : images;
  return typeof first === 'string' ? first : first?.url || '';
}

export function OrdersPanel({ user, kind }: { user: SessionUser; kind: 'bought' | 'sold' }) {
  const navigation = useNav();
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const resource = useResource(useCallback(() => (kind === 'sold' ? fetchSold(user.charityId || user.id) : fetchBought(user.id)), [kind, user.id, user.charityId]));
  const rows = (resource.data || []) as Row[];
  const doneStates = ['Delivered', 'SalesProceeds', 'OrderCancel'];
  const shown = rows.filter(row => (filter === 'all' ? true : filter === 'done' ? doneStates.includes(String(row.status)) : !doneStates.includes(String(row.status))));
  return (
    <View style={styles.stack}>
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All', count: rows.length },
          { id: 'open', label: kind === 'sold' ? 'To ship' : 'On the way' },
          { id: 'done', label: 'Completed' },
        ]}
      />
      <ResourceState
        {...resource}
        skeleton="list"
        empty={!shown.length}
        icon={kind === 'sold' ? 'package-variant' : 'shopping-outline'}
        title={kind === 'sold' ? 'No sales yet' : 'No purchases yet'}
        body={kind === 'sold' ? 'When someone buys your item it shows here, ready to ship.' : 'Items you buy appear here with tracking and receipts.'}
        action={kind === 'sold' ? 'List an item' : 'Start shopping'}
        onAction={() => (kind === 'sold' ? navigation.navigate('Sell') : navigation.navigate('Shop'))}
      />
      {shown.map((order, index) => {
        const status = orderStatus(order.status);
        const id = String(order.orderId || order._id || '');
        const image = orderImage(order);
        return (
          <Pressable
            key={`${id}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`${order.productName || 'Order'}, ${status.label}`}
            onPress={() => navigation.navigate('OrderDetail', { orderId: id, kind, order })}
            style={({ pressed }) => [styles.orderCard, pressed && styles.pressed]}
          >
            {image ? (
              <Image source={{ uri: image }} style={styles.orderImage} />
            ) : (
              <View style={[styles.orderImage, styles.orderPlaceholder]}>
                <Icon name="package-variant" size={26} color={colors.primary} />
              </View>
            )}
            <View style={styles.flex}>
              <Text numberOfLines={1} style={styles.orderTitle}>
                {order.productName || 'Order'}
              </Text>
              <Text numberOfLines={1} style={styles.orderMeta}>
                {kind === 'sold' ? `To ${order.buyerName || 'buyer'}` : `From ${order.sellerName || order.charityName || 'seller'}`}
                {order.orderDate || order.createdAt ? ` · ${timeAgo(order.orderDate || order.createdAt)}` : ''}
              </Text>
              <View style={styles.orderFoot}>
                <StatusPill label={status.label} tone={status.tone} />
                <Text style={styles.orderPrice}>{money(order.totalProductCost || order.price)}</Text>
              </View>
            </View>
            <Icon name="chevron-right" size={22} color={colors.faint} />
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Security: two-step sign-in and sessions                             */
/* ------------------------------------------------------------------ */

export function SecurityTools({ user }: { user: SessionUser }) {
  const dispatch = useAppDispatch();
  const resource = useResource(fetchMfa);
  const action = useAction();
  const [mode, setMode] = useState<'idle' | 'totp' | 'email' | 'disable' | 'codes'>('idle');
  const [qr, setQr] = useState<{ qrCode?: string; secret?: string }>({});
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string[]>([]);
  const status = resource.data;
  const reset = () => {
    setMode('idle');
    setCode('');
  };
  return (
    <View style={styles.stack}>
      <ResourceState loading={resource.loading && !status} error={resource.error} reload={resource.reload} skeleton="list" />
      {status ? (
        <Card>
          <View style={styles.secHead}>
            <View style={[styles.secIcon, status.enabled && styles.secIconOn]}>
              <Icon name={status.enabled ? 'shield-check' : 'shield-outline'} size={24} color={status.enabled ? colors.white : colors.primary} />
            </View>
            <View style={styles.flex}>
              <Txt variant="h3">Two-step sign-in</Txt>
              <Txt variant="small">{status.enabled ? `On · ${status.method === 'totp' ? 'Authenticator app' : 'Email code'}` : 'Off · add a second step to protect your account'}</Txt>
            </View>
            <StatusPill label={status.enabled ? 'On' : 'Off'} tone={status.enabled ? 'ok' : 'neutral'} />
          </View>
          {status.enabled && typeof status.recoveryCodesLeft === 'number' ? <KeyValue label="Recovery codes left" value={String(status.recoveryCodesLeft)} last /> : null}
        </Card>
      ) : null}
      {action.status}
      {recovery.length ? (
        <Card tone="soft">
          <Txt variant="h3">Save your recovery codes</Txt>
          <Txt variant="small">Each code works once if you lose your phone or email. They will not be shown again.</Txt>
          <View style={styles.codes}>
            {recovery.map(item => (
              <Text key={item} selectable style={styles.code}>
                {item}
              </Text>
            ))}
          </View>
          <Button label="I've saved them" size="md" onPress={() => setRecovery([])} />
        </Card>
      ) : null}
      {status && !status.enabled && mode === 'idle' ? (
        <>
          <Button
            label="Use an authenticator app"
            icon="cellphone-key"
            loading={action.busy}
            onPress={() =>
              action.run(async () => {
                setQr(await startTotp());
                setMode('totp');
              }, 'Scan the code, then enter the 6 digits.')
            }
          />
          <Button
            label="Use email codes"
            tone="ghost"
            icon="email-outline"
            loading={action.busy}
            onPress={() =>
              action.run(async () => {
                await sendMfaEmail('enable');
                setMode('email');
              }, `We sent a code to ${user.email || 'your email'}.`)
            }
          />
        </>
      ) : null}
      {mode === 'totp' ? (
        <Card>
          <Txt variant="h3">Scan with your authenticator</Txt>
          {qr.qrCode ? <Image source={{ uri: qr.qrCode }} style={styles.qr} /> : null}
          {qr.secret ? (
            <Txt variant="small" selectable center>
              Or enter this key: {qr.secret}
            </Txt>
          ) : null}
        </Card>
      ) : null}
      {mode !== 'idle' ? (
        <Card>
          <Txt variant="h3">{mode === 'disable' ? 'Confirm to turn off' : mode === 'codes' ? 'Confirm to get new codes' : 'Enter the 6-digit code'}</Txt>
          <CodeInput value={code} onChange={setCode} />
          <Button
            label={mode === 'disable' ? 'Turn off two-step sign-in' : mode === 'codes' ? 'Get new recovery codes' : 'Turn on'}
            tone={mode === 'disable' ? 'danger' : 'primary'}
            loading={action.busy}
            disabled={code.length < 6}
            onPress={() =>
              action.run(async () => {
                if (mode === 'totp' || mode === 'email') {
                  const result = mode === 'totp' ? await enableTotp(code) : await enableEmailMfa(code);
                  setRecovery(result.recoveryCodes || []);
                  if (result.session?.token) {
                    setApiTokens(result.session.token, result.session.refreshToken);
                    const updated = { ...user, token: result.session.token, refreshToken: result.session.refreshToken || user.refreshToken };
                    await saveSession(updated);
                    dispatch(setUser(updated));
                  }
                } else if (mode === 'disable') {
                  await disableMfa(code);
                } else {
                  const result = await newRecoveryCodes(code);
                  setRecovery(result.recoveryCodes || []);
                }
                reset();
                await resource.reload();
              }, mode === 'disable' ? 'Two-step sign-in is off.' : mode === 'codes' ? 'New recovery codes are ready.' : 'Two-step sign-in is on.')
            }
          />
          <Button label="Cancel" tone="link" onPress={reset} />
        </Card>
      ) : null}
      {status?.enabled && mode === 'idle' ? (
        <ListGroup>
          <ListRow
            icon="key-variant"
            title="New recovery codes"
            onPress={() => {
              if (status.method === 'email') action.run(() => sendMfaEmail('manage').then(() => undefined), 'We emailed you a code.');
              setMode('codes');
            }}
          />
          <ListRow
            icon="shield-off-outline"
            title="Turn off two-step sign-in"
            danger
            last
            onPress={() => {
              if (status.method === 'email') action.run(() => sendMfaEmail('manage').then(() => undefined), 'We emailed you a code.');
              setMode('disable');
            }}
          />
        </ListGroup>
      ) : null}
      <ListGroup title="Sessions">
        <ListRow
          icon="logout-variant"
          title="Sign out other devices"
          subtitle="Keeps you signed in here only"
          last
          onPress={() =>
            action.run(async () => {
              const result = await revokeOtherSessions();
              if (result.token) {
                setApiTokens(result.token, result.refreshToken);
                const updated = { ...user, token: result.token, refreshToken: result.refreshToken || user.refreshToken };
                await saveSession(updated);
                dispatch(setUser(updated));
              }
            }, 'Other devices are signed out.')
          }
        />
      </ListGroup>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Social posting                                                      */
/* ------------------------------------------------------------------ */

const PLATFORMS = [
  { id: 'facebook', label: 'Facebook', icon: 'facebook' },
  { id: 'instagram', label: 'Instagram', icon: 'instagram' },
  { id: 'twitter', label: 'X', icon: 'twitter' },
  { id: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
];

export function SocialTools() {
  const activity = useResource(fetchSocialActivity);
  const listings = useResource(fetchMyListings);
  const action = useAction();
  const [productId, setProductId] = useState('');
  const [platforms, setPlatforms] = useState<string[]>(['facebook']);
  const [when, setWhen] = useState('');
  const [caption, setCaption] = useState('');
  const flip = (id: string) => setPlatforms(platforms.includes(id) ? platforms.filter(item => item !== id) : [...platforms, id]);
  const products = listings.data || [];
  return (
    <View style={styles.stack}>
      <Card>
        <Txt variant="h3">Share a listing</Txt>
        <Txt variant="small">Post now or schedule to your connected accounts.</Txt>
        {listings.loading && !listings.data ? <ListSkeleton rows={1} /> : null}
        {!listings.loading && !products.length ? <Notice tone="info" text="List an item first, then share it here." /> : null}
        <ChipRow style={styles.noPad}>
          {products.map(product => (
            <Chip key={String(product._id)} label={String(product.name || 'Listing').slice(0, 24)} active={productId === product._id} onPress={() => setProductId(String(product._id))} />
          ))}
        </ChipRow>
        <View style={styles.statusWrap}>
          {PLATFORMS.map(platform => (
            <Chip key={platform.id} icon={platform.icon} label={platform.label} active={platforms.includes(platform.id)} onPress={() => flip(platform.id)} />
          ))}
        </View>
        <Field label="Caption (optional)" value={caption} onChangeText={setCaption} multiline />
        <Field label="Schedule for (optional)" value={when} onChangeText={setWhen} placeholder="2026-12-24 18:00" hint="Leave empty to post now." />
        {action.status}
        <Button
          label={when ? 'Schedule post' : 'Post now'}
          icon={when ? 'calendar-clock' : 'send'}
          disabled={!productId || !platforms.length}
          loading={action.busy}
          onPress={() =>
            action.run(async () => {
              if (when) {
                const date = new Date(when.replace(' ', 'T'));
                if (Number.isNaN(date.getTime()) || date.getTime() < Date.now()) throw new Error('Choose a future date and time.');
                await scheduleSocial(productId, platforms, date.toISOString(), caption);
              } else await postToSocial(productId, platforms);
              setWhen('');
              setCaption('');
              await activity.reload();
            }, when ? 'Post scheduled.' : 'Posting now.')
          }
        />
      </Card>
      <ResourceState loading={activity.loading && !activity.data} error={activity.error} reload={activity.reload} skeleton="list" />
      {activity.data?.scheduled.length ? (
        <ListGroup title="Scheduled">
          {activity.data.scheduled.map((post, index) => (
            <ListRow
              key={String(post._id)}
              icon="calendar-clock"
              title={String(post.product?.name || post.caption || 'Scheduled post')}
              subtitle={`${(post.platforms || []).join(', ')} · ${post.scheduledFor ? new Date(post.scheduledFor).toLocaleString() : ''}`}
              chevron={false}
              last={index === (activity.data?.scheduled.length || 0) - 1}
              right={<Button label="Cancel" size="sm" tone="danger" onPress={() => action.run(async () => { await cancelSocial(String(post._id)); await activity.reload(); }, 'Post cancelled.')} />}
            />
          ))}
        </ListGroup>
      ) : null}
      {activity.data?.logs.length ? (
        <ListGroup title="History">
          {activity.data.logs.slice(0, 15).map((log, index, list) => (
            <ListRow
              key={String(log._id || index)}
              icon={log.status === 'failed' ? 'alert-circle-outline' : 'check-circle-outline'}
              danger={log.status === 'failed'}
              title={String(log.platform || 'Post')}
              subtitle={[log.status, timeAgo(log.createdAt), log.error].filter(Boolean).join(' · ')}
              chevron={false}
              last={index === list.length - 1}
            />
          ))}
        </ListGroup>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* My stories                                                          */
/* ------------------------------------------------------------------ */

export function StoriesPanel() {
  const navigation = useNav();
  const resource = useResource(fetchMyStories);
  const stories = resource.data || [];
  return (
    <View style={styles.stack}>
      <Button label="Share a new story" icon="plus" onPress={() => navigation.navigate('ReelComposer')} />
      <ResourceState {...resource} skeleton="list" empty={!stories.length} icon="play-box-multiple-outline" title="No stories yet" body="Photos and videos you share appear here and on the home page." />
      <View style={styles.storyGrid}>
        {stories.map(story => (
          <Pressable key={story._id || story.slug} accessibilityRole="button" accessibilityLabel={story.title} onPress={() => navigation.navigate('Reels', { item: story.slug })} style={styles.storyTile}>
            {storyPoster(story) ? (
              <Image source={{ uri: storyPoster(story) }} style={StyleSheet.absoluteFill} />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.orderPlaceholder]}>
                <Icon name="play" size={30} color={colors.primary} />
              </View>
            )}
            <View style={styles.storyShade}>
              <Text numberOfLines={2} style={styles.storyTitle}>
                {story.title}
              </Text>
              <Text style={styles.storyMeta}>
                {story.status || 'Live'}
                {Number(story.viewCount) ? ` · ${story.viewCount} views` : ''}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function EmptyPanel({ title, body }: { title: string; body: string }) {
  return <Empty icon="tools" title={title} body={body} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: 14 },
  noPad: { paddingHorizontal: 0 },
  pressed: { opacity: 0.9 },
  photoCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  photoButton: { alignSelf: 'flex-start', marginTop: 8 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chart: { height: 160, flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 16 },
  barCol: { flex: 1, alignItems: 'center', gap: 6, height: '100%' },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end', backgroundColor: colors.primaryWash, borderRadius: 8, overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: colors.primary, borderRadius: 8 },
  barLabel: { ...type.caption, fontSize: 9.5 },
  statusWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  earnHero: { gap: 6 },
  earnValue: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48, color: colors.white },
  orderCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  orderImage: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  orderPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  orderTitle: { ...type.bodyStrong },
  orderMeta: { ...type.small },
  orderFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  orderPrice: { ...type.price, fontSize: 15 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  secIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  secIconOn: { backgroundColor: colors.ok },
  codes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  code: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, letterSpacing: 1 },
  qr: { width: 200, height: 200, alignSelf: 'center', marginVertical: 12 },
  storyGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  storyTile: { width: '48.5%', aspectRatio: 0.66, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primarySoft },
  storyShade: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: 'rgba(20,4,32,0.55)' },
  storyTitle: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13 },
  storyMeta: { color: '#EEDDF6', fontFamily: fonts.regular, fontSize: 11, textTransform: 'capitalize' },
});
