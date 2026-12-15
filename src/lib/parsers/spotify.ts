import type { Parser, Rec } from "../types";
import { firstObj, isObj, jsonOf, parseTs, str } from "./util";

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
    let skipped = 0;
    let podcasts = 0;
    for (const f of files) {
      const rows = jsonOf(f);
      if (!Array.isArray(rows) || !(isExtended(firstObj(rows)) || isBasic(firstObj(rows)))) continue;
      for (const r of rows) {
        if (!isObj(r)) { skipped++; continue; }
        const extended = "ms_played" in r;
        const ts = parseTs(extended ? r.ts : r.endTime);
        const ms = Number(extended ? r.ms_played : r.msPlayed);
        const artist = str(extended ? r.master_metadata_album_artist_name : r.artistName);
        const track = str(extended ? r.master_metadata_track_name : r.trackName);
        if (extended && !track) { podcasts++; continue; } // podcasts / audiobooks / video
        if (!Number.isFinite(ts) || !Number.isFinite(ms) || ms <= 0 || !artist) { skipped++; continue; }
        records.push({ platform: "spotify", ts, kind: "play", entity: artist, item: track || undefined, value: ms });
      }
    }
    const warnings = podcasts ? [`${podcasts} podcast/video plays were left out (music only).`] : [];
    return { records, skipped, warnings };
  },
};
