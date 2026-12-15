import type { FileDiag, Parser, Rec } from "../types";
import { firstObj, isObj, jsonOf, parseTs, str } from "./util";

const isEvents = (o?: Record<string, unknown>) =>
  !!o && typeof o.type === "string" && o.type.endsWith("Event") && "created_at" in o && isObj(o.repo);

const LABELS: Record<string, string> = {
  PushEvent: "Pushes", PullRequestEvent: "Pull requests", IssuesEvent: "Issues", IssueCommentEvent: "Issue comments",
  PullRequestReviewEvent: "Reviews", PullRequestReviewCommentEvent: "Review comments", CreateEvent: "Branches & tags created",
  DeleteEvent: "Branches & tags deleted", WatchEvent: "Stars", ForkEvent: "Forks", ReleaseEvent: "Releases",
};

/** Commit count of a push, only when the payload says so. GitHub has been trimming these fields from the events API, so absence is normal. */
function pushCommits(payload: unknown): number | undefined {
  if (!isObj(payload)) return undefined;
  if (typeof payload.size === "number") return payload.size;
  if (Array.isArray(payload.commits)) return payload.commits.length;
  return undefined;
}

function prLanguage(payload: unknown): string | undefined {
  const base = isObj(payload) && isObj(payload.pull_request) && isObj(payload.pull_request.base) ? payload.pull_request.base : undefined;
  const lang = base && isObj(base.repo) ? str(base.repo.language) : "";
  return lang || undefined;
}

export const github: Parser = {
  id: "github",
  detect: (files) => files.some((f) => isEvents(firstObj(jsonOf(f)))),
  parse(files) {
    const records: Rec[] = [];
    const diag: FileDiag[] = [];
    const missing: Record<string, number> = {};
    let skipped = 0;
    for (const f of files) {
      if (!/\.json$/i.test(f.name)) continue;
      const rows = jsonOf(f);
      if (rows === undefined) { diag.push({ name: f.name, used: false, rows: 0, note: "not valid JSON" }); continue; }
      if (!Array.isArray(rows) || !isEvents(firstObj(rows))) { diag.push({ name: f.name, used: false, rows: 0, note: "not a GitHub events file" }); continue; }
      const before = records.length;
      for (const r of rows) {
        const ts = isObj(r) ? parseTs(r.created_at) : NaN;
        const repo = isObj(r) && isObj(r.repo) ? str(r.repo.name) : "";
        if (!Number.isFinite(ts) || !repo) { skipped++; continue; }
        const type = String((r as Record<string, unknown>).type);
        const payload = (r as Record<string, unknown>).payload;
        const rec: Rec = { platform: "github", ts, kind: type, entity: repo, item: LABELS[type] ?? type.replace(/Event$/, ""), value: 1 };
        if (type === "PushEvent") {
          rec.commits = pushCommits(payload);
          if (rec.commits === undefined) missing.commits = (missing.commits ?? 0) + 1;
        }
        if (type === "PullRequestEvent") {
          rec.lang = prLanguage(payload);
          if (!rec.lang) missing.language = (missing.language ?? 0) + 1;
        }
        records.push(rec);
      }
      diag.push({ name: f.name, used: true, rows: records.length - before });
    }
    return {
      records, skipped, missing, files: diag, schema: "github-events-api",
      warnings: ["GitHub's public events API only covers roughly the last 90 days. Counts are events (a push is one event), not commits; commit totals and languages appear only where GitHub included them."],
    };
  },
};

/** Fetch public events (max 3 pages of 100) straight from GitHub; no token or password involved. */
export async function fetchGithubEvents(username: string, signal?: AbortSignal): Promise<{ name: string; text: string }> {
  if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(username)) throw new Error("That doesn't look like a valid GitHub username.");
  const all: unknown[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100&page=${page}`, {
      signal, headers: { Accept: "application/vnd.github+json" },
    });
    if (res.status === 404) throw new Error(`No GitHub user called "${username}".`);
    if (res.status === 403 || res.status === 429) throw new Error("GitHub's anonymous rate limit was hit. Try again in a bit, or upload a saved events JSON.");
    if (!res.ok) throw new Error(`GitHub returned ${res.status}.`);
    const batch = await res.json();
    if (!Array.isArray(batch) || !batch.length) break;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return { name: `github-${username}-events.json`, text: JSON.stringify(all) };
}
