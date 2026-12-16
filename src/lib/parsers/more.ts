import Papa from "papaparse";
import type { FileDiag, FileEntry, Parser, ParseResult, Rec } from "../types";
import { firstObj, isObj, jsonOf, parseTs, str } from "./util";

// Layouts below come from community documentation of each service's export, NOT from the services' own specs and NOT yet
// from real exports (see docs/PLATFORMS.md). Parsers therefore match on header/field names, tolerate missing optional
// fields, and count anything unreadable as skipped instead of guessing.

const headers = (f: FileEntry): string[] => (/\.csv$/i.test(f.name) ? (Papa.parse<string[]>(f.text, { preview: 1 }).data[0] ?? []).map((h) => h.trim().replace(/^﻿/, "")) : []);
const has = (h: string[], ...names: string[]) => names.every((n) => h.some((x) => x.toLowerCase() === n.toLowerCase()));
const rowsOf = (f: FileEntry) => Papa.parse<Record<string, string>>(f.text.replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;
const finish = (records: Rec[], skipped: number, schema: string, files: FileDiag[], warnings: string[] = [], missing: Record<string, number> = {}): ParseResult => ({ records, skipped, warnings, schema, missing, files });

// ───────── Netflix: ViewingActivity.csv ─────────
const netflixOk = (h: string[]) => has(h, "Start Time", "Duration", "Title");
const hms = (s: string) => { const m = /^(\d+):(\d{2}):(\d{2})$/.exec(s.trim()); return m ? ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 : NaN; };

export const netflix: Parser = {
  id: "netflix",
  detect: (files) => files.some((f) => netflixOk(headers(f))),
  parse(files) {
    const records: Rec[] = []; const diag: FileDiag[] = []; const profiles = new Set<string>();
    let skipped = 0, extras = 0;
    for (const f of files) {
      if (!netflixOk(headers(f))) { diag.push({ name: f.name, used: false, rows: 0, note: "not a viewing-activity file" }); continue; }
      const before = records.length;
      for (const r of rowsOf(f)) {
        if (r["Supplemental Video Type"]?.trim()) { extras++; continue; } // trailers, hooks, teasers
        const ts = parseTs(r["Start Time"]), ms = hms(r["Duration"] ?? ""), title = str(r["Title"]);
        if (!Number.isFinite(ts) || !Number.isFinite(ms) || ms <= 0 || !title) { skipped++; continue; }
        if (r["Profile Name"]) profiles.add(r["Profile Name"]);
        const show = title.split(":")[0].trim() || title; // "Show: Season 1: Episode" → "Show"
        records.push({ platform: "netflix", ts, kind: "view", entity: show, item: title, value: ms });
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    const w: string[] = [];
    if (profiles.size > 1) w.push(`This file covers ${profiles.size} profiles; they are combined.`);
    if (extras) w.push(`${extras} trailers/previews were left out.`);
    return finish(records, skipped, "netflix-viewing-activity", diag, w);
  },
};

// ───────── ChatGPT: conversations.json ─────────
const isChat = (o?: Record<string, unknown>) => !!o && isObj(o.mapping) && ("create_time" in o || "title" in o);

export const chatgpt: Parser = {
  id: "chatgpt",
  detect: (files) => files.some((f) => isChat(firstObj(jsonOf(f)))),
  parse(files) {
    const records: Rec[] = []; const diag: FileDiag[] = [];
    let skipped = 0;
    for (const f of files) {
      const rows = jsonOf(f);
      if (!Array.isArray(rows) || !isChat(firstObj(rows))) { diag.push({ name: f.name, used: false, rows: 0, note: "not a ChatGPT conversations file" }); continue; }
      const before = records.length;
      for (const c of rows) {
        if (!isObj(c) || !isObj(c.mapping)) { skipped++; continue; }
        const title = str(c.title) || "Untitled chat";
        for (const n of Object.values(c.mapping)) {
          const m = isObj(n) && isObj(n.message) ? n.message : undefined;
          if (!m || !isObj(m.author) || m.author.role !== "user") continue; // count what you sent; message content is never read
          const t = Number(m.create_time);
          if (!Number.isFinite(t) || t <= 0) { skipped++; continue; }
          records.push({ platform: "chatgpt", ts: t > 1e11 ? t : t * 1000, kind: "message", entity: title, item: "message", value: 1 });
        }
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    return finish(records, skipped, "chatgpt-conversations", diag, ["Only your own prompts are counted. Message text is never read or stored. Conversation titles are kept (they can be personal)."]);
  },
};

// ───────── YouTube: Google Takeout watch-history.json ─────────
const isYt = (o?: Record<string, unknown>) => !!o && "time" in o && "title" in o && (o.header === "YouTube" || o.header === "YouTube Music" || (Array.isArray(o.products) && o.products.some((p) => /^YouTube/.test(String(p)))));

export const youtube: Parser = {
  id: "youtube",
  detect: (files) => files.some((f) => isYt(firstObj(jsonOf(f)))),
  parse(files) {
    const records: Rec[] = []; const diag: FileDiag[] = []; const missing: Record<string, number> = {};
    let skipped = 0, music = 0, other = 0, removed = 0;
    for (const f of files) {
      const rows = jsonOf(f);
      if (!Array.isArray(rows) || !isYt(firstObj(rows))) { diag.push({ name: f.name, used: false, rows: 0, note: "not a YouTube history file" }); continue; }
      const before = records.length;
      for (const r of rows) {
        if (!isObj(r)) { skipped++; continue; }
        if (r.header === "YouTube Music") { music++; continue; }
        const title = str(r.title);
        if (!/^Watched /.test(title)) { other++; continue; } // searches, likes, community posts
        if (!r.titleUrl) { removed++; continue; } // "Watched a video that has been removed"
        const ts = parseTs(r.time);
        if (!Number.isFinite(ts)) { skipped++; continue; }
        const sub = Array.isArray(r.subtitles) && isObj(r.subtitles[0]) ? str(r.subtitles[0].name) : "";
        if (!sub) missing.channel = (missing.channel ?? 0) + 1;
        records.push({ platform: "youtube", ts, kind: "watch", entity: sub || "Unknown channel", item: title.slice(8), value: 1 });
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    const w = ["Counts videos watched; Google's history has no watch duration."];
    if (music) w.push(`${music} YouTube Music entries were left out.`);
    if (other) w.push(`${other} non-watch entries (searches, likes…) were left out.`);
    if (removed) w.push(`${removed} entries for removed videos were left out.`);
    return finish(records, skipped, "youtube-watch-history", diag, w, missing);
  },
};

// ───────── Letterboxd: diary.csv ─────────
const lbOk = (h: string[]) => has(h, "Name", "Letterboxd URI") && (has(h, "Watched Date") || has(h, "Date"));

export const letterboxd: Parser = {
  id: "letterboxd",
  detect: (files) => files.some((f) => lbOk(headers(f))),
  parse(files) {
    const records: Rec[] = []; const diag: FileDiag[] = []; const w: string[] = [];
    let skipped = 0;
    for (const f of files) {
      const h = headers(f);
      if (!lbOk(h)) { diag.push({ name: f.name, used: false, rows: 0, note: "not a Letterboxd file" }); continue; }
      const dateCol = has(h, "Watched Date") ? "Watched Date" : "Date";
      if (dateCol === "Date") w.push(`${f.name}: no "Watched Date" column, so the date you logged each film is used instead.`);
      const before = records.length;
      for (const r of rowsOf(f)) {
        const ts = parseTs(r[dateCol]), name = str(r["Name"]);
        if (!Number.isFinite(ts) || !name) { skipped++; continue; }
        const y = Number(r["Year"]);
        records.push({ platform: "letterboxd", ts, kind: "film", entity: Number.isFinite(y) && y > 1800 ? `${Math.floor(y / 10) * 10}s` : "Unknown decade", item: name, value: 1 });
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    return finish(records, skipped, "letterboxd-diary", diag, w);
  },
};

// ───────── Strava: activities.csv ─────────
const stravaOk = (h: string[]) => has(h, "Activity ID", "Activity Date", "Activity Type");
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "Jan 1, 2024, 8:00:00 AM" (English export, UTC). Other languages fall through to Date.parse, then to "skipped". */
export function stravaDate(s: string): number {
  const m = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?$/i.exec(s.trim());
  if (m) {
    const mo = MONTHS.indexOf(m[1].toLowerCase());
    let h = +m[4];
    if (mo < 0 || h > 23 || (m[7] && (h < 1 || h > 12))) return NaN;
    if (m[7]) h = (h % 12) + (m[7].toUpperCase() === "PM" ? 12 : 0);
    return Date.UTC(+m[3], mo, +m[2], h, +m[5], +m[6]);
  }
  return parseTs(s);
}

type Rows = Record<string, string>[];
const num = (v: string | undefined) => (v === undefined || v.trim() === "" ? NaN : Number(v.replace(/,/g, "")));

/**
 * Strava's activities.csv has two "Distance" columns whose units are not stated in the header (community docs: the first is in the
 * profile's km/mi, the later one in metres). A distance is only used when its unit is stated in a header suffix or can be proven
 * from the two columns' totals; otherwise distance is reported as unavailable instead of guessed.
 */
export function stravaDistance(cols: string[], rows: Rows): { col?: string; factor: number; reason?: string; note?: string } {
  const cands = cols.filter((c) => /^distance(_\d+)?(\s*\((km|kilometers?|mi|miles?|m|meters?|metres?)\))?$/i.test(c.trim()));
  const unitOf = (c: string) => { const m = /\(([a-z]+)\)/i.exec(c)?.[1].toLowerCase(); return m === undefined ? undefined : m.startsWith("k") ? 1000 : m.startsWith("mi") ? 1609.344 : 1; };
  const stated = cands.filter((c) => unitOf(c) !== undefined);
  if (stated.length) { const c = stated.find((x) => unitOf(x) === 1) ?? stated[0]; return { col: c, factor: unitOf(c)! }; }
  if (cands.length >= 2) {
    const first = cands[0], last = cands[cands.length - 1];
    let a = 0, b = 0;
    for (const r of rows) { const x = num(r[first]), y = num(r[last]); if (x > 0 && y > 0) { a += x; b += y; } }
    const ratio = a ? b / a : NaN;
    if (Math.abs(ratio - 1000) / 1000 < 0.03) return { col: last, factor: 1, note: "Distance read from the second Distance column, identified as metres (its totals are ~1000× the first, which is therefore km)." };
    if (Math.abs(ratio - 1609.344) / 1609.344 < 0.03) return { col: last, factor: 1, note: "Distance read from the second Distance column, identified as metres (its totals are ~1609× the first, which is therefore miles)." };
    return { factor: 1, reason: "The two Distance columns don't match km/miles vs metres, so their unit couldn't be proven; distance is not used." };
  }
  return cands.length ? { factor: 1, reason: "The Distance column states no unit, so distance is not used (a header like \"Distance (km)\" would work)." } : { factor: 1 };
}

export const strava: Parser = {
  id: "strava",
  detect: (files) => files.some((f) => stravaOk(headers(f))),
  parse(files) {
    const records: Rec[] = []; const diag: FileDiag[] = []; const warn: string[] = [];
    const missing: Record<string, number> = {};
    let skipped = 0;
    for (const f of files) {
      if (!stravaOk(headers(f))) { diag.push({ name: f.name, used: false, rows: 0, note: "not a Strava activities file" }); continue; }
      const before = records.length;
      const rows = rowsOf(f);
      const cols = Object.keys(rows[0] ?? {});
      const dist = stravaDistance(cols, rows);
      if (dist.reason) warn.push(dist.reason); else if (dist.note) warn.push(dist.note);
      const elevCol = cols.find((c) => /^elevation gain(\s*\((m|ft|feet|meters?|metres?)\))?$/i.test(c.trim()));
      const elevFactor = elevCol && /\((ft|feet)\)/i.test(elevCol) ? 0.3048 : 1;
      if (elevCol && !/\(/.test(elevCol) && !warn.some((w) => w.startsWith("Elevation"))) warn.push("Elevation gain has no stated unit and is assumed to be metres (the convention of Strava's bulk export; unverified).");
      for (const r of rows) {
        const ts = stravaDate(r["Activity Date"] ?? "");
        const moving = num(r["Moving Time"]), elapsed = num(r["Elapsed Time"]);
        const secs = moving > 0 ? moving : elapsed;
        const type = str(r["Activity Type"]);
        if (!Number.isFinite(ts) || !Number.isFinite(secs) || secs <= 0 || !type) { skipped++; continue; }
        const rec: Rec = { platform: "strava", ts, kind: "activity", entity: type, item: str(r["Activity Name"]) || type, value: secs * 1000 };
        if (moving > 0) rec.mv = true;
        if (elapsed > 0) rec.elapsed = elapsed * 1000;
        if (dist.col) { const d = num(r[dist.col]) * dist.factor; if (d > 0 && d < 1e6) rec.dist = d; else missing.distance = (missing.distance ?? 0) + 1; }
        if (elevCol) { const e = num(r[elevCol]) * elevFactor; if (e >= 0 && e < 2e4) rec.elev = e; else missing.elevation = (missing.elevation ?? 0) + 1; }
        records.push(rec);
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    return finish(records, skipped, "strava-activities", diag, ["Time is moving time where the export has it, otherwise elapsed time. Dates are read as English-language, UTC.", ...warn], missing);
  },
};

export const MORE: Parser[] = [netflix, chatgpt, youtube, letterboxd, strava];
