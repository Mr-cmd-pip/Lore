"use client";
import Link from "next/link";
import { useState } from "react";
import { SharePanel } from "./SharePanel";
import { GithubConnect } from "./GithubConnect";
import { useAuth } from "@/lib/cloud/auth";
import type { Mode } from "@/lib/cloud/config";
import { describeSnapshot, pushRecaps, snapshotOf, syncableSources, type CloudRecapRow, type RecapSnapshot } from "@/lib/cloud/sync";
import { resolvePeriod } from "@/lib/recap";
import { useStore } from "@/lib/store";
import { sourcesInWorker } from "@/lib/work";

const MODES: { id: Mode; title: string; body: string }[] = [
  { id: "guest", title: "Guest", body: "No account. Everything stays on this device." },
  { id: "private", title: "Private", body: "Guest, plus a hard block: Lore makes no cloud connections at all, not even sign-in." },
  { id: "account", title: "Account", body: "Sign in to sync the recaps you choose across devices. Raw data still never uploads." },
];

export function CloudPanel() {
  const { mode, setMode, recaps, datasets, saveRecap } = useStore();
  const auth = useAuth();
  const [picked, setPicked] = useState<Record<string, RecapSnapshot | null>>({});
  const [status, setStatus] = useState("");
  const [cloud, setCloud] = useState<CloudRecapRow[] | null>(null);
  const signedIn = !!auth.user;
  const local = recaps.filter(syncableSources);

  const toggle = async (id: string) => {
    if (picked[id] !== undefined) return setPicked(({ [id]: _x, ...rest }) => (void _x, rest));
    const cfg = recaps.find((r) => r.id === id)!;
    const sources = await sourcesInWorker(cfg, datasets);
    setPicked((p) => ({ ...p, [id]: snapshotOf(cfg, sources) }));
  };
  const upload = async () => {
    const snaps = Object.values(picked).filter((s): s is RecapSnapshot => !!s);
    try {
      const { pushed } = await pushRecaps(auth.client!, auth.user!.id, mode, signedIn, snaps);
      await auth.client!.setSyncMode(auth.user!.id, "account");
      setStatus(`Uploaded ${pushed} recap${pushed === 1 ? "" : "s"}.`); setPicked({});
    } catch (e) { setStatus(e instanceof Error ? e.message : "Upload failed."); }
  };
  const load = async () => { try { setCloud(await auth.client!.listRecaps()); } catch (e) { setStatus(e instanceof Error ? e.message : "Couldn't load."); } };

  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-2">
        <legend className="label mb-1">How Lore stores your data</legend>
        {MODES.map((m) => (
          <label key={m.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${mode === m.id ? "border-accent" : "border-line"} ${m.id === "account" && !auth.configured ? "opacity-50" : ""}`}>
            <input type="radio" name="mode" className="mt-1 accent-[var(--accent)]" checked={mode === m.id} disabled={m.id === "account" && !auth.configured} onChange={() => setMode(m.id)} />
            <span><b>{m.title}</b><span className="block text-sm text-muted">{m.body}</span></span>
          </label>
        ))}
        {!auth.configured && <p className="text-sm text-muted">Account mode is unavailable here: this deployment has no Supabase project configured.</p>}
      </fieldset>

      {mode === "account" && auth.configured && !signedIn && !auth.loading && (
        <p className="text-sm">You&apos;re in Account mode but signed out. <Link href="/login" className="underline">Sign in</Link>. Nothing is uploaded automatically, before or after you sign in.</p>
      )}

      {signedIn && (
        <div className="grid gap-5 border-t border-line pt-5">
          <p className="text-sm">Signed in as <b>{auth.user!.email}</b>. <button className="underline" onClick={auth.signOut}>Sign out</button></p>

          <div>
            <h3 className="font-bold">Choose what to sync</h3>
            <p className="mb-2 text-sm text-muted">Nothing is uploaded unless you tick it here. Only derived statistics are sent, never your raw records.</p>
            {!local.length && <p className="text-sm text-muted">No saved recaps to sync yet (demo recaps never sync).</p>}
            <ul className="grid gap-2">
              {local.map((r) => {
                const snap = picked[r.id];
                return (
                  <li key={r.id} className="rounded-lg border border-line p-3">
                    <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={r.id in picked} onChange={() => toggle(r.id)} />{r.name || resolvePeriod(r.period).label}</label>
                    {snap && <ul className="mt-2 list-disc pl-6 text-sm text-muted">{describeSnapshot(snap).map((t) => <li key={t}>{t}</li>)}</ul>}
                  </li>
                );
              })}
            </ul>
            <button className="btn btn-primary mt-3" disabled={!Object.keys(picked).length} onClick={upload}>Upload selected</button>
          </div>

          <div>
            <h3 className="font-bold">Recaps in your account</h3>
            <button className="btn mt-2" onClick={load}>Load from cloud</button>
            {cloud && (
              <ul className="mt-3 grid gap-2">
                {cloud.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 text-sm"><span className="flex-1 truncate">{c.name || "Untitled"}</span>
                    {recaps.some((r) => r.id === c.id) ? <span className="text-muted">On this device</span>
                      : <button className="btn" onClick={async () => { await saveRecap({ ...c.config, snapshot: c.stats.sources }); setStatus("Added to this device."); }}>Add to this device</button>}
                  </li>
                ))}
                {!cloud.length && <li className="text-sm text-muted">Nothing synced yet.</li>}
              </ul>
            )}
          </div>

          <div className="grid gap-2 border-t border-line pt-5">
            <h3 className="font-bold text-danger">Danger zone</h3>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-danger" onClick={async () => { if (confirm("Delete everything synced to your account? Data on this device is not affected.")) { try { await auth.client!.deleteMyCloudData(); setCloud(null); setStatus("Cloud data deleted."); } catch (e) { setStatus(e instanceof Error ? e.message : "Failed."); } } }}>Delete my cloud data</button>
              <button className="btn btn-danger" onClick={async () => { if (confirm("Permanently delete your Lore account and all cloud data? Data on this device is not affected.")) setStatus((await auth.deleteAccount()) ?? "Account deleted."); }}>Delete my account</button>
            </div>
          </div>
        </div>
      )}
      {signedIn && <SharePanel />}
      {signedIn && <GithubConnect />}
      {status && <p role="status" className="text-sm">{status}</p>}
    </div>
  );
}
