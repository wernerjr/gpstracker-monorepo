# GPS Tracker monorepo — CI/CD and deployment plan

Status: **prepared, not deployed**. No push, no provider changes, no secrets created or read, no product code changed.

## Target environment

- Prepared for **staging** as the first real target.
- **Production is blocked** until `apps/gpstracker/firestore.rules` stops allowing `read, write: if true` and an auth model is in place.
- Push to `main` deploys to `staging` by default. Production requires a manual `workflow_dispatch` with `target=production`, a passing guard, and required reviewers on the GitHub `production` environment.

## Deploy targets

| App | Build output | Target | Project |
|---|---|---|---|
| `@gpstracker/mobile-app` (Vite PWA) | `apps/gpstracker/dist` | Vercel static project | `gpstracker-mobile` (name to be created by owner) |
| `@gpstracker/dashboard` (Next.js 15) | `apps/dashboard/.next` → Vercel Build Output | Vercel Next.js project | `gpstracker-dashboard` (name to be created by owner) |

One provider, two projects: one token, one set of IDs, consistent preview/production behaviour. Vercel Git integration is intentionally **not** enabled; GitHub Actions builds from a frozen lockfile and uploads prebuilt output only (`vercel deploy --prebuilt`). Vercel system environment variables are unavailable at build time with `--prebuilt`; the apps only use `VITE_*` / `NEXT_PUBLIC_*`, which are supplied from Vercel project settings via `vercel pull`.

## Pipelines created

| File | Trigger | Purpose |
|---|---|---|
| `.github/workflows/ci.yml` | push/PR to `main`, manual | Node 24, pnpm from `packageManager`, `pnpm install --frozen-lockfile`, pnpm store cache, Turbo cache, `turbo run lint typecheck test build` |
| `.github/workflows/deploy.yml` | push to `main` (paths filtered), manual | Guard → mobile PWA → dashboard; per-app Vercel pull/build/prebuilt deploy; HTTP smoke test |
| `.github/workflows/rollback.yml` | manual only | Production rollback to a previous Vercel deployment, gated by a typed confirmation and `production` environment approval |

## Environment variables (names only — no values in this repo)

| Variable | App | Where set | How it reaches the build |
|---|---|---|---|
| `VITE_FIREBASE_API_KEY` | mobile | Vercel project `gpstracker-mobile`, Preview + Production | `vercel pull` in `deploy-mobile` |
| `VITE_FIREBASE_AUTH_DOMAIN` | mobile | same | same |
| `VITE_FIREBASE_PROJECT_ID` | mobile | same | same |
| `VITE_FIREBASE_STORAGE_BUCKET` | mobile | same | same |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | mobile | same | same |
| `VITE_FIREBASE_APP_ID` | mobile | same | same |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | dashboard | Vercel project `gpstracker-dashboard`, Preview + Production | `vercel pull` in `deploy-dashboard` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | dashboard | same | same |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | dashboard | same | same |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | dashboard | same | same |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | dashboard | same | same |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | dashboard | same | same |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | dashboard | same | same |
| `VERCEL_TOKEN` | pipeline | GitHub repository secret | read by Vercel CLI from `env` |
| `VERCEL_ORG_ID` | pipeline | GitHub repository variable | read by Vercel CLI from `env` |
| `VERCEL_PROJECT_ID_MOBILE` | pipeline | GitHub repository variable | mapped to `VERCEL_PROJECT_ID` |
| `VERCEL_PROJECT_ID_DASHBOARD` | pipeline | GitHub repository variable | mapped to `VERCEL_PROJECT_ID` |

CI uses the non-secret placeholders `gps-tracker-ci-placeholder` for the two `*_FIREBASE_PROJECT_ID` keys only to validate builds. They are not deploy values.

Firebase web config and the Google Maps browser key are public by design once bundled into client JavaScript; they are configuration, not server secrets. Never put a server-only credential behind `VITE_*` or `NEXT_PUBLIC_*`. Restrict the Maps key by HTTP referrer and the Firebase project by authorised domains.

## Prerequisites (owner-only)

1. Create two Vercel projects from the monorepo with these settings:

   | Setting | `gpstracker-mobile` | `gpstracker-dashboard` |
   |---|---|---|
   | Framework Preset | Vite / Other | Next.js |
   | Root Directory | `.` (repository root) | `.` (repository root) |
   | Install Command | `pnpm install --frozen-lockfile` | `pnpm install --frozen-lockfile` |
   | Build Command | `pnpm exec turbo run build --filter=@gpstracker/mobile-app...` | `pnpm exec turbo run build --filter=@gpstracker/dashboard...` |
   | Output Directory | `apps/gpstracker/dist` | `apps/dashboard/.next` |

   The trailing `...` in each filter includes `@gpstracker/types`. Verify output detection on the first preview deploy; if Vercel does not pick up `.next`, set the Output Directory explicitly in project settings.

