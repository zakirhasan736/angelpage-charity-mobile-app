import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, Field, Notice, ProductCard } from './ui';
import { ResourceState } from './ResourceState';
import { useResource } from '../hooks/useResource';
import { api, errorMessage } from '../services/api';
import { saveSession } from '../services/auth';
import { fetchMyListings } from '../services/commerce';
import { setUser, useAppDispatch } from '../store';
import { colors } from '../theme';
import { money } from '../lib/money';
import type { Product, SessionUser } from '../types';

type RecordData = Record<string, any>;
const profileBase = (role: string) =>
  role === 'CHARITY' ? '/charity' : role === 'ADMIN' ? '/admin' : '/users';

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const run = async (
    action: () => Promise<void>,
    success = 'Changes saved.',
  ) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNote('');
    try {
      await action();
      setNote(success);
    } catch (reason) {
      setError(errorMessage(reason, 'Your changes could not be saved.'));
    } finally {
      setBusy(false);
    }
  };
  return {
    busy,
    run,
    status: (
      <>
        {error ? <Notice text={error} /> : null}
        {note ? <Notice text={note} tone="ok" /> : null}
      </>
    ),
  };
}

export function ProfileTools({ user }: { user: SessionUser }) {
  const dispatch = useAppDispatch();
  const base = profileBase(user.role);
  const resource = useResource(
    useCallback(
      async () => (await api.get(`${base}/profile`)).data.user as RecordData,
      [base],
    ),
  );
  const action = useAction();
  const [form, setForm] = useState<Record<string, string>>({});
  const [password, setPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  useEffect(() => {
    if (resource.data)
      setForm(
        Object.fromEntries(
          ['firstName', 'lastName', 'email', 'userName', 'description'].map(
            key => [key, String(resource.data?.[key] || '')],
          ),
        ),
      );
  }, [resource.data]);
  return (
    <View style={styles.stack}>
      <ResourceState {...resource} />
      {resource.data && !resource.loading ? (
        <>
          <Text style={styles.title}>Your profile</Text>
          {action.status}
          {(
            [
              'firstName',
              'lastName',
              'email',
              'userName',
              'description',
            ] as const
          ).map((key, index) => (
            <Field
              key={key}
              label={
                ['First name', 'Last name', 'Email', 'Username', 'About you'][
                  index
                ]
              }
              value={form[key] || ''}
              keyboardType={key === 'email' ? 'email-address' : undefined}
              multiline={key === 'description'}
              onChangeText={value => setForm({ ...form, [key]: value })}
            />
          ))}
          <Button
            label="Save profile"
            loading={action.busy}
            onPress={() =>
              action.run(async () => {
                if (
                  !form.firstName?.trim() ||
                  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email || '')
                )
                  throw new Error('Enter your name and a valid email.');
                const { data } = await api.put(`${base}/profile`, form);
                const updated = {
                  ...user,
                  firstName: data.user.firstName,
                  lastName: data.user.lastName,
                  email: data.user.email,
                  name: `${data.user.firstName || ''} ${
                    data.user.lastName || ''
                  }`.trim(),
                };
                await saveSession(updated);
                dispatch(setUser(updated));
              })
            }
          />
          <Text style={styles.title}>Change password</Text>
          <Field
            label="Current password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Field
            label="New password"
            value={nextPassword}
            onChangeText={setNextPassword}
            secureTextEntry
          />
          <Button
            label="Update password"
            tone="ghost"
            loading={action.busy}
            disabled={!password || nextPassword.length < 8}
            onPress={() =>
              action.run(async () => {
                await api.put(`${base}/profile`, {
                  currentPassword: password,
                  newPassword: nextPassword,
                });
                setPassword('');
                setNextPassword('');
              }, 'Password updated.')
            }
          />
          <AddressTools
            base={base}
            addresses={resource.data.addresses || []}
            reload={resource.reload}
          />
        </>
      ) : null}
    </View>
  );
}

