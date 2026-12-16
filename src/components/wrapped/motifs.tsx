"use client";
import { motion, useTransform, type MotionValue } from "motion/react";
import { useLevel } from "./motion";

/**
 * One decorative composition per platform, used behind the intro and total slides. Purely visual: the shapes are generated from a seed
 * and encode no data. They are original drawings (no platform logos, interfaces or trade dress).
 */
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const C = ["var(--rw-a)", "var(--rw-b)", "var(--rw-c)"];

type G = { r: () => number; draw: boolean };

/** Spotify: an equaliser, rhythmic bars of different heights. */
const spotify = ({ r }: G) => <g>{Array.from({ length: 15 }, (_, i) => { const h = 18 + r() * 70; return <rect key={i} x={3 + i * 5.7} y={160 - h} width={3.6} height={h} rx={1.8} fill={C[i % 3]} opacity={0.55} />; })}</g>;

/** Discord: a network of nodes, with a few speech-bubble shapes. */
const discord = ({ r, draw }: G) => {
  const pts = Array.from({ length: 10 }, () => [8 + r() * 74, 14 + r() * 130] as const);
  const edges = pts.flatMap((p, i) => pts.slice(i + 1).filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 48).map((q) => [p, q] as const));
  return <g>
    {edges.map(([p, q], i) => <motion.line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={C[i % 3]} strokeWidth={0.9} opacity={0.6} initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 1.4, delay: 0.1 * (i % 6) }} />)}
    {pts.map((p, i) => i % 3 === 0 ? <path key={i} d={`M${p[0] - 7} ${p[1] - 4} h14 a2.5 2.5 0 0 1 2.5 2.5 v5 a2.5 2.5 0 0 1 -2.5 2.5 h-8 l-3 3.5 v-3.5 h-3 a2.5 2.5 0 0 1 -2.5 -2.5 v-5 a2.5 2.5 0 0 1 2.5 -2.5z`} fill={C[i % 3]} opacity={0.6} /> : <circle key={i} cx={p[0]} cy={p[1]} r={2.6} fill={C[i % 3]} opacity={0.75} />)}
  </g>;
};

/** GitHub: a contribution-style grid of squares. */
const github = ({ r }: G) => <g>{Array.from({ length: 7 * 12 }, (_, k) => { const col = Math.floor(k / 7), row = k % 7, v = r(); return <rect key={k} x={4 + col * 7} y={70 + row * 10.5} width={5.6} height={8.4} rx={1.2} fill={C[0]} opacity={v < 0.3 ? 0.08 : 0.15 + v * 0.55} />; })}</g>;

/** ChatGPT: a branching tree of ideas. */
const chatgpt = ({ r, draw }: G) => {
  const out: React.ReactNode[] = [];
  const grow = (x: number, y: number, ang: number, len: number, depth: number, k: string) => {
    if (depth === 0) { out.push(<circle key={`n${k}`} cx={x} cy={y} r={1.9} fill={C[depth % 3]} opacity={0.85} />); return; }
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    out.push(<motion.path key={k} d={`M${x} ${y} Q${(x + x2) / 2 + (r() - 0.5) * 6} ${(y + y2) / 2} ${x2} ${y2}`} fill="none" stroke={C[depth % 3]} strokeWidth={0.5 + depth * 0.35} opacity={0.6} initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: (4 - depth) * 0.25 }} />);
    out.push(<circle key={`c${k}`} cx={x2} cy={y2} r={1.2} fill={C[depth % 3]} opacity={0.8} />);
    const n = depth > 2 ? 2 : 2 + (r() > 0.55 ? 1 : 0);
    for (let i = 0; i < n; i++) grow(x2, y2, ang + (i - (n - 1) / 2) * (0.5 + r() * 0.4), len * (0.72 + r() * 0.1), depth - 1, `${k}${i}`);
  };
  grow(45, 160, -Math.PI / 2, 34, 4, "t");
  return <g>{out}</g>;
};

