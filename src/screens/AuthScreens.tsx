import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Chip, Field, Notice, PoweredBy, Screen, Segmented, TextLink, Txt, useNav } from '../components/ui';
import { CodeInput } from '../components/CodeInput';
import { colors, radius, space } from '../theme';
import { SITE } from '../lib/images';
import { COUNTRIES } from '../content/site';
import { login, registerAccount, requestPasswordReset, resendMfa, resendVerification, resetPassword, saveSession, toSession, verifyEmail, verifyMfa } from '../services/auth';
import { claimGuestOrders } from '../services/commerce';
import { errorMessage } from '../services/api';
import { setUser, useAppDispatch } from '../store';
import type { RootStackParamList } from '../navigation/types';

type Role = 'USER' | 'CHARITY' | 'ADMIN';
type Intent = 'sell' | 'story' | undefined;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthFrame({ eyebrow, title, subtitle, icon, children }: { eyebrow?: string; title: string; subtitle?: string; icon?: string; children: React.ReactNode }) {
  return (
    <Screen title="" background={colors.white}>
      <View style={styles.pad}>
        {icon ? (
          <View style={styles.iconHalo}>
            <Icon name={icon} size={32} color={colors.primary} />
          </View>
        ) : (
          <View style={styles.heroWrap}>
            <Image source={{ uri: SITE.authHero }} style={styles.hero} />
            <View style={styles.heroBadge}>
              <Image source={require('../../assets/brand/favicon.png')} style={styles.heroMark} />
            </View>
          </View>
        )}
        {eyebrow ? <Txt variant="eyebrow">{eyebrow}</Txt> : null}
        <Txt variant="display" style={styles.title}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="body" style={styles.subtitle}>
            {subtitle}
          </Txt>
        ) : null}
        {children}
        <PoweredBy />
      </View>
    </Screen>
  );
}

/** Store the session, pick up guest orders, and continue where the person was going. */
function useFinish() {
  const dispatch = useAppDispatch();
  const navigation = useNav();
  return async (result: { token?: string; refreshToken?: string; user?: any }, intent: Intent) => {
    if (!result.token || !result.refreshToken || !result.user) throw new Error('Sign-in failed');
    const session = toSession(result.user, result.token, result.refreshToken, result.user.charityId);
    await saveSession(session);
    dispatch(setUser(session));
    claimGuestOrders().catch(() => undefined);
    if (intent === 'sell') navigation.navigate('Sell');
    else if (intent === 'story') navigation.navigate('ReelComposer');
    else navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };
}

