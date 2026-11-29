import { getCurrentUser, type GenderOption } from './auth';
import type { PublicProfile } from './profile';
import type { PresenceStatus } from './presence';
import {
  getBlockedUserIdsForCurrentUser,
  type GenderFilterOption
} from './discovery';

export interface MatchCandidate extends PublicProfile {
  presence_status: PresenceStatus;
  online_at: string | null;
}

export interface FindRandomMatchOptions {
  onlineUserIds: string[];
  presenceMetaByUser?: Record<
    string,
    { user_id: string; status: PresenceStatus; online_at: string }
  >;
  genderFilter?: GenderFilterOption;
  currentUserGender?: GenderOption | null;
  excludeUserIds?: string[];
  signal?: AbortSignal;
}

export interface MatchResult {
  match: MatchCandidate | null;
  reason: 'matched' | 'no_online_users' | 'no_matching_filter' | 'cancelled';
}

const PUBLIC_PROFILE_COLUMNS =
  'id, username, full_name, birth_year, gender, bio, avatar_url, created_at, updated_at';

const RECENT_MATCH_STORAGE_KEY = 'connect_recent_matches_v1';
const MAX_RECENT_MATCHES = 15;

function resolveOppositeGenders(
  currentGender?: GenderOption | null
): GenderOption[] | null {
  if (currentGender === 'male') return ['female'];
  if (currentGender === 'female') return ['male'];
  return null;
}

export function getRecentMatchedUserIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(RECENT_MATCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function recordMatchedUserId(userId: string): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const current = getRecentMatchedUserIds().filter((id) => id !== userId);
    current.unshift(userId);
    window.sessionStorage.setItem(
      RECENT_MATCH_STORAGE_KEY,
      JSON.stringify(current.slice(0, MAX_RECENT_MATCHES))
    );
  } catch {
    // Ignore storage quota or private mode issues
  }
}

export function clearRecentMatchedUsers(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(RECENT_MATCH_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function findRandomMatch(
  options: FindRandomMatchOptions
): Promise<MatchResult> {
  const {
    onlineUserIds,
    presenceMetaByUser = {},
    genderFilter = 'all',
    currentUserGender = null,
    excludeUserIds = [],
    signal
  } = options;

  if (signal?.aborted) {
    return { match: null, reason: 'cancelled' };
  }

  const currentUser = await getCurrentUser();
  const currentUserId = currentUser?.id ?? null;

  const recentIds = getRecentMatchedUserIds();
  const excludedSet = new Set<string>([
    ...excludeUserIds,
    ...recentIds,
    ...(currentUserId ? [currentUserId] : [])
  ]);

  const baseOnlineIds = Array.from(new Set(onlineUserIds)).filter(
    (id) => Boolean(id) && id !== currentUserId
  );

  if (baseOnlineIds.length === 0) {
    return { match: null, reason: 'no_online_users' };
  }

  const blockedIds = currentUserId
    ? await getBlockedUserIdsForCurrentUser()
    : new Set<string>();

  if (signal?.aborted) {
    return { match: null, reason: 'cancelled' };
  }

  const eligibleIds = baseOnlineIds.filter(
    (id) => !blockedIds.has(id) && !excludedSet.has(id)
  );

  // If all eligible online users were already in recent/excluded list, allow fallback excluding only self & blocked
  const candidatePoolIds =
    eligibleIds.length > 0
      ? eligibleIds
      : baseOnlineIds.filter((id) => !blockedIds.has(id));

  if (candidatePoolIds.length === 0) {
    return { match: null, reason: 'no_online_users' };
  }

  let query = supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_COLUMNS)
    .in('id', candidatePoolIds);

  if (
    genderFilter === 'male' ||
    genderFilter === 'female' ||
    genderFilter === 'other'
  ) {
    query = query.eq('gender', genderFilter);
  } else if (genderFilter === 'opposite') {
    const oppositeTargets = resolveOppositeGenders(currentUserGender);
    if (oppositeTargets && oppositeTargets.length > 0) {
      query = query.in('gender', oppositeTargets);
    }
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  if (signal?.aborted) {
    return { match: null, reason: 'cancelled' };
  }

  const profiles = (data as PublicProfile[]) || [];
  if (profiles.length === 0) {
    return { match: null, reason: 'no_matching_filter' };
  }

  const randomIndex = Math.floor(Math.random() * profiles.length);
  const chosen = profiles[randomIndex];
  const presence = presenceMetaByUser[chosen.id];

  recordMatchedUserId(chosen.id);

  return {
    match: {
      ...chosen,
      presence_status: presence?.status || 'online',
      online_at: presence?.online_at || null
    },
    reason: 'matched'
  };
}
