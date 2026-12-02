import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Button, Card, Empty, Field, KeyValue, ListSkeleton, Notice, Screen, StatusPill, Txt } from '../components/ui';
import { ResourceState } from '../components/ResourceState';
import { useResource } from '../hooks/useResource';
import { colors, fonts, radius, shadow, space } from '../theme';
import { fetchAdminPanels } from '../services/commerce';
import { api, errorMessage, listOf } from '../services/api';
import { useAppSelector } from '../store';
import { money } from '../lib/money';

type Row = Record<string, any>;
type Panel = {
  id: string;
  label: string;
  icon: string;
  permission: string;
  path: string;
  key: string;
};

const PANELS: Panel[] = [
  {
    id: 'finance',
    icon: 'finance',
    label: 'Finance',
    permission: 'finance',
    path: '/order/admin/sales-total',
    key: 'summary',
  },
  {
    id: 'failed',
    icon: 'credit-card-off-outline',
    label: 'Failed payments',
    permission: 'finance',
    path: '/order/admin/failed-payments',
    key: 'orders',
  },
  {
    id: 'promoted',
    icon: 'star-circle-outline',
    label: 'Promoted',
    permission: 'promoted',
    path: '/products/all',
    key: 'products',
  },
  {
    id: 'review',
    icon: 'tag-search-outline',
    label: 'Listings',
    permission: 'review',
    path: '/products/admin/pending-review',
    key: 'products',
  },
  {
    id: 'reviews',
    icon: 'star-check-outline',
    label: 'Reviews',
    permission: 'product-reviews',
    path: '/products/admin/reviews/pending',
    key: 'reviews',
  },
  {
    id: 'orders',
    icon: 'package-variant-closed',
    label: 'Orders',
    permission: 'operations',
    path: '/admin/operations/orders',
    key: 'orders',
  },
  {
    id: 'disputes',
    icon: 'alert-octagon-outline',
    label: 'Disputes',
    permission: 'operations',
    path: '/admin/operations/disputes',
    key: 'disputes',
  },
  {
    id: 'escrow',
    icon: 'safe-square-outline',
    label: 'Escrow',
    permission: 'operations',
    path: '/admin/operations/escrow',
    key: 'ready',
  },
  {
    id: 'charities',
    icon: 'hand-heart-outline',
    label: 'Charities',
    permission: 'charity-import',
    path: '/admin/charities/pending-approval',
    key: 'charities',
  },
  {
    id: 'blog',
    icon: 'book-open-page-variant-outline',
    label: 'Journal',
    permission: 'blog',
    path: '/blog/admin/all',
    key: 'posts',
  },
  {
    id: 'events',
    icon: 'calendar-heart',
    label: 'Events',
    permission: 'events',
    path: '/events/admin/all',
    key: 'events',
  },
  {
    id: 'team',
    icon: 'account-group-outline',
    label: 'Team',
    permission: 'team',
    path: '/admin/team',
    key: 'team',
  },
  {
    id: 'audit',
    icon: 'clipboard-text-clock-outline',
    label: 'Audit log',
    permission: 'audit',
    path: '/admin/audit-logs',
    key: 'logs',
  },
];

