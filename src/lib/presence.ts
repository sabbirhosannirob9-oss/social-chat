import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type PresenceStatus = 'online' | 'busy';

export interface PresenceMeta {
  user_id: string;
  status: PresenceStatus;
  online_at: string;
}

export interface TypingPayload {
  user_id: string;
  is_typing: boolean;
  sent_at: number;
}

const GLOBAL_PRESENCE_CHANNEL = 'connect:online-users';
const TYPING_STALE_MS = 4500;

export function buildChatChannelName(userA: string, userB: string): string {
  const sorted = [userA, userB].sort();
  return `connect:typing:${sorted[0]}:${sorted[1]}`;
}

export function createPresenceTracker(options: {
  userId: string;
  status?: PresenceStatus;
  onOnlineChange: (onlineUserIds: string[], metaByUser: Record<string, PresenceMeta>) => void;
  onError?: (err: unknown) => void;
}) {
  const { userId, status = 'online', onOnlineChange, onError } = options;
  let channel: RealtimeChannel | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  const syncState = () => {
    if (!channel) return;
    const state = channel.presenceState<PresenceMeta>();
    const metaByUser: Record<string, PresenceMeta> = {};

    for (const metas of Object.values(state)) {
      for (const meta of metas) {
        if (!meta?.user_id) continue;
        const existing = metaByUser[meta.user_id];
        if (
          !existing ||
          new Date(meta.online_at).getTime() >= new Date(existing.online_at).getTime()
        ) {
          metaByUser[meta.user_id] = {
            user_id: meta.user_id,
            status: meta.status || 'online',
            online_at: meta.online_at || new Date().toISOString()
          };
        }
      }
    }

    onOnlineChange(Object.keys(metaByUser), metaByUser);
  };

  const trackNow = async (nextStatus: PresenceStatus = status) => {
    if (!channel || stopped) return;
    try {
      await channel.track({
        user_id: userId,
        status: nextStatus,
        online_at: new Date().toISOString()
      } satisfies PresenceMeta);
    } catch (err) {
      onError?.(err);
    }
  };

  const start = async () => {
    stopped = false;
    channel = supabase.channel(GLOBAL_PRESENCE_CHANNEL, {
      config: {
        presence: {
          key: userId
        }
      }
    });

    channel
      .on('presence', { event: 'sync' }, syncState)
      .on('presence', { event: 'join' }, syncState)
      .on('presence', { event: 'leave' }, syncState);

    channel.subscribe(async (chStatus) => {
      if (chStatus === 'SUBSCRIBED' && !stopped) {
        await trackNow(status);
        syncState();
      } else if (chStatus === 'CHANNEL_ERROR' || chStatus === 'TIMED_OUT') {
        onError?.(new Error(`Presence channel status: ${chStatus}`));
      }
    });

    heartbeatTimer = setInterval(() => {
      if (!stopped && document.visibilityState !== 'hidden') {
        void trackNow(status);
      }
    }, 25000);
  };

  const setStatus = async (nextStatus: PresenceStatus) => {
    await trackNow(nextStatus);
  };

  const stop = async () => {
    stopped = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (channel) {
      try {
        await channel.untrack();
        await supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup errors on teardown
      }
      channel = null;
    }
  };

  return {
    start,
    setStatus,
    stop
  };
}

export function createTypingChannel(options: {
  currentUserId: string;
  peerUserId: string;
  onPeerTypingChange: (isTyping: boolean) => void;
}) {
  const { currentUserId, peerUserId, onPeerTypingChange } = options;
  const channelName = buildChatChannelName(currentUserId, peerUserId);
  let channel: RealtimeChannel | null = null;
  let staleTimer: ReturnType<typeof setTimeout> | null = null;
  let subscribed = false;

  const scheduleStaleClear = () => {
    if (staleTimer) clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      onPeerTypingChange(false);
    }, TYPING_STALE_MS);
  };

  const start = () => {
    channel = supabase.channel(channelName, {
      config: {
        broadcast: { ack: false }
      }
    });

    channel.on('broadcast', { event: 'typing' }, (message) => {
      const payload = message.payload as TypingPayload | undefined;
      if (!payload || payload.user_id !== peerUserId) return;

      if (payload.is_typing) {
        onPeerTypingChange(true);
        scheduleStaleClear();
      } else {
        if (staleTimer) clearTimeout(staleTimer);
        onPeerTypingChange(false);
      }
    });

    channel.subscribe((chStatus) => {
      subscribed = chStatus === 'SUBSCRIBED';
    });
  };

  const sendTyping = async (isTyping: boolean) => {
    if (!channel || !subscribed) return;
    await channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: {
        user_id: currentUserId,
        is_typing: isTyping,
        sent_at: Date.now()
      } satisfies TypingPayload
    });
  };

  const stop = async () => {
    if (staleTimer) {
      clearTimeout(staleTimer);
      staleTimer = null;
    }
    if (channel) {
      try {
        await sendTyping(false);
        await supabase.removeChannel(channel);
      } catch {
        // Ignore teardown cleanup errors
      }
      channel = null;
      subscribed = false;
    }
  };

  return {
    start,
    sendTyping,
    stop
  };
}
