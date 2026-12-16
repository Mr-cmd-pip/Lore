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