function AddressTools({
  base,
  addresses,
  reload,
}: {
  base: string;
  addresses: RecordData[];
  reload: () => void;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const action = useAction();
  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Saved addresses</Text>
      {action.status}
      {addresses.map(item => (
        <View key={String(item._id)} style={styles.card}>
          <Text style={styles.title}>{String(item.name || '')}</Text>
          <Text style={styles.body}>
            {[item.address, item.city, item.postcode, item.country]
              .filter(Boolean)
              .join(', ')}
          </Text>
          <Button
            label="Edit address"
            tone="ghost"
            onPress={() => {
              setEditing(String(item._id));
              setForm(
                Object.fromEntries(
                  ['name', 'address', 'city', 'postcode', 'country'].map(
                    key => [key, String(item[key] || '')],
                  ),
                ),
              );
            }}
          />
          <Button
            label="Remove address"
            tone="ghost"
            onPress={() =>
              Alert.alert('Remove address?', 'You can add it again later.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Remove',
                  style: 'destructive',
                  onPress: () =>
                    action.run(async () => {
                      await api.delete(`${base}/profile/addresses/${item._id}`);
                      reload();
                    }, 'Address removed.'),
                },
              ])
            }
          />
        </View>
      ))}
      <Text style={styles.title}>
        {editing ? 'Edit address' : 'Add an address'}
      </Text>
      {['name', 'address', 'city', 'postcode', 'country'].map(key => (
        <Field
          key={key}
          label={
            key === 'postcode'
              ? 'Postcode / ZIP'
              : key.charAt(0).toUpperCase() + key.slice(1)
          }
          value={form[key] || ''}
          onChangeText={value => setForm({ ...form, [key]: value })}
        />
      ))}
      <Button
        label="Save address"
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            if (
              ['name', 'address', 'city', 'postcode', 'country'].some(
                key => !form[key]?.trim(),
              )
            )
              throw new Error('Complete all address fields.');
            if (editing)
              await api.put(`${base}/profile/addresses/${editing}`, form);
            else await api.post(`${base}/profile/addresses`, form);
            setForm({});
            setEditing(null);
            reload();
          })
        }
      />
      {editing ? (
        <Button
          label="Cancel editing"
          tone="ghost"
          onPress={() => {
            setForm({});
            setEditing(null);
          }}
        />
      ) : null}
    </View>
  );
}

export function TeamTools() {
  const resource = useResource(
    useCallback(
      async () => (await api.get('/charity/staff')).data.staff as RecordData[],
      [],
    ),
  );
  const action = useAction();
  const [form, setForm] = useState<Record<string, string>>({});
  const [role, setRole] = useState('STAFF');
  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Your charity team</Text>
      <Text style={styles.body}>
        Staff can manage listings, orders, messages and community content.
        Managers also have analytics access.
      </Text>
      <ResourceState {...resource} />
      {action.status}
      {resource.data?.map(member => (
        <View style={styles.card} key={member._id}>
          <Text style={styles.title}>
            {member.firstName} {member.lastName}
          </Text>
          <Text style={styles.body}>
            {member.email} · {member.staffRole} ·{' '}
            {member.active === false ? 'Inactive' : 'Active'}
          </Text>
          <Button
            label={
              member.active === false ? 'Activate member' : 'Deactivate member'
            }
            tone="ghost"
            disabled={action.busy}
            onPress={() =>
              Alert.alert(
                'Change team access?',
                'This changes whether this member can use the charity account.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Confirm',
                    onPress: () =>
                      action.run(async () => {
                        await api.patch(`/charity/staff/${member._id}`, {
                          active: member.active === false,
                        });
                        resource.reload();
                      }),
                  },
                ],
              )
            }
          />
        </View>
      ))}
      <Text style={styles.title}>Add team member</Text>
      {['firstName', 'lastName', 'email', 'password'].map((key, index) => (
        <Field
          key={key}
          label={
            ['First name', 'Last name', 'Email', 'Temporary password'][index]
          }
          value={form[key] || ''}
          keyboardType={key === 'email' ? 'email-address' : undefined}
          secureTextEntry={key === 'password'}
          onChangeText={value => setForm({ ...form, [key]: value })}
        />
      ))}
      <View style={styles.row}>
        {['STAFF', 'MANAGER'].map(item => (
          <Chip
            key={item}
            label={item === 'STAFF' ? 'Staff' : 'Manager'}
            active={role === item}
            onPress={() => setRole(item)}
          />
        ))}
      </View>
      <Button
        label="Create team account"
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            if (
              !form.firstName?.trim() ||
              !form.lastName?.trim() ||
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email || '') ||
              (form.password || '').length < 8
            )
              throw new Error(
                'Enter both names, a valid email and a password of at least 8 characters.',
              );
            await api.post('/charity/staff', { ...form, staffRole: role });
            setForm({});
            resource.reload();
          }, 'Team account created. Share their sign-in details securely.')
        }
      />
    </View>
  );
}

