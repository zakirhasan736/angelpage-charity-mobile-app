import React, { useEffect, useState } from 'react';
import {
  Image,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Chip,
  Empty,
  Field,
  Loading,
  Notice,
  ProductCard,
  Screen,
  SectionTitle,
} from '../components/ui';
import { colors, space } from '../theme';
import {
  fetchCategories,
  fetchCategoryProducts,
  fetchProduct,
  fetchProducts,
  searchSuggest,
} from '../services/catalog';
import { useDebouncedValue } from '../hooks/useResource';
import { errorMessage } from '../services/api';
import {
  addServerCart,
  fetchFavorites,
  toggleFavorite,
  fetchReviews,
  saveLocalCart,
  startConversation,
  submitReview,
} from '../services/commerce';
import { upsertLine, useAppDispatch, useAppSelector } from '../store';
import { calculateProfitSplit, money } from '../lib/money';
import {
  isPartnerListing,
  openPartnerListing,
  partnerLabel,
} from '../lib/links';
import {
  charityName,
  partyId,
  productId,
  productImage,
  type Product,
} from '../types';
import type { Category } from '../constants/categories';
import type { RootStackParamList } from '../navigation/types';

type ShopProps = NativeStackScreenProps<RootStackParamList, 'Shop'>;

export function ShopScreen({ navigation, route }: ShopProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState(route.params?.query || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const settledQuery = useDebouncedValue(query);
  const [sort, setSort] = useState('Newest');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setQuery(route.params?.query || '');
  }, [route.params?.query]);
  const category = route.params?.category || '';
  const subcategory = route.params?.subcategory || '';

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const needle = settledQuery.trim();
    const load =
      needle.length >= 2
        ? searchSuggest(needle)
        : category
        ? fetchCategoryProducts(category, subcategory)
        : fetchProducts();
    load
      .then(list => {
        if (!live) return;
        setProducts(list);
        setError('');
      })
      .catch(
        reason =>
          live && setError(errorMessage(reason, 'The shop could not load.')),
      )
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [category, subcategory, settledQuery, retry]);

  return (
    <Screen refreshing={loading} onRefresh={() => setRetry(retry + 1)}>
      <View style={styles.pad}>
        <Text style={styles.title}>{route.params?.title || 'Shop'}</Text>
        <TextInput
          accessibilityLabel="Search listings"
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          placeholder="Search listings"
          placeholderTextColor={colors.muted}
          style={styles.search}
          onSubmitEditing={() => undefined}
        />
        {error ? (
          <>
            <Notice text={error} />
            <Button
              label="Try again"
              tone="ghost"
              onPress={() => setRetry(retry + 1)}
            />
          </>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label="All"
          active={!category}
          onPress={() =>
            navigation.setParams({
              category: undefined,
              subcategory: undefined,
              title: 'Shop',
            })
          }
        />
        {categories.map(item => (
          <Chip
            key={item.id}
            label={item.name}
            active={category === item.id || category === item.name}
            onPress={() =>
              navigation.setParams({
                category: item.id,
                subcategory: undefined,
                title: item.name,
              })
            }
          />
        ))}
      </ScrollView>
      {category ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {(
            categories.find(item => item.id === category)?.subCategories || []
          ).map(sub => (
            <Chip
              key={sub.id}
              label={sub.name}
              active={subcategory === sub.id}
              onPress={() =>
                navigation.setParams({ subcategory: sub.id, title: sub.name })
              }
            />
          ))}
        </ScrollView>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {['Newest', 'Price: low to high', 'Price: high to low'].map(item => (
          <Chip
            key={item}
            label={item}
            active={sort === item}
            onPress={() => setSort(item)}
          />
        ))}
      </ScrollView>
      {!loading && !error ? (
        <Text
          style={[
            styles.meta,
            { marginHorizontal: space.screen, marginBottom: 12 },
          ]}
        >
          {products.length} items in this selection
        </Text>
      ) : null}
      {loading ? (
        <Loading />
      ) : error ? null : products.length === 0 ? (
        <Empty
          title="Nothing listed yet"
          body="Try another category, or be the first to sell something for a charity."
        />
      ) : (
        <View style={styles.grid}>
          {[...products]
            .sort((a, b) =>
              sort === 'Price: low to high'
                ? Number(a.price) - Number(b.price)
                : sort === 'Price: high to low'
                ? Number(b.price) - Number(a.price)
                : 0,
            )
            .map(product => (
              <ProductCard
                key={String(product._id || product.slug)}
                product={product}
                style={styles.card}
              />
            ))}
        </View>
      )}
      <SectionTitle
        title="Browse by cause"
        action="Charities"
        onAction={() => navigation.navigate('CharityList')}
      />
    </Screen>
  );
}

type ProductProps = NativeStackScreenProps<RootStackParamList, 'Product'>;

export function ProductScreen({ route, navigation }: ProductProps) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const lines = useAppSelector(state => state.cart.lines);
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<
    { rating?: number; comment?: string; user?: { firstName?: string } }[]
  >([]);
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (user && product)
      fetchFavorites()
        .then(data =>
          setSaved(
            data.products.some(item => productId(item) === productId(product)),
          ),
        )
        .catch(() => undefined);
  }, [user, product]);

  useEffect(() => {
    fetchProduct(route.params.slug)
      .then(item => {
        setProduct(item);
        const id = productId(item);
        if (id) {
          fetchReviews(id)
            .then(result => setReviews(result.reviews))
            .catch(() => setReviews([]));
        }
      })
      .catch(reason =>
        setError(errorMessage(reason, 'This listing could not be opened.')),
      );
  }, [route.params.slug]);

  if (!product && !error)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!product)
    return (
      <Screen>
        <View style={styles.pad}>
          <Notice text={error} />
        </View>
      </Screen>
    );

  const split = calculateProfitSplit(
    Number(product.price) || 0,
    product.sellerSharePercent || 0,
  );
  const image = productImage(product);
  const partner = isPartnerListing(product);
  const soldOut = product.isArchived === true || product.stockRemaining === 0;
  const mine =
    !!user &&
    (partyId(product.seller) === user.id ||
      partyId(product.charity) === user.id);
  const sellerId = partyId(product.seller) || partyId(product.charity);
  const sellerType = partyId(product.seller) ? 'USER' : 'CHARITY';

  const add = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (user) await addServerCart(user.id, productId(product), 1);
      dispatch(upsertLine({ product, quantity: 1 }));
      const next = [
        ...lines.filter(line => productId(line.product) !== productId(product)),
        {
          product,
          quantity:
            (lines.find(line => productId(line.product) === productId(product))
              ?.quantity || 0) + 1,
        },
      ];
      await saveLocalCart(next);
      navigation.navigate('Cart');
    } catch (reason) {
      setError(
        errorMessage(reason, 'Could not add this item. Please try again.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {product.images?.length ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator
          contentContainerStyle={{ gap: 12 }}
        >
          {product.images
            .filter(item => item.url)
            .map((item, index) => (
              <Image
                accessibilityLabel={`${product.name || 'Item'}, photo ${
                  index + 1
                }`}
                key={`${item.url}-${index}`}
                source={{ uri: item.url }}
                style={[
                  styles.heroImage,
                  { width: 300, borderRadius: 20, margin: 12 },
                ]}
              />
            ))}
        </ScrollView>
      ) : image ? (
        <Image source={{ uri: image }} style={styles.heroImage} />
      ) : (
        <View style={[styles.heroImage, styles.fallback]} />
      )}
      <View style={styles.pad}>
        {error ? <Notice text={error} /> : null}
        {notice ? <Notice text={notice} tone="ok" /> : null}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          <Button
            label={saved ? 'Saved ♥' : 'Save ♡'}
            tone="ghost"
            loading={saving}
            onPress={async () => {
              if (!user) {
                navigation.navigate('Login');
                return;
              }
              setSaving(true);
              try {
                await toggleFavorite(user.id, productId(product), 'Product');
                setSaved(!saved);
              } catch (reason) {
                setError(errorMessage(reason, 'Could not update saved items.'));
              } finally {
                setSaving(false);
              }
            }}
          />
          <Button
            label="Share"
            tone="ghost"
            onPress={() =>
              Share.share({
                message: `${
                  product.name || 'A find for a good cause'
                } https://www.angelpage.shop/product/${encodeURIComponent(
                  product.slug || productId(product),
                )}`,
              }).catch(reason =>
                setError(errorMessage(reason, 'Could not share this item.')),
              )
            }
          />
        </View>
        <Text style={styles.charity}>{charityName(product)}</Text>
        <Text style={styles.title}>{product.name}</Text>
        <Text style={styles.price}>{money(product.price)}</Text>
        <Text style={styles.meta}>
          {[product.condition, product.brand, product.size, product.color]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        <View style={styles.split}>
          <Text style={styles.splitText}>
            Charity receives {money(split.charityProfit)}
          </Text>
          <Text style={styles.splitText}>
            Platform fee {money(split.platformFee)}
          </Text>
        </View>
        <Text style={styles.body}>
          {product.additionalInfo ||
            'The seller has not added a longer description.'}
        </Text>
        {partner ? (
          <>
            <Notice
              text={`${partnerLabel(
                product,
              )}. Angelpage earns a commission that supports charity.`}
            />
            <Button
              label={partnerLabel(product)}
              onPress={() =>
                openPartnerListing(product).catch(reason =>
                  setError(
                    errorMessage(
                      reason,
                      'The partner page could not be opened.',
                    ),
                  ),
                )
              }
            />
          </>
        ) : soldOut ? (
          <Notice text="This item has sold." />
        ) : mine ? (
          <Notice text="This is your listing." />
        ) : (
          <Button label="Add to basket" onPress={add} loading={busy} />
        )}
        <View style={styles.gap} />
        {partner ? null : (
          <Button
            label="Message seller"
            tone="ghost"
            onPress={async () => {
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
                const conversation = await startConversation({
                  buyerId: user.id,
                  buyerType: user.role,
                  sellerId,
                  sellerType,
                  productId: productId(product),
                });
                navigation.navigate('Chat', {
                  conversationId: String(conversation?._id || ''),
                  title: product.name,
                  recipientId: sellerId,
                  recipientType: sellerType,
                });
              } catch (reason) {
                setError(
                  errorMessage(
                    reason,
                    'The conversation could not be started.',
                  ),
                );
              } finally {
                setBusy(false);
              }
            }}
          />
        )}
        <Text style={styles.section}>Reviews</Text>
        {reviews.length === 0 ? (
          <Text style={styles.meta}>No approved reviews yet.</Text>
        ) : (
          reviews.map((review, index) => (
            <Text
              key={`${review.user?.firstName || 'buyer'}-${index}`}
              style={styles.body}
            >
              {review.rating}/5 · {review.user?.firstName || 'Buyer'} —{' '}
              {review.comment}
            </Text>
          ))
        )}
        {user?.role === 'USER' && !mine && !partner ? (
          <>
            <Field
              label="Your rating (1–5)"
              value={rating}
              onChangeText={setRating}
              keyboardType="number-pad"
            />
            <Field
              label="Your review"
              value={comment}
              onChangeText={setComment}
              multiline
            />
            <Button
              label="Submit review"
              tone="ghost"
              loading={busy}
              onPress={async () => {
                if (
                  !Number.isInteger(Number(rating)) ||
                  Number(rating) < 1 ||
                  Number(rating) > 5 ||
                  !comment.trim()
                ) {
                  setError(
                    'Choose a rating from 1 to 5 and write your review.',
                  );
                  return;
                }
                setBusy(true);
                setError('');
                try {
                  const result = await submitReview(
                    productId(product),
                    Number(rating),
                    comment,
                  );
                  setNotice(
                    result.message || 'Your review is waiting for approval.',
                  );
                  setComment('');
                } catch (reason) {
                  setError(
                    errorMessage(reason, 'The review was not submitted.'),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.screen, paddingTop: 12 },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  search: {
    marginTop: 12,
    marginBottom: 8,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    color: colors.text,
  },
  chips: { paddingHorizontal: space.screen, paddingVertical: 8 },
  grid: {
    paddingHorizontal: space.screen,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: { width: '48%' },
  heroImage: { height: 320, backgroundColor: colors.primaryWash },
  fallback: { backgroundColor: colors.primarySoft },
  charity: { color: colors.primary, fontWeight: '700' },
  price: { marginTop: 8, fontSize: 24, fontWeight: '700', color: colors.ink },
  meta: { marginTop: 6, color: colors.muted },
  split: {
    marginVertical: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
  },
  splitText: { color: colors.primaryDark, fontWeight: '600', marginTop: 2 },
  body: { color: colors.body, lineHeight: 22, marginBottom: 16 },
  section: {
    marginTop: 22,
    marginBottom: 8,
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
  },
  gap: { height: 10 },
});