export function AdminScreen() {
  const user = useAppSelector(state => state.session.user);
  const allowed = Boolean(user && (user.role === 'ADMIN' || user.role.endsWith('_ADMIN')));
  const permissions = useResource(fetchAdminPanels, allowed);
  const [selected, setSelected] = useState('review');
  const panels = PANELS.filter(panel => permissions.data?.permissions?.includes(panel.permission));
  const panel = panels.find(item => item.id === selected) || panels[0];
  const [page, setPage] = useState(1);
  const resource = useResource(
    useCallback(async () => {
      if (!panel) return { rows: [] as Row[], total: 0 };
      const response = await api.get(panel.path, { params: { page, limit: 25 } }).catch(error => {
        if (panel.id === 'charities' && error.response?.status === 404 && error.response?.data?.message === 'No charities are pending approval.') return { data: [] };
        throw error;
      });
      const data = response.data;
      const rows = panel.id === 'finance' ? [{ _id: 'finance', title: 'Platform sales', ...data }] : listOf<Row>(data, panel.key);
      return { rows, total: Number(data.total || rows.length) };
    }, [panel, page]),
    allowed && Boolean(panel),
  );
  if (!allowed)
    return (
      <Screen title="Admin">
        <Empty icon="shield-lock-outline" title="Admin access required" body="Sign in with an authorised admin account to open this workspace." />
      </Screen>
    );
  const rows = resource.data?.rows || [];
  return (
    <Screen title="Admin console" refreshing={resource.loading && Boolean(resource.data)} onRefresh={resource.reload}>
      <View style={styles.pad}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Icon name="shield-crown-outline" size={26} color={colors.white} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.heroTitle}>Manage with purpose</Text>
            <Text style={styles.heroBody}>Review submissions and manage orders from your phone.</Text>
          </View>
        </View>
        <ResourceState {...permissions} skeleton="list" />
        {panels.length ? (
          <View style={styles.grid}>
            {panels.map(item => {
              const on = panel?.id === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    setSelected(item.id);
                    setPage(1);
                  }}
                  style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && styles.pressed]}
                >
                  <Icon name={item.icon} size={22} color={on ? colors.white : colors.primary} />
                  <Text style={[styles.tileText, on && styles.tileTextOn]} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {!permissions.loading && !permissions.error && !panels.length ? <Empty icon="tools" title="No mobile panels available" body="Your current admin permissions do not include these tools." /> : null}
        {panel ? (
          <>
            <View style={styles.queueHead}>
              <Txt variant="h2">{panel.label}</Txt>
              {resource.data ? <StatusPill label={`${resource.data.total} ${resource.data.total === 1 ? 'record' : 'records'}`} tone="brand" /> : null}
            </View>
            {resource.loading && !resource.data ? <ListSkeleton rows={3} /> : null}
            <ResourceState loading={false} error={resource.error} reload={resource.reload} empty={!resource.loading && !resource.error && !rows.length} icon="check-all" title="All caught up" body="There are no records in this queue." />
            {!resource.error ? rows.map((row, index) => <AdminRecord key={String(row._id || row.id || index)} row={row} panel={panel.id} reload={resource.reload} />) : null}
            {resource.data && resource.data.total > 25 && ['orders', 'audit'].includes(panel.id) ? (
              <View style={styles.pager}>
                <Button label="Previous" tone="ghost" size="md" disabled={page === 1} onPress={() => setPage(page - 1)} />
                <Txt variant="caption">Page {page}</Txt>
                <Button label="Next" tone="ghost" size="md" disabled={page * 25 >= resource.data.total} onPress={() => setPage(page + 1)} />
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function AdminRecord({ row, panel, reload }: { row: Row; panel: string; reload: () => void }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const id = String(row._id || row.id || '');
  const mutate = (label: string, path: string, body: Record<string, unknown>, method: 'patch' | 'post' = 'patch') =>
    Alert.alert(`${label}?`, 'This updates the live Angelpage record.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: label,
        onPress: async () => {
          if (busy) return;
          setBusy(true);
          setError('');
          try {
            await api[method](path, body);
            reload();
          } catch (reason) {
            setError(errorMessage(reason, 'The record could not be updated.'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  const title = String(row.name || row.title || row.charityName || row.orderNumber || row.email || row.action || `Record ${id.slice(-6)}`);
  const status = row.status || row.role;
  return (
    <Card style={styles.record}>
      <View style={styles.recordHead}>
        <Txt variant="h3" style={styles.flex} numberOfLines={2}>
          {title}
        </Txt>
        {status ? <StatusPill label={String(status).replace(/_/g, ' ')} tone="brand" /> : null}
      </View>
      {row.comment || row.excerpt || row.description ? (
        <Txt variant="small" numberOfLines={4}>
          {String(row.comment || row.excerpt || row.description)}
        </Txt>
      ) : null}
      {panel === 'finance' ? (
        <View style={styles.finance}>
          <Text style={styles.financeValue}>{money(row.totalRevenue || 0)}</Text>
          <Txt variant="small">
            {Number(row.soldItemsCount || 0)} items sold · {Number(row.salesChange || 0).toFixed(1)}% change
          </Txt>
        </View>
      ) : null}
      {row.grandTotal != null || row.paymentStatus || row.createdAt ? (
        <View>
          {row.grandTotal != null ? <KeyValue label="Order total" value={money(row.grandTotal)} /> : null}
          {row.paymentStatus ? <KeyValue label="Payment" value={String(row.paymentStatus)} /> : null}
          {row.createdAt ? <KeyValue label="Created" value={new Date(String(row.createdAt)).toLocaleString()} last /> : null}
        </View>
      ) : null}
      {error ? <Notice text={error} /> : null}
      {panel === 'promoted' ? (
        <Button label={row.isPromoted ? 'Remove promotion' : 'Promote listing'} icon="star-outline" size="md" disabled={busy} tone="secondary" onPress={() => mutate('Update promotion', `/products/${id}/promoted`, { isPromoted: !row.isPromoted })} />
      ) : null}
      {panel === 'review' || panel === 'reviews' ? (
        <>
          <Field label="Review note" value={note} onChangeText={setNote} multiline hint="Required to reject." />
          <View style={styles.actions}>
            <Button
              label="Reject"
              tone="danger"
              size="md"
              disabled={busy || !note.trim()}
              onPress={() => mutate('Reject', panel === 'review' ? `/products/${id}/review` : `/products/admin/reviews/${id}`, { action: 'reject', reason: note, adminNote: note })}
              style={styles.flex}
            />
            <Button
              label="Approve"
              size="md"
              icon="check"
              disabled={busy}
              onPress={() => mutate('Approve', panel === 'review' ? `/products/${id}/review` : `/products/admin/reviews/${id}`, { action: 'approve', reason: note, adminNote: note })}
              style={styles.flex}
            />
          </View>
        </>
      ) : null}
      {(panel === 'blog' || panel === 'events') && row.status !== 'published' ? <Button label="Publish" size="md" icon="publish" disabled={busy} onPress={() => mutate('Publish', `/${panel}/${id}/publish`, {})} /> : null}
      {panel === 'escrow' ? <Button label="Release escrow" size="md" icon="lock-open-variant-outline" disabled={busy} onPress={() => mutate('Release funds', `/admin/operations/escrow/${id}/release`, {}, 'post')} /> : null}
      {panel === 'disputes' ? (
        <>
          <Field label="Resolution notes" value={note} onChangeText={setNote} multiline />
          <Button label="Resolve dispute" size="md" disabled={busy || !note.trim()} onPress={() => mutate('Resolve dispute', `/admin/operations/disputes/${id}/resolve`, { resolution: note, releaseEscrow: false }, 'post')} />
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen, paddingTop: 4 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: radius.xl, backgroundColor: colors.ink, marginBottom: 18, ...shadow.raised },
  heroIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.white },
  heroBody: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: 'rgba(255,255,255,0.72)' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.white, ...shadow.card },
  tileOn: { backgroundColor: colors.primary },
  tileText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  tileTextOn: { color: colors.white },
  queueHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 12 },
  record: { gap: 10, marginBottom: 12 },
  recordHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  finance: { gap: 4 },
  financeValue: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  actions: { flexDirection: 'row', gap: 10 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
});
