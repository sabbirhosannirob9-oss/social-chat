-- Connect. additive extension migration. The complete fresh-install schema is in
-- schema.sql / 001_initial_schema.sql. This migration is safe to apply after 001.
create index if not exists messages_unread_lookup_idx
  on public.messages(receiver_id, status, created_at desc);
create index if not exists match_queue_expiry_idx
  on public.match_queue(expires_at);
create index if not exists notifications_unread_idx
  on public.notifications(user_id, created_at desc)
  where read_at is null;
