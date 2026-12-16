# Lore: case study

**One line.** Lore ("Your year, as lore.") turns the data exports you already own into a Wrapped-style, swipeable recap, entirely in your browser.
**Status.** Private beta (v0.9.x). Built by one person. No users, revenue or testimonials exist yet, and none are claimed here.

## My role
Sole designer, engineer and QA: product definition, interaction and visual design, the parsing and analytics engine, the rendering/export pipeline, security review, test strategy, CI, and the Vercel/GitHub release process. AI coding assistance (Claude Code) was used throughout; every claim in this document is backed by a test, a measurement or a written limitation in the repository.

## Design process
Started from the Wrapped format (full-height story cards, one idea per slide, count-up numbers), then pushed each design question through the privacy rule: if a visual needs data we would rather not keep, we change the visual. Iterated with automated screenshot sweeps (6 viewports × 10 targets), then froze motion to make visual regression deterministic. Each platform has its own colour and motif; units are never summed across platforms, which shaped Life Lore into chapters rather than one grand total. Identity labels show their rules so they read as descriptions of data, not judgments of people.

## Why
Year-in-review recaps are delightful but exist only where a company chooses to build one, and they require trusting that company with more data. The data protection laws behind "download your data" give people the raw exports, which are unreadable. Lore asks: can the recap be made *where the data already is*, on your device, with nothing sent anywhere?

## What it does
Guided import (with diagnostics, cancel and retry) of eight platforms plus any CSV/XLSX via a column mapper; a story viewer with per-platform slides; Life Lore (a cross-platform chaptered story that never sums incompatible units); Timeline; Lore vs. Lore (fair period comparison); Lore Identity (rule-based labels with visible rules); Loreprint (deterministic generative art); exports as PNG (9:16, 1:1, 4:5, 16:9, up to 4K), video and PDF.

![recap slides](screenshots/recap-16x9.png)
*Synthetic demo data.*

## Architecture
```mermaid
flowchart LR
  F[Export file / ZIP] --> V[Validation: size, entries, names, streaming inflate caps]
  V --> W[Web worker: parsers]
  W --> R[Normalized records]
  R --> D[(IndexedDB 'rewind')]
  D --> A[Deterministic analytics]
  A --> S[SlideBody + ExportFrame + backdrop.ts]
  S --> VW[Story viewer]
  S --> X[Export Studio: PNG / video / PDF]
  subgraph OFF in beta builds
    C[Supabase auth, sync, share links]
  end
  A -. opt-in derived stats only .-> C
```
Nothing leaves the left half of that diagram. A release-channel gate keeps the cloud half switched off in beta and production builds until it has been verified.

## Privacy-first design decisions
- Raw files are parsed in a worker and only normalized records (time, platform, a name, a count) are stored; message text is never read.
- No analytics, tracking or error reporting. The feedback report is built locally, previewed in full and shared by the tester, never sent.
- Everything cloud is opt-in, derived-stats-only, and off until verified. Decisions and the things *not* done are written down (`docs/SECURITY.md`, `RELEASE_CHECKLIST.md`).
- A privacy audit of my own work found a false claim in the first-party help text (it said ChatGPT conversation titles are never stored; they are, locally). It was caught by a network-and-storage check with marker strings, then corrected in the app and docs.

## Technical challenges
| Problem | What happened | Outcome |
|---|---|---|
| **Large datasets** | Imports above ~120k records silently failed: `Math.min(...array)` overflows the call stack. Found by benchmarking 10k to 1M records | loop-based `extent()`; 1M records parse in ~2.5 s with a ~370 MB main-thread peak (M1, synthetic data); regression test with a 1M-record fixture |
| **ZIP bombs** | A hardened pre-check trusted declared sizes, which an attacker controls | entries are inflated as a stream and aborted at the real size; tested with a 30 MB entry forged to claim 1 KB |
| **Browser-based analytics** | Units differ per platform (minutes, messages, films) | analytics never sums across platforms; per-platform units are part of the type system |
| **Deterministic visualization** | Screenshots and Loreprints must be reproducible | seeded generators; frozen-motion mode; visual baselines per OS |
| **Responsive recap rendering** | One 9:16 card centred in other aspect ratios looked wrong | native compositions for 1:1, 4:5 and 16:9 sharing one renderer; a geometry test renders every slide at four ratios and fails on text outside the frame or overlapping (47 slides × 4 ratios) |
| **Cross-browser video export** | MediaRecorder behaves differently per engine; Chromium can silently record a short clip under CPU load; Linux WebKit has no MediaRecorder | feature detection, container chosen from what the browser really records, recorded duration verified with a warning, honest "unavailable" message, serial `@video` tests |
| **Local-first storage** | Must survive reloads and be fully deletable | IndexedDB with one array per dataset; test asserts every store is empty after delete |

## Testing and quality
~225 unit tests (parsers, analytics, security, hostile inputs, RLS on PGlite), ~70 end-to-end tests across Chromium, Firefox, WebKit and a mobile viewport, axe accessibility scans (light and dark, every page), 37 visual baselines on macOS and Linux, serial video tests, and a Linux GitHub Actions pipeline in a pinned Playwright container. The pipeline exposed real issues: an invalid workflow, a WebKit-only regression from a security header, animation timing in the accessibility scan, and a hydration mismatch.

## Accessibility
Keyboard-operable story viewer and exports, reduced-motion support (recap does not autoplay), WCAG 2 A/AA axe scans with zero violations on all pages, labelled controls and live regions.

## Deployment process
GitHub (public, MIT) → GitHub Actions on every push and PR (lint, types, unit tests, build, audit, four-engine e2e, serial video, Linux visual in a pinned Playwright container) → Vercel Git integration (protected beta, `NEXT_PUBLIC_LORE_CHANNEL=beta`, no backend credentials). Tags and prereleases mark each beta; deployment protection covers every alias; a temporary automation secret was used once for live smoke tests and revoked.

## Performance (Apple M1, synthetic data, production build)
100k records: 0.27 s parse-to-preview; 500k: 1.2 s; 1M: 2.5 s (≈370 MB main-thread peak). Desktop slide animation 60 fps; mobile emulation (4× CPU throttle) ≈57 fps; home page Lighthouse mobile 98–100. Method and caveats in `docs/PERFORMANCE.md`.

## Roadmap
Validate each importer against a real export and drop its Experimental label; physical-device testing; tester feedback; then, separately, verify and enable accounts/sync/sharing (live Supabase tests exist but have never run). No feature work is planned before v1.0 beyond fixes from beta feedback.

## Limitations (honest)
Only the ChatGPT importer is verified on a real export; the other seven are experimental. Cloud features have never run against a live backend. No physical-device testing yet (`docs/DEVICE_TESTING.md`). CSP allows inline scripts. Video is real-time and browser dependent. See `RELEASE_CHECKLIST.md`.

## Stack
Next.js 16 (Cache Components), React 19, TypeScript, Tailwind 4, Motion and GSAP, idb-keyval, JSZip, Vitest, Playwright, GitHub Actions, Vercel.
