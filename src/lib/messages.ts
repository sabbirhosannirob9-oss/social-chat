import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getCurrentUser } from './auth';
import { isBlockedBetween } from './blocks';
import type { PublicProfile } from './profile';

export type MessageDeliveryStatus = 'sent' | 'delivered' | 'read';

export interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  status: MessageDeliveryStatus;
  created_at: string;
  read_at: string | null;
}

export interface ConversationItem {
  peer: PublicProfile;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  updatedAt: string;
}

export interface FetchMessagesPageOptions {
  peerUserId: string;
  limit?: number;
  beforeTimestamp?: string | null;
}

export interface FetchMessagesPageResult {
  messages: ChatMessage[];
  hasMore: boolean;
}

const PUBLIC_PROFILE_COLUMNS =
  'id, username, full_name, birth_year, gender, bio, avatar_url, created_at, updated_at';

const MESSAGE_COLUMNS =
  'id, sender_id, receiver_id, content, status, created_at, read_at';

export async function getConversations(): Promise<ConversationItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data: rows, error } = await supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
    .order('created_at', { ascending: false })
    .limit(400);

  if (error) {
    throw error;
  }

  const messages = (rows as ChatMessage[]) || [];
  if (messages.length === 0) {
    return [];
  }

  const latestByPeer = new Map<string, ChatMessage>();
  const unreadByPeer = new Map<string, number>();

  for (const msg of messages) {
    const peerId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
    if (!peerId || peerId === user.id) continue;

    if (!latestByPeer.has(peerId)) {
      latestByPeer.set(peerId, msg);
    }

    if (msg.receiver_id === user.id && msg.status !== 'read') {
      unreadByPeer.set(peerId, (unreadByPeer.get(peerId) || 0) + 1);
    }
  }

  const peerIds = Array.from(latestByPeer.keys());
  if (peerIds.length === 0) {
    return [];
  }

  const { data: profilesData, error: profilesError } = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_COLUMNS)
    .in('id', peerIds);

  if (profilesError) {
    throw profilesError;
  }

  const profileMap = new Map<string, PublicProfile>();
  for (const profile of (profilesData as PublicProfile[]) || []) {
    profileMap.set(profile.id, profile);
  }

  const conversations: ConversationItem[] = [];
  for (const [peerId, lastMsg] of latestByPeer.entries()) {
    const peer = profileMap.get(peerId);
    if (!peer) continue;

    conversations.push({
      peer,
      lastMessage: lastMsg,
      unreadCount: unreadByPeer.get(peerId) || 0,
      updatedAt: lastMsg.created_at
    });
  }

  conversations.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  return conversations;
}

export async function getMessagesPage(
  options: FetchMessagesPageOptions
): Promise<FetchMessagesPageResult> {
  const { peerUserId, limit = 30, beforeTimestamp = null } = options;
  const user = await getCurrentUser();

  if (!user) {
    throw new Error('Please sign in first.');
  }

  if (!peerUserId) {
    return { messages: [], hasMore: false };
  }

  const pairFilter = `and(sender_id.eq.${user.id},receiver_id.eq.${peerUserId}),and(sender_id.eq.${peerUserId},receiver_id.eq.${user.id})`;

  let query = supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .or(pairFilter)
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (beforeTimestamp) {
    query = query.lt('created_at', beforeTimestamp);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  const rawDesc = (data as ChatMessage[]) || [];
  const hasMore = rawDesc.length > limit;
  const pageDesc = hasMore ? rawDesc.slice(0, limit) : rawDesc;
  const messages = [...pageDesc].reverse();

  return {
    messages,
    hasMore
  };
}

export async function sendMessage(
  receiverId: string,
  content: string
): Promise<ChatMessage> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Please sign in first.');
  }

  if (!receiverId || receiverId === user.id) {
    throw new Error('Invalid recipient.');
  }

  const cleaned = content?.trim() || '';
  if (!cleaned) {
    throw new Error('Message cannot be empty.');
  }

  if (cleaned.length > 4000) {
    throw new Error('Message is too long (maximum 4,000 characters).');
  }

  const blocked = await isBlockedBetween(receiverId);
  if (blocked) {
    throw new Error('Cannot send messages because one of you has blocked the other.');
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      content: cleaned,
      status: 'sent'
    })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error) {
    throw error;
  }

  return data as ChatMessage;
}

export async function markConversationAsRead(peerUserId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !peerUserId) return;

  const { error } = await supabase
    .from('messages')
    .update({
      status: 'read',
      read_at: new Date().toISOString()
    })
    .eq('sender_id', peerUserId)
    .eq('receiver_id', user.id)
    .neq('status', 'read');

  if (error) {
    throw error;
  }
}

export async function markMessagesAsDelivered(peerUserId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !peerUserId) return;

  const { error } = await supabase
    .from('messages')
    .update({ status: 'delivered' })
    .eq('sender_id', peerUserId)
    .eq('receiver_id', user.id)
    .eq('status', 'sent');

  if (error) {
    throw error;
  }
}

export async function deleteOwnMessage(messageId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Please sign in first.');
  }

  if (!messageId) {
    throw new Error('Invalid message ID.');
  }

  const { error } = await supabase
    .from('messages')
    .delete()
    .eq('id', messageId)
    .eq('sender_id', user.id);

  if (error) {
    throw error;
  }
}

export function subscribeToUserMessages(options: {
  currentUserId: string;
  onInsert?: (message: ChatMessage) => void;
  onUpdate?: (message: ChatMessage) => void;
  onDelete?: (oldMessage: Partial<ChatMessage> & { id: string }) => void;
}) {
  const { currentUserId, onInsert, onUpdate, onDelete } = options;
  let channel: RealtimeChannel | null = null;

  const start = () => {
    channel = supabase
      .channel(`connect:messages:user:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${currentUserId}`
        },
        (payload) => {
          if (payload.new) {
            onInsert?.(payload.new as ChatMessage);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${currentUserId}`
        },
        (payload) => {
          if (payload.new) {
            onInsert?.(payload.new as ChatMessage);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${currentUserId}`
        },
        (payload) => {
          if (payload.new) {
            onUpdate?.(payload.new as ChatMessage);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages'
        },
        (payload) => {
          const oldRow = payload.old as { id?: string } | undefined;
          if (oldRow?.id) {
            onDelete?.({ ...(payload.old as Partial<ChatMessage>), id: oldRow.id });
          }
        }
      )
      .subscribe();
  };

  const stop = async () => {
    if (channel) {
      try {
        await supabase.removeChannel(channel);
      } catch {
        // Ignore teardown cleanup errors
      }
      channel = null;
    }
  };

  return {
    start,
    stop
  };
}
