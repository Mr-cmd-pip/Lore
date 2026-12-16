# Dependabot review (2026-12-16)

**Outcome (approved by the owner, applied in 0.9.0-beta.3):** #7 and #5 (Tailwind 4.3.5, lockfile regenerated so both packages match), #3, #2 and #1 (Actions v7, `ci.yml` conflict resolved by hand) merged; full CI green incl. Linux visual, and the manual baseline workflow (which exercises `upload-artifact` v7) ran green. #4 and #6 stay open by decision; `@types/node` should be 24.x to match the runtime, so #4 is not wanted until Node 26 is adopted. Original analysis follows.

No GitHub security alerts are open (Dependabot alerts: 0; `npm audit`: 0), so **none of the seven PRs is a security update**. Every PR's own CI run (all seven checks incl. Linux visual and four-engine e2e) is green except #6. **Nothing has been merged**; this is the recommendation you asked for before changes.

| PR | Change | Class | Lock/manifest impact | CI | Recommendation |
|---|---|---|---|---|---|
| #7 | `tailwindcss` 4.3.3 → 4.3.5 | minor/bug fix | 19 lines | all green | **Merge together with #5** |
| #5 | `@tailwindcss/turbopack` 4.3.3 → 4.3.5 | minor/bug fix | 152/−423 lines of lockfile churn (the `lightningcss` platform packages move out of this tree) | all green | **Merge together with #7**. 4.3.5 notes: fixes only (canonicalization perf, `color-mix` crash, WASI loading, a README-only note that `as: '*.css'` breaks CSS modules, which Lore does not use). Both packages must share a version |
| #3 | `actions/checkout` 4 → 7 | major (CI only) | 4 lines in `ci.yml` | green on its own PR | **Merge** (CI-only, no app impact). Confirm one combined green run afterwards |
| #2 | `actions/setup-node` 4 → 7 | major (CI only) | 4 lines | green | **Merge** with #3 and #1, then watch one full run |
| #1 | `actions/upload-artifact` 4 → 7 | major (CI only) | 1 line | green (the upload step only runs on the manual baseline job, so it is **not exercised** by a normal PR run) | **Merge**, then trigger the manual `update_baselines` run once to exercise it |
| #4 | `@types/node` 24.19.5 → 26.6.12 | major (types only) | 9/9 | green | **Defer.** CI runs Node 24 while Vercel and local dev run Node 26; types should match the *runtime* the code is compiled for. Decide the supported Node major first, then align CI, Vercel and types together |
| #6 | `typescript` 5.9.3 → 7.0.2 | incompatible | 615/−218 | **fails: `npm install` ERESOLVE** (`eslint-config-next@16.5.1` peer range does not allow TS 7) | **Do not merge; close/ignore** until `eslint-config-next` and `typescript-eslint` support it |

## Suggested sequence (after your approval)
1. Merge #7 + #5, run the Playwright visual project locally and CI; check the Linux baselines still match.
2. Merge #3, #2, #1 one at a time or together, then one full CI run plus the manual baseline run.
3. Leave #4 and #6 open or add `ignore` rules for the majors (Dependabot ignore comments or `dependabot.yml` `ignore:`).
Risk: Tailwind changes can move pixels; the Linux visual job is the guard, and its baselines were generated with 4.3.3, so a failing diff there needs eyes, not an automatic baseline update.
