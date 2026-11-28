import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Empty, Field, Loading, Notice, PoweredBy, ProductCard, Screen } from '../components/ui';
import { CaptureActions } from '../components/CameraStudio';
import { colors, space } from '../theme';
import { FAQS, BUYER_STEPS, SELLER_STEPS, MISSION } from '../content/site';
import { fetchCharities, fetchCharity, fetchEvent, fetchEvents, fetchPost, fetchPosts, fetchReels, fetchStoreProducts, searchByImage, smartSearch } from '../services/catalog';
import { confirmDonation, contactUs, createDonation, fetchFavorites, fetchNotifications, markNotificationsRead, subscribe, toggleFavorite } from '../services/commerce';
import { errorMessage, listOf } from '../services/api';
import { useAppSelector } from '../store';
import { usePaymentSheet } from '@stripe/stripe-react-native';
import { presentPayment } from '../lib/pay';
import { BLOG_PHOTOS, CHARITY_PHOTOS, SITE } from '../lib/images';
import { STRIPE_PUBLISHABLE_KEY } from '@env';
import type { Charity, LocalFile, Product } from '../types';
import type { RootStackParamList } from '../navigation/types';

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>{title}</Text>
        {children}
      </View>
    </Screen>
  );
}

export function MenuScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Menu'>) {
  const user = useAppSelector(state => state.session.user);
  const tiles = [
    ['Shop all', () => navigation.navigate('Shop')],
    ['Charities', () => navigation.navigate('CharityList')],
    ['Events', () => navigation.navigate('Events')],
    ['Journal', () => navigation.navigate('Blog')],
    ['Reels', () => navigation.navigate('Reels')],
    ['How it works', () => navigation.navigate('HowItWorks')],
    ['About', () => navigation.navigate('About')],
    ['FAQ', () => navigation.navigate('Faq')],
    ['Contact', () => navigation.navigate('Contact')],
    ['Sell an item', () => (user ? navigation.navigate('Sell') : navigation.navigate('Register', { intent: 'sell' }))],
  ] as const;
  return (
    <Page title="Menu">
      <View style={styles.grid}>
        {tiles.map(([label, onPress]) => (
          <Pressable key={label} style={[styles.tile, label === 'Sell an item' && styles.tileOn]} onPress={onPress}>
            <Text style={[styles.tileText, label === 'Sell an item' && styles.tileTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.account} onPress={() => navigation.navigate(user ? 'Account' : 'Login')}>
        <Text style={styles.accountTitle}>{user ? user.name || user.email || 'My account' : 'Sign in or join'}</Text>
        <Text style={styles.accountBody}>{user ? 'Open your dashboard' : 'Buy, sell and give with Angelpage'}</Text>
      </Pressable>
      <Pressable onPress={() => navigation.navigate('Legal', { kind: 'privacy' })}><Text style={styles.link}>Privacy</Text></Pressable>
      <Pressable onPress={() => navigation.navigate('Legal', { kind: 'terms' })}><Text style={styles.link}>Terms</Text></Pressable>
      <Pressable onPress={() => navigation.navigate('Legal', { kind: 'cookies' })}><Text style={styles.link}>Cookies</Text></Pressable>
      <PoweredBy />
    </Page>
  );
}

export function SearchScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Search'>) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [note, setNote] = useState('Take a photo or type what you are looking for.');
  const [error, setError] = useState('');

  const runText = async () => {
    try {
      const data = await smartSearch(query);
      const found = listOf<Product>(data, 'products');
      setProducts(found);
      setNote(found.length ? '' : 'No visual matches. Try the shop search.');
      if (!found.length) navigation.navigate('Shop', { query, title: query || 'Shop' });
    } catch (reason) {
      setError(errorMessage(reason, 'Search is unavailable right now.'));
    }
  };

  const runPhoto = async (file: LocalFile) => {
    setError('');
    try {
      const data = await searchByImage(file);
      const found = listOf<Product>(data, 'products');
      setProducts(found);
      setNote(found.length ? 'Matches from your photo.' : String(data?.message || 'No close matches for that photo.'));
    } catch (reason) {
      setError(errorMessage(reason, 'Photo search could not run.'));
    }
  };

  return (
    <Page title="Search">
      {error ? <Notice text={error} /> : null}
      <TextInput value={query} onChangeText={setQuery} placeholder="Describe an item" placeholderTextColor={colors.muted} style={styles.search} onSubmitEditing={runText} />
      <CaptureActions onPhoto={runPhoto} allowVideo={false} />
      {note ? <Text style={styles.body}>{note}</Text> : null}
      <View style={styles.productGrid}>
        {products.map(product => <ProductCard key={String(product._id || product.slug)} product={product} style={styles.card} />)}
      </View>
    </Page>
  );
}

export function FavoritesScreen() {
  const user = useAppSelector(state => state.session.user);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) return;
    fetchFavorites().then(data => setProducts(data.products)).catch(() => undefined).finally(() => setLoading(false));
  }, [user]);
  return (
    <Page title="Saved">
      {loading ? <Loading /> : products.length === 0 ? <Empty title="Nothing saved yet" body="Tap a listing and save it to see it here and on the website." /> : (
        <View style={styles.productGrid}>{products.map(product => <ProductCard key={String(product._id)} product={product} style={styles.card} />)}</View>
      )}
    </Page>
  );
}

