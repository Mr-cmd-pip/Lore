"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { dedupe, ImportError } from "@/lib/files";
import type { Quality } from "@/lib/diagnostics";
import { importInWorker } from "@/lib/work";
import type { JobOutput } from "@/lib/importJob";
import { fmtDay, fmtNumber, fmtShort } from "@/lib/format";
import { csvColumns, detectDateFormat, parseCustom, parseDate, suggestMapping, type DateFormat } from "@/lib/parsers/custom";
import { loadPreset, savePreset } from "@/lib/presets";
import { fetchGithubEvents } from "@/lib/parsers/github";
import { PLATFORMS, SUPPORTED } from "@/lib/platforms";
import { useStore } from "@/lib/store";
import type { Dataset, FileEntry, ParseResult, PlatformId, Rec, UnitSpec } from "@/lib/types";
import { Icon } from "@/components/ui";
import { DatasetList, HistoryList } from "@/components/Lists";

interface Pending { platform: PlatformId; label: string; unit: UnitSpec; files: string[]; fresh: Rec[]; duplicates: number; result: ParseResult; source: Dataset["source"]; detected: boolean; quality?: Quality }

export default function ImportPage() {
  const { recordsFor, addImport } = useStore();
  const [busy, setBusy] = useState<{ text: string; pct: number } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [mapping, setMapping] = useState<{ file: FileEntry; columns: string[]; sample: Record<string, string>[]; tables: FileEntry[]; preset: boolean } | null>(null);
  const [map, setMap] = useState<{ ts: string; entity: string; value: string; noun: string; dateFormat: DateFormat }>({ ts: "", entity: "", value: "", noun: "rows", dateFormat: "auto" });
  const [remember, setRemember] = useState(true);
  const [gh, setGh] = useState("");
  const [countWords, setCountWords] = useState(false);
  const [fp, setFp] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const stage = async (platform: PlatformId, result: ParseResult, files: string[], source: Dataset["source"], detected: boolean, q: Quality | undefined, unit = PLATFORMS[platform].unit, label = PLATFORMS[platform].label) => {
    const { fresh, duplicates } = dedupe(result.records, await recordsFor(platform));
    setPending({ platform, label, unit, files, fresh, duplicates, result, source, detected, quality: q });
  };

  const openTable = async (tables: FileEntry[], file: FileEntry) => {
    const c = csvColumns(file);
    if (!c.columns.length) throw new ImportError("This table has no header row, so columns can't be mapped.");
    const preset = await loadPreset(c.columns);
    const guess = suggestMapping(c.columns, c.sample);
    const dateFormat = preset?.dateFormat ?? detectDateFormat(c.sample.map((r) => r[guess.ts] ?? "")).format;
    setMap(preset ? { ts: preset.ts, entity: preset.entity ?? "", value: preset.value ?? "", noun: preset.noun, dateFormat } : { ...guess, noun: "rows", dateFormat });
    setMapping({ file, ...c, tables, preset: !!preset });
  };

  const handleOut = async (out: JobOutput, source: Dataset["source"]) => {
    if (out.kind === "error") throw new ImportError(out.message);
    if (out.kind === "parsed") {
      if (!out.result.records.length) throw new ImportError(`This looks like ${PLATFORMS[out.platform].label} data, but no usable records were found (${out.result.skipped} rows skipped).`);
      return stage(out.platform, out.result, out.names, source, true, out.quality);
    }
    if (out.tables.length) return openTable(out.tables, out.tables[0]);
    setFp(out.fingerprint);
    throw new ImportError("We couldn't recognise this data. Supported: Spotify streaming history, Discord data packages, GitHub public events, or any CSV you map manually.");
  };

  const run = async (fn: () => Promise<void>) => {
    setError(""); setFp(""); setPending(null); setMapping(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong reading that file."); } finally { setBusy(null); }
  };

  const onFiles = (list: FileList | File[]) => run(async () => {
    const files = [...list];
    if (!files.length) return;
    setBusy({ text: "Reading and parsing in the background…", pct: 10 });
    const out = await importInWorker({ files, opts: { countWords } }, (d, t) => setBusy({ text: `Read ${d} of ${t} file${t > 1 ? "s" : ""}…`, pct: 10 + (60 * d) / t }));
    setBusy({ text: "Checking for duplicates…", pct: 90 });
    await handleOut(out, "file");
  });

  const onGithub = () => run(async () => {
    setBusy({ text: "Fetching public activity from api.github.com…", pct: 30 });
    const f = await fetchGithubEvents(gh.trim());
    await handleOut(await importInWorker({ entries: [f] }), "api");
  });

  const previewMap = () => run(async () => {
    if (!mapping) return;
    const m = { ts: map.ts, entity: map.entity || undefined, value: map.value || undefined, noun: map.noun, dateFormat: map.dateFormat };
    const r = parseCustom(mapping.file, m);
    if (!r.records.length) { setMapping(mapping); throw new ImportError(`No rows had a readable date in "${map.ts}" (${r.skipped} skipped). Try a different column.`); }
    if (remember) await savePreset(mapping.columns, m);
    await stage("custom", r, [mapping.file.name], "file", false, undefined, { kind: "count", noun: map.value ? map.noun.trim() || "units" : "rows" }, mapping.file.name.replace(/#.*$|\.(csv|xlsx|html?|txt|tsv|json)$/gi, ""));
  });

  const confirm = async () => {
    if (!pending) return;
    await addImport({ platform: pending.platform, label: pending.label, unit: pending.unit, files: pending.files, fresh: pending.fresh, duplicates: pending.duplicates, skipped: pending.result.skipped, source: pending.source, schema: pending.result.schema, aggregates: pending.result.aggregates });
    setPending(null); setMapping(null);
  };

  const ts = pending?.fresh.map((r) => r.ts) ?? [];
  const range = ts.length ? `${fmtDay(new Date(Math.min(...ts)).toISOString().slice(0, 10), { month: "short", day: "numeric", year: "numeric" })} – ${fmtDay(new Date(Math.max(...ts)).toISOString().slice(0, 10), { month: "short", day: "numeric", year: "numeric" })}` : "";

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-4xl font-bold tracking-tight">Import studio</h1>
      <p className="mt-2 max-w-2xl text-muted">Files are read and parsed in this browser and stored in its local database. Nothing is uploaded to a server. You review exactly what will be kept before anything is saved.</p>

      <section className="mt-8" aria-labelledby="up">
        <h2 id="up" className="sr-only">Upload files</h2>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles(e.dataTransfer.files); }}
          className={`grid place-items-center rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${drag ? "border-accent bg-raise" : "border-line"}`}>
          <Icon name="upload" className="mb-3 size-8 text-muted" />
          <p className="font-semibold">Drop a .zip, .json, .csv or .xlsx here</p>
          <p className="mt-1 text-sm text-muted">Also .html tables and .txt/.tsv. Up to 300 MB per file. Spotify, Discord and GitHub are detected automatically; anything else can be mapped. Spreadsheets are read as plain values only; formulas, macros and scripts are never run.</p>
          <button className="btn btn-primary mt-5" onClick={() => input.current?.click()} disabled={!!busy}>Choose files</button>
          <input ref={input} type="file" multiple accept=".json,.csv,.zip,.xlsx,.html,.htm,.txt,.tsv" hidden aria-label="Choose files to import" onChange={(e) => { if (e.target.files) onFiles(e.target.files); e.target.value = ""; }} />
        </div>
        {busy && (
          <div className="mt-4" role="status"><div className="mb-1 text-sm text-muted">{busy.text}</div>
            <div className="h-1.5 overflow-hidden rounded-full bg-raise"><div className="h-full bg-accent transition-all" style={{ width: `${busy.pct}%` }} /></div></div>
        )}
        <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" checked={countWords} onChange={(e) => setCountWords(e.target.checked)} />
          <span><b>Count most-used words and emoji</b> (Discord). Off by default. If on, message text is read in memory during import and only the counts are kept; the text itself is never stored.</span></label>
        {error && <p role="alert" className="mt-4 rounded-lg border border-danger/50 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      </section>

      {fp && (
        <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Technical details (structure only, safe to share)</summary>
          <p className="mt-2 text-muted">File names with numbers masked, plus JSON key names or CSV column headers. No values from your data are included.</p>
          <textarea readOnly className="field mt-2 h-40 w-full p-2 font-mono text-xs" value={fp} aria-label="Import diagnostics" />
          <button className="btn mt-2" onClick={() => navigator.clipboard?.writeText(fp)}>Copy</button></details>
      )}

      {mapping && (
        <section className="mt-8 rounded-2xl border border-line p-5" aria-labelledby="mp">
          <h2 id="mp" className="text-lg font-bold">Map columns for “{mapping.file.name}”</h2>
          <p className="mt-1 text-sm text-muted">This isn&apos;t a known export. Lore suggested columns from their names; check them, and tell Lore how dates are written. Everything else is optional.{mapping.preset && " Your saved mapping for this layout was applied."}</p>
          {mapping.tables.length > 1 && (
            <label className="mt-3 grid gap-1"><span className="label">Table</span>
              <select className="field" value={mapping.file.name} onChange={(e) => run(async () => openTable(mapping.tables, mapping.tables.find((t) => t.name === e.target.value)!))}>{mapping.tables.map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
          )}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1"><span className="label">Date / time column (required)</span>
              <select className="field" value={map.ts} onChange={(e) => setMap({ ...map, ts: e.target.value })}>{mapping.columns.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="grid gap-1"><span className="label">Category column (optional)</span>
              <select className="field" value={map.entity} onChange={(e) => setMap({ ...map, entity: e.target.value })}><option value="">— none —</option>{mapping.columns.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="grid gap-1"><span className="label">Number column (optional; otherwise each row counts as 1)</span>
              <select className="field" value={map.value} onChange={(e) => setMap({ ...map, value: e.target.value })}><option value="">— none —</option>{mapping.columns.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="grid gap-1"><span className="label">Date format</span>
              <select className="field" value={map.dateFormat} onChange={(e) => setMap({ ...map, dateFormat: e.target.value as DateFormat })}>
                <option value="auto">ISO / automatic (2024-01-31, epoch)</option><option value="dmy">Day first (31/01/2024)</option><option value="mdy">Month first (01/31/2024)</option>
                <option value="epoch-s">Unix seconds</option><option value="epoch-ms">Unix milliseconds</option></select></label>
            {map.value && <label className="grid gap-1"><span className="label">What does that number measure?</span><input className="field" value={map.noun} onChange={(e) => setMap({ ...map, noun: e.target.value })} placeholder="km, pages, €…" /></label>}
          </div>
          {(() => {
            const vals = mapping.sample.map((r) => r[map.ts] ?? "");
            const det = detectDateFormat(vals);
            return det.ambiguous && map.dateFormat === "auto" ? <p role="alert" className="mt-3 text-sm text-danger">These dates could be day-first or month-first. Pick one above; Lore won&apos;t guess.</p> : null;
          })()}
          <div className="mt-4 overflow-x-auto"><p className="label mb-1">Dates as Lore reads them</p>
            <ul className="mb-4 text-xs text-muted">{mapping.sample.map((r, i) => { const t = parseDate(r[map.ts], map.dateFormat); return <li key={i}>{r[map.ts] || "(empty)"} → {Number.isFinite(t) ? new Date(t).toISOString().replace(".000Z", "Z") : "unreadable, row would be skipped"}</li>; })}</ul>
            <table className="w-full text-left text-xs"><thead><tr>{mapping.columns.map((c) => <th key={c} className="pr-4 pb-1 font-semibold">{c}</th>)}</tr></thead>
            <tbody>{mapping.sample.map((r, i) => <tr key={i} className="text-muted">{mapping.columns.map((c) => <td key={c} className="pr-4 py-0.5">{r[c]}</td>)}</tr>)}</tbody></table></div>
          <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Remember this mapping for files with the same columns (kept on this device)</label>
          <button className="btn btn-primary mt-5" onClick={previewMap}>Preview import</button>
        </section>
      )}

      {pending && (
        <section className="mt-8 rounded-2xl border border-line p-5" aria-labelledby="pv">
          <h2 id="pv" className="text-lg font-bold">Preview: {pending.detected ? `${pending.label} detected` : pending.label}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[["New records", fmtNumber(pending.fresh.length)], ["Already imported", fmtNumber(pending.duplicates)], ["Skipped (unreadable)", fmtNumber(pending.result.skipped)], ["Date range", range || "—"]].map(([k, v]) => (
              <div key={k}><dt className="label">{k}</dt><dd className="mt-0.5 text-xl font-bold">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">Layout: <code>{pending.result.schema}</code>{pending.quality && <> · Data quality: <b className={pending.quality.level === "good" ? "text-fg" : "text-danger"}>{pending.quality.level}</b> ({Math.round(pending.quality.validShare * 100)}% of rows readable)</>}</p>
          {pending.quality?.notes.map((n) => <p key={n} className="text-sm text-muted">• {n}</p>)}
          {pending.result.warnings.map((w) => <p key={w} className="mt-3 text-sm text-muted">ⓘ {w}</p>)}
          <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="label"><tr><th className="pb-1">When (UTC)</th><th>{PLATFORMS[pending.platform].entityNoun}</th><th>{PLATFORMS[pending.platform].itemNoun}</th><th>Value</th></tr></thead>
            <tbody>{pending.fresh.slice(0, 5).map((r, i) => <tr key={i} className="border-t border-line"><td className="py-1.5 pr-4 text-muted">{new Date(r.ts).toISOString().slice(0, 16).replace("T", " ")}</td><td className="pr-4">{r.entity}</td><td className="pr-4">{r.item ?? "—"}</td><td>{fmtShort(r.value, pending.unit)}</td></tr>)}</tbody></table></div>
          <p className="mt-4 rounded-lg bg-raise p-3 text-sm"><b>What will be stored:</b> timestamp, {PLATFORMS[pending.platform].entityNoun.replace(/ies$/, "y").replace(/s$/, "")} name{pending.platform === "custom" ? "" : `, ${PLATFORMS[pending.platform].itemNoun.replace(/s$/, "")} name`} and the amount. {pending.platform === "discord" ? "Message text, attachments and DM participant names are never read." : "Nothing else from the file is kept."}</p>
          <div className="mt-5 flex gap-3">
            <button className="btn btn-primary" disabled={!pending.fresh.length} onClick={confirm}>{pending.fresh.length ? `Import ${fmtNumber(pending.fresh.length)} records` : "Nothing new to import"}</button>
            <button className="btn" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </section>
      )}

      <section className="mt-10 grid gap-6 md:grid-cols-[1fr_1fr]" aria-labelledby="gh">
        <div>
          <h2 id="gh" className="text-lg font-bold">GitHub: fetch public activity</h2>
          <p className="mt-1 text-sm text-muted">Reads <code>api.github.com/users/&lt;name&gt;/events/public</code> straight from your browser. No login or token, so only public activity from roughly the last 90 days (max 300 events) is available.</p>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); onGithub(); }}>
            <input className="field" placeholder="username" value={gh} onChange={(e) => setGh(e.target.value)} aria-label="GitHub username" />
            <button className="btn" disabled={!gh.trim() || !!busy}>Fetch</button>
          </form>
        </div>
        <div>
          <h2 className="text-lg font-bold">How to get your files</h2>
          <ul className="mt-2 grid gap-2 text-sm text-muted">{SUPPORTED.map((p) => <li key={p}><b className="text-fg">{PLATFORMS[p].label}:</b> {PLATFORMS[p].howTo}</li>)}</ul>
          <p className="mt-3 text-xs text-muted">HTML, TXT and XLSX exports aren&apos;t supported yet.</p>
        </div>
      </section>

      <section className="mt-12"><h2 className="mb-3 text-lg font-bold">Imported datasets</h2><DatasetList /></section>
      <section className="mt-10"><h2 className="mb-3 text-lg font-bold">Import history</h2><HistoryList /></section>
      <p className="mt-10 text-sm text-muted">Ready? <Link href="/studio" className="underline">Create a Wrapped</Link></p>
    </div>
  );
}
