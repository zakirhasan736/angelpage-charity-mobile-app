import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius } from '../theme';

/** Six boxes for an email or authenticator code, backed by one hidden input. */
export function CodeInput({ value, onChange, length = 6, label = 'Verification code', autoFocus = true }: { value: string; onChange: (value: string) => void; length?: number; label?: string; autoFocus?: boolean }) {
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.slice(0, length).split('');
  return (
    <Pressable accessibilityRole="none" onPress={() => input.current?.focus()} style={styles.wrap}>
      <View style={styles.row}>
        {Array.from({ length }).map((_, index) => {
          const active = focused && index === Math.min(digits.length, length - 1);
          return (
            <View key={index} style={[styles.box, digits[index] ? styles.boxFilled : null, active && styles.boxActive]}>
              <Text style={styles.digit}>{digits[index] || ''}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        accessibilityLabel={label}
        value={value}
        onChangeText={text => onChange(text.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        maxLength={length}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: { flex: 1, height: 58, maxWidth: 54, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  boxFilled: { borderColor: colors.primaryLine, backgroundColor: colors.primaryWash },
  boxActive: { borderColor: colors.primary },
  digit: { fontFamily: fonts.semibold, fontSize: 22, color: colors.ink },
  hidden: { position: 'absolute', opacity: 0.01, width: 1, height: 1 },
});
