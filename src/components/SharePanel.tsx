"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/cloud/auth";
import { pushRecaps, snapshotOf, syncableSources, type ShareLinkRow } from "@/lib/cloud/sync";
import { resolvePeriod } from "@/lib/recap";
import { approvedPayload, shareItems, type ShareItem } from "@/lib/share";
import { useStore } from "@/lib/store";
import { sourcesInWorker } from "@/lib/work";

export function SharePanel() {
  const { recaps, datasets, mode } = useStore();
  const auth = useAuth();
  const local = recaps.filter(syncableSources);
  const [recapId, setRecapId] = useState("");
  const [items, setItems] = useState<ShareItem[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [visibility, setVisibility] = useState<"unlisted" | "public">("unlisted");
  const [expiry, setExpiry] = useState("");
  const [password, setPassword] = useState("");
  const [made, setMade] = useState<{ url: string; qr: string } | null>(null);
  const [links, setLinks] = useState<ShareLinkRow[]>([]);
  const [msg, setMsg] = useState("");

  const refresh = () => auth.client?.listShareLinks().then(setLinks).catch(() => {});
  useEffect(() => { auth.client?.listShareLinks().then(setLinks).catch(() => {}); }, [auth.client]);

  const pick = async (id: string) => {
    setRecapId(id); setMade(null); setMsg("");
    if (!id) return setItems([]);
    const cfg = recaps.find((r) => r.id === id)!;
    const it = shareItems(await sourcesInWorker(cfg, datasets));
    setItems(it); setChosen(new Set(it.filter((i) => !i.sensitive).map((i) => i.key)));
  };
  const toggle = (k: string) => setChosen((c) => { const n = new Set(c); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const create = async () => {
    try {
      const cfg = recaps.find((r) => r.id === recapId)!;
      // The share link references a cloud recap, so the derived snapshot is uploaded too (stated in the UI above the button).
      await pushRecaps(auth.client!, auth.user!.id, mode, true, [snapshotOf(cfg, await sourcesInWorker(cfg, datasets))]);
      const { keys, stats } = approvedPayload(items, chosen);
      const slug = await auth.client!.createShareLink({ recapId, visibility, expiresAt: expiry ? new Date(`${expiry}T23:59:59`).toISOString() : null, password: password || null, keys, stats });
      const url = `${location.origin}/r/${slug}`;
      setMade({ url, qr: await QRCode.toDataURL(url, { margin: 1, width: 192 }) }); setPassword(""); refresh();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't create the link."); }
  };

  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <div className="grid gap-3 border-t border-line pt-5">
      <h3 className="font-bold">Share a recap</h3>
      <p className="text-sm text-muted">Creates a link anyone can open without an account. Viewers see <b className="text-fg">only the statistics you tick below</b>, never raw data or the full recap. Demo recaps can&apos;t be shared.</p>
      {!local.length ? <p className="text-sm text-muted">Save a recap from the Studio first.</p> : (
        <>
          <label className="label" htmlFor="shr">Recap</label>
          <select id="shr" className="field" value={recapId} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {local.map((r) => <option key={r.id} value={r.id}>{r.name || resolvePeriod(r.period).label}</option>)}
          </select>
        </>
      )}
      {recapId && !items.length && <p className="text-sm text-muted">This recap has no shareable statistics.</p>}
      {items.length > 0 && (
        <div className="grid gap-3">
          {groups.map((g) => (
            <fieldset key={g} className="rounded-lg border border-line p-3">
              <legend className="px-1 text-sm font-bold">{g}</legend>
              {items.filter((i) => i.group === g).map((i) => (
                <label key={i.key} className="flex items-start gap-2 py-1 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" checked={chosen.has(i.key)} onChange={() => toggle(i.key)} />
                  <span><b>{i.label}:</b> {i.display}{i.sensitive && <span className="ml-2 rounded bg-raise px-1.5 text-xs text-muted">may identify you or others</span>}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <div className="grid gap-2 sm:grid-cols-3">
            <div><label className="label" htmlFor="vis">Visibility</label>
              <select id="vis" className="field" value={visibility} onChange={(e) => setVisibility(e.target.value as "unlisted" | "public")}>
                <option value="unlisted">Unlisted (link only)</option><option value="public">Public</option></select></div>
            <div><label className="label" htmlFor="exp">Expires (optional)</label><input id="exp" type="date" className="field" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></div>
            <div><label className="label" htmlFor="pwd">Password (optional)</label><input id="pwd" type="password" minLength={6} className="field" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></div>
          </div>
          <p className="text-sm text-muted">Creating the link also uploads this recap&apos;s derived snapshot to your account (never raw records).</p>
          <button className="btn btn-primary w-fit" disabled={!chosen.size} onClick={create}>Create share link</button>
        </div>
      )}
      {made && (
        <div className="flex flex-wrap items-center gap-4 rounded-lg bg-raise p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={made.qr} alt="QR code for the share link" width={96} height={96} className="rounded bg-white" />
          <div className="grid gap-2 text-sm"><code className="break-all">{made.url}</code><button className="btn w-fit" onClick={() => navigator.clipboard.writeText(made.url).then(() => setMsg("Link copied."))}>Copy link</button></div>
        </div>
      )}
      {links.length > 0 && (
        <ul className="grid gap-2 text-sm">
          {links.map((l) => {
            const dead = !!l.revoked_at || (l.expires_at && new Date(l.expires_at) < new Date());
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2">
                <code className="flex-1 truncate">/r/{l.slug.slice(0, 6)}…</code>
                <span className="text-muted">{l.revoked_at ? "revoked" : dead ? "expired" : l.visibility} · {l.view_count} views</span>
                {!dead && <button className="btn" onClick={async () => { await auth.client!.revokeShareLink(l.id); refresh(); }}>Revoke</button>}
                <button className="btn" onClick={async () => { await auth.client!.deleteShareLink(l.id); refresh(); }}>Delete</button>
              </li>
            );
          })}
        </ul>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
