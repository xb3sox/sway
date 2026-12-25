# Runbook: release, rollback, kill switches

One page to ship YOVLO and to stop it safely. Every release needs the full
test suite to pass first and waits for approval on the `Production` environment.

## Release

### Web (site, API, dashboard)

1. Risky change? Try it on staging before you merge (see **Staging** below).
2. Merge to `main`. When **CI / Tests** passes there, **CI / Publish / Web** starts by itself. To release without a merge, use Actions → **CI / Publish / Web** → Run workflow on `main`; that runs the tests first.
3. It runs `🗄️ Migrate staging`, then cancels older releases nobody approved, so only the newest one waits.
4. Approve the `Production` environment when asked (once). `🚀 Publish` then:
   1. builds on Vercel without going live (`vercel deploy --prod --skip-domain`);
   2. migrates the Production database;
   3. goes live (`vercel promote`) and checks the site answers.
5. Check: sign-in works, `/dashboard` loads.

Not ready to release? Leave it unapproved: the site and the Production database
stay as they are, and the next merge replaces it. Only the newest commit on
`main` can be released, so approving an older one fails without changing anything.
A merge during a release doesn't stop it: it finishes, then the newer one follows.

If the build fails, neither the database nor the site changed. If the migration
fails, the site didn't change: fix forward with a new migration. Vercel does the
build because its secret variables can't be read in GitHub Actions.

Never deploy web from Vercel or the CLI directly: that skips the migration and
the API can go live ahead of its schema. `apps/web/vercel.json` turns off
Vercel's own deploy of `main`; branches still get previews.

### Database migrations

- Generate locally: `pnpm with-env pnpm -F @workspace/db db:generate`, commit the SQL in the same PR as the schema change.
- Applied only by CI (`db:check`, then `db:migrate`): `publish-db.yml` for Staging, then Publish / Web for Production just before going live. Run **CI / Publish db** on its own only to migrate without a deploy.
- Write migrations additive (new nullable columns, new tables). The running web build must work on both the old and the new schema. Rename or drop in a later release, once no live build uses the old name.
- Two branches with the same migration number: release one, then delete and regenerate the other's on top of it. Merged as they are, a database can skip a table and still report success. Compare with `db:status` afterwards.

### Extension (Chrome Web Store, Edge Add-ons)

1. Bump `version` in `apps/extension/package.json` (stores reject a repeated version).
2. Pictures: run `node apps/extension/store-assets/src/capture.cjs --check`. Exit 1 names the store and site pictures to retake (`apps/extension/store-assets/README.md`); upload the new ones to both stores. CI does not run it. Also retake them if where Autopilot is available, or what the AI receives, changed.
3. Actions → **CI / Publish / Extension** (`publish-extension.yml`) → Run workflow on `main`; approve `Production`. The end-to-end tests must pass, and any ref but `main` skips `🚀 Publish`.
   - Owner, once: Settings → Environments → `Production` → Deployment branches and tags → **Selected branches and tags** → **Add deployment branch or tag rule** → Ref type **Branch**, name `main`.
4. **Version guard** runs first and fails the run if the version is not above the last `ext-v*` tag (`tooling/scripts/src/extension-version.mjs`). Fix: bump and rerun.
5. It builds both zips, keeps them 7 days as artifact `extension-<sha>`, and submits them with `wxt submit`.
6. After the submit it creates tag `ext-v<version>` and a GitHub Release with notes generated since the previous `ext-v*` tag and both zips attached. Releases are the changelog.
7. Store review takes hours to days; installed copies update on their own afterwards.

#### First upload to a store

The workflow only updates a store item that already exists. The first upload is by hand:

1. Run **CI / Publish / Extension** as above. It saves the artifact `extension-<sha>` before the submit step, so download it from the run page even if the submit fails for lack of store IDs.
2. Chrome Web Store dashboard → **New item** → upload `yovlo-<version>-chrome.zip`. Edge Partner Center → new extension → upload `yovlo-<version>-edge.zip`. Fill in both from `apps/extension/STORE.md`.
3. Add each store's item ID and API credentials as secrets in the `Production` environment (names: the `Publish!` step of `publish-extension.yml`).
4. Create tag `ext-v<version>` and a GitHub Release by hand for the commit you uploaded. Without the tag, the version guard lets the next run resubmit the same version, which the store rejects.

