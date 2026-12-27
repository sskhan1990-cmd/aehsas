# AEhsas

Compliance data and Digital Product Passports for EU furniture and interior SMEs.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm run build    # type check and production build
```

## Status

With `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set, records live in the Supabase database (`supabase/migrations`). Files go to private or public storage. Rules are checked on screen and again in the database. Without those values the app runs as an offline demo in the browser. Set `VITE_DEMO_PASSWORD` in a private `.env.local` file first. No password is kept in this repo.

Not built yet: payments, trial expiry, emails, automatic removal of ID records.

## Structure

```
src/lib      rules, store, types, sample data, router, pdf
src/screens  one file per screen group
src/components/ui and layout
src/nav.ts   sidebar config
```

## AI reading (certificates and spreadsheets)
`api/ai.ts` is a Vercel function. It needs one secret, `ANTHROPIC_API_KEY`, added in Vercel under Project Settings, Environment Variables (Production). Never commit it and never put it in the front end. Optional: `AI_MODEL` to change the model. Without the key the app shows "AEhsas AI is not switched on" and everything else works as before. Rate limit is 30 reads per person per hour, best effort per server instance until the real database arrives.
