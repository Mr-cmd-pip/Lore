import type { PlatformId, Rec } from "./types";

/** Clearly synthetic demo data: seeded PRNG, fictional names. Never presented as a real person's activity. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, xs: T[], skew = 1.8) => xs[Math.min(xs.length - 1, Math.floor(Math.pow(r(), skew) * xs.length))];

const GH_KIND: Record<string, string> = { Pushes: "PushEvent", "Pull requests": "PullRequestEvent", Reviews: "PullRequestReviewEvent", "Issue comments": "IssueCommentEvent" };

const SPEC = {
  spotify: { seed: 11, perDay: 14, hours: [20, 21, 22, 23, 0, 1, 14, 15, 9], kind: "play",
    entities: ["Velvet Static", "Nova Parade", "The Quiet Engines", "Mira Okonkwo", "Paper Satellites", "Low Tide Club", "Hollow Kites"],
    albums: ["Glass Hours", "Night Mode", "Paper Moons LP", "Northbound"],
    items: ["Midnight Loop", "Glass Hours", "Afterimage", "Slow Burn", "Tangerine Sky", "Paper Moons", "Static Bloom", "Northbound"] },
  discord: { seed: 23, perDay: 18, hours: [19, 20, 21, 22, 23, 13, 16], kind: "message",
    entities: ["Pixel Harbor", "Late Night Devs", "Cartography Club", "Direct messages", "Speedrun Lab"],
    items: ["general", "random", "help", "memes", "voice-chat-text"] },
  github: { seed: 37, perDay: 5, hours: [10, 11, 14, 15, 16, 21], kind: "PushEvent",
    entities: ["demo/lore-app", "demo/pattern-lab", "demo/dotfiles", "demo/notes"],
    items: ["Pushes", "Pull requests", "Reviews", "Issue comments"] },
} as const;

export function demoRecords(platform: Exclude<PlatformId, "custom">, now = Date.UTC(2026, 11, 15)): Rec[] {
  const s = SPEC[platform];
  const r = rng(s.seed);
  const out: Rec[] = [];
  const start = Date.UTC(2026, 0, 1);
  const days = Math.floor((now - start) / 864e5);
  let streak = 0;
  for (let d = 0; d < days; d++) {
    const wd = new Date(start + d * 864e5).getUTCDay();
    const base = platform === "github" ? (wd === 0 || wd === 6 ? 0.25 : 0.8) : 0.9;
    if (streak > 0 || r() < base) streak = streak > 0 ? streak - 1 : r() < 0.08 ? 10 + Math.floor(r() * 20) : 0;
    else continue;
    const n = 1 + Math.floor(r() * s.perDay * (d % 90 === 0 ? 4 : 1)); // occasional peak days
    for (let i = 0; i < n; i++) {
      const hour = r() < 0.75 ? pick(r, [...s.hours], 1) : Math.floor(r() * 24);
      const ts = start + d * 864e5 + hour * 36e5 + Math.floor(r() * 36e5);
      const entity = pick(r, [...s.entities]);
      const item = pick(r, [...s.items], 1.3);
      out.push({ platform, ts, kind: platform === "github" ? GH_KIND[item] : s.kind, entity, item, value: platform === "spotify" ? Math.floor((60 + r() * 220) * 1000) : 1,
        ...(platform === "spotify" ? { album: pick(r, [...SPEC.spotify.albums], 1.2), skipped: r() < 0.18 } : {}) });
    }
  }
  return out;
}
