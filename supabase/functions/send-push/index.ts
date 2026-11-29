 import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface SendPushRequest {
  recipientUserId?: string;
  recipient_id?: string;
  title: string;
  body: string;
  peerUserId?: string;
  tag?: string;
}

interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json'
    }
  });
}

async function isUserBlockedEitherWay(
  adminClient: ReturnType<typeof createClient>,
  userA: string,
  userB: string
): Promise<boolean> {
  const { data, error } = await adminClient
    .from('blocked_users')
    .select('id')
    .or(
      `and(blocker_id.eq.${userA},blocked_id.eq.${userB}),and(blocker_id.eq.${userB},blocked_id.eq.${userA})`
    )
    .limit(1);

  if (error) {
    console.error('Blocked check error:', error);
    return false;
  }

  return Array.isArray(data) && data.length > 0;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Unauthorized request.' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { error: 'Supabase server credentials are not configured.' },
        500
      );
    }

    const payload = (await req.json().catch(() => ({}))) as Partial<SendPushRequest>;
    const rawRecipient = payload.recipientUserId ?? payload.recipient_id ?? '';
    const recipientUserId =
      typeof rawRecipient === 'string' ? rawRecipient.trim() : '';
    const title =
      typeof payload.title === 'string' ? payload.title.trim().slice(0, 100) : '';
    const body =
      typeof payload.body === 'string' ? payload.body.trim().slice(0, 240) : '';

    if (!recipientUserId || !title || !body) {
      return jsonResponse(
        { error: 'recipientUserId, title, and body are required.' },
        400
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const token = authHeader.replace('Bearer ', '').trim();
    const { data: userData, error: userError } =
      await adminClient.auth.getUser(token);

    if (userError || !userData?.user) {
      return jsonResponse({ error: 'Invalid user token.' }, 401);
    }

    const senderId = userData.user.id;
    if (senderId === recipientUserId) {
      return jsonResponse({ sent: 0, skipped: 'self' });
    }

    const blocked = await isUserBlockedEitherWay(
      adminClient,
      senderId,
      recipientUserId
    );
    if (blocked) {
      return jsonResponse({ sent: 0, skipped: 'blocked' });
    }

    const { data: subscriptions, error: subError } = await adminClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', recipientUserId);

    if (subError) {
      throw subError;
    }

    const subs = (subscriptions || []) as PushSubscriptionRow[];
    if (subs.length === 0) {
      return jsonResponse({ sent: 0, reason: 'no_subscriptions' });
    }

    const peerId =
      typeof payload.peerUserId === 'string' && payload.peerUserId.trim()
        ? payload.peerUserId.trim()
        : senderId;

    const notificationPayload = {
      title,
      body,
      tag: payload.tag || `connect-msg-${senderId}`,
      data: {
        peerUserId: peerId,
        tab: 'chats',
        url: `/?tab=chats&chatWith=${encodeURIComponent(peerId)}`
      }
    };

    const pushProviderUrl = Deno.env.get('WEB_PUSH_GATEWAY_URL');
    const pushProviderSecret = Deno.env.get('WEB_PUSH_GATEWAY_SECRET');

    if (pushProviderUrl && pushProviderSecret) {
      const formattedSubs = subs.map((s) => ({
        id: s.id,
        endpoint: s.endpoint,
        keys: {
          p256dh: s.p256dh,
          auth: s.auth
        }
      }));

      const relayRes = await fetch(pushProviderUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pushProviderSecret}`
        },
        body: JSON.stringify({
          subscriptions: formattedSubs,
          notification: notificationPayload
        })
      });

      if (!relayRes.ok) {
        return jsonResponse(
          { error: 'Push relay delivery failed.', sent: 0 },
          502
        );
      }

      const relayJson = await relayRes.json().catch(() => ({}));
      const expiredIds = Array.isArray(relayJson?.expiredSubscriptionIds)
        ? relayJson.expiredSubscriptionIds.filter(
            (id: unknown): id is string => typeof id === 'string'
          )
        : [];

      if (expiredIds.length > 0) {
        await adminClient
          .from('push_subscriptions')
          .delete()
          .in('id', expiredIds);
      }

      return jsonResponse({
        sent: Math.max(0, subs.length - expiredIds.length),
        cleanedExpired: expiredIds.length
      });
    }

    return jsonResponse({
      sent: 0,
      subscriptionsFound: subs.length,
      queued: true,
      note: 'Set WEB_PUSH_GATEWAY_URL and WEB_PUSH_GATEWAY_SECRET in Supabase Edge Function secrets to send live Web Push notifications.'
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Push dispatch error.';
    return jsonResponse({ error: message }, 500);
  }
});
