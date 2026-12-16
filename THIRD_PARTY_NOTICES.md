# Third-party notices

Lore's own code is MIT-licensed (see `LICENSE`). It depends on the following; this summary was produced from the installed production dependency tree (`node_modules/*/package.json`) on 2026-12-16. Each package keeps its own license file in `node_modules` and in published builds.

| License | Packages (production tree) | Note |
|---|---|---|
| MIT | 89 (React, Next.js, Tailwind, Motion, idb-keyval, qrcode, Supabase client, …) | permissive |
| ISC | 42 | permissive |
| BSD-3-Clause | d3-ease, rw, source-map-js | permissive |
| Apache-2.0 | 6 | permissive; notices preserved in packages |
| Unlicense | robust-predicates | public domain |
| MIT AND Zlib | pako | permissive |
| MIT OR GPL-3.0-or-later | jszip | Lore uses it **under the MIT option** |
| CC-BY-4.0 | caniuse-lite | browser-support data used at build time; attribution: © Ben Briggs / the Can I Use data contributors |
| LGPL-3.0-or-later | `@img/sharp-libvips-*` | optional native library of `sharp`, installed by Next.js for server-side image handling; dynamically loaded, not modified, not bundled into Lore's client code. Lore uses no optimised images |
| GSAP "Standard 'no charge' license" | gsap | free for use, including commercial, under https://gsap.com/standard-license. It is **not** an OSI open-source license: it prohibits using GSAP to build tools that compete with Webflow-style visual animation builders. Lore is a data-recap app, not such a tool. Anyone forking Lore must accept GSAP's terms or replace it |

## Fonts
Fraunces, Inter Tight and JetBrains Mono are loaded through `next/font/google`, which downloads them at **build time** and serves them from the app's own origin. All three are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org); the license permits embedding and redistribution with the fonts. Copyright remains with the respective font authors (Undercase Type / Phaedra Charles & Flavia Zimbardi; Google Fonts contributors; JetBrains).

## Artwork and assets
All slide artwork, motifs, identity illustrations, Loreprint generators, the logo and the demo data are original to this project and covered by the MIT license. `public/*.svg` are unused create-next-app starter files (MIT) and are not referenced by the app. Platform names (Spotify, Discord, GitHub, Netflix, YouTube, Letterboxd, Strava, ChatGPT) are trademarks of their owners and are used only to name the exports Lore can read; Lore is not affiliated with or endorsed by them.
