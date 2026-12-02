import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Empty,
  Notice,
  PoweredBy,
  ProductGrid,
  ProductGridSkeleton,
  ProductRail,
  Screen,
  SearchBar,
  SectionHeader,
  SplitBar,
  Txt,
  useNav,
} from '../components/ui';
import { BlogCard, CharityCard, EventCard } from '../components/cards';
import { StoryShelf } from '../components/StoryShelf';
import { useResource } from '../hooks/useResource';
import { fetchCategories, fetchCharities, fetchEvents, fetchLatestProducts, fetchPosts, fetchProducts } from '../services/catalog';
import { fetchOverview } from '../services/commerce';
import { useAppSelector } from '../store';
import { colors, fonts, radius, shadow, space, type } from '../theme';
import { SITE, topicImage } from '../lib/images';
import { HERO, MISSION } from '../content/site';
import { money } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';

const loadPromoted = () => fetchProducts({ promoted: true });
const loadCharities = () => fetchCharities(1);
const loadEvents = () => fetchEvents();
const loadOverview = () => fetchOverview('month');
const WIDTH = Dimensions.get('window').width;
const HERO_IMAGES = [SITE.hero1, SITE.hero2, SITE.hero3];

function Retry({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return null;
  return (
    <View style={s.pad}>
      <Notice text={error} />
      <Button label="Try again" tone="ghost" icon="refresh" onPress={retry} />
    </View>
  );
}

/** Rotating hero for visitors, same three messages as the website banner. */
function GuestHero({ onSell }: { onSell: () => void }) {
  const navigation = useNav();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollView>(null);
  const cardWidth = WIDTH - space.screen * 2;
  useEffect(() => {
    const timer = setInterval(() => {
      setIndex(current => {
        const next = (current + 1) % HERO.length;
        scroller.current?.scrollTo({ x: next * (cardWidth + 12), animated: true });
        return next;
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [cardWidth]);
  return (
    <View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled={false}
        snapToInterval={cardWidth + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.heroRow}
        onMomentumScrollEnd={event => setIndex(Math.round(event.nativeEvent.contentOffset.x / (cardWidth + 12)))}
      >
        {HERO.map((slide, slideIndex) => (
          <View key={slide.tab} style={[s.hero, { width: cardWidth }]}>
            <Image source={{ uri: HERO_IMAGES[slideIndex % HERO_IMAGES.length] }} style={StyleSheet.absoluteFill} />
            <View style={s.heroShade} />
            <View style={s.heroCopy}>
              <View style={s.heroTab}>
                <Text style={s.heroTabText}>{slide.tab}</Text>
              </View>
              <Text style={s.heroTitle}>{slide.title}</Text>
              <Text style={s.heroBody} numberOfLines={3}>
                {slide.body}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={s.dots}>
        {HERO.map((slide, dot) => (
          <View key={slide.tab} style={[s.dot, dot === index && s.dotOn]} />
        ))}
      </View>
      <View style={s.heroActions}>
        <Button label="Shop to support" icon="shopping-outline" onPress={() => navigation.navigate('Shop')} style={s.flex} />
        <Button label="Sell for good" tone="ghost" icon="tag-outline" onPress={onSell} style={s.flex} />
      </View>
    </View>
  );
}

function MemberTop({ firstName, raised, sold }: { firstName: string; raised?: number; sold?: number }) {
  const navigation = useNav();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const actions = [
    { label: 'Orders', icon: 'package-variant-closed', go: () => navigation.navigate('AccountSection', { section: 'bought', title: 'Purchases' }) },
    { label: 'Saved', icon: 'heart-outline', go: () => navigation.navigate('Favorites') },
    { label: 'Messages', icon: 'message-text-outline', go: () => navigation.navigate('Messages') },
    { label: 'Listings', icon: 'tag-outline', go: () => navigation.navigate('AccountSection', { section: 'listings', title: 'My listings' }) },
  ];
  return (
    <View style={s.pad}>
      <Txt variant="small">{greeting},</Txt>
      <Txt variant="display">{firstName}</Txt>
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('AccountSection', { section: 'overview', title: 'Overview' })} style={({ pressed }) => [s.impact, pressed && s.pressed]}>
        <View style={s.flex}>
          <Text style={s.impactEyebrow}>Your impact this month</Text>
          <Text style={s.impactValue}>{money(raised || 0)}</Text>
          <Text style={s.impactBody}>{sold ? `raised for charity from ${sold} item${sold === 1 ? '' : 's'} sold` : 'List an item to start raising for a cause'}</Text>
        </View>
        <View style={s.impactIcon}>
          <Icon name="chart-arc" size={26} color={colors.white} />
        </View>
      </Pressable>
      <View style={s.quick}>
        {actions.map(item => (
          <Pressable key={item.label} accessibilityRole="button" onPress={item.go} style={({ pressed }) => [s.quickItem, pressed && s.pressed]}>
            <View style={s.quickIcon}>
              <Icon name={item.icon} size={22} color={colors.primary} />
            </View>
            <Text style={s.quickText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ValueStrip() {
  const items = [
    { icon: 'shield-check-outline', text: 'Payment held until delivery' },
    { icon: 'check-decagram-outline', text: 'Verified charities' },
    { icon: 'recycle', text: 'Pre-loved, less waste' },
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.values}>
      {items.map(item => (
        <View key={item.icon} style={s.value}>
          <Icon name={item.icon} size={18} color={colors.primary} />
          <Text style={s.valueText}>{item.text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function HowItWorks() {
  const navigation = useNav();
  const [price, setPrice] = useState(40);
  const [share, setShare] = useState(0);
  return (
    <View>
      <SectionHeader eyebrow="Small actions. Shared good." title="How Angelpage works" action="Learn more" onAction={() => navigation.navigate('HowItWorks')} />
      <View style={s.pad}>
        {[
          ['camera-outline', 'Find or list an item', 'Give something a second life in a few taps.'],
          ['hand-heart-outline', 'Choose your cause', 'The charity share is on every listing.'],
          ['truck-check-outline', 'Make a difference', 'Funds release once the buyer has the item.'],
        ].map(([icon, title, body], index) => (
          <View key={icon} style={s.step}>
            <View style={s.stepIcon}>
              <Icon name={icon} size={22} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text style={s.stepNumber}>Step {index + 1}</Text>
              <Text style={s.stepTitle}>{title}</Text>
              <Txt variant="small">{body}</Txt>
            </View>
          </View>
        ))}
        <Card tone="dark" style={s.calc}>
          <Text style={s.impactEyebrow}>Try the split</Text>
          <Text style={s.calcTitle}>
            Sell for <Text style={s.calcStrong}>{money(price)}</Text>, keep <Text style={s.calcStrong}>{share}%</Text> of the rest
          </Text>
          <View style={s.calcControls}>
            {[20, 40, 100].map(value => (
              <Pressable key={value} onPress={() => setPrice(value)} style={[s.calcChip, price === value && s.calcChipOn]}>
                <Text style={[s.calcChipText, price === value && s.calcChipTextOn]}>{money(value)}</Text>
              </Pressable>
            ))}
            <View style={s.calcGap} />
            {[0, 50].map(value => (
              <Pressable key={value} onPress={() => setShare(value)} style={[s.calcChip, share === value && s.calcChipOn]}>
                <Text style={[s.calcChipText, share === value && s.calcChipTextOn]}>{value ? 'Keep 50%' : 'Give all'}</Text>
              </Pressable>
            ))}
          </View>
          <SplitBar price={price} sellerSharePercent={share} />
        </Card>
      </View>
    </View>
  );
}

export function HomeScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Home'>) {
  const user = useAppSelector(state => state.session.user);
  const products = useResource(fetchLatestProducts);
  const promoted = useResource(loadPromoted);
  const categories = useResource(fetchCategories);
  const charities = useResource(loadCharities);
  const events = useResource(loadEvents);
  const posts = useResource(fetchPosts);
  const overview = useResource(loadOverview, Boolean(user));
  const seller = overview.data?.seller as { charityProfit?: number; itemsSold?: number } | undefined;
  const firstName = (user?.firstName || user?.name || 'friend').split(' ')[0];
  const startSelling = () => (user ? navigation.navigate('Sell') : navigation.navigate('Register', { intent: 'sell' }));
  const refresh = () => {
    products.reload();
    promoted.reload();
    categories.reload();
    charities.reload();
    events.reload();
    posts.reload();
    overview.reload();
  };
  return (
    <Screen refreshing={products.loading && Boolean(products.data)} onRefresh={refresh}>
      <View style={s.searchWrap}>
        <SearchBar placeholder="Find something good" onPress={() => navigation.navigate('Search')} onCamera={() => navigation.navigate('Search')} />
      </View>
      {user ? <MemberTop firstName={firstName} raised={seller?.charityProfit} sold={seller?.itemsSold} /> : <GuestHero onSell={startSelling} />}
      <ValueStrip />

      <SectionHeader title="Find your kind of good" action="All categories" onAction={() => navigation.navigate('Categories')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
        {(categories.data || []).map(category => (
          <Pressable key={category.id} accessibilityRole="button" onPress={() => navigation.navigate('Shop', { category: category.id, title: category.name })} style={({ pressed }) => [s.category, pressed && s.pressed]}>
            <Image source={{ uri: topicImage(category.id) }} style={s.categoryImage} />
            <Text style={s.categoryText} numberOfLines={2}>
              {category.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <SectionHeader eyebrow="Just listed" title="Fresh finds" action="Shop all" onAction={() => navigation.navigate('Shop')} />
      <Retry error={products.error} retry={products.reload} />
      {products.loading && !products.data ? <ProductGridSkeleton /> : <ProductGrid products={(products.data || []).slice(0, 6)} />}
      {!products.loading && !products.error && !products.data?.length ? (
        <Empty icon="tag-heart-outline" title="New finds are on their way" body="Have something to give a second life?" action="List an item" onAction={startSelling} />
      ) : null}
      {products.data?.length ? (
        <View style={s.pad}>
          <Button label="Explore the shop" tone="ghost" iconRight="arrow-right" onPress={() => navigation.navigate('Shop')} style={s.mt} />
        </View>
      ) : null}

      <Pressable accessibilityRole="button" onPress={startSelling} style={({ pressed }) => [s.declutter, pressed && s.pressed]}>
        <Image source={{ uri: SITE.seller }} style={s.declutterImage} />
        <View style={s.declutterCopy}>
          <Text style={s.impactEyebrow}>Declutter for good</Text>
          <Text style={s.declutterTitle}>Turn what you don't use into support for a cause.</Text>
          <View style={s.declutterLink}>
            <Text style={s.declutterLinkText}>Start selling</Text>
            <Icon name="arrow-right" size={16} color={colors.white} />
          </View>
        </View>
      </Pressable>

      {promoted.data?.length ? (
        <>
          <SectionHeader eyebrow="Spotlight" title="Promoted picks" />
          <ProductRail products={promoted.data.slice(0, 8)} />
        </>
      ) : null}

      <StoryShelf />

      <SectionHeader eyebrow="Meet the causes" title="Charities to get behind" action="See all" onAction={() => navigation.navigate('CharityList')} />
      <Retry error={charities.error} retry={charities.reload} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} snapToInterval={272} decelerationRate="fast">
        {(charities.data?.charities || []).slice(0, 8).map((charity, index) => (
          <CharityCard key={String(charity._id)} charity={charity} index={index} />
        ))}
      </ScrollView>

      {!user ? <HowItWorks /> : null}

      {events.data?.length ? (
        <>
          <SectionHeader eyebrow="Be part of something" title="Appeals & events" action="See all" onAction={() => navigation.navigate('Events')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} snapToInterval={262} decelerationRate="fast">
            {events.data.slice(0, 6).map(event => (
              <EventCard key={String(event._id || event.slug)} event={event} />
            ))}
          </ScrollView>
        </>
      ) : (
        <Retry error={events.error} retry={events.reload} />
      )}

      {!user ? (
        <>
          <SectionHeader eyebrow="Our mission" title="Everyday buying, real good" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
            {MISSION.map((item, index) => (
              <View key={item.title} style={[s.mission, index === 0 && s.missionOn]}>
                <Text style={[s.missionNumber, index === 0 && s.onDark]}>0{index + 1}</Text>
                <Text style={[s.stepTitle, index === 0 && s.onDark]}>{item.title}</Text>
                <Text style={[s.missionBody, index === 0 && s.onDarkMuted]}>{item.body}</Text>
              </View>
            ))}
          </ScrollView>
        </>
      ) : null}

      {posts.data?.length ? (
        <>
          <SectionHeader eyebrow="The good journal" title="Stories & guides" action="Read more" onAction={() => navigation.navigate('Blog')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
            {posts.data.slice(0, 4).map((post, index) => (
              <BlogCard key={String(post.slug || post._id)} post={post} index={index} />
            ))}
          </ScrollView>
        </>
      ) : null}
      <PoweredBy />
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen },
  mt: { marginTop: 20 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  onDark: { color: colors.white },
  onDarkMuted: { color: 'rgba(255,255,255,0.75)' },
  searchWrap: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 18 },
  heroRow: { paddingHorizontal: space.screen, gap: 12 },
  hero: { height: 380, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.primaryDark, justifyContent: 'flex-end' },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(36,3,58,0.5)' },
  heroCopy: { padding: 22, gap: 10 },
  heroTab: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill },
  heroTabText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 11.5 },
  heroTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.white },
  heroBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.85)' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lineStrong },
  dotOn: { width: 22, backgroundColor: colors.primary },
  heroActions: { flexDirection: 'row', gap: 10, paddingHorizontal: space.screen, marginTop: 16 },
  impact: { marginTop: 18, padding: 20, borderRadius: radius.xl, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', gap: 14, ...shadow.raised },
  impactEyebrow: { ...type.eyebrow, color: colors.lilac },
  impactValue: { fontFamily: fonts.display, fontSize: 38, lineHeight: 46, color: colors.white, marginTop: 4 },
  impactBody: { fontFamily: fonts.regular, fontSize: 13, color: 'rgba(255,255,255,0.82)' },
  impactIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  quick: { flexDirection: 'row', gap: 10, marginTop: 16 },
  quickItem: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.white, ...shadow.card },
  quickIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  quickText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  values: { paddingHorizontal: space.screen, gap: 8, paddingTop: 22 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.primaryWash, borderWidth: 1, borderColor: colors.primarySoft },
  valueText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.primaryDark },
  rail: { paddingHorizontal: space.screen, gap: 12 },
  category: { width: 84, alignItems: 'center', gap: 8 },
  categoryImage: { width: 80, height: 80, borderRadius: 26, backgroundColor: colors.primarySoft },
  categoryText: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.ink, textAlign: 'center' },
  declutter: { marginHorizontal: space.screen, marginTop: 34, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.primaryDark, flexDirection: 'row', minHeight: 170 },
  declutterImage: { width: '38%', backgroundColor: colors.primarySoft },
  declutterCopy: { flex: 1, padding: 18, gap: 8, justifyContent: 'center' },
  declutterTitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: colors.white },
  declutterLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  declutterLinkText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', marginBottom: 18 },
  stepIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepNumber: { ...type.caption, color: colors.primary },
  stepTitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  calc: { gap: 14, marginTop: 4 },
  calcTitle: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: colors.white },
  calcStrong: { fontFamily: fonts.semibold },
  calcControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  calcGap: { width: 6 },
  calcChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.12)' },
  calcChipOn: { backgroundColor: colors.white },
  calcChipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.white },
  calcChipTextOn: { color: colors.primaryDark },
  mission: { width: 240, padding: 20, borderRadius: radius.lg, backgroundColor: colors.white, gap: 8, ...shadow.card },
  missionOn: { backgroundColor: colors.primary },
  missionNumber: { fontFamily: fonts.display, fontSize: 28, color: colors.primary },
  missionBody: { ...type.small },
});
