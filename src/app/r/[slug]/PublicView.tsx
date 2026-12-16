"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchShared } from "@/lib/cloud/public";
import type { PublicRecap } from "@/lib/share";

export function PublicView({ slug }: { slug: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "gone" } | { status: "ok"; data: PublicRecap }>({ status: "loading" });
  const [pw, setPw] = useState("");
  const [wrong, setWrong] = useState(false);

  const load = async (password?: string) => {
    const r = await fetchShared(slug, password);
    if (!r) return setState({ status: "gone" });
    setWrong(!!password && r.locked);
    setState({ status: "ok", data: r });
  };
  useEffect(() => {
    let dead = false;
    fetchShared(slug).then((r) => { if (!dead) setState(r ? { status: "ok", data: r } : { status: "gone" }); });
    return () => { dead = true; };
  }, [slug]);

  const groups = new Map<string, { label: string; display: string }[]>();
  if (state.status === "ok" && !state.data.locked) for (const k of state.data.keys ?? []) { const s = state.data.stats?.[k]; if (s) groups.set(s.group, [...(groups.get(s.group) ?? []), s]); }

  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-6 py-12">
      <Link href="/" className="text-lg font-extrabold">Lore</Link>
      {state.status === "loading" && <p role="status" className="text-muted">Loading…</p>}
      {state.status === "gone" && (
        <div><h1 className="text-3xl font-bold">This recap isn&apos;t available</h1>
          <p className="mt-2 text-muted">The link may be mistyped, expired or revoked by its owner. (Public share links are also switched off in some builds, including the current beta.)</p></div>
      )}
      {state.status === "ok" && state.data.locked && (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); load(pw); }}>
          <h1 className="text-3xl font-bold">This recap is password protected</h1>
          <label htmlFor="pw" className="label">Password</label>
          <input id="pw" type="password" className="field" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" required />
          {wrong && <p role="alert" className="text-sm text-danger">That password didn&apos;t work.</p>}
          <button className="btn btn-primary w-fit">View recap</button>
        </form>
      )}
      {state.status === "ok" && !state.data.locked && (
        <article className="grid gap-5">
          <h1 className="text-4xl font-bold tracking-tight">{state.data.name || "A year, as lore."}</h1>
          {[...groups].map(([g, rows]) => (
            <section key={g} className="rounded-xl border border-line p-4">
              <h2 className="mb-2 font-bold">{g}</h2>
              <dl className="grid gap-1 text-sm">{rows.map((r) => <div key={r.label} className="flex justify-between gap-4"><dt className="text-muted">{r.label}</dt><dd className="text-right font-medium">{r.display}</dd></div>)}</dl>
            </section>
          ))}
          <p className="text-sm text-muted">Only the statistics the owner chose to share are shown. Raw data never leaves their device.</p>
        </article>
      )}
    </main>
  );
}
