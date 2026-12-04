import { api, listOf } from './api';
import axios from 'axios';
import type { Category } from '../constants/categories';
import { FALLBACK_CATEGORIES } from '../constants/categories';
import type { Charity, Product } from '../types';

export async function fetchCategories() {
  try {
    const { data } = await api.get('/categories');
    const categories = listOf<Category>(data, 'categories');
    return categories.length ? categories : FALLBACK_CATEGORIES;
  } catch {
    return FALLBACK_CATEGORIES;
  }
}

export async function fetchLatestProducts() {
  try {
    const { data } = await api.get('/products/listing/latest-products', {
      params: { isArchived: false, status: 'LIVE' },
    });
    return listOf<Product>(data, 'products');
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return [];
    throw error;
  }
}

export async function fetchProducts(params: Record<string, string | number | boolean | undefined> = {}) {
  const { data } = await api.get('/products/all', { params: { status: 'LIVE', ...params } });
  return listOf<Product>(data, 'products');
}

export async function fetchCategoryProducts(category: string, subcategory = '') {
  const { data } = await api.get('/products/category', {
    params: { category, subcategory, status: 'LIVE' },
  });
  return listOf<Product>(data, 'products');
}

export async function fetchProduct(slug: string) {
  const { data } = await api.get(`/products/details/${encodeURIComponent(slug)}`, {
    params: { isArchived: false },
  });
  return (data?.product || data) as Product;
}

export async function searchSuggest(q: string) {
  const { data } = await api.get('/products/search-suggest', { params: { q, limit: 24 } });
  return listOf<Product>(data, 'suggestions');
}

export async function fetchCharities(page = 1, search = '') {
  const { data } = await api.get('/charity/charities', { params: { page, limit: 20, search } });
  return {
    charities: listOf<Charity>(data, 'charities'),
    totalPages: Number(data?.totalPages || 1),
  };
}

export async function fetchCharity(charityId: string) {
  const { data } = await api.get(`/charity/charities/${charityId}`);
  return (data?.charity || data) as Charity;
}

export async function fetchStorefront(storefrontId: string) {
  const { data } = await api.get(`/storefront/${storefrontId}`);
  return (data?.charity || data) as Charity & { addresses?: Record<string, string>[]; charityID?: string };
}

export async function fetchRelated(category = '') {
  try {
    const { data } = await api.get('/products/related', { params: { category } });
    return listOf<Product>(data, 'products');
  } catch (error) {
    // The API answers 404 when a category has no other live items.
    if (axios.isAxiosError(error) && error.response?.status === 404) return [];
    throw error;
  }
}

export async function fetchDonationReceipt(donationId: string) {
  const { data } = await api.get(`/events/donations/${donationId}/receipt`);
  return (data?.receipt || {}) as Record<string, any>;
}

export async function fetchStoreProducts(storefrontId: string) {
  const { data } = await api.get(`/storefront/${storefrontId}/products`);
  return listOf<Product>(data, 'products');
}

export async function fetchEvents(params: Record<string, string | number | boolean | undefined> = {}) {
  const { data } = await api.get('/events', { params: { limit: 24, ...params } });
  return listOf<Record<string, unknown>>(data, 'events');
}

export async function fetchEvent(slug: string) {
  const { data } = await api.get(`/events/slug/${encodeURIComponent(slug)}`);
  return (data?.event || data) as Record<string, unknown>;
}

export async function fetchPosts() {
  const { data } = await api.get('/blog');
  return listOf<Record<string, unknown>>(data, 'posts');
}

export async function fetchPost(slug: string) {
  const { data } = await api.get(`/blog/slug/${encodeURIComponent(slug)}`);
  return (data?.post || data) as Record<string, unknown>;
}

export async function fetchReels() {
  const { data } = await api.get('/gallery');
  return listOf<Record<string, unknown>>(data, 'items');
}

export async function searchByImage(file: { uri: string; type: string; name: string }) {
  const body = new FormData();
  body.append('image', file as unknown as Blob);
  const { data } = await api.post('/ai/search-by-image', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function smartSearch(query: string) {
  const { data } = await api.post('/ai/smart-search', { query });
  return data;
}

export async function analyzeListingPhoto(file: { uri: string; type: string; name: string }) {
  const body = new FormData();
  body.append('image', file as unknown as Blob);
  const { data } = await api.post('/ai/analyze-image', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return data as {
    title?: string;
    brand?: string;
    color?: string;
    material?: string;
    condition?: string;
    category?: string;
    subcategory?: string;
    size?: string;
    additionalInfo?: string;
  };
}

export async function generateBrandedImages(file: { uri: string; type: string; name: string } | null, hint: string) {
  const body = new FormData();
  if (file) body.append('image', file as unknown as Blob);
  body.append('hint', hint);
  const { data } = await api.post('/ai/generate-product-images', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 180000,
  });
  return data as { images?: { angle?: string; label?: string; url?: string; mimeType?: string }[] };
}