2. Create a Vercel token with access to both projects; add it as GitHub secret `VERCEL_TOKEN`. Add `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_MOBILE`, `VERCEL_PROJECT_ID_DASHBOARD` as GitHub variables.
3. Add the `VITE_*` and `NEXT_PUBLIC_*` variables above in the corresponding Vercel projects, for Preview and Production. No values belong in GitHub Actions logs or this repository.
4. Create GitHub environments `staging` and `production`; add required reviewers to `production`.
5. Protect `main`: require the `CI` workflow to pass before merge; do not allow self-approval.
6. Replace the permissive Firestore rules with least-privilege rules and deploy them to Firebase. Add an auth model. Until this is done, production stays blocked by the guard in `deploy.yml`.
7. QA sign-off on a staging deployment before any production run.
8. Push the new `.github/` files to the repository. They were created in the workspace only; nothing was pushed.

## Deploy order

1. **CI gate** — merge to `main` only after `CI` is green (lint, typecheck, test, build from a clean frozen-lockfile install).
2. **Guard** — validate token/variables/project IDs; for `production`, fail if `apps/gpstracker/firestore.rules` still contains `allow read, write: if true`.
3. **Mobile PWA first** — pull Vercel env, build with frozen dependencies, deploy prebuilt, HTTP 200 smoke test.
4. **Dashboard second** — starts only after mobile succeeds (or is intentionally skipped); same pull/build/deploy/smoke sequence.
5. **Manual functional validation** on the preview URL before promoting anything to production.
6. **Production** — manual run with `target=production`, reviewer approval, then repeat validation on the production aliases.

Expected downtime: none for a healthy deploy; Vercel switches aliases atomically. Data loss: none expected. External dependencies: Vercel API, npm registry (`vercel@latest`), Firebase, Google Maps.

## Post-deploy validation

- Deployment URL returns HTTP 200 for both apps (automated).
- Mobile: PWA manifest and service worker are served; a tracking session can be recorded offline and synced to the staging `locations` collection.
- Dashboard: session list loads, distance/speed stats render, map draws the route with the Maps key.
- Vercel runtime logs show no new errors; Firebase Auth/Firestore rules reject unauthorised reads.
-Verify the deployed bundle contains the expected config keys without printing secret values.
- Confirm the custom-domain alias points to the new deployment. Error-rate/metric alerting is not configured yet — pending item.

## Rollback

- **Trigger**: failed smoke test, broken sync/map, wrong env target, or a rules regression.
- **Production**: run `.github/workflows/rollback.yml` with the previous Vercel deployment ID/URL, `confirm=ROLLBACK`, and environment approval. Equivalent CLI: `npx vercel@latest rollback <deployment-id|url> --timeout 5m`.
- **Undo a rollback**: `npx vercel@latest promote <deployment-id|url>`.
- **Staging**: redeploy the last known-good commit with `workflow_dispatch` rather than using `rollback` (Vercel rollback targets production deployments).
- **Data implications**: no schema migration is part of these builds, so Firestore needs no rollback. Records written by a bad build remain in `locations`; clean them up separately if they are invalid. Rules changes must be reverted independently in Firebase.

## Risks and blockers

| Item | Impact | Status |
|---|---|---|
| `apps/gpstracker/firestore.rules` = `allow read, write: if true` | Public read/write of all location data | **Production blocker**; guard fails production runs |
| No authentication layer | Any client can write session data | Blocker for production; needs Architect/PM decision |
| No Vercel projects, token, IDs or env values provisioned | Deploy jobs cannot authenticate/build | Owner action required |
| `vercel@latest` resolved at run time | Tooling can drift between deploys | Accept for first runs; pin a version after validation |
| 17 pre-existing lint warnings in mobile app | Noise, non-blocking | Tracked from migration; not introduced here |
| GitNexus index absent for this monorepo | No graph-based dependency cross-check of the release scope | Filesystem evidence only; offer to index |
| No real deploy or push performed | Nothing is live yet | Expected by request |

## Verification performed

Workflow files were written and reviewed against `package.json` (pnpm 12.23.0, Node >=24), `turbo.json`, both app manifests, the actual `import.meta.env` / `process.env` usages, and the current `firestore.rules`. Workflow execution was not run: no GitHub repository context, no credentials, and no deploy was authorised.
