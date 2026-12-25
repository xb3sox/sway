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

### Extension (Chrome Web Store, Edge Add-ons)

1. Bump `version` in `apps/extension/package.json` (stores reject a repeated version).
2. Actions → **CI / Publish / Extension** (`publish-extension.yml`) → Run workflow on `main`; approve `Production`.
3. **Version guard** runs first and fails the run if the version is not above the last `ext-v*` tag (`tooling/scripts/src/extension-version.mjs`). Fix: bump and rerun.
4. It builds both zips, keeps them 7 days as artifact `extension-<sha>`, and submits them with `wxt submit`.
5. After the submit it creates tag `ext-v<version>` and a GitHub Release with notes generated since the previous `ext-v*` tag and both zips attached. Releases are the changelog.
6. Store review takes hours to days; installed copies update on their own afterwards.

If the submit succeeded but the Release step failed, don't rerun the workflow (the store would reject the same version); create the tag and Release by hand from that commit.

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

| What      | How                                                                                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web       | Vercel dashboard → Deployments → previous production deployment → **Promote** (instant). Then revert the commit on `main` so the next publish doesn't bring it back.                        |
| Database  | No down migrations. Write a new forward migration that undoes the change and ship it through Publish / Web. Additive migrations rarely need this: roll back web only.                       |
| Extension | Stores can't roll back. Revert on `main`, bump the version above the bad one, run Publish / Extension. To stop behaviour sooner, use a kill switch. Chrome: you can also unpublish (below). |

## Kill switches

| Flag                  | Off means                                                                               |
| --------------------- | --------------------------------------------------------------------------------------- |
| `yovlo-automation`    | Every **Auto** action becomes **Ask** (swipe becomes **Off**). Nothing runs on its own. |
| `yovlo-photo-openers` | Photo-aware openers off; no photo is sent to an AI.                                     |

- The background re-reads both flags every minute (`chrome.alarms`, also with the panel closed) from `GET /api/yovlo/flags` (no cookies, no user data), and stores them. Every settings read, including the Tinder tab's next tick, applies them. The user's own settings are kept and come back when the flag is on again.
- A failed fetch, or a flag missing from the answer, keeps its last value, so an Off stays off.
- Code: `apps/extension/src/modules/yovlo/lib/kill-switches.ts`; tests: `kill-switch.test.ts`, `kill-switch-background.test.ts`, `remote-flags.test.ts`.

**How to flip:** set `YOVLO_AUTOMATION=off` (or `YOVLO_PHOTO_OPENERS=off`) in
the web app's environment and redeploy through `CI / Publish / Web`. The
public `GET /api/yovlo/flags` serves them (cached up to 60s); installs pick the
change up within about 2 minutes, with no store review and no usage-stats
opt-in needed. Set back to `on` (or remove) and redeploy to undo.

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

**Page speed:** no real-user tracking during the beta (too few visitors for
useful numbers; Vercel Speed Insights needs a paid plan). Before a release
that touches the website, run Lighthouse (phone) on `/`, `/ar` and
`/auth/login` and compare with the last numbers in #290. Revisit real-user
tracking at store launch.

**Who is paged:** the owner, by email and phone push from the monitor app.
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
2. YOVLO Cloud down: YOVLO Plus users fall back to their other providers; nothing to ship. Post a status note if it lasts.
3. Photo provider misbehaving (bad notes, leaks): flip `yovlo-photo-openers` off.

### Store takedown or rejection

1. Read the store's notice; do not resubmit blindly.
2. Flip `yovlo-automation` off if the notice concerns automation, so installed copies stop acting.
3. Fix the cited policy (listing text, permissions, disclosures), bump the version, release, and answer the appeal with what changed.
4. Tell testers (`apps/extension/TESTERS.md`) what happened and what still works.

To unpublish yourself: Chrome Web Store dashboard → item → **Unpublish**; Edge Partner Center → **Unpublish**. Installed copies keep running; use the kill switches to stop them.