export function PayoutTools({ user }: { user: SessionUser }) {
  const action = useAction();
  const [status, setStatus] = useState('');
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Payouts & banking</Text>
      <Text style={styles.body}>
        Connect your charity to Stripe to receive payouts. Banking details are
        entered securely with Stripe. Return here after completing setup.
      </Text>
      {action.status}
      {status ? <Text style={styles.body}>{status}</Text> : null}
      <Button
        label="Check or connect payouts"
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            const { data } = await api.post('/charity/onboard', {
              charityId: user.charityId || user.id,
            });
            if (data.onboardingUrl) await Linking.openURL(data.onboardingUrl);
            else
              setStatus(
                data.payoutsEnabled
                  ? 'Payouts are enabled.'
                  : 'Stripe is reviewing your information or needs more details.',
              );
          }, 'Payout status checked.')
        }
      />
    </View>
  );
}

export function IntegrationTools() {
  const resource = useResource(
    useCallback(
      async () =>
        (await api.get('/charity/integration')).data.integration as RecordData,
      [],
    ),
  );
  const action = useAction();
  const [url, setUrl] = useState('');
  const [source, setSource] = useState('manual');
  const [key, setKey] = useState('');
  const [secret, setSecret] = useState('');
  const [domain, setDomain] = useState('');
  useEffect(() => {
    if (resource.data) {
      setUrl(resource.data.storeUrl || '');
      setSource(resource.data.productSource || 'manual');
      setDomain(resource.data.shopifyDomain || '');
    }
  }, [resource.data]);
  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Connect your shop</Text>
      <ResourceState {...resource} />
      {action.status}
      <Text style={styles.body}>
        Bring products from your existing shop into Angelpage.
      </Text>
      <View style={styles.row}>
        {['manual', 'shopify', 'woocommerce'].map(item => (
          <Chip
            key={item}
            label={item}
            active={source === item}
            onPress={() => setSource(item)}
          />
        ))}
      </View>
      <Field label="Store URL" value={url} onChangeText={setUrl} />
      {source === 'shopify' ? (
        <Field
          label="Shopify domain"
          value={domain}
          onChangeText={setDomain}
          placeholder="your-shop.myshopify.com"
        />
      ) : null}
      {source !== 'manual' ? (
        <>
          <Field
            label={
              resource.data?.hasApiKey
                ? 'New API key (leave blank to keep existing)'
                : 'API key'
            }
            value={key}
            onChangeText={setKey}
            secureTextEntry
          />
          <Field
            label="API secret (if required)"
            value={secret}
            onChangeText={setSecret}
            secureTextEntry
          />
        </>
      ) : null}
      <Button
        label="Save connection"
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            if (source !== 'manual' && !/^https:\/\//i.test(url))
              throw new Error(
                'Enter a secure store URL beginning with https://.',
              );
            await api.put('/charity/integration', {
              productSource: source,
              storeUrl: url,
              shopifyDomain: domain,
              ...(key ? { apiKey: key } : {}),
              ...(secret ? { apiSecret: secret } : {}),
            });
            setKey('');
            setSecret('');
            resource.reload();
          })
        }
      />
      <Button
        label="Test saved connection"
        tone="ghost"
        disabled={source === 'manual'}
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            await api.post('/charity/integration/test');
          }, 'Connection test completed.')
        }
      />
      <Button
        label="Sync products now"
        tone="ghost"
        disabled={source === 'manual'}
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            await api.post('/charity/integration/sync');
            resource.reload();
          }, 'Product sync requested.')
        }
      />
      {resource.data ? (
        <Text style={styles.body}>
          Last sync: {String(resource.data.lastSyncStatus || 'Not run')} ·{' '}
          {Number(resource.data.totalSyncedProducts || 0)} products
        </Text>
      ) : null}
    </View>
  );
}

