# Lovecraft (Arkhamsagor) — database specification

This app uses the **shared Supabase `audio` project** with table prefix **`lovecraft_`**. Other apps in the same project use their own prefixes (e.g. `syntax_error_*`, `saganomringen_*`) — do not modify their tables.

## Project (Supabase)

| Property | Value |
|----------|--------|
| **Project name** | `audio` |
| **Project ref** | `zcqoxogitimzsudnspgk` |
| **Region** | `eu-north-1` |
| **API URL** | `https://zcqoxogitimzsudnspgk.supabase.co` |
| **Database host** | `db.zcqoxogitimzsudnspgk.supabase.co` |

Obtain keys from the Supabase dashboard or MCP (`get_publishable_keys` for anon). **Never commit the service role key.**

## Table prefix

All objects owned by this app use **`lovecraft_`**:

| Constant (`supabaseTables.ts`) | Object |
|-------------------------------|--------|
| `TABLES.works` | `lovecraft_works` |
| `TABLES.tracks` | `lovecraft_tracks` |
| `TABLES.workRatings` | `lovecraft_work_ratings` |
| `TABLES.workComments` | `lovecraft_work_comments` |
| `TABLES.workRatingStats` | view `lovecraft_work_rating_stats` |

## Schema overview

- **`lovecraft_works`** — one row per audiobook (slug primary key).
- **`lovecraft_tracks`** — MP3 parts per work; FK → `lovecraft_works.slug`.
- **`lovecraft_work_ratings`** — visitor star ratings (1–5); unique `(work_slug, client_id)`.
- **`lovecraft_work_comments`** — guest comments per work.
- **`lovecraft_work_rating_stats`** — view with `avg_rating` and `rating_count` per work.

RLS is **enabled** on all tables. Anon can **SELECT** catalog and social data; **INSERT/UPDATE** ratings and **INSERT** comments are allowed for guest UX (same pattern as Syntax Error).

## Workspace artifacts

| Path | Role |
|------|------|
| [`supabase/migrations/20260415120000_lovecraft_catalog_and_social.sql`](supabase/migrations/20260415120000_lovecraft_catalog_and_social.sql) | DDL migration (applied to shared project) |
| [`src/lib/supabaseTables.ts`](src/lib/supabaseTables.ts) | Prefixed table name constants |
| [`src/lib/database.types.ts`](src/lib/database.types.ts) | TypeScript types (regenerate via Supabase MCP) |
| [`scripts/load_lovecraft_catalog.py`](scripts/load_lovecraft_catalog.py) | Seed/update catalog from `server/catalog.json` (service role) |
| [`scripts/migrate_supabase_data.py`](scripts/migrate_supabase_data.py) | One-time copy from old dedicated project |

## Loading catalog

```bash
export SUPABASE_URL='https://zcqoxogitimzsudnspgk.supabase.co'
export SUPABASE_SERVICE_ROLE_KEY='<service role>'
npm run seed:catalog
```

Expected counts (from `server/catalog.json`): **13** works, **41** tracks.

## Migrating from old dedicated project

If the previous project (`mgcxflvamsxinrriiapf`) still has ratings/comments to preserve:

```bash
export SOURCE_SUPABASE_URL='https://mgcxflvamsxinrriiapf.supabase.co'
export SOURCE_SUPABASE_SERVICE_ROLE_KEY='<source service role>'
export SUPABASE_URL='https://zcqoxogitimzsudnspgk.supabase.co'
export SUPABASE_SERVICE_ROLE_KEY='<dest service role>'
python3 scripts/migrate_supabase_data.py
```

Catalog can also be re-seeded from JSON instead of copied.

## Environment variables

```bash
# Frontend (Vite)
VITE_SUPABASE_URL=https://zcqoxogitimzsudnspgk.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>

# Loaders / migration only
SUPABASE_URL=https://zcqoxogitimzsudnspgk.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service role>
```

## Query examples

```sql
SELECT slug, title_sv, sort_order FROM public.lovecraft_works ORDER BY sort_order;

SELECT w.slug, t.sort_order, t.filename
FROM public.lovecraft_works w
JOIN public.lovecraft_tracks t ON t.work_slug = w.slug
WHERE w.slug = 'cthulhu'
ORDER BY t.sort_order;
```

## Cutover notes

- After production is confirmed on the shared project, **pause** the old dedicated Supabase project from the dashboard (do **not** pause the shared `audio` project).
- Regenerate types after schema changes: Supabase MCP `generate_typescript_types` on project `zcqoxogitimzsudnspgk`.
