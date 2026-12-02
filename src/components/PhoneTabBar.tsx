import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useNavigationState } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, fonts, shadow } from '../theme';
import { useAppSelector } from '../store';
import { FOCUSED_ROUTES } from '../navigation/chrome';
import type { RootStackParamList } from '../navigation/types';

type Tab = {
  name: keyof RootStackParamList;
  label: string;
  icon: string;
  iconOn: string;
  match: string[];
  badge?: number;
};

/** Same five slots as the website's phone tab bar. */
export function PhoneTabBar() {
  const routeName = useNavigationState(state => state.routes[state.index]?.name ?? 'Home');
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const signedIn = Boolean(useAppSelector(state => state.session.user));
  const saved = useAppSelector(state => state.favorites.products.length + state.favorites.charities.length);
  if (FOCUSED_ROUTES.has(routeName)) return null;

  const left: Tab[] = [
    { name: 'Home', label: 'Home', icon: 'home-variant-outline', iconOn: 'home-variant', match: ['Home', 'Menu', 'Notifications', 'Events', 'EventDetail', 'Blog', 'BlogPost', 'HowItWorks', 'About', 'Faq', 'Contact', 'Legal'] },
    { name: 'Shop', label: 'Shop', icon: 'shopping-search-outline', iconOn: 'shopping-search', match: ['Shop', 'Search', 'Categories'] },
  ];
  const right: Tab[] = signedIn
    ? [
        { name: 'Favorites', label: 'Saved', icon: 'heart-outline', iconOn: 'heart', match: ['Favorites'], badge: saved },
        { name: 'Account', label: 'Account', icon: 'account-circle-outline', iconOn: 'account-circle', match: ['Account', 'AccountSection', 'Messages', 'Admin'] },
      ]
    : [
        { name: 'CharityList', label: 'Charities', icon: 'hand-heart-outline', iconOn: 'hand-heart', match: ['CharityList', 'CharityDetail', 'CharityStore'] },
        { name: 'Login', label: 'Sign in', icon: 'account-circle-outline', iconOn: 'account-circle', match: ['Login'] },
      ];

  const renderTab = (tab: Tab) => {
    const on = tab.match.includes(routeName);
    return (
      <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label} style={styles.tab} onPress={() => navigation.navigate(tab.name as never)}>
        <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
          <Icon name={on ? tab.iconOn : tab.icon} size={23} color={on ? colors.primary : colors.muted} />
          {tab.badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{tab.badge > 9 ? '9+' : tab.badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.label, on && styles.labelOn]}>{tab.label}</Text>
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom - 6, 10) }]}>
      <View style={styles.bar}>
        {left.map(renderTab)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sell an item"
          style={styles.sellSlot}
          onPress={() => (signedIn ? navigation.navigate('Sell') : navigation.navigate('Register', { intent: 'sell' }))}
        >
          <View style={styles.sell}>
            <Icon name="plus" size={28} color={colors.white} />
          </View>
          <Text style={[styles.label, styles.sellLabel]}>Sell</Text>
        </Pressable>
        {right.map(renderTab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12 },
  bar: {
    minHeight: 68,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.97)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    ...shadow.raised,
  },
  tab: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconWrap: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconWrapOn: { backgroundColor: colors.primarySoft },
  label: { fontSize: 10.5, fontFamily: fonts.medium, color: colors.muted },
  labelOn: { color: colors.primary, fontFamily: fonts.semibold },
  sellSlot: { width: 72, alignItems: 'center', justifyContent: 'center', gap: 2 },
  sell: {
    marginTop: -28,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.canvas,
    ...shadow.raised,
  },
  sellLabel: { color: colors.primary, fontFamily: fonts.semibold },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  badgeText: { color: colors.white, fontSize: 9, fontFamily: fonts.bold },
});