export function CharityListScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'CharityList'>) {
  const [search, setSearch] = useState('');
  const [charities, setCharities] = useState<Charity[]>([]);
  const [error, setError] = useState('');
  const load = (term = search) => {
    fetchCharities(1, term).then(page => setCharities(page.charities)).catch(reason => setError(errorMessage(reason, 'Charities could not load.')));
  };
  useEffect(() => { load(''); }, []);
  return (
    <Page title="Find a charity">
      {error ? <Notice text={error} /> : null}
      <TextInput value={search} onChangeText={setSearch} placeholder="Search charities" placeholderTextColor={colors.muted} style={styles.search} onSubmitEditing={() => load()} />
      {charities.map((charity, index) => (
        <Pressable key={charity._id} style={styles.cardRow} onPress={() => navigation.navigate('CharityDetail', { charityId: String(charity._id) })}>
          <Image source={{ uri: charity.profileImage || CHARITY_PHOTOS[index % CHARITY_PHOTOS.length] }} style={styles.thumb} />
          <Text style={styles.cardTitle}>{charity.charityName}</Text>
          <Text numberOfLines={2} style={styles.body}>{charity.description}</Text>
        </Pressable>
      ))}
    </Page>
  );
}

export function CharityDetailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'CharityDetail'>) {
  const user = useAppSelector(state => state.session.user);
  const [charity, setCharity] = useState<Charity | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetchCharity(route.params.charityId).then(setCharity).catch(reason => setError(errorMessage(reason, 'This charity could not be opened.')));
  }, [route.params.charityId]);
  if (!charity) return <Page title="Charity">{error ? <Notice text={error} /> : <Loading />}</Page>;
  return (
    <Page title={charity.charityName || 'Charity'}>
      <Image source={{ uri: charity.charityBannerImage || charity.profileImage || SITE.storeBanner }} style={styles.banner} />
      <Text style={styles.body}>{charity.description}</Text>
      <Button label="Visit store" onPress={() => charity.storefrontId && navigation.navigate('CharityStore', { storefrontId: charity.storefrontId, name: charity.charityName })} />
      {user ? <View style={styles.gap}><Button label="Save charity" tone="ghost" onPress={() => toggleFavorite(user.id, String(charity._id), 'Charity').catch(reason => setError(errorMessage(reason, 'Could not save this charity.')))} /></View> : null}
    </Page>
  );
}

export function CharityStoreScreen({ route }: NativeStackScreenProps<RootStackParamList, 'CharityStore'>) {
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    fetchStoreProducts(route.params.storefrontId).then(setProducts).catch(reason => setError(errorMessage(reason, 'This store could not load.')));
  }, [route.params.storefrontId]);
  return (
    <Page title={route.params.name || 'Charity shop'}>
      <Image source={{ uri: SITE.storeBanner }} style={styles.banner} />
      {error ? <Notice text={error} /> : null}
      <View style={styles.productGrid}>{products.map(product => <ProductCard key={String(product._id || product.slug)} product={product} style={styles.card} />)}</View>
      {products.length === 0 && !error ? <Empty title="No live listings" body="This charity does not have items in the shop yet." /> : null}
    </Page>
  );
}

export function EventsScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Events'>) {
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  useEffect(() => { fetchEvents().then(setEvents).catch(() => undefined); }, []);
  return (
    <Page title="Events">
      {events.map((event, index) => (
        <Pressable key={String(event.slug)} style={styles.cardRow} onPress={() => navigation.navigate('EventDetail', { slug: String(event.slug) })}>
          <Image source={{ uri: String(event.coverImage || event.image || (index % 2 ? SITE.donation : SITE.eventHero)) }} style={styles.banner} />
          <Text style={styles.cardTitle}>{String(event.title)}</Text>
          <Text style={styles.body}>{String(event.summary || event.description || '')}</Text>
        </Pressable>
      ))}
    </Page>
  );
}