/** YouTube: viewfinder corners, a playback bar with a scrubber, and play triangles. */
const youtube = ({ r }: G) => {
  const p = 0.25 + r() * 0.5;
  return <g fill="none" strokeLinecap="round">
    {[[8, 18, 1, 1], [82, 18, -1, 1], [8, 142, 1, -1], [82, 142, -1, -1]].map(([x, y, sx, sy], i) => <path key={i} d={`M${x} ${y + sy * 12} V${y} H${x + sx * 12}`} stroke={C[i % 3]} strokeWidth={1.6} opacity={0.7} />)}
    <rect x={8} y={132} width={74} height={2.6} rx={1.3} fill="var(--rw-fg)" opacity={0.18} stroke="none" />
    <rect x={8} y={132} width={74 * p} height={2.6} rx={1.3} fill={C[0]} opacity={0.85} stroke="none" />
    <circle cx={8 + 74 * p} cy={133.3} r={3.2} fill={C[0]} stroke="none" />
    {[0, 1, 2].map((i) => <path key={i} d={`M${24 + i * 20} ${68 + i * 6} l9 5.2 l-9 5.2z`} fill={C[i]} stroke="none" opacity={0.5} />)}
  </g>;
};

/** Netflix: an editorial timeline, bold blocks on a ruled line. */
const netflix = ({ r }: G) => {
  let x = 4;
  const blocks: React.ReactNode[] = [];
  for (let i = 0; x < 84; i++) { const w = 5 + r() * 16, h = 14 + r() * 56; blocks.push(<rect key={i} x={x} y={110 - h} width={w} height={h} fill={C[i % 3]} opacity={0.55} />); x += w + 2.5; }
  return <g>{blocks}<line x1={4} x2={86} y1={112} y2={112} stroke="var(--rw-fg)" strokeWidth={0.8} opacity={0.5} />{Array.from({ length: 21 }, (_, i) => <line key={i} x1={4 + i * 4} x2={4 + i * 4} y1={112} y2={i % 5 ? 115 : 119} stroke="var(--rw-fg)" strokeWidth={0.6} opacity={0.5} />)}</g>;
};

/** Letterboxd: a film strip with perforations and a row of rating dots. */
const letterboxd = ({ r }: G) => <g>
  <rect x={6} y={-4} width={14} height={168} fill="var(--rw-fg)" opacity={0.1} />
  {Array.from({ length: 16 }, (_, i) => <rect key={i} x={9} y={2 + i * 10.4} width={8} height={6} rx={1.4} fill="var(--rw-bg)" opacity={0.9} />)}
  {Array.from({ length: 3 }, (_, i) => <rect key={i} x={26} y={20 + i * 40} width={50} height={32} rx={2} fill={C[i]} opacity={0.35 + r() * 0.25} />)}
  {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={30 + i * 11} cy={146} r={3.6} fill={C[1]} opacity={i < 3 + Math.floor(r() * 2) ? 0.85 : 0.2} />)}
</g>;

/** Strava: a winding route over an elevation profile. */
const strava = ({ r, draw }: G) => {
  let y = 60; const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) { y = Math.min(130, Math.max(22, y + (r() - 0.5) * 44)); pts.push([4 + i * 10.5, y]); }
  const d = pts.reduce((s, [x, yy], i) => i === 0 ? `M${x} ${yy}` : `${s} S${(pts[i - 1][0] + x) / 2} ${(pts[i - 1][1] + yy) / 2 + (r() - 0.5) * 10} ${x} ${yy}`, "");
  let e = 150; const prof = Array.from({ length: 19 }, (_, i) => { e = Math.min(158, Math.max(112, e + (r() - 0.5) * 22)); return `${4 + i * 4.6} ${e}`; });
  return <g>
    <path d={`M4 160 L${prof.join(" L")} L86 160z`} fill={C[1]} opacity={0.35} />
    <motion.path d={d} fill="none" stroke={C[0]} strokeWidth={2.2} strokeLinecap="round" opacity={0.85} initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 2, ease: "easeInOut" }} />
    <circle cx={pts[0][0]} cy={pts[0][1]} r={2.6} fill={C[2]} /><circle cx={pts[8][0]} cy={pts[8][1]} r={2.6} fill={C[0]} />
  </g>;
};

const MOTIFS: Record<string, (g: G) => React.ReactNode> = { spotify, discord, github, chatgpt, youtube, netflix, letterboxd, strava };
export const hasMotif = (platform: string) => platform in MOTIFS;

export function Motif({ platform, seed, progress }: { platform: string; seed: string; progress: MotionValue<number> }) {
  const level = useLevel();
  const y = useTransform(progress, [0, 1], [0, level === "full" ? -6 : 0]);
  const r = rng(Math.abs(hash(`${platform}:${seed}`)));
  return (
    <svg viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      <motion.g style={{ y }}>{MOTIFS[platform]({ r, draw: level !== "off" })}</motion.g>
    </svg>
  );
}
