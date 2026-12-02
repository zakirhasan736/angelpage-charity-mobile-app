import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageStyle,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, radius, shadow, space, type } from '../theme';
import { flipFavorite, hideToast, showToast, useAppDispatch, useAppSelector } from '../store';
import { SITE } from '../lib/images';
import { isPartnerListing, openPartnerListing, partnerChip } from '../lib/links';
import { charityName, productId, productImage, productSlug, type Product } from '../types';
import { calculateProfitSplit, money } from '../lib/money';
import { toggleFavorite } from '../services/commerce';
import { errorMessage } from '../services/api';
import { FOCUSED_ROUTES, ROOT_ROUTES } from '../navigation/chrome';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
export const useNav = () => useNavigation<Nav>();

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */

export type TextVariant = keyof typeof type;

export function Txt({
  variant = 'body',
  style,
  children,
  numberOfLines,
  color,
  center,
  selectable,
}: {
  variant?: TextVariant;
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
  numberOfLines?: number;
  color?: string;
  center?: boolean;
  selectable?: boolean;
}) {
  return (
    <Text selectable={selectable} numberOfLines={numberOfLines} style={[type[variant], color ? { color } : null, center && styles.center, style]}>
      {children}
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* Screen + header                                                     */
/* ------------------------------------------------------------------ */

type HeaderMode = 'brand' | 'back' | 'none';

export function Screen({
  children,
  scroll = true,
  footer,
  refreshing = false,
  onRefresh,
  header,
  title,
  right,
  background = colors.canvas,
  contentStyle,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  header?: HeaderMode;
  title?: string;
  right?: React.ReactNode;
  background?: string;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const focused = FOCUSED_ROUTES.has(route.name);
  const mode: HeaderMode = header || (ROOT_ROUTES.has(route.name) ? 'brand' : 'back');
  const bottom = insets.bottom + (focused ? (footer ? 16 : 32) : space.tab + 16);
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[{ paddingBottom: bottom }, contentStyle]}
      keyboardDismissMode="on-drag"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, contentStyle]}>{children}</View>
  );
  return (
    <View style={[styles.flex, { backgroundColor: background, paddingTop: mode === 'none' ? 0 : insets.top }]}>
      {mode === 'none' ? null : <AppHeader mode={mode} title={title} right={right} />}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {body}
        {footer}
      </KeyboardAvoidingView>
    </View>
  );
}

export function AppHeader({ mode = 'brand', title, right, tone = 'light' }: { mode?: 'brand' | 'back'; title?: string; right?: React.ReactNode; tone?: 'light' | 'dark' }) {
  const navigation = useNav();
  const user = useAppSelector(state => state.session.user);
  const unread = useAppSelector(state => (state as { ui?: { unread?: number } }).ui?.unread || 0);
  const count = useAppSelector(state => state.cart.lines.reduce((sum, line) => sum + line.quantity, 0));
  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'));
  if (mode === 'back') {
    return (
      <View style={styles.header}>
        <IconButton icon="chevron-left" label="Go back" onPress={back} tone={tone === 'dark' ? 'glass' : 'soft'} />
        <Txt variant="h3" numberOfLines={1} style={styles.headerTitle}>
          {title || ''}
        </Txt>
        <View style={styles.headerRight}>{right || <View style={styles.headerSpacer} />}</View>
      </View>
    );
  }
  return (
    <View style={styles.header}>
      <Pressable onPress={() => navigation.navigate('Home')} accessibilityRole="button" accessibilityLabel="Angelpage home" hitSlop={8}>
        <Image source={require('../../assets/brand/angelpage-logo.png')} style={styles.logo} resizeMode="contain" />
      </Pressable>
      <View style={styles.headerRight}>
        {right}
        <IconButton icon="magnify" label="Search" onPress={() => navigation.navigate('Search')} />
        {user ? <IconButton icon="bell-outline" label="Notifications" dot={unread > 0} onPress={() => navigation.navigate('Notifications')} /> : null}
        <IconButton icon="shopping-outline" label="Basket" badge={count} onPress={() => navigation.navigate('Cart')} />
      </View>
    </View>
  );
}

export function LargeTitle({ title, eyebrow, subtitle, right, style }: { title: string; eyebrow?: string; subtitle?: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.largeTitle, style]}>
      <View style={styles.flex}>
        {eyebrow ? <Txt variant="eyebrow">{eyebrow}</Txt> : null}
        <Txt variant="display" style={eyebrow ? styles.mt6 : null}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="body" style={styles.mt6}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonTone = 'primary' | 'dark' | 'ghost' | 'secondary' | 'danger' | 'light' | 'link';

