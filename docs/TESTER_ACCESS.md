# Beta tester access (Vercel Hobby plan)

> **Update 2026-12-16:** production is now public (see `docs/DEPLOY.md`), so testers need no link. The options below apply only if protection is turned back on (`"deploymentType":"all"`).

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

## Exact steps (approved approach: time-limited shareable links, 7 days)
Verified against Vercel's REST docs (`PATCH /aliases/{id}/protection-bypass`) and the Vercel MCP tool `get_access_to_vercel_url`. **Not executed yet:** no link or grant exists today. Whether Hobby accepts these calls is untested; the first run will tell, and if the API refuses, fall back to option B (local clone) and tell me.

Facts that shape the procedure: a shareable link is a secret URL that lets *whoever holds it* open the protected site without a Vercel account or team seat (no admin rights). A target (alias or deployment URL) has one active link at a time, with a TTL in seconds set when it is made (7 days = `604800`; with no TTL it never expires). So "one link per tester" means: create, send, and when that tester is finished or after 7 days, revoke and regenerate.

### Generate a 7-day link
1. Ask Claude Code: "create a shareable link for https://lore-teal.vercel.app valid for 7 days" (uses `get_access_to_vercel_url`; confirm it set the 7-day TTL), **or** run this yourself (team `team_VQ8skSdiCr0UJrUaGJs6M2Zl`):
   ```bash
   AID=$(vercel api /v4/aliases/lore-teal.vercel.app --scope ghost-of-deadlines-past | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).uid))')
   echo '{"ttl":604800}' | vercel api "/aliases/$AID/protection-bypass" -X PATCH --input - --scope ghost-of-deadlines-past
   ```
   The path needs the alias **id** (the hostname gives "fetch failed"). The response is `{"protectionBypass":{"<secret>":{"scope":"shareable-link","expires":<unix seconds>}}}`; the link is `https://lore-teal.vercel.app/?_vercel_share=<secret>` (tested 2026-12-16: it opens the site, and the site still answers 302 without it).
2. The response contains the link/secret. Send it to **one** tester privately (direct message). Never paste it into an issue, README, chat channel or the repo; anyone with it has access until it expires or is revoked.

### Revoke (and, if wanted, issue a new link for the next tester)
```bash
echo '{"revoke":{"secret":"<THE SECRET FROM THE LINK>","regenerate":false}}' | vercel api "/aliases/$AID/protection-bypass" -X PATCH --input - --scope ghost-of-deadlines-past
```
Use `"regenerate":true` to get a fresh link straight away. Then run the check in `docs/DEPLOY.md` (unauthenticated request must answer 302) and confirm the old link no longer opens the site (the beta.2 revocation was only API-confirmed; test it).

### Named-person alternative (no secret to leak)
The same endpoint can grant access to one email address (`{"scope":{"email":"tester@example.com","access":"granted"}}`) and withdraw it (`"access":"denied"`). The tester signs in with their own Vercel account (free). Use this for testers who already have Vercel accounts; it is the easiest to revoke per person.

### Rules
Never add testers to the Vercel team (that is administrative access), never turn protection off, never use "Protection Bypass for Automation" secrets for people (those are for CI), and tell testers the data they import stays in their browser.

### Revocation test record (2026-12-16)
Revoking with `"regenerate":false` returned `{"protectionBypass":{}}`. The old link then redirected to the Vercel sign-in page instead of opening the site (3 checks over ~40 s), and the project and alias list 0 bypass entries. So revocation is confirmed by behaviour as well as by the API.
