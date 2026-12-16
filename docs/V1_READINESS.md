# Lore v1.0 acceptance criteria and assessment

v1.0 is a **local-first** release. Cloud (Supabase, OAuth, sharing) is explicitly **not** required and stays off until its own integration and security tests pass. Unverified importers may stay Experimental if clearly disclosed.

| # | Criterion | Status (2026-12-16, beta.2) | Evidence / gap |
|---|---|---|---|
| 1 | Stable guest-mode experience | **Partly met** | 250+ automated passes on 4 engines; no real users yet |
| 2 | Accurate platform labels | **Met** | only ChatGPT "available"; others labelled Experimental in-app and docs; titles-storage claim corrected |
| 3 | No known critical security issues | **Met (known)** | `docs/SECURITY.md`; 0 `npm audit` findings; unsafe-inline CSP is a documented accepted risk |
| 4 | No known data-loss defects | **Met (known)** | delete-all and cancel tested; data lives only in browser storage by design (documented) |
| 5 | Passing CI | **Met** | green on `main` incl. Linux visual |
| 6 | Successful production smoke tests | **Met** | live run on the protected deployment (see RELEASE_CHECKLIST) |
| 7 | Visually verified exports | **See `docs/EXPORT_QA.md`** | completed in this pass, defects listed there |
| 8 | Documented physical-device results | **NOT met** | plan and sheet ready; no device run yet |
| 9 | Resolved critical beta feedback | **NOT met** | no tester feedback yet |
| 10 | Accurate privacy documentation | **Met, re-verify after tester feedback** | marker-string network/storage check passes on local and live builds |

**Assessment: not ready for v1.0.** Hard blockers: criteria 8 and 9 (need real devices and real testers), and the real-export gap for seven importers (acceptable as Experimental, but each tester report moves one toward verified). Nothing in the codebase is known to block v1.0 on its own.

**Do not publish v1.0 without explicit approval.** (Production deployment protection was removed on 2026-12-16 with the owner's approval; previews remain protected.)
