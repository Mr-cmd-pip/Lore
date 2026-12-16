// Generates FICTIONAL export files in each platform's export format, for testing the real importers.
// Deterministic (seeded). Nothing here comes from a real person. Usage: node scripts/make-sample-data.mjs [outdir=sample-data]
import fs from "node:fs"; import path from "node:path"; import JSZip from "jszip";
const out = process.argv[2] ?? "sample-data";
let seed = 20260101; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a, skew = 1) => a[Math.floor(rnd() ** skew * a.length)];
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pad = (n) => String(n).padStart(2, "0");
const START = Date.UTC(2026, 0, 1), END = Date.UTC(2026, 11, 10), DAY = 864e5;
/** A random moment in the year; `hours(d)` picks the hour (so each platform has its own rhythm); weekdayBias in [0,1] = chance to re-roll weekdays. */
const moment = (hours, weekend = 0) => { for (;;) { const d = new Date(START + Math.floor(rnd() * ((END - START) / DAY)) * DAY); const wd = d.getUTCDay(); if (weekend && wd !== 0 && wd !== 6 && rnd() < weekend) continue; d.setUTCHours(hours(), ri(0, 59), ri(0, 59), 0); return d; } };
const iso = (d) => d.toISOString(), sp = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
const csv = (rows) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
const w = (f, data) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), data); };
const night = () => (rnd() < 0.55 ? ri(21, 23) : rnd() < 0.5 ? ri(0, 2) : ri(9, 18));
const day = () => ri(8, 19), morning = () => (rnd() < 0.6 ? ri(5, 8) : ri(12, 20)), evening = () => ri(18, 23);

// ── Spotify (extended history, 2 files) — a night owl ──
const artists = ["Velvet Static", "Harbor Lights", "Neon Orchard", "Paper Satellites", "Glass Meridian", "Quiet Frontier", "Low Tide Club", "Marble Hours", "The Cartographers", "Amber Signal", "Dust & Daylight", "Orbit Kitchen"];
const albums = {}; const tracks = {};
for (const a of artists) { albums[a] = [`${a}: First Light`, `${a}: Second Wind`]; tracks[a] = Array.from({ length: 9 }, (_, i) => `${["Slow", "Bright", "Hollow", "Paper", "Static", "Golden", "Late", "Open", "Tidal"][i]} ${["Signal", "River", "Room", "Season", "Echo", "Harbor", "Window", "Orchard", "Frame"][(i + a.length) % 9]}`); }
const spot = [[], []];
for (let i = 0; i < 6400; i++) { const d = moment(night); const a = pick(artists, 1.8); const podcast = rnd() < 0.03;
  const row = { ts: iso(d), platform: "linux", ms_played: podcast ? ri(60000, 900000) : ri(15000, 290000), conn_country: "ZZ", master_metadata_track_name: podcast ? null : pick(tracks[a]), master_metadata_album_artist_name: podcast ? null : a, master_metadata_album_album_name: podcast ? null : pick(albums[a]), skipped: rnd() < 0.18, ...(podcast ? { episode_name: "Fictional Podcast Ep. " + ri(1, 40), episode_show_name: "The Made-Up Hour" } : {}) };
  spot[d.getUTCMonth() < 6 ? 0 : 1].push(row); }
spot.forEach((r, i) => w(`spotify/fictional-spotify-history-2026-${i}.json`, JSON.stringify(r.sort((x, y) => x.ts.localeCompare(y.ts)), null, 1)));

// ── Discord (package ZIP) — messages all day, heavy on weekends ──
const servers = [["Fictional Guild", ["general", "memes", "dev-chat", "music"]], ["Imaginary Club", ["lobby", "plans"]], [null, ["dm-1"]], [null, ["dm-2"]]];
const zip = new JSZip(); const index = {}; const lorem = ["fake message about nothing real", "lorem ipsum placeholder text", "this is invented content for testing", "totally fictional reply 🙂", "another made up sentence 🎉"];
let cid = 100000000000000000n;
for (const [server, chans] of servers) for (const ch of chans) { cid += 7n; const id = String(cid); index[id] = server ? `${ch} in ${server}` : `Direct Message with Fake Person ${ch.slice(-1)}`;
  zip.file(`messages/c${id}/channel.json`, JSON.stringify({ id, type: server ? 0 : 1, name: server ? ch : undefined, ...(server ? { guild: { id: "1", name: server } } : {}) }));
  const n = ri(300, 800); const msgs = Array.from({ length: n }, (_, k) => ({ ID: String(cid * 1000n + BigInt(k)), Timestamp: sp(moment(evening, 0.6)), Contents: pick(lorem), Attachments: "" }));
  zip.file(`messages/c${id}/messages.json`, JSON.stringify(msgs)); }
zip.file("messages/index.json", JSON.stringify(index));
w("discord/discord-package.zip", await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));

