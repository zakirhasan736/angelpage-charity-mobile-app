import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useAppSelector } from '../store';
import { useResource } from '../hooks/useResource';
import { fetchStoryPage } from '../services/stories';
import { storyAuthor, storyPoster } from '../lib/stories';
import { Button, Notice, SectionHeader, Skeleton, useNav } from './ui';
import { colors, fonts, radius, shadow, space } from '../theme';

/** Community stories, in the same place as on the website home page. */
export function StoryShelf() {
  const navigation = useNav();
  const user = useAppSelector(state => state.session.user);
  const resource = useResource(fetchStoryPage);
  const stories = resource.data?.items || [];
  const create = () => (user ? navigation.navigate('ReelComposer') : navigation.navigate('Login', { intent: 'story' }));
  return (
    <View>
      <SectionHeader
        eyebrow="The good you make possible"
        title={user ? 'New from the community' : 'See where your money goes'}
        subtitle="Meet the people and causes behind the things you buy."
        action="Watch all"
        onAction={() => navigation.navigate('Reels')}
      />
      {resource.error ? (
        <View style={styles.pad}>
          <Notice text={resource.error} />
          <Button label="Retry stories" tone="ghost" icon="refresh" onPress={resource.reload} />
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} snapToInterval={162} decelerationRate="fast">
        <Pressable accessibilityRole="button" accessibilityLabel="Share your story" style={({ pressed }) => [styles.card, styles.create, pressed && styles.pressed]} onPress={create}>
          <View style={styles.plus}>
            <Icon name="plus" size={26} color={colors.white} />
          </View>
          <View>
            <Text style={styles.createTitle}>Your story belongs here</Text>
            <Text style={styles.createBody}>Share a moment. Show the difference.</Text>
          </View>
          <View style={styles.createLink}>
            <Text style={styles.link}>Share a story</Text>
            <Icon name="arrow-right" size={15} color={colors.primary} />
          </View>
        </Pressable>
        {resource.loading && !resource.data
          ? [0, 1].map(index => <Skeleton key={index} style={styles.card} />)
          : stories.map(story => (
              <Pressable
                key={story._id || story.slug}
                accessibilityRole="button"
                accessibilityLabel={'Watch ' + story.title}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                onPress={() => navigation.navigate('Reels', { item: story.slug })}
              >
                {storyPoster(story) ? (
                  <Image source={{ uri: storyPoster(story) }} style={StyleSheet.absoluteFill} />
                ) : (
                  <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
                    <Icon name="play-circle-outline" size={44} color="rgba(255,255,255,0.8)" />
                  </View>
                )}
                <View style={styles.shade} />
                <View style={styles.badge}>
                  <Icon name={story.kind === 'photo' ? 'image-outline' : 'play'} size={13} color={colors.white} />
                  <Text style={styles.badgeText}>{story.media?.source && story.media.source !== 'upload' ? story.media.source : 'Story'}</Text>
                </View>
                <View style={styles.caption}>
                  <Text numberOfLines={2} style={styles.storyTitle}>
                    {story.title}
                  </Text>
                  <View style={styles.author}>
                    {story.authorAvatar || story.charityProfileImage ? <Image source={{ uri: story.charityProfileImage || story.authorAvatar }} style={styles.avatar} /> : null}
                    <Text numberOfLines={1} style={styles.authorText}>
                      {storyAuthor(story)}
                    </Text>
                  </View>
                  {Number(story.viewCount) > 0 ? <Text style={styles.views}>{story.viewCount} views</Text> : null}
                </View>
              </Pressable>
            ))}
        {!resource.loading && !resource.error && !stories.length ? (
          <View style={[styles.card, styles.idea]}>
            <Icon name="hand-heart-outline" size={34} color={colors.warn} />
            <Text style={styles.createTitle}>A little help. A real difference.</Text>
            <Text style={styles.createBody}>Show a project, a volunteer moment or what a donation helped provide. Be the first to share.</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.screen },
  row: { paddingHorizontal: space.screen, gap: 12 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  card: { width: 150, height: 250, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primaryDark, ...shadow.card },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryDark },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20,4,32,0.28)' },
  create: { padding: 16, backgroundColor: colors.primarySoft, justifyContent: 'space-between' },
  idea: { padding: 16, backgroundColor: colors.warnBg, gap: 10 },
  plus: { width: 46, height: 46, backgroundColor: colors.primary, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  createTitle: { color: colors.ink, fontSize: 17, lineHeight: 23, fontFamily: fonts.display },
  createBody: { color: colors.body, fontSize: 12, lineHeight: 18, fontFamily: fonts.regular, marginTop: 4 },
  createLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { color: colors.primary, fontFamily: fonts.semibold, fontSize: 13 },
  badge: { position: 'absolute', top: 10, left: 10, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.glassDark },
  badgeText: { color: colors.white, fontSize: 10.5, fontFamily: fonts.semibold, textTransform: 'capitalize' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, gap: 6 },
  storyTitle: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatar: { width: 20, height: 20, borderRadius: 10 },
  authorText: { flex: 1, fontSize: 11, color: '#EEDDF6', fontFamily: fonts.medium },
  views: { color: '#EEDDF6', fontSize: 10, fontFamily: fonts.regular },
});
