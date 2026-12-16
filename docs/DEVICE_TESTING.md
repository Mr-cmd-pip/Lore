# Physical-device test plan

**Status: NOT DONE.** Everything automated so far ran on emulation (Playwright Chromium with a Pixel-class viewport and CPU throttle; Firefox and WebKit engines on macOS and Linux). Emulation is not a phone: touch, memory pressure, the photo gallery, Safari's media stack and orientation behaviour are untested. Tick a box only after doing it on the real device, and record device, OS and browser versions.

| Run | Device / browser | Tester | Date | Result |
|---|---|---|---|---|
| ☐ | iPhone, Safari | | | |
| ☐ | Android, Chrome | | | |
| ☐ | macOS, Safari | | | |
| ☐ | macOS, Chrome | | | |
| ☐ | Windows, Chrome | | | |
| ☐ | Windows, Edge | | | |

## Checks on every device (synthetic demo data first, then your own export)
1. **Open & navigation:** landing, demo recap, menu/top nav reachable, no horizontal scroll.
2. **Import from device storage:** pick a file via the system picker (Files app / Downloads); a ZIP and a JSON; cancel mid-way; retry.
3. **Touch navigation:** tap right/left to advance and go back, swipe, hold-to-pause; no accidental double-advance.
4. **Animations:** smooth at normal motion; with the OS "reduce motion" setting the recap does not autoplay.
5. **Orientation:** rotate during a recap and in Export Studio; layout reflows, nothing is cut off, state survives.
6. **Downloads:** PNG at each ratio downloads, opens, and has the expected pixel size; zip of several slides opens.
7. **Save to photos:** iOS share/“Save image”, Android gallery; the image is not blurry or cropped.
8. **Video:** records, finishes, plays back in the OS player and in a chat app; note container (MP4/WebM) and duration versus expected; a short-clip warning is acceptable only if the device was busy.
9. **PDF:** print dialog opens; page size and one-page-per-slide behaviour (Safari ignores page size, expected).
10. **Large dataset:** import a 100k+ record file if you have one; app stays responsive, no crash, preview appears; note time.
11. **Persistence:** reload and reopen the tab and the browser; data is still there (private-browsing modes may not persist, which is expected and should be reported).
12. **Deletion:** Settings → Delete everything; reload; no datasets remain; Import shows empty state.
13. **Privacy:** with remote debugging or a proxy, the only requests are to the app's own origin (plus api.github.com if you press Fetch).

Report results with the Help & feedback report, never with exports.

## Tester pass/fail sheet (copy per device)
Mark **P**ass, **F**ail (note what happened, which slide/step) or **N**/A. Do not mark anything you did not do on the real device. Priority order: iPhone Safari, Android Chrome, macOS Safari, Windows Chrome, Windows Edge.

Device / OS version / browser version: ________________   Tester initials: ____   Date: ______

| # | Check | P/F/N/A | Notes |
|---|---|---|---|
| 1 | Landing and demo recap open; no horizontal scroll | | |
| 2 | Import a file picked from device storage (JSON or ZIP); preview shows sensible counts | | |
| 3 | Cancel an import midway; nothing saved; retry works | | |
| 4 | Touch: tap right/left, swipe, hold-to-pause behave; no accidental double advance | | |
| 5 | Recap plays smoothly; with OS "reduce motion" it does not autoplay | | |
| 6 | Rotate portrait ↔ landscape in the recap and in Export Studio; nothing clipped | | |
| 7 | Switch light/dark theme; text stays readable on every slide you view | | |
| 8 | Download a PNG; it opens and looks sharp | | |
| 9 | Save the image to the photo gallery / Photos | | |
| 10 | Record a video; it finishes, plays back, duration roughly as expected (a short-clip warning is fine only if the device was busy) | | |
| 11 | PDF: print dialog opens; one page per slide (Safari ignores page size: expected) | | |
| 12 | Reload and reopen the browser; imported data is still there | | |
| 13 | Large dataset (100k+ records if you have one): stays responsive, preview appears. Time: ____ s | | |
| 14 | Settings → Delete everything; reload; no data remains | | |
| 15 | Help & feedback report builds, previews and copies | | |

**Status of physical-device testing: NOT DONE.** Emulated runs (Playwright Chromium with a Pixel-class viewport, Firefox and WebKit engines on macOS/Linux) do not count and are not claimed as device compatibility.
