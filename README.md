# audio-twin-finder

Spotify Wrapped 2026 pairs every listener with an anonymous **Audio Twin** in another country. This site helps both halves of a pair find each other.

Each person enters their own details and what their twin card says. When two entries describe each other, both people see each other's contact handle. If only one side matches, the site says someone has you as their twin, but shows no contact.

Not affiliated with Spotify.

## Privacy

- **No accounts and no email.** Each entry gets a secret link (`/t/<token>`). The database stores only a SHA-256 hash of the token.
- **What's stored:** what you type into the form (city, age, star sign, the details from your twin card, the artists/song/genre connecting you, one contact handle) and when you submitted. IP addresses are not stored.
- **Handles are shown only on a mutual match.**
- **Delete any time** from your link. **Everything is wiped on 31 January 2027** (pg_cron).
- The table is locked by row-level security. All reads go through `security definer` functions, and writes go through an Edge Function that checks Cloudflare Turnstile.
- Analytics: Cloudflare Web Analytics (no cookies).

The full policy is at `/privacy` on the site.

## Stack

- **Frontend:** Vite + React + TypeScript, hosted on Cloudflare Workers (static assets)
- **Backend:** Supabase Postgres (`pg_trgm` fuzzy matching, `pgcrypto`, `pg_cron`) and one Edge Function, `submit`
- **Shared code:** `supabase/functions/_shared` (text normalization and the zod schema), imported by the frontend through the `@shared` alias

```
src/                       React app (routes: /, /find, /t/:token, /privacy)
supabase/migrations/       schema, matching functions, RPCs
supabase/functions/submit  Turnstile check + insert
supabase/tests/            SQL acceptance tests
scripts/build-cities.ts    builds public/cities.json from GeoNames
```

## Local development

Requirements: Node 22+, Docker, and the [Supabase CLI](https://supabase.com/docs/guides/cli).

```sh
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:5173
```

Turnstile's test keys work locally: site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`.

### Tests

```sh
npm test          # unit tests (normalize, cities, form, ticket)
npm run test:db   # resets the local Supabase DB with seed data and runs the SQL acceptance tests
```

### Backend

```sh
supabase start
supabase functions serve submit --no-verify-jwt --env-file .env.local
```

The Edge Function reads `TURNSTILE_SECRET`, `ALLOWED_ORIGINS` (comma-separated origins) and `TURNSTILE_HOSTNAMES` (comma-separated hostnames the widget may be solved on). With a Turnstile test secret, the hostname and action checks are skipped. Supabase injects the URL and service key itself.

### City list

`public/cities.json` is committed. To rebuild it from GeoNames `cities1000`:

```sh
npm run build:cities
```

## Deploying

1. `supabase db push --remote` (the CLI targets the local stack without `--remote`; never run `seed.sql` against production)
2. `supabase functions deploy submit --no-verify-jwt`
3. Push to `main`. Cloudflare Workers Builds runs `npm run build`, then `npx wrangler deploy` (see `wrangler.jsonc`).

The Worker needs four build variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_TURNSTILE_SITE_KEY`, `VITE_SUBMIT_URL`.

## Attribution

City data from [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## License

MIT
