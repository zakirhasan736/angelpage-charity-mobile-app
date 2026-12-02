import React, { useCallback, useEffect, useState } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Avatar,
  BottomBar,
  Button,
  Card,
  Empty,
  FavoriteButton,
  IconButton,
  KeyValue,
  ListGroup,
  ListRow,
  ListSkeleton,
  Notice,
  ProductGrid,
  ProductGridSkeleton,
  Screen,
  SearchBar,
  SectionHeader,
  Segmented,
  Skeleton,
  Txt,
} from '../components/ui';
import { CharityRow, EventCard } from '../components/cards';
import { ResourceState } from '../components/ResourceState';
import { useDebouncedValue, useResource } from '../hooks/useResource';
import { fetchCharities, fetchCharity, fetchEvents, fetchStorefront, fetchStoreProducts } from '../services/catalog';
import { errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import { colors, fonts, radius, space } from '../theme';
import { SITE } from '../lib/images';
import type { Charity } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Row = Record<string, any>;

/* ------------------------------------------------------------------ */
/* Directory                                                           */
/* ------------------------------------------------------------------ */

export function CharityListScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'CharityList'>) {
  const [query, setQuery] = useState('');
  const term = useDebouncedValue(query.trim());
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Charity[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setPage(1);
  }, [term]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    fetchCharities(page, term)
      .then(result => {
        if (!live) return;
        setItems(current => (page === 1 ? result.charities : [...current, ...result.charities]));
        setPages(result.totalPages);
        setError('');
      })
      .catch(reason => live && setError(errorMessage(reason, 'Charities could not load.')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [page, term, retry]);

  return (
    <Screen refreshing={loading && items.length > 0} onRefresh={() => (page === 1 ? setRetry(retry + 1) : setPage(1))}>
      <View style={styles.head}>
        <Txt variant="eyebrow">Meet the causes</Txt>
        <Txt variant="display">Charities</Txt>
        <Txt variant="small" style={styles.mt4}>
          Every charity is checked before its storefront opens.
        </Txt>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search charities" style={styles.search} />
      </View>
      <View style={styles.pad}>
        {error ? (
          <>
            <Notice text={error} />
            <Button label="Try again" tone="ghost" icon="refresh" onPress={() => setRetry(retry + 1)} />
          </>
        ) : null}
        {loading && !items.length ? <ListSkeleton rows={6} /> : null}
        {!loading && !error && !items.length ? <Empty icon="hand-heart-outline" title="No charities found" body="Try a different name or cause." /> : null}
        {items.length ? (
          <ListGroup>
            {items.map((charity, index) => (
              <CharityRow key={String(charity._id || index)} charity={charity} last={index === items.length - 1} />
            ))}
          </ListGroup>
        ) : null}
        {page < pages ? <Button label="Load more charities" tone="ghost" loading={loading} onPress={() => setPage(page + 1)} style={styles.more} /> : null}
        <Card tone="soft" style={styles.cta}>
          <Txt variant="h3">Are you a charity?</Txt>
          <Txt variant="small">Open a free storefront and receive funds from every sale.</Txt>
          <Button label="Register your charity" size="md" onPress={() => navigation.navigate('Register')} style={styles.mt12} />
        </Card>
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Charity profile                                                     */
/* ------------------------------------------------------------------ */

function CharityHero({ charity, title }: { charity: Row; title: string }) {
  return (
    <View>
      <Image source={{ uri: charity.charityBannerImage || SITE.storeBanner }} style={styles.banner} />
      <View style={styles.identity}>
        <Avatar uri={charity.profileImage} name={title} size={84} style={styles.logo} />
        <View style={styles.identityText}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>
              {title}
            </Text>
            <Icon name="check-decagram" size={20} color={colors.primary} />
          </View>
          {charity.charityNumber ? <Txt variant="caption">Registered charity · {charity.charityNumber}</Txt> : null}
        </View>
      </View>
    </View>
  );
}

export function CharityDetailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'CharityDetail'>) {
  const user = useAppSelector(state => state.session.user);
  const [charity, setCharity] = useState<Charity | null>(null);
  const [error, setError] = useState('');
  const appeals = useResource(useCallback(() => fetchEvents({ charityId: route.params.charityId }), [route.params.charityId]));
  useEffect(() => {
    let live = true;
    fetchCharity(route.params.charityId)
      .then(item => live && setCharity(item))
      .catch(reason => live && setError(errorMessage(reason, 'This charity could not be opened.')));
    return () => {
      live = false;
    };
  }, [route.params.charityId]);

  if (!charity)
    return (
      <Screen title="Charity">
        {error ? (
          <Empty icon="hand-heart-outline" title="Charity unavailable" body={error} action="All charities" onAction={() => navigation.navigate('CharityList')} />
        ) : (
          <>
            <Skeleton style={styles.banner} />
            <ListSkeleton rows={3} />
          </>
        )}
      </Screen>
    );
  const row = charity as Row;
  const title = charity.charityName || 'Charity';
  const id = String(charity._id || route.params.charityId);
  const startSelling = () => (user ? navigation.navigate('Sell', { charityId: id, charityName: title }) : navigation.navigate('Register', { intent: 'sell' }));
  return (
    <Screen
      title=""
      right={<FavoriteButton id={id} kind="Charity" size={44} tone="soft" />}
      footer={
        <BottomBar>
          <View style={styles.footer}>
            <Button
              label={charity.storefrontId ? 'Visit shop' : 'Shop coming soon'}
              icon="storefront-outline"
              tone="ghost"
              disabled={!charity.storefrontId}
              onPress={() => charity.storefrontId && navigation.navigate('CharityStore', { storefrontId: charity.storefrontId, name: title })}
              style={styles.flex}
            />
            <Button label="Sell for them" icon="tag-heart-outline" onPress={startSelling} style={styles.flex} />
          </View>
        </BottomBar>
      }
    >
      <View style={styles.pad}>
        <CharityHero charity={row} title={title} />
        {charity.description ? (
          <Txt variant="body" style={styles.mt16}>
            {charity.description}
          </Txt>
        ) : null}
        <View style={styles.ways}>
          {[
            { icon: 'shopping-outline', title: 'Shop', body: 'Buy from their storefront', go: () => charity.storefrontId && navigation.navigate('CharityStore', { storefrontId: charity.storefrontId, name: title }) },
            { icon: 'tag-heart-outline', title: 'Sell', body: 'Give part of a sale', go: startSelling },
            { icon: 'play-box-outline', title: 'Stories', body: 'See their impact', go: () => navigation.navigate('Reels', { charityId: id }) },
          ].map(item => (
            <Card key={item.title} style={styles.way} onPress={item.go}>
              <View style={styles.wayIcon}>
                <Icon name={item.icon} size={22} color={colors.primary} />
              </View>
              <Txt variant="h3">{item.title}</Txt>
              <Txt variant="caption">{item.body}</Txt>
            </Card>
          ))}
        </View>
        {charity.websiteLink || charity.phoneNumber ? (
          <ListGroup title="Contact">
            {charity.websiteLink ? <ListRow icon="web" title="Website" subtitle={charity.websiteLink} onPress={() => Linking.openURL(/^https?:/.test(charity.websiteLink || '') ? String(charity.websiteLink) : `https://${charity.websiteLink}`)} last={!charity.phoneNumber} /> : null}
            {charity.phoneNumber ? <ListRow icon="phone-outline" title="Phone" subtitle={charity.phoneNumber} onPress={() => Linking.openURL(`tel:${charity.phoneNumber}`)} last /> : null}
          </ListGroup>
        ) : null}
      </View>
      {appeals.data?.length ? (
        <>
          <SectionHeader title="Appeals & events" />
          <View style={styles.pad}>
            {appeals.data.slice(0, 4).map(event => (
              <EventCard key={String(event._id || event.slug)} event={event} wide style={styles.mb12} />
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Storefront                                                          */
/* ------------------------------------------------------------------ */

export function CharityStoreScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'CharityStore'>) {
  const [tab, setTab] = useState<'shop' | 'about'>('shop');
  const resource = useResource(useCallback(() => fetchStoreProducts(route.params.storefrontId), [route.params.storefrontId]));
  const [store, setStore] = useState<Row | null>(null);
  useEffect(() => {
    let live = true;
    fetchStorefront(route.params.storefrontId)
      .then(item => live && setStore(item as Row))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [route.params.storefrontId]);
  const products = resource.data || [];
  const title = store?.charityName || route.params.name || 'Charity shop';
  const charityId = String(store?._id || store?.charityID || '');
  return (
    <Screen
      title=""
      refreshing={resource.loading && products.length > 0}
      onRefresh={resource.reload}
      right={charityId ? <IconButton icon="information-outline" label="About this charity" tone="soft" onPress={() => navigation.navigate('CharityDetail', { charityId })} /> : undefined}
    >
      <View style={styles.pad}>
        <CharityHero charity={store || {}} title={title} />
        <View style={styles.storeStats}>
          <View style={styles.storeStat}>
            <Text style={styles.storeStatValue}>{products.length}</Text>
            <Txt variant="caption">Live items</Txt>
          </View>
          <View style={styles.storeStat}>
            <Text style={styles.storeStatValue}>90%</Text>
            <Txt variant="caption">Max to charity</Txt>
          </View>
          <View style={styles.storeStat}>
            <Icon name="shield-check" size={24} color={colors.ok} />
            <Txt variant="caption">Verified</Txt>
          </View>
        </View>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'shop', label: 'Shop', count: products.length },
            { id: 'about', label: 'About' },
          ]}
          style={styles.mt16}
        />
      </View>
      <View style={styles.mt16}>
        {tab === 'shop' ? (
          <>
            {resource.loading && !products.length ? <ProductGridSkeleton /> : null}
            <ResourceState loading={false} error={resource.error} reload={resource.reload} empty={!resource.loading && !products.length} icon="storefront-outline" title="No live listings" body="This charity does not have items in the shop yet." />
            <ProductGrid products={products} />
          </>
        ) : (
          <View style={styles.pad}>
            {store?.description ? <Txt variant="body">{store.description}</Txt> : <Txt variant="small">This charity has not added a description yet.</Txt>}
            <Card style={styles.mt16}>
              {store?.charityNumber ? <KeyValue label="Registration" value={String(store.charityNumber)} /> : null}
              {store?.addresses?.[0]?.city ? <KeyValue label="Based in" value={[store.addresses[0].city, store.addresses[0].country].filter(Boolean).join(', ')} /> : null}
              <KeyValue label="Storefront" value="Open" last />
            </Card>
            {charityId ? <Button label="Full charity profile" tone="ghost" onPress={() => navigation.navigate('CharityDetail', { charityId })} style={styles.mt16} /> : null}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen },
  head: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 16 },
  mt4: { marginTop: 4 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mb12: { marginBottom: 12 },
  search: { marginTop: 16 },
  more: { marginTop: 16 },
  cta: { marginTop: 24 },
  banner: { width: '100%', height: 170, borderRadius: radius.xl, backgroundColor: colors.primarySoft },
  identity: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginTop: -40, paddingHorizontal: 12 },
  logo: { borderWidth: 4, borderColor: colors.canvas },
  identityText: { flex: 1, paddingBottom: 6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.ink, flexShrink: 1 },
  ways: { flexDirection: 'row', gap: 10, marginTop: 20 },
  way: { flex: 1, gap: 4, padding: 14 },
  wayIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  footer: { flexDirection: 'row', gap: 10 },
  storeStats: { flexDirection: 'row', marginTop: 20, backgroundColor: colors.white, borderRadius: radius.lg, paddingVertical: 14 },
  storeStat: { flex: 1, alignItems: 'center', gap: 2 },
  storeStatValue: { fontFamily: fonts.semibold, fontSize: 20, color: colors.ink },
});