export function EventDetailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'EventDetail'>) {
  const [event, setEvent] = useState<Record<string, unknown> | null>(null);
  useEffect(() => { fetchEvent(route.params.slug).then(setEvent).catch(() => undefined); }, [route.params.slug]);
  if (!event) return <Page title="Event"><Loading /></Page>;
  return (
    <Page title={String(event.title || 'Event')}>
      <Image source={{ uri: String(event.coverImage || event.image || SITE.eventHero) }} style={styles.banner} />
      <Text style={styles.body}>{String(event.summary || event.description || '')}</Text>
      <Button label="Donate" onPress={() => navigation.navigate('Donate', { slug: route.params.slug })} />
    </Page>
  );
}

export function DonateScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Donate'>) {
  const sheet = usePaymentSheet();
  const user = useAppSelector(state => state.session.user);
  const [event, setEvent] = useState<Record<string, unknown> | null>(null);
  const [amount, setAmount] = useState('20');
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchEvent(route.params.slug).then(setEvent).catch(reason => setError(errorMessage(reason, 'This event could not be opened.'))); }, [route.params.slug]);

  const pay = async () => {
    if (!event?._id) return;
    if (!STRIPE_PUBLISHABLE_KEY) {
      setError('Add STRIPE_PUBLISHABLE_KEY before donations can be charged.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await createDonation(String(event._id), { amount: Number(amount), donorName: name, donorEmail: email, donorUserId: user?.id });
      if (!created.clientSecret || !created.donation?._id) throw new Error('Donation could not start.');
      const intentId = await presentPayment(sheet, created.clientSecret);
      await confirmDonation(created.donation._id, intentId);
      setDone('Thank you. Your donation receipt is on its way.');
    } catch (reason) {
      setError(errorMessage(reason, 'The donation was not completed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Donate">
      <Image source={{ uri: SITE.donation }} style={styles.banner} />
      <Text style={styles.body}>{String(event?.title || '')}</Text>
      {error ? <Notice text={error} /> : null}
      {done ? <Notice text={done} tone="ok" /> : null}
      <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Button label="Pay donation" onPress={pay} loading={busy} />
    </Page>
  );
}

export function BlogScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Blog'>) {
  const [posts, setPosts] = useState<Record<string, unknown>[]>([]);
  useEffect(() => { fetchPosts().then(setPosts).catch(() => undefined); }, []);
  return (
    <Page title="Journal">
      <Image source={{ uri: SITE.blogHero }} style={styles.banner} />
      {posts.map((post, index) => (
        <Pressable key={String(post.slug)} style={styles.cardRow} onPress={() => navigation.navigate('BlogPost', { slug: String(post.slug) })}>
          <Image source={{ uri: String(post.coverImage || post.image || BLOG_PHOTOS[index % BLOG_PHOTOS.length]) }} style={styles.banner} />
          <Text style={styles.cardTitle}>{String(post.title)}</Text>
          <Text numberOfLines={3} style={styles.body}>{String(post.excerpt || '')}</Text>
        </Pressable>
      ))}
    </Page>
  );
}

export function BlogPostScreen({ route }: NativeStackScreenProps<RootStackParamList, 'BlogPost'>) {
  const [post, setPost] = useState<Record<string, unknown> | null>(null);
  useEffect(() => { fetchPost(route.params.slug).then(setPost).catch(() => undefined); }, [route.params.slug]);
  const text = String(post?.content || post?.excerpt || '').replace(/<[^>]+>/g, ' ');
  return <Page title={String(post?.title || 'Journal')}><Image source={{ uri: String(post?.coverImage || post?.image || SITE.blogHero) }} style={styles.banner} /><Text style={styles.body}>{text}</Text></Page>;
}

export function ReelsScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Reels'>) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  useEffect(() => { fetchReels().then(setItems).catch(() => undefined); }, []);
  return (
    <Page title="Reels">
      <Image source={{ uri: SITE.impact }} style={styles.banner} />
      <Button label="Record a story" onPress={() => navigation.navigate('ReelComposer')} />
      {items.map(item => {
        const media = (item.media || {}) as { url?: string; thumbnailUrl?: string };
        return (
          <View key={String(item._id || item.slug)} style={styles.cardRow}>
            {media.thumbnailUrl || media.url ? <Image source={{ uri: media.thumbnailUrl || media.url }} style={styles.banner} /> : null}
            <Text style={styles.cardTitle}>{String(item.title || 'Story')}</Text>
            <Text style={styles.body}>{String(item.caption || '')}</Text>
          </View>
        );
      })}
    </Page>
  );
}

export function HowItWorksScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'HowItWorks'>) {
  return (
    <Page title="How it works">
      <Image source={{ uri: SITE.howBanner }} style={styles.banner} />
      <Text style={styles.cardTitle}>For sellers</Text>
      {SELLER_STEPS.map(step => <Text key={step.title} style={styles.body}>{step.title}. {step.text}</Text>)}
      <Text style={styles.cardTitle}>For buyers</Text>
      {BUYER_STEPS.map(step => <Text key={step.title} style={styles.body}>{step.title}. {step.text}</Text>)}
      <Button label="Start shopping" onPress={() => navigation.navigate('Shop')} />
    </Page>
  );
}

