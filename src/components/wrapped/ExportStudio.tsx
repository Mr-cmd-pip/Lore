"use client";
import { toCanvas } from "html-to-image";
import JSZip from "jszip";
import { useEffect, useMemo, useRef, useState } from "react";
import { backdropBlobs, drawBackdrop, easeInOut, lerpBlobs } from "@/lib/backdrop";
import { CHAPTERS } from "@/lib/life";
import { KINDS, PALETTES, sourceLabel, type PaletteId, type RecapConfig, type Slide, type SlideKind, type SourceData } from "@/lib/recap";
import { estimateVideoBytes, fileSafe, fmtBytes, IMAGE_SCALES, outSize, pageMm, RATIOS, VIDEO_QUALITY, type ImageScale, type RatioId, type VideoQuality } from "./export";
import { ExportFrame } from "./SlideView";
import { frameAt, videoSupport } from "./video";

type Tab = "image" | "video" | "pdf";
type Phase = { name: "idle" } | { name: "work"; label: string; p: number } | { name: "done"; url: string; file: string; size: number; warn?: string } | { name: "error"; msg: string };
const FPS = 30;

/** Real duration of a recorded file in seconds (MediaRecorder files often lack a duration header, so seek past the end to learn it), or undefined if the browser can't tell. */
async function recordedSeconds(url: string): Promise<number | undefined> {
  const v = document.createElement("video");
  v.muted = true; v.preload = "metadata"; v.src = url;
  try {
    await new Promise<void>((ok, bad) => { v.onloadedmetadata = () => ok(); v.onerror = () => bad(new Error("load")); setTimeout(() => bad(new Error("timeout")), 8000); });
    if (!Number.isFinite(v.duration)) await new Promise<void>((ok, bad) => { v.ondurationchange = () => { if (Number.isFinite(v.duration)) ok(); }; v.currentTime = 1e7; setTimeout(() => bad(new Error("timeout")), 8000); });
    return v.duration;
  } catch { return undefined; } finally { v.removeAttribute("src"); v.load(); }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function Sel({ label, value, onChange, busy, children }: { label: string; value: string; onChange: (v: string) => void; busy: boolean; children: React.ReactNode }) {
  return <label className="grid gap-1"><span>{label}</span><select className="rounded-lg bg-[#26262b] p-2" value={value} disabled={busy} onChange={(e) => onChange(e.target.value)}>{children}</select></label>;
}
const slideLabel = (s: Slide, multi: boolean) => (s.kind === "chapter" ? CHAPTERS.find((c) => c.id === s.chapter)?.title ?? "Chapter" : s.kind === "intro" ? "Intro" : s.kind === "overview" ? "Overview" : s.kind === "summary" ? "Summary" : KINDS.find((k) => k.id === s.kind)?.label ?? s.kind) + (multi && s.source ? ` · ${sourceLabel(s.source)}` : "");

/**
 * Export dialog: live preview of exactly what will be rendered, shape/resolution/theme/background/slide choices, progress and cancel.
 * Everything is produced in this browser; nothing is uploaded.
 */
export function ExportStudio({ cfg, slides, live, period, kinds, startIndex, onClose }: { cfg: RecapConfig; slides: Slide[]; live: SourceData[]; period: string; kinds: Set<SlideKind>; startIndex: number; onClose: () => void }) {
  const support = useMemo(() => videoSupport(), []);
  const [tab, setTab] = useState<Tab>("image");
  const [ratio, setRatio] = useState<RatioId>("9:16");
  const [scale, setScale] = useState<ImageScale>(1);
  const [vq, setVq] = useState<VideoQuality>("sd");
  const [sec, setSec] = useState(3);
  const [backdrop, setBackdrop] = useState(true);
  const [palette, setPalette] = useState<PaletteId>(cfg.palette);
  const [sel, setSel] = useState<Record<Tab, number[]>>(() => ({ image: [startIndex], pdf: [slides.length - 1], video: slides.map((_, i) => i) }));
  const [pv, setPv] = useState(0);
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [cap, setCap] = useState<number | null>(null);
  const [printing, setPrinting] = useState(false);
  const cancelled = useRef(false);
  const node = useRef<HTMLDivElement>(null);
  const url = phase.name === "done" ? phase.url : undefined;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") { cancelled.current = true; onClose(); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  const c2: RecapConfig = useMemo(() => ({ ...cfg, palette }), [cfg, palette]);
  const L = RATIOS[ratio];
  const idx = sel[tab];
  const cur = idx[Math.min(pv, idx.length - 1)];
  const busy = phase.name === "work" || printing;
  const multi = live.length > 1;
  const base = `lore-${fileSafe(period)}-${ratio.replace(":", "x")}`;
  const frame = (i: number, transparent = false) => <ExportFrame cfg={c2} live={live} slides={slides} index={i} period={period} kinds={kinds} w={L.w} h={L.h} backdrop={backdrop} transparent={transparent} />;

  const toggle = (i: number) => setSel((s) => ({ ...s, [tab]: s[tab].includes(i) ? s[tab].filter((x) => x !== i) : [...s[tab], i].sort((a, b) => a - b) }));
  const setAll = (v: number[]) => { setSel((s) => ({ ...s, [tab]: v })); setPv(0); };

  async function capture(i: number, pixelRatio: number) {
    setCap(i);
    await wait(650); // let fonts and layout settle for this slide
    await document.fonts.ready;
    if (!node.current) throw new Error("render surface missing");
    return toCanvas(node.current, { width: L.w, height: L.h, pixelRatio, cacheBust: true, filter: (n) => !(n instanceof HTMLElement && n.hasAttribute("data-noexport")) });
  }

  async function runImage() {
    const zip = idx.length > 1 ? new JSZip() : null;
    let single: { blob: Blob; name: string } | undefined;
    for (let n = 0; n < idx.length; n++) {
      if (cancelled.current) return;
      setPhase({ name: "work", label: `Rendering slide ${n + 1} of ${idx.length}`, p: n / idx.length });
      const canvas = await capture(idx[n], scale);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      canvas.width = canvas.height = 0; // release memory early
      if (!blob) throw new Error(`The browser couldn't encode a ${L.w * scale}×${L.h * scale} image. Try Standard resolution.`);
      const name = `${base}-${String(idx[n] + 1).padStart(2, "0")}-${slides[idx[n]].kind}.png`;
      if (zip) zip.file(name, blob); else single = { blob, name };
    }
    if (cancelled.current) return;
    const out = zip ? await zip.generateAsync({ type: "blob", compression: "STORE" }) : single!.blob;
    setPhase({ name: "done", url: URL.createObjectURL(out), file: zip ? `${base}.zip` : single!.name, size: out.size });
  }

  async function runVideo() {
    if (!support) return;
    const q = VIDEO_QUALITY[vq], dims = outSize(ratio, q.scale);
    const frames: HTMLCanvasElement[] = [];
    for (let n = 0; n < idx.length; n++) {
      if (cancelled.current) return;
      setPhase({ name: "work", label: `Preparing slide ${n + 1} of ${idx.length}`, p: n / idx.length / 2 });
      frames.push(await capture(idx[n], q.scale));
    }
    setCap(null);
    const canvas = document.createElement("canvas");
    canvas.width = dims.w; canvas.height = dims.h;
    const ctx = canvas.getContext("2d")!;
    const pal = PALETTES[palette];
    const rec = new MediaRecorder(canvas.captureStream(FPS), { mimeType: support.mime, videoBitsPerSecond: q.bps });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((ok) => { rec.onstop = () => ok(); });
    const draw = (i: number, alpha: number, zoom: number) => { ctx.globalAlpha = alpha; ctx.drawImage(frames[i], (dims.w * (1 - zoom)) / 2, (dims.h * (1 - zoom)) / 2, dims.w * zoom, dims.h * zoom); };
    rec.start(1000);
    const t0 = performance.now();
    await new Promise<void>((ok) => {
      let last = -Infinity;
      const tick = () => {
        if (cancelled.current) return ok();
        const now = performance.now();
        // The stream samples at FPS; drawing (and re-rendering progress) faster only steals CPU from the encoder.
        if (now - last < 1000 / FPS - 2) { requestAnimationFrame(tick); return; }
        last = now;
        const t = (now - t0) / 1000, fr = frameAt(t, idx.length, sec);
        ctx.globalAlpha = 1; ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, dims.w, dims.h);
        if (backdrop) {
          const a = backdropBlobs(idx[fr.index]), b = fr.index + 1 < idx.length ? backdropBlobs(idx[fr.index + 1]) : a;
          drawBackdrop(ctx, dims.w, dims.h, lerpBlobs(a, b, easeInOut(fr.morph)), [pal.a, pal.b, pal.c]);
        }
        draw(fr.index, 1, fr.zoom);
        if (fr.next !== undefined) draw(fr.next, fr.mix, 1);
        setPhase({ name: "work", label: "Recording (real time, keep this tab visible)", p: 0.5 + Math.min(1, t / (idx.length * sec)) / 2 });
        if (fr.done) return ok();
        requestAnimationFrame(tick);
      };
      tick();
    });
    if (rec.state !== "inactive") rec.stop();
    await stopped;
    if (cancelled.current) return;
    const type = rec.mimeType || support.mime; // what the browser really produced decides the extension
    const blob = new Blob(chunks, { type });
    const url = URL.createObjectURL(blob), want = idx.length * sec, got = await recordedSeconds(url);
    // A starved encoder (slow or busy device) can silently drop most of a real-time recording, so say so instead of presenting a broken file as done.
    const warn = got !== undefined && got < want * 0.8 ? `This browser could only record ${got.toFixed(1)} s of the expected ${want} s because it couldn't keep up. Close other tabs and apps, or choose fewer slides or SD quality, and record again.` : undefined;
    setPhase({ name: "done", url, file: `${base}.${type.startsWith("video/mp4") ? "mp4" : "webm"}`, size: blob.size, warn });
  }

  async function start() {
    if (!idx.length) return;
    cancelled.current = false;
    if (tab === "pdf") {
      setPrinting(true);
      await wait(700);
      const done = () => { setPrinting(false); window.removeEventListener("afterprint", done); };
      window.addEventListener("afterprint", done);
      window.print();
      return;
    }
    try { await (tab === "image" ? runImage() : runVideo()); }
    catch (e) { if (!cancelled.current) setPhase({ name: "error", msg: e instanceof Error && e.message.includes("encode") ? e.message : "A slide couldn't be rendered. Try Standard resolution or fewer slides." }); }
    finally { setCap(null); }
  }
  const cancel = () => { cancelled.current = true; setCap(null); setPhase({ name: "idle" }); };

  const pm = pageMm(ratio);
  const px = (pm.w * 96) / 25.4;
  const out = outSize(ratio, tab === "video" ? VIDEO_QUALITY[vq].scale : scale);
  const PW = 250;
  return (
    <div role="dialog" aria-modal="true" aria-label="Export" className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/70 p-3 text-[#f4f1ea]">
      <div className="my-auto w-full max-w-3xl rounded-2xl bg-[#17171a] p-5 text-sm">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Export</h2><p className="text-[#b9b5ab]">Made in your browser. Nothing is uploaded.</p></div>
        <div role="tablist" aria-label="Export type" className="mt-3 flex gap-2">
          {([["image", "Image"], ["video", "Video"], ["pdf", "PDF"]] as const).map(([t, l]) => (
            <button key={t} role="tab" aria-selected={tab === t} disabled={busy} onClick={() => { setTab(t); setPv(0); setPhase({ name: "idle" }); }} className={`rounded-full border px-4 py-1.5 font-semibold ${tab === t ? "border-[#c8ff3d] bg-[#c8ff3d] text-black" : "border-current"}`}>{l}</button>
          ))}
        </div>

        <div className="mt-4 grid gap-5 md:grid-cols-[250px_1fr]">
          <div>
            <div className="overflow-hidden rounded-lg border border-white/15" style={{ width: PW, height: (PW * L.h) / L.w }} role="img" aria-label={`Preview of ${cur === undefined ? "nothing" : slideLabel(slides[cur], multi)}`}>
              {cur !== undefined && <div data-export-frame style={{ width: L.w, height: L.h, transform: `scale(${PW / L.w})`, transformOrigin: "top left" }}>{frame(cur)}</div>}
            </div>
            <div className="mt-2 flex items-center justify-between text-[#b9b5ab]">
              <button className="rounded border border-current px-2 py-1 disabled:opacity-40" disabled={pv <= 0} onClick={() => setPv(pv - 1)} aria-label="Previous preview">‹</button>
              <span>{idx.length ? `${Math.min(pv, idx.length - 1) + 1} of ${idx.length}` : "no slides"}</span>
              <button className="rounded border border-current px-2 py-1 disabled:opacity-40" disabled={pv >= idx.length - 1} onClick={() => setPv(pv + 1)} aria-label="Next preview">›</button>
            </div>
          </div>

          <div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Sel busy={busy} label="Aspect ratio" value={ratio} onChange={(v) => setRatio(v as RatioId)}>{Object.entries(RATIOS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Sel>
              {tab === "image" && <Sel busy={busy} label="Resolution" value={String(scale)} onChange={(v) => setScale(Number(v) as ImageScale)}>{Object.entries(IMAGE_SCALES).map(([k, v]) => <option key={k} value={k}>{v} · {outSize(ratio, Number(k)).w}×{outSize(ratio, Number(k)).h}</option>)}</Sel>}
              {tab === "video" && <Sel busy={busy} label="Quality" value={vq} onChange={(v) => setVq(v as VideoQuality)}>{Object.entries(VIDEO_QUALITY).map(([k, v]) => <option key={k} value={k}>{v.label} · {outSize(ratio, v.scale).w}×{outSize(ratio, v.scale).h}</option>)}</Sel>}
              {tab === "video" && <Sel busy={busy} label="Seconds per slide" value={String(sec)} onChange={(v) => setSec(Number(v))}>{[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n}>{n}</option>)}</Sel>}
              <Sel busy={busy} label="Theme" value={palette} onChange={(v) => setPalette(v as PaletteId)}>{Object.keys(PALETTES).map((k) => <option key={k}>{k}</option>)}</Sel>
              <label className="flex items-center gap-2 self-end pb-2"><input type="checkbox" checked={backdrop} disabled={busy} onChange={(e) => setBackdrop(e.target.checked)} /> Show background shapes</label>
            </div>

            <fieldset className="mt-3" disabled={busy}>
              <legend className="mb-1 flex w-full items-center justify-between"><span>Slides ({idx.length} of {slides.length})</span>
                <span className="flex gap-2 text-[#b9b5ab]">
                  <button type="button" className="underline" onClick={() => setAll(slides.map((_, i) => i))}>All</button>
                  <button type="button" className="underline" onClick={() => setAll([startIndex])}>Current</button>
                  <button type="button" className="underline" onClick={() => setAll([slides.length - 1])}>Summary</button>
                </span></legend>
              <div className="max-h-36 overflow-y-auto rounded-lg bg-[#26262b] p-2">
                {slides.map((s, i) => <label key={s.id} className="flex items-center gap-2 py-0.5"><input type="checkbox" checked={idx.includes(i)} onChange={() => toggle(i)} /> <span className="text-[#b9b5ab]">{i + 1}.</span> {slideLabel(s, multi)}</label>)}
              </div>
            </fieldset>

            <p className="mt-3 text-[#b9b5ab]" aria-live="polite">
              {tab === "image" && <>{idx.length} PNG{idx.length === 1 ? "" : "s"} of {out.w}×{out.h}{idx.length > 1 ? ", delivered as one .zip" : ""}. File size depends on the slide; the real size is shown when it&apos;s done.{scale === 2 ? " High resolution needs plenty of memory; if this device can't allocate it you'll be told, and can use Standard." : ""}</>}
              {tab === "video" && (support
                ? <>Your browser will produce a <b>{support.label}</b> file ({support.mime.split(";")[0]}), {out.w}×{out.h}, about {idx.length * sec} s, roughly {fmtBytes(estimateVideoBytes(VIDEO_QUALITY[vq].bps, idx.length * sec))} (a target; the real size is shown afterwards). Slides cross-fade with a slow push-in and the background shapes drift between slides. The live viewer&apos;s slide-in motion and on-slide animations are not reproduced: video uses each slide&apos;s finished state. Recording runs in real time.</>
                : <span role="status">This browser can&apos;t record video from a canvas (no MediaRecorder support), so video export isn&apos;t available here. Use Image or PDF, or try a current Chrome, Edge, Firefox or Safari.</span>)}
              {tab === "pdf" && <>One page per selected slide ({pm.w}×{pm.h} mm). The PDF is made by your browser&apos;s print dialog: choose &ldquo;Save as PDF&rdquo;. Chromium and Firefox honour the page size; Safari uses its default paper size.</>}
            </p>

            {phase.name === "work" && <div className="mt-3" role="status"><div>{phase.label}</div><div role="progressbar" aria-label="Export progress" aria-valuenow={Math.round(phase.p * 100)} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full bg-[#c8ff3d]" style={{ width: `${phase.p * 100}%` }} /></div></div>}
            {phase.name === "error" && <p role="alert" className="mt-3 text-[#ff8a8a]">{phase.msg}</p>}
            {phase.name === "done" && <p className="mt-3" role="status">Done: {fmtBytes(phase.size)}. <a className="font-bold underline" href={phase.url} download={phase.file}>Download {phase.file.split(".").pop()!.toUpperCase()}</a></p>}
            {phase.name === "done" && phase.warn && <p className="mt-2 rounded-lg border border-danger/50 bg-danger/10 p-3 text-sm" role="alert">{phase.warn}</p>}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          {phase.name === "work" && <button className="rounded-lg border border-current px-3 py-2" onClick={cancel}>Cancel</button>}
          {!busy && (tab !== "video" || support) && <button className="rounded-lg bg-[#c8ff3d] px-3 py-2 font-bold text-black disabled:opacity-50" disabled={!idx.length} onClick={start}>{tab === "image" ? (idx.length > 1 ? `Export ${idx.length} PNGs` : "Export PNG") : tab === "video" ? "Record video" : "Open print dialog"}</button>}
          <button className="rounded-lg border border-current px-3 py-2" onClick={() => { cancelled.current = true; onClose(); }}>Close</button>
        </div>
      </div>

      {cap !== null && <div aria-hidden style={{ position: "fixed", left: -99999, top: 0, width: L.w, height: L.h }}><div ref={node} key={`${cap}-${tab}`} style={{ width: L.w, height: L.h }}>{frame(cap, tab === "video")}</div></div>}

      {printing && (
        <div className="print-only print-sheet" aria-hidden>
          <style>{`@page { size: ${pm.w}mm ${pm.h}mm; margin: 0; }`}</style>
          {idx.map((i) => (
            <div key={i} style={{ width: `${pm.w}mm`, height: `${pm.h}mm`, overflow: "hidden", breakAfter: "page" }}>
              <div style={{ width: L.w, height: L.h, transform: `scale(${px / L.w})`, transformOrigin: "top left" }}>{frame(i)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
