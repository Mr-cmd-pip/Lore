"use client";
import { toCanvas } from "html-to-image";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RecapConfig } from "@/lib/recap";
import { LevelCtx } from "./motion";
import { Stage } from "./slides";
import { frameAt, VIDEO_SIZES, videoSupport, type VideoSize } from "./video";

type Phase = { name: "idle" } | { name: "frames"; i: number } | { name: "recording"; t: number } | { name: "done"; url: string; ext: string; size: number } | { name: "error"; msg: string };

/**
 * Renders every slide as a still, then records them with slow push-ins and cross-fades into a real video file.
 * The recording runs in real time (a 30 s video takes 30 s), so keep this tab visible.
 */
export function VideoExport({ cfg, count, render, name, onClose }: { cfg: RecapConfig; count: number; render: (i: number) => ReactNode; name: string; onClose: () => void }) {
  const support = useMemo(() => videoSupport(), []);
  const [size, setSize] = useState<VideoSize>("story");
  const [sec, setSec] = useState(3);
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const frames = useRef<HTMLCanvasElement[]>([]);
  const cancelled = useRef(false);
  const node = useRef<HTMLDivElement>(null);
  const dims = VIDEO_SIZES[size];
  const url = phase.name === "done" ? phase.url : undefined;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const start = () => { cancelled.current = false; frames.current = []; setPhase({ name: "frames", i: 0 }); };
  const cancel = () => { cancelled.current = true; setPhase({ name: "idle" }); };

  async function record() {
    if (!support) return;
    const canvas = document.createElement("canvas");
    canvas.width = dims.w; canvas.height = dims.h;
    const ctx = canvas.getContext("2d")!;
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: support.mime, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((ok) => { rec.onstop = () => ok(); });
    const draw = (i: number, alpha: number, zoom: number) => {
      const f = frames.current[i];
      ctx.globalAlpha = alpha;
      ctx.drawImage(f, (dims.w * (1 - zoom)) / 2, (dims.h * (1 - zoom)) / 2, dims.w * zoom, dims.h * zoom);
    };
    rec.start(1000);
    const t0 = performance.now();
    await new Promise<void>((ok) => {
      const tick = () => {
        if (cancelled.current) return ok();
        const t = (performance.now() - t0) / 1000, fr = frameAt(t, count, sec);
        ctx.globalAlpha = 1; ctx.clearRect(0, 0, dims.w, dims.h);
        draw(fr.index, 1, fr.zoom);
        if (fr.next !== undefined) draw(fr.next, fr.mix, 1);
        setPhase({ name: "recording", t: Math.min(1, t / (count * sec)) });
        if (fr.done) return ok();
        requestAnimationFrame(tick);
      };
      tick();
    });
    if (rec.state !== "inactive") rec.stop();
    await stopped;
    if (cancelled.current) return;
    const type = rec.mimeType || support.mime; // what the browser actually produced decides the extension
    const blob = new Blob(chunks, { type });
    setPhase({ name: "done", url: URL.createObjectURL(blob), ext: type.startsWith("video/mp4") ? "mp4" : "webm", size: blob.size });
  }

  // frame capture: one slide at a time, after it has had a moment to lay out
  useEffect(() => {
    if (phase.name !== "frames") return;
    const i = phase.i;
    const timer = setTimeout(async () => {
      if (cancelled.current) return;
      try {
        await document.fonts.ready;
        frames.current[i] = await toCanvas(node.current!, { width: dims.w, height: dims.h, pixelRatio: 1, cacheBust: true });
        if (cancelled.current) return;
        if (i + 1 < count) setPhase({ name: "frames", i: i + 1 });
        else void record();
      } catch { setPhase({ name: "error", msg: "A slide couldn't be rendered for the video." }); }
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Export video" className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4 text-[#f4f1ea]">
      <div className="w-full max-w-md rounded-2xl bg-[#17171a] p-5 text-sm">
        <h2 className="text-lg font-bold">Export video</h2>
        {!support ? (
          <p className="mt-3" role="status">This browser can&apos;t record video from a canvas (no MediaRecorder support), so video export isn&apos;t available here. Use PNG or PDF, or try a current Chrome, Edge, Firefox or Safari.</p>
        ) : (
          <>
            <p className="mt-2 text-[#b9b5ab]">Your browser will produce a <b>{support.label}</b> file ({support.mime.split(";")[0]}). Still slides with slow zooms and cross-fades, not a screen recording. It records in real time, so keep this tab open.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1"><span>Shape</span><select className="rounded-lg bg-[#26262b] p-2" value={size} disabled={phase.name !== "idle" && phase.name !== "done" && phase.name !== "error"} onChange={(e) => setSize(e.target.value as VideoSize)}>
                {Object.entries(VIDEO_SIZES).map(([k, v]) => <option key={k} value={k}>{v.label} · {v.w}×{v.h}</option>)}</select></label>
              <label className="grid gap-1"><span>Seconds per slide</span><select className="rounded-lg bg-[#26262b] p-2" value={sec} disabled={phase.name === "frames" || phase.name === "recording"} onChange={(e) => setSec(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
            </div>
            <p className="mt-2 text-[#b9b5ab]">Length: about {count * sec} seconds.</p>
            {phase.name === "frames" && <p className="mt-3" role="status">Preparing slide {phase.i + 1} of {count}…</p>}
            {phase.name === "recording" && <div className="mt-3"><div role="progressbar" aria-label="Recording progress" aria-valuenow={Math.round(phase.t * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded bg-[#26262b]"><div className="h-full bg-[#c8ff3d]" style={{ width: `${phase.t * 100}%` }} /></div><p className="mt-1" role="status">Recording… {Math.round(phase.t * 100)}%</p></div>}
            {phase.name === "error" && <p role="alert" className="mt-3 text-[#ff8a8a]">{phase.msg}</p>}
            {phase.name === "done" && (
              <p className="mt-3" role="status">Done: {(phase.size / 1048576).toFixed(1)} MB {phase.ext.toUpperCase()}.{" "}
                <a className="font-bold underline" href={phase.url} download={`${name}-${size}.${phase.ext}`}>Download video</a></p>
            )}
          </>
        )}
        <div className="mt-5 flex justify-end gap-2">
          {(phase.name === "frames" || phase.name === "recording") && <button className="rounded-lg border border-current px-3 py-2" onClick={cancel}>Cancel</button>}
          {support && (phase.name === "idle" || phase.name === "done" || phase.name === "error") && <button className="rounded-lg bg-[#c8ff3d] px-3 py-2 font-bold text-black" onClick={start}>{phase.name === "done" ? "Record again" : "Start"}</button>}
          <button className="rounded-lg border border-current px-3 py-2" onClick={() => { cancelled.current = true; onClose(); }}>Close</button>
        </div>
      </div>

      {phase.name === "frames" && (
        <div aria-hidden style={{ position: "fixed", left: -99999, top: 0, width: dims.w, height: dims.h }}>
          <LevelCtx.Provider value="off">
            <Stage cfg={cfg} className="size-full"><div ref={node} key={phase.i} className="absolute inset-0 overflow-hidden" style={{ width: dims.w, height: dims.h }}>{render(phase.i)}</div></Stage>
          </LevelCtx.Provider>
        </div>
      )}
    </div>
  );
}
