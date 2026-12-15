"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/cloud/auth";
import { PROVIDERS } from "@/lib/providers/registry";
import { useStore } from "@/lib/store";
import type { Rec } from "@/lib/types";

interface Row { display_name: string | null; status: string; last_synced_at: string | null }
interface SyncRes { login: string; records: Rec[]; derived: { years: { year: number; commits: number; pullRequests: number; reviews: number; issues: number }[]; repos: { name: string; commits: number }[]; languages: { name: string; commits: number }[] } }
const gh = PROVIDERS.find((p) => p.id === "github")!;
const LABEL = "GitHub account";

export function GithubConnect() {
  const auth = useAuth();
  const { datasets, addImport, removeDataset } = useStore();
  const [row, setRow] = useState<Row | null | undefined>(undefined);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("github");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the OAuth return flag
    if (q) setMsg({ connected: "GitHub connected.", denied: "GitHub access wasn't granted.", failed: "Connecting to GitHub failed. Please try again.", unavailable: "GitHub integration isn't available." }[q] ?? "");
  }, []);
  useEffect(() => {
    if (!auth.client || !auth.user) return;
    let dead = false;
    auth.client.listConnections().then((c) => { if (!dead) setRow(c.find((x) => x.provider === "github") ?? null); }).catch(() => { if (!dead) setRow(null); });
    return () => { dead = true; };
  }, [auth.client, auth.user, msg]);

  if (!auth.user) return null;

  const sync = async () => {
    setBusy(true); setMsg("");
    try {
      const res = await fetch("/api/integrations/github/sync", { method: "POST" });
      const body = (await res.json()) as SyncRes & { error?: string };
      if (!res.ok) return setMsg(body.error ?? "Sync failed.");
      for (const d of datasets.filter((d) => d.platform === "github" && d.label === LABEL)) await removeDataset(d.id);
      const sum = (k: "commits" | "pullRequests" | "reviews") => body.derived.years.reduce((n, y) => n + y[k], 0);
      await addImport({
        platform: "github", label: LABEL, unit: { kind: "count", noun: "contributions" }, files: [`${body.login} (GitHub API)`], fresh: body.records, duplicates: 0, skipped: 0, source: "api", schema: "github-graphql",
        aggregates: { words: [], emojis: [], github: { commits: sum("commits"), pullRequests: sum("pullRequests"), reviews: sum("reviews"), languages: body.derived.languages.map((l) => [l.name, l.commits]), repos: body.derived.repos.map((r) => [r.name, r.commits]) } },
      });
      setMsg(`Synced ${body.records.length.toLocaleString()} contribution days from GitHub. Stored on this device only.`);
    } catch { setMsg("Couldn't reach the server."); } finally { setBusy(false); }
  };
  const disconnect = async () => {
    const res = await fetch("/api/integrations/github/disconnect", { method: "POST" });
    setMsg(res.ok ? ((await res.json()) as { revokedAtGithub: boolean }).revokedAtGithub ? "Disconnected and revoked at GitHub." : "Disconnected. Revoke the app at github.com/settings/applications if it still appears." : "Disconnect failed.");
    setRow(null);
  };

  return (
    <div className="grid gap-3 border-t border-line pt-5">
      <h3 className="font-bold">GitHub account <span className="font-normal text-muted">(optional integration)</span></h3>
      <p className="text-sm text-muted">Separate from signing in. Gives real commit, pull-request and language totals that public events can&apos;t.</p>
      <ul className="list-disc pl-6 text-sm text-muted">{gh.permissions.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="text-sm text-muted">{gh.historicalCoverage} Disconnecting {gh.disconnect.toLowerCase()}</p>
      {row ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Connected as <b>{row.display_name}</b>{row.status !== "active" && <> · <span className="text-danger">{row.status}</span></>}{row.last_synced_at && <> · last synced {new Date(row.last_synced_at).toLocaleDateString()}</>}</span>
          <button className="btn" disabled={busy} onClick={sync}>{busy ? "Syncing…" : "Sync now"}</button>
          <button className="btn" onClick={disconnect}>Disconnect</button>
        </div>
      ) : <a className="btn w-fit" href="/api/integrations/github/start">Connect GitHub</a>}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
