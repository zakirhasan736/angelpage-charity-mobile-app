import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, space } from '../theme';
import { useAppSelector } from '../store';
import { SITE } from '../lib/images';
import {
  isPartnerListing,
  openPartnerListing,
  partnerChip,
} from '../lib/links';
import { charityName, productImage, productSlug, type Product } from '../types';
import { money } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';

export function Screen({
  children,
  scroll = true,
  footer,
  refreshing = false,
  onRefresh,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const focusedFlow = [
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
  ].includes(route.name);
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={{
        paddingBottom: insets.bottom + (focusedFlow ? 24 : space.tab + 24),
      }}
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        ) : undefined
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.flex}>{children}</View>
  );
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <AppHeader />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {body}
        {footer}
      </KeyboardAvoidingView>
    </View>
  );
}

export function AppHeader() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const root = ['Home', 'Shop', 'Favorites', 'Account', 'CharityList'].includes(
    route.name,
  );
  const back = !root;
  const count = useAppSelector(state =>
    state.cart.lines.reduce((sum, line) => sum + line.quantity, 0),
  );
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={back ? 'Go back' : 'Open menu'}
        onPress={() =>
          back
            ? navigation.canGoBack()
              ? navigation.goBack()
              : navigation.navigate('Home')
            : navigation.navigate('Menu')
        }
        style={styles.iconBtn}
      >
        <Icon
          name={back ? 'arrow-left' : 'menu'}
          size={24}
          color={colors.ink}
        />
      </Pressable>
      <Pressable
        onPress={() => navigation.navigate('Home')}
        accessibilityLabel="Angelpage home"
      >
        <Image
          source={require('../../assets/brand/angelpage-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </Pressable>
      <View style={styles.headerRight}>
        <Pressable
          accessibilityLabel="Search with a photo"
          onPress={() => navigation.navigate('Search')}
          style={styles.iconBtn}
        >
          <Icon name="camera-outline" size={22} color={colors.ink} />
        </Pressable>
        <Pressable
          accessibilityLabel="Basket"
          onPress={() => navigation.navigate('Cart')}
          style={styles.iconBtn}
        >
          <Icon name="shopping-outline" size={22} color={colors.ink} />
          {count > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  multiline,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?:
    | 'default'
    | 'email-address'
    | 'number-pad'
    | 'phone-pad'
    | 'decimal-pad';
  multiline?: boolean;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCorrect={!secureTextEntry && keyboardType !== 'email-address'}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry && !visible}
          keyboardType={keyboardType}
          autoCapitalize={
            secureTextEntry || keyboardType === 'email-address'
              ? 'none'
              : 'sentences'
          }
          multiline={multiline}
          style={[
            styles.input,
            multiline && styles.multiline,
            focused && styles.inputFocused,
            error && styles.inputError,
            secureTextEntry && { paddingRight: 52 },
          ]}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            onPress={() => setVisible(!visible)}
            style={styles.passwordToggle}
          >
            <Icon
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={colors.body}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.noticeText}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'dark' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        disabled: Boolean(disabled || loading),
        busy: Boolean(loading),
      }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        pressed && { opacity: 0.8, transform: [{ scale: 0.99 }] },
        tone === 'primary' && styles.buttonPrimary,
        tone === 'dark' && styles.buttonDark,
        tone === 'ghost' && styles.buttonGhost,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={tone === 'ghost' ? colors.primary : colors.white}
        />
      ) : (
        <Text
          style={[
            styles.buttonText,
            tone === 'ghost' && styles.buttonGhostText,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Notice({
  text,
  tone = 'error',
}: {
  text: string;
  tone?: 'error' | 'ok';
}) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, tone === 'ok' && styles.noticeOk]}
    >
      <Text style={[styles.noticeText, tone === 'ok' && styles.noticeOkText]}>
        {text}
      </Text>
    </View>
  );
}

export function Empty({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name="heart-outline" size={28} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action && onAction ? (
        <View style={{ marginTop: 16 }}>
          <Button label={action} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function PoweredBy() {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Powered by nextcreavo.com"
      onPress={() => Linking.openURL('https://nextcreavo.com')}
      style={styles.powered}
    >
      <Image
        source={require('../../assets/brand/favicon.png')}
        style={styles.poweredMark}
      />
      <Text style={styles.poweredText}>Powered by nextcreavo.com</Text>
    </Pressable>
  );
}

export function ProductCard({
  product,
  style,
}: {
  product: Product;
  style?: StyleProp<ViewStyle>;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const image = productImage(product);
  const partner = isPartnerListing(product);
  return (
    <Pressable
      style={[styles.card, style]}
      onPress={() => {
        if (partner) {
          openPartnerListing(product).catch(() =>
            navigation.navigate('Product', { slug: productSlug(product) }),
          );
          return;
        }
        navigation.navigate('Product', { slug: productSlug(product) });
      }}
    >
      {image ? (
        <Image source={{ uri: image }} style={styles.cardImage} />
      ) : (
        <Image
          source={{ uri: SITE.productPlaceholder }}
          style={styles.cardImage}
        />
      )}
      <Text numberOfLines={1} style={styles.cardCharity}>
        {partner ? partnerChip(product) : charityName(product)}
      </Text>
      <Text numberOfLines={2} style={styles.cardName}>
        {product.name || 'Listing'}
      </Text>
      <Text style={styles.cardPrice}>{money(product.price)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inputFocused: { borderColor: colors.primary, borderWidth: 2 },
  inputError: { borderColor: colors.danger },
  passwordToggle: {
    position: 'absolute',
    right: 2,
    top: 2,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: {
    height: 64,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: { width: 132, height: 42 },
  powered: {
    marginTop: 18,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  poweredMark: { width: 18, height: 18 },
  poweredText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  headerRight: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: colors.white, fontSize: 9, fontWeight: '700' },
  field: { marginBottom: 12 },
  label: {
    marginBottom: 6,
    color: colors.body,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
  },
  multiline: { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' },
  button: {
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonDark: { backgroundColor: colors.ink },
  buttonGhost: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  buttonGhostText: { color: colors.ink },
  disabled: { opacity: 0.55 },
  sectionTitle: {
    marginTop: 22,
    marginBottom: 12,
    paddingHorizontal: space.screen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionText: {
    flex: 1,
    marginRight: 12,
    fontSize: 22,
    fontWeight: '700',
    color: colors.ink,
    letterSpacing: -0.3,
  },
  sectionAction: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  chip: {
    paddingHorizontal: 14,
    minHeight: 44,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipText: { color: colors.body, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: colors.primary },
  notice: {
    backgroundColor: '#FDECEF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  noticeOk: { backgroundColor: colors.okBg },
  noticeText: { color: colors.danger, fontSize: 13 },
  noticeOkText: { color: colors.ok },
  empty: { padding: 28, alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  emptyBody: {
    marginTop: 6,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  loading: { padding: 32, alignItems: 'center' },
  card: {
    backgroundColor: colors.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    marginBottom: 12,
  },
  cardImage: { aspectRatio: 0.9, backgroundColor: colors.primaryWash },
  imageFallback: { backgroundColor: colors.primarySoft },
  cardCharity: {
    marginTop: 8,
    marginHorizontal: 10,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  cardName: {
    marginHorizontal: 10,
    marginTop: 2,
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
    minHeight: 36,
  },
  cardPrice: {
    margin: 10,
    marginTop: 4,
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
});