export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled,
  loading,
  icon,
  iconRight,
  size = 'lg',
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  iconRight?: string;
  size?: 'lg' | 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const palette = BUTTON_TONES[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        size === 'md' && styles.buttonMd,
        size === 'sm' && styles.buttonSm,
        tone === 'link' && styles.buttonLink,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 19} color={palette.fg} /> : null}
          <Text numberOfLines={1} style={[type.button, size === 'sm' && styles.buttonSmText, { color: palette.fg }]}>
            {label}
          </Text>
          {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 16 : 19} color={palette.fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const BUTTON_TONES: Record<ButtonTone, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: colors.white, border: colors.primary },
  dark: { bg: colors.ink, fg: colors.white, border: colors.ink },
  ghost: { bg: colors.white, fg: colors.ink, border: colors.lineStrong },
  secondary: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
  danger: { bg: colors.dangerBg, fg: colors.danger, border: colors.dangerBg },
  light: { bg: colors.white, fg: colors.primaryDark, border: colors.white },
  link: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
};

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'plain',
  size = 44,
  color,
  badge,
  dot,
  disabled,
  style,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  tone?: 'plain' | 'soft' | 'solid' | 'glass' | 'outline';
  size?: number;
  color?: string;
  badge?: number;
  dot?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = tone === 'soft' ? colors.white : tone === 'solid' ? colors.primary : tone === 'glass' ? colors.glass : 'transparent';
  const fg = color || (tone === 'solid' ? colors.white : colors.ink);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        tone === 'soft' && styles.iconSoft,
        tone === 'outline' && styles.iconOutline,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.5)} color={fg} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
      {dot && !badge ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

/** A tappable line used for links under forms. */
export function TextLink({ label, onPress, align = 'center' }: { label: string; onPress: () => void; align?: 'center' | 'left' }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={10} style={[styles.textLink, align === 'left' && styles.left]}>
      <Text style={styles.textLinkText}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  multiline,
  error,
  hint,
  icon,
  maxLength,
  autoCapitalize,
  editable = true,
  onSubmitEditing,
  returnKeyType,
  textContentType,
  autoComplete,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'number-pad' | 'phone-pad' | 'decimal-pad' | 'url';
  multiline?: boolean;
  error?: string;
  hint?: string;
  icon?: string;
  maxLength?: number;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  editable?: boolean;
  onSubmitEditing?: () => void;
  returnKeyType?: TextInputProps['returnKeyType'];
  textContentType?: TextInputProps['textContentType'];
  autoComplete?: TextInputProps['autoComplete'];
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const isEmail = keyboardType === 'email-address';
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputWrap, multiline && styles.inputWrapMulti, focused && styles.inputFocused, Boolean(error) && styles.inputError, !editable && styles.inputDisabled]}>
        {icon ? <Icon name={icon} size={20} color={focused ? colors.primary : colors.muted} style={styles.inputIcon} /> : null}
        <TextInput
          accessibilityLabel={label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCorrect={!secureTextEntry && !isEmail && keyboardType !== 'url'}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          secureTextEntry={secureTextEntry && !visible}
          keyboardType={keyboardType}
          editable={editable}
          maxLength={maxLength}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={returnKeyType}
          textContentType={textContentType}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize || (secureTextEntry || isEmail || keyboardType === 'url' ? 'none' : 'sentences')}
          multiline={multiline}
          style={[styles.input, multiline && styles.multiline]}
        />
        {secureTextEntry ? (
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} style={styles.passwordToggle}>
            <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.fieldHint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search items, brands or charities',
  onSubmit,
  onPress,
  onCamera,
  autoFocus,
  style,
}: {
  value?: string;
  onChangeText?: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onPress?: () => void;
  onCamera?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const inner = (
    <>
      <Icon name="magnify" size={22} color={colors.primary} />
      {onPress ? (
        <Text numberOfLines={1} style={styles.searchPlaceholder}>
          {placeholder}
        </Text>
      ) : (
        <TextInput
          accessibilityLabel={placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          autoFocus={autoFocus}
          autoCorrect={false}
          style={styles.searchInput}
        />
      )}
      {value && onChangeText ? <IconButton icon="close-circle" label="Clear search" size={32} color={colors.faint} onPress={() => onChangeText('')} /> : null}
      {onCamera ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Search with a photo" onPress={onCamera} style={styles.searchCamera} hitSlop={6}>
          <Icon name="camera-outline" size={20} color={colors.white} />
        </Pressable>
      ) : null}
    </>
  );
  if (onPress)
    return (
      <Pressable accessibilityRole="search" accessibilityLabel={placeholder} onPress={onPress} style={[styles.search, style]}>
        {inner}
      </Pressable>
    );
  return <View style={[styles.search, style]}>{inner}</View>;
}

