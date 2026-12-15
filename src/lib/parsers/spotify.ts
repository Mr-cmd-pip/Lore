import type { FileDiag, Parser, Rec } from "../types";
import { firstObj, isObj, jsonOf, parseTs, str } from "./util";

// Extended history: Streaming_History_Audio_*.json (and the older endsong_*.json): ts, ms_played, master_metadata_*, skipped…
// Account-data history: StreamingHistory*.json: endTime, artistName, trackName, msPlayed (no album, no skip info).
const isExtended = (o?: Record<string, unknown>) => !!o && "ts" in o && "ms_played" in o;
const isBasic = (o?: Record<string, unknown>) => !!o && "endTime" in o && "msPlayed" in o && "artistName" in o;

export const spotify: Parser = {
  id: "spotify",
  detect: (files) => files.some((f) => {
    const o = firstObj(jsonOf(f));
    return isExtended(o) || isBasic(o);
  }),
  parse(files) {
    const records: Rec[] = [];
    const diag: FileDiag[] = [];
    const missing: Record<string, number> = {};
    const schemas = new Set<string>();
    let skipped = 0;
    let podcasts = 0;
    const miss = (k: string) => { missing[k] = (missing[k] ?? 0) + 1; };

    for (const f of files) {
      const rows = jsonOf(f);
      if (!/\.json$/i.test(f.name)) continue;
      if (rows === undefined) { diag.push({ name: f.name, used: false, rows: 0, note: "not valid JSON" }); continue; }
      if (!Array.isArray(rows) || !(isExtended(firstObj(rows)) || isBasic(firstObj(rows)))) { diag.push({ name: f.name, used: false, rows: Array.isArray(rows) ? rows.length : 0, note: "not a Spotify history file" }); continue; }
      const before = records.length;
      for (const r of rows) {
        if (!isObj(r)) { skipped++; continue; }
        const extended = "ms_played" in r;
        schemas.add(extended ? "spotify-extended" : "spotify-basic");
        const ts = parseTs(extended ? r.ts : r.endTime);
        const ms = Number(extended ? r.ms_played : r.msPlayed);
        const artist = str(extended ? r.master_metadata_album_artist_name : r.artistName);
        const track = str(extended ? r.master_metadata_track_name : r.trackName);
        if (extended && !track) { podcasts++; continue; } // podcasts / audiobooks / video
        if (!Number.isFinite(ts) || !Number.isFinite(ms) || ms <= 0 || !artist) { skipped++; continue; }
        const album = extended ? str(r.master_metadata_album_album_name) : "";
        const sk = extended && typeof r.skipped === "boolean" ? r.skipped : undefined;
        if (!album) miss("album");
        if (sk === undefined) miss("skipped");
        records.push({ platform: "spotify", ts, kind: "play", entity: artist, item: track || undefined, value: ms, album: album || undefined, skipped: sk });
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    const warnings = podcasts ? [`${podcasts} podcast/video plays were left out (music only).`] : [];
    if (schemas.has("spotify-basic")) warnings.push("This export has no album or skip information, so album rankings and skip rate are unavailable for these plays.");
    return { records, skipped, warnings, schema: [...schemas].sort().join("+") || "spotify", missing, files: diag };
  },
};