// ── GitHub (public events JSON, ~90 days) — streaky ──
const repos = ["demo/lore-app", "demo/dotfiles", "demo/tiny-cli", "demo/notes-api", "demo/pixel-garden"]; const types = ["PushEvent", "PushEvent", "PushEvent", "PullRequestEvent", "IssuesEvent", "IssueCommentEvent", "CreateEvent", "WatchEvent", "PullRequestReviewEvent"];
const gh = []; const G0 = END - 90 * DAY;
for (let i = 0; i < 700; i++) { const d = new Date(G0 + Math.floor(rnd() * 90) * DAY); d.setUTCHours(ri(9, 23), ri(0, 59), ri(0, 59)); const t = pick(types); const repo = pick(repos, 1.6);
  gh.push({ id: String(40000000000 + i), type: t, actor: { login: "demo-user" }, repo: { name: repo }, created_at: iso(d).replace(".000", ""), payload: t === "PushEvent" ? { size: ri(1, 6) } : t === "PullRequestEvent" ? { action: "opened", pull_request: { base: { repo: { language: pick(["TypeScript", "TypeScript", "Python", "Go", "Rust"]) } } } } : {} }); }
w("github/github-demo-user-events.json", JSON.stringify(gh.sort((a, b) => b.created_at.localeCompare(a.created_at)), null, 1));

// ── Netflix ViewingActivity.csv — evening bingeing ──
const shows = [["Harbor Lights", 3, 8], ["The Cartographers", 2, 10], ["Nine Lanterns", 1, 6], ["Orbit Kitchen", 2, 8], ["Quiet Frontier", 4, 9]];
const nf = [["Profile Name", "Start Time", "Duration", "Attributes", "Title", "Supplemental Video Type", "Device Type", "Bookmark", "Latest Bookmark", "Country"]];
for (let i = 0; i < 1100; i++) { const d = moment(() => ri(19, 23), 0.3); const movie = rnd() < 0.12; const [s, seasons, eps] = pick(shows, 1.5);
  const title = movie ? pick(["The Last Lighthouse (Film)", "Paper Moon Heist (Film)", "Slow Tide (Film)"]) : `${s}: Season ${ri(1, seasons)}: Episode ${ri(1, eps)}`;
  const m = movie ? ri(80, 130) : ri(20, 58); nf.push(["Demo Profile", sp(d), `${pad(Math.floor(m / 60))}:${pad(m % 60)}:${pad(ri(0, 59))}`, "", title, rnd() < 0.04 ? "TRAILER" : "", "Fake TV", "00:00:00", "Not latest view", "ZZ"]); }
w("netflix/ViewingActivity.csv", csv(nf));

// ── ChatGPT conversations.json — weekday workdays ──
const topics = ["Refactor plan for demo-app", "Trip itinerary (fictional)", "Sourdough starter help", "Regex puzzle", "Weekly planning", "Learn Rust basics", "Name ideas for a cat", "Explain recursion"];
const conv = topics.concat(topics.map((t) => t + " v2")).map((title, c) => { const mapping = {}; const n = ri(8, 120); const base = moment(day).getTime() / 1000; let prev = "root"; mapping.root = { id: "root", message: null, parent: null, children: [] };
  for (let k = 0; k < n; k++) { const id = `m${k}`; const role = k % 2 === 0 ? "user" : "assistant"; mapping[id] = { id, parent: prev, children: [], message: { id, author: { role }, create_time: base + k * ri(20, 900) + c * DAY / 1000 * 0, content: { content_type: "text", parts: ["[fictional message text]"] } } }; mapping[prev].children.push(id); prev = id; }
  return { title, create_time: base, update_time: base + n * 300, mapping, id: `conv-${c}` }; });
w("chatgpt/conversations.json", JSON.stringify(conv));

// ── YouTube watch-history.json — afternoons/evenings ──
const channels = ["Fictional Science Hour", "Made-Up Cooking", "Demo Dev Talks", "Imaginary Music Lab", "Pretend Travel"];
const yt = Array.from({ length: 1500 }, (_, i) => { const d = moment(evening); const ch = pick(channels, 1.4); return { header: "YouTube", title: `Watched ${ch} episode ${ri(1, 90)}`, titleUrl: `https://www.youtube.com/watch?v=FAKE${String(i).padStart(7, "0")}`, subtitles: [{ name: ch, url: "https://www.youtube.com/channel/FAKE" }], time: iso(d), products: ["YouTube"], activityControls: ["YouTube watch history"] }; });
yt.push({ header: "YouTube", title: "Searched for fictional things", titleUrl: "https://www.youtube.com/results?search_query=fake", time: iso(moment(day)), products: ["YouTube"] }, { header: "YouTube Music", title: "Watched a music video", titleUrl: "https://music.youtube.com/watch?v=FAKE", time: iso(moment(day)), products: ["YouTube"] }, { header: "YouTube", title: "Watched a video that has been removed", time: iso(moment(day)), products: ["YouTube"] });
w("youtube/watch-history.json", JSON.stringify(yt.sort((a, b) => b.time.localeCompare(a.time)), null, 1));

