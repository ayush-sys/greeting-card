# Anniversary card · Next.js + Supabase

[Open the anniversary card](http://localhost:3000/). The root page always loads the anniversary edition, including when a link contains an old card parameter.

## 1. Run locally

Use Node 22.13+ and npm. From the project directory run

```sh
npm ci
cp -n .env.example .env.local
npm run dev
```

With the server credentials blank, the app reads `cards/anniversary.json` and `public/photos/`. For private local photos, put numbered PNG files in `.dev-photos/` and set `DEV_CARD_PHOTOS=true` in `.env.development.local`. Use section 5 to save wishes while keeping the card local. Sections 2–4 describe hosting the card itself in Supabase.

## 2. Create the database

1. Create a project at [Supabase](https://supabase.com/dashboard). Use a new project or check that the names below are unused.
2. Open **SQL Editor → New query**, paste the complete [setup.sql](supabase/setup.sql) and click **Run**. This creates `public.greeting_cards`, `public.greeting_wishes` and `public.reserve_greeting_wish`. The script enables row level security and grants access to the server role only.
3. Keep the [Data API](https://supabase.com/docs/guides/api/creating-routes) enabled for the public schema. Do not add anonymous policies for these tables or the Storage bucket.
4. Copy the project URL from **Connect**. In **Project Settings → API Keys**, create or copy a [secret key](https://supabase.com/docs/guides/api/api-keys) beginning with `sb_secret_`. A publishable key will not work here.

## 3. Connect Next.js

Edit the ignored `.env.local` file in the project root. Replace the examples with your project’s values.

```dotenv
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SECRET_KEY=sb_secret_replace_me
```

Keep secrets on the server. Never commit `.env.local`, put keys in card JSON or use a `NEXT_PUBLIC_` prefix. The Supabase secret bypasses row level security.

```sh
npm run seed
npm run dev
```

The seed creates a private `greeting-media` bucket and publishes the anniversary card with three demo photos if the row is missing. It leaves existing rows and media untouched.

## 4. Customize the anniversary card

For local development, edit [anniversary.json](cards/anniversary.json). For a hosted card, edit the anniversary row’s `config` JSONB cell in **Table Editor → greeting_cards**. The wish section keeps the `countdown.wish` JSON path for compatibility with the existing database function.

Store hosted photos under `greeting-media/anniversary/photos/`. Photos sort numerically by filename. The first two appear on the envelope. Match filenames exactly in `memories.captions`.

## 5. Store wishes

For local cards, run [dev-wishes.sql](supabase/dev-wishes.sql) once in the Supabase SQL Editor. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `DEV_WISH_STORAGE=true` in `.env.development.local`. Leave the server-role variables empty. Restart the development server.

Open **Table Editor → dev_greeting_wishes** to read messages. PostgreSQL fills `created_at` when inserting each row. The anonymous role can call the write function for anniversary. It cannot read or edit rows. Anyone with the publishable key can submit within the quota. The database allows one submission per card every 30 seconds and 20 per UTC day. A retry with the same request ID and message returns success without inserting another row.

Cards hosted in Supabase use the existing `greeting_wishes` table with email disabled. Set `DEV_WISH_STORAGE=false` to preview local cards without writing to Supabase.

## 6. Verify and deploy

- `npm run test:db` runs the SQL twice in local Postgres via PGlite and checks access, publishing, submission limits and retries.
- `npm test` requires Google Chrome and the local preview server at port 3000 with Supabase variables blank. It checks the anniversary page and legacy links and never submits a live wish.
- `npm run build` then `npm start` runs the production server. Use a Next.js host with HTTPS, set the same server variables on the host and redeploy. Static hosting alone cannot run the wish action.

If the card is unavailable, check the project URL, secret key, published slug, JSON format and private bucket name. If the page says “Local preview”, check the development wish settings. If the media is missing, check the exact slug and folder names. A previous installation’s cloud content is not imported by the seed. Copy your own JSON and media using step 4.
