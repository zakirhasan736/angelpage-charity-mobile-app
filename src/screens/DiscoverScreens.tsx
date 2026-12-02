import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Chip,
  Empty,
  IconButton,
  ListGroup,
  ListRow,
  Notice,
  ProductGrid,
  ProductGridSkeleton,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  Txt,
} from '../components/ui';
import { CharityRow, timeAgo } from '../components/cards';
import { CaptureActions } from '../components/CameraStudio';
import { ResourceState } from '../components/ResourceState';
import { useDebouncedValue, useResource } from '../hooks/useResource';
import { searchByImage, searchSuggest, smartSearch } from '../services/catalog';
import { deleteNotification, fetchFavorites, fetchNotifications, markNotificationsRead } from '../services/commerce';
import { errorMessage, listOf } from '../services/api';
import { setUnread, useAppDispatch, useAppSelector } from '../store';
import { colors, fonts, radius, space, type } from '../theme';
import type { Charity, LocalFile, Product } from '../types';
import type { RootStackParamList } from '../navigation/types';

export { CharityDetailScreen, CharityListScreen, CharityStoreScreen } from './CharityScreens';
export { DonateScreen, DonationSuccessScreen, EventDetailScreen, EventsScreen } from './EventScreens';
export { AboutScreen, BlogPostScreen, BlogScreen, ContactScreen, FaqScreen, HowItWorksScreen, LegalScreen, MenuScreen } from './ContentScreens';

type Row = Record<string, any>;
const RECENT_KEY = 'angelpage.recentSearches';
const POPULAR = ['Winter coat', 'Books', 'Vintage', 'Kids', 'Lamp', 'Trainers', 'Handbag'];

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export function SearchScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Search'>) {
  const [query, setQuery] = useState('');
  const settled = useDebouncedValue(query.trim());
  const [recent, setRecent] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [searched, setSearched] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [photoSheet, setPhotoSheet] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY)
      .then(value => setRecent(value ? JSON.parse(value) : []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let live = true;
    if (settled.length < 2) {
      setSuggestions([]);
      return;
    }
    searchSuggest(settled)
      .then(list => live && setSuggestions(list.slice(0, 6)))
      .catch(() => live && setSuggestions([]));
    return () => {
      live = false;
    };
  }, [settled]);

  const remember = (term: string) => {
    const next = [term, ...recent.filter(item => item.toLowerCase() !== term.toLowerCase())].slice(0, 8);
    setRecent(next);
    AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => undefined);
  };

  const runText = async (value = query) => {
    const term = value.trim();
    if (!term || busy) return;
    setQuery(term);
    remember(term);
    setBusy(true);
    setError('');
    setNote('');
    try {
      const data = await smartSearch(term);
      const found = listOf<Product>(data, 'products');
      setProducts(found);
      setSearched(term);
      if (!found.length) navigation.navigate('Shop', { query: term, title: term });
    } catch (reason) {
      setError(errorMessage(reason, 'Search is unavailable right now.'));
    } finally {
      setBusy(false);
    }
  };

  const runPhoto = async (file: LocalFile) => {
    setPhotoSheet(false);
    setBusy(true);
    setError('');
    try {
      const data = await searchByImage(file);
      const found = listOf<Product>(data, 'products');
      setProducts(found);
      setSearched('your photo');
      setNote(found.length ? '' : String(data?.message || 'No close matches for that photo.'));
    } catch (reason) {
      setError(errorMessage(reason, 'Photo search could not run.'));
    } finally {
      setBusy(false);
    }
  };

  const typing = query.trim().length >= 2 && query.trim() !== searched;
  return (
    <Screen title="Search">
      <View style={styles.pad}>
        <SearchBar value={query} onChangeText={setQuery} onSubmit={() => runText()} placeholder="Describe what you're looking for" autoFocus onCamera={() => setPhotoSheet(true)} />
        {error ? <Notice text={error} style={styles.mt16} /> : null}
        {note ? <Notice text={note} tone="info" style={styles.mt16} /> : null}
      </View>

      {typing && suggestions.length ? (
        <View style={styles.pad}>
          <ListGroup title="Suggestions">
            {suggestions.map((item, index) => (
              <ListRow key={String(item._id || index)} icon="magnify" iconTone="plain" title={String(item.name || '')} last={index === suggestions.length - 1} onPress={() => navigation.navigate('Product', { slug: String(item.slug || item._id) })} />
            ))}
          </ListGroup>
          <Button label={`Search for "${query.trim()}"`} tone="secondary" icon="creation" onPress={() => runText()} style={styles.mt16} />
        </View>
      ) : null}

      {!typing && !searched && !busy ? (
        <View style={styles.pad}>
          <Pressable accessibilityRole="button" onPress={() => setPhotoSheet(true)} style={({ pressed }) => [styles.photoCard, pressed && styles.pressed]}>
            <View style={styles.photoIcon}>
              <Icon name="camera-iris" size={26} color={colors.white} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.photoTitle}>Search with a photo</Text>
              <Txt variant="small">Snap something you like and we'll find similar finds.</Txt>
            </View>
            <Icon name="chevron-right" size={22} color={colors.faint} />
          </Pressable>
          {recent.length ? (
            <>
              <View style={styles.rowHead}>
                <Txt variant="h3">Recent</Txt>
                <Button
                  label="Clear"
                  tone="link"
                  size="sm"
                  onPress={() => {
                    setRecent([]);
                    AsyncStorage.removeItem(RECENT_KEY).catch(() => undefined);
                  }}
                />
              </View>
              {recent.map(item => (
                <Pressable key={item} accessibilityRole="button" onPress={() => runText(item)} style={styles.recent}>
                  <Icon name="history" size={20} color={colors.muted} />
                  <Text style={styles.recentText}>{item}</Text>
                  <Icon name="arrow-top-left" size={18} color={colors.faint} />
                </Pressable>
              ))}
            </>
          ) : null}
          <Txt variant="h3" style={styles.popularTitle}>
            Popular right now
          </Txt>
          <View style={styles.chips}>
            {POPULAR.map(item => (
              <Chip key={item} label={item} icon="trending-up" onPress={() => runText(item)} />
            ))}
          </View>
        </View>
      ) : null}

      {busy ? (
        <View style={styles.mt16}>
          <ProductGridSkeleton />
        </View>
      ) : searched && products.length ? (
        <>
          <View style={styles.resultsHead}>
            <Txt variant="smallStrong">
              {products.length} match{products.length === 1 ? '' : 'es'} for {searched}
            </Txt>
          </View>
          <ProductGrid products={products} />
        </>
      ) : null}

      <Sheet visible={photoSheet} onClose={() => setPhotoSheet(false)} title="Search with a photo">
        <Txt variant="small" style={styles.mb16}>
          Take a photo or choose one from your library. Clear, well-lit shots work best.
        </Txt>
        <CaptureActions onPhoto={runPhoto} allowVideo={false} />
        <View style={styles.mb16} />
      </Sheet>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Saved                                                               */