export function Chip({ label, active, onPress, icon, count, tone = 'default' }: { label: string; active?: boolean; onPress: () => void; icon?: string; count?: number; tone?: 'default' | 'dark' }) {
  const on = Boolean(active);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, on && (tone === 'dark' ? styles.chipDark : styles.chipActive), pressed && styles.pressed]}
    >
      {icon ? <Icon name={icon} size={16} color={on ? (tone === 'dark' ? colors.white : colors.primary) : colors.body} /> : null}
      <Text style={[styles.chipText, on && (tone === 'dark' ? styles.chipTextDark : styles.chipTextActive)]}>{label}</Text>
      {count ? <Text style={[styles.chipCount, on && styles.chipTextActive]}>{count}</Text> : null}
    </Pressable>
  );
}

export function ChipRow({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, style]}>
      {children}
    </ScrollView>
  );
}

export function Segmented<T extends string>({ options, value, onChange, style }: { options: { id: T; label: string; count?: number }[]; value: T; onChange: (value: T) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessibilityRole="tablist" style={[styles.segmented, style]}>
      {options.map(option => {
        const on = option.id === value;
        return (
          <Pressable key={option.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(option.id)} style={[styles.segment, on && styles.segmentOn]}>
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>
              {option.label}
              {option.count ? ` · ${option.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function OptionCard({ title, body, icon, selected, onPress }: { title: string; body?: string; icon?: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: Boolean(selected) }} onPress={onPress} style={({ pressed }) => [styles.option, selected && styles.optionOn, pressed && styles.pressed]}>
      {icon ? (
        <View style={[styles.optionIcon, selected && styles.optionIconOn]}>
          <Icon name={icon} size={20} color={selected ? colors.white : colors.primary} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Txt variant="h3">{title}</Txt>
        {body ? <Txt variant="small">{body}</Txt> : null}
      </View>
      <Icon name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={selected ? colors.primary : colors.faint} />
    </Pressable>
  );
}

export function QtyStepper({ value, onChange, disabled, label, min = 0 }: { value: number; onChange: (delta: number) => void; disabled?: boolean; label: string; min?: number }) {
  return (
    <View style={styles.qty}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease quantity of ${label}`} disabled={disabled || value <= min} onPress={() => onChange(-1)} style={[styles.qtyButton, (disabled || value <= min) && styles.disabled]}>
        <Icon name="minus" size={16} color={colors.ink} />
      </Pressable>
      <Text style={styles.qtyValue}>{value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase quantity of ${label}`} disabled={disabled} onPress={() => onChange(1)} style={[styles.qtyButton, disabled && styles.disabled]}>
        <Icon name="plus" size={16} color={colors.ink} />
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

const NOTICE_TONES = {
  error: { bg: colors.dangerBg, fg: colors.danger, icon: 'alert-circle-outline' },
  ok: { bg: colors.okBg, fg: colors.ok, icon: 'check-circle-outline' },
  info: { bg: colors.infoBg, fg: colors.info, icon: 'information-outline' },
  warn: { bg: colors.warnBg, fg: colors.warn, icon: 'alert-outline' },
};

export function Notice({ text, tone = 'error', style }: { text: string; tone?: 'error' | 'ok' | 'info' | 'warn'; style?: StyleProp<ViewStyle> }) {
  const palette = NOTICE_TONES[tone];
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: palette.bg }, style]}>
      <Icon name={palette.icon} size={19} color={palette.fg} />
      <Text style={[styles.noticeText, { color: palette.fg }]}>{text}</Text>
    </View>
  );
}

export function Empty({
  title,
  body,
  action,
  onAction,
  icon = 'heart-outline',
  secondary,
  onSecondary,
}: {
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
  icon?: string;
  secondary?: string;
  onSecondary?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyHalo}>
        <View style={styles.emptyIcon}>
          <Icon name={icon} size={30} color={colors.primary} />
        </View>
      </View>
      <Txt variant="h2" center>
        {title}
      </Txt>
      <Txt variant="body" center style={styles.emptyBody}>
        {body}
      </Txt>
      {action && onAction ? <Button label={action} onPress={onAction} style={styles.emptyAction} /> : null}
      {secondary && onSecondary ? <Button label={secondary} tone="link" onPress={onSecondary} /> : null}
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityLabel={label || 'Loading'}>
      <ActivityIndicator color={colors.primary} />
      {label ? <Txt variant="small">{label}</Txt> : null}
    </View>
  );
}

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const pulse = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[styles.skeleton, { opacity: pulse }, style]} />;
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.gridItem}>
          <Skeleton style={styles.skeletonImage} />
          <Skeleton style={styles.skeletonLine} />
          <Skeleton style={[styles.skeletonLine, styles.skeletonShort]} />
        </View>
      ))}
    </View>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View style={styles.pad}>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={styles.skeletonRow}>
          <Skeleton style={styles.skeletonAvatar} />
          <View style={styles.flex}>
            <Skeleton style={styles.skeletonLine} />
            <Skeleton style={[styles.skeletonLine, styles.skeletonShort]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Small global message, shown above everything. */
export function ToastHost() {
  const toast = useAppSelector(state => (state as { ui?: { toast?: { id: number; text: string; tone: string; action?: string; route?: string } | null } }).ui?.toast);
  const dispatch = useAppDispatch();
  const navigation = useNav();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => dispatch(hideToast()));
    }, 2800);
    return () => clearTimeout(timer);
  }, [toast, dispatch, opacity]);
  if (!toast) return null;
  const icon = toast.tone === 'error' ? 'alert-circle' : toast.tone === 'info' ? 'information' : 'check-circle';
  return (
    <Animated.View pointerEvents="box-none" style={[styles.toastWrap, { top: insets.top + 8, opacity }]}>
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toast}>
        <Icon name={icon} size={20} color={toast.tone === 'error' ? '#FF8FA6' : colors.lilac} />
        <Text style={styles.toastText}>{toast.text}</Text>
        {toast.action && toast.route ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              dispatch(hideToast());
              navigation.navigate(toast.route as never);
            }}
          >
            <Text style={styles.toastAction}>{toast.action}</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  style,
  onPress,
  padded = true,
  tone = 'surface',
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
  tone?: 'surface' | 'soft' | 'dark' | 'outline';
  accessibilityLabel?: string;
}) {
  const toneStyle = tone === 'soft' ? styles.cardSoft : tone === 'dark' ? styles.cardDark : tone === 'outline' ? styles.cardOutline : styles.cardSurface;
  const content = [styles.card, toneStyle, padded && styles.cardPad, style];
  if (onPress)
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [...content, pressed && styles.pressedCard]}>
        {children}
      </Pressable>
    );
  return <View style={content}>{children}</View>;
}

export function SectionHeader({ title, eyebrow, subtitle, action, onAction, style }: { title: string; eyebrow?: string; subtitle?: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={styles.flex}>
        {eyebrow ? <Txt variant="eyebrow">{eyebrow}</Txt> : null}
        <Txt variant="h1" style={eyebrow ? styles.mt4 : null}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="small" style={styles.mt4}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Icon name="arrow-right" size={16} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Kept for older call sites. */
export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return <SectionHeader title={title} action={action} onAction={onAction} />;
}

export function ListGroup({ title, children, style }: { title?: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.listGroupWrap, style]}>
      {title ? (
        <Txt variant="eyebrow" style={styles.listGroupTitle}>
          {title}
        </Txt>
      ) : null}
      <View style={styles.listGroup}>{children}</View>
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  badge,
  danger,
  chevron = true,
  last,
  iconTone = 'soft',
  right,
}: {
  icon?: string;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  badge?: number;
  danger?: boolean;
  chevron?: boolean;
  last?: boolean;
  iconTone?: 'soft' | 'solid' | 'plain';
  right?: React.ReactNode;
}) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && styles.rowPressed]}>
      {icon ? (
        <View style={[styles.rowIcon, iconTone === 'solid' && styles.rowIconSolid, iconTone === 'plain' && styles.rowIconPlain, danger && styles.rowIconDanger]}>
          <Icon name={icon} size={20} color={danger ? colors.danger : iconTone === 'solid' ? colors.white : colors.primary} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, danger && { color: colors.danger }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.rowSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {badge ? (
        <View style={styles.rowBadge}>
          <Text style={styles.rowBadgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
      {right}
      {onPress && chevron ? <Icon name="chevron-right" size={22} color={colors.faint} /> : null}
    </Pressable>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

export function Gap({ size = space.md }: { size?: number }) {
  return <View style={{ height: size }} />;
}

export function Avatar({ uri, name, size = 44, style }: { uri?: string; name?: string; size?: number; style?: StyleProp<ImageStyle> }) {
  const initials = (name || '?')
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
  if (uri) return <Image source={{ uri }} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft }, style]} />;
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.36 }]}>{initials}</Text>
    </View>
  );
}

const PILL_TONES = {
  neutral: { bg: '#F1EEF3', fg: colors.body },
  info: { bg: colors.infoBg, fg: colors.info },
  ok: { bg: colors.okBg, fg: colors.ok },
  warn: { bg: colors.warnBg, fg: colors.warn },
  danger: { bg: colors.dangerBg, fg: colors.danger },
  brand: { bg: colors.primarySoft, fg: colors.primary },
  dark: { bg: 'rgba(255,255,255,0.16)', fg: colors.white },
};

export function StatusPill({ label, tone = 'neutral', icon }: { label: string; tone?: keyof typeof PILL_TONES; icon?: string }) {
  const palette = PILL_TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      {icon ? <Icon name={icon} size={13} color={palette.fg} /> : null}
      <Text style={[styles.pillText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, tone = 'brand', height = 8 }: { value: number; tone?: 'brand' | 'light'; height?: number }) {
  const pct = Math.min(1, Math.max(0, value || 0));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }} style={[styles.progress, { height, borderRadius: height / 2 }, tone === 'light' && styles.progressLight]}>
      <View style={[styles.progressFill, { width: `${pct * 100}%`, borderRadius: height / 2 }, tone === 'light' && styles.progressFillLight]} />
    </View>
  );
}

export function StatCard({
  label,
  value,
  icon,
  caption,
  tone = 'surface',
  style,
  onPress,
}: {
  label: string;
  value: string;
  icon?: string;
  caption?: string;
  tone?: 'surface' | 'brand' | 'dark';
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const dark = tone !== 'surface';
  return (
    <Card onPress={onPress} style={[styles.stat, tone === 'brand' && styles.statBrand, tone === 'dark' && styles.statDark, style]} padded>
      {icon ? (
        <View style={[styles.statIcon, dark && styles.statIconDark]}>
          <Icon name={icon} size={18} color={dark ? colors.white : colors.primary} />
        </View>
      ) : null}
      <Text style={[styles.statLabel, dark && styles.onDarkMuted]}>{label}</Text>
      <Text style={[styles.statValue, dark && styles.onDark]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {caption ? <Text style={[styles.statCaption, dark && styles.onDarkMuted]}>{caption}</Text> : null}
    </Card>
  );
}

export function StepIndicator({ steps, current, onStep }: { steps: string[]; current: number; onStep?: (index: number) => void }) {
  return (
    <View style={styles.steps}>
      {steps.map((step, index) => {
        const done = index < current;
        const on = index === current;
        return (
          <Pressable
            key={step}
            disabled={!onStep || index > current}
            onPress={() => onStep?.(index)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Step ${index + 1}: ${step}`}
            style={styles.step}
          >
            <View style={[styles.stepBar, (done || on) && styles.stepBarOn]} />
            <Text style={[styles.stepText, (done || on) && styles.stepTextOn]}>
              {index + 1}. {step}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function KeyValue({ label, value, strong, last }: { label: string; value: string; strong?: boolean; last?: boolean }) {
  return (
    <View style={[styles.kv, !last && styles.kvLine]}>
      <Text style={[styles.kvLabel, strong && styles.kvStrong]}>{label}</Text>
      <Text style={[styles.kvValue, strong && styles.kvStrong]}>{value}</Text>
    </View>
  );
}

/** Sticky bar at the bottom of focused flows (checkout, product, sell). */
export function BottomBar({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }, style]}>{children}</View>;
}

export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.sheetRoot}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Txt variant="h2" style={styles.flex}>
              {title}
            </Txt>
            <IconButton icon="close" label="Close" onPress={onClose} size={38} tone="soft" />
          </View>
          <ScrollView style={styles.sheetBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Commerce pieces                                                     */
/* ------------------------------------------------------------------ */

export function useFavorite(id: string, kind: 'Product' | 'Charity') {
  const dispatch = useAppDispatch();
  const navigation = useNav();
  const user = useAppSelector(state => state.session.user);
  const saved = useAppSelector(state => {
    const favorites = (state as { favorites?: { products: string[]; charities: string[] } }).favorites;
    return Boolean(favorites && (kind === 'Product' ? favorites.products : favorites.charities).includes(id));
  });
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (busy || !id) return;
    setBusy(true);
    dispatch(flipFavorite({ id, type: kind }));
    try {
      await toggleFavorite(user.id, id, kind);
      dispatch(showToast({ text: saved ? 'Removed from Saved' : 'Saved to your collection', tone: 'ok', action: saved ? undefined : 'View', route: 'Favorites' }));
    } catch (reason) {
      dispatch(flipFavorite({ id, type: kind }));
      dispatch(showToast({ text: errorMessage(reason, 'Could not update Saved.'), tone: 'error' }));
    } finally {
      setBusy(false);
    }
  };
  return { saved, toggle, busy };
}

export function FavoriteButton({ id, kind = 'Product', size = 36, tone = 'glass' }: { id: string; kind?: 'Product' | 'Charity'; size?: number; tone?: 'glass' | 'soft' | 'outline' }) {
  const { saved, toggle, busy } = useFavorite(id, kind);
  return <IconButton icon={saved ? 'heart' : 'heart-outline'} label={saved ? 'Remove from Saved' : 'Save'} color={saved ? colors.danger : colors.ink} tone={tone} size={size} disabled={busy} onPress={toggle} />;
}

export function ProductCard({ product, style, variant = 'grid' }: { product: Product; style?: StyleProp<ViewStyle>; variant?: 'grid' | 'rail' }) {
  const navigation = useNav();
  const image = productImage(product) || SITE.productPlaceholder;
  const partner = isPartnerListing(product);
  const id = productId(product);
  const split = calculateProfitSplit(Number(product.price) || 0, product.sellerSharePercent || 0);
  const sold = product.isArchived === true || product.stockRemaining === 0;
  const open = () => {
    if (partner) {
      openPartnerListing(product).catch(() => navigation.navigate('Product', { slug: productSlug(product) }));
      return;
    }
    navigation.navigate('Product', { slug: productSlug(product) });
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name || 'Listing'}, ${money(product.price)}`}
      style={({ pressed }) => [variant === 'rail' ? styles.railCard : styles.gridCard, pressed && styles.pressedCard, style]}
      onPress={open}
    >
      <View style={styles.cardImageWrap}>
        <Image source={{ uri: image }} style={styles.cardImage} />
        {id ? (
          <View style={styles.cardHeart}>
            <FavoriteButton id={id} size={34} />
          </View>
        ) : null}
        {partner ? (
          <View style={styles.cardTag}>
            <Icon name="open-in-new" size={12} color={colors.white} />
            <Text style={styles.cardTagText} numberOfLines={1}>
              {partnerChip(product)}
            </Text>
          </View>
        ) : sold ? (
          <View style={styles.cardTag}>
            <Text style={styles.cardTagText}>Sold</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardCharityRow}>
          <Icon name="hand-heart" size={12} color={colors.primary} />
          <Text numberOfLines={1} style={styles.cardCharity}>
            {charityName(product)}
          </Text>
        </View>
        <Text numberOfLines={2} style={styles.cardName}>
          {product.name || 'Listing'}
        </Text>
        <View style={styles.cardPriceRow}>
          <Text style={styles.cardPrice}>{money(product.price)}</Text>
          {!partner && split.charityProfit > 0 ? (
            <Text style={styles.cardGive} numberOfLines={1}>
              {money(split.charityProfit)} gives
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <View style={styles.grid}>
      {products.map(product => (
        <ProductCard key={String(product._id || product.slug || product.id)} product={product} style={styles.gridItem} />
      ))}
    </View>
  );
}

export function ProductRail({ products }: { products: Product[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} decelerationRate="fast" snapToInterval={172}>
      {products.map(product => (
        <ProductCard key={String(product._id || product.slug || product.id)} product={product} variant="rail" />
      ))}
    </ScrollView>
  );
}

/** Charity, seller and fee shares of one price, as on every website listing. */
export function SplitBar({ price, sellerSharePercent = 0, tone = 'dark', compact }: { price: number; sellerSharePercent?: number; tone?: 'dark' | 'light'; compact?: boolean }) {
  const split = calculateProfitSplit(price, sellerSharePercent);
  const total = Math.max(price, 0.0001);
  const dark = tone === 'dark';
  const parts = [
    { label: 'Charity', value: split.charityProfit, color: dark ? colors.white : colors.primary },
    { label: 'Seller', value: split.sellerProfit, color: dark ? colors.lilac : '#B98AD8' },
    { label: 'Platform', value: split.platformFee, color: dark ? 'rgba(255,255,255,0.35)' : colors.lineStrong },
  ].filter(part => part.value > 0 || part.label === 'Charity');
  return (
    <View>
      <View style={[styles.splitTrack, dark && styles.splitTrackDark]}>
        {parts.map(part => (
          <View key={part.label} style={{ flex: part.value / total, backgroundColor: part.color }} />
        ))}
      </View>
      {compact ? null : (
        <View style={styles.splitLegend}>
          {parts.map(part => (
            <View key={part.label} style={styles.splitItem}>
              <View style={[styles.splitDot, { backgroundColor: part.color }]} />
              <Text style={[styles.splitText, dark && styles.onDarkMuted]}>
                {part.label} {Math.round((part.value / total) * 100)}% · {money(part.value)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function PoweredBy() {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Powered by nextcreavo.com" onPress={() => Linking.openURL('https://nextcreavo.com')} style={styles.powered}>
      <Image source={require('../../assets/brand/favicon.png')} style={styles.poweredMark} />
      <Text style={styles.poweredText}>Powered by nextcreavo.com</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  left: { alignSelf: 'flex-start' },
  pad: { paddingHorizontal: space.screen },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  pressedCard: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.45 },
  onDark: { color: colors.white },
  onDarkMuted: { color: 'rgba(255,255,255,0.72)' },

  header: { height: 58, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { flex: 1, textAlign: 'center' },
  headerRight: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 2 },
  headerSpacer: { width: 44 },
  logo: { width: 128, height: 36, marginLeft: 6 },
  largeTitle: { paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },

  button: { minHeight: 54, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  buttonMd: { minHeight: 46, paddingHorizontal: 18 },
  buttonSm: { minHeight: 36, paddingHorizontal: 14 },
  buttonSmText: { fontSize: 13 },
  buttonLink: { minHeight: 40, paddingHorizontal: 4 },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  iconSoft: { ...shadow.card },
  iconOutline: { borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.white },
  badge: {
    position: 'absolute',
    top: 5,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.canvas,
  },
  badgeText: { color: colors.white, fontSize: 9, fontFamily: 'Poppins-Bold' },
  dot: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.canvas },
  textLink: { paddingVertical: 12, alignSelf: 'center' },
  textLinkText: { ...type.smallStrong, color: colors.primary, fontSize: 14 },

  field: { marginBottom: 16 },
  fieldLabel: { ...type.label, marginBottom: 7 },
  inputWrap: { minHeight: 54, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  inputWrapMulti: { alignItems: 'flex-start', paddingTop: 4 },
  inputFocused: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primaryWash },
  inputError: { borderColor: colors.danger },
  inputDisabled: { backgroundColor: '#F4F2F5' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, minHeight: 52, color: colors.text, fontFamily: 'Poppins-Regular', fontSize: 15, paddingVertical: 0 },
  multiline: { minHeight: 120, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  passwordToggle: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  fieldError: { ...type.small, color: colors.danger, marginTop: 6 },
  fieldHint: { ...type.small, marginTop: 6 },

  search: { minHeight: 54, borderRadius: radius.pill, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 18, paddingRight: 6, ...shadow.card },
  searchPlaceholder: { ...type.body, flex: 1, color: colors.faint },
  searchInput: { flex: 1, minHeight: 52, color: colors.text, fontFamily: 'Poppins-Regular', fontSize: 15 },
  searchCamera: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },

  chipRow: { paddingHorizontal: space.screen, gap: 8, paddingVertical: 4 },
  chip: { minHeight: 40, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primaryLine },
  chipDark: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { ...type.smallStrong, color: colors.body },
  chipTextActive: { color: colors.primary },
  chipTextDark: { color: colors.white },
  chipCount: { ...type.caption, color: colors.muted },

  segmented: { flexDirection: 'row', backgroundColor: '#EEEAF1', borderRadius: radius.pill, padding: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segmentOn: { backgroundColor: colors.white, ...shadow.card },
  segmentText: { ...type.smallStrong, color: colors.muted },
  segmentTextOn: { color: colors.ink },

  option: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line, marginBottom: 10 },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primaryWash },
  optionIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  optionIconOn: { backgroundColor: colors.primary },

  qty: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F0F5', borderRadius: radius.pill, padding: 3 },
  qtyButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  qtyValue: { ...type.smallStrong, minWidth: 30, textAlign: 'center' },

  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: radius.md, padding: 14, marginBottom: 14 },
  noticeText: { ...type.small, flex: 1, lineHeight: 19 },

  empty: { paddingHorizontal: 32, paddingVertical: 40, alignItems: 'center' },
  emptyHalo: { width: 108, height: 108, borderRadius: 54, backgroundColor: colors.primaryWash, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  emptyBody: { marginTop: 8, color: colors.muted },
  emptyAction: { marginTop: 22, alignSelf: 'stretch' },
  loading: { padding: 36, alignItems: 'center', gap: 10 },
  skeleton: { backgroundColor: '#ECE6F0', borderRadius: radius.sm },
  skeletonImage: { aspectRatio: 0.8, borderRadius: radius.lg },
  skeletonLine: { height: 12, marginTop: 10, borderRadius: 6 },
  skeletonShort: { width: '55%' },
  skeletonRow: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 18 },
  skeletonAvatar: { width: 52, height: 52, borderRadius: 16 },

  toastWrap: { position: 'absolute', left: 16, right: 16, zIndex: 1000, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primaryDeep,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    maxWidth: 520,
    alignSelf: 'stretch',
    ...shadow.raised,
  },
  toastText: { ...type.smallStrong, color: colors.white, flex: 1 },
  toastAction: { ...type.smallStrong, color: colors.lilac },

  card: { borderRadius: radius.lg },
  cardPad: { padding: 18 },
  cardSurface: { backgroundColor: colors.white, ...shadow.card },
  cardSoft: { backgroundColor: colors.primaryWash, borderWidth: 1, borderColor: colors.primarySoft },
  cardDark: { backgroundColor: colors.primaryDark },
  cardOutline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },

  sectionHeader: { paddingHorizontal: space.screen, marginTop: 34, marginBottom: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 4 },
  sectionActionText: { ...type.smallStrong, color: colors.primary },

  listGroupWrap: { marginTop: 22 },
  listGroupTitle: { color: colors.muted, marginBottom: 10, marginLeft: 4 },
  listGroup: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  rowPressed: { backgroundColor: colors.primaryWash },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  rowIconSolid: { backgroundColor: colors.primary },
  rowIconPlain: { backgroundColor: 'transparent', width: 26 },
  rowIconDanger: { backgroundColor: colors.dangerBg },
  rowTitle: { ...type.bodyStrong },
  rowSubtitle: { ...type.small, marginTop: 1 },
  rowValue: { ...type.smallStrong, color: colors.muted },
  rowBadge: { minWidth: 24, height: 24, paddingHorizontal: 7, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  rowBadgeText: { color: colors.white, fontSize: 11, fontFamily: 'Poppins-SemiBold' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.lineStrong, marginVertical: 16 },

  avatar: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontFamily: 'Poppins-SemiBold' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  pillText: { fontSize: 11.5, fontFamily: 'Poppins-SemiBold' },

  progress: { backgroundColor: '#EDE6F1', overflow: 'hidden' },
  progressLight: { backgroundColor: 'rgba(255,255,255,0.22)' },
  progressFill: { height: '100%', backgroundColor: colors.primary },
  progressFillLight: { backgroundColor: colors.white },

  stat: { flex: 1, minWidth: '45%', gap: 4 },
  statBrand: { backgroundColor: colors.primary },
  statDark: { backgroundColor: colors.primaryDeep },
  statIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statIconDark: { backgroundColor: 'rgba(255,255,255,0.16)' },
  statLabel: { ...type.caption },
  statValue: { fontFamily: 'Poppins-SemiBold', fontSize: 24, lineHeight: 30, color: colors.ink },
  statCaption: { ...type.caption, color: colors.faint },

  steps: { flexDirection: 'row', gap: 8 },
  step: { flex: 1, gap: 8 },
  stepBar: { height: 4, borderRadius: 2, backgroundColor: colors.line },
  stepBarOn: { backgroundColor: colors.primary },
  stepText: { ...type.caption, color: colors.faint },
  stepTextOn: { color: colors.primary },

  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10 },
  kvLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  kvLabel: { ...type.body, color: colors.muted, flexShrink: 1 },
  kvValue: { ...type.bodyStrong, textAlign: 'right', flexShrink: 1 },
  kvStrong: { fontFamily: 'Poppins-SemiBold', color: colors.ink, fontSize: 17 },

  bottomBar: { paddingHorizontal: space.screen, paddingTop: 12, backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong, ...shadow.bar },

  sheetRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: { backgroundColor: colors.canvas, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '88%' },
  sheetHandle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 10 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.screen, paddingTop: 12, paddingBottom: 8 },
  sheetBody: { paddingHorizontal: space.screen },
  sheetFooter: { paddingHorizontal: space.screen, paddingTop: 12, gap: 10 },

  grid: { paddingHorizontal: space.screen, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 22 },
  gridItem: { width: '48%' },
  rail: { paddingHorizontal: space.screen, gap: 12 },
  gridCard: {},
  railCard: { width: 160 },
  cardImageWrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primaryWash },
  cardImage: { width: '100%', aspectRatio: 0.8 },
  cardHeart: { position: 'absolute', top: 8, right: 8 },
  cardTag: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    right: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.glassDark,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  cardTagText: { color: colors.white, fontSize: 10.5, fontFamily: 'Poppins-SemiBold', flexShrink: 1 },
  cardBody: { paddingTop: 10, paddingHorizontal: 2, gap: 3 },
  cardCharityRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardCharity: { ...type.caption, color: colors.primary, flex: 1 },
  cardName: { ...type.smallStrong, fontFamily: 'Poppins-Medium', minHeight: 36 },
  cardPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  cardPrice: { ...type.price },
  cardGive: { ...type.caption, color: colors.ok, flexShrink: 1 },

  splitTrack: { height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row', backgroundColor: colors.line, gap: 2 },
  splitTrackDark: { backgroundColor: 'rgba(255,255,255,0.18)' },
  splitLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  splitItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  splitDot: { width: 8, height: 8, borderRadius: 4 },
  splitText: { ...type.caption, color: colors.body },

  powered: { marginTop: 28, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  poweredMark: { width: 16, height: 16 },
  poweredText: { ...type.caption },
});

export const uiStyles = styles;
