import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Chip, Empty, Field, Loading, Notice, ProductCard, Screen, SectionTitle } from '../components/ui';
import { colors, space } from '../theme';
import { fetchCategories, fetchCategoryProducts, fetchProduct, fetchProducts, searchSuggest } from '../services/catalog';
import { errorMessage } from '../services/api';
import { addServerCart, fetchReviews, saveLocalCart, startConversation, submitReview } from '../services/commerce';
import { upsertLine, useAppDispatch, useAppSelector } from '../store';
import { calculateProfitSplit, money } from '../lib/money';
import { isPartnerListing, openPartnerListing, partnerLabel } from '../lib/links';
import { charityName, partyId, productId, productImage, type Product } from '../types';
import type { Category } from '../constants/categories';
import type { RootStackParamList } from '../navigation/types';

type ShopProps = NativeStackScreenProps<RootStackParamList, 'Shop'>;

export function ShopScreen({ navigation, route }: ShopProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState(route.params?.query || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const category = route.params?.category || '';
  const subcategory = route.params?.subcategory || '';

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => undefined);
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const needle = query.trim();
    const load = needle.length >= 2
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
      .catch(reason => live && setError(errorMessage(reason, 'The shop could not load.')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [category, subcategory, query]);

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>{route.params?.title || 'Shop'}</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search listings"
          placeholderTextColor={colors.muted}
          style={styles.search}
          onSubmitEditing={() => undefined}
        />
        {error ? <Notice text={error} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="All" active={!category} onPress={() => navigation.setParams({ category: undefined, subcategory: undefined, title: 'Shop' })} />
        {categories.map(item => (
          <Chip
            key={item.id}
            label={item.name}
            active={category === item.id || category === item.name}
            onPress={() => navigation.setParams({ category: item.id, subcategory: undefined, title: item.name })}
          />
        ))}
      </ScrollView>
      {category ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(categories.find(item => item.id === category)?.subCategories || []).map(sub => (
            <Chip
              key={sub.id}
              label={sub.name}
              active={subcategory === sub.id}
              onPress={() => navigation.setParams({ subcategory: sub.id, title: sub.name })}
            />
          ))}
        </ScrollView>
      ) : null}
      {loading ? <Loading /> : products.length === 0 ? <Empty title="Nothing listed yet" body="Try another category, or be the first to sell something for a charity." /> : (
        <View style={styles.grid}>
          {products.map(product => <ProductCard key={String(product._id || product.slug)} product={product} style={styles.card} />)}
        </View>
      )}
      <SectionTitle title="Browse by cause" action="Charities" onAction={() => navigation.navigate('CharityList')} />
    </Screen>
  );
}

type ProductProps = NativeStackScreenProps<RootStackParamList, 'Product'>;

