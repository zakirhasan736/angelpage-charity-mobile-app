import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CartLine, SessionUser } from '../types';
import { productId } from '../types';

type SessionState = {
  user: SessionUser | null;
  ready: boolean;
};

const sessionSlice = createSlice({
  name: 'session',
  initialState: { user: null, ready: false } as SessionState,
  reducers: {
    setUser(state, action: PayloadAction<SessionUser | null>) {
      state.user = action.payload;
      state.ready = true;
    },
    setReady(state) {
      state.ready = true;
    },
  },
});

const cartSlice = createSlice({
  name: 'cart',
  initialState: { lines: [] as CartLine[] },
  reducers: {
    setLines(state, action: PayloadAction<CartLine[]>) {
      state.lines = action.payload;
    },
    upsertLine(state, action: PayloadAction<CartLine>) {
      const id = productId(action.payload.product);
      const index = state.lines.findIndex(line => productId(line.product) === id);
      if (index >= 0) {
        state.lines[index].quantity += action.payload.quantity;
      } else {
        state.lines.push(action.payload);
      }
    },
    changeQty(state, action: PayloadAction<{ id: string; delta: number }>) {
      const line = state.lines.find(item => productId(item.product) === action.payload.id);
      if (!line) return;
      line.quantity += action.payload.delta;
      state.lines = state.lines.filter(item => item.quantity > 0);
    },
    removeLine(state, action: PayloadAction<string>) {
      state.lines = state.lines.filter(item => productId(item.product) !== action.payload);
    },
  },
});

type FavoritesState = { products: string[]; charities: string[]; loaded: boolean };

const favoritesSlice = createSlice({
  name: 'favorites',
  initialState: { products: [], charities: [], loaded: false } as FavoritesState,
  reducers: {
    setFavorites(state, action: PayloadAction<{ products: string[]; charities: string[] }>) {
      state.products = action.payload.products;
      state.charities = action.payload.charities;
      state.loaded = true;
    },
    flipFavorite(state, action: PayloadAction<{ id: string; type: 'Product' | 'Charity' }>) {
      const key = action.payload.type === 'Product' ? 'products' : 'charities';
      const list = state[key];
      state[key] = list.includes(action.payload.id) ? list.filter(item => item !== action.payload.id) : [...list, action.payload.id];
    },
    clearFavorites(state) {
      state.products = [];
      state.charities = [];
      state.loaded = false;
    },
  },
});

export type Toast = { id: number; text: string; tone: 'ok' | 'error' | 'info'; action?: string; route?: string };

const uiSlice = createSlice({
  name: 'ui',
  initialState: { toast: null as Toast | null, unread: 0 },
  reducers: {
    showToast(state, action: PayloadAction<Omit<Toast, 'id'>>) {
      state.toast = { ...action.payload, id: Date.now() };
    },
    hideToast(state) {
      state.toast = null;
    },
    setUnread(state, action: PayloadAction<number>) {
      state.unread = Math.max(0, action.payload);
    },
  },
});

export const { setUser, setReady } = sessionSlice.actions;
export const { setLines, upsertLine, changeQty, removeLine } = cartSlice.actions;
export const { setFavorites, flipFavorite, clearFavorites } = favoritesSlice.actions;
export const { showToast, hideToast, setUnread } = uiSlice.actions;
export const sessionReducer = sessionSlice.reducer;
export const cartReducer = cartSlice.reducer;
export const favoritesReducer = favoritesSlice.reducer;
export const uiReducer = uiSlice.reducer;
