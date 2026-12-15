import type { Parser, Rec } from "../types";
import { firstObj, isObj, jsonOf, parseTs, str } from "./util";

const isEvents = (o?: Record<string, unknown>) =>
  !!o && typeof o.type === "string" && o.type.endsWith("Event") && "created_at" in o && isObj(o.repo);

const LABELS: Record<string, string> = {
  PushEvent: "Pushes", PullRequestEvent: "Pull requests", IssuesEvent: "Issues", IssueCommentEvent: "Issue comments",
  PullRequestReviewEvent: "Reviews", PullRequestReviewCommentEvent: "Review comments", CreateEvent: "Branches & tags created",
  DeleteEvent: "Branches & tags deleted", WatchEvent: "Stars", ForkEvent: "Forks", ReleaseEvent: "Releases",
};

export const github: Parser = {
  id: "github",
  detect: (files) => files.some((f) => isEvents(firstObj(jsonOf(f)))),
  parse(files) {
    const records: Rec[] = [];
    let skipped = 0;
    for (const f of files) {
      const rows = jsonOf(f);
      if (!Array.isArray(rows) || !isEvents(firstObj(rows))) continue;
      for (const r of rows) {
        const ts = isObj(r) ? parseTs(r.created_at) : NaN;
        const repo = isObj(r) && isObj(r.repo) ? str(r.repo.name) : "";
        if (!Number.isFinite(ts) || !repo) { skipped++; continue; }
        const type = String((r as Record<string, unknown>).type);
        records.push({ platform: "github", ts, kind: type, entity: repo, item: LABELS[type] ?? type.replace(/Event$/, ""), value: 1 });
      }
    }
    return {
      records, skipped,
      warnings: ["GitHub's public events API only covers roughly the last 90 days, so this recap is limited to that window."],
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
