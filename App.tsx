import React, { useEffect } from 'react';
import { ActivityIndicator, Image, StatusBar, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { linking } from './src/navigation/linking';
import { connectRealtime, disconnectRealtime, onRealtime } from './src/services/realtime';
import { Provider } from 'react-redux';
import { StripeProvider } from '@stripe/stripe-react-native';
import { STRIPE_PUBLISHABLE_KEY } from '@env';
import { RootNavigator } from './src/navigation/RootNavigator';
import {
  clearFavorites,
  setFavorites,
  setLines,
  setReady,
  setUnread,
  setUser,
  store,
  useAppDispatch,
  useAppSelector,
} from './src/store';
import { bindSessionEnd } from './src/services/api';
import { loadSession, saveSession } from './src/services/auth';
import { fetchFavorites, fetchNotifications, loadLocalCart } from './src/services/commerce';
import { ToastHost } from './src/components/ui';
import { colors } from './src/theme';
import { productId } from './src/types';

/** Keeps the socket, saved items and unread badge in step with the session. */
function LiveUpdates() {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.session.user?.token || '');
  useEffect(() => {
    if (!token) {
      disconnectRealtime();
      dispatch(clearFavorites());
      dispatch(setUnread(0));
      return;
    }
    connectRealtime(token);
    let live = true;
    const refreshUnread = () =>
      fetchNotifications()
        .then(items => live && dispatch(setUnread(items.filter(item => !item.isRead).length)))
        .catch(() => undefined);
    fetchFavorites()
      .then(data => {
        if (!live) return;
        dispatch(
          setFavorites({
            products: data.products.map(productId).filter(Boolean),
            charities: data.charities.map(item => String(item._id || '')).filter(Boolean),
          }),
        );
      })
      .catch(() => undefined);
    refreshUnread();
    const stop = onRealtime('new-notification', () => refreshUnread());
    return () => {
      live = false;
      stop();
      disconnectRealtime();
    };
  }, [token, dispatch]);
  return null;
}

function Boot() {
  const ready = useAppSelector(state => state.session.ready);
  useEffect(() => {
    bindSessionEnd(() => {
      saveSession(null).catch(() => undefined);
      store.dispatch(setUser(null));
    });
    Promise.all([loadSession(), loadLocalCart()])
      .then(([session, cart]) => {
        store.dispatch(setUser(session));
        store.dispatch(setLines(cart));
      })
      .catch(() => store.dispatch(setReady()))
      .finally(() => {
        if (!store.getState().session.ready) store.dispatch(setReady());
      });
  }, []);

  if (!ready)
    return (
      <View style={styles.splash}>
        <Image source={require('./assets/brand/angelpage-logo.png')} style={styles.splashLogo} resizeMode="contain" />
        <ActivityIndicator accessibilityLabel="Opening Angelpage" color={colors.primary} />
      </View>
    );

  return (
    <NavigationContainer linking={linking} theme={navTheme}>
      <LiveUpdates />
      <RootNavigator />
      <ToastHost />
    </NavigationContainer>
  );
}

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.canvas, primary: colors.primary, card: colors.canvas },
};

function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <Provider store={store}>
        <StripeProvider
          publishableKey={STRIPE_PUBLISHABLE_KEY || 'pk_test_placeholder'}
          merchantIdentifier="merchant.com.angelpage"
          urlScheme="angelpage"
        >
          <SafeAreaProvider>
            <StatusBar barStyle="dark-content" backgroundColor={colors.canvas} />
            <Boot />
          </SafeAreaProvider>
        </StripeProvider>
      </Provider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, backgroundColor: colors.canvas },
  splashLogo: { width: 190, height: 56 },
});

export default App;
