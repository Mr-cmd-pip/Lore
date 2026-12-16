import type { PlatformId } from "./types";

/** What a feature's availability means to a user. Shown verbatim as badges. */
export type Status = "available" | "experimental" | "requires-account" | "later";
export const STATUS: Record<Status, { label: string; blurb: string }> = {
  available: { label: "Available", blurb: "Works fully on this device." },
  experimental: { label: "Experimental", blurb: "Built and tested, but not yet proven on real-world exports or every browser." },
  "requires-account": { label: "Requires account", blurb: "Needs a Lore account. Not switched on in this beta." },
  later: { label: "Coming later", blurb: "Not built yet, or switched off until it has been verified." },
};

export interface Guide { status: Status; evidence: string; steps: string[]; reads: string; limits: string[] }

const FIXTURE = "Built from public descriptions of this export and tested on sample files only. Your export may differ.";

/** Per-platform import guides. `evidence` is the honest basis for the status badge. */
export const GUIDES: Record<Exclude<PlatformId, "custom">, Guide> = {
  spotify: { status: "experimental", evidence: FIXTURE, steps: ["Spotify → Account → Privacy settings → Download your data.", "Choose “Extended streaming history”. Spotify emails you when it's ready, which can take days.", "Upload the ZIP (or the Streaming_History_Audio_*.json files) here."], reads: "Streaming_History_Audio_*.json (extended) or StreamingHistory*.json (basic): timestamp, minutes played, artist, track, skip flag.", limits: ["Podcasts and audiobooks are left out.", "The skip flag exists only in the extended export."] },
  discord: { status: "experimental", evidence: FIXTURE, steps: ["Discord → User Settings → Data & Privacy → Request all my data.", "Discord emails a link when the package is ready; that can take a long time.", "Upload the ZIP here."], reads: "messages/…: message timestamps and which server and channel they were in. Message text is never stored.", limits: ["Word and emoji counts are off by default; if you turn them on, only counts are kept.", "Direct-message names are not used."] },
  github: { status: "experimental", evidence: "Public events are read from api.github.com or a file you upload. Tested on sample data only.", steps: ["Type your username under “GitHub: fetch public activity”, or upload an events JSON file.", "No login or token is used."], reads: "Public events: push, pull request, issue and review events with repository and time.", limits: ["Public events only cover roughly the last 90 days and at most 300 events.", "Private repositories are invisible without the (currently switched-off) account integration."] },
  netflix: { status: "experimental", evidence: FIXTURE, steps: ["Netflix → Account → Profile → Viewing activity → Download all.", "Upload ViewingActivity.csv."], reads: "ViewingActivity.csv: start time, duration and title.", limits: ["Profiles are combined.", "Trailers and clips are dropped.", "Times are read as UTC."] },
  chatgpt: { status: "available", evidence: "Checked against one real export (counts and date range matched). Other layouts may exist.", steps: ["ChatGPT → Settings → Data controls → Export data.", "Open the emailed link, download the ZIP, and upload it here."], reads: "conversations*.json: the time of each of your prompts and the conversation title (kept on this device only, used for “top chats”; Lore has a hide-names option for recaps). Message text is never read or stored.", limits: ["Only your own prompts are counted.", "System and tool messages haven't been seen in a real export yet."] },
  youtube: { status: "experimental", evidence: FIXTURE, steps: ["Google Takeout → select only “YouTube and YouTube Music” → History → format JSON.", "Upload watch-history.json (or the Takeout ZIP)."], reads: "watch-history.json: time, channel and video.", limits: ["The export has no watch time, so Lore counts videos, not hours.", "HTML history isn't read; choose JSON."] },
  letterboxd: { status: "experimental", evidence: FIXTURE, steps: ["Letterboxd → Settings → Import & Export → Export your data.", "Upload the ZIP or diary.csv."], reads: "diary.csv: film, year and watched date.", limits: ["If there is no watched date, the date you logged it is used (with a warning).", "Ratings aren't used yet."] },
  strava: { status: "experimental", evidence: "Layout and unit rules are untested against a real export.", steps: ["Strava → Settings → My Account → Download or delete your account → Request your archive.", "Upload the ZIP or activities.csv."], reads: "activities.csv: date, type, moving and elapsed time, and distance and elevation when their units can be proven.", limits: ["Distance appears only when its unit is stated or provable; otherwise it's left out with a warning, never guessed.", "Dates are expected in English format."] },
};

export interface Feature { name: string; status: Status; note: string }
export const FEATURES: Feature[] = [
  { name: "Import, recaps and the story viewer", status: "available", note: "Runs entirely in your browser." },
  { name: "ChatGPT import", status: "available", note: "Checked against one real export." },
  { name: "Spotify, Discord, GitHub events, Netflix, YouTube, Letterboxd, Strava import", status: "experimental", note: "Tested on sample files; real exports may differ. Use Feedback if something looks wrong." },
  { name: "Custom CSV / spreadsheet import with column mapping", status: "available", note: "You choose the columns, so no layout is assumed." },
  { name: "Images: PNG in 4 shapes, up to 4K", status: "available", note: "Rendered in your browser." },
  { name: "Video export", status: "experimental", note: "Records in real time. The file format depends on your browser, and a slow device can record a shorter video (Lore tells you)." },
  { name: "PDF export", status: "experimental", note: "Uses your browser's print dialog; page size is honoured by Chrome and Firefox, not Safari." },
  { name: "Life Lore, Loreprint, Lore Identity, Timeline, Lore vs. Lore", status: "available", note: "Computed locally from your data." },
  { name: "GitHub public-activity fetch", status: "available", note: "Makes one request to api.github.com when you press Fetch." },
  { name: "Accounts, sync and Google/GitHub sign-in", status: "requires-account", note: "Switched off in this beta until verified against a live backend. Guest mode needs none of it." },
  { name: "GitHub account integration (real commit totals)", status: "requires-account", note: "Needs an account and a configured OAuth app. Off in this beta." },
  { name: "Public share links", status: "later", note: "Off in this beta. Recaps can still be exported as images, video or PDF." },
  { name: "Reddit, MyAnimeList, AniList, Last.fm, Steam, Instagram, TikTok", status: "later", note: "Not built. Any of them can be imported as a CSV with the column mapper." },
];
