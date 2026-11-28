import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Loading, Notice, Screen } from '../components/ui';
import { colors, space } from '../theme';
import { fetchAdminPanels, fetchPendingCharities } from '../services/commerce';
import { errorMessage } from '../services/api';

const PANEL_LABELS: Record<string, string> = {
  analytics: 'Analytics',
  account: 'Account',
  review: 'Review listings',
  'product-reviews': 'Product reviews',
  promoted: 'Promoted',
  operations: 'Operations',
  'charity-import': 'Listed charities',
  blog: 'Blog',
  events: 'Events',
  finance: 'Finance',
  team: 'Team',
  audit: 'Audit log',
  gallery: 'Gallery',
  'affiliate-import': 'Affiliate import',
  'social-posting': 'Social posting',
};

const GROUPS = [
  { label: 'Marketplace', ids: ['review', 'product-reviews', 'promoted'] },
  { label: 'Content', ids: ['blog', 'events', 'gallery', 'social-posting'] },
  { label: 'Imports', ids: ['charity-import', 'affiliate-import'] },
  { label: 'Platform', ids: ['operations', 'finance', 'team', 'audit'] },
];

export function AdminScreen() {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [role, setRole] = useState('');
  const [pending, setPending] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchAdminPanels().then(data => {
        const body = data as { role?: string; permissions?: string[] };
        setRole(String(body.role || ''));
        setPermissions(Array.isArray(body.permissions) ? body.permissions : []);
      }),
      fetchPendingCharities().then(setPending).catch(() => undefined),
    ])
      .catch(reason => setError(errorMessage(reason, 'Admin tools are only available to admin accounts.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Admin</Text>
        <Text style={styles.body}>{role ? role.replace(/_/g, ' ') : 'The same panels as the website admin.'}</Text>
        {error ? <Notice text={error} /> : null}
        {loading ? <Loading /> : null}
        <Text style={styles.heading}>Charities to review</Text>
        {pending.length ? pending.map(charity => (
          <View key={String(charity._id)} style={styles.card}>
            <Text style={styles.cardTitle}>{String(charity.charityName || 'Charity')}</Text>
          </View>
        )) : <Text style={styles.body}>No charities are waiting for approval.</Text>}
        {GROUPS.map(group => {
          const open = group.ids.filter(id => permissions.includes(id));
          if (!open.length && permissions.length) return null;
          const shown = permissions.length ? open : group.ids;
          return (
            <View key={group.label}>
              <Text style={styles.heading}>{group.label}</Text>
              {shown.map(id => (
                <View key={id} style={styles.card}>
                  <Text style={styles.cardTitle}>{PANEL_LABELS[id] || id}</Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.screen },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  heading: { marginTop: 16, fontWeight: '700', color: colors.ink },
  body: { color: colors.body, lineHeight: 22, marginTop: 8 },
  card: { marginTop: 8, padding: 12, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  cardTitle: { fontWeight: '700', color: colors.ink },
});
