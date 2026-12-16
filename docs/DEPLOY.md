# Deploying Lore (Vercel)

Nothing here has been run for you: no repository, project, deployment or paid service exists. **Do not deploy without your own decision.** A beta deployment needs **no environment variables at all**; it is a static-first Next.js app and guest mode is entirely in the browser.

## Three configurations
| | Local dev | Private beta (recommended first deploy) | Public production |
|---|---|---|---|
| `NEXT_PUBLIC_LORE_CHANNEL` | unset (= `development`) | `beta` (also the default of any production build) | `production` |
| Cloud (accounts, sync, sharing, OAuth) | on if Supabase vars are set | **off**, even if Supabase vars exist | **off** until `NEXT_PUBLIC_LORE_CLOUD=verified` |
| Supabase / OAuth vars | optional | leave unset | only after `docs/SUPABASE.md` live checks pass |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | the beta URL (sitemap, OG, canonical) | the public URL |
| Access control | n/a | Vercel Deployment Protection (password or SSO) on the project | none |
| CSP / HSTS | CSP off in dev | on | on |

Private beta = a Vercel project with Deployment Protection enabled, so only people you invite can open it. That is the safest way to collect real-user feedback before anything is public.

## 1. Build locally first
Runtime: Node.js **24.x** everywhere (`.nvmrc`, `engines`, CI, and the Vercel project setting).
```bash
npm ci && npx tsc --noEmit && npm run lint && npm test && npm run build
```
The app builds and starts with **no** environment variables (checked: `next build` and `next start` with an empty environment).

## 2. Variables (Vercel → Settings → Environment Variables)
| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | all | canonical URLs, sitemap, OG (no trailing slash) |
| `NEXT_PUBLIC_LORE_CHANNEL` | all | `beta` or `production` |
| `NEXT_PUBLIC_LORE_CLOUD` | all | `verified` only after live Supabase checks |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | all | accounts (inert while cloud is off) |
| `SUPABASE_SERVICE_ROLE_KEY`, `TOKEN_ENCRYPTION_KEY`, `GITHUB_OAUTH_*` | **server only** | account deletion, GitHub integration |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | server only | shared rate limiting (free tier works; optional) |
`NEXT_PUBLIC_*` values are compiled into the build, so change them **before** building. Never prefix a secret with `NEXT_PUBLIC_`.

## Exact steps for the private beta (done for project `lore` on 2026-12-16; kept as the repeatable recipe)
1. Vercel dashboard → Add New → Project → import `Mr-cmd-pip/Lore` (framework Next.js, defaults; leave Build/Output settings alone). **Before the first deploy** add Environment Variables for Production and Preview: `NEXT_PUBLIC_LORE_CHANNEL=beta` and `NEXT_PUBLIC_SITE_URL=https://<your-project>.vercel.app` (no trailing slash; use the real URL, or your custom domain once attached). Add **no** Supabase, OAuth, token or Upstash variables.
2. Project → Settings → Deployment Protection → enable *Vercel Authentication* (or password protection) for all deployments, so only invited people can open the beta.
3. Deploy. If you learn the final URL only afterwards, update `NEXT_PUBLIC_SITE_URL` and **redeploy** (it is compiled into the build; it drives canonical URLs, sitemap, OG and the https-only `upgrade-insecure-requests` directive).
4. Walk the post-deploy checklist below, then invite testers to use Help & feedback.
No backend credentials are needed: the production build and server start were verified from a fresh clone with an empty environment.

## 3. Deploy (when you decide to)
1. Push to a Git remote you create, then import it in Vercel; or run `vercel` for a preview. Framework preset: Next.js; defaults are correct (`npm run build`).
2. Turn on Deployment Protection for the private beta.
3. Set `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_LORE_CHANNEL=beta`, redeploy.

## 4. After deploy
- `/`, `/privacy`, `/help`, `/wrapped/demo`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image` respond; an unknown path shows the Lore 404 page.
- `curl -I` shows CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`.
- Import a sample file with DevTools → Network open: only same-origin requests.
- Settings shows accounts as unavailable; `/login` explains why; `/r/anything` says the link is unavailable.
- Check on a phone: top navigation scrolls, import and the viewer fit without horizontal scroll.

## Rollback
- **Vercel:** Deployments → pick the previous good deployment → Promote to Production (instant, no rebuild), or `vercel rollback`.
- **Git:** `git revert <commit>` and push; never force-push main.
- **Data:** user data lives only in each person's browser, so a rollback cannot lose it. A schema or Dexie-style migration is not involved (IndexedDB DB `rewind` is unchanged since v0.1).
- **Bad cloud config:** unset `NEXT_PUBLIC_LORE_CLOUD` and redeploy; all cloud features turn off.

## Known limits
- `script-src` keeps `'unsafe-inline'` (see `docs/SECURITY.md`).
- In-app rate limits are per-instance unless Upstash is configured; add Vercel Firewall rules for `/api/*`.
- No analytics or error reporting is installed, by design. Learn about problems from the Help page's report and from `get_runtime_errors`/logs in Vercel.

## Live deployment record
Project `lore` (team hobby plan), production aliases `lore-teal.vercel.app` and `lore-ghost-of-deadlines-past.vercel.app`, Git-connected to `Mr-cmd-pip/Lore`, Deployment Protection = *Vercel Authentication, all deployments* (verified: unauthenticated requests get a 302 to Vercel SSO, including `/api/*`). Testers need a Vercel account that is a member of the team, or use shareable links you generate. To run automated checks against it you must create an *Protection Bypass for Automation* secret in Project → Settings → Deployment Protection, pass it as `VERCEL_BYPASS`, and **revoke it afterwards**.

## Deployment protection change (2026-12-16, owner-approved)
Vercel Authentication changed from "all deployments" to **preview deployments only**: production (`lore-teal.vercel.app`, `lore-ghost-of-deadlines-past.vercel.app`) is now **public**; previews (for example Dependabot branches) stay behind sign-in. Done with `PATCH /v9/projects/{id}` `{"ssoProtection":{"deploymentType":"preview"}}`; to restore full protection set `"deploymentType":"all"`. After the change, unauthenticated requests to both aliases and `/wrapped/demo` answer 200; `qa/privacy.mjs` (13 checks) and `qa/sample-e2e.mjs` (14 checks, all eight fictional sample files) passed against the live URL with no bypass secret. Cloud features remain off (no Supabase/OAuth variables), so the public site stores nothing server-side. The site is described as a **public beta**; robots.txt allows indexing.

