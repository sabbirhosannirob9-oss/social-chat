-- CONNECT. — Supabase PostgreSQL schema
-- Run once in Supabase SQL Editor. Safe to re-run for supported objects.
-- Client keys belong in VITE_SUPABASE_ANON_KEY; NEVER put service_role/VAPID private key in frontend.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- PROFILES: public fields only. Email stays in auth.users and is never exposed.
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username = lower(username) and username ~ '^[a-z0-9_]{3,24}$'),
  full_name text not null default 'Connect User' check (char_length(full_name) between 2 and 80),
  birth_year integer check (birth_year is null or birth_year between 1900 and 2100),
  gender text check (gender is null or gender in ('male','female','other')),
  bio text not null default '' check (char_length(bio) <= 240),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_username_search_idx on public.profiles using gin (to_tsvector('simple', username || ' ' || full_name));

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gender_filter text not null default 'all' check (gender_filter in ('all','male','female','other','opposite')),
  theme text not null default 'dark' check (theme in ('light','dark','system')),
  translation_language text not null default 'en',
  notifications_enabled boolean not null default true,
  message_notifications boolean not null default true,
  match_notifications boolean not null default true,
  sound_enabled boolean not null default true,
  vibration_enabled boolean not null default true,
  online_visibility boolean not null default true,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Presence supports multiple sessions/devices. Realtime Presence is still used
-- by the client for fast updates; this table provides durable session records.
-- -----------------------------------------------------------------------------
create table if not exists public.user_presence (
  session_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 seconds'),
  created_at timestamptz not null default now(),
  unique (user_id, session_id)
);
create index if not exists user_presence_online_idx on public.user_presence(user_id, expires_at desc);

-- -----------------------------------------------------------------------------
-- Conversations: one unique row per pair. Legacy-compatible messages also keep
-- sender_id/receiver_id so the current client can paginate pairwise history.
-- -----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_low < user_high),
  unique (user_low, user_high)
);
create index if not exists conversations_recent_idx on public.conversations(last_message_at desc nulls last);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  archived_at timestamptz,
  deleted_at timestamptz,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id, conversation_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 4000),
  status text not null default 'sent' check (status in ('sent','delivered','read')),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists messages_pair_recent_idx on public.messages(sender_id, receiver_id, created_at desc);
create index if not exists messages_receiver_recent_idx on public.messages(receiver_id, created_at desc);
create index if not exists messages_conversation_recent_idx on public.messages(conversation_id, created_at desc);

create table if not exists public.message_reads (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- -----------------------------------------------------------------------------
-- Blocks, reports, notifications and push subscriptions.
-- -----------------------------------------------------------------------------
create table if not exists public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (blocker_id <> blocked_id),
  unique (blocker_id, blocked_id)
);
create index if not exists blocked_users_blocker_idx on public.blocked_users(blocker_id);
create index if not exists blocked_users_blocked_idx on public.blocked_users(blocked_id);

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','inappropriate','impersonation','other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);
create index if not exists user_reports_pending_idx on public.user_reports(status, created_at);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  type text not null check (type in ('message','match','connection','account')),
  title text not null,
  body text not null default '',
  target_url text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user_recent_idx on public.notifications(user_id, created_at desc);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

create table if not exists public.match_queue (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gender_preference text not null default 'all' check (gender_preference in ('all','male','female','other','opposite')),
  queued_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes')
);

-- -----------------------------------------------------------------------------
-- Helpers and triggers
-- -----------------------------------------------------------------------------
create or replace function public.is_blocked_between(user_a uuid, user_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.blocked_users b where
    (b.blocker_id = user_a and b.blocked_id = user_b) or
    (b.blocker_id = user_b and b.blocked_id = user_a));