export function ListingTools() {
  const resource = useResource(fetchMyListings);
  return (
    <View>
      <Text style={styles.title}>Manage listings</Text>
      <ResourceState
        {...resource}
        empty={!resource.data?.length}
        title="Your first listing starts here"
        body="Tap Sell to photograph an item and choose a cause."
      />
      {resource.data?.map(product => (
        <ListingEditor
          key={product._id}
          product={product}
          reload={resource.reload}
        />
      ))}
    </View>
  );
}
function ListingEditor({
  product,
  reload,
}: {
  product: Product;
  reload: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(product.name || '');
  const [price, setPrice] = useState(String(product.price || ''));
  const [description, setDescription] = useState(product.additionalInfo || '');
  const action = useAction();
  return (
    <View style={styles.card}>
      <ProductCard product={product} />
      <Text style={styles.body}>
        {product.isArchived ? 'Archived' : product.status || 'Listing'} ·{' '}
        {money(product.price)}
      </Text>
      {action.status}
      {editing ? (
        <>
          <Field label="Title" value={title} onChangeText={setTitle} />
          <Field
            label="Price"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
          />
          <Button
            label="Save changes"
            loading={action.busy}
            onPress={() =>
              action.run(async () => {
                if (
                  !title.trim() ||
                  !Number.isFinite(Number(price)) ||
                  Number(price) <= 0
                )
                  throw new Error('Add a title and a valid positive price.');
                await api.put(`/products/${product._id}`, {
                  name: title,
                  price: Number(price),
                  additionalInfo: description,
                });
                setEditing(false);
                reload();
              })
            }
          />
        </>
      ) : null}
      <Button
        label={editing ? 'Cancel editing' : 'Edit listing'}
        tone="ghost"
        onPress={() => setEditing(!editing)}
      />
      <Button
        label={product.isArchived ? 'Relist item' : 'Archive item'}
        tone="ghost"
        loading={action.busy}
        onPress={() =>
          Alert.alert(
            product.isArchived ? 'Relist item?' : 'Archive item?',
            product.isArchived
              ? 'This will request that the item is listed again.'
              : 'This removes the item from the shop. You can relist it later.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Confirm',
                onPress: () =>
                  action.run(async () => {
                    await api.patch(
                      `/products/${product._id}/${
                        product.isArchived ? 'relist' : 'archive'
                      }`,
                    );
                    reload();
                  }),
              },
            ],
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12, marginVertical: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: colors.white,
    gap: 12,
    marginVertical: 8,
    shadowColor: '#24033A',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  title: { fontSize: 20, lineHeight: 27, fontFamily: 'Poppins-SemiBold', color: colors.ink },
  body: { color: colors.body, fontSize: 15, lineHeight: 23, fontFamily: 'Poppins-Regular' },
});

export function CommunityTools() {
  const [kind, setKind] = useState<'events' | 'blog'>('events');
  const resource = useResource(
    useCallback(async () => {
      const { data } = await api.get(`/${kind}/mine`);
      return (kind === 'events' ? data.events : data.posts) as RecordData[];
    }, [kind]),
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const action = useAction();
  const field = (key: string, label: string, multiline = false) => (
    <Field
      key={key}
      label={label}
      value={form[key] || ''}
      onChangeText={value => setForm({ ...form, [key]: value })}
      multiline={multiline}
    />
  );
  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Your community content</Text>
      <View style={styles.row}>
        {(['events', 'blog'] as const).map(item => (
          <Chip
            key={item}
            label={item === 'events' ? 'Events' : 'Journal'}
            active={kind === item}
            onPress={() => {
              setKind(item);
              setEditing(null);
              setForm({});
            }}
          />
        ))}
      </View>
      <ResourceState {...resource} />
      {action.status}
      {resource.data?.map(item => (
        <View style={styles.card} key={item._id}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.body}>{item.status?.replace(/_/g, ' ')}</Text>
          <Button
            label="Edit"
            tone="ghost"
            onPress={() => {
              setEditing(item._id);
              setForm(
                Object.fromEntries(
                  [
                    'title',
                    'excerpt',
                    'content',
                    'description',
                    'startAt',
                    'endAt',
                    'donationGoal',
                    'eventType',
                  ].map(key => [key, String(item[key] || '')]),
                ),
              );
            }}
          />
        </View>
      ))}
      <Text style={styles.title}>
        {editing ? 'Edit' : 'Create'}{' '}
        {kind === 'events' ? 'event' : 'journal post'}
      </Text>
      {field('title', 'Title')}
      {field('excerpt', 'Short introduction', true)}
      {field(
        kind === 'events' ? 'description' : 'content',
        kind === 'events' ? 'Event details' : 'Your story',
        true,
      )}
      {kind === 'events' ? (
        <>
          <View style={styles.row}>
            {['general', 'donation', 'live_session'].map(item => (
              <Chip
                key={item}
                label={item.replace('_', ' ')}
                active={(form.eventType || 'general') === item}
                onPress={() => setForm({ ...form, eventType: item })}
              />
            ))}
          </View>
          {field('startAt', 'Starts (YYYY-MM-DD HH:mm)')}
          {field('endAt', 'Ends (YYYY-MM-DD HH:mm)')}
          {form.eventType === 'donation'
            ? field('donationGoal', 'Donation goal (USD)')
            : null}
        </>
      ) : null}
      <Button
        label={editing ? 'Save changes' : 'Submit for review'}
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            if (!form.title?.trim()) throw new Error('Add a title first.');
            const payload: Record<string, unknown> = {
              ...form,
              status: 'pending_review',
            };
            for (const key of ['startAt', 'endAt']) {
              if (form[key]) {
                const date = new Date(form[key].replace(' ', 'T'));
                if (!Number.isFinite(date.getTime()))
                  throw new Error(
                    'Use a valid date and time, for example 2026-12-10 18:00.',
                  );
                payload[key] = date.toISOString();
              } else delete payload[key];
            }
            if (
              payload.startAt &&
              payload.endAt &&
              String(payload.endAt) <= String(payload.startAt)
            )
              throw new Error('The end must be after the start.');
            if (
              form.donationGoal &&
              (!Number.isFinite(Number(form.donationGoal)) ||
                Number(form.donationGoal) < 0)
            )
              throw new Error('Enter a valid donation goal.');
            if (editing) {
              if (kind === 'events')
                await api.patch(`/${kind}/${editing}`, payload);
              else await api.put(`/${kind}/${editing}`, payload);
            } else await api.post(`/${kind}`, payload);
            setEditing(null);
            setForm({});
            resource.reload();
          }, 'Content saved. Publication follows your account review rules.')
        }
      />
      {editing ? (
        <Button
          label="Cancel editing"
          tone="ghost"
          onPress={() => {
            setEditing(null);
            setForm({});
          }}
        />
      ) : null}
    </View>
  );
}

