import { supabase } from './supabase';
import {
  getCurrentUser,
  isUsernameAvailable,
  normalizeGender,
  normalizeUsername,
  type GenderOption
} from './auth';

export interface PublicProfile {
  id: string;
  username: string;
  full_name: string;
  birth_year: number | null;
  gender: GenderOption | null;
  bio: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrivateAccountInfo {
  id: string;
  email: string | null;
  created_at: string | null;
}

export interface ProfileUpdateInput {
  fullName: string;
  username: string;
  birthYear: number | null;
  gender: GenderOption | string | null;
  bio: string;
  avatarUrl?: string | null;
}

const PUBLIC_PROFILE_COLUMNS =
  'id, username, full_name, birth_year, gender, bio, avatar_url, created_at, updated_at';

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

export function validateProfileUpdate(
  input: ProfileUpdateInput
): string | null {
  const fullName = input.fullName?.trim() || '';
  const username = normalizeUsername(input.username || '');
  const bio = input.bio?.trim() || '';
  const currentYear = new Date().getFullYear();

  if (fullName.length < 2 || fullName.length > 80) {
    return 'Full name must be between 2 and 80 characters.';
  }

  if (!USERNAME_REGEX.test(username)) {
    return 'Username must be 3–24 characters using lowercase letters, numbers, or underscores.';
  }

  if (input.birthYear !== null && input.birthYear !== undefined) {
    if (
      !Number.isInteger(input.birthYear) ||
      input.birthYear < 1900 ||
      input.birthYear > currentYear
    ) {
      return `Birth year must be between 1900 and ${currentYear}.`;
    }
  }

  if (bio.length > 240) {
    return 'Bio cannot exceed 240 characters.';
  }

  if (input.avatarUrl) {
    const trimmedUrl = input.avatarUrl.trim();
    if (trimmedUrl.length > 500) {
      return 'Avatar URL is too long.';
    }
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return 'Avatar URL must use http or https.';
      }
    } catch {
      return 'Please provide a valid avatar URL.';
    }
  }

  return null;
}

export async function getPublicProfileById(
  userId: string
): Promise<PublicProfile | null> {
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data as PublicProfile | null) ?? null;
}

export async function getMyProfile(): Promise<PublicProfile | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  return getPublicProfileById(user.id);
}

export async function getMyAccountInfo(): Promise<PrivateAccountInfo | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  return {
    id: user.id,
    email: user.email ?? null,
    created_at: user.created_at ?? null
  };
}

export async function updateMyProfile(
  input: ProfileUpdateInput
): Promise<PublicProfile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Please sign in first.');
  }

  const validationError = validateProfileUpdate(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const normalizedUsername = normalizeUsername(input.username);
  const available = await isUsernameAvailable(normalizedUsername, user.id);

  if (!available) {
    throw new Error('This username is already taken. Please choose another.');
  }

  const payload = {
    full_name: input.fullName.trim(),
    username: normalizedUsername,
    birth_year: input.birthYear ?? null,
    gender: normalizeGender(input.gender),
    bio: input.bio?.trim() || '',
    avatar_url: input.avatarUrl ? input.avatarUrl.trim() : null
  };

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', user.id)
    .select(PUBLIC_PROFILE_COLUMNS)
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('This username is already taken. Please choose another.');
    }
    throw error;
  }

  return data as PublicProfile;
}
