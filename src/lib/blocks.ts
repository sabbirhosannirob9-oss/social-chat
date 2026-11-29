import { supabase } from './supabase';

export interface BlockedUser {
  blocked_id: string;
  created_at: string;
}

async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error('Please sign in first.');
  }

  return data.user.id;
}

// Block a user
export async function blockUser(
  blockedUserId: string
): Promise<void> {
  const userId = await getCurrentUserId();

  if (!blockedUserId || blockedUserId === userId) {
    throw new Error('Invalid user.');
  }

  const { error } = await supabase
    .from('blocked_users')
    .insert({
      blocker_id: userId,
      blocked_id: blockedUserId
    });

  if (error) {
    if (error.code === '23505') {
      return;
    }

    throw error;
  }
}

// Unblock a user
export async function unblockUser(
  blockedUserId: string
): Promise<void> {
  const userId = await getCurrentUserId();

  const { error } = await supabase
    .from('blocked_users')
    .delete()
    .eq('blocker_id', userId)
    .eq('blocked_id', blockedUserId);

  if (error) throw error;
}

// Get all users blocked by current user
export async function getBlockedUsers(): Promise<BlockedUser[]> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from('blocked_users')
    .select('blocked_id, created_at')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

// Check whether current user has blocked someone
export async function hasBlockedUser(
  blockedUserId: string
): Promise<boolean> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from('blocked_users')
    .select('blocked_id')
    .eq('blocker_id', userId)
    .eq('blocked_id', blockedUserId)
    .maybeSingle();

  if (error) throw error;

  return !!data;
}

// Check whether either user has blocked the other
export async function isBlockedBetween(
  otherUserId: string
): Promise<boolean> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase.rpc(
    'is_blocked_between',
    {
      user_a: userId,
      user_b: otherUserId
    }
  );

  if (error) throw error;

  return Boolean(data);
}
