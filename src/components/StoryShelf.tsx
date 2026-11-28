import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { useAppSelector } from '../store';
import { useResource } from '../hooks/useResource';
import { fetchStoryPage } from '../services/stories';
import { storyAuthor, storyPoster } from '../lib/stories';
import { Button, Loading, Notice } from './ui';
import { colors, space } from '../theme';
export function StoryShelf() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAppSelector(state => state.session.user);
  const resource = useResource(fetchStoryPage);
  const stories = resource.data?.items || [];
  const create = () => user ? navigation.navigate('ReelComposer') :
    navigation.navigate('Login', { intent: 'story' });
  return <View style={styles.section}>
    <View style={styles.heading}>
      <Text style={styles.eyebrow}>THE GOOD YOU MAKE POSSIBLE</Text>
      <Text style={styles.title}>{user ? 'New from the community' : 'See where your money goes'}</Text>
      <Text style={styles.body}>Meet the people and causes behind the things you buy.</Text>
      <Button label="Explore stories" tone="ghost" onPress={() => navigation.navigate('Reels')} />
    </View>
    {resource.error ? <View style={styles.heading}><Notice text={resource.error} /><Button label="Retry stories" onPress={resource.reload} /></View> : null}
    {resource.loading && !resource.data ? <Loading /> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} snapToInterval={180} decelerationRate="fast">
      <Pressable accessibilityRole="button" accessibilityLabel="Share your story" style={[styles.card, styles.create]} onPress={create}>
        <View style={styles.plus}><Icon name="plus" size={28} color={colors.primary} /></View>
        <View><Text style={styles.createTitle}>Your story belongs here</Text><Text style={styles.body}>Share a moment. Show the difference.</Text></View>
        <Text style={styles.link}>Share your story →</Text>
      </Pressable>
      {stories.map(story => <Pressable key={story._id || story.slug} accessibilityRole="button" accessibilityLabel={'Watch ' + story.title}
        style={styles.card} onPress={() => navigation.navigate('Reels', { item: story.slug })}>
        {storyPoster(story) ? <Image source={{ uri: storyPoster(story) }} style={styles.photo} /> :
          <View style={styles.placeholder}><Icon name="play-circle-outline" size={48} color={colors.white} /></View>}
        <View style={styles.badge}><Icon name={story.kind === 'photo' ? 'image-outline' : 'play'} size={16} color={colors.white} /><Text style={styles.badgeText}>{story.media?.source && story.media.source !== 'upload' ? story.media.source : 'Story'}</Text></View>
        <View style={styles.caption}><Text numberOfLines={2} style={styles.storyTitle}>{story.title}</Text>
          <View style={styles.author}>{story.authorAvatar || story.charityProfileImage ? <Image source={{ uri: story.charityProfileImage || story.authorAvatar }} style={styles.avatar} /> : null}
          <Text numberOfLines={1} style={styles.authorText}>{storyAuthor(story)}</Text></View>
          {Number(story.viewCount) > 0 ? <Text style={styles.views}>{story.viewCount} views</Text> : null}
        </View>
      </Pressable>)}
      {!resource.loading && !resource.error && !stories.length ? <View style={[styles.card, styles.idea]}>
        <Text style={styles.eyebrow}>STORY IDEA</Text><Icon name="hand-heart-outline" size={40} color={colors.primary} />
        <Text style={styles.createTitle}>A little help. A real difference.</Text>
        <Text style={styles.body}>Show a project, a volunteer moment or what a donation helped provide. Be the first to share.</Text>
      </View> : null}
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
 section: { marginTop: 24 }, heading: { paddingHorizontal: space.screen, gap: 8, marginBottom: 16 },
 eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.6 },
 title: { fontSize: 26, lineHeight: 32, color: colors.ink, fontWeight: '700', letterSpacing: -0.7 },
 body: { color: colors.body, fontSize: 13, lineHeight: 20 }, row: { paddingHorizontal: space.screen, gap: 12 },
 card: { width: 168, minHeight: 298, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.primaryDark },
 photo: { width: '100%', height: 196, backgroundColor: colors.primaryDark },
 placeholder: { height: 196, alignItems: 'center', justifyContent: 'center' },
 create: { padding: 18, backgroundColor: colors.primarySoft, justifyContent: 'space-between', gap: 16 },
 idea: { padding: 18, backgroundColor: '#FFF4E3', gap: 16 },
 plus: { width: 48, height: 48, backgroundColor: colors.white, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
 createTitle: { color: colors.ink, fontSize: 20, lineHeight: 26, fontWeight: '700', marginBottom: 6 },
 link: { color: colors.primary, fontWeight: '700', fontSize: 13 },
 badge: { position: 'absolute', top: 12, left: 12, borderRadius: 16, padding: 6, flexDirection: 'row', gap: 4, backgroundColor: '#22112FCC' },
 badgeText: { color: colors.white, fontSize: 11 }, caption: { padding: 12, gap: 8 },
 storyTitle: { color: colors.white, fontWeight: '700', lineHeight: 19 },
 author: { flexDirection: 'row', alignItems: 'center', gap: 6 },
 avatar: { width: 22, height: 22, borderRadius: 11 }, authorText: { flex: 1, fontSize: 11, color: '#EEDDF6' },
 views: { color: '#EEDDF6', fontSize: 10 },
});
