# AEhsas

Compliance data and Digital Product Passports for EU furniture and interior SMEs.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm run build    # type check and production build
```

## Status

This is the full front end, rebuilt from scratch. All data lives in the browser (localStorage) so the whole product can be used and reviewed without a backend.

Sign in with the master account (platform admin) or the dummy checking account. Credentials are shared privately, never in this repo. The master password is stored only as a salted hash.

Add `?proto=1` to the Settings URL for prototype controls (role, plan state, reset).

## Not built yet (needed before real customers)

- Real backend. Auth, database with row level security, file storage and the publish function. All rules live in `src/lib/rules.ts` and `src/lib/store.ts` and are written so they can move to Postgres functions one to one.
- Real payments and plan tiers (Settings, Plan and billing shows draft pricing).
- Server side email (invites, password reset), MFA for the platform admin, GDPR review of artisan data retention.
- The ID card 180 day auto removal runs on a server job, not in this front end.

## Structure

```
src/lib      rules, store, types, sample data, router, pdf
src/screens  one file per screen group
src/components/ui and layout
src/nav.ts   sidebar config
```

## AI reading (certificates and spreadsheets)
`api/ai.ts` is a Vercel function. It needs one secret, `ANTHROPIC_API_KEY`, added in Vercel under Project Settings, Environment Variables (Production). Never commit it and never put it in the front end. Optional: `AI_MODEL` to change the model. Without the key the app shows "AI reading is not switched on" and everything else works as before. Rate limit is 30 reads per person per hour, best effort per server instance until the real database arrives.