// ── Letterboxd diary.csv — weekend films ──
const films = [["The Last Lighthouse", 2019], ["Paper Moon Heist", 1974], ["Slow Tide", 2021], ["A Quiet Orchard", 1962], ["Neon Harbor", 1988], ["The Cartographer's Daughter", 2008], ["Glass Meridian", 2016], ["Low Tide Club", 1995]];
const lb = [["Date", "Name", "Year", "Letterboxd URI", "Rating", "Rewatch", "Tags", "Watched Date"]];
for (let i = 0; i < 160; i++) { const d = moment(evening, 0.8); const [n, y] = pick(films); lb.push([sp(d).slice(0, 10), n, y, `https://boxd.it/FAKE${i}`, ri(2, 10) / 2, rnd() < 0.1 ? "Yes" : "", "", sp(d).slice(0, 10)]); }
w("letterboxd/diary.csv", csv(lb));

// ── Strava activities.csv — early-morning runs and rides; two Distance columns (km, then metres) like the real export ──
const types2 = [["Run", 9, 0.5], ["Ride", 28, 1.2], ["Walk", 4, 0.3], ["Swim", 1.5, 0.4]]; const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const st = [["Activity ID", "Activity Date", "Activity Name", "Activity Type", "Elapsed Time", "Distance", "Moving Time", "Distance", "Elevation Gain"]];
for (let i = 0; i < 330; i++) { const d = moment(morning, 0.2); const [t, km, el] = pick(types2, 1.3); const dist = km * (0.6 + rnd() * 0.9); const secs = Math.round(dist * (t === "Ride" ? 150 : t === "Swim" ? 1500 : 330) * (0.9 + rnd() * 0.3));
  st.push([9000000000 + i, `${mon[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}, ${(d.getUTCHours() % 12) || 12}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} ${d.getUTCHours() < 12 ? "AM" : "PM"}`, `${pick(["Morning", "Lunch", "Evening", "Weekend"])} ${t}`, t, Math.round(secs * 1.08), dist.toFixed(2), secs, Math.round(dist * 1000), Math.round(dist * 10 * el * rnd())]); }
w("strava/activities.csv", csv(st));

// ── Edge cases: files the importer must reject or partially accept without crashing ──
w("edge-cases/malformed.json", '[{"ts": "2026-01-01T00:00:00Z", "ms_played": 1000, ');
w("edge-cases/empty.csv", "");
w("edge-cases/unknown-columns.csv", "Foo,Bar,Baz\n1,2,3\n4,5,6\n");
w("edge-cases/notes.txt", "This is not an export. It is plain text.\n");
w("edge-cases/spotify-bad-rows.json", JSON.stringify([
  { ts: "2026-03-01T22:00:00Z", ms_played: 180000, master_metadata_track_name: "Good Row", master_metadata_album_artist_name: "Velvet Static" },
  { ts: "not a date", ms_played: 180000, master_metadata_track_name: "Bad Date", master_metadata_album_artist_name: "Velvet Static" },
  { ts: "2026-03-01T22:05:00Z", ms_played: -5, master_metadata_track_name: "Negative Time", master_metadata_album_artist_name: "Velvet Static" },
  { ts: "2026-03-01T22:10:00Z", ms_played: 120000, master_metadata_track_name: "No Artist", master_metadata_album_artist_name: "" },
  { ts: "1970-01-01T00:00:00Z", ms_played: 120000, master_metadata_track_name: "Out Of Range", master_metadata_album_artist_name: "Velvet Static" },
  "garbage row",
]));
w("README.md", `# Sample data (fictional)

Invented export files in each platform's real export format, generated by \`node scripts/make-sample-data.mjs\`. **Nothing here is real or personal.** Use them to test the importers and recaps without real accounts. Each has its own rhythm so recaps differ: Spotify = night owl, Discord = weekend evenings, GitHub = 90 days, Netflix = evenings, ChatGPT = workdays, YouTube = evenings, Letterboxd = weekends, Strava = early mornings.

| Folder | Import it as | Notes |
|---|---|---|
| spotify/ | the two \`fictional-spotify-history-2026-*.json\` files together (renamed so the repo's real-export ignore rule cannot catch them; detection reads the content, not the name) | ~6,200 plays, a few podcasts (skipped), skip flags |
| discord/ | \`discord-package.zip\` | 4 servers/DMs; tick "Count most-used words and emoji" to test opt-in counting |
| github/ | \`github-demo-user-events.json\` | last ~90 days, public-events shape |
| netflix/ | \`ViewingActivity.csv\` | includes trailers (skipped) |
| chatgpt/ | \`conversations.json\` | only your prompts are counted; titles are fictional |
| youtube/ | \`watch-history.json\` | includes a search, a Music entry and a removed video (all left out, with warnings) |
| letterboxd/ | \`diary.csv\` | |
| strava/ | \`activities.csv\` | two Distance columns (km then metres) as in the real export |
| edge-cases/ | one at a time | malformed JSON, empty CSV, unknown columns, plain text, Spotify file with bad rows: each should give a clear message, never a crash |

Import the same file twice to see duplicate detection. Dates run 2026-01-01 to 2026-12-10 (GitHub: the last 90 days of that).
`);
console.log("written to", out);
