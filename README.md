# JobMatch AI

Resume → rule-based analysis → role suggestions → LinkedIn Jobs URLs → Apify collection → rule-based per-job scoring → filter, save, track. No LLM or AI API key needed.

## Setup
1. Create a Supabase project. Run `supabase/migrations/0001_init.sql` then `0002_user_settings.sql` then `0003_user_settings_grants.sql` in the SQL editor.
2. `cp .env.example .env.local` and fill in values (see below).
3. `npm install && npm run dev`

## Env
| Var | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase client + auth. All data access uses the user session under RLS. |
| Apify token | Saved per user in **Settings** (stored server-side, never shown again). Optional fallback: `APIFY_API_TOKEN`. |
| `APIFY_LINKEDIN_JOBS_ACTOR_ID` | Optional. Defaults to `curious_coder/linkedin-jobs-scraper` (verify it is available to your account; use Settings → Test connection). |
| `APIFY_ACTOR_URL_FIELD` | Input field the actor reads search URLs from (default `urls`). |
| `APIFY_ACTOR_EXTRA_INPUT` | JSON merged into actor input (e.g. result count). |

## How a search runs
`POST /api/searches` starts one Apify run per URL. The UI polls `POST /api/searches/:id/advance`; each call checks runs, ingests finished datasets (deduped by normalized URL per user), then scores a batch. A job is pre-filtered by resume-skill overlap; irrelevant jobs are stored as "not evaluated" and hidden by default. Final score = weighted LLM dimension scores with hard caps for missing mandatory skills and seniority mismatch.

## Notes
- Supabase email confirmation: disable in Auth settings for quick local testing.
- Apify actor output varies; `src/lib/apify/normalize.ts` maps common field names. Adjust it for your actor.
