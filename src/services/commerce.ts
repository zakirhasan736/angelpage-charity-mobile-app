import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, listOf } from './api';
import type { CartLine, LocalFile, Product } from '../types';
import { productId } from '../types';

const CART_KEY = 'angelpage.cart';

export async function loadLocalCart(): Promise<CartLine[]> {
  const raw = await AsyncStorage.getItem(CART_KEY);
  return raw ? (JSON.parse(raw) as CartLine[]) : [];
}

const RECENT_KEY = 'angelpage.recentSearches';

export async function loadRecentSearches(): Promise<string[]> {
  const value = await AsyncStorage.getItem(RECENT_KEY);
  const list = value ? JSON.parse(value) : [];
  return Array.isArray(list) ? list.map(String) : [];
}

export async function saveRecentSearches(list: string[]) {
  if (list.length) await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(list));
  else await AsyncStorage.removeItem(RECENT_KEY);
}

export async function saveLocalCart(lines: CartLine[]) {
  await AsyncStorage.setItem(CART_KEY, JSON.stringify(lines));
}

export async function fetchServerCart(userId: string) {
  const { data } = await api.get(`/cart/${userId}`);
  const rawItems = data?.items || data?.cart?.items || [];
  const items = listOf<{ productId?: Product; quantity?: number }>({ items: rawItems }, 'items');
  return items
    .map(item => ({
      product: (item.productId || {}) as Product,
      quantity: item.quantity || 1,
    }))
    .filter(line => productId(line.product));
}

export async function addServerCart(userId: string, itemId: string, quantity: number) {
  await api.post('/cart/add-product-to-cart', { userId, productId: itemId, quantity });
}

export async function updateServerQty(userId: string, itemId: string, quantityChange: number) {
  await api.post('/cart/update-quantity', { userId, productId: itemId, quantityChange });
}

export async function removeServerCart(userId: string, itemId: string) {
  await api.post('/cart/remove', { userId, productId: itemId });
}

export async function toggleFavorite(userId: string, itemId: string, type: 'Product' | 'Charity') {
  const { data } = await api.post('/favorites/toggle', { userId, itemId, type });
  return data;
}

export async function fetchFavorites() {
  const { data } = await api.get('/favorites/added');
  return {
    products: listOf<Product>(data, 'favoriteProducts'),
    charities: listOf<Record<string, unknown>>(data, 'favoriteCharities'),
  };
}

export async function fetchFavoriteCount() {
  const { data } = await api.get('/favorites/count');
  return Number(data?.count || data?.favoriteCount || 0);
}

export async function createOrder(path: '/order/create' | '/order/guest-create', payload: Record<string, unknown>) {
  const { data } = await api.post(path, payload);
  return data as { clientSecret?: string; order?: { _id?: string }; guestAccessToken?: string };
}

export async function updateOrderStatus(body: Record<string, unknown>, guestToken?: string) {
  await api.post('/order/update-order-status', body, {
    headers: guestToken ? { 'X-Guest-Order-Token': guestToken } : undefined,
  });
}

function firstList(data: unknown, keys: string[]) {
  for (const key of keys) {
    const list = listOf<Record<string, unknown>>(data, key);
    if (list.length) return list;
  }
  return [] as Record<string, unknown>[];
}

/** One row per item bought (the API flattens orders into line items). */
export async function fetchBought(userId: string) {
  const { data } = await api.get(`/order/buyer/${userId}/orders`);
  return firstList(data, ['purchaseItems', 'orders', 'purchases']);
}

/** One row per item sold. */
export async function fetchSold(userId: string) {
  const { data } = await api.get(`/order/seller/${userId}/sold`);
  return firstList(data, ['soldItems', 'orders', 'sold']);
}

export async function fetchMyListings() {
  const { data } = await api.get('/products/mylistings');
  return listOf<Product>(data, 'products');
}

