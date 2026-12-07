# AEhsas

Digital Product Passport compliance platform for EU furniture (fashion later). Private, invite-only demo.

Stack: React + Vite + Tailwind, Supabase (Postgres, Auth, Storage, EU region), Vercel.

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase URL and anon key.
3. `npm run dev`

## Set up Supabase
1. Create a project in an EU region (for example Frankfurt or London).
2. In the SQL editor, run `supabase/migrations/0001_init.sql`, `0002_storage.sql`, then `0003_artisans_exports.sql`.
3. Authentication, Providers: keep Email on. Authentication, Sign In / Providers: turn OFF "Allow new users to sign up".
4. Authentication, Users: use "Add user" (with auto confirm) to invite each person.
5. Project Settings, API: copy the Project URL and the anon public key. Never use the service_role key in the app.

## Deploy on Vercel
1. Import this GitHub repo. Framework preset: Vite.
2. Add env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ALLOW_SIGNUP=false`.
3. Deploy. In Supabase, Authentication, URL Configuration, set the Site URL to your Vercel URL.

## Notes
- Public passports live at `/p/<public_id>` and read a frozen snapshot through one function; nothing else is anonymous.
- Screens marked "Sample data" (artisans, processes, integrations, team) are illustrative only.
- Statuses are self-declared by the organisation. AEhsas does not verify them.
- Migrations were tested on a local Postgres with a Supabase stub; run them on a fresh project first.