If the submit succeeded but the Release step failed, don't rerun the workflow (the store would reject the same version); create the tag and Release by hand from that commit.

#### Tell the live server which extension IDs to trust

Sign-out and deleting synced data answer 403 for an extension whose ID is not on
the server's list. Do this **before the first tester build goes out**, and
**again after the first store upload**, before the store version goes public.

`CHROME_EXTENSION_ID` and `EDGE_EXTENSION_ID` in the web app's environment
(Vercel → Production) each take one exact ID or several split by commas. An entry
that is not exactly 32 letters a to p is ignored; wildcards never work.

| When                                 | `CHROME_EXTENSION_ID`                                | `EDGE_EXTENSION_ID` |
| ------------------------------------ | ---------------------------------------------------- | ------------------- |
| Before the first tester build        | `jcipdmeieaplhibkgalhhiionckhhmel`                   | empty               |
| After the first store upload         | `jcipdmeieaplhibkgalhhiionckhhmel,<Chrome store ID>` | `<Edge store ID>`   |
| When no tester uses the beta anymore | `<Chrome store ID>`                                  | `<Edge store ID>`   |

1. Set the values, then redeploy through **CI / Publish / Web**: a change does nothing until then.
2. Check with that build: sign in, turn **Sync to my account** on and off, sign out. No error may show.

- The beta ID is the same in Chrome and Edge. It comes from the public key in `apps/extension/src/config/beta.ts`. Make tester zips with `build:beta` only: any other unpacked build gets a random ID.
- Store IDs: Chrome Web Store dashboard → item → its 32-letter ID; Edge → the ID in the listing's address or on `edge://extensions`, **not** `EDGE_PRODUCT_ID`.
- The GitHub secret `CHROME_EXTENSION_ID` is a different thing: `wxt submit` uploads to it, so it holds only the one Chrome store ID, never a list.
- Never upload a `-beta` zip to a store: it carries the beta key. The publish workflow builds without it.

## Staging

