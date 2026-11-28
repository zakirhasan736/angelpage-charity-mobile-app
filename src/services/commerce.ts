import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, listOf } from './api';
import type { CartLine, LocalFile, Product } from '../types';
import { productId } from '../types';

const CART_KEY = 'angelpage.cart';

export async function loadLocalCart(): Promise<CartLine[]> {
  const raw = await AsyncStorage.getItem(CART_KEY);
  return raw ? (JSON.parse(raw) as CartLine[]) : [];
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

export async function fetchBought(userId: string) {
  const { data } = await api.get(`/order/buyer/${userId}/orders`);
  return listOf<Record<string, unknown>>(data, 'orders').length
    ? listOf<Record<string, unknown>>(data, 'orders')
    : listOf<Record<string, unknown>>(data, 'purchases');
}

export async function fetchSold(userId: string) {
  const { data } = await api.get(`/order/seller/${userId}/sold`);
  return listOf<Record<string, unknown>>(data, 'orders').length
    ? listOf<Record<string, unknown>>(data, 'orders')
    : listOf<Record<string, unknown>>(data, 'sold');
}

export async function fetchMyListings() {
  const { data } = await api.get('/products/mylistings');
  return listOf<Product>(data, 'products');
}

export async function createListing(fields: Record<string, string>, images: LocalFile[], videos: LocalFile[]) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => body.append(key, value));
  images.forEach(file => body.append('images', file as unknown as Blob));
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
    summary: (data?.summary || {}) as { average?: number; count?: number },
    reviews: listOf<{ id?: string; rating?: number; comment?: string; user?: { firstName?: string } }>(data, 'reviews'),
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

export async function fetchOverview() {
  const { data } = await api.get('/dashboard/overview');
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
