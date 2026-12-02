import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Avatar,
  BottomBar,
  Button,
  Card,
  Chip,
  ChipRow,
  Empty,
  FavoriteButton,
  Field,
  IconButton,
  KeyValue,
  ListGroup,
  ListRow,
  Notice,
  OptionCard,
  ProductGrid,
  ProductGridSkeleton,
  ProductRail,
  Screen,
  SearchBar,
  SectionHeader,
  Sheet,
  Skeleton,
  SplitBar,
  StatusPill,
  Txt,
} from '../components/ui';
import { colors, fonts, radius, shadow, space, type } from '../theme';
import { fetchCategories, fetchCategoryProducts, fetchProduct, fetchProducts, fetchRelated, searchSuggest } from '../services/catalog';
import { addServerCart, fetchReviewEligibility, fetchReviews, saveLocalCart, startConversation, submitReview } from '../services/commerce';
import { errorMessage } from '../services/api';
import { showToast, upsertLine, useAppDispatch, useAppSelector } from '../store';
import { useDebouncedValue } from '../hooks/useResource';
import { calculateProfitSplit, money } from '../lib/money';
import { SITE, topicImage } from '../lib/images';
import { isPartnerListing, openPartnerListing, partnerLabel } from '../lib/links';
import { charityName, partyId, productId, productImage, type Product } from '../types';
import type { Category } from '../constants/categories';
import type { RootStackParamList } from '../navigation/types';

type ShopProps = NativeStackScreenProps<RootStackParamList, 'Shop'>;
type ProductProps = NativeStackScreenProps<RootStackParamList, 'Product'>;
const WIDTH = Dimensions.get('window').width;
const PAGE = 20;

const SORTS = [
  { id: 'newest', label: 'Newest first', icon: 'clock-outline' },
  { id: 'low', label: 'Price: low to high', icon: 'sort-ascending' },
  { id: 'high', label: 'Price: high to low', icon: 'sort-descending' },
  { id: 'giving', label: 'Most to charity', icon: 'hand-heart-outline' },
];
const PRICES = [
  { id: 'any', label: 'Any price', min: 0, max: Infinity },
  { id: 'u20', label: 'Under $20', min: 0, max: 20 },
  { id: '20-50', label: '$20 – $50', min: 20, max: 50 },
  { id: '50-100', label: '$50 – $100', min: 50, max: 100 },
  { id: '100', label: '$100+', min: 100, max: Infinity },
];
const CONDITIONS = ['New with tags', 'New without tags', 'Very good', 'Good', 'Satisfactory'];

/* ------------------------------------------------------------------ */
/* Shop                                                                */
/* ------------------------------------------------------------------ */