Staging has its own database, so a bad migration breaks staging, not users.
**CI / Publish / Web** migrates it before it asks for the Production approval;
to look at a build there first, see [Try a build on staging](#try-a-build-on-staging).

### Owner setup (one time)

1. **Staging database**: a separate Postgres (same provider and region as
   production). Use its **transaction pooler** URL for the app (Supabase: port
   `6543`; Neon: the `-pooler` host). Migrations can use the same URL.
   Production is on **Supabase**; the free plan allows 2 projects, so
   staging is the Neon project `yovlo-staging` (Postgres 17, AWS us-east-1,
   database `yovlo`; owner, 2026-12-20). Copy its pooled URL (host has
   `-pooler`) from the Neon console → Connect.
2. **GitHub environment `Staging`**: Settings → Environments → New environment
   `Staging`. Add secret `DATABASE_URL` (the staging URL). No required
   reviewers, so staging deploys don't wait. Keep `Production` as it is, with
   its own `DATABASE_URL` and required reviewers.
3. **Vercel preview env**: Vercel → Project → Settings → Environment
   Variables → **Preview**: set `DATABASE_URL` to the staging URL and copy the
   other production variables with staging values (`URL` = the staging domain,
   test keys for billing and email). Optional: Settings → Domains → add
   `staging.<domain>` and assign it to a `staging` branch.

### Database pooling on serverless

`packages/db/src/server.ts` picks client options in `src/lib/pool.ts`
(tests: `pool.test.ts`):

| Setting                      | Rule                                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `max` (connections/instance) | `DATABASE_POOL_MAX` if set, else `3` on Vercel (`VERCEL` set), else `10`.                                  |
| `prepare` (prepared stmts)   | Off when `DATABASE_POOL_MODE=transaction`, or the URL uses port `6543` or a `-pooler.` host. On otherwise. |

Set `DATABASE_POOL_MODE=session` to force prepared statements back on (direct
connection or session pooler on a non-standard port).

**Load check** (staging, after deploy): 50 concurrent requests must show no
`too many connections` / `remaining connection slots` errors.

```bash
npx autocannon -c 50 -d 30 https://<staging-host>/api/yovlo/flags
# a route that hits the database, e.g. a signed-in API call:
npx autocannon -c 50 -d 30 -H "cookie: <session cookie>" https://<staging-host>/api/<db-route>
```

Pass: `0` non-2xx/errors in the autocannon summary, and no connection errors
in Vercel runtime logs or the database dashboard.

### Try a build on staging

Publish / Web migrates the Staging database by itself. To try a build on
staging first: run **CI / Publish db** for `Staging`, push to a branch so Vercel
builds a preview (Preview env = staging database), check it, then run
**CI / Publish / Web** for production.

## Rollback

| What      | How                                                                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web       | Vercel dashboard → Deployments → previous production deployment → **Instant Rollback**. Then revert the commit on `main` so the next publish doesn't bring it back, but keep its migration files. |
| Database  | No down migrations. Write a new forward migration that undoes the change and ship it through Publish / Web. Additive migrations rarely need this: roll back web only.                             |
| Extension | Stores can't roll back. Revert on `main`, bump the version above the bad one, run Publish / Extension. To stop behaviour sooner, use a kill switch. Chrome: you can also unpublish (below).       |

### Limits after a migration

- A web rollback does not roll back the database, so old code runs on the new schema. Safe only if every migration since that build was additive. Example: `0019` renamed two tables, so a build from before it breaks.
- A rolled-back deployment keeps the environment variables it was built with. A kill switch you set after that build is on again: flip it with a new publish.
- On Vercel's Hobby plan you can only go back to the one previous deployment.
- Restoring a backup is not a rollback: it loses everything written since the backup. The migration journal goes back too, so the next Publish / Web applies the later migrations again.

## Backup and restore

### Daily backup

- **Supabase Pro daily backups** (owner switches this on; kept 7 days; see Dashboard → Database → Backups). The project is unavailable while one is restored.
- **Manual encrypted dump**: daily until Pro is on, and before a risky migration. Keep the file off this repository and off the machine that made it. Keep the passphrase in your password manager.

Run in Git Bash with Docker on. `<passphrase-file>` is a file holding only the passphrase. Paste the Supabase **Session pooler** URL (port `5432`, Dashboard → Connect) after `read`, so it stays out of shell history.

```bash
set -o pipefail
read -rs DB_URL && export DB_URL
PASSFILE=<passphrase-file>
FILE=yovlo-$(date +%F-%H%M).dump.gpg
docker run --rm -e DB_URL postgres:18-alpine sh -c 'pg_dump "$DB_URL" -Fc --no-owner --no-privileges -n public -n drizzle' |
  gpg --batch --pinentry-mode loopback --passphrase-file "$PASSFILE" --symmetric --cipher-algo AES256 -o "$FILE" && echo OK
```

No `OK` means no backup: delete the file and run it again.

### Restore into a throwaway database

In the same shell. Use a new container each time.

```bash
docker run -d --name yovlo-restore -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18-alpine
until docker exec yovlo-restore pg_isready -q -h 127.0.0.1; do sleep 1; done
docker exec yovlo-restore createdb -U postgres yovlo
docker exec yovlo-restore psql -U postgres -d yovlo -c 'DROP SCHEMA public'
gpg --batch --pinentry-mode loopback --passphrase-file "$PASSFILE" -d "$FILE" |
  docker exec -i yovlo-restore pg_restore -U postgres -d yovlo --no-owner --no-privileges --single-transaction && echo OK
```

The dump creates the `public` schema itself, hence the `DROP SCHEMA` on the empty database first.

### Check it

Right after the dump, compare row counts, constraints, indexes, sequences, triggers, functions, enums and the migration journal:

```bash
cat > check.sql <<'SQL'
SELECT 'rows ' || table_schema || '.' || table_name || ' ' || (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
  FROM information_schema.tables WHERE table_schema IN ('public','drizzle') AND table_type = 'BASE TABLE' ORDER BY 1;
SELECT 'constraint ' || conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid)
  FROM pg_constraint WHERE connamespace::regnamespace::text IN ('public','drizzle') AND contype <> 'n' ORDER BY 1;
SELECT 'index ' || indexdef FROM pg_indexes WHERE schemaname IN ('public','drizzle') ORDER BY 1;
SELECT 'sequence ' || schemaname || '.' || sequencename || ' ' || coalesce(last_value::text, '-') FROM pg_sequences WHERE schemaname IN ('public','drizzle') ORDER BY 1;
SELECT 'journal ' || count(*) || ' ' || max(created_at) FROM drizzle.__drizzle_migrations;
SELECT 'trigger ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  WHERE NOT t.tgisinternal AND c.relnamespace::regnamespace::text = 'public' ORDER BY 1;
SELECT 'function ' || oid::regprocedure || ' ' || md5(prosrc) FROM pg_proc WHERE pronamespace::regnamespace::text = 'public' ORDER BY 1;
SELECT 'enum ' || enumtypid::regtype || ' ' || string_agg(enumlabel, ',' ORDER BY enumsortorder) FROM pg_enum GROUP BY enumtypid ORDER BY 1;
SQL
docker run --rm -i -e DB_URL postgres:18-alpine sh -c 'psql "$DB_URL" -At -v ON_ERROR_STOP=1' < check.sql > source.txt
docker exec -i yovlo-restore psql -U postgres -d yovlo -At -v ON_ERROR_STOP=1 < check.sql > restored.txt
diff source.txt restored.txt && echo SAME
```

On a live database, rows written after the dump show as differences. Then remove the copy, which holds real user data:

```bash
docker rm -fv yovlo-restore
```

### Real recovery

If Supabase has a daily backup from before the damage, restore that from the dashboard. Otherwise restore a dump into a new, empty database (`NEW_URL`, entered like `DB_URL`), then switch `DATABASE_URL` to it and publish:

```bash
set -o pipefail
PASSFILE=<passphrase-file>
FILE=<dump-file>
read -rs NEW_URL && export NEW_URL
docker run --rm -e NEW_URL postgres:18-alpine sh -c 'psql "$NEW_URL" -c "DROP SCHEMA public"' &&
  gpg --batch --pinentry-mode loopback --passphrase-file "$PASSFILE" -d "$FILE" |
  docker run --rm -i -e NEW_URL postgres:18-alpine sh -c 'pg_restore -d "$NEW_URL" --no-owner --no-privileges --single-transaction' &&
  docker run --rm -e NEW_URL postgres:18-alpine sh -c 'psql "$NEW_URL" -c "DELETE FROM session"' && echo OK
```

Keep the `&&`: each step runs only if the one before it worked. No `OK` means stop. An error on `DROP SCHEMA` means the target is not empty: nothing was changed, check the URL.

Set the new database's transaction pooler URL (port `6543`) as `DATABASE_URL` in both the GitHub `Production` environment (migrations) and Vercel Production (the app), then run **CI / Publish / Web**.

The `DELETE FROM session` line signs everyone out, so sessions ended after the backup don't come back. Then redo account deletions and bans made since the backup, and check Stripe for payments since then.

### Time measured

Drill on 2026-12-24, local Postgres 18, 16 app tables, about 2,400 fake rows: dump and encrypt 1.3 s, start the throwaway database 3.6 s, decrypt and restore under 2 s, about 8 s from dump to checked copy; counts, constraints, indexes, sequences and journal matched. This says nothing about production size or network speed: time the first real restore and write it here.

Repeated on 2026-12-25 with 2,000 fake users: backup 6 s, restore with a new container 13 s, recovery after deleting users 4 s, all tables the same.

**Not tested:** Supabase (as source or target), Postgres 17, and Supabase's own backup restore.

### Not covered

- Uploaded pictures (Supabase Storage). Neither backup holds the files.
- Environment variables and secrets. Keep a copy of `BETTER_AUTH_SECRET`: two-factor logins need the same one.
- Data that never leaves the user's device (names, chats, places).

## Kill switches

| Flag                  | Off means                                                                               |
| --------------------- | --------------------------------------------------------------------------------------- |
| `yovlo-automation`    | Every **Auto** action becomes **Ask** (swipe becomes **Off**). Nothing runs on its own. |
| `yovlo-photo-openers` | Photo-aware openers off; no photo is sent to an AI.                                     |

- The background re-reads both flags every minute while an action is saved on **Auto** or photo openers are on, else every 15 minutes, and at once when a setting changes that (`chrome.alarms`, also with the panel closed) from `GET /api/yovlo/flags` (no cookies, no user data), and stores them. Every settings read, including the Tinder tab's next tick, applies them. The user's own settings are kept and come back when the flag is on again.
- A failed fetch, or a flag missing from the answer, keeps its last value, so an Off stays off.
- Code: `apps/extension/src/modules/yovlo/lib/kill-switches.ts`; tests: `kill-switch.test.ts`, `kill-switch-background.test.ts`, `remote-flags.test.ts`.

**How to flip:**

1. Vercel → Settings → Environment Variables → Production: set `YOVLO_AUTOMATION=off` (or `YOVLO_PHOTO_OPENERS=off`). Only `on` and `off` are valid: anything else fails the build.
2. Actions → **CI / Publish / Web** → Run workflow on `main`, approve `Production`. A variable change only reaches a new deployment. This releases the newest commit on `main`, so anything merged and unreleased ships too.
3. Set back to `on` (or remove) and publish again to undo.

**How long:** plan on about 10 minutes, not seconds. The run took 6 minutes on 2026-12-15, plus the time you take to approve. After it goes live, allow 1 more minute: `GET /api/yovlo/flags` is never cached and every extension with something to stop reads it every minute. A computer that is asleep or a closed browser gets it when it wakes or opens. No store review or usage-stats opt-in is needed.

### Autopilot in the EU, EEA and UK

Off by default: there, and where the country is unknown, the panel offers only Copilot (#367, waiting for counsel in #183). The same answer carries it as `yovlo-automation-region`; `yovlo-automation` is off there too, so versions without the region answer stop as well.

- **Lift it:** set `YOVLO_AUTOMATION_EU_UK=on` in Vercel → Production and publish as above. No store version is needed. People moved to Copilot turn Autopilot on again themselves.
- **Restrict again:** set it to `off` (or remove it) and publish.
- `YOVLO_AUTOMATION=off` still stops everyone, lifted or not.
- Never make this answer cacheable: one country's answer would reach another. Every check therefore runs a function (one a minute for each open browser with something automatic or photo openers on, else one every 15 minutes); watch the usage as installs grow.
- **Rolling back** to a deployment from before this rule switches automatic actions off for everyone on a version that knows the rule, within an hour, and stops protecting older versions.

## Launch switches: store link and Plus

Both start closed. Set them in Vercel → Settings → Environment Variables → **Production**, then run **CI / Publish / Web**: the values are built in, so a change only reaches a new deployment.

| Variable                                                     | Set it                                                                                                   | Not set                                                        |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `NEXT_PUBLIC_CHROME_STORE_URL`, `NEXT_PUBLIC_EDGE_STORE_URL` | To the full `https://` listing URL, once that listing is public. One is enough.                          | Every main button joins the waitlist.                          |
| `NEXT_PUBLIC_BILLING_PLUS_ON_SALE`                           | To exactly `on`, once the billing setup in `apps/extension/STORE.md` is done and a test purchase worked. | No trial, Subscribe or Upgrade; the server refuses a checkout. |

- To stop sales, set `NEXT_PUBLIC_BILLING_PLUS_ON_SALE=off` (or remove it) and publish again. People who already pay keep Plus, the billing portal and cancel; webhooks keep working. A checkout page that is already open can still be paid.
- Alert "A payment came in while its account was deleted": the subscription was canceled by itself. Open that customer in Stripe and refund what was paid. If the log says `Check cus_…`, Stripe did not answer: cancel there by hand first.
- **Rolling back:** a deployment from before this switch existed (#358) ignores it and accepts checkouts again. Do not roll back past it while Plus is off; if you must, archive the Plus prices in Stripe first, so no new checkout can start.
- The panel reads the switch from `GET /api/yovlo/cloud` and shows no prompt without a clear yes.

## Waitlist

- **Export:** sign in as an admin and use **Download waitlist (CSV)** on `/admin`.
- **Retention:** entries older than `WAITLIST_RETENTION_MONTHS` (`packages/api/src/modules/waitlist/queries.ts`) are deleted daily by the Vercel cron in `apps/web/vercel.json`, and on each signup. The cron needs `CRON_SECRET` (a long random value) in Vercel's Production variables; without it `/api/waitlist/cleanup` answers 401.
- **Leaving by email:** the privacy policy lets people leave by writing to `privacy@yovlo.co`: delete their row the same day.
- **Contact messages:** on the first day of each month, delete messages older than 12 months from the mailbox. The privacy policy promises it.
- **Launch email:** send it with Resend from the export (owner, 2026-12-25). Another tool must first be named in the privacy policy. Put each row's `unsubscribe_url` in that person's email, visibly. The text and design are in the `waitlist-launch` template (`packages/email`).

## Email limits

Every email the site sends is counted in the `email_limit` table
(`packages/auth/src/lib/email-budget.ts`), across all servers.

| Limit                                | Value                                    |
| ------------------------------------ | ---------------------------------------- |
| Requests from one network            | a third of each pool a day (15)          |
| Emails to one mailbox, one network   | 4 in 15 minutes                          |
| Emails a day (UTC)                   | `EMAIL_DAILY_LIMIT`, default 90, min. 10 |
| Contact and uninstall forms together | 10% of the day, from the sign-up pool    |
| Invitations by one person            | 20 a day, over all their organizations   |
| Invitations together                 | half of the sign-up pool (22)            |

- The day is two equal pools. **sign-up**: new accounts, confirmations, email
  changes, account deletion, invitations, forms. **sign-in**: links, codes and
  password resets. A full pool never touches the other. Password, passkey and
  Google sign-in never depend on these limits.
- The default fits a plan with 100 emails a day. After a plan change, set
  `EMAIL_DAILY_LIMIT` in Vercel about 10% under the new limit and redeploy.
- At 70% of a pool, `CONTACT_EMAIL` gets one alert.
- A request takes its place whether or not its address has an account, so the
  count can be higher than the emails sent.
- Only the network limit, the forms, inviting people and changing one's own email (both steps)
  say no. Past any other limit the page answers as usual and no email goes out
  ("not sent" in the logs); links and codes already sent keep working. "I got
  no email" on a busy day usually means this, and the sign-in pages always say
  it can happen. Deleting an account and resending a confirmation from the
  settings don't say it.
- If a sign-up or an address change fails on our side, the page says "We can't
  send emails right now", nothing is stored. The try still counts.
- If the counts are locked for half a second, or one query takes a second,
  emails are refused with "We can't send emails right now" and passwords keep
  working. If the database doesn't answer at all, sign-in waits too: see the
  status check below.
- **Capacity:** three networks together can fill a pool before 00:00 UTC. If
  that gets close, the owner has two options: a bigger email plan (then raise
  `EMAIL_DAILY_LIMIT`), or a rate rule on `/api/auth/*` in Vercel → Firewall.
- **On an alert:** compare with new users in the admin area. A normal busy day:
  raise the plan and the variable. Abuse: block the address in Vercel →
  Firewall.
- Give everyone a fresh day:
  `delete from email_limit where key in ('sign-up', 'sign-in', 'invitations');`
- A shared network (an office, a school) that used up its share waits until
  00:00 UTC. To let every network start again:
  `delete from email_limit where key like 'network:%';`
- To let everybody who reached their own limit invite again today:
  `delete from email_limit where key like 'inviter:%';`

## Monitoring and paging

An external uptime monitor (owner sets it up, #178) checks every 1–5 minutes:

| Check          | URL                           | Healthy                        |
| -------------- | ----------------------------- | ------------------------------ |
| Landing page   | `https://<domain>/`           | HTTP 200                       |
| API + database | `https://<domain>/api/status` | HTTP 200 and `{"status":"ok"}` |

`/api/status` returns 503 `{"status":"down"}` when the database ping fails.
Alert after 2 failed checks in a row, so one slow response pages no one.

**Tool: UptimeRobot, free plan** (owner, 2026-12-20; Better Stack signup was
closed). Setup:

1. uptimerobot.com → **New monitor** → HTTP(s) → `https://<domain>/`, every
   5 minutes.
2. Second monitor: Keyword → `https://<domain>/api/status`, keyword
   `"status":"ok"`, alert when the keyword is missing.
3. Alert contacts: your email and the UptimeRobot phone app (push).
4. Pause a monitor during planned maintenance so it pages no one.

**Failure alerts: Sentry** (server only; the browser never loads it). Without
`SENTRY_DSN` nothing is sent and errors only go to the Vercel log. With it,
each failure sends what [sub-processors](subprocessors.md) lists and a short
fixed text that says what broke; the error's own message stays in the Vercel
log. Repeats are held back. An event with the tag `limit: reached` means later
failures may be missing: read the Vercel log.

Owner setup (one time):

1. sentry.io → free plan, **EU** data region → new project, platform
   **Next.js**. Skip its install wizard. In the project's
   **Security & Privacy** settings turn on the option that stops storing IP
   addresses.
2. Copy the DSN (Project settings → **Client Keys**). In Vercel →
   Environment Variables add `SENTRY_DSN` for **Preview**, then redeploy.
   Add it to **Production** only after the privacy policy names Sentry.
3. **Monitors → Alerts** → create five alerts, one per row below:
   When **An event or issue activity is captured**; If **Tagged event**
   `area` equals the tag; Then **Notify on preferred channel** → you (email);
   Throttling **30 minutes**. Do not use "A new issue is created" alone: it
   stays silent when an old failure comes back.

| Alert         | `area`     | Trigger it on staging (Preview values, then redeploy)                        |
| ------------- | ---------- | ---------------------------------------------------------------------------- |
| Server error  | `server`   | Wrong password in `DATABASE_URL`; open `/api/status`                         |
| Sign-in       | `sign-in`  | Wrong `GOOGLE_CLIENT_SECRET`; sign in with Google                            |
| Email         | `email`    | Wrong `RESEND_API_KEY`; ask for a password reset                             |
| Cloud drafts  | `drafts`   | Wrong `OPENAI_API_KEY`; ask for a Cloud draft with a YOVLO Plus test account |
| Payment event | `payments` | Wrong `STRIPE_WEBHOOK_SECRET`; buy a plan with a Stripe test card            |

A payment event with a bad signature alerts only if Stripe confirms that it
created the event, so `STRIPE_SECRET_KEY` must be allowed to read events.
Other bad signatures are refused without an alert.

Test the server error last, since nothing else works without the database.
One email per row must arrive within 10 minutes. Put the right values back and
redeploy.

**Page speed:** no real-user tracking during the beta (too few visitors for
useful numbers; Vercel Speed Insights needs a paid plan). Before a release
that touches the website, run Lighthouse (phone) on `/`, `/ar` and
`/auth/login` and compare with the last numbers in #290. Revisit real-user
tracking at store launch.

**Who is paged:** the owner, by email and phone push from the monitor app, and
by email from Sentry.
There is no second on-call yet.

**An email did not arrive:** search the runtime logs for `Failed to send email`.
The line names the template, the id shared by every line about that email, and
the provider's code. Links in emails always lead to `NEXT_PUBLIC_URL`.

**Escalation:**

1. Alert fires: open the Vercel deployment and its runtime logs. A recent deploy is the usual cause; roll back (see Rollback).
2. `/api/status` down but the landing page up: check the database provider's status page and the pool settings (see Database pooling on serverless).
3. Not fixed within 30 minutes: post a status note to testers (`apps/extension/TESTERS.md`).
4. Write a short note under Incidents with the cause and the fix.

## Incidents

### Tinder changed its DOM

Signs: the panel banner "Tinder changed. Auto is paused. Drafts still work." (the DOM canary in `apps/extension/src/modules/yovlo/lib/canary.ts` paused auto after 3 failed checks in a row), `yovlo_selector_broken` events (`which` names the first failed selector), sync stops (empty Matches/Chats), sends not confirmed, swipes not landing, e2e or tester reports.

1. Flip `yovlo-automation` off (stops auto-swipe and auto-send for everyone, and shows the same banner) so users whose canary has not fired yet stop too.
2. Reproduce on tinder.com; fix the readers in `apps/extension/src/modules/yovlo/lib/tinder.ts` / `tinder-sync.ts`, with a test for the new markup.
3. Release the extension; flip the flag back on once the new version is live.

### AI provider outage

Drafts fail, nothing is sent: no AI, no draft. Auto tries the user's next provider in their saved order.

1. Confirm on the provider's status page and, for YOVLO Cloud, in the Vercel runtime logs.
2. YOVLO Cloud down: `/api/yovlo/draft` answers 503 and alerts (`drafts`); YOVLO Plus users fall back to their other providers, or read that the problem is on our side. Cloud stays on; nothing to ship. Failed drafts are not counted against users; after 10 failures in 10 minutes a user gets 503 without the provider being called, and automatic drafting waits up to 15 minutes between tries. Post a status note if it lasts.
3. Photo provider misbehaving (bad notes, leaks): flip `yovlo-photo-openers` off.

### Someone cannot delete their account, but their subscription is over

An account or organization stays while its subscription can still charge. If our database missed the end of it (a lost webhook), deletion is refused although Stripe says **Canceled**.

1. Compare. In the database (read only), with the id of the user or organization:

   ```sql
   SELECT c.provider, c.external_id AS customer, s.external_id AS subscription, s.status, s.period_ends_at
     FROM customer c JOIN subscription s ON s.customer_id = c.id
    WHERE c.reference_id = '<id>';
   ```

   Open that `cus_…` in Stripe. Every status except `canceled` and `incomplete_expired` blocks deletion. If Stripe also shows the subscription as open, nothing is wrong: the person cancels it first.

2. Stripe says canceled, we do not: find `customer.subscription.deleted` for that `sub_…` in Stripe → Webhooks → our endpoint → Event deliveries and press **Resend** (possible for 15 days). We then read the current status from Stripe and save it. Older than that: add any metadata to the canceled subscription in Stripe; this sends a new `customer.subscription.updated`, which does the same.
3. Run the query again. When it says `canceled`, ask the person to delete again. If the resend failed, its answer and the Vercel runtime logs say why; other people may be affected too.
4. `provider` is one we no longer use: no webhook will come. Make sure in that provider's own dashboard that the subscription is over, or cancel it there. Take a [backup](#backup-and-restore), then change only that row: `UPDATE subscription SET status = 'canceled' WHERE external_id = '<subscription>';` must report one row. Never delete the row: it records that the free trial was used.

### Store takedown or rejection

1. Read the store's notice; do not resubmit blindly.
2. Flip `yovlo-automation` off if the notice concerns automation, so installed copies stop acting.
3. Fix the cited policy (listing text, permissions, disclosures), bump the version, release, and answer the appeal with what changed.
4. Tell testers (`apps/extension/TESTERS.md`) what happened and what still works.

To unpublish yourself: Chrome Web Store dashboard → item → **Unpublish**; Edge Partner Center → **Unpublish**. Installed copies keep running; use the kill switches to stop them.
