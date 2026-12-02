import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setApiTokens } from './api';
import type { SessionUser } from '../types';

const KEY = 'angelpage.session';

type Account = {
  _id?: string;
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  role?: string;
  charityId?: string;
  permissions?: string[];
  profileImage?: string;
};

export function toSession(
  user: Account,
  token: string,
  refreshToken: string,
  charityId?: string,
): SessionUser {
  return {
    id: String(user._id || user.id || ''),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    name: user.name,
    role: user.role || 'USER',
    charityId: charityId || user.charityId,
    permissions: user.permissions || [],
    profileImage: user.profileImage,
    token,
    refreshToken,
  };
}

export async function loadSession() {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  const session = JSON.parse(raw) as SessionUser;
  setApiTokens(session.token, session.refreshToken);
  return session;
}

export async function saveSession(session: SessionUser | null) {
  if (!session) {
    setApiTokens('', '');
    await AsyncStorage.removeItem(KEY);
    return;
  }
  setApiTokens(session.token, session.refreshToken);
  await AsyncStorage.setItem(KEY, JSON.stringify(session));
}

export async function login(email: string, password: string, role: string) {
  const { data } = await api.post('/auth/login', { email, password, role });
  return data as {
    mfaRequired?: boolean;
    mfaToken?: string;
    method?: string;
    emailHint?: string;
    message?: string;
    token?: string;
    refreshToken?: string;
    user?: Account;
  };
}

export async function verifyMfa(mfaToken: string, code: string, method?: string) {
  const { data } = await api.post('/auth/mfa/verify', { mfaToken, code, method });
  return data as { token: string; refreshToken: string; user: Account; message?: string };
}

export async function registerAccount(body: Record<string, string>) {
  const { data } = await api.post('/auth/register', body);
  return data as { message?: string; token?: string; user?: Account };
}

export async function verifyEmail(email: string, verificationCode: string, role?: string) {
  const { data } = await api.post('/auth/verify-email', { email, verificationCode, ...(role ? { role } : {}) });
  return data as { message?: string };
}

export async function resendVerification(email: string) {
  const { data } = await api.post('/auth/resend-verify-email', { email });
  return data as { message?: string };
}

export async function requestPasswordReset(email: string, role: string) {
  const { data } = await api.post('/auth/request-password-reset', { email, role });
  return data as { message?: string };
}

export async function resetPassword(token: string, newPassword: string) {
  const { data } = await api.post('/auth/reset-password', { token, newPassword });
  return data as { message?: string };
}

export async function deleteAccount() {
  const { data } = await api.delete('/auth/delete-account');
  return data as { message?: string };
}

export async function resendMfa(mfaToken: string) {
  const { data } = await api.post('/auth/mfa/resend', { mfaToken });
  return data as { message?: string };
}