export function ShopScreen({ navigation, route }: ShopProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState(route.params?.query || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const settledQuery = useDebouncedValue(query);
  const [sort, setSort] = useState('newest');
  const [price, setPrice] = useState('any');
  const [conditions, setConditions] = useState<string[]>([]);
  const [shopOnly, setShopOnly] = useState(false);
  const [sheet, setSheet] = useState<'sort' | 'filter' | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setQuery(route.params?.query || '');
  }, [route.params?.query]);
  const category = route.params?.category || '';
  const subcategory = route.params?.subcategory || '';
  const activeCategory = categories.find(item => item.id === category);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setShown(PAGE);
    const needle = settledQuery.trim();
    const load = needle.length >= 2 ? searchSuggest(needle) : category ? fetchCategoryProducts(category, subcategory) : fetchProducts();
    load
      .then(list => {
        if (!live) return;
        setProducts(list);
        setError('');
      })
      .catch(reason => live && setError(errorMessage(reason, 'The shop could not load.')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [category, subcategory, settledQuery, retry]);

  const visible = useMemo(() => {
    const range = PRICES.find(item => item.id === price) || PRICES[0];
    const list = products.filter(product => {
      const value = Number(product.price) || 0;
      if (value < range.min || value >= range.max) return false;
      if (conditions.length && !conditions.includes(String(product.condition || ''))) return false;
      if (shopOnly && isPartnerListing(product)) return false;
      return true;
    });
    const give = (product: Product) => calculateProfitSplit(Number(product.price) || 0, product.sellerSharePercent || 0).charityProfit;
    if (sort === 'low') list.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === 'high') list.sort((a, b) => Number(b.price) - Number(a.price));
    if (sort === 'giving') list.sort((a, b) => give(b) - give(a));
    if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return list;
  }, [products, price, conditions, shopOnly, sort]);
  const filterCount = (price !== 'any' ? 1 : 0) + conditions.length + (shopOnly ? 1 : 0);

  return (
    <Screen refreshing={loading && products.length > 0} onRefresh={() => setRetry(retry + 1)}>
      <View style={styles.headPad}>
        <Txt variant="display">{route.params?.title || activeCategory?.name || 'Shop'}</Txt>
        <Txt variant="small" style={styles.mt4}>
          Pre-loved finds. Every sale supports a cause.
        </Txt>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search listings" style={styles.search} onCamera={() => navigation.navigate('Search')} />
      </View>
      <ChipRow>
        <Chip label="All" active={!category} onPress={() => navigation.setParams({ category: undefined, subcategory: undefined, title: 'Shop' })} />
        {categories.map(item => (
          <Chip key={item.id} label={item.name} active={category === item.id} onPress={() => navigation.setParams({ category: item.id, subcategory: undefined, title: item.name })} />
        ))}
      </ChipRow>
      {activeCategory?.subCategories?.length ? (
        <ChipRow style={styles.subChips}>
          {activeCategory.subCategories.map(item => (
            <Chip
              key={item.id}
              tone="dark"
              label={item.name}
              active={subcategory === item.id}
              onPress={() => navigation.setParams({ subcategory: subcategory === item.id ? undefined : item.id })}
            />
          ))}
        </ChipRow>
      ) : null}
      <View style={styles.toolbar}>
        <Txt variant="smallStrong">{loading ? 'Loading…' : `${visible.length} item${visible.length === 1 ? '' : 's'}`}</Txt>
        <View style={styles.toolbarRight}>
          <Chip icon="sort" label={SORTS.find(item => item.id === sort)?.label.split(':')[0] || 'Sort'} onPress={() => setSheet('sort')} />
          <Chip icon="tune-variant" label="Filter" count={filterCount || undefined} active={filterCount > 0} onPress={() => setSheet('filter')} />
        </View>
      </View>
      {error ? (
        <View style={styles.pad}>
          <Notice text={error} />
          <Button label="Try again" tone="ghost" icon="refresh" onPress={() => setRetry(retry + 1)} />
        </View>
      ) : null}
      {loading && !products.length ? <ProductGridSkeleton count={6} /> : <ProductGrid products={visible.slice(0, shown)} />}
      {!loading && !error && !visible.length ? (
        <Empty
          icon="magnify-close"
          title="Nothing matches yet"
          body={filterCount ? 'Try removing a filter or two.' : 'Try another search, or meet the charities behind the shop.'}
          action={filterCount ? 'Clear filters' : 'Browse charities'}
          onAction={() => {
            if (filterCount) {
              setPrice('any');
              setConditions([]);
              setShopOnly(false);
            } else navigation.navigate('CharityList');
          }}
        />
      ) : null}
      {visible.length > shown ? (
        <View style={styles.pad}>
          <Button label={`Show more (${visible.length - shown})`} tone="ghost" onPress={() => setShown(shown + PAGE)} style={styles.more} />
        </View>
      ) : null}

      <Sheet visible={sheet === 'sort'} onClose={() => setSheet(null)} title="Sort by">
        {SORTS.map(item => (
          <OptionCard
            key={item.id}
            title={item.label}
            icon={item.icon}
            selected={sort === item.id}
            onPress={() => {
              setSort(item.id);
              setSheet(null);
            }}
          />
        ))}
      </Sheet>
      <Sheet
        visible={sheet === 'filter'}
        onClose={() => setSheet(null)}
        title="Filters"
        footer={
          <View style={styles.sheetActions}>
            <Button
              label="Clear"
              tone="ghost"
              onPress={() => {
                setPrice('any');
                setConditions([]);
                setShopOnly(false);
              }}
              style={styles.flex}
            />
            <Button label={`Show ${visible.length}`} onPress={() => setSheet(null)} style={styles.flex} />
          </View>
        }
      >
        <Txt variant="h3">Price</Txt>
        <View style={styles.wrap}>
          {PRICES.map(item => (
            <Chip key={item.id} label={item.label} active={price === item.id} onPress={() => setPrice(item.id)} />
          ))}
        </View>
        <Txt variant="h3">Condition</Txt>
        <View style={styles.wrap}>
          {CONDITIONS.map(item => (
            <Chip key={item} label={item} active={conditions.includes(item)} onPress={() => setConditions(conditions.includes(item) ? conditions.filter(value => value !== item) : [...conditions, item])} />
          ))}
        </View>
        <Txt variant="h3">Checkout</Txt>
        <View style={styles.wrap}>
          <Chip icon="shopping-outline" label="Buy on Angelpage only" active={shopOnly} onPress={() => setShopOnly(!shopOnly)} />
        </View>
      </Sheet>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export function CategoriesScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Categories'>) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [open, setOpen] = useState('');
  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => undefined);
  }, []);
  return (
    <Screen title="Categories">
      <View style={styles.pad}>
        {!categories.length ? [0, 1, 2, 3].map(index => <Skeleton key={index} style={styles.catSkeleton} />) : null}
        {categories.map(category => (
          <View key={category.id} style={styles.catBlock}>
            <Pressable accessibilityRole="button" onPress={() => setOpen(open === category.id ? '' : category.id)} style={({ pressed }) => [styles.catCard, pressed && styles.pressed]}>
              <Image source={{ uri: topicImage(category.id) }} style={styles.catImage} />
              <View style={styles.catShade} />
              <Text style={styles.catTitle}>{category.name}</Text>
              <Icon name={open === category.id ? 'chevron-up' : 'chevron-down'} size={24} color={colors.white} style={styles.catChevron} />
            </Pressable>
            {open === category.id ? (
              <ListGroup style={styles.catList}>
                <ListRow title={`All ${category.name}`} icon="view-grid-outline" onPress={() => navigation.navigate('Shop', { category: category.id, title: category.name })} />
                {category.subCategories.map((sub, index) => (
                  <ListRow
                    key={sub.id}
                    title={sub.name}
                    last={index === category.subCategories.length - 1}
                    onPress={() => navigation.navigate('Shop', { category: category.id, subcategory: sub.id, title: sub.name })}
                  />
                ))}
              </ListGroup>
            ) : null}
          </View>
        ))}
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Product                                                             */
/* ------------------------------------------------------------------ */

export function Stars({ value, size = 16, onChange }: { value: number; size?: number; onChange?: (value: number) => void }) {
  return (
    <View style={styles.stars} accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(star => {
        const name = value >= star ? 'star' : value >= star - 0.5 ? 'star-half-full' : 'star-outline';
        return onChange ? (
          <Pressable key={star} accessibilityRole="button" accessibilityLabel={`${star} stars`} onPress={() => onChange(star)} hitSlop={4}>
            <Icon name={name} size={size} color={colors.gold} />
          </Pressable>
        ) : (
          <Icon key={star} name={name} size={size} color={colors.gold} />
        );
      })}
    </View>
  );
}

