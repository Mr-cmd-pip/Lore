import Papa from "papaparse";
import type { FileDiag, Parser, Rec } from "../types";
import { TextCounter } from "./text";
import { isObj, jsonOf, parseTs, str } from "./util";

const MSG_PATH = /(?:^|\/)messages\/c?(\d+)\/messages\.(json|csv)$/i;
const DM = "Direct messages";

export const discord: Parser = {
  id: "discord",
  detect: (files) => files.some((f) => MSG_PATH.test(f.name)),
  parse(files, opts) {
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
    const diag: FileDiag[] = [];
    const schemas = new Set<string>();
    const counter = opts?.countWords ? new TextCounter() : undefined;
    let skipped = 0;
    for (const f of files) {
      const m = f.name.match(MSG_PATH);
      if (!m) continue;
      const isJson = m[2].toLowerCase() === "json";
      const rows = isJson ? jsonOf(f) : Papa.parse<Record<string, string>>(f.text, { header: true, skipEmptyLines: true }).data;
      if (!Array.isArray(rows)) { skipped++; diag.push({ name: f.name, used: false, rows: 0, note: isJson ? "not valid JSON" : "unreadable CSV" }); continue; }
      if (rows.length && !(isObj(rows[0]) && "Timestamp" in rows[0])) { skipped += rows.length; diag.push({ name: f.name, used: false, rows: rows.length, note: "no Timestamp column" }); continue; }
      schemas.add(isJson ? "discord-json" : "discord-csv");
      const { channel, server } = where(m[1]);
      const before = records.length;
      for (const r of rows) {
        const ts = isObj(r) ? parseTs(r.Timestamp) : NaN;
        if (!Number.isFinite(ts)) { skipped++; continue; }
        // Contents is read only when the user opted in to word/emoji counts, and only counted
        if (counter && isObj(r) && typeof r.Contents === "string") counter.add(r.Contents);
        records.push({ platform: "discord", ts, kind: "message", entity: server, item: channel, value: 1 });
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    const unnamed = records.filter((r) => r.item === "unknown").length;
    const missing: Record<string, number> = unnamed ? { channelName: unnamed } : {};
    return {
      records, skipped, files: diag, schema: [...schemas].sort().join("+") || "discord", missing,
      warnings: index.size || channelMeta.size ? [] : ["No channel index was found, so servers and channels can't be named. Upload the whole package ZIP rather than single files."],
      aggregates: counter?.result(),
    };
  },
};