export function LoginScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Login'>) {
  const finish = useFinish();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('USER');
  const [adminMode, setAdminMode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const intent = route.params?.intent;

  const submit = async () => {
    if (!EMAIL.test(email.trim()) || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await login(email.trim(), password, adminMode ? 'ADMIN' : role);
      if (result.mfaRequired && result.mfaToken) {
        navigation.navigate('Mfa', { mfaToken: result.mfaToken, method: result.method, emailHint: result.emailHint, intent });
        return;
      }
      if (!result.token) throw new Error(result.message || 'Sign-in failed');
      await finish(result, intent);
    } catch (reason) {
      setError(errorMessage(reason, 'Sign-in failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      eyebrow={intent === 'sell' ? 'Sign in to sell' : intent === 'story' ? 'Sign in to share' : 'Welcome back'}
      title={adminMode ? 'Admin sign in' : 'Sign in'}
      subtitle="Use the same account as the Angelpage website."
    >
      {!adminMode ? (
        <Segmented
          value={role}
          onChange={value => setRole(value as Role)}
          options={[
            { id: 'USER', label: 'Shopper & seller' },
            { id: 'CHARITY', label: 'Charity' },
          ]}
          style={styles.segment}
        />
      ) : null}
      {error ? <Notice text={error} /> : null}
      <Field label="Email" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
      <Field label="Password" icon="lock-outline" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
      <TextLink label="Forgot password?" align="left" onPress={() => navigation.navigate('ResetPassword')} />
      <Button label="Sign in" onPress={submit} loading={busy} style={styles.cta} />
      <View style={styles.dividerRow}>
        <View style={styles.rule} />
        <Txt variant="caption">New to Angelpage?</Txt>
        <View style={styles.rule} />
      </View>
      <Button label="Create an account" tone="ghost" onPress={() => navigation.navigate('Register', route.params)} />
      <TextLink label={adminMode ? 'Back to member sign in' : 'Staff? Admin sign in'} onPress={() => setAdminMode(!adminMode)} />
    </AuthFrame>
  );
}

const BENEFITS = [
  { icon: 'camera-outline', text: 'List an item in under a minute' },
  { icon: 'hand-heart-outline', text: 'Choose the cause your sale supports' },
  { icon: 'heart-outline', text: 'Save finds and charities on every device' },
];

export function RegisterScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Register'>) {
  const [role, setRole] = useState<'USER' | 'CHARITY'>('USER');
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
    if (!firstName.trim() || !lastName.trim() || !EMAIL.test(email.trim()) || password.length < 8) {
      setError('Enter your name, a valid email and a password of at least 8 characters.');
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
        ...(role === 'CHARITY' ? { charityName: charityName.trim(), charityNumber: charityNumber.trim() } : {}),
      });
      navigation.navigate('VerifyEmail', { email: email.trim(), role, intent: route.params?.intent });
    } catch (reason) {
      setError(errorMessage(reason, 'The account could not be created.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame eyebrow="Join Angelpage" title="Create your account" subtitle="Shop, sell and give, all in one place.">
      <View style={styles.benefits}>
        {BENEFITS.map(item => (
          <View key={item.icon} style={styles.benefit}>
            <Icon name={item.icon} size={18} color={colors.primary} />
            <Txt variant="small" style={styles.flex}>
              {item.text}
            </Txt>
          </View>
        ))}
      </View>
      <Segmented
        value={role}
        onChange={value => setRole(value as 'USER' | 'CHARITY')}
        options={[
          { id: 'USER', label: 'Shopper & seller' },
          { id: 'CHARITY', label: 'Charity' },
        ]}
        style={styles.segment}
      />
      {error ? <Notice text={error} /> : null}
      <View style={styles.twoCol}>
        <View style={styles.flex}>
          <Field label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" textContentType="givenName" />
        </View>
        <View style={styles.flex}>
          <Field label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" textContentType="familyName" />
        </View>
      </View>
      {role === 'CHARITY' ? (
        <>
          <Field label="Charity name" icon="hand-heart-outline" value={charityName} onChangeText={setCharityName} />
          <Field label="Registration number" icon="card-account-details-outline" value={charityNumber} onChangeText={setCharityNumber} hint="We check this before your storefront goes live." />
        </>
      ) : null}
      <Field label="Email" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Field label="Password" icon="lock-outline" value={password} onChangeText={setPassword} secureTextEntry hint="At least 8 characters." autoComplete="password-new" textContentType="newPassword" />
      <Txt variant="label">Country</Txt>
      <View style={styles.chips}>
        {COUNTRIES.map(item => (
          <Chip key={item} label={item} active={country === item} onPress={() => setCountry(item)} />
        ))}
      </View>
      <Button label="Create account" onPress={submit} loading={busy} style={styles.cta} />
      <Txt variant="caption" center style={styles.legal}>
        By continuing you agree to the Terms and Privacy Policy.
      </Txt>
      <View style={styles.legalLinks}>
        <TextLink label="Terms" onPress={() => navigation.navigate('Legal', { kind: 'terms' })} />
        <TextLink label="Privacy" onPress={() => navigation.navigate('Legal', { kind: 'privacy' })} />
      </View>
      <TextLink label="Already have an account? Sign in" onPress={() => navigation.navigate('Login', route.params)} />
    </AuthFrame>
  );
}

export function VerifyEmailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'VerifyEmail'>) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);

  const submit = async () => {
    if (code.trim().length < 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await verifyEmail(route.params.email, code.trim(), route.params.role);
      setMessage(result.message || 'Email verified. You can sign in.');
      setVerified(true);
    } catch (reason) {
      setError(errorMessage(reason, 'That code was not accepted.'));
    } finally {
      setBusy(false);
    }
  };

  if (verified)
    return (
      <AuthFrame icon="check-decagram" title="You're verified" subtitle={message}>
        <Button label="Sign in" onPress={() => navigation.navigate('Login', { intent: route.params.intent })} style={styles.cta} />
      </AuthFrame>
    );

  return (
    <AuthFrame icon="email-fast-outline" title="Check your email" subtitle={`Enter the 6-digit code we sent to ${route.params.email}.`}>
      {error ? <Notice text={error} /> : null}
      {message ? <Notice text={message} tone="ok" /> : null}
      <CodeInput value={code} onChange={setCode} />
      <Button label="Verify email" onPress={submit} loading={busy} disabled={code.length < 6} style={styles.cta} />
      <TextLink
        label="Didn't get it? Resend code"
        onPress={() =>
          resendVerification(route.params.email)
            .then(result => setMessage(result.message || 'Code sent.'))
            .catch(reason => setError(errorMessage(reason, 'Could not resend.')))
        }
      />
      <TextLink label="Back to sign in" onPress={() => navigation.navigate('Login', { intent: route.params.intent })} />
    </AuthFrame>
  );
}