export function ProductScreen({ route, navigation }: ProductProps) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.session.user);
  const lines = useAppSelector(state => state.cart.lines);
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<{ rating?: number; comment?: string; user?: { firstName?: string } }[]>([]);
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchProduct(route.params.slug)
      .then(item => {
        setProduct(item);
        const id = productId(item);
        if (id) {
          fetchReviews(id).then(result => setReviews(result.reviews)).catch(() => setReviews([]));
        }
      })
      .catch(reason => setError(errorMessage(reason, 'This listing could not be opened.')));
  }, [route.params.slug]);

  if (!product && !error) return <Screen><Loading /></Screen>;
  if (!product) return <Screen><View style={styles.pad}><Notice text={error} /></View></Screen>;

  const split = calculateProfitSplit(Number(product.price) || 0, product.sellerSharePercent || 0);
  const image = productImage(product);
  const partner = isPartnerListing(product);
  const soldOut = product.isArchived === true || product.stockRemaining === 0;
  const mine = !!user && (partyId(product.seller) === user.id || partyId(product.charity) === user.id);
  const sellerId = partyId(product.seller) || partyId(product.charity);
  const sellerType = partyId(product.seller) ? 'USER' : 'CHARITY';

  const add = async () => {
    setBusy(true);
    dispatch(upsertLine({ product, quantity: 1 }));
    const next = [...lines.filter(line => productId(line.product) !== productId(product)), { product, quantity: (lines.find(line => productId(line.product) === productId(product))?.quantity || 0) + 1 }];
    await saveLocalCart(next);
    if (user) {
      try {
        await addServerCart(user.id, productId(product), 1);
      } catch (reason) {
        setError(errorMessage(reason, 'Saved on this phone. The account basket did not update.'));
      }
    }
    setBusy(false);
    navigation.navigate('Cart');
  };

  return (
    <Screen>
      {image ? <Image source={{ uri: image }} style={styles.heroImage} /> : <View style={[styles.heroImage, styles.fallback]} />}
      <View style={styles.pad}>
        {error ? <Notice text={error} /> : null}
        {notice ? <Notice text={notice} tone="ok" /> : null}
        <Text style={styles.charity}>{charityName(product)}</Text>
        <Text style={styles.title}>{product.name}</Text>
        <Text style={styles.price}>{money(product.price)}</Text>
        <Text style={styles.meta}>{[product.condition, product.brand, product.size, product.color].filter(Boolean).join(' · ')}</Text>
        <View style={styles.split}>
          <Text style={styles.splitText}>Charity receives {money(split.charityProfit)}</Text>
          <Text style={styles.splitText}>Platform fee {money(split.platformFee)}</Text>
        </View>
        <Text style={styles.body}>{product.additionalInfo || 'The seller has not added a longer description.'}</Text>
        {partner ? (
          <>
            <Notice text={`${partnerLabel(product)}. Angelpage earns a commission that supports charity.`} />
            <Button label={partnerLabel(product)} onPress={() => openPartnerListing(product).catch(reason => setError(errorMessage(reason, 'The partner page could not be opened.')))} />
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
                setError(errorMessage(reason, 'The conversation could not be started.'));
              } finally {
                setBusy(false);
              }
            }}
          />
        )}
        <Text style={styles.section}>Reviews</Text>
        {reviews.length === 0 ? <Text style={styles.meta}>No approved reviews yet.</Text> : reviews.map((review, index) => (
          <Text key={`${review.user?.firstName || 'buyer'}-${index}`} style={styles.body}>
            {review.rating}/5 · {review.user?.firstName || 'Buyer'} — {review.comment}
          </Text>
        ))}
        {user?.role === 'USER' && !mine && !partner ? (
          <>
            <Field label="Your rating (1–5)" value={rating} onChangeText={setRating} keyboardType="number-pad" />
            <Field label="Your review" value={comment} onChangeText={setComment} multiline />
            <Button label="Submit review" tone="ghost" onPress={async () => {
              setBusy(true);
              setError('');
              try {
                const result = await submitReview(productId(product), Number(rating), comment);
                setNotice(result.message || 'Your review is waiting for approval.');
                setComment('');
              } catch (reason) {
                setError(errorMessage(reason, 'The review was not submitted.'));
              } finally {
                setBusy(false);
              }
            }} />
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
  grid: { paddingHorizontal: space.screen, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { width: '48%' },
  heroImage: { height: 320, backgroundColor: colors.primaryWash },
  fallback: { backgroundColor: colors.primarySoft },
  charity: { color: colors.primary, fontWeight: '700' },
  price: { marginTop: 8, fontSize: 24, fontWeight: '700', color: colors.ink },
  meta: { marginTop: 6, color: colors.muted },
  split: { marginVertical: 14, padding: 14, borderRadius: 16, backgroundColor: colors.primarySoft },
  splitText: { color: colors.primaryDark, fontWeight: '600', marginTop: 2 },
  body: { color: colors.body, lineHeight: 22, marginBottom: 16 },
  section: { marginTop: 22, marginBottom: 8, fontSize: 18, fontWeight: '700', color: colors.ink },
  gap: { height: 10 },
});
