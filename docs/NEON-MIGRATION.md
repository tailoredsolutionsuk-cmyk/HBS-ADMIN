# HBS Admin database migration

## Verified cutover preparation (12 December 2026)

The final source snapshot contains 56 tables and 1,098 records. Its complete
stored contents were restored and matched on production branch
`br-plain-lab-bj2mpv0b`; 36 existing imported booking records were preserved.
Owner, outsider and client row-level access checks passed on that branch.
The authenticated preview verified overview, task creation/completion and completed
dates, client analytics, outreach controls, sales including four received payments,
builder readiness, saved JARVIS conversations and unauthorised portal rejection.
The temporary preview task was removed and business records reconciled to the backup.
SQL dates are encoded by Postgres JSON to preserve the previous API format.
The deployment also provisions an internal analytics/form signing secret because
the new Vercel project has no old service-role secret to use as a hashing salt.
External integration secrets still require separate recovery as described below.

HBS Admin uses a dedicated Neon Free project, `autumn-grass-86198710` (London).
The marketing website remains on Supabase project `attzqiigxybufiglhalt`.
Existing Supabase Auth users, credentials and sessions remain the login authority.
Neon's `auth.users` table stores identity references only, without passwords.

## Isolation and permissions

Preview uses branch `br-wispy-sky-bje5ynmy` (`codex-hbs-admin-migration`).
Production stays on its existing provider until the preview is verified.
`CRM_DATABASE_PROVIDER=neon` enables server-side Postgres transport with private
`HBS_CRM_DATABASE_URL`. Without that flag the previous Supabase transport remains.
Do not replace `HBS_BOOKINGS_DATABASE_URL`, which is an independent integration.

The existing query builder compiles to parameterized SQL through a server-only
transport. Tables and callable functions are allowlisted. Each authenticated
transaction verifies Supabase claims, sets transaction-local claims, then switches
to the `authenticated` role. Copied row-level policies still enforce access.
Privileged API paths retain their existing server-side role and client checks.
The transport is internal; no new public database REST endpoint is enabled on Neon.

## Snapshot procedure

Export the source catalog, public records and identity ID/email references as the
single-cell `hbs_snapshot` CSV using the authenticated Supabase SQL editor.
Keep the private CSV outside the repository. Never commit records, tokens or keys.

Run `node --env-file=.env.local scripts/neon-migrate-snapshot.mjs <private.csv> plan`
to generate metadata and schema. `restore` requires an empty public schema and a
matching `NEON_EXPECTED_HOST`; it restores everything in one transaction.
`verify` compares counts and all stored field values, normalising timestamp formats.
Generated search vectors are recalculated. Supabase's DDL event helper and the
website-only Make booking notification trigger are deliberately not duplicated.
The original source database is retained for recovery and website operation.

## New website events

`source-export.sql` defines a credential-protected, read-only export limited to
new `leads`, `page_views`, and `alert_events`. Its key hash is kept in a private
source table. Provision the corresponding private `HBS_WEBSITE_SYNC_KEY` on Vercel.
This source permission must be approved before installing through the browser.
It does not export OAuth tokens, credentials, other clients' tables or Auth data.

The CRM syncs when an authorised admin loads CRM data (at most once a minute),
and via a daily authenticated cron. A persisted lease prevents concurrent syncs.
Cursor advancement and inserts are atomic. Existing CRM rows are never overwritten,
so outreach stages, notes and follow-up edits remain authoritative in the CRM.
Website page-view IDs remain positive; new direct Neon page views use a descending
negative sequence to avoid collisions between the two independent databases.

## Verification and cutover

1. Run type checks, automated tests, and a production build.
2. Run `scripts/verify-neon-crm.ts` against the named migration branch only.
   It checks admin reads, client isolation, outsider denial, task and lead writes,
   query defaults, filtering, counting, upserts and RPC response shapes.
3. Deploy a preview with branch-specific private variables. Verify authenticated
   overview, clients, tasks, outreach, sales, builder and portal flows in the browser.
4. Install and verify the scoped website bridge, including incremental reads,
   invalid-credential rejection, retries, and preservation of CRM changes.
5. Capture a fresh source snapshot at cutover and reconcile any CRM preview test
   records. Restore into the empty production public schema; preserve its existing
   `crm.imported_bookings` table. Verify the complete snapshot again.
6. Merge the reviewed migration and set production provider/connection variables
   to the verified production Neon branch. Deploy the pinned merged commit.
7. Verify both custom domains, authenticated reads/writes and client isolation.

## Integration credentials and recovery

Copied Calendar and Sheets tokens require the ORIGINAL encryption keys plus OAuth
client secrets. Missing secrets must be recovered securely or the provider must
be reconnected. Never replace an encryption key while retaining old ciphertext.
AI, GitHub, Vercel and Make features still require their respective private keys;
moving the database does not supply them or enable paid AI.

For a pre-cutover rollback, remove the Neon flag and redeploy the previous commit.
After production writes begin, first reconcile Neon-only records back to the old
database before changing the provider, to avoid losing new tasks or client edits.
Keep the source and a private export until post-cutover checks are complete.