export async function createListing(fields: Record<string, string>, images: LocalFile[], videos: LocalFile[]) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => body.append(key, value));
  const remote = images.filter(file => file.uri.startsWith('https://')).map(file => file.uri);
  const local = images.filter(file => !file.uri.startsWith('https://'));
  if (remote.length) body.append('imageUrls', JSON.stringify(remote));
  local.forEach(file => body.append('images', file as unknown as Blob));
  videos.forEach(file => body.append('videos', file as unknown as Blob));
  const { data } = await api.post('/products/create', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function uploadGallery(file: LocalFile, title: string, caption: string, kind: string) {
  const body = new FormData();
  body.append('title', title);
  body.append('caption', caption);
  body.append('kind', kind);
  body.append('media', file as unknown as Blob);
  const { data } = await api.post('/gallery', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function fetchConversations(userId: string) {
  const { data } = await api.get(`/message/messages/recipient/${userId}`);
  return listOf<Record<string, unknown>>(data, 'conversations');
}

export async function fetchConversation(conversationId: string) {
  const { data } = await api.get(`/message/conversations/${conversationId}`);
  return data as { messages?: Record<string, unknown>[]; conversation?: Record<string, unknown> };
}

export async function startConversation(body: Record<string, string>) {
  const { data } = await api.post('/message/conversations/start', body);
  return data?.conversation as { _id?: string };
}

export async function fetchReviews(productId: string) {
  const { data } = await api.get(`/products/${productId}/reviews`);
  return {
    summary: (data?.summary || {}) as { average?: number; averageRating?: number; count?: number; reviewCount?: number },
    reviews: listOf<{
      id?: string;
      rating?: number;
      comment?: string;
      verifiedPurchase?: boolean;
      createdAt?: string;
      user?: { firstName?: string; lastName?: string; profileImage?: string };
    }>(data, 'reviews'),
  };
}

export async function submitReview(productId: string, rating: number, comment: string) {
  const { data } = await api.post(`/products/${productId}/reviews`, { rating, comment });
  return data as { message?: string };
}

export async function createShippingLabel(orderId: string) {
  const { data } = await api.post(`/order/orders/${orderId}/createlabel`);
  return data as { label_download?: { pdf?: string }; order?: { label_download?: { pdf?: string } }; message?: string };
}

export async function markOrderShipped(orderId: string, trackingNumber: string, carrierCode: string) {
  const { data } = await api.patch(`/order/${orderId}/shipped`, {
    trackingNumber,
    carrierCode,
    notifyCustomer: true,
  });
  return data as { message?: string };
}

export async function confirmDelivery(orderId: string) {
  const { data } = await api.put(`/charity/orders/${orderId}/deliver`);
  return data as { message?: string };
}

export async function openDispute(orderId: string, notes: string) {
  const { data } = await api.post(`/order/${orderId}/dispute`, { notes });
  return data as { message?: string };
}

export async function sendMessage(body: Record<string, string>) {
  const { data } = await api.post('/message/messages/send', body);
  return data;
}

export async function fetchNotifications() {
  const { data } = await api.get('/notification/all');
  return listOf<Record<string, unknown>>(data, 'notifications');
}

export async function markNotificationsRead() {
  await api.patch('/notification/read-all');
}

export async function fetchOverview(period: 'week' | 'month' | 'year' = 'month') {
  const { data } = await api.get('/dashboard/overview', { params: { period } });
  return data as Record<string, unknown>;
}

export async function fetchEarnings() {
  const { data } = await api.get('/dashboard/earnings');
  return data as Record<string, unknown>;
}

export async function contactUs(body: Record<string, string>) {
  const { data } = await api.post('/email/contact', body);
  return data as { message?: string };
}

export async function subscribe(email: string) {
  const { data } = await api.post('/email/subscribe', { email });
  return data as { message?: string };
}

export async function createDonation(eventId: string, body: Record<string, unknown>) {
  const { data } = await api.post(`/events/${eventId}/donations`, body);
  return data as { clientSecret?: string; donation?: { _id?: string } };
}

export async function confirmDonation(donationId: string, paymentIntentId: string) {
  const { data } = await api.post(`/events/donations/${donationId}/confirm`, { paymentIntentId });
  return data;
}

export async function fetchAffiliate() {
  const [connections, products] = await Promise.all([
    api.get('/affiliate/connections'),
    api.get('/affiliate/products'),
  ]);
  return {
    connections: listOf<Record<string, unknown>>(connections.data, 'connections'),
    products: listOf<Record<string, unknown>>(products.data, 'products'),
  };
}
export async function fetchProfile() {
  const { data } = await api.get('/users/profile');
  return data;
}

export async function fetchAdminPanels() {
  const { data } = await api.get('/admin/panels');
  return data;
}

export async function fetchPendingCharities() {
  const { data } = await api.get('/admin/charities/pending-approval');
  return listOf<Record<string, unknown>>(data, 'charities');
}

export async function deleteNotification(notificationId: string) {
  await api.delete(`/notification/${notificationId}`);
}

export async function fetchReviewEligibility(productId: string) {
  const { data } = await api.get(`/products/${productId}/reviews/eligibility`);
  return data as { canReview?: boolean; reason?: string; reviewStatus?: string };
}

export async function claimGuestOrders() {
  const { data } = await api.post('/auth/claim-guest-orders');
  return data as { message?: string };
}

export async function fetchOrder(orderId: string) {
  const { data } = await api.get(`/order/${orderId}`);
  return (data?.order || data) as Record<string, any>;
}

export async function trackOrder(orderId: string) {
  const { data } = await api.get(`/order/orders/${orderId}/track`);
  return data as Record<string, any>;
}

/* Two-step sign-in and sessions */
export type MfaStatus = {
  enabled?: boolean;
  method?: 'totp' | 'email' | null;
  enabledAt?: string | null;
  recoveryCodesLeft?: number;
  email?: string;
  required?: boolean;
};
type MfaSession = MfaStatus & { message?: string; recoveryCodes?: string[]; session?: { token?: string; refreshToken?: string } };

export async function fetchMfa() {
  const { data } = await api.get('/auth/mfa');
  return data as MfaStatus;
}

export async function startTotp() {
  const { data } = await api.post('/auth/mfa/totp/setup');
  return data as { secret?: string; otpauthUrl?: string; qrCode?: string };
}

export async function enableTotp(code: string) {
  const { data } = await api.post('/auth/mfa/totp/enable', { code });
  return data as MfaSession;
}

export async function sendMfaEmail(purpose: 'enable' | 'manage') {
  const { data } = await api.post('/auth/mfa/email/send', { purpose });
  return data as { message?: string };
}

export async function enableEmailMfa(code: string) {
  const { data } = await api.post('/auth/mfa/email/enable', { code });
  return data as MfaSession;
}

export async function disableMfa(code: string) {
  const { data } = await api.post('/auth/mfa/disable', { code });
  return data as MfaStatus & { message?: string };
}

export async function newRecoveryCodes(code: string) {
  const { data } = await api.post('/auth/mfa/recovery-codes', { code });
  return data as MfaStatus & { recoveryCodes?: string[] };
}

export async function revokeOtherSessions() {
  const { data } = await api.post('/auth/sessions/revoke');
  return data as { message?: string; token?: string; refreshToken?: string };
}

/* Social posting */
export async function fetchSocialActivity() {
  const [logs, scheduled] = await Promise.all([api.get('/social/logs'), api.get('/social/scheduled')]);
  return {
    logs: listOf<Record<string, any>>(logs.data, 'logs'),
    scheduled: listOf<Record<string, any>>(scheduled.data, 'posts'),
  };
}

export async function postToSocial(productId: string, platforms: string[]) {
  const { data } = await api.post('/social/trigger', { productId, platforms });
  return data as { message?: string };
}

export async function scheduleSocial(productId: string, platforms: string[], scheduledFor: string, caption = '') {
  const { data } = await api.post('/social/schedule', { productId, platforms, scheduledFor, caption });
  return data as { message?: string };
}

export async function cancelSocial(id: string) {
  await api.delete(`/social/scheduled/${id}`);
}