export function MfaScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Mfa'>) {
  const finish = useFinish();
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const email = route.params.method === 'email';

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await verifyMfa(route.params.mfaToken, code.trim(), recovery ? 'recovery' : route.params.method);
      await finish(result, route.params.intent);
    } catch (reason) {
      setError(errorMessage(reason, 'That code was not accepted.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      icon={recovery ? 'key-variant' : email ? 'email-lock-outline' : 'cellphone-key'}
      title="Two-step sign-in"
      subtitle={recovery ? 'Enter one of the recovery codes you saved.' : route.params.emailHint ? `Enter the code sent to ${route.params.emailHint}.` : 'Enter the 6-digit code from your authenticator app.'}
    >
      {error ? <Notice text={error} /> : null}
      {note ? <Notice text={note} tone="ok" /> : null}
      {recovery ? <Field label="Recovery code" icon="key-outline" value={code} onChangeText={setCode} autoCapitalize="characters" /> : <CodeInput value={code} onChange={setCode} />}
      <Button label="Continue" onPress={submit} loading={busy} disabled={!code.trim()} style={styles.cta} />
      {email && !recovery ? (
        <TextLink
          label="Resend code"
          onPress={() =>
            resendMfa(route.params.mfaToken)
              .then(result => setNote(result.message || 'A new code is on its way.'))
              .catch(reason => setError(errorMessage(reason, 'Could not resend the code.')))
          }
        />
      ) : null}
      <TextLink
        label={recovery ? 'Use a verification code' : 'Use a recovery code'}
        onPress={() => {
          setRecovery(!recovery);
          setCode('');
        }}
      />
    </AuthFrame>
  );
}

export function ResetPasswordScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'ResetPassword'>) {
  const [mode, setMode] = useState<'request' | 'sent' | 'set' | 'done'>(route.params?.token ? 'set' : 'request');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'USER' | 'CHARITY'>('USER');
  const [token, setToken] = useState(route.params?.token || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const request = async () => {
    if (!EMAIL.test(email.trim())) {
      setError('Enter the email on your account.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await requestPasswordReset(email.trim(), role);
      setMode('sent');
    } catch (reason) {
      setError(errorMessage(reason, 'Could not send the reset email.'));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!token.trim() || password.length < 8) {
      setError('Add the reset code and a password of at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await resetPassword(token.trim(), password);
      setMode('done');
    } catch (reason) {
      setError(errorMessage(reason, 'Could not reset the password.'));
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'sent')
    return (
      <AuthFrame icon="email-check-outline" title="Check your inbox" subtitle={`If an account exists for ${email.trim()}, a reset link is on its way. Open it on this phone, or paste the code below.`}>
        <Button label="I have a reset code" onPress={() => setMode('set')} style={styles.cta} />
        <TextLink label="Send it again" onPress={request} />
      </AuthFrame>
    );
  if (mode === 'done')
    return (
      <AuthFrame icon="lock-check-outline" title="Password updated" subtitle="Sign in with your new password.">
        <Button label="Sign in" onPress={() => navigation.navigate('Login')} style={styles.cta} />
      </AuthFrame>
    );
  if (mode === 'set')
    return (
      <AuthFrame icon="lock-reset" title="Choose a new password">
        {error ? <Notice text={error} /> : null}
        {!route.params?.token ? <Field label="Reset code from the email" icon="key-outline" value={token} onChangeText={setToken} autoCapitalize="none" /> : null}
        <Field label="New password" icon="lock-outline" value={password} onChangeText={setPassword} secureTextEntry hint="At least 8 characters." textContentType="newPassword" />
        <Field label="Confirm password" icon="lock-outline" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" />
        <Button label="Save new password" onPress={save} loading={busy} style={styles.cta} />
      </AuthFrame>
    );
  return (
    <AuthFrame icon="lock-question" title="Forgot your password?" subtitle="We'll email you a link to set a new one.">
      <Segmented
        value={role}
        onChange={value => setRole(value as 'USER' | 'CHARITY')}
        options={[
          { id: 'USER', label: 'Shopper & seller' },
          { id: 'CHARITY', label: 'Charity' },
        ]}
        style={styles.segment}
      />
      {error ? <Notice text={error} /> : null}
      <Field label="Email" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" onSubmitEditing={request} />
      <Button label="Email me a reset link" onPress={request} loading={busy} style={styles.cta} />
      <TextLink label="Back to sign in" onPress={() => navigation.navigate('Login')} />
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen, paddingTop: 4 },
  heroWrap: { marginBottom: 24 },
  hero: { width: '100%', height: 170, borderRadius: radius.xl, backgroundColor: colors.primarySoft },
  heroBadge: { position: 'absolute', left: 18, bottom: -22, width: 56, height: 56, borderRadius: 18, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white },
  heroMark: { width: 36, height: 36 },
  iconHalo: { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 12, marginBottom: 20 },
  title: { marginTop: 10 },
  subtitle: { marginTop: 8, marginBottom: 20, color: colors.muted },
  segment: { marginBottom: 20 },
  cta: { marginTop: 8 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.lineStrong },
  benefits: { gap: 10, padding: 16, borderRadius: radius.lg, backgroundColor: colors.primaryWash, marginBottom: 20 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  twoCol: { flexDirection: 'row', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 20 },
  legal: { marginTop: 14 },
  legalLinks: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
});
