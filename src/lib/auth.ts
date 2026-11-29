import type { Session, Subscription, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type GenderOption = 'male' | 'female' | 'other';

export interface SignupData {
  fullName: string;
  username: string;
  birthYear: number;
  gender?: GenderOption | string | null;
  email: string;
  password: string;
}

export interface AuthActionResult<T = unknown> {
  data: T;
  error: string | null;
}

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

export function normalizeGender(
  gender?: string | null
): GenderOption | null {
  if (!gender) return null;
  const cleaned = gender.trim().toLowerCase();
  if (cleaned === 'male' || cleaned === 'female' || cleaned === 'other') {
    return cleaned;
  }
  return null;
}

function validateSignupInput(data: SignupData): string | null {
  const fullName = data.fullName?.trim() || '';
  const username = normalizeUsername(data.username || '');
  const email = data.email?.trim().toLowerCase() || '';
  const password = data.password || '';
  const currentYear = new Date().getFullYear();

  if (fullName.length < 2 || fullName.length > 80) {
    return 'Full name must be between 2 and 80 characters.';
  }

  if (!USERNAME_REGEX.test(username)) {
    return 'Username must be 3–24 characters using lowercase letters, numbers, or underscores.';
  }

  if (
    !Number.isInteger(data.birthYear) ||
    data.birthYear < 1900 ||
    data.birthYear > currentYear
  ) {
    return `Birth year must be between 1900 and ${currentYear}.`;
  }

  if (!EMAIL_REGEX.test(email)) {
    return 'Please enter a valid email address.';
  }

  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }

  return null;
}

export async function isUsernameAvailable(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const normalized = normalizeUsername(username);
  if (!USERNAME_REGEX.test(normalized)) {
    return false;
  }

  let query = supabase
    .from('profiles')
    .select('id')
    .eq('username', normalized);

  if (excludeUserId) {
    query = query.neq('id', excludeUserId);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw error;
  }

  return !data;
}

export async function signUp(data: SignupData) {
  const validationError = validateSignupInput(data);
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanEmail = data.email.trim().toLowerCase();
  const cleanFullName = data.fullName.trim();
  const cleanUsername = normalizeUsername(data.username);
  const cleanGender = normalizeGender(data.gender);

  const available = await isUsernameAvailable(cleanUsername);
  if (!available) {
    throw new Error('This username is already taken. Please choose another.');
  }

  const { data: result, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: data.password,
    options: {
      data: {
        full_name: cleanFullName,
        username: cleanUsername,
        birth_year: data.birthYear,
        gender: cleanGender
      }
    }
  });

  if (error) {
    throw error;
  }

  return result;
}

export async function signIn(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  if (!password) {
    throw new Error('Please enter your password.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function resetPassword(
  email: string,
  redirectTo?: string
) {
  const cleanEmail = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const targetRedirect =
    redirectTo ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}/`
      : undefined);

  const { data, error } = await supabase.auth.resetPasswordForEmail(
    cleanEmail,
    targetRedirect ? { redirectTo: targetRedirect } : undefined
  );

  if (error) {
    throw error;
  }

  return data;
}

export async function updatePassword(newPassword: string): Promise<void> {
  if (!newPassword || newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (error) {
    throw error;
  }
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    if (error.message?.toLowerCase().includes('session')) {
      return null;
    }
    throw error;
  }

  return data.user ?? null;
}

export async function getCurrentSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  return data.session ?? null;
}

export function onAuthStateChange(
  callback: (event: string, session: Session | null) => void
): Subscription {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });

  return data.subscription;
}