export function AboutScreen() {
  return (
    <Page title="About">
      <Image source={{ uri: SITE.mission }} style={styles.banner} />
      {MISSION.map(point => (
        <View key={point.title} style={styles.cardRow}>
          <Text style={styles.cardTitle}>{point.title}</Text>
          <Text style={styles.body}>{point.body}</Text>
        </View>
      ))}
      <PoweredBy />
    </Page>
  );
}

export function FaqScreen() {
  return (
    <Page title="FAQ">
      {FAQS.map(item => (
        <View key={item.question} style={styles.cardRow}>
          <Text style={styles.cardTitle}>{item.question}</Text>
          <Text style={styles.body}>{item.answer}</Text>
        </View>
      ))}
    </Page>
  );
}

export function ContactScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  return (
    <Page title="Contact">
      {error ? <Notice text={error} /> : null}
      {note ? <Notice text={note} tone="ok" /> : null}
      <Field label="First name" value={firstName} onChangeText={setFirstName} />
      <Field label="Last name" value={lastName} onChangeText={setLastName} />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Message" value={message} onChangeText={setMessage} multiline />
      <Button label="Send" onPress={async () => {
        try {
          const result = await contactUs({ firstName, lastName, email, phone, message });
          setNote(result.message || 'Message sent.');
          setError('');
        } catch (reason) {
          setError(errorMessage(reason, 'The message was not sent.'));
        }
      }} />
      <Field label="Journal email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Button label="Subscribe" tone="dark" onPress={async () => {
        try {
          const result = await subscribe(email);
          setNote(result.message || 'You are subscribed.');
        } catch (reason) {
          setError(errorMessage(reason, 'Could not subscribe.'));
        }
      }} />
    </Page>
  );
}

const LEGAL = {
  terms: 'Angelpage is an online marketplace and community. Sellers list real goods, choose a charity, and choose the split. Buyers pay through Stripe. Funds are held until the item arrives.',
  privacy: 'We store the account, order, message, and device details needed to run the marketplace. Card numbers stay with Stripe. You can ask for your account to be deleted from Account.',
  cookies: 'The website uses necessary cookies for sign-in, the basket, and checkout. This app stores your session and basket on the phone instead.',
};

export function LegalScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Legal'>) {
  const title = route.params.kind === 'terms' ? 'Terms of service' : route.params.kind === 'privacy' ? 'Privacy policy' : 'Cookie settings';
  return <Page title={title}><Text style={styles.body}>{LEGAL[route.params.kind]}</Text></Page>;
}

export function NotificationsScreen() {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  useEffect(() => {
    fetchNotifications().then(setItems).catch(() => undefined);
    markNotificationsRead().catch(() => undefined);
  }, []);
  return (
    <Page title="Notifications">
      {items.length === 0 ? <Empty title="You are up to date" body="Order, listing, and account updates show up here." /> : items.map(item => (
        <View key={String(item._id)} style={styles.cardRow}>
          <Text style={styles.cardTitle}>{String(item.title || item.type || 'Update')}</Text>
          <Text style={styles.body}>{String(item.message || item.body || item.text || '')}</Text>
        </View>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.screen },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31%', minHeight: 84, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, justifyContent: 'flex-end' },
  tileOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tileText: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  tileTextOn: { color: colors.white },
  account: { marginTop: 16, backgroundColor: colors.ink, borderRadius: 18, padding: 16 },
  accountTitle: { color: colors.white, fontWeight: '700', fontSize: 16 },
  accountBody: { color: 'rgba(255,255,255,0.65)', marginTop: 4 },
  link: { marginTop: 12, color: colors.primary, fontWeight: '700' },
  search: { height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 16, marginBottom: 12, color: colors.text },
  body: { color: colors.body, lineHeight: 22, marginBottom: 10 },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { width: '48%' },
  cardRow: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 },
  cardTitle: { color: colors.ink, fontWeight: '700', fontSize: 16, marginBottom: 4 },
  banner: { width: '100%', height: 160, borderRadius: 16, marginBottom: 12 },
  thumb: { width: '100%', height: 120, borderRadius: 12, marginBottom: 8 },
  gap: { height: 10 },
});