export function AffiliateTools() {
  const resource = useResource(
    useCallback(
      async () =>
        (await api.get('/affiliate/connections')).data
          .connections as RecordData[],
      [],
    ),
  );
  const action = useAction();
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Partner product feeds</Text>
      <ResourceState {...resource} />
      {action.status}
      {resource.data?.map(item => (
        <View key={item._id} style={styles.card}>
          <Text style={styles.title}>{item.label || item.provider}</Text>
          <Text style={styles.body}>
            Last sync: {item.lastSyncStatus || 'Not run'}
          </Text>
          <Button
            label="Test connection"
            tone="ghost"
            loading={action.busy}
            onPress={() =>
              action.run(async () => {
                await api.post(`/affiliate/connections/${item._id}/test`);
              }, 'Connection test completed.')
            }
          />
          <Button
            label="Sync products"
            loading={action.busy}
            onPress={() =>
              action.run(async () => {
                await api.post(`/affiliate/connections/${item._id}/sync`);
                resource.reload();
              }, 'Product sync requested.')
            }
          />
        </View>
      ))}
      <Text style={styles.title}>Add a product feed</Text>
      <Field label="Connection name" value={label} onChangeText={setLabel} />
      <Field label="Product feed URL" value={url} onChangeText={setUrl} />
      <Field
        label="API key (optional)"
        value={key}
        onChangeText={setKey}
        secureTextEntry
      />
      <Button
        label="Connect feed"
        loading={action.busy}
        onPress={() =>
          action.run(async () => {
            if (!label.trim() || !/^https:\/\//i.test(url.trim()))
              throw new Error('Enter a name and a secure feed URL.');
            await api.post('/affiliate/connections', {
              label,
              apiUrl: url.trim(),
              apiKey: key,
              provider: 'generic',
              syncNow: false,
            });
            setLabel('');
            setUrl('');
            setKey('');
            resource.reload();
          })
        }
      />
    </View>
  );
}