/* ------------------------------------------------------------------ */

export function FavoritesScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Favorites'>) {
  const user = useAppSelector(state => state.session.user);
  const [tab, setTab] = useState<'items' | 'charities'>('items');
  const resource = useResource(fetchFavorites, Boolean(user));
  if (!user)
    return (
      <Screen>
        <Empty icon="heart-outline" title="Keep your favourites together" body="Sign in to save items and charities across your devices." action="Sign in" onAction={() => navigation.navigate('Login')} secondary="Create an account" onSecondary={() => navigation.navigate('Register')} />
      </Screen>
    );
  const products = resource.data?.products || [];
  const charities = (resource.data?.charities || []) as Charity[];
  return (
    <Screen refreshing={resource.loading && Boolean(resource.data)} onRefresh={resource.reload}>
      <View style={styles.head}>
        <Txt variant="display">Saved</Txt>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'items', label: 'Items', count: products.length },
            { id: 'charities', label: 'Charities', count: charities.length },
          ]}
          style={styles.mt16}
        />
      </View>
      {resource.loading && !resource.data ? <ProductGridSkeleton /> : null}
      <ResourceState
        loading={false}
        error={resource.error}
        reload={resource.reload}
        empty={!resource.loading && !resource.error && (tab === 'items' ? !products.length : !charities.length)}
        icon={tab === 'items' ? 'heart-outline' : 'hand-heart-outline'}
        title={tab === 'items' ? 'Start your collection' : 'No saved charities'}
        body={tab === 'items' ? 'Tap the heart on any item to keep it here.' : 'Save charities you love to find their shops fast.'}
        action={tab === 'items' ? 'Explore the shop' : 'Browse charities'}
        onAction={() => (tab === 'items' ? navigation.navigate('Shop') : navigation.navigate('CharityList'))}
      />
      {!resource.loading && !resource.error ? (
        tab === 'items' ? (
          <ProductGrid products={products} />
        ) : charities.length ? (
          <View style={styles.pad}>
            <ListGroup>
              {charities.map((charity, index) => (
                <CharityRow key={String(charity._id || index)} charity={charity} last={index === charities.length - 1} />
              ))}
            </ListGroup>
          </View>
        ) : null
      ) : null}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

