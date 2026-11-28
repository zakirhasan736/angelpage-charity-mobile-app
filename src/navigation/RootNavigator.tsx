import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import { PhoneTabBar } from '../components/PhoneTabBar';
import { HomeScreen } from '../screens/HomeScreen';
import { ProductScreen, ShopScreen } from '../screens/ShopScreens';
import { SellScreen } from '../screens/SellScreen';
import { CartScreen, CheckoutScreen } from '../screens/CommerceScreens';
import {
  LoginScreen,
  MfaScreen,
  RegisterScreen,
  ResetPasswordScreen,
  VerifyEmailScreen,
} from '../screens/AuthScreens';
import {
  AboutScreen,
  BlogPostScreen,
  BlogScreen,
  CharityDetailScreen,
  CharityListScreen,
  CharityStoreScreen,
  ContactScreen,
  DonateScreen,
  EventDetailScreen,
  EventsScreen,
  FaqScreen,
  FavoritesScreen,
  HowItWorksScreen,
  LegalScreen,
  MenuScreen,
  NotificationsScreen,
  SearchScreen,
} from '../screens/DiscoverScreens';
import {
  AccountScreen,
  ChatScreen,
  MessagesScreen,
} from '../screens/AccountScreens';
import { ReelComposerScreen } from '../screens/ReelComposerScreen';
import { ReelsScreen } from '../screens/ReelsScreen';
import { AdminScreen } from '../screens/AdminScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

function NavigatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      {children}
      <PhoneTabBar />
    </View>
  );
}

export function RootNavigator() {
  return (
    <View style={{ flex: 1 }}>
      <Stack.Navigator
        layout={NavigatorLayout}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#FAF8FB' },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Shop" component={ShopScreen} />
        <Stack.Screen name="Sell" component={SellScreen} />
        <Stack.Screen name="Favorites" component={FavoritesScreen} />
        <Stack.Screen name="Account" component={AccountScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
        <Stack.Screen name="Mfa" component={MfaScreen} />
        <Stack.Screen name="Menu" component={MenuScreen} />
        <Stack.Screen name="Search" component={SearchScreen} />
        <Stack.Screen name="Product" component={ProductScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen name="CharityList" component={CharityListScreen} />
        <Stack.Screen name="CharityDetail" component={CharityDetailScreen} />
        <Stack.Screen name="CharityStore" component={CharityStoreScreen} />
        <Stack.Screen name="Events" component={EventsScreen} />
        <Stack.Screen name="EventDetail" component={EventDetailScreen} />
        <Stack.Screen name="Donate" component={DonateScreen} />
        <Stack.Screen name="Blog" component={BlogScreen} />
        <Stack.Screen name="BlogPost" component={BlogPostScreen} />
        <Stack.Screen name="Reels" component={ReelsScreen} />
        <Stack.Screen name="ReelComposer" component={ReelComposerScreen} />
        <Stack.Screen name="Messages" component={MessagesScreen} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="HowItWorks" component={HowItWorksScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
        <Stack.Screen name="Faq" component={FaqScreen} />
        <Stack.Screen name="Contact" component={ContactScreen} />
        <Stack.Screen name="Legal" component={LegalScreen} />
        <Stack.Screen name="Admin" component={AdminScreen} />
      </Stack.Navigator>
    </View>
  );
}
