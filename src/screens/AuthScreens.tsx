import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, Image } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Field, Notice, PoweredBy, Screen } from '../components/ui';
import { colors, space } from '../theme';
import { SITE } from '../lib/images';
import { COUNTRIES } from '../content/site';
import {
  login,
  registerAccount,
  requestPasswordReset,
  resetPassword,
  resendVerification,
  toSession,
  verifyEmail,
  verifyMfa,
} from '../services/auth';
import { saveSession } from '../services/auth';
import { errorMessage } from '../services/api';
import { setUser, useAppDispatch } from '../store';
import type { RootStackParamList } from '../navigation/types';

const ROLES = [
  { id: 'USER', label: 'Shopper / seller' },
  { id: 'CHARITY', label: 'Charity' },
];

function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <Screen>
      <View style={styles.pad}>
        <Image
          source={require('../../assets/brand/angelpage-logo.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Angelpage"
        />
        <Image source={{ uri: SITE.authHero }} style={styles.hero} />
        {children}
        <PoweredBy />
      </View>
    </Screen>
  );
}

export function LoginScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Login'>) {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('USER');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await login(email.trim(), password, role);
      if (result.mfaRequired && result.mfaToken) {
        navigation.navigate('Mfa', {
          mfaToken: result.mfaToken,
          method: result.method,
          emailHint: result.emailHint,
          intent: route.params?.intent,
        });
        return;
      }
      if (!result.token || !result.refreshToken || !result.user)
        throw new Error(result.message || 'Sign-in failed');
      const session = toSession(
        result.user,
        result.token,
        result.refreshToken,
        result.user.charityId,
      );
      await saveSession(session);
      dispatch(setUser(session));
      navigation.navigate(route.params?.intent === 'sell' ? 'Sell' : route.params?.intent === 'story' ? 'ReelComposer' : 'Home');
    } catch (reason) {
      setError(errorMessage(reason, 'Sign-in failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <Text style={styles.title}>Sign in</Text>
      <Text style={styles.sub}>
        Use the same account as the Angelpage website.
      </Text>
      {error ? <Notice text={error} /> : null}
      <View style={styles.roles}>
        {[...ROLES, { id: 'ADMIN', label: 'Admin' }].map(item => (
          <Pressable
            key={item.id}
            onPress={() => setRole(item.id)}
            style={[styles.role, role === item.id && styles.roleOn]}
          >
            <Text
              style={role === item.id ? styles.roleTextOn : styles.roleText}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <Button label="Sign in" onPress={submit} loading={busy} />
      <Pressable onPress={() => navigation.navigate('ResetPassword')}>
        <Text style={styles.link}>Forgot password</Text>
      </Pressable>
      <Pressable onPress={() => navigation.navigate('Register', route.params)}>
        <Text style={styles.link}>Create an account</Text>
      </Pressable>
    </AuthFrame>
  );
}

export function RegisterScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Register'>) {
  const [role, setRole] = useState(
    route.params?.intent === 'sell' ? 'USER' : 'USER',
  );
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('United States');
  const [charityName, setCharityName] = useState('');
  const [charityNumber, setCharityNumber] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      password.length < 8
    ) {
      setError(
        'Enter your name, a valid email and a password of at least 8 characters.',
      );
      return;
    }
    if (role === 'CHARITY' && (!charityName.trim() || !charityNumber.trim())) {
      setError('Add your charity name and registration number.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await registerAccount({
        role,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        country,
        ...(role === 'CHARITY'
          ? {
              charityName: charityName.trim(),
              charityNumber: charityNumber.trim(),
            }
          : {}),
      });
      navigation.navigate('VerifyEmail', {
        email: email.trim(),
        role,
        intent: route.params?.intent,
      });
    } catch (reason) {
      setError(errorMessage(reason, 'The account could not be created.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <Text style={styles.title}>
        {route.params?.intent === 'sell' ? 'Start selling' : 'Join Angelpage'}
      </Text>
      {error ? <Notice text={error} /> : null}
      <View style={styles.roles}>
        {ROLES.map(item => (
          <Pressable
            key={item.id}
            onPress={() => setRole(item.id)}
            style={[styles.role, role === item.id && styles.roleOn]}
          >
            <Text
              style={role === item.id ? styles.roleTextOn : styles.roleText}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Field label="First name" value={firstName} onChangeText={setFirstName} />
      <Field label="Last name" value={lastName} onChangeText={setLastName} />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {role === 'CHARITY' ? (
        <>
          <Field
            label="Charity name"
            value={charityName}
            onChangeText={setCharityName}
          />
          <Field
            label="Charity number"
            value={charityNumber}
            onChangeText={setCharityNumber}
          />
        </>
      ) : null}
      <Text style={styles.sub}>Country</Text>
      {COUNTRIES.map(item => (
        <Pressable
          key={item}
          onPress={() => setCountry(item)}
          style={[styles.role, country === item && styles.roleOn]}
        >
          <Text style={country === item ? styles.roleTextOn : styles.roleText}>
            {item}
          </Text>
        </Pressable>
      ))}
      <Button label="Create account" onPress={submit} loading={busy} />
      <Pressable onPress={() => navigation.navigate('Login', route.params)}>
        <Text style={styles.link}>I already have an account</Text>
      </Pressable>
    </AuthFrame>
  );
}

export function VerifyEmailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'VerifyEmail'>) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await verifyEmail(
        route.params.email,
        code.trim(),
        route.params.role,
      );
      setMessage(result.message || 'Email verified. You can sign in.');
    } catch (reason) {
      setError(errorMessage(reason, 'That code was not accepted.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <Text style={styles.title}>Verify email</Text>
      <Text style={styles.sub}>
        Enter the 6-digit code sent to {route.params.email}.
      </Text>
      {error ? <Notice text={error} /> : null}
      {message ? <Notice text={message} tone="ok" /> : null}
      <Field
        label="Code"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
      />
      <Button label="Verify" onPress={submit} loading={busy} />
      <Pressable
        onPress={() =>
          resendVerification(route.params.email)
            .then(result => setMessage(result.message || 'Code sent.'))
            .catch(reason =>
              setError(errorMessage(reason, 'Could not resend.')),
            )
        }
      >
        <Text style={styles.link}>Resend code</Text>
      </Pressable>
      <Pressable
        onPress={() =>
          navigation.navigate('Login', { intent: route.params.intent })
        }
      >
        <Text style={styles.link}>Sign in</Text>
      </Pressable>
    </AuthFrame>
  );
}

export function MfaScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Mfa'>) {
  const dispatch = useAppDispatch();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await verifyMfa(
        route.params.mfaToken,
        code.trim(),
        route.params.method,
      );
      const session = toSession(
        result.user,
        result.token,
        result.refreshToken,
        result.user.charityId,
      );
      await saveSession(session);
      dispatch(setUser(session));
      navigation.navigate(route.params.intent === 'sell' ? 'Sell' : route.params.intent === 'story' ? 'ReelComposer' : 'Home');
    } catch (reason) {
      setError(errorMessage(reason, 'That code was not accepted.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <Text style={styles.title}>Two-step sign-in</Text>
      <Text style={styles.sub}>
        {route.params.emailHint
          ? `Code sent to ${route.params.emailHint}.`
          : 'Enter the 6-digit code from your authenticator app.'}
      </Text>
      {error ? <Notice text={error} /> : null}
      <Field
        label="Code"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
      />
      <Button label="Continue" onPress={submit} loading={busy} />
    </AuthFrame>
  );
}

export function ResetPasswordScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'ResetPassword'>) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('USER');
  const [token, setToken] = useState(route.params?.token || '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  return (
    <AuthFrame>
      <Text style={styles.title}>Reset password</Text>
      {error ? <Notice text={error} /> : null}
      {message ? <Notice text={message} tone="ok" /> : null}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <View style={styles.roles}>
        {ROLES.map(item => (
          <Pressable
            key={item.id}
            onPress={() => setRole(item.id)}
            style={[styles.role, role === item.id && styles.roleOn]}
          >
            <Text
              style={role === item.id ? styles.roleTextOn : styles.roleText}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Button
        label="Email me a reset link"
        onPress={async () => {
          try {
            const result = await requestPasswordReset(email.trim(), role);
            setMessage(
              result.message ||
                'If that account exists, a reset email is on the way.',
            );
            setError('');
          } catch (reason) {
            setError(errorMessage(reason, 'Could not send the reset email.'));
          }
        }}
      />
      <Field
        label="Reset token from the email"
        value={token}
        onChangeText={setToken}
      />
      <Field
        label="New password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <Button
        label="Save new password"
        tone="dark"
        onPress={async () => {
          try {
            const result = await resetPassword(token.trim(), password);
            setMessage(result.message || 'Password updated.');
            navigation.navigate('Login');
          } catch (reason) {
            setError(errorMessage(reason, 'The password was not reset.'));
          }
        }}
      />
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.screen },
  logo: { width: 148, height: 48, marginBottom: 12 },
  hero: { width: '100%', height: 96, borderRadius: 20, marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  sub: { color: colors.muted, marginTop: 6, marginBottom: 14, lineHeight: 20 },
  roles: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  role: {
    flex: 1,
    minHeight: 48,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    marginBottom: 8,
  },
  roleOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  roleText: { color: colors.body, fontWeight: '600' },
  roleTextOn: { color: colors.primary, fontWeight: '700' },
  link: { marginTop: 14, color: colors.primary, fontWeight: '700' },
});
