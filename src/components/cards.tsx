import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, fonts, radius, shadow, type } from '../theme';
import { CHARITY_PHOTOS, BLOG_PHOTOS } from '../lib/images';
import { money } from '../lib/money';
import type { Charity } from '../types';
import { Avatar, FavoriteButton, ProgressBar, StatusPill, useNav } from './ui';

type Row = Record<string, any>;

export function eventKind(event: Row) {
  const value = String(event.eventType || event.type || 'appeal').toLowerCase();
  if (value.includes('poll')) return { label: 'Poll', icon: 'poll' };
  if (value.includes('live')) return { label: 'Live', icon: 'access-point' };
  if (value.includes('calendar') || value.includes('meet')) return { label: 'Event', icon: 'calendar-star' };
  return { label: 'Appeal', icon: 'hand-heart' };
}

export function eventDate(event: Row) {
  const value = event.startAt || event.startDate || event.eventDate || event.date || event.endDate;
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeAgo(value?: string) {
  if (!value) return '';
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return '';
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function charityId(charity: Charity) {
  return String(charity._id || (charity as Row).id || '');
}

function charityTitle(charity: Charity) {
  return charity.charityName || (charity as Row).name || 'Charity';
}

function charityPhoto(charity: Charity, index = 0) {
  const row = charity as Row;
  return row.charityBannerImage || row.bannerImage || row.profileImage || CHARITY_PHOTOS[index % CHARITY_PHOTOS.length];
}

/** Large photo card for the charity directory and home rail. */
export function CharityCard({ charity, index = 0, style }: { charity: Charity; index?: number; style?: StyleProp<ViewStyle> }) {
  const navigation = useNav();
  const row = charity as Row;
  const id = charityId(charity);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={charityTitle(charity)} onPress={() => navigation.navigate('CharityDetail', { charityId: id })} style={({ pressed }) => [styles.charityCard, pressed && styles.pressed, style]}>
      <Image source={{ uri: charityPhoto(charity, index) }} style={styles.charityImage} />
      <View style={styles.charityHeart}>{id ? <FavoriteButton id={id} kind="Charity" size={34} /> : null}</View>
      <View style={styles.charityBody}>
        <View style={styles.charityHead}>
          <Avatar uri={row.profileImage} name={charityTitle(charity)} size={34} />
          <Text numberOfLines={1} style={styles.charityName}>
            {charityTitle(charity)}
          </Text>
          {row.isVerified || row.status === 'approved' ? <Icon name="check-decagram" size={16} color={colors.primary} /> : null}
        </View>
        {row.description || row.mission ? (
          <Text numberOfLines={2} style={styles.charityText}>
            {row.description || row.mission}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Compact list row for charity search results. */
export function CharityRow({ charity, last }: { charity: Charity; last?: boolean }) {
  const navigation = useNav();
  const row = charity as Row;
  const id = charityId(charity);
  return (
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('CharityDetail', { charityId: id })} style={({ pressed }) => [styles.charityRow, !last && styles.rowLine, pressed && styles.rowPressed]}>
      <Avatar uri={row.profileImage} name={charityTitle(charity)} size={50} />
      <View style={styles.flex}>
        <Text numberOfLines={1} style={styles.rowTitle}>
          {charityTitle(charity)}
        </Text>
        <Text numberOfLines={1} style={styles.rowSub}>
          {[row.city, row.country].filter(Boolean).join(', ') || row.category || 'Registered charity'}
        </Text>
      </View>
      {id ? <FavoriteButton id={id} kind="Charity" size={36} tone="outline" /> : null}
    </Pressable>
  );
}

export function EventCard({ event, style, wide }: { event: Row; style?: StyleProp<ViewStyle>; wide?: boolean }) {
  const navigation = useNav();
  const kind = eventKind(event);
  const raised = Number(event.donationRaised || event.raisedAmount || event.amountRaised || 0);
  const goal = Number(event.donationGoal || event.goalAmount || event.targetAmount || 0);
  const image = event.coverImage || event.image || event.bannerImage || event.images?.[0]?.url || CHARITY_PHOTOS[0];
  const date = eventDate(event);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={event.title}
      onPress={() => navigation.navigate('EventDetail', { slug: String(event.slug || event._id) })}
      style={({ pressed }) => [styles.eventCard, wide && styles.eventWide, pressed && styles.pressed, style]}
    >
      <View>
        <Image source={{ uri: image }} style={styles.eventImage} />
        <View style={styles.eventTag}>
          <StatusPill label={kind.label} tone="dark" icon={kind.icon} />
        </View>
      </View>
      <View style={styles.eventBody}>
        <Text numberOfLines={1} style={styles.eventCharity}>
          {event.charity?.charityName || event.charityName || event.organizer || 'Angelpage appeal'}
        </Text>
        <Text numberOfLines={2} style={styles.eventTitle}>
          {event.title || 'Untitled appeal'}
        </Text>
        {goal > 0 ? (
          <View style={styles.eventProgress}>
            <ProgressBar value={raised / goal} height={6} />
            <Text style={styles.eventMeta}>
              <Text style={styles.eventRaised}>{money(raised)}</Text> of {money(goal)}
            </Text>
          </View>
        ) : date ? (
          <View style={styles.eventDateRow}>
            <Icon name="calendar-blank-outline" size={14} color={colors.muted} />
            <Text style={styles.eventMeta}>{date}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function BlogCard({ post, index = 0, style, wide }: { post: Row; index?: number; style?: StyleProp<ViewStyle>; wide?: boolean }) {
  const navigation = useNav();
  const image = post.coverImage || post.featuredImage || post.image || post.images?.[0]?.url || BLOG_PHOTOS[index % BLOG_PHOTOS.length];
  const date = post.publishedAt || post.createdAt;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={post.title}
      onPress={() => navigation.navigate('BlogPost', { slug: String(post.slug || post._id) })}
      style={({ pressed }) => [wide ? styles.blogWide : styles.blogCard, pressed && styles.pressed, style]}
    >
      <Image source={{ uri: image }} style={wide ? styles.blogImageWide : styles.blogImage} />
      <View style={styles.blogBody}>
        <Text style={type.eyebrow}>{post.category || 'Stories'}</Text>
        <Text numberOfLines={wide ? 3 : 2} style={wide ? styles.blogTitleWide : styles.blogTitle}>
          {post.title}
        </Text>
        {date ? <Text style={styles.eventMeta}>{new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  charityCard: { width: 260, borderRadius: radius.lg, backgroundColor: colors.white, overflow: 'hidden', ...shadow.card },
  charityImage: { width: '100%', height: 150, backgroundColor: colors.primarySoft },
  charityHeart: { position: 'absolute', top: 10, right: 10 },
  charityBody: { padding: 14, gap: 8 },
  charityHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  charityName: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  charityText: { ...type.small },
  charityRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  rowPressed: { backgroundColor: colors.primaryWash },
  rowTitle: { ...type.bodyStrong },
  rowSub: { ...type.small },
  eventCard: { width: 250, borderRadius: radius.lg, backgroundColor: colors.white, overflow: 'hidden', ...shadow.card },
  eventWide: { width: '100%' },
  eventImage: { width: '100%', height: 140, backgroundColor: colors.primarySoft },
  eventTag: { position: 'absolute', top: 10, left: 10 },
  eventBody: { padding: 14, gap: 4 },
  eventCharity: { ...type.caption, color: colors.primary },
  eventTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  eventProgress: { marginTop: 8, gap: 6 },
  eventRaised: { fontFamily: fonts.semibold, color: colors.ink },
  eventMeta: { ...type.caption },
  eventDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  blogCard: { width: 240 },
  blogWide: { borderRadius: radius.lg, backgroundColor: colors.white, overflow: 'hidden', ...shadow.card },
  blogImage: { width: '100%', height: 150, borderRadius: radius.lg, backgroundColor: colors.primarySoft },
  blogImageWide: { width: '100%', height: 190, backgroundColor: colors.primarySoft },
  blogBody: { paddingVertical: 12, paddingHorizontal: 4, gap: 4 },
  blogTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  blogTitleWide: { fontFamily: fonts.display, fontSize: 21, lineHeight: 27, color: colors.ink },
});