$$;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists preferences_touch_updated_at on public.user_preferences;
create trigger preferences_touch_updated_at before update on public.user_preferences for each row execute function public.touch_updated_at();
drop trigger if exists push_subscriptions_touch_updated_at on public.push_subscriptions;
create trigger push_subscriptions_touch_updated_at before update on public.push_subscriptions for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text; v_username text; v_gender text; v_birth_year integer;
begin
  v_name := coalesce(nullif(btrim(new.raw_user_meta_data->>'full_name'), ''), 'Connect User');
  v_username := lower(regexp_replace(coalesce(nullif(new.raw_user_meta_data->>'username',''), v_name), '[^a-zA-Z0-9]+', '_', 'g'));
  v_username := trim(both '_' from left(v_username, 15));
  if v_username = '' then v_username := 'user'; end if;
  v_username := v_username || '_' || left(replace(new.id::text,'-',''), 8);
  v_gender := lower(coalesce(new.raw_user_meta_data->>'gender',''));
  if v_gender not in ('male','female','other') then v_gender := null; end if;
  if coalesce(new.raw_user_meta_data->>'birth_year','') ~ '^[0-9]{4}$' then v_birth_year := (new.raw_user_meta_data->>'birth_year')::integer; end if;
  insert into public.profiles(id, username, full_name, gender, birth_year)
    values(new.id, v_username, v_name, v_gender, v_birth_year) on conflict(id) do nothing;
  insert into public.user_preferences(user_id) values(new.id) on conflict(user_id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Automatically ensure a single pair-conversation for every sent message.
create or replace function public.attach_message_conversation()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_low uuid; v_high uuid; v_conversation_id uuid;
begin
  if public.is_blocked_between(new.sender_id, new.receiver_id) then raise exception 'Messaging is not allowed between these users'; end if;
  v_low := least(new.sender_id, new.receiver_id); v_high := greatest(new.sender_id, new.receiver_id);
  insert into public.conversations(user_low,user_high,last_message_at)
    values(v_low,v_high,new.created_at)
    on conflict(user_low,user_high) do update set last_message_at = greatest(coalesce(public.conversations.last_message_at, new.created_at), new.created_at), updated_at = now()
    returning id into v_conversation_id;
  new.conversation_id := v_conversation_id;
  insert into public.conversation_members(conversation_id,user_id) values(v_conversation_id,new.sender_id),(v_conversation_id,new.receiver_id) on conflict do nothing;
  return new;
end; $$;
drop trigger if exists messages_attach_conversation on public.messages;
create trigger messages_attach_conversation before insert on public.messages for each row execute function public.attach_message_conversation();

create or replace function public.remove_blocked_users_from_match_queue()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.match_queue where user_id in (new.blocker_id,new.blocked_id);
  return new;
end; $$;
drop trigger if exists blocked_users_cleanup on public.blocked_users;
create trigger blocked_users_cleanup after insert on public.blocked_users for each row execute function public.remove_blocked_users_from_match_queue();

create or replace function public.guard_message_update()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.id <> old.id or new.sender_id <> old.sender_id or new.receiver_id <> old.receiver_id
     or new.content <> old.content or new.conversation_id is distinct from old.conversation_id
     or new.created_at <> old.created_at then
    raise exception 'Message content and participants are immutable';
  end if;
  if auth.uid() is not null and auth.uid() <> old.receiver_id then
    raise exception 'Only the recipient can update delivery status';
  end if;
  if new.status not in ('delivered','read') then raise exception 'Invalid message status transition'; end if;
  return new;
end; $$;
drop trigger if exists messages_guard_update on public.messages;
create trigger messages_guard_update before update on public.messages for each row execute function public.guard_message_update();

-- -----------------------------------------------------------------------------
-- RLS. Public profile projection contains no email/private auth fields.
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_presence enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reads enable row level security;
alter table public.blocked_users enable row level security;
alter table public.user_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.match_queue enable row level security;

-- profiles: authenticated users can discover public profile fields; only owner edits.
drop policy if exists profiles_select_authenticated on public.profiles;
create policy profiles_select_authenticated on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists preferences_own on public.user_preferences;
create policy preferences_own on public.user_preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists presence_read_authenticated on public.user_presence;
create policy presence_read_authenticated on public.user_presence for select to authenticated using (true);
drop policy if exists presence_manage_own on public.user_presence;
create policy presence_manage_own on public.user_presence for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists conversations_member_read on public.conversations;
create policy conversations_member_read on public.conversations for select to authenticated using (exists(select 1 from public.conversation_members m where m.conversation_id=id and m.user_id=auth.uid()));
drop policy if exists conversation_members_read_self on public.conversation_members;
create policy conversation_members_read_self on public.conversation_members for select to authenticated using (user_id=auth.uid());

drop policy if exists messages_participant_read on public.messages;
create policy messages_participant_read on public.messages for select to authenticated using ((sender_id=auth.uid() or receiver_id=auth.uid()) and not public.is_blocked_between(sender_id,receiver_id));
drop policy if exists messages_sender_insert on public.messages;
create policy messages_sender_insert on public.messages for insert to authenticated with check (sender_id=auth.uid() and receiver_id<>auth.uid() and not public.is_blocked_between(sender_id,receiver_id));
drop policy if exists messages_sender_delete on public.messages;
create policy messages_sender_delete on public.messages for delete to authenticated using (sender_id=auth.uid());
drop policy if exists messages_receiver_update_status on public.messages;
create policy messages_receiver_update_status on public.messages for update to authenticated using (receiver_id=auth.uid()) with check (receiver_id=auth.uid());

drop policy if exists message_reads_own on public.message_reads;
create policy message_reads_own on public.message_reads for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

drop policy if exists blocks_read_own on public.blocked_users;
create policy blocks_read_own on public.blocked_users for select to authenticated using (blocker_id=auth.uid());
drop policy if exists blocks_insert_own on public.blocked_users;
create policy blocks_insert_own on public.blocked_users for insert to authenticated with check (blocker_id=auth.uid() and blocked_id<>auth.uid());
drop policy if exists blocks_delete_own on public.blocked_users;
create policy blocks_delete_own on public.blocked_users for delete to authenticated using (blocker_id=auth.uid());

drop policy if exists reports_insert_own on public.user_reports;
create policy reports_insert_own on public.user_reports for insert to authenticated with check (reporter_id=auth.uid());
drop policy if exists reports_read_own on public.user_reports;
create policy reports_read_own on public.user_reports for select to authenticated using (reporter_id=auth.uid());

drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications for select to authenticated using (user_id=auth.uid());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

drop policy if exists match_queue_own on public.match_queue;
create policy match_queue_own on public.match_queue for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Least-privilege grants; service-role Edge Functions bypass RLS server-side.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.user_presence to authenticated;
grant select on public.conversations, public.conversation_members to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert, delete on public.message_reads to authenticated;
grant select, insert, delete on public.blocked_users to authenticated;
grant select, insert on public.user_reports to authenticated;
grant select, update on public.notifications to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.match_queue to authenticated;

-- Enable realtime for client-visible changes (ignore if already published).
do $$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then alter publication supabase_realtime add table public.messages; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then alter publication supabase_realtime add table public.notifications; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='conversations') then alter publication supabase_realtime add table public.conversations; end if;
end $$;

-- IMPORTANT: deploy Edge Functions separately and set server-side secrets:
-- supabase secrets set SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:admin@example.com