function Accordion({ title, children, initial }: { title: string; children: React.ReactNode; initial?: boolean }) {
  const [open, setOpen] = useState(Boolean(initial));
  return (
    <View style={styles.accordion}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.accordionHead}>
        <Txt variant="h3">{title}</Txt>
        <Icon name={open ? 'minus' : 'plus'} size={20} color={colors.ink} />
      </Pressable>
      {open ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

type Review = { id?: string; rating?: number; comment?: string; verifiedPurchase?: boolean; createdAt?: string; user?: { firstName?: string; lastName?: string; profileImage?: string } };

export function ProductScreen({ route, navigation }: ProductProps) {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const user = useAppSelector(state => state.session.user);
  const lines = useAppSelector(state => state.cart.lines);
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<{ average: number; count: number }>({ average: 0, count: 0 });
  const [eligible, setEligible] = useState<{ canReview?: boolean; reason?: string }>({});
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  const [viewer, setViewer] = useState(false);
  const [reviewSheet, setReviewSheet] = useState(false);

  useEffect(() => {
    let live = true;
    setProduct(null);
    setError('');
    fetchProduct(route.params.slug)
      .then(item => {
        if (!live) return;
        setProduct(item);
        const id = productId(item);
        if (id) {
          fetchReviews(id)
            .then(result => {
              if (!live) return;
              setReviews(result.reviews);
              const average = Number(result.summary.averageRating ?? result.summary.average ?? 0);
              const count = Number(result.summary.reviewCount ?? result.summary.count ?? result.reviews.length);
              setSummary({ average, count });
            })
            .catch(() => setReviews([]));
        }
        fetchRelated(item.category || '')
          .then(list => live && setRelated(list.filter(other => productId(other) !== id).slice(0, 10)))
          .catch(() => undefined);
      })
      .catch(reason => live && setError(errorMessage(reason, 'This listing could not be opened.')));
    return () => {
      live = false;
    };
  }, [route.params.slug]);

  useEffect(() => {
    const id = product ? productId(product) : '';
    if (!user || !id) return;
    fetchReviewEligibility(id)
      .then(setEligible)
      .catch(() => setEligible({}));
  }, [user, product]);

  if (!product && !error)
    return (
      <Screen header="back">
        <Skeleton style={styles.gallerySkeleton} />
        <View style={styles.pad}>
          <Skeleton style={styles.lineSkeleton} />
          <Skeleton style={[styles.lineSkeleton, styles.half]} />
        </View>
      </Screen>
    );
  if (!product)
    return (
      <Screen title="Listing">
        <Empty icon="tag-off-outline" title="Listing unavailable" body={error} action="Back to the shop" onAction={() => navigation.navigate('Shop')} />
      </Screen>
    );

  const price = Number(product.price) || 0;
  const split = calculateProfitSplit(price, product.sellerSharePercent || 0);
  const images = (product.images || []).map(item => item.url).filter(Boolean) as string[];
  const gallery = images.length ? images : [productImage(product) || SITE.productPlaceholder];
  const partner = isPartnerListing(product);
  const soldOut = product.isArchived === true || product.stockRemaining === 0;
  const mine = !!user && (partyId(product.seller) === user.id || partyId(product.charity) === user.id);
  const sellerId = partyId(product.seller) || partyId(product.charity);
  const sellerType = partyId(product.seller) ? 'USER' : 'CHARITY';
  const seller = typeof product.seller === 'object' ? product.seller : undefined;
  const charity = typeof product.charity === 'object' ? product.charity : undefined;
  const sellerName = seller ? `${seller.firstName || ''} ${seller.lastName || ''}`.trim() : charity?.charityName || 'Angelpage seller';
  const id = productId(product);
  const inBasket = lines.find(line => productId(line.product) === id)?.quantity || 0;
  const facts = [
    ['Condition', product.condition],
    ['Brand', product.brand],
    ['Size', product.size],
    ['Colour', product.color],
    ['Material', product.material],
  ].filter(([, value]) => value) as [string, string][];

  const add = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (user) await addServerCart(user.id, id, 1);
      dispatch(upsertLine({ product, quantity: 1 }));
      const next = [...lines.filter(line => productId(line.product) !== id), { product, quantity: inBasket + 1 }];
      await saveLocalCart(next);
      dispatch(showToast({ text: 'Added to your basket', tone: 'ok', action: 'View basket', route: 'Cart' }));
    } catch (reason) {
      setError(errorMessage(reason, 'Could not add this item. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const message = async () => {
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (!sellerId) {
      setError('This listing has no seller to message.');
      return;
    }
    setBusy(true);
    try {
      const conversation = await startConversation({ buyerId: user.id, buyerType: user.role, sellerId, sellerType, productId: id });
      navigation.navigate('Chat', { conversationId: String(conversation?._id || ''), title: product.name, recipientId: sellerId, recipientType: sellerType });
    } catch (reason) {
      setError(errorMessage(reason, 'The conversation could not be started.'));
    } finally {
      setBusy(false);
    }
  };

  const sendReview = async () => {
    if (!comment.trim()) {
      setError('Choose a rating from 1 to 5 and write your review.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await submitReview(id, rating, comment);
      setNotice(result.message || 'Your review is waiting for approval.');
      setComment('');
      setReviewSheet(false);
      setEligible({ canReview: false, reason: 'You have already reviewed this item.' });
    } catch (reason) {
      setError(errorMessage(reason, 'The review was not submitted.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header="none"
      background={colors.white}
      footer={
        mine ? (
          <BottomBar>
            <Button label="Edit in your listings" icon="pencil-outline" tone="dark" onPress={() => navigation.navigate('AccountSection', { section: 'listings', title: 'My listings' })} />
          </BottomBar>
        ) : (
          <BottomBar>
            <View style={styles.buyRow}>
              <View>
                <Text style={styles.buyPrice}>{money(price)}</Text>
                {!partner ? <Text style={styles.buyGive}>{money(split.charityProfit)} to charity</Text> : null}
              </View>
              {partner ? (
                <Button label={partnerLabel(product)} iconRight="open-in-new" onPress={() => openPartnerListing(product).catch(() => setError('That link could not be opened.'))} style={styles.flex} />
              ) : soldOut ? (
                <Button label="Sold" disabled onPress={() => undefined} style={styles.flex} />
              ) : (
                <Button label={inBasket ? `In basket (${inBasket}) · Add` : 'Add to basket'} icon="shopping-outline" loading={busy} onPress={add} style={styles.flex} />
              )}
            </View>
          </BottomBar>
        )
      }
    >
      <View>
        <FlatList
          data={gallery}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, index) => `${item}-${index}`}
          onMomentumScrollEnd={event => setSlide(Math.round(event.nativeEvent.contentOffset.x / WIDTH))}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="imagebutton" accessibilityLabel="Open photo" onPress={() => setViewer(true)}>
              <Image source={{ uri: item }} style={styles.galleryImage} />
            </Pressable>
          )}
        />
        <View style={[styles.galleryTop, { top: insets.top + 8 }]}>
          <IconButton icon="chevron-left" label="Go back" tone="glass" onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Shop'))} />
          <View style={styles.galleryRight}>
            {id ? <FavoriteButton id={id} size={44} /> : null}
            <IconButton icon="shopping-outline" label="Basket" tone="glass" badge={lines.reduce((sum, line) => sum + line.quantity, 0)} onPress={() => navigation.navigate('Cart')} />
          </View>
        </View>
        {gallery.length > 1 ? (
          <View style={styles.galleryDots}>
            {gallery.map((item, index) => (
              <View key={`${item}-${index}`} style={[styles.galleryDot, index === slide && styles.galleryDotOn]} />
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Pressable accessibilityRole="link" onPress={() => (charity?.storefrontId ? navigation.navigate('CharityStore', { storefrontId: charity.storefrontId, name: charity.charityName }) : charity?._id ? navigation.navigate('CharityDetail', { charityId: String(charity._id) }) : undefined)} style={styles.charityLine}>
          <Icon name="hand-heart" size={15} color={colors.primary} />
          <Text style={styles.charityText}>Supports {charityName(product)}</Text>
        </Pressable>
        <Txt variant="h1">{product.name}</Txt>
        <View style={styles.metaRow}>
          {summary.count ? (
            <View style={styles.ratingRow}>
              <Stars value={summary.average} size={15} />
              <Txt variant="caption">
                {summary.average.toFixed(1)} · {summary.count} review{summary.count === 1 ? '' : 's'}
              </Txt>
            </View>
          ) : null}
          {soldOut ? <StatusPill label="Sold" tone="neutral" /> : typeof product.stockRemaining === 'number' && product.stockRemaining <= 3 ? <StatusPill label={`Only ${product.stockRemaining} left`} tone="warn" /> : null}
          {partner ? <StatusPill label="Partner listing" tone="info" icon="open-in-new" /> : null}
        </View>
        {error ? <Notice text={error} style={styles.mt12} /> : null}
        {notice ? <Notice text={notice} tone="ok" style={styles.mt12} /> : null}

        {facts.length ? (
          <View style={styles.facts}>
            {facts.map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <Text style={styles.factLabel}>{label}</Text>
                <Text style={styles.factValue} numberOfLines={1}>
                  {value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {!partner ? (
          <Card tone="dark" style={styles.impact}>
            <View style={styles.impactHead}>
              <View style={styles.flex}>
                <Txt variant="eyebrow" color={colors.lilac}>
                  Where your money goes
                </Txt>
                <Text style={styles.impactValue}>{money(split.charityProfit)}</Text>
                <Txt variant="small" color="rgba(255,255,255,0.75)">
                  goes to {charityName(product)}
                </Txt>
              </View>
              <Icon name="hand-heart" size={36} color={colors.lilac} />
            </View>
            <SplitBar price={price} sellerSharePercent={product.sellerSharePercent || 0} />
          </Card>
        ) : null}

        <Card style={styles.sellerCard}>
          <Avatar uri={seller?.profileImage || charity?.profileImage} name={sellerName} size={48} />
          <View style={styles.flex}>
            <Txt variant="caption">{sellerType === 'CHARITY' ? 'Sold by the charity' : 'Sold by'}</Txt>
            <Txt variant="h3">{sellerName}</Txt>
            {seller?.address?.city ? <Txt variant="caption">{[seller.address.city, seller.address.state].filter(Boolean).join(', ')}</Txt> : null}
          </View>
          {!partner && !mine ? <Button label="Message" size="sm" tone="secondary" icon="message-text-outline" onPress={message} /> : null}
        </Card>

        {product.additionalInfo ? (
          <Accordion title="Description" initial>
            <Txt variant="body">{product.additionalInfo}</Txt>
          </Accordion>
        ) : null}
        <Accordion title="Details">
          {product.category ? <KeyValue label="Category" value={[product.category, product.subcategory].filter(Boolean).join(' · ')} /> : null}
          {product.weight ? <KeyValue label="Weight" value={String(product.weight)} /> : null}
          {product.dimensions?.height ? <KeyValue label="Dimensions" value={`${product.dimensions.height} × ${product.dimensions.width || '-'} × ${product.dimensions.depth || '-'}`} /> : null}
          <KeyValue label="Ships to" value={Array.isArray(product.sellAreas) ? product.sellAreas.join(', ') : product.sellAreas || 'US, Canada, UK'} last />
        </Accordion>
        <Accordion title="Delivery & protection">
          {[
            ['truck-outline', 'Delivery is arranged by the seller after you pay.'],
            ['shield-check-outline', 'Your payment is held until the item arrives.'],
            ['alert-circle-outline', 'Not as described? Open a dispute from your order.'],
          ].map(([icon, text]) => (
            <View key={icon} style={styles.protect}>
              <Icon name={icon} size={20} color={colors.primary} />
              <Txt variant="small" style={styles.flex}>
                {text}
              </Txt>
            </View>
          ))}
        </Accordion>

        <View style={styles.reviewHead}>
          <Txt variant="h2">Reviews</Txt>
          {user && eligible.canReview ? <Button label="Write a review" size="sm" tone="secondary" onPress={() => setReviewSheet(true)} /> : null}
        </View>
        {summary.count ? (
          <View style={styles.reviewSummary}>
            <Text style={styles.reviewAverage}>{summary.average.toFixed(1)}</Text>
            <View>
              <Stars value={summary.average} size={18} />
              <Txt variant="caption">
                Based on {summary.count} review{summary.count === 1 ? '' : 's'}
              </Txt>
            </View>
          </View>
        ) : (
          <Txt variant="small">No reviews yet.</Txt>
        )}
        {user && eligible.canReview === false && eligible.reason ? <Txt variant="caption">{eligible.reason}</Txt> : null}
        {reviews.slice(0, 5).map((review, index) => (
          <View key={review.id || index} style={styles.review}>
            <View style={styles.reviewTop}>
              <Avatar uri={review.user?.profileImage} name={review.user?.firstName || 'Buyer'} size={34} />
              <View style={styles.flex}>
                <Txt variant="smallStrong">{review.user?.firstName || 'Buyer'}</Txt>
                <Stars value={review.rating || 0} size={13} />
              </View>
              {review.verifiedPurchase ? <StatusPill label="Verified" tone="ok" icon="check" /> : null}
            </View>
            {review.comment ? <Txt variant="body">{review.comment}</Txt> : null}
          </View>
        ))}
      </View>

      {related.length ? (
        <>
          <SectionHeader title="You might also like" />
          <ProductRail products={related} />
        </>
      ) : null}

      <Modal visible={viewer} animationType="fade" onRequestClose={() => setViewer(false)}>
        <View style={styles.viewer}>
          <FlatList
            data={gallery}
            horizontal
            pagingEnabled
            initialScrollIndex={slide}
            getItemLayout={(_, index) => ({ length: WIDTH, offset: WIDTH * index, index })}
            keyExtractor={(item, index) => `v-${item}-${index}`}
            renderItem={({ item }) => <Image source={{ uri: item }} style={styles.viewerImage} resizeMode="contain" />}
          />
          <View style={[styles.viewerClose, { top: insets.top + 8 }]}>
            <IconButton icon="close" label="Close photos" tone="glass" onPress={() => setViewer(false)} />
          </View>
        </View>
      </Modal>

      <Sheet visible={reviewSheet} onClose={() => setReviewSheet(false)} title="Write a review" footer={<Button label="Submit review" loading={busy} onPress={sendReview} />}>
        <Txt variant="small">How was {product.name}?</Txt>
        <View style={styles.reviewStars}>
          <Stars value={rating} size={34} onChange={setRating} />
        </View>
        <Field label="Your review" value={comment} onChangeText={setComment} multiline placeholder="What did you like? How was the condition?" />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen },
  mt4: { marginTop: 4 },
  mt12: { marginTop: 12 },
  half: { width: '50%' },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  headPad: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 14 },
  search: { marginTop: 16 },
  subChips: { paddingTop: 8 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.screen, paddingVertical: 16 },
  toolbarRight: { flexDirection: 'row', gap: 8 },
  more: { marginTop: 24 },
  sheetActions: { flexDirection: 'row', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 22 },
  catSkeleton: { height: 110, borderRadius: radius.lg, marginBottom: 12 },
  catBlock: { marginBottom: 12 },
  catCard: { height: 110, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'center', backgroundColor: colors.primaryDark },
  catImage: { ...StyleSheet.absoluteFillObject },
  catShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(36,3,58,0.45)' },
  catTitle: { fontFamily: fonts.display, fontSize: 26, color: colors.white, marginLeft: 20 },
  catChevron: { position: 'absolute', right: 18 },
  catList: { marginTop: 8 },
  gallerySkeleton: { height: WIDTH * 1.1, borderRadius: 0 },
  lineSkeleton: { height: 22, marginTop: 18, borderRadius: 8 },
  galleryImage: { width: WIDTH, height: WIDTH * 1.15, backgroundColor: colors.primaryWash },
  galleryTop: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  galleryRight: { flexDirection: 'row', gap: 8 },
  galleryDots: { position: 'absolute', bottom: 28, alignSelf: 'center', flexDirection: 'row', gap: 6, backgroundColor: colors.glassDark, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  galleryDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  galleryDotOn: { backgroundColor: colors.white, width: 16 },
  body: { marginTop: -18, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.white, paddingHorizontal: space.screen, paddingTop: 24 },
  charityLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  charityText: { ...type.smallStrong, color: colors.primary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  fact: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.canvas, minWidth: '30%', flexGrow: 1 },
  factLabel: { ...type.caption },
  factValue: { ...type.smallStrong },
  impact: { marginTop: 20, gap: 16 },
  impactHead: { flexDirection: 'row', alignItems: 'center' },
  impactValue: { fontFamily: fonts.display, fontSize: 34, lineHeight: 42, color: colors.white },
  sellerCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, marginBottom: 8 },
  accordion: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  accordionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18 },
  accordionBody: { paddingBottom: 18, gap: 4 },
  protect: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 6 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 },
  reviewSummary: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  reviewAverage: { fontFamily: fonts.display, fontSize: 44, color: colors.ink },
  review: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, gap: 8 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewStars: { alignItems: 'center', marginVertical: 18 },
  stars: { flexDirection: 'row', gap: 2 },
  buyRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  buyPrice: { fontFamily: fonts.semibold, fontSize: 22, color: colors.ink },
  buyGive: { ...type.caption, color: colors.ok },
  viewer: { flex: 1, backgroundColor: colors.black, justifyContent: 'center' },
  viewerImage: { width: WIDTH, height: '100%' },
  viewerClose: { position: 'absolute', right: 16 },
});
