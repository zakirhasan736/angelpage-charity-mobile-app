import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import { PhoneTabBar } from '../components/PhoneTabBar';
import { HomeScreen } from '../screens/HomeScreen';
import { CategoriesScreen, ProductScreen, ShopScreen } from '../screens/ShopScreens';
import { SellScreen } from '../screens/SellScreen';
import { CartScreen, CheckoutScreen } from '../screens/CommerceScreens';
import { LoginScreen, MfaScreen, RegisterScreen, ResetPasswordScreen, VerifyEmailScreen } from '../screens/AuthScreens';
import { FavoritesScreen, NotificationsScreen, SearchScreen } from '../screens/DiscoverScreens';
import { CharityDetailScreen, CharityListScreen, CharityStoreScreen } from '../screens/CharityScreens';
import { DonateScreen, DonationSuccessScreen, EventDetailScreen, EventsScreen } from '../screens/EventScreens';
import {
  AboutScreen,
  BlogPostScreen,
  BlogScreen,
  ContactScreen,
  FaqScreen,
  HowItWorksScreen,
  LegalScreen,
  MenuScreen,
} from '../screens/ContentScreens';
import { AccountScreen, AccountSectionScreen, ChatScreen, MessagesScreen, OrderDetailScreen } from '../screens/AccountScreens';
import { ReelComposerScreen } from '../screens/ReelComposerScreen';
import { ReelsScreen } from '../screens/ReelsScreen';
import { AdminScreen } from '../screens/AdminScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function NavigatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      {children}
      <PhoneTabBar />
    </View>
  );
}

const sheet = { animation: 'slide_from_bottom' as const };
const fade = { animation: 'fade' as const };

export function RootNavigator() {
  return (
    <Stack.Navigator
      layout={NavigatorLayout}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} options={fade} />
      <Stack.Screen name="Shop" component={ShopScreen} options={fade} />
      <Stack.Screen name="Favorites" component={FavoritesScreen} options={fade} />
      <Stack.Screen name="Account" component={AccountScreen} options={fade} />
      <Stack.Screen name="CharityList" component={CharityListScreen} />
      <Stack.Screen name="Sell" component={SellScreen} options={sheet} />
      <Stack.Screen name="Login" component={LoginScreen} options={sheet} />
      <Stack.Screen name="Register" component={RegisterScreen} options={sheet} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
      <Stack.Screen name="Mfa" component={MfaScreen} />
      <Stack.Screen name="Menu" component={MenuScreen} />
      <Stack.Screen name="Search" component={SearchScreen} options={fade} />
      <Stack.Screen name="Categories" component={CategoriesScreen} />
      <Stack.Screen name="Product" component={ProductScreen} />
      <Stack.Screen name="Cart" component={CartScreen} options={sheet} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} />
      <Stack.Screen name="CharityDetail" component={CharityDetailScreen} />
      <Stack.Screen name="CharityStore" component={CharityStoreScreen} />
      <Stack.Screen name="Events" component={EventsScreen} />
      <Stack.Screen name="EventDetail" component={EventDetailScreen} />
      <Stack.Screen name="Donate" component={DonateScreen} options={sheet} />
      <Stack.Screen name="DonationSuccess" component={DonationSuccessScreen} options={{ ...fade, gestureEnabled: false }} />
      <Stack.Screen name="Blog" component={BlogScreen} />
      <Stack.Screen name="BlogPost" component={BlogPostScreen} />
      <Stack.Screen name="Reels" component={ReelsScreen} options={{ ...fade, contentStyle: { backgroundColor: '#0E0614' } }} />
      <Stack.Screen name="ReelComposer" component={ReelComposerScreen} options={sheet} />
      <Stack.Screen name="Messages" component={MessagesScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="HowItWorks" component={HowItWorksScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="Faq" component={FaqScreen} />
      <Stack.Screen name="Contact" component={ContactScreen} />
      <Stack.Screen name="Legal" component={LegalScreen} />
      <Stack.Screen name="Admin" component={AdminScreen} />
      <Stack.Screen name="AccountSection" component={AccountSectionScreen} />
      <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
    </Stack.Navigator>
  );
}
