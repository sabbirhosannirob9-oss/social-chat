# Connect.

Mobile-first social text chat PWA built with Svelte 5, TypeScript, Vite and Supabase.

## Local setup

1. Install Node.js 22 or newer.
2. Copy `.env.example` to `.env`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Supabase publishable/anon key only).
4. Run `npm install`.
5. Run `npm run dev` for local development.
6. Run `npm run build` to create `dist/`.

## Supabase database

Open Supabase Dashboard → SQL Editor and run the root `schema.sql` once. It creates profiles, preferences, multi-session presence, unique pair conversations, messages, read receipts, blocks, reports, notifications, push subscriptions and matching queue, with RLS policies and Realtime publication setup.

The app's current messaging service remains compatible with `messages(sender_id, receiver_id, status, read_at)`; a database trigger also creates/attaches the normalized `conversations` and `conversation_members` records automatically.

## Edge Functions and push

Deploy `translate-message` and `send-push` from `supabase/functions/`. Configure all function secrets in Supabase, not in frontend files. In particular, `SUPABASE_SERVICE_ROLE_KEY` and `VAPID_PRIVATE_KEY` must never be added to `.env` variables prefixed with `VITE_` or committed to Git.

Push notifications require a valid VAPID key pair, browser permission, service-worker support and deployed Edge Function secrets. They cannot be validated by a static frontend build alone.

## Cloudflare Pages

- Build command: `npm run build`
- Build output directory: `dist`
- Node version: 22
- Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_VAPID_PUBLIC_KEY` as Pages environment variables.
- `public/_redirects` enables SPA fallback.

## Notes

The supplied icon files are installed as `public/icon-192.png` and `public/icon-512.png`. The distributable does not contain a service-role key or VAPID private key.
