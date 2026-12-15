import Papa from "papaparse";
import type { Parser, Rec } from "../types";
import { isObj, jsonOf, parseTs, str } from "./util";

const MSG_PATH = /(?:^|\/)messages\/c?(\d+)\/messages\.(json|csv)$/i;
const DM = "Direct messages";

export const discord: Parser = {
  id: "discord",
  detect: (files) => files.some((f) => MSG_PATH.test(f.name)),
  parse(files) {
    const index = new Map<string, string>(); // channel id -> "channel in Server" | "Direct Message with …"
    const channelMeta = new Map<string, { channel: string; server: string }>();
    for (const f of files) {
      if (/(?:^|\/)messages\/index\.json$/i.test(f.name)) {
        const j = jsonOf(f);
        if (isObj(j)) for (const [id, label] of Object.entries(j)) index.set(id.replace(/^c/, ""), str(label));
      }
      const m = f.name.match(/(?:^|\/)messages\/c?(\d+)\/channel\.json$/i);
      const j = m ? jsonOf(f) : undefined;
      if (m && isObj(j)) {
        const guild = isObj(j.guild) ? str(j.guild.name) : "";
        channelMeta.set(m[1], { channel: str(j.name) || "unnamed", server: guild || DM });
      }
    }
    const where = (id: string) => {
      const meta = channelMeta.get(id);
      if (meta) return meta;
      const label = index.get(id) ?? "";
      const m = label.match(/^(.+) in (.+)$/);
      if (m) return { channel: m[1], server: m[2] };
      return { channel: label.startsWith("Direct Message") ? "DM" : "unknown", server: label.startsWith("Direct Message") || !label ? DM : label };
    };

    const records: Rec[] = [];
    let skipped = 0;
    for (const f of files) {
      const m = f.name.match(MSG_PATH);
      if (!m) continue;
      const rows = m[2].toLowerCase() === "json" ? jsonOf(f) : Papa.parse<Record<string, string>>(f.text, { header: true, skipEmptyLines: true }).data;
      if (!Array.isArray(rows)) { skipped++; continue; }
      if (rows.length && !(isObj(rows[0]) && "Timestamp" in rows[0])) { skipped += rows.length; continue; }
      const { channel, server } = where(m[1]);
      for (const r of rows) {
        const ts = isObj(r) ? parseTs(r.Timestamp) : NaN;
        if (!Number.isFinite(ts)) { skipped++; continue; }
        // message Contents are deliberately never read
        records.push({ platform: "discord", ts, kind: "message", entity: server, item: channel, value: 1 });
      }
    }
    return { records, skipped, warnings: [] };
  },
};
