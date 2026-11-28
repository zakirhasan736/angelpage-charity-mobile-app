import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useNavigationState } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { useAppSelector } from '../store';
import type { RootStackParamList } from '../navigation/types';

const HIDDEN = new Set([
  'Login',
  'Register',
  'ResetPassword',
  'VerifyEmail',
  'Mfa',
  'Sell',
  'Checkout',
  'Donate',
  'Chat',
  'ReelComposer',
]);

export function PhoneTabBar() {
  const routeName = useNavigationState(
    state => state.routes[state.index]?.name ?? 'Home',
  );
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const signedIn = Boolean(useAppSelector(state => state.session.user));
  if (HIDDEN.has(routeName)) return null;

  const savedName = signedIn ? 'Favorites' : 'CharityList';
  const accountName = signedIn ? 'Account' : 'Login';
  const tabs = [
    { name: 'Home' as const, label: 'Home', icon: 'home-variant-outline' },
    { name: 'Shop' as const, label: 'Shop', icon: 'view-grid-outline' },
    { name: 'Sell' as const, label: 'Sell', icon: 'plus' },
    {
      name: savedName,
      label: signedIn ? 'Saved' : 'Charities',
      icon: signedIn ? 'heart-outline' : 'store-outline',
    },
    {
      name: accountName,
      label: signedIn ? 'Account' : 'Sign in',
      icon: 'account-outline',
    },
  ];

  const active = (name: string) => {
    if (name === 'Shop')
      return ['Shop', 'Product', 'Search'].includes(routeName);
    if (name === 'CharityList')
      return routeName.startsWith('Charity') || routeName === 'Events';
    if (name === 'Account' || name === 'Login')
      return ['Account', 'Login', 'Messages', 'Notifications'].includes(
        routeName,
      );
    if (name === 'Favorites') return routeName === 'Favorites';
    return routeName === name;
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {tabs.map(tab => {
        const isSell = tab.name === 'Sell';
        const on = active(tab.name);
        return (
          <Pressable
            key={tab.label || 'sell'}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={isSell ? 'Sell an item' : tab.label}
            style={[styles.tab, isSell && styles.sellSlot]}
            onPress={() => {
              if (isSell && !signedIn) {
                navigation.navigate('Register', { intent: 'sell' });
                return;
              }
              navigation.navigate(tab.name as never);
            }}
          >
            {isSell ? (
              <View style={styles.sell}>
                <Icon name="plus" size={26} color={colors.white} />
              </View>
            ) : (
              <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
                <Icon
                  name={tab.icon}
                  size={21}
                  color={on ? colors.primary : colors.muted}
                />
              </View>
            )}
            <Text style={[styles.label, (on || isSell) && styles.labelOn]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 66,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: 'rgba(255,255,255,0.96)',
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  tab: {
    minHeight: 48,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingBottom: 4,
  },
  sellSlot: { width: 72, flex: 0 },
  sell: {
    marginTop: -22,
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.white,
  },
  iconWrap: {
    width: 48,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapOn: { backgroundColor: colors.primarySoft },
  label: { fontSize: 11, fontWeight: '600', color: colors.muted },
  labelOn: { color: colors.primary },
});
