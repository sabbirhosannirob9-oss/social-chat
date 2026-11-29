import { supabase } from './supabase';
import { getCurrentUser, type GenderOption } from './auth';
import type { PublicProfile } from './profile';
import type { PresenceStatus } from './presence';

export type GenderFilterOption = 'all' | 'male' | 'female' | 'other' | 'opposite';

export interface DiscoverableUser extends PublicProfile {
  presence_status: PresenceStatus;
  online_at: string | null;
}

export interface DiscoveryQueryOptions {
  onlineUserIds: string[];
  presenceMetaByUser?: Record<
    string,
    { user_id: string; status: PresenceStatus; online_at: string }
  >;
  search?: string;
  genderFilter?: GenderFilterOption;
  currentUserGender?: GenderOption | null;
  limit?: number;
}

const PUBLIC_PROFILE_COLUMNS =
  'id, username, full_name, birth_year, gender, bio, avatar_url, created_at, updated_at';

function resolveOppositeGender(
  currentGender?: GenderOption | null
): GenderOption[] | null {
  if (currentGender === 'male') return ['female'];
  if (currentGender === 'female') return ['male'];
  return null;
}

export async function getBlockedUserIdsForCurrentUser(): Promise<Set<string>> {
  const user = await getCurrentUser();
  if (!user) return new Set();

  const { data, error } = await supabase
    .from('blocked_users')
    .select('blocker_id, blocked_id')
    .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);

  if (error) {
    throw error;
  }

  const blockedIds = new Set<string>();
  for (const row of data || []) {
    if (row.blocker_id === user.id && row.blocked_id) {
      blockedIds.add(row.blocked_id);
    }
    if (row.blocked_id === user.id && row.blocker_id) {
      blockedIds.add(row.blocker_id);
    }
  }

  return blockedIds;
}

export async function fetchOnlineDiscoverableUsers(
  options: DiscoveryQueryOptions
): Promise<DiscoverableUser[]> {
  const {
    onlineUserIds,
    presenceMetaByUser = {},
    search = '',
    genderFilter = 'all',
    currentUserGender = null,
    limit = 60
  } = options;

  const currentUser = await getCurrentUser();
  const currentUserId = currentUser?.id ?? null;

  const candidateIds = Array.from(new Set(onlineUserIds)).filter(
    (id) => Boolean(id) && id !== currentUserId
  );

  if (candidateIds.length === 0) {
    return [];
  }

  const blockedIds = currentUserId
    ? await getBlockedUserIdsForCurrentUser()
    : new Set<string>();

  const allowedIds = candidateIds.filter((id) => !blockedIds.has(id));
  if (allowedIds.length === 0) {
    return [];
  }

  let query = supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_COLUMNS)
    .in('id', allowedIds.slice(0, Math.max(limit * 2, 60)));

  if (genderFilter === 'male' || genderFilter === 'female' || genderFilter === 'other') {
    query = query.eq('gender', genderFilter);
  } else if (genderFilter === 'opposite') {
    const oppositeTargets = resolveOppositeGender(currentUserGender);
    if (oppositeTargets && oppositeTargets.length > 0) {
      query = query.in('gender', oppositeTargets);
    }
  }

  const { data, error } = await query.limit(limit);

  if (error) {
    throw error;
  }

  const normalizedSearch = search.trim().toLowerCase();

  const users: DiscoverableUser[] = ((data as PublicProfile[]) || [])
    .filter((profile) => {
      if (!normalizedSearch) return true;
      const nameMatch = profile.full_name?.toLowerCase().includes(normalizedSearch);
      const userMatch = profile.username?.toLowerCase().includes(normalizedSearch);
      const bioMatch = profile.bio?.toLowerCase().includes(normalizedSearch);
      return Boolean(nameMatch || userMatch || bioMatch);
    })
    .map((profile) => {
      const presence = presenceMetaByUser[profile.id];
      return {
        ...profile,
        presence_status: presence?.status || 'online',
        online_at: presence?.online_at || null
      };
    });

  users.sort((a, b) => {
    const timeA = a.online_at ? new Date(a.online_at).getTime() : 0;
    const timeB = b.online_at ? new Date(b.online_at).getTime() : 0;
    return timeB - timeA;
  });

  return users;
}
