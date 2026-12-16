"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { channel, cloudStatus } from "@/lib/cloud/config";
import { FEATURES, GUIDES, STATUS, type Status } from "@/lib/help";
import { PLATFORMS } from "@/lib/platforms";
import { useStore } from "@/lib/store";

const TONE: Record<Status, string> = { available: "border-accent text-fg", experimental: "border-line text-muted", "requires-account": "border-line text-muted", later: "border-line text-muted" };
const Badge = ({ s }: { s: Status }) => <span title={STATUS[s].blurb} className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[s]}`}>{STATUS[s].label}</span>;
const KINDS = ["Import failed", "A number looks wrong", "Visual problem", "Browser or device problem", "Export failed", "Suggestion"] as const;

const noopSubscribe = () => () => {};
const browserFacts = () => JSON.stringify({ ua: navigator.userAgent, screen: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x`, workers: String(typeof Worker !== "undefined"), rec: String(typeof MediaRecorder !== "undefined") });

/** Counts, versions and browser facts only. Never file names, titles, text, entity names or timestamps of individual records. */
function useDiagnostic(kind: string, note: boolean) {
  const { datasets } = useStore();
  // Browser facts differ between server and client, so they are read after mount to keep hydration identical.
  const envJson = useSyncExternalStore(noopSubscribe, browserFacts, () => "");
  const env = envJson ? (JSON.parse(envJson) as { ua: string; screen: string; workers: string; rec: string }) : { ua: "?", screen: "?", workers: "?", rec: "?" };
  {
    const byPlatform = Object.entries(datasets.reduce<Record<string, { n: number; rec: number }>>((m, d) => { const x = (m[d.platform] ??= { n: 0, rec: 0 }); x.n++; x.rec += d.count; return m; }, {}));
    const lines = [
      `Lore ${process.env.NEXT_PUBLIC_APP_VERSION ?? "dev"} (${channel()})`,
      `Kind: ${kind}`,
      `Browser: ${env.ua}`,
      `Screen: ${env.screen}`,
      `Worker support: ${env.workers}; MediaRecorder: ${env.rec}`,
      `Datasets: ${datasets.length === 0 ? "none" : byPlatform.map(([p, v]) => `${p} ×${v.n} (${v.rec.toLocaleString("en-US")} records)`).join(", ")}`,
      note ? "Your note is added below." : "",
    ];
    return lines.filter(Boolean).join("\n");
  }
}

export default function HelpPage() {
  const [kind, setKind] = useState<string>(KINDS[0]);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const diag = useDiagnostic(kind, !!note.trim());
  const report = note.trim() ? `${diag}\n\n${note.trim()}` : diag;
  const cloud = cloudStatus();
  const copy = async () => { try { await navigator.clipboard.writeText(report); setCopied(true); } catch { setCopied(false); } };
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-4xl font-bold tracking-tight">Help &amp; feedback</h1>
      <p className="mt-2 text-muted">Lore {process.env.NEXT_PUBLIC_APP_VERSION} · {channel()} build. This is a beta: importers other than ChatGPT haven&apos;t been tested on real exports yet.</p>

      <h2 className="mt-10 text-2xl font-bold">Where your data goes</h2>
      <ul className="mt-3 list-disc space-y-1 pl-6">
        <li>Files you add are read <b>in this browser</b> and stored in its IndexedDB. Nothing is uploaded.</li>
        <li>The only network request Lore makes on its own initiative is fetching its own page and fonts. <b>GitHub public activity</b> contacts api.github.com, only when you press Fetch.</li>
        <li>{cloud.message}</li>
        <li>Exports (images, video, PDF) are rendered on your device. Deleting: Settings → Delete everything. <Link href="/privacy" className="underline">Full privacy summary</Link>.</li>
      </ul>

      <h2 className="mt-10 text-2xl font-bold">What works today</h2>
      <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
        {FEATURES.map((f) => (
          <li key={f.name} className="flex items-start justify-between gap-4 p-3">
            <div><div className="font-medium">{f.name}</div><div className="text-sm text-muted">{f.note}</div></div>
            <Badge s={f.status} />
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-2xl font-bold">How to get each export</h2>
      <div className="mt-3 space-y-3">
        {(Object.keys(GUIDES) as (keyof typeof GUIDES)[]).map((id) => {
          const g = GUIDES[id];
          return (
            <details key={id} className="rounded-xl border border-line p-4">
              <summary className="flex cursor-pointer items-center justify-between gap-3 font-medium"><span>{PLATFORMS[id].label}</span><Badge s={g.status} /></summary>
              <p className="mt-3 text-sm text-muted">{g.evidence}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-6">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              <p className="mt-3 text-sm"><b>What Lore reads:</b> {g.reads}</p>
              <ul className="mt-2 list-disc pl-6 text-sm text-muted">{g.limits.map((l) => <li key={l}>{l}</li>)}</ul>
            </details>
          );
        })}
      </div>

      <h2 id="feedback" className="mt-10 text-2xl font-bold">Report a problem</h2>
      <p className="mt-2 text-muted">Nothing here is sent anywhere. Lore builds the report below from version, browser and counts only. Read it, then copy it or save it and share it with whoever runs this beta. Never paste your exports or messages.</p>
      <label className="mt-4 block text-sm font-medium">What happened
        <select className="mt-1 block h-11 w-full rounded-lg border border-line bg-bg px-3" value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
      </label>
      <label className="mt-4 block text-sm font-medium">Describe it in your own words (optional)
        <textarea className="mt-1 block min-h-24 w-full rounded-lg border border-line bg-bg p-3" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
      </label>
      <p className="mt-4 text-sm font-medium">Exactly what will be shared</p>
      <pre aria-label="Report preview" className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-raise p-3 text-xs">{report}</pre>
      <div className="mt-3 flex flex-wrap gap-3">
        <button className="btn btn-primary h-11" onClick={copy}>Copy report</button>
        <a className="btn h-11" download="lore-report.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(report)}`}>Save as file</a>
        <span role="status" className="self-center text-sm text-muted">{copied ? "Copied." : ""}</span>
      </div>
    </div>
  );
}
