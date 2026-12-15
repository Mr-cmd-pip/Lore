"use client";
import { fmtDay, fmtNumber } from "@/lib/format";
import { PLATFORMS } from "@/lib/platforms";
import { useStore } from "@/lib/store";
import { Icon } from "./ui";

const d = (ts: number) => fmtDay(new Date(ts).toISOString().slice(0, 10), { month: "short", day: "numeric", year: "numeric" });

export function DatasetList() {
  const { datasets, removeDataset, ready } = useStore();
  if (ready && !datasets.length) return <p className="text-sm text-muted">No datasets yet.</p>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {datasets.map((x) => (
        <li key={x.id} className="flex items-center gap-4 py-3">
          <span className="size-2.5 rounded-full" style={{ background: PLATFORMS[x.platform].accent }} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{x.label} <span className="font-normal text-muted">· {x.source === "api" ? "public API" : x.files.length > 1 ? `${x.files.length} files` : x.files[0]}</span></div>
            <div className="text-sm text-muted">{fmtNumber(x.count)} records · {d(x.firstTs)} – {d(x.lastTs)}</div>
          </div>
          <button className="btn btn-danger" aria-label={`Delete dataset ${x.label}`} onClick={() => confirm(`Delete this dataset and its ${fmtNumber(x.count)} records? This can't be undone.`) && removeDataset(x.id)}><Icon name="trash" className="size-4" />Delete</button>
        </li>
      ))}
    </ul>
  );
}

export function HistoryList() {
  const { logs, ready } = useStore();
  if (ready && !logs.length) return <p className="text-sm text-muted">No imports yet.</p>;
  return (
    <ul className="divide-y divide-line border-y border-line text-sm">
      {logs.slice(0, 10).map((l) => (
        <li key={l.at} className="flex flex-wrap gap-x-4 py-2.5">
          <span className="w-36 text-muted">{new Date(l.at).toLocaleString()}</span>
          <span className="font-semibold">{PLATFORMS[l.platform].label}</span>
          <span>+{fmtNumber(l.added)} added</span>
          <span className="text-muted">{fmtNumber(l.duplicates)} duplicates · {fmtNumber(l.skipped)} skipped</span>
        </li>
      ))}
    </ul>
  );
}
