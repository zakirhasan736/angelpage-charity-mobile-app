import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import { cartReducer, favoritesReducer, sessionReducer, uiReducer } from './slices';

export const store = configureStore({
  reducer: {
    session: sessionReducer,
    cart: cartReducer,
    favorites: favoritesReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

export {
  setUser,
  setReady,
  setLines,
  upsertLine,
  changeQty,
  removeLine,
  setFavorites,
  flipFavorite,
  clearFavorites,
  showToast,
  hideToast,
  setUnread,
} from './slices';
