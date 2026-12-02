import React, { useCallback, useState } from 'react';
import { Image, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Avatar,
  Button,
  Card,
  Field,
  IconButton,
  ListGroup,
  ListRow,
  ListSkeleton,
  Notice,
  PoweredBy,
  Screen,
  SearchBar,
  Skeleton,
  SplitBar,
  Txt,
} from '../components/ui';
import { BlogCard } from '../components/cards';
import { ResourceState } from '../components/ResourceState';
import { useResource } from '../hooks/useResource';
import { fetchPost, fetchPosts } from '../services/catalog';
import { contactUs, subscribe } from '../services/commerce';
import { errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import { BUYER_STEPS, FAQS, MISSION, SELLER_STEPS } from '../content/site';
import { BLOG_PHOTOS, SITE } from '../lib/images';
import { colors, fonts, radius, space, type } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Row = Record<string, any>;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

export function MenuScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Menu'>) {
  const user = useAppSelector(state => state.session.user);
  const explore = [
    { icon: 'shopping-outline', label: 'Shop all', go: () => navigation.navigate('Shop') },
    { icon: 'shape-outline', label: 'Categories', go: () => navigation.navigate('Categories') },
    { icon: 'hand-heart-outline', label: 'Charities', go: () => navigation.navigate('CharityList') },
    { icon: 'calendar-heart', label: 'Appeals & events', go: () => navigation.navigate('Events') },
    { icon: 'play-box-multiple-outline', label: 'Stories', go: () => navigation.navigate('Reels') },
    { icon: 'book-open-page-variant-outline', label: 'Journal', go: () => navigation.navigate('Blog') },
  ];
  return (
    <Screen title="Menu">
      <View style={styles.pad}>
        <Card onPress={() => navigation.navigate(user ? 'Account' : 'Login')} style={styles.accountCard}>
          <Avatar uri={user?.profileImage} name={user?.name || 'Guest'} size={52} />
          <View style={styles.flex}>
            <Txt variant="h3">{user ? user.name || user.email || 'My account' : 'Sign in or join'}</Txt>
            <Txt variant="small">{user ? 'Open your dashboard' : 'Buy, sell and give with Angelpage'}</Txt>
          </View>
          <Icon name="chevron-right" size={24} color={colors.faint} />
        </Card>
        <View style={styles.tiles}>
          {explore.map(item => (
            <Pressable key={item.label} accessibilityRole="button" onPress={item.go} style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
              <View style={styles.tileIcon}>
                <Icon name={item.icon} size={22} color={colors.primary} />
              </View>
              <Text style={styles.tileText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Sell an item" icon="plus" onPress={() => (user ? navigation.navigate('Sell') : navigation.navigate('Register', { intent: 'sell' }))} />
        <ListGroup title="About Angelpage">
          <ListRow icon="lightbulb-on-outline" title="How it works" onPress={() => navigation.navigate('HowItWorks')} />
          <ListRow icon="information-outline" title="About us" onPress={() => navigation.navigate('About')} />
          <ListRow icon="help-circle-outline" title="Help & FAQ" onPress={() => navigation.navigate('Faq')} />
          <ListRow icon="email-outline" title="Contact" onPress={() => navigation.navigate('Contact')} last />
        </ListGroup>
        <ListGroup title="Legal">
          <ListRow icon="file-document-outline" title="Terms of service" onPress={() => navigation.navigate('Legal', { kind: 'terms' })} />
          <ListRow icon="shield-account-outline" title="Privacy policy" onPress={() => navigation.navigate('Legal', { kind: 'privacy' })} />
          <ListRow icon="cookie-outline" title="Cookies" onPress={() => navigation.navigate('Legal', { kind: 'cookies' })} last />
        </ListGroup>
        <PoweredBy />
      </View>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Journal                                                             */
/* ------------------------------------------------------------------ */

export function BlogScreen() {
  const resource = useResource(fetchPosts);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const posts = (resource.data || []) as Row[];
  const categories = Array.from(new Set(posts.map(post => String(post.category || '')).filter(Boolean)));
  const needle = query.trim().toLowerCase();
  const shown = posts.filter(post => (!category || post.category === category) && (!needle || String(post.title || '').toLowerCase().includes(needle)));
  const [lead, ...rest] = shown;
  return (
    <Screen refreshing={resource.loading && posts.length > 0} onRefresh={resource.reload}>
      <View style={styles.head}>
        <Txt variant="eyebrow">The good journal</Txt>
        <Txt variant="display">Stories & guides</Txt>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search the journal" style={styles.mt16} />
      </View>
      {categories.length ? (
        <View style={styles.catRow}>
          {['', ...categories].map(item => (
            <Pressable key={item || 'all'} onPress={() => setCategory(item)} style={[styles.cat, category === item && styles.catOn]}>
              <Text style={[styles.catText, category === item && styles.catTextOn]}>{item || 'All'}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.pad}>
        <ResourceState {...resource} skeleton="list" empty={!shown.length} icon="book-open-page-variant-outline" title="No stories yet" body="New guides and charity stories appear here." />
        {lead ? <BlogCard post={lead} wide style={styles.mb16} /> : null}
        <View style={styles.blogGrid}>
          {rest.map((post, index) => (
            <BlogCard key={String(post.slug || post._id)} post={post} index={index + 1} style={styles.blogItem} />
          ))}
        </View>
        <Newsletter />
      </View>
    </Screen>
  );
}

/** Turn post HTML into simple blocks: headings, paragraphs, quotes and list items. */
export function htmlBlocks(html: string) {
  const decoded = html
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
  const blocks: { kind: 'h' | 'p' | 'quote' | 'li'; text: string }[] = [];
  const pattern = /<(h[1-6]|p|blockquote|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(decoded))) {
    const text = match[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const tag = match[1].toLowerCase();
    blocks.push({ kind: tag.startsWith('h') ? 'h' : tag === 'blockquote' ? 'quote' : tag === 'li' ? 'li' : 'p', text });
  }
  if (!blocks.length) {
    decoded
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .split(/\n{2,}/)
      .map(part => part.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .forEach(text => blocks.push({ kind: 'p', text }));
  }
  return blocks;
}

export function BlogPostScreen({ route }: NativeStackScreenProps<RootStackParamList, 'BlogPost'>) {
  const resource = useResource(useCallback(() => fetchPost(route.params.slug), [route.params.slug]));
  const post = resource.data as Row | undefined;
  if (!post)
    return (
      <Screen title="Journal">
        {resource.loading ? (
          <>
            <Skeleton style={styles.cover} />
            <ListSkeleton rows={4} />
          </>
        ) : (
          <ResourceState {...resource} />
        )}
      </Screen>
    );
  const blocks = htmlBlocks(String(post.content || post.excerpt || ''));
  const date = post.publishedAt || post.createdAt;
  const words = blocks.reduce((sum, block) => sum + block.text.split(' ').length, 0);
  return (
    <Screen
      title=""
      background={colors.white}
      right={<IconButton icon="share-variant-outline" label="Share" tone="soft" onPress={() => Share.share({ message: `${post.title} · https://www.angelpage.shop/blog/${post.slug || ''}` }).catch(() => undefined)} />}
    >
      <View style={styles.pad}>
        <Txt variant="eyebrow">{String(post.category || 'Stories')}</Txt>
        <Txt variant="display" style={styles.mt8}>
          {String(post.title || '')}
        </Txt>
        <View style={styles.byline}>
          <Avatar uri={post.author?.profileImage} name={post.author?.name || post.authorName || 'Angelpage'} size={36} />
          <View>
            <Txt variant="smallStrong">{post.author?.name || post.authorName || 'Angelpage team'}</Txt>
            <Txt variant="caption">
              {date ? new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : ''}
              {words ? ` · ${Math.max(1, Math.round(words / 220))} min read` : ''}
            </Txt>
          </View>
        </View>
      </View>
      <Image source={{ uri: String(post.coverImage || post.featuredImage || post.image || SITE.blogHero) }} style={styles.postCover} />
      <View style={styles.article}>
        {blocks.map((block, index) =>
          block.kind === 'h' ? (
            <Text key={index} style={styles.articleH}>
              {block.text}
            </Text>
          ) : block.kind === 'quote' ? (
            <View key={index} style={styles.quote}>
              <Text style={styles.quoteText}>{block.text}</Text>
            </View>
          ) : block.kind === 'li' ? (
            <View key={index} style={styles.li}>
              <View style={styles.bullet} />
              <Text style={[styles.articleP, styles.flex]}>{block.text}</Text>
            </View>
          ) : (
            <Text key={index} style={styles.articleP} selectable>
              {block.text}
            </Text>
          ),
        )}
        <Newsletter />
      </View>
    </Screen>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const join = async () => {
    if (!EMAIL.test(email.trim())) {
      setError('Enter a valid email.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await subscribe(email.trim());
      setNote(result.message || 'You are subscribed.');
      setEmail('');
    } catch (reason) {
      setError(errorMessage(reason, 'Could not subscribe.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card tone="dark" style={styles.newsletter}>
      <Icon name="email-heart-outline" size={30} color={colors.lilac} />
      <Txt variant="h2" color={colors.white}>
        Good news, in your inbox
      </Txt>
      <Txt variant="small" color="rgba(255,255,255,0.75)">
        Charity stories, new finds and the occasional guide. No spam.
      </Txt>
      {error ? <Notice text={error} /> : null}
      {note ? <Notice text={note} tone="ok" /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
      <Button label="Subscribe" tone="light" loading={busy} onPress={join} />
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* How it works, About, FAQ, Contact, Legal                            */
/* ------------------------------------------------------------------ */

export function HowItWorksScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'HowItWorks'>) {
  const user = useAppSelector(state => state.session.user);
  const [side, setSide] = useState<'sell' | 'buy'>('sell');
  const steps = side === 'sell' ? SELLER_STEPS : BUYER_STEPS;
  return (
    <Screen title="How it works">
      <View style={styles.pad}>
        <Image source={{ uri: SITE.howBanner }} style={styles.cover} />
        <Txt variant="display" style={styles.mt16}>
          Shop, sell and give in one place
        </Txt>
        <View style={styles.toggle}>
          {(['sell', 'buy'] as const).map(item => (
            <Pressable key={item} onPress={() => setSide(item)} style={[styles.toggleItem, side === item && styles.toggleOn]}>
              <Text style={[styles.toggleText, side === item && styles.toggleTextOn]}>{item === 'sell' ? 'Selling' : 'Buying'}</Text>
            </Pressable>
          ))}
        </View>
        {steps.map((step, index) => (
          <View key={step.title} style={styles.timeline}>
            <View style={styles.timelineRail}>
              <View style={styles.timelineDot}>
                <Text style={styles.timelineNumber}>{index + 1}</Text>
              </View>
              {index < steps.length - 1 ? <View style={styles.timelineLine} /> : null}
            </View>
            <View style={[styles.flex, styles.timelineBody]}>
              <Txt variant="h3">{step.title}</Txt>
              <Txt variant="small">{step.text}</Txt>
            </View>
          </View>
        ))}
        <Card tone="dark" style={styles.mt16}>
          <Txt variant="eyebrow" color={colors.lilac}>
            Example: a $40 sale
          </Txt>
          <Txt variant="small" color="rgba(255,255,255,0.8)" style={styles.mb12}>
            10% platform fee, then the seller chooses the split.
          </Txt>
          <SplitBar price={40} sellerSharePercent={0} />
        </Card>
        <Button
          label={side === 'sell' ? 'Start selling' : 'Start shopping'}
          onPress={() => (side === 'buy' ? navigation.navigate('Shop') : user ? navigation.navigate('Sell') : navigation.navigate('Register', { intent: 'sell' }))}
          style={styles.mt16}
        />
        <Button label="Read the FAQ" tone="link" onPress={() => navigation.navigate('Faq')} />
      </View>
    </Screen>
  );
}

export function AboutScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'About'>) {
  return (
    <Screen title="About">
      <View style={styles.pad}>
        <Image source={{ uri: SITE.about }} style={styles.cover} />
        <Txt variant="eyebrow" style={styles.mt16}>
          Our story
        </Txt>
        <Txt variant="display">Everyday buying that does real good</Txt>
        <View style={styles.aboutStats}>
          {[
            ['90%', 'max to charity'],
            ['3', 'countries'],
            ['100%', 'verified charities'],
          ].map(([value, label]) => (
            <View key={label} style={styles.aboutStat}>
              <Text style={styles.aboutValue}>{value}</Text>
              <Txt variant="caption" center>
                {label}
              </Txt>
            </View>
          ))}
        </View>
        {MISSION.map((point, index) => (
          <Card key={point.title} style={styles.mb12}>
            <Text style={styles.missionNumber}>0{index + 1}</Text>
            <Txt variant="h3">{point.title}</Txt>
            <Txt variant="body">{point.body}</Txt>
          </Card>
        ))}
        <Button label="Meet the charities" onPress={() => navigation.navigate('CharityList')} />
        <PoweredBy />
      </View>
    </Screen>
  );
}

export function FaqScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Faq'>) {
  const [open, setOpen] = useState<string | null>(FAQS[0]?.question || null);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = FAQS.filter(item => !needle || `${item.question} ${item.answer}`.toLowerCase().includes(needle));
  return (
    <Screen title="Help">
      <View style={styles.pad}>
        <Txt variant="display">How can we help?</Txt>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search questions" style={styles.mt16} />
        <View style={styles.mt16}>
          {shown.map(item => {
            const on = open === item.question;
            return (
              <View key={item.question} style={styles.faq}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : item.question)} style={styles.faqHead}>
                  <Text style={styles.faqQ}>{item.question}</Text>
                  <Icon name={on ? 'minus-circle-outline' : 'plus-circle-outline'} size={22} color={colors.primary} />
                </Pressable>
                {on ? <Txt variant="body" style={styles.faqA}>{item.answer}</Txt> : null}
              </View>
            );
          })}
          {!shown.length ? <Txt variant="small">No questions match. Try another word or contact us.</Txt> : null}
        </View>
        <Card tone="soft" style={styles.mt16}>
          <Txt variant="h3">Still need help?</Txt>
          <Txt variant="small">Our team usually replies within one working day.</Txt>
          <Button label="Contact us" size="md" onPress={() => navigation.navigate('Contact')} style={styles.mt12} />
        </Card>
      </View>
    </Screen>
  );
}

export function ContactScreen() {
  const user = useAppSelector(state => state.session.user);
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!firstName.trim() || !lastName.trim() || !message.trim() || !EMAIL.test(email.trim())) {
      setError('Add your name, a valid email and your message.');
      return;
    }
    setBusy(true);
    try {
      const result = await contactUs({ firstName, lastName, email, phone, message });
      setSent(result.message || 'Message sent. We will be in touch soon.');
      setError('');
      setMessage('');
    } catch (reason) {
      setError(errorMessage(reason, 'The message was not sent.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Contact">
      <View style={styles.pad}>
        <Txt variant="display">Get in touch</Txt>
        <Txt variant="small" style={styles.mb16}>
          Questions about an order, a listing or your charity storefront? Send us a note.
        </Txt>
        <View style={styles.contactRow}>
          <Card style={styles.contactCard} onPress={() => Linking.openURL('mailto:support@angelpage.shop')}>
            <Icon name="email-outline" size={22} color={colors.primary} />
            <Txt variant="smallStrong">Email us</Txt>
          </Card>
          <Card style={styles.contactCard} onPress={() => Linking.openURL('https://www.angelpage.shop/faq')}>
            <Icon name="lifebuoy" size={22} color={colors.primary} />
            <Txt variant="smallStrong">Help centre</Txt>
          </Card>
        </View>
        {sent ? <Notice text={sent} tone="ok" /> : null}
        {error ? <Notice text={error} /> : null}
        <View style={styles.twoCol}>
          <View style={styles.flex}>
            <Field label="First name" value={firstName} onChangeText={setFirstName} />
          </View>
          <View style={styles.flex}>
            <Field label="Last name" value={lastName} onChangeText={setLastName} />
          </View>
        </View>
        <Field label="Email" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Field label="Phone (optional)" icon="phone-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Field label="Message" value={message} onChangeText={setMessage} multiline />
        <Button label="Send message" icon="send" loading={busy} onPress={send} />
        <View style={styles.mt16}>
          <Newsletter />
        </View>
      </View>
    </Screen>
  );
}

const LEGAL = {
  terms: 'Angelpage is an online marketplace and community. Sellers list real goods, choose a charity, and choose the split. Buyers pay through Stripe. Funds are held until the item arrives.',
  privacy: 'We store the account, order, message, and device details needed to run the marketplace. Card numbers stay with Stripe. You can ask for your account to be deleted from Account.',
  cookies: 'The website uses necessary cookies for sign-in, the basket, and checkout. This app stores your session and basket on the phone instead.',
};

export function LegalScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Legal'>) {
  const kind = route.params.kind;
  const title = kind === 'terms' ? 'Terms of service' : kind === 'privacy' ? 'Privacy policy' : 'Cookie settings';
  const path = kind === 'terms' ? 'terms-of-service' : kind === 'privacy' ? 'privacy-policy' : 'cookie-policy';
  return (
    <Screen title={title}>
      <View style={styles.pad}>
        <View style={styles.legalIcon}>
          <Icon name={kind === 'terms' ? 'file-document-outline' : kind === 'privacy' ? 'shield-account-outline' : 'cookie-outline'} size={30} color={colors.primary} />
        </View>
        <Txt variant="display">{title}</Txt>
        <Txt variant="body" style={styles.mt16}>
          {LEGAL[kind]}
        </Txt>
        <Button label="Read the full policy" iconRight="open-in-new" tone="ghost" onPress={() => Linking.openURL(`https://www.angelpage.shop/${path}`)} style={styles.mt16} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen },
  head: { paddingHorizontal: space.screen, paddingTop: 4, paddingBottom: 12 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mb12: { marginBottom: 12 },
  mb16: { marginBottom: 16 },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  tile: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 8, paddingVertical: 16, borderRadius: radius.lg, backgroundColor: colors.white },
  tileIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink, textAlign: 'center' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: space.screen, marginBottom: 16 },
  cat: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  catOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  catText: { ...type.smallStrong, color: colors.body },
  catTextOn: { color: colors.white },
  blogGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  blogItem: { width: '48%' },
  cover: { width: '100%', height: 200, borderRadius: radius.xl, backgroundColor: colors.primarySoft },
  postCover: { width: '100%', height: 260, marginTop: 20, backgroundColor: colors.primarySoft },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  article: { paddingHorizontal: space.screen, paddingTop: 20 },
  articleH: { fontFamily: fonts.display, fontSize: 22, lineHeight: 29, color: colors.ink, marginTop: 14, marginBottom: 8 },
  articleP: { fontFamily: fonts.regular, fontSize: 16.5, lineHeight: 28, color: colors.text, marginBottom: 14 },
  quote: { borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: 16, marginVertical: 10 },
  quoteText: { fontFamily: fonts.display, fontSize: 20, lineHeight: 28, color: colors.primaryDark },
  li: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 12 },
  newsletter: { gap: 10, marginTop: 24 },
  toggle: { flexDirection: 'row', backgroundColor: '#EEEAF1', borderRadius: radius.pill, padding: 4, marginVertical: 20 },
  toggleItem: { flex: 1, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.white },
  toggleText: { ...type.smallStrong, color: colors.muted },
  toggleTextOn: { color: colors.ink },
  timeline: { flexDirection: 'row', gap: 16 },
  timelineRail: { alignItems: 'center' },
  timelineDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  timelineNumber: { fontFamily: fonts.semibold, color: colors.white, fontSize: 15 },
  timelineLine: { flex: 1, width: 2, backgroundColor: colors.primaryLine, marginVertical: 4 },
  timelineBody: { paddingBottom: 26 },
  aboutStats: { flexDirection: 'row', gap: 10, marginVertical: 20 },
  aboutStat: { flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: radius.lg, backgroundColor: colors.white },
  aboutValue: { fontFamily: fonts.display, fontSize: 28, color: colors.primary },
  missionNumber: { fontFamily: fonts.display, fontSize: 22, color: colors.primary, marginBottom: 4 },
  faq: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 18 },
  faqQ: { flex: 1, ...type.h3 },
  faqA: { paddingBottom: 18 },
  contactRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  contactCard: { flex: 1, alignItems: 'center', gap: 6 },
  twoCol: { flexDirection: 'row', gap: 12 },
  legalIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
});
