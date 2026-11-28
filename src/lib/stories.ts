export type Story = {
  _id?: string; slug: string; title: string; caption?: string;
  kind?: string; authorName?: string; authorAvatar?: string;
  charityId?: string; charityName?: string; charityProfileImage?: string;
  productSlug?: string; viewCount?: number; status?: string;
  media?: { url?: string; thumbnailUrl?: string; mediaType?: string;
    mimeType?: string; source?: string; permalink?: string; altText?: string };
};
export function isExternalStory(story: Story) {
  return Boolean(story.media?.source && story.media.source !== 'upload');
}
export function isVideoStory(story: Story) {
  return !isExternalStory(story) && (story.kind === 'reel' ||
    ['video', 'reel'].includes(story.media?.mediaType || '') ||
    Boolean(story.media?.mimeType?.startsWith('video/') || story.media?.mimeType?.startsWith('audio/')));
}
export function storyPoster(story: Story) {
  return story.media?.thumbnailUrl || (!isVideoStory(story) && !isExternalStory(story) &&
    story.kind !== 'document' ? story.media?.url : '') || '';
}
export function storyAuthor(story: Story) {
  return story.charityName || story.authorName || 'Angelpage community';
}
export function storyUrl(story: Story) {
  return 'https://www.angelpage.shop/reels?item=' + encodeURIComponent(story.slug);
}
export function safeMediaUrl(value?: string) {
  return value && /^https?:\/\//i.test(value) ? value : undefined;
}
