import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, Empty, Field, Notice, Screen } from '../components/ui';
import { ResourceState } from '../components/ResourceState';
import { useResource } from '../hooks/useResource';
import { colors, space } from '../theme';
import { fetchAdminPanels } from '../services/commerce';
import { api, errorMessage, listOf } from '../services/api';
import { useAppSelector } from '../store';
import { money } from '../lib/money';

type Row = Record<string, any>;
type Panel = {
  id: string;
  label: string;
  permission: string;
  path: string;
  key: string;
};
const PANELS: Panel[] = [
  {
    id: 'finance',
    label: 'Finance',
    permission: 'finance',
    path: '/order/admin/sales-total',
    key: 'summary',
  },
  {
    id: 'failed',
    label: 'Failed payments',
    permission: 'finance',
    path: '/order/admin/failed-payments',
    key: 'orders',
  },
  {
    id: 'promoted',
    label: 'Promoted',
    permission: 'promoted',
    path: '/products/all',
    key: 'products',
  },
  {
    id: 'review',
    label: 'Listings',
    permission: 'review',
    path: '/products/admin/pending-review',
    key: 'products',
  },
  {
    id: 'reviews',
    label: 'Reviews',
    permission: 'product-reviews',
    path: '/products/admin/reviews/pending',
    key: 'reviews',
  },
  {
    id: 'orders',
    label: 'Orders',
    permission: 'operations',
    path: '/admin/operations/orders',
    key: 'orders',
  },
  {
    id: 'disputes',
    label: 'Disputes',
    permission: 'operations',
    path: '/admin/operations/disputes',
    key: 'disputes',
  },
  {
    id: 'escrow',
    label: 'Escrow',
    permission: 'operations',
    path: '/admin/operations/escrow',
    key: 'ready',
  },
  {
    id: 'charities',
    label: 'Charities',
    permission: 'charity-import',
    path: '/admin/charities/pending-approval',
    key: 'charities',
  },
  {
    id: 'blog',
    label: 'Journal',
    permission: 'blog',
    path: '/blog/admin/all',
    key: 'posts',
  },
  {
    id: 'events',
    label: 'Events',
    permission: 'events',
    path: '/events/admin/all',
    key: 'events',
  },
  {
    id: 'team',
    label: 'Team',
    permission: 'team',
    path: '/admin/team',
    key: 'team',
  },
  {
    id: 'audit',
    label: 'Audit log',
    permission: 'audit',
    path: '/admin/audit-logs',
    key: 'logs',
  },
];

