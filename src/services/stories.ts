import { api } from './api';
import type { Story } from '../lib/stories';
export type StoryFilters = { page?: number; kind?: string; tag?: string; charityId?: string };
export async function fetchStoryPage(filters: StoryFilters = {}) {
  const { data } = await api.get('/gallery', { params: { limit: 12, ...filters } });
  return { items: (Array.isArray(data.items) ? data.items : []) as Story[],
    total: Number(data.total || 0), page: Number(data.page || 1) };
}
export async function fetchStory(slug: string) {
  const { data } = await api.get('/gallery/slug/' + encodeURIComponent(slug));
  return data.item as Story;
}
export async function fetchMyStories() {
  const { data } = await api.get('/gallery/mine');
  return (Array.isArray(data.items) ? data.items : []) as Story[];
}