function notificationIcon(item: Row) {
  const value = String(item.type || item.title || '').toLowerCase();
  if (value.includes('message')) return 'message-text-outline';
  if (value.includes('ship') || value.includes('deliver')) return 'truck-outline';
  if (value.includes('order') || value.includes('sold') || value.includes('purchase')) return 'package-variant-closed';
  if (value.includes('review')) return 'star-outline';
  if (value.includes('donat') || value.includes('charity')) return 'hand-heart-outline';
  if (value.includes('payout') || value.includes('payment')) return 'cash';
  return 'bell-outline';
}

function groupLabel(value?: string) {
  if (!value) return 'Earlier';
  const date = new Date(value);
  const today = new Date();
  const days = Math.floor((new Date(today.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  return 'Earlier';
}

export function NotificationsScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Notifications'>) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const resource = useResource(fetchNotifications, Boolean(user));
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState<string[]>([]);
  const items = (resource.data || []).filter(item => !hidden.includes(String(item._id))) as Row[];
  if (!user)
    return (
      <Screen title="Notifications">
        <Empty icon="bell-outline" title="Sign in for updates" body="Your order and account updates will appear here." action="Sign in" onAction={() => navigation.navigate('Login')} />
      </Screen>
    );
  const unread = items.filter(item => !item.isRead && !item.read).length;
  const groups = items.reduce<Record<string, Row[]>>((acc, item) => {
    const key = groupLabel(item.createdAt);
    (acc[key] = acc[key] || []).push(item);
    return acc;
  }, {});
  const open = (item: Row) => {
    const value = String(item.type || '').toLowerCase();
    if (item.conversationId) navigation.navigate('Chat', { conversationId: String(item.conversationId), title: item.title });
    else if (value.includes('message')) navigation.navigate('Messages');
    else if (item.orderId) navigation.navigate('OrderDetail', { orderId: String(item.orderId), kind: value.includes('sold') || value.includes('sale') ? 'sold' : 'bought' });
    else if (item.productSlug) navigation.navigate('Product', { slug: String(item.productSlug) });
  };
  return (
    <Screen
      title="Notifications"
      refreshing={resource.loading && Boolean(resource.data)}
      onRefresh={resource.reload}
      right={
        unread ? (
          <IconButton
            icon="check-all"
            label="Mark all as read"
            onPress={async () => {
              try {
                await markNotificationsRead();
                dispatch(setUnread(0));
                resource.reload();
              } catch (reason) {
                setError(errorMessage(reason, 'Could not mark updates as read.'));
              }
            }}
          />
        ) : undefined
      }
    >
      <View style={styles.pad}>
        {error ? <Notice text={error} /> : null}
        <ResourceState {...resource} skeleton="list" empty={!items.length} icon="bell-check-outline" title="You're up to date" body="Order, listing and account updates show up here." />
        {['Today', 'Yesterday', 'This week', 'Earlier'].map(label =>
          groups[label]?.length ? (
            <ListGroup key={label} title={label}>
              {groups[label].map((item, index) => {
                const isUnread = !item.isRead && !item.read;
                return (
                  <ListRow
                    key={String(item._id)}
                    icon={notificationIcon(item)}
                    iconTone={isUnread ? 'solid' : 'soft'}
                    title={String(item.title || item.type || 'Update')}
                    subtitle={`${String(item.message || item.body || item.text || '')}${item.createdAt ? ` · ${timeAgo(item.createdAt)}` : ''}`}
                    last={index === groups[label].length - 1}
                    chevron={false}
                    onPress={() => open(item)}
                    right={
                      <IconButton
                        icon="close"
                        label="Delete notification"
                        size={32}
                        color={colors.faint}
                        onPress={async () => {
                          setHidden([...hidden, String(item._id)]);
                          try {
                            await deleteNotification(String(item._id));
                          } catch (reason) {
                            setHidden(current => current.filter(id => id !== String(item._id)));
                            setError(errorMessage(reason, 'Could not delete that update.'));
                          }
                        }}
                      />
                    }
                  />
                );
              })}
            </ListGroup>
          ) : null,
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen },
  head: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 18 },
  pressed: { opacity: 0.9 },
  mt16: { marginTop: 16 },
  mb16: { marginBottom: 16 },
  photoCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, marginTop: 20, borderRadius: radius.lg, backgroundColor: colors.primaryWash, borderWidth: 1, borderColor: colors.primarySoft },
  photoIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  photoTitle: { ...type.h3 },
  rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  recentText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  popularTitle: { marginTop: 24, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  resultsHead: { paddingHorizontal: space.screen, paddingVertical: 16 },
});
