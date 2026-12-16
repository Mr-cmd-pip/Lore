# Beta tester access (Vercel Hobby plan)

**Current setup:** project `lore` on the *Hobby* plan, Deployment Protection = Vercel Authentication on **all deployments**, no password protection, no bypass secrets. A visitor who is not signed in to a Vercel account that the project allows gets a redirect to Vercel sign-in.

**Problem:** Vercel Authentication admits members of the owning team. A Hobby team is a personal, single-user team, so (as far as I can establish; confirm in Settings → Members) there are no seats to give testers a non-admin role. I have **not** added anyone, and testers must never be made administrators.

## Options (none applied; your decision needed)
| Option | How it works | Pros | Cons / cost |
|---|---|---|---|
| **A. Per-tester shareable links** | Vercel's shareable link for a deployment grants access to whoever holds the URL; can carry a time limit (TTL) and be revoked individually | works on the current plan (per Vercel docs; limits not verified on this account); no accounts needed; per-tester revocation | the link is a bearer secret: anyone it is forwarded to can open the beta until it expires. Send privately, one per tester, 7-day TTL, never post publicly. Links are per deployment URL and need regenerating if you want them for a newer deployment |
| **B. Local run** | testers `git clone`, `npm ci`, `npm run dev` | no hosting exposure; also exercises the "no env vars" claim | needs Node and comfort with a terminal; no real-phone testing |
| **C. Upgrade the team (Pro)** | add testers as members with a limited role; or use Password Protection (paid add-on) | proper per-person access control | paid; I will not provision it without approval |
| **D. Drop protection** | public beta URL | easiest | exposes an unfinished beta publicly; **not done and not recommended** without your explicit approval |

## Recommendation
Option A for the first 5–10 testers, 7-day TTL, links sent individually by you; Option B as a fallback for technical testers. Revisit C only if the beta needs to run longer than a few weeks.

## What I did not do
Create shareable links, invite anyone, or change protection. After you choose, I can generate the links (the tool exists) or write the exact invitation steps. Remember each link must be treated like a password.
