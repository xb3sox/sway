# Runbook: release, rollback, kill switches

One page to ship YOVLO and to stop it safely. Every release job runs the full
test suite first and waits for approval on the `Production` environment.

## Release

### Web (site, API, dashboard)

1. Actions → **CI / Publish / Web** → Run workflow on `main`.
2. It runs `🧪 Tests`, then `🗄️ Migrate` (`publish-db.yml`), then `🚀 Publish`
   (`vercel build --prod` + `vercel deploy --prebuilt --prod`).
3. Approve the `Production` environment when asked.
4. Check: site loads, sign-in works, `/dashboard/sway` loads.

Never deploy web from Vercel or the CLI directly: that skips the migration and
the API can go live ahead of its schema.

### Database migrations

- Generate locally: `pnpm with-env pnpm -F @workspace/db db:generate`, commit the SQL in the same PR as the schema change.
- Applied only by `publish-db.yml` (`db:check`, then `db:migrate`), which Publish / Web calls first. Run **CI / Publish db** on its own only to migrate without a deploy.
- Write migrations additive (new nullable columns, new tables). The running web build must work on both the old and the new schema.

### Extension (Chrome Web Store, Edge Add-ons)

1. Bump `version` in `apps/extension/package.json` (stores reject a repeated version).
2. Actions → **CI / Publish / Extension** (`publish-extension.yml`) → Run workflow on `main`; approve `Production`.
3. **Version guard** runs first and fails the run if the version is not above the last `ext-v*` tag (`tooling/scripts/src/extension-version.mjs`). Fix: bump and rerun.
4. It builds both zips, keeps them 7 days as artifact `extension-<sha>`, and submits them with `wxt submit`.
5. After the submit it creates tag `ext-v<version>` and a GitHub Release with notes generated since the previous `ext-v*` tag and both zips attached. Releases are the changelog.
6. Store review takes hours to days; installed copies update on their own afterwards.

If the submit succeeded but the Release step failed, don't rerun the workflow (the store would reject the same version); create the tag and Release by hand from that commit.

## Rollback

| What      | How                                                                                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web       | Vercel dashboard → Deployments → previous production deployment → **Promote** (instant). Then revert the commit on `main` so the next publish doesn't bring it back.                        |
| Database  | No down migrations. Write a new forward migration that undoes the change and ship it through Publish / Web. Additive migrations rarely need this: roll back web only.                       |
| Extension | Stores can't roll back. Revert on `main`, bump the version above the bad one, run Publish / Extension. To stop behaviour sooner, use a kill switch. Chrome: you can also unpublish (below). |

## Kill switches

| Flag                 | Off means                                                                               |
| -------------------- | --------------------------------------------------------------------------------------- |
| `sway-automation`    | Every **Auto** action becomes **Ask** (swipe becomes **Off**). Nothing runs on its own. |
| `sway-photo-openers` | Photo-aware openers off; no photo is sent to an AI.                                     |

- The background re-reads both flags every minute (`chrome.alarms`, also with the panel closed) from `GET /api/sway/flags` (no cookies, no user data), and stores them. Every settings read, including the Tinder tab's next tick, applies them. The user's own settings are kept and come back when the flag is on again.
- A failed fetch, or a flag missing from the answer, keeps its last value, so an Off stays off.
- Code: `apps/extension/src/modules/sway/lib/kill-switches.ts`; tests: `kill-switch.test.ts`, `kill-switch-background.test.ts`, `remote-flags.test.ts`.

**How to flip:** set `SWAY_AUTOMATION=off` (or `SWAY_PHOTO_OPENERS=off`) in
the web app's environment and redeploy through `CI / Publish / Web`. The
public `GET /api/sway/flags` serves them (cached up to 60s); installs pick the
change up within about 2 minutes, with no store review and no usage-stats
opt-in needed. Set back to `on` (or remove) and redeploy to undo.

## Incidents

### Tinder changed its DOM

Signs: the panel banner "Tinder changed. Auto is paused. Drafts still work." (the DOM canary in `apps/extension/src/modules/sway/lib/canary.ts` paused auto after 3 failed checks in a row), `sway_selector_broken` events (`which` names the first failed selector), sync stops (empty Matches/Chats), sends not confirmed, swipes not landing, e2e or tester reports.

1. Flip `sway-automation` off (stops auto-swipe and auto-send for everyone, and shows the same banner) so users whose canary has not fired yet stop too.
2. Reproduce on tinder.com; fix the readers in `apps/extension/src/modules/sway/lib/tinder.ts` / `tinder-sync.ts`, with a test for the new markup.
3. Release the extension; flip the flag back on once the new version is live.

### AI provider outage

Drafts fail, nothing is sent: no AI, no draft. Auto tries the user's next provider in their saved order.

1. Confirm on the provider's status page and in Sentry (draft errors).
2. SWAY Cloud down: Premium users fall back to their other providers; nothing to ship. Post a status note if it lasts.
3. Photo provider misbehaving (bad notes, leaks): flip `sway-photo-openers` off.

### Store takedown or rejection

1. Read the store's notice; do not resubmit blindly.
2. Flip `sway-automation` off if the notice concerns automation, so installed copies stop acting.
3. Fix the cited policy (listing text, permissions, disclosures), bump the version, release, and answer the appeal with what changed.
4. Tell testers (`apps/extension/TESTERS.md`) what happened and what still works.

To unpublish yourself: Chrome Web Store dashboard → item → **Unpublish**; Edge Partner Center → **Unpublish**. Installed copies keep running; use the kill switches to stop them.
