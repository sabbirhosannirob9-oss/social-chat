# Cloudflare Pages Deployment

## Build settings
- Framework preset: None
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: the folder containing `package.json`

Use Node.js 22 (the repository includes `.nvmrc`).

## Required environment variables
In Cloudflare Dashboard → Workers & Pages → your Pages project → Settings → Variables and Secrets, add these for **Production** and **Preview** as appropriate:

- `VITE_SUPABASE_URL` = your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` = your Supabase publishable key (or legacy anon key)

If you enable browser push notifications, also add:
- `VITE_VAPID_PUBLIC_KEY` = your Web Push VAPID public key

Then trigger a new deployment. Vite embeds `VITE_*` values at build time, so changing them requires a new build/deployment.

## Supabase setup
- Keep the existing SQL migrations in `supabase/migrations/`.
- Apply migrations in order if they have not already been applied.
- Deploy `send-push` and `translate-message` Edge Functions only when you use those features.
- Push sending also needs the server-side VAPID private key and subject configured as Supabase Function secrets. Never put private keys in `VITE_*` variables.

## Important
The `.env` file is for local development and is ignored by Git. Cloudflare does not automatically receive it from your local machine; set the variables in the Cloudflare dashboard.
