# Anniversary card

The Next.js server reads [cards/anniversary.json](cards/anniversary.json). It sends the final letter to the browser only after a successful wish submission or a local preview. The browser waits two seconds before showing it.

## Vercel

Import the repository as a Next.js project. Set these variables in the Production environment and redeploy after changes.

| Variable | Purpose |
| --- | --- |
| SUPABASE_URL | Project URL |
| SUPABASE_PUBLISHABLE_KEY | Calls the public.save_dev_wish function as anon |
| SUPABASE_SECRET_KEY | Server-only key for signing photos from private storage |

The existing NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY variable names also work. Keep the secret key server-side. Never commit environment files.

## Supabase

The app uses the same public.dev_greeting_wishes table in development and production. For a fresh project, run [dev-wishes.sql](supabase/dev-wishes.sql) once in the SQL Editor. Existing projects with the function and table already installed need no migration. The older setup.sql and seed script target a different schema and are unnecessary.

The database timestamps each message and limits submissions to one every 30 seconds and 20 per UTC day. Anonymous visitors can submit wishes through the function and cannot read the table.

Put the photos in the root of the private gc-card-image-bucket bucket. Match the numbered PNG filenames and case in memories.captions. The server generates two-hour signed URLs. Visitors who can open the card can see these images. If signing fails, the rest of the card still opens. Check runtime logs for missing permissions or paths.

## Local development

Use Node 22.13+ and run `npm ci` and `npm run dev`. Open http://localhost:3000.

Set DEV_CARD_PHOTOS=true in .env.development.local to use numbered PNGs in .dev-photos/. Without a Supabase URL or local override, development uses sample images. Set DEV_WISH_STORAGE=true to write real wishes in development. Leave it false for a simulated submission.

Run `npm run test:db` for local PostgreSQL tests, `npm test` with Chrome and the local development server for UI checks, and `npm run build` to verify the production build.