export function AdminScreen() {
  const user = useAppSelector(state => state.session.user);
  const allowed = Boolean(
    user && (user.role === 'ADMIN' || user.role.endsWith('_ADMIN')),
  );
  const permissions = useResource(fetchAdminPanels, allowed);
  const [selected, setSelected] = useState('review');
  const panels = PANELS.filter(panel =>
    permissions.data?.permissions?.includes(panel.permission),
  );
  const panel = panels.find(item => item.id === selected) || panels[0];
  const [page, setPage] = useState(1);
  const resource = useResource(
    useCallback(async () => {
      if (!panel) return { rows: [] as Row[], total: 0 };
      const response = await api
        .get(panel.path, { params: { page, limit: 25 } })
        .catch(error => {
          if (
            panel.id === 'charities' &&
            error.response?.status === 404 &&
            error.response?.data?.message ===
              'No charities are pending approval.'
          )
            return { data: [] };
          throw error;
        });
      const data = response.data;
      const rows =
        panel.id === 'finance'
          ? [{ _id: 'finance', title: 'Platform sales', ...data }]
          : listOf<Row>(data, panel.key);
      return { rows, total: Number(data.total || rows.length) };
    }, [panel, page]),
    allowed && Boolean(panel),
  );
  if (!allowed)
    return (
      <Screen>
        <Empty
          title="Admin access required"
          body="Sign in with an authorised admin account to open this workspace."
        />
      </Screen>
    );
  return (
    <Screen refreshing={resource.loading} onRefresh={resource.reload}>
      <View style={styles.pad}>
        <Text style={styles.eyebrow}>ANGELPAGE WORKSPACE</Text>
        <Text style={styles.title}>Manage with purpose</Text>
        <Text style={styles.body}>
          Review submissions and manage orders from your phone.
        </Text>
        <ResourceState {...permissions} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {panels.map(item => (
            <Chip
              key={item.id}
              label={item.label}
              active={panel?.id === item.id}
              onPress={() => {
                setSelected(item.id);
                setPage(1);
              }}
            />
          ))}
        </ScrollView>
        {!permissions.loading && !permissions.error && !panels.length ? (
          <Empty
            title="No mobile panels available"
            body="Your current admin permissions do not include these tools."
          />
        ) : null}
        {panel ? (
          <>
            <Text style={styles.heading}>{panel.label}</Text>
            <ResourceState
              {...resource}
              empty={!resource.data?.rows.length}
              title="All caught up"
              body="There are no records in this queue."
            />
            {!resource.loading && !resource.error
              ? resource.data?.rows.map((row, index) => (
                  <AdminRecord
                    key={String(row._id || row.id || index)}
                    row={row}
                    panel={panel.id}
                    reload={resource.reload}
                  />
                ))
              : null}
            {resource.data &&
            resource.data.total > 25 &&
            ['orders', 'audit'].includes(panel.id) ? (
              <View style={styles.tabs}>
                <Button
                  label="Previous"
                  tone="ghost"
                  disabled={page === 1}
                  onPress={() => setPage(page - 1)}
                />
                <Button
                  label="Next"
                  tone="ghost"
                  disabled={page * 25 >= resource.data.total}
                  onPress={() => setPage(page + 1)}
                />
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function AdminRecord({
  row,
  panel,
  reload,
}: {
  row: Row;
  panel: string;
  reload: () => void;
}) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const id = String(row._id || row.id || '');
  const mutate = (
    label: string,
    path: string,
    body: Record<string, unknown>,
    method: 'patch' | 'post' = 'patch',
  ) =>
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
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>
        {String(
          row.name ||
            row.title ||
            row.charityName ||
            row.orderNumber ||
            row.email ||
            row.action ||
            `Record ${id.slice(-6)}`,
        )}
      </Text>
      {row.status || row.role ? (
        <Text style={styles.status}>
          {String(row.status || row.role).replace(/_/g, ' ')}
        </Text>
      ) : null}
      {row.comment || row.excerpt || row.description ? (
        <Text style={styles.body}>
          {String(row.comment || row.excerpt || row.description)}
        </Text>
      ) : null}
      {panel === 'finance' ? (
        <>
          <Text style={styles.heading}>
            Revenue {money(row.totalRevenue || 0)}
          </Text>
          <Text style={styles.body}>
            {Number(row.soldItemsCount || 0)} items sold ·{' '}
            {Number(row.salesChange || 0).toFixed(1)}% change
          </Text>
        </>
      ) : null}
      {panel === 'promoted' ? (
        <Button
          label={row.isPromoted ? 'Remove promotion' : 'Promote listing'}
          disabled={busy}
          tone="ghost"
          onPress={() =>
            mutate('Update promotion', `/products/${id}/promoted`, {
              isPromoted: !row.isPromoted,
            })
          }
        />
      ) : null}
      {row.grandTotal != null ? (
        <Text style={styles.body}>Order total {money(row.grandTotal)}</Text>
      ) : null}
      {row.paymentStatus ? (
        <Text style={styles.body}>Payment: {String(row.paymentStatus)}</Text>
      ) : null}
      {row.createdAt ? (
        <Text style={styles.body}>
          {new Date(String(row.createdAt)).toLocaleString()}
        </Text>
      ) : null}
      {error ? <Notice text={error} /> : null}
      {panel === 'review' || panel === 'reviews' ? (
        <>
          <Field
            label="Review note"
            value={note}
            onChangeText={setNote}
            multiline
          />
          <Button
            label="Approve"
            disabled={busy}
            onPress={() =>
              mutate(
                'Approve',
                panel === 'review'
                  ? `/products/${id}/review`
                  : `/products/admin/reviews/${id}`,
                { action: 'approve', reason: note, adminNote: note },
              )
            }
          />
          <Button
            label="Reject"
            tone="ghost"
            disabled={busy || !note.trim()}
            onPress={() =>
              mutate(
                'Reject',
                panel === 'review'
                  ? `/products/${id}/review`
                  : `/products/admin/reviews/${id}`,
                { action: 'reject', reason: note, adminNote: note },
              )
            }
          />
        </>
      ) : null}
      {(panel === 'blog' || panel === 'events') &&
      row.status !== 'published' ? (
        <Button
          label="Publish"
          disabled={busy}
          onPress={() => mutate('Publish', `/${panel}/${id}/publish`, {})}
        />
      ) : null}
      {panel === 'escrow' ? (
        <Button
          label="Release escrow"
          disabled={busy}
          onPress={() =>
            mutate(
              'Release funds',
              `/admin/operations/escrow/${id}/release`,
              {},
              'post',
            )
          }
        />
      ) : null}
      {panel === 'disputes' ? (
        <>
          <Field
            label="Resolution notes"
            value={note}
            onChangeText={setNote}
            multiline
          />
          <Button
            label="Resolve dispute"
            disabled={busy || !note.trim()}
            onPress={() =>
              mutate(
                'Resolve dispute',
                `/admin/operations/disputes/${id}/resolve`,
                { resolution: note, releaseEscrow: false },
                'post',
              )
            }
          />
        </>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  pad: { padding: space.screen },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: '700',
    color: colors.primary,
    marginVertical: 12,
  },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { color: colors.body, lineHeight: 23, marginVertical: 8 },
  status: { color: colors.primary, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 8, paddingVertical: 16 },
  card: {
    marginTop: 12,
    padding: 18,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
});
