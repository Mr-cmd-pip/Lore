# Lore beta: tester guide

Thank you for testing. Lore is a **private beta**; things will be rough. **You never need to send anyone your raw exports, messages, titles or screenshots of your data.** Everything below works with counts and a locally built report.

## 1. Access
**No real exports yet?** Use the fictional files in [`sample-data/`](sample-data/README.md) (all eight platforms plus broken-file edge cases). They import through the real importers; nothing in them is personal.

(How the organiser grants access is described in `docs/TESTER_ACCESS.md`; a structured session script is in `docs/UAT_PLAN.md`; phone/desktop checks are in `docs/DEVICE_TESTING.md`.)

Open the beta link you were sent (it is behind Vercel sign-in; you may need a free Vercel account the organiser has invited). Use a current Chrome, Edge, Firefox or Safari. Your data stays in *that browser on that device*: a different browser or a cleared cache starts empty.

## 2. Get your data
Open **Help & feedback → How to get each export** inside Lore for the steps per platform (Spotify, Discord, GitHub, Netflix, YouTube, Letterboxd, Strava, ChatGPT). Some services take days to prepare an export; start early. Only ChatGPT has been verified against a real export; the rest are **experimental**, so your report is especially valuable.

## 3. Import
Import studio → choose the source → add the file(s) (ZIP is fine) → review the preview (platform, record count, date range, warnings) → Import. If detection or counts look wrong, stop and report it (section 6) before continuing. Cancel is safe: nothing is saved.

## 4. Make and customise a recap
Wrapped studio → pick sources and a period → tweak palette, font and motion → open the story. Try Life Lore, Timeline, Lore vs. Lore and Lore Identity too. On the last slide, **Export** gives PNG (4 shapes), video and PDF.

## 5. Check the numbers
Pick 2–3 statistics and verify them against something independent: the service's own stats page, a spreadsheet count of the rows, or `wc -l`. Useful checks: total records, first and last date, your #1 artist/show/repo, busiest month. Note the difference, if any. Compare dates near midnight and around daylight-saving changes; timezone handling is a known risk.

## 6. Report problems
Help & feedback → **Report a problem**: choose the kind, add a note, read the preview (versions, browser and counts only), then **Copy** or **Save as file** and send it to the organiser or paste it into a GitHub issue (templates: bug, importer compatibility). For importer problems add the *structure* of the export: file names and CSV header names, with no values. **Never attach the export itself.**
- Wrong result: say which number, what you expected, how you checked.
- Visual or export problem: say which slide, ratio and browser; a screenshot of a **demo-data** recap is welcome, of your own data is not required.

## 7. Delete your data
Settings → type DELETE → Delete everything (removes datasets, recaps, settings and saved mappings from this browser). You can also delete a single dataset in Import studio, or clear site data in the browser.

## Known limitations
Importers other than ChatGPT are unverified on real exports · video export is real-time and browser-dependent (Chromium may record a shorter clip under load; Lore warns) · PDF uses the print dialog and Safari ignores the page size · accounts, sync and share links are switched off · no real-device mobile testing has been done yet, so phone feedback matters · see `RELEASE_CHECKLIST.md`.

## Feedback questionnaire (5 minutes; answers 1–5 plus a sentence)
Please answer without including personal data.
1. **Onboarding:** how easy was it to understand what Lore does and how to start? (1–5) What confused you?
2. **Import success:** which platforms did you import, and did each work first time? (list, no filenames or values)
3. **Accuracy:** which statistics did you verify and did they match? Give the check you used and any difference.
4. **Recap visual quality:** (1–5) Anything unreadable, clipped, overlapping or ugly? Which slide and device?
5. **Animation:** (1–5) Smooth, too much, too little? Did reduced motion behave?
6. **Export quality:** which formats did you try (PNG ratio / video / PDF) and did the files look right and open elsewhere?
7. **Mobile experience:** device, browser and orientation; what was awkward?
8. **Privacy confidence:** (1–5) Did Lore make clear what stays on your device? Anything that worried you?
9. **Bugs:** anything broken, slow or confusing, with the Help report if you have one.
10. **Most requested improvement:** the one thing you'd change first.
