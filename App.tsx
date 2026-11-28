import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { linking } from './src/navigation/linking';
import { connectRealtime, disconnectRealtime } from './src/services/realtime';
import { Provider } from 'react-redux';
import { StripeProvider } from '@stripe/stripe-react-native';
import { STRIPE_PUBLISHABLE_KEY } from '@env';
import { RootNavigator } from './src/navigation/RootNavigator';
import {
  store,
  setLines,
  setReady,
  setUser,
  useAppSelector,
} from './src/store';
import { bindSessionEnd } from './src/services/api';
import { loadSession, saveSession } from './src/services/auth';
import { loadLocalCart } from './src/services/commerce';

function LiveUpdates() {
  const token = useAppSelector(state => state.session.user?.token || '');
  useEffect(() => {
    if (!token) {
      disconnectRealtime();
      return;
    }
    connectRealtime(token);
    return () => disconnectRealtime();
  }, [token]);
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
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator
          accessibilityLabel="Opening Angelpage"
          color="#611192"
        />
      </View>
    );

  return (
    <NavigationContainer linking={linking}>
      <LiveUpdates />
      <RootNavigator />
    </NavigationContainer>
  );
}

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
            <Boot />
          </SafeAreaProvider>
        </StripeProvider>
      </Provider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

export default App;
