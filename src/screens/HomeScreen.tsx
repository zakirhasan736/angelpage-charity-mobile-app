import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Loading,
  Notice,
  PoweredBy,
  ProductCard,
  Screen,
} from '../components/ui';
import { colors, space } from '../theme';
import { FALLBACK_CATEGORIES, type Category } from '../constants/categories';
import {
  CHARITY_SHARE_PERCENT,
  PLATFORM_FEE_PERCENT,
  calculateProfitSplit,
  money,
} from '../lib/money';
import { SITE, topicImage, CHARITY_PHOTOS, BLOG_PHOTOS } from '../lib/images';
import {
  fetchCategories,
  fetchCharities,
  fetchEvents,
  fetchLatestProducts,
  fetchPosts,
  fetchProducts,
  fetchReels,
} from '../services/catalog';
import { errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import type { Charity, Product } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

const SLIDE_MS = 6500;
const EXAMPLE_PRICE = 40;

const GUEST_SLIDES = [
  {
    tab: 'Choose your split',
    eyebrow: 'Giving has never been easier',
    title: `Give up to ${CHARITY_SHARE_PERCENT}% of every sale to a cause you love.`,
    body: 'Sell what you no longer need and decide how much of each sale goes to the charity you care about. Buyers see the split before they pay.',
    image: { uri: SITE.hero1 },
  },
  {
    tab: 'Verified charities',
    eyebrow: 'Charities you can trust',
    title: 'Shop pre-loved from charities we check first.',
    body: 'Every charity is reviewed before its storefront opens. Browse their shops in the United States, Canada and the United Kingdom.',
    image: { uri: SITE.hero3 },
  },
  {
    tab: 'Every sale counts',
    eyebrow: 'Your impact matters',
    title: 'Every purchase funds a better tomorrow.',
    body: 'Buy something you love, see exactly how much reaches the cause, and relax: your payment is held until the item arrives.',
    image: { uri: SITE.hero2 },
  },
];

const MEMBER_SLIDES = [
  {
    eyebrow: 'Clear out, give back',
    title: 'List an item in minutes and choose your charity split',
    cta: 'Sell an item',
    image: { uri: SITE.hero1 },
    go: 'Sell' as const,
  },
  {
    eyebrow: 'Shop for good',
    title: 'Pre-loved finds that fund the causes you care about',
    cta: 'Browse the shop',
    image: { uri: SITE.hero3 },
    go: 'Shop' as const,
  },
  {
    eyebrow: 'Events',
    title: 'Back an appeal or vote on what a charity funds next',
    cta: 'See events',
    image: { uri: SITE.hero2 },
    go: 'Events' as const,
  },
];

const SELLER_STEPS = [
  {
    icon: 'camera-outline',
    title: 'List in minutes',
    text: 'A few photos, a price and a short description.',
  },
  {
    icon: 'hand-heart-outline',
    title: 'Pick a charity and split',
    text: `Give up to ${CHARITY_SHARE_PERCENT}%, or keep part of the sale.`,
  },
  {
    icon: 'truck-outline',
    title: 'Ship and get paid',
    text: 'Funds are released once the buyer has the item.',
  },
];

const BUYER_STEPS = [
  {
    icon: 'magnify',
    title: 'Find something you love',
    text: 'Fashion, homeware, books, electronics and more.',
  },
  {
    icon: 'handshake-outline',
    title: 'See where the money goes',
    text: 'The charity share is on every product.',
  },
  {
    icon: 'shield-check-outline',
    title: 'Pay safely',
    text: 'Your payment is held until the order is delivered.',
  },
];

const MISSION = [
  {
    icon: 'hand-heart-outline',
    title: 'You choose the split',
    body: `After a ${PLATFORM_FEE_PERCENT}% platform fee, sellers decide how much goes to their charity, up to ${CHARITY_SHARE_PERCENT}% of the price.`,
  },
  {
    icon: 'account-group-outline',
    title: 'Who we are',
    body: 'A marketplace built for people and businesses who want everyday buying and selling to support the charities they love.',
  },
  {
    icon: 'briefcase-outline',
    title: 'For businesses',
    body: 'Brands can sell new products and excess stock to meet their CSR goals while funding a charity they choose.',
  },
  {
    icon: 'leaf',
    title: 'Good for the planet',
    body: 'Every pre-loved sale keeps a useful item in circulation and out of landfill.',
  },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function Heading({
  eyebrow,
  title,
  body,
  action,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.display}>{title}</Text>
        {body ? <Text style={styles.headingBody}>{body}</Text> : null}
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} style={styles.headingAction}>
          <Text style={styles.headingActionText}>{action}</Text>
          <Icon name="arrow-right" size={16} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function HomeScreen({ navigation }: Props) {
  const user = useAppSelector(state => state.session.user);
  const signedIn = Boolean(user);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [learnMore, setLearnMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [sellerKeeps, setSellerKeeps] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [promoted, setPromoted] = useState<Product[]>([]);
  const [charities, setCharities] = useState<Charity[]>([]);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [posts, setPosts] = useState<Record<string, unknown>[]>([]);
  const [reels, setReels] = useState<Record<string, unknown>[]>([]);
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const split = calculateProfitSplit(EXAMPLE_PRICE, sellerKeeps);
  const guest = GUEST_SLIDES[slide % GUEST_SLIDES.length];
  const member = MEMBER_SLIDES[slide % MEMBER_SLIDES.length];
  const firstName = (user?.firstName || user?.name || '').split(' ')[0];

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => setSlide(current => current + 1), SLIDE_MS);
    return () => clearInterval(timer);
  }, [paused, slide]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    Promise.allSettled([
      fetchLatestProducts(),
      fetchProducts({ promoted: true }),
      fetchCharities(1),
      fetchEvents(),
      fetchPosts(),
      fetchReels(),
      fetchCategories(),
    ]).then(results => {
      if (!live) return;
      const [
        latest,
        promo,
        charityPage,
        eventList,
        postList,
        reelList,
        categoryList,
      ] = results;
      if (latest.status === 'fulfilled') setProducts(latest.value.slice(0, 8));
      if (promo.status === 'fulfilled') setPromoted(promo.value.slice(0, 6));
      if (charityPage.status === 'fulfilled')
        setCharities(charityPage.value.charities.slice(0, 8));
      if (eventList.status === 'fulfilled')
        setEvents(eventList.value.slice(0, 4));
      if (postList.status === 'fulfilled') setPosts(postList.value.slice(0, 3));
      if (reelList.status === 'fulfilled') setReels(reelList.value.slice(0, 8));
      if (categoryList.status === 'fulfilled' && categoryList.value.length)
        setCategories(categoryList.value);
      if (latest.status === 'rejected')
        setError(
          errorMessage(
            latest.reason,
            'Some of the shop could not load. Open Shop to try again.',
          ),
        );
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [refresh]);

  const startSelling = () =>
    signedIn
      ? navigation.navigate('Sell')
      : navigation.navigate('Register', { intent: 'sell' });

  return (
    <Screen refreshing={loading} onRefresh={() => setRefresh(refresh + 1)}>
      <View style={styles.pad}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search for an item"
          style={styles.searchEntry}
          onPress={() => navigation.navigate('Search')}
        >
          <Icon name="magnify" size={22} color={colors.primary} />
          <Text style={styles.searchEntryText}>
            Find your next feel-good find
          </Text>
          <Icon name="camera-outline" size={22} color={colors.primary} />
        </Pressable>
      </View>
      {signedIn ? (
        <View style={styles.pad}>
          <View style={styles.memberCard}>
            <View style={styles.memberRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(firstName || 'A').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View>
                <Text style={styles.hello}>{greeting()}</Text>
                <Text style={styles.role}>
                  {user?.role === 'CHARITY'
                    ? 'Charity'
                    : user?.role === 'ADMIN'
                    ? 'Admin'
                    : 'Member'}
                </Text>
              </View>
            </View>
            <Text style={styles.memberTitle}>
              Welcome back{firstName ? `, ${firstName}` : ''}
            </Text>
            <Pressable
              style={styles.nudge}
              onPress={() => navigation.navigate('Shop')}
            >
              <View style={styles.nudgeIcon}>
                <Icon name="sparkles" size={18} color={colors.white} />
              </View>
              <Text style={styles.nudgeText}>
                New pre-loved finds just landed
              </Text>
              <Text style={styles.nudgeCta}>Browse</Text>
            </Pressable>
          </View>
          <Pressable
            style={styles.memberSlide}
            onPress={() =>
              navigation.navigate(member.go === 'Sell' ? 'Sell' : member.go)
            }
          >
            <Image source={member.image} style={styles.memberImage} />
            <View style={styles.memberCopy}>
              <Text style={styles.eyebrowLight}>{member.eyebrow}</Text>
              <Text style={styles.memberSlideTitle}>{member.title}</Text>
              <Text style={styles.memberCta}>{member.cta}</Text>
            </View>
          </Pressable>
        </View>
      ) : (
        <View style={styles.hero}>
          <Image source={guest.image} style={styles.heroImage} />
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrowLight}>{guest.eyebrow}</Text>
            <Text style={styles.heroTitle}>{guest.title}</Text>
            <Text style={styles.heroBody}>{guest.body}</Text>
            <View style={styles.heroButtons}>
              <Pressable style={styles.sellPill} onPress={startSelling}>
                <Text style={styles.sellPillText}>Start selling</Text>
                <Icon name="arrow-right" size={16} color={colors.primary} />
              </Pressable>
              <Pressable
                style={styles.shopPill}
                onPress={() => navigation.navigate('Shop')}
              >
                <Text style={styles.shopPillText}>Shop to give</Text>
              </Pressable>
            </View>
            <View style={styles.trust}>
              <Text style={styles.trustItem}>Verified charities</Text>
              <Text style={styles.trustItem}>Payment held until delivery</Text>
              <Text style={styles.trustItem}>USA · Canada · UK</Text>
            </View>
            <View style={styles.progressRow}>
              {GUEST_SLIDES.map((item, index) => (
                <Pressable
                  key={item.tab}
                  style={styles.progressHit}
                  onPress={() => setSlide(index)}
                  accessibilityLabel={item.tab}
                >
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        index === slide % GUEST_SLIDES.length &&
                          styles.progressOn,
                      ]}
                    />
                  </View>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setPaused(value => !value)}
                accessibilityLabel={
                  paused ? 'Play slideshow' : 'Pause slideshow'
                }
                style={styles.pause}
              >
                <Icon
                  name={paused ? 'play' : 'pause'}
                  size={14}
                  color={colors.white}
                />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <View style={styles.valueCard}>
        {[
          {
            icon: 'recycle',
            title: 'Sustainable',
            text: 'Give pre-loved items a second life',
          },
          {
            icon: 'heart',
            title: 'You choose the split',
            text: `Up to ${CHARITY_SHARE_PERCENT}% of each sale can go to charity`,
          },
          {
            icon: 'shield-check-outline',
            title: 'Buyer protection',
            text: 'Payment is held until your order arrives',
          },
        ].map(point => (
          <View key={point.title} style={styles.valueRow}>
            <View style={styles.valueIcon}>
              <Icon name={point.icon} size={22} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.valueTitle}>{point.title}</Text>
              <Text style={styles.valueText}>{point.text}</Text>
            </View>
          </View>
        ))}
      </View>

      {error ? (
        <View style={styles.pad}>
          <Notice text={error} />
          <Button
            label="Try again"
            tone="ghost"
            onPress={() => setRefresh(refresh + 1)}
          />
        </View>
      ) : null}

      {!signedIn ? (
        <View style={styles.pad}>
          <Button
            label={
              learnMore
                ? 'Less about how it works'
                : 'How does shopping support charity?'
            }
            tone="ghost"
            onPress={() => setLearnMore(!learnMore)}
          />
        </View>
      ) : null}
      {!signedIn && learnMore ? (
        <View style={styles.pad}>
          <View style={styles.sideCard}>
            <Image source={{ uri: SITE.seller }} style={styles.sideImage} />
            <View style={styles.sideBadge}>
              <Text style={styles.sideBadgeText}>01 · For sellers</Text>
            </View>
            <Text style={styles.sideTitle}>Where sellers are donors</Text>
            <Text style={styles.sideBody}>
              List your pre-loved items on the storefront of the charity you
              choose, and decide how much of each sale goes to the cause.
            </Text>
            {SELLER_STEPS.map((step, index) => (
              <View key={step.title} style={styles.stepRow}>
                <View style={styles.stepIcon}>
                  <Icon name={step.icon} size={18} color="#D9B8EE" />
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{index + 1}</Text>
                  </View>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepText}>{step.text}</Text>
                </View>
              </View>
            ))}
            <Pressable
              style={styles.whitePill}
              onPress={() => navigation.navigate('HowItWorks')}
            >
              <Text style={styles.whitePillText}>How selling works</Text>
            </Pressable>
          </View>

          <View style={[styles.sideCard, styles.gap]}>
            <Image source={{ uri: SITE.buyer }} style={styles.sideImage} />
            <View style={styles.sideBadge}>
              <Text style={styles.sideBadgeText}>02 · For buyers</Text>
            </View>
            <Text style={styles.sideTitle}>…and buyers are givers</Text>
            <Text style={styles.sideBody}>
              Shop pre-loved finds from people and charity shops. Every listing
              shows exactly how much of the price reaches the cause.
            </Text>
            {BUYER_STEPS.map((step, index) => (
              <View key={step.title} style={styles.stepRow}>
                <View style={styles.stepIcon}>
                  <Icon name={step.icon} size={18} color="#D9B8EE" />
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{index + 1}</Text>
                  </View>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepText}>{step.text}</Text>
                </View>
              </View>
            ))}
            <Pressable
              style={styles.whitePill}
              onPress={() => navigation.navigate('Shop')}
            >
              <Text style={styles.whitePillText}>Start shopping</Text>
            </Pressable>
          </View>

          <View style={styles.splitCard}>
            <Text style={styles.eyebrow}>One shared outcome</Text>
            <Text style={styles.splitTitle}>
              More money for the causes people care about
            </Text>
            <Text style={styles.splitHint}>
              On a {money(EXAMPLE_PRICE).replace(/\.00$/, '')} sale, choose how
              much the seller keeps.
            </Text>
            <View style={styles.bar}>
              <View
                style={[styles.fee, { width: `${PLATFORM_FEE_PERCENT}%` }]}
              />
              {split.sellerProfit > 0 ? (
                <View
                  style={[
                    styles.seller,
                    { width: `${(split.sellerProfit / EXAMPLE_PRICE) * 100}%` },
                  ]}
                />
              ) : null}
              <View style={styles.charity} />
            </View>
            <View style={styles.splitLine}>
              <Text style={styles.splitLabel}>Charity</Text>
              <Text style={styles.splitMoney}>
                {money(split.charityProfit)}
              </Text>
            </View>
            <View style={styles.splitLine}>
              <Text style={styles.splitMuted}>Seller keeps</Text>
              <Text style={styles.splitMuted}>{money(split.sellerProfit)}</Text>
            </View>
            <View style={styles.splitLine}>
              <Text style={styles.splitMuted}>
                Platform fee ({PLATFORM_FEE_PERCENT}%)
              </Text>
              <Text style={styles.splitMuted}>{money(split.platformFee)}</Text>
            </View>
            <Text style={styles.sliderLabel}>
              Seller keeps {sellerKeeps}% of the rest
            </Text>
            <View style={styles.slider}>
              {[0, 20, 40, 60, 80, 100].map(value => (
                <Pressable
                  key={value}
                  onPress={() => setSellerKeeps(value)}
                  style={[
                    styles.sliderDot,
                    sellerKeeps === value && styles.sliderDotOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.sliderDotText,
                      sellerKeeps === value && styles.sliderDotTextOn,
                    ]}
                  >
                    {value}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      <Heading
        eyebrow="Community"
        title={
          signedIn ? 'New from the community' : 'See where your money goes'
        }
        body={
          reels.length
            ? 'Short videos and photos from charities and members.'
            : 'Stories appear here when the community posts them.'
        }
        action="Reels"
        onAction={() => navigation.navigate('Reels')}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hList}
      >
        {reels.map(reel => (
          <Pressable
            key={String(reel._id || reel.slug)}
            style={styles.reel}
            onPress={() => navigation.navigate('Reels')}
          >
            <Icon name="play" size={18} color={colors.white} />
            <Text numberOfLines={3} style={styles.reelText}>
              {String(reel.title || 'Story')}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.departments}>
        <Heading
          eyebrow="Shop by department"
          title="Everything pre-loved, all for good"
          body="Every department opens the live listings, and every purchase supports a charity."
          action="Browse"
          onAction={() => navigation.navigate('Shop')}
        />
        <View style={styles.deptGrid}>
          {categories.slice(0, 8).map((category, index) => (
            <Pressable
              key={category.id}
              style={[styles.dept, index === 0 && styles.deptLead]}
              onPress={() =>
                navigation.navigate('Shop', {
                  category: category.id,
                  title: category.name,
                })
              }
            >
              <Image
                source={{ uri: topicImage(category.id) }}
                style={styles.deptPhoto}
              />
              <View style={styles.deptShade} />
              <Text
                style={[styles.deptName, index === 0 && styles.deptNameLead]}
              >
                {category.name}
              </Text>
              {index === 0 ? (
                <Text style={styles.deptBlurb}>
                  Shop{' '}
                  {category.subCategories
                    .slice(0, 3)
                    .map(item => item.name)
                    .join(', ')}{' '}
                  and more.
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      </View>

      <Heading
        eyebrow="Shop"
        title="Latest finds"
        action="Shop all"
        onAction={() => navigation.navigate('Shop')}
      />
      {loading ? (
        <Loading />
      ) : (
        <View style={styles.grid}>
          {products.map(product => (
            <ProductCard
              key={String(product._id || product.slug)}
              product={product}
              style={styles.gridCard}
            />
          ))}
        </View>
      )}

      {promoted.length ? (
        <>
          <Heading eyebrow="Featured" title="Promoted" />
          <View style={styles.grid}>
            {promoted.map(product => (
              <ProductCard
                key={`p-${product._id || product.slug}`}
                product={product}
                style={styles.gridCard}
              />
            ))}
          </View>
        </>
      ) : null}

      <Heading
        eyebrow="Events"
        title="Happening now"
        action="See all"
        onAction={() => navigation.navigate('Events')}
      />
      <View style={styles.pad}>
        {events.map(event => (
          <Pressable
            key={String(event.slug || event._id)}
            style={styles.rowCard}
            onPress={() =>
              navigation.navigate('EventDetail', {
                slug: String(event.slug || ''),
              })
            }
          >
            <Text style={styles.rowTitle}>
              {String(event.title || 'Event')}
            </Text>
            <Text numberOfLines={2} style={styles.rowBody}>
              {String(event.summary || event.description || '')}
            </Text>
          </Pressable>
        ))}
      </View>

      <Heading
        eyebrow="Charities"
        title="Charities you can support"
        body="Each one has its own storefront. Shop it, or list your items for it."
        action="Find a charity"
        onAction={() => navigation.navigate('CharityList')}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hList}
      >
        {charities.map((charity, index) => (
          <Pressable
            key={String(charity._id)}
            style={styles.charityCard}
            onPress={() =>
              charity.storefrontId
                ? navigation.navigate('CharityStore', {
                    storefrontId: charity.storefrontId,
                    name: charity.charityName,
                  })
                : navigation.navigate('CharityDetail', {
                    charityId: String(charity._id),
                  })
            }
          >
            <Image
              source={{
                uri:
                  charity.charityBannerImage ||
                  charity.profileImage ||
                  CHARITY_PHOTOS[index % CHARITY_PHOTOS.length],
              }}
              style={styles.charityBanner}
            />
            <Text numberOfLines={2} style={styles.charityName}>
              {charity.charityName}
            </Text>
            <Text style={styles.charityMeta}>Verified charity</Text>
          </Pressable>
        ))}
      </ScrollView>

      {signedIn ? null : (
        <View style={styles.pad}>
          <Image source={{ uri: SITE.about }} style={styles.missionPhoto} />
          <Text style={[styles.eyebrow, styles.gap]}>Our mission</Text>
          <Text style={styles.display}>
            Turning clutter into charity, and shopping into support
          </Text>
          <Text style={styles.headingBody}>
            We turn clutter into charity and shopping into support. List what
            you no longer need, or buy something you love, and most of the money
            reaches a verified charity.
          </Text>
          {MISSION.map(point => (
            <View key={point.title} style={styles.missionCard}>
              <Icon name={point.icon} size={18} color={colors.primary} />
              <Text style={styles.rowTitle}>{point.title}</Text>
              <Text style={styles.rowBody}>{point.body}</Text>
            </View>
          ))}
          <Pressable style={styles.primaryPill} onPress={startSelling}>
            <Text style={styles.primaryPillText}>Start selling for free</Text>
          </Pressable>
        </View>
      )}

      <Heading
        eyebrow="Journal"
        title="Stories from the community"
        body="News and stories from Angelpage, our charities and the people who give."
        action="Read all"
        onAction={() => navigation.navigate('Blog')}
      />
      <View style={styles.pad}>
        {posts.map((post, index) => (
          <Pressable
            key={String(post.slug)}
            style={styles.rowCard}
            onPress={() =>
              navigation.navigate('BlogPost', { slug: String(post.slug || '') })
            }
          >
            <Image
              source={{
                uri: String(
                  post.coverImage ||
                    post.image ||
                    BLOG_PHOTOS[index % BLOG_PHOTOS.length],
                ),
              }}
              style={styles.postPhoto}
            />
            <Text style={styles.rowTitle}>
              {String(post.title || 'Article')}
            </Text>
            <Text numberOfLines={2} style={styles.rowBody}>
              {String(post.excerpt || post.summary || '')}
            </Text>
          </Pressable>
        ))}
      </View>
      <PoweredBy />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 26,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchEntryText: { flex: 1, color: colors.body, fontSize: 14 },
  pad: { paddingHorizontal: space.screen },
  hero: {
    marginHorizontal: space.screen,
    marginTop: 12,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.ink,
  },
  heroImage: { width: '100%', height: 240 },
  heroCopy: { padding: 20 },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  eyebrowLight: {
    color: '#D9B8EE',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  heroTitle: {
    marginTop: 12,
    color: colors.white,
    fontSize: 28,
    lineHeight: 34,
  },
  heroBody: {
    marginTop: 12,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    lineHeight: 22,
  },
  heroButtons: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sellPill: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sellPillText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  shopPill: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
  },
  shopPillText: { color: colors.white, fontSize: 15, fontWeight: '600' },
  trust: { marginTop: 16, gap: 6 },
  trustItem: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5 },
  progressRow: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressHit: { flex: 1 },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  progressFill: { height: 3, width: '18%', backgroundColor: 'transparent' },
  progressOn: { width: '100%', backgroundColor: colors.white },
  pause: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberCard: {
    marginTop: 12,
    borderRadius: 24,
    padding: 20,
    backgroundColor: '#F4E9FB',
  },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  hello: { color: colors.muted, fontSize: 12 },
  role: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  memberTitle: {
    marginTop: 16,
    color: colors.ink,
    fontSize: 28,
    lineHeight: 34,
  },
  nudge: {
    marginTop: 16,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nudgeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeText: { flex: 1, color: colors.ink, fontWeight: '600' },
  nudgeCta: { color: colors.primary, fontWeight: '700' },
  memberSlide: {
    marginTop: 12,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.ink,
  },
  memberImage: { width: '100%', height: 180 },
  memberCopy: { padding: 18 },
  memberSlideTitle: {
    marginTop: 8,
    color: colors.white,
    fontSize: 24,
    lineHeight: 30,
  },
  memberCta: { marginTop: 10, color: colors.white, fontWeight: '700' },
  valueCard: {
    margin: space.screen,
    borderRadius: 24,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  valueIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  valueText: {
    marginTop: 2,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  sideCard: {
    marginTop: 8,
    borderRadius: 22,
    backgroundColor: colors.ink,
    overflow: 'hidden',
    paddingBottom: 20,
  },
  sideImage: { width: '100%', height: 180 },
  sideBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 32,
    justifyContent: 'center',
  },
  sideBadgeText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  sideTitle: {
    marginTop: 8,
    paddingHorizontal: 20,
    color: colors.white,
    fontSize: 23,
    lineHeight: 28,
  },
  sideBody: {
    marginTop: 8,
    paddingHorizontal: 20,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    lineHeight: 22,
  },
  stepRow: {
    marginTop: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    gap: 12,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  stepTitle: { color: colors.white, fontSize: 14, fontWeight: '700' },
  stepText: { color: 'rgba(255,255,255,0.6)', fontSize: 13, lineHeight: 18 },
  whitePill: {
    alignSelf: 'flex-start',
    marginTop: 18,
    marginLeft: 20,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  whitePillText: { color: colors.ink, fontWeight: '700' },
  gap: { marginTop: 14 },
  splitCard: {
    marginTop: 14,
    borderRadius: 22,
    backgroundColor: '#F6EEFA',
    padding: 20,
  },
  splitTitle: { marginTop: 8, color: colors.ink, fontSize: 24, lineHeight: 30 },
  splitHint: { marginTop: 8, color: '#6B686E', fontSize: 13, lineHeight: 18 },
  bar: {
    marginTop: 16,
    height: 12,
    borderRadius: 8,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: '#8A3FC7',
  },
  fee: { backgroundColor: '#C2771A' },
  seller: { backgroundColor: '#00977A', marginLeft: 2 },
  charity: { flex: 1, backgroundColor: '#8A3FC7', marginLeft: 2 },
  splitLine: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  splitLabel: { color: colors.ink, fontWeight: '700' },
  splitMoney: { color: colors.ink, fontSize: 20 },
  splitMuted: { color: colors.body },
  sliderLabel: {
    marginTop: 14,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  slider: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sliderDot: {
    minWidth: 36,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  sliderDotOn: { backgroundColor: colors.primary },
  sliderDotText: { color: colors.body, fontSize: 12, fontWeight: '700' },
  sliderDotTextOn: { color: colors.white },
  heading: {
    marginTop: 28,
    marginBottom: 12,
    paddingHorizontal: space.screen,
    gap: 8,
  },
  headingCopy: { gap: 6 },
  display: { color: colors.ink, fontSize: 26, lineHeight: 32 },
  headingBody: { color: '#6B686E', fontSize: 14, lineHeight: 21 },
  headingAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  headingActionText: { color: colors.primary, fontWeight: '600' },
  hList: { paddingHorizontal: space.screen, gap: 12 },
  reel: {
    width: 148,
    height: 210,
    borderRadius: 20,
    backgroundColor: colors.primaryDark,
    padding: 14,
    justifyContent: 'space-between',
  },
  reelText: { color: colors.white, fontWeight: '700' },
  departments: { marginTop: 12, backgroundColor: '#FCF7FE', paddingBottom: 8 },
  deptGrid: {
    paddingHorizontal: space.screen,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  dept: {
    width: '47%',
    height: 150,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.primary,
    padding: 14,
    justifyContent: 'flex-end',
  },
  deptLead: { width: '100%', height: 190 },
  deptPhoto: { ...StyleSheet.absoluteFillObject },
  deptShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11,1,18,0.35)',
  },
  deptName: { color: colors.white, fontSize: 17, fontWeight: '700' },
  deptNameLead: { fontSize: 24 },
  deptBlurb: { marginTop: 4, color: 'rgba(255,255,255,0.8)', fontSize: 13 },
  grid: {
    paddingHorizontal: space.screen,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridCard: { width: '48%' },
  rowCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 10,
  },
  rowTitle: {
    marginTop: 8,
    color: colors.ink,
    fontWeight: '700',
    fontSize: 15,
  },
  rowBody: { marginTop: 4, color: colors.muted, lineHeight: 20 },
  charityCard: {
    width: 220,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  charityBanner: { height: 96, backgroundColor: colors.primarySoft },
  postPhoto: { height: 120, borderRadius: 12, marginBottom: 8 },
  charityName: {
    marginTop: 12,
    marginHorizontal: 14,
    color: colors.ink,
    fontWeight: '700',
    fontSize: 16,
  },
  charityMeta: {
    margin: 14,
    marginTop: 4,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  missionPhoto: { width: '100%', height: 220, borderRadius: 22, marginTop: 8 },
  missionCard: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: colors.canvas,
    padding: 16,
  },
  primaryPill: {
    marginTop: 16,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
