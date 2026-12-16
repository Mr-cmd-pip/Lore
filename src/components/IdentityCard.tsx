import type { IdentityCardData, IdentityId } from "@/lib/identity";

export interface CardPalette { bg: string; fg: string; a: string; b: string; c: string }
export const CARD_W = 1080, CARD_H = 1350;

/** Original glyph per identity, drawn in a 600×600 box. Decorative: it encodes no numbers. */
function Glyph({ id, p }: { id: IdentityId; p: CardPalette }) {
  const cols = [p.a, p.b, p.c];
  switch (id) {
    case "builder": return <g>{Array.from({ length: 5 }, (_, r) => Array.from({ length: r % 2 ? 4 : 5 }, (_, c) => <rect key={`${r}${c}`} x={(r % 2 ? 60 : 0) + c * 120 + 6} y={r * 112 + 20} width={108} height={100} rx={8} fill={cols[(r + c) % 3]} opacity={r === 0 && c === 2 ? 1 : 0.55} />))}</g>;
    case "night-owl": return <g><path d="M390 60A260 260 0 1 0 540 420A210 210 0 1 1 390 60Z" fill={p.a} />{[[80, 90, 9], [150, 40, 6], [470, 480, 8], [520, 140, 11], [60, 470, 7], [300, 560, 6]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={cols[i % 3]} />)}</g>;
    case "explorer": return <g fill="none"><circle cx={300} cy={300} r={260} stroke={p.fg} strokeWidth={8} opacity={0.5} />{Array.from({ length: 36 }, (_, i) => <line key={i} x1={300 + Math.cos(i * Math.PI / 18) * 260} y1={300 + Math.sin(i * Math.PI / 18) * 260} x2={300 + Math.cos(i * Math.PI / 18) * (i % 9 ? 240 : 215)} y2={300 + Math.sin(i * Math.PI / 18) * (i % 9 ? 240 : 215)} stroke={p.fg} strokeWidth={5} opacity={0.5} />)}<g transform="rotate(38 300 300)"><path d="M300 70L350 300L300 530L250 300Z" fill={p.b} opacity={0.5} /><path d="M300 70L350 300L300 300Z" fill={p.a} /></g><circle cx={300} cy={300} r={18} fill={p.fg} /></g>;
    case "curator": return <g>{Array.from({ length: 16 }, (_, i) => <rect key={i} x={(i % 4) * 150 + 8} y={Math.floor(i / 4) * 150 + 8} width={134} height={134} rx={6} fill={i === 5 ? p.a : p.fg} opacity={i === 5 ? 1 : 0.14} />)}<rect x={140} y={140} width={170} height={170} rx={10} fill="none" stroke={p.a} strokeWidth={10} /></g>;
    case "completionist": return <g fill="none" strokeLinecap="round">{[250, 200, 150, 100].map((r, i) => <circle key={r} cx={300} cy={300} r={r} stroke={cols[i % 3]} strokeWidth={34} strokeDasharray={`${2 * Math.PI * r * 0.94} ${2 * Math.PI * r * 0.06}`} transform={`rotate(${-90 + i * 14} 300 300)`} />)}<circle cx={300} cy={300} r={22} fill={p.fg} /></g>;
    case "collector": return <g>{Array.from({ length: 36 }, (_, i) => { const x = (i % 6) * 100 + 50, y = Math.floor(i / 6) * 100 + 50, k = (i * 7 + Math.floor(i / 6)) % 3, c = cols[(i * 5) % 3]; return k === 0 ? <circle key={i} cx={x} cy={y} r={34} fill={c} opacity={0.85} /> : k === 1 ? <rect key={i} x={x - 32} y={y - 32} width={64} height={64} rx={6} fill={c} opacity={0.85} /> : <path key={i} d={`M${x} ${y - 38}L${x + 36} ${y + 28}L${x - 36} ${y + 28}Z`} fill={c} opacity={0.85} />; })}</g>;
    case "storyteller": return <g><path d="M60 80h300a50 50 0 0 1 50 50v140a50 50 0 0 1-50 50H190l-80 70v-70H60a50 50 0 0 1-50-50V130A50 50 0 0 1 60 80Z" fill={p.a} /><path d="M250 250h290a50 50 0 0 1 50 50v130a50 50 0 0 1-50 50h-50v70l-80-70H250a50 50 0 0 1-50-50V300a50 50 0 0 1 50-50Z" fill={p.b} opacity={0.9} /><circle cx={110} cy={200} r={16} fill={p.bg} /><circle cx={190} cy={200} r={16} fill={p.bg} /><circle cx={270} cy={200} r={16} fill={p.bg} /></g>;
    case "multitasker": return <g style={{ mixBlendMode: "normal" }}><circle cx={220} cy={230} r={170} fill={p.a} opacity={0.75} /><circle cx={380} cy={230} r={170} fill={p.b} opacity={0.7} /><circle cx={300} cy={380} r={170} fill={p.c} opacity={0.7} /></g>;
    case "consistent": return <g>{Array.from({ length: 12 }, (_, i) => <rect key={i} x={i * 50 + 6} y={120 + (i % 2) * 6} width={38} height={360 - (i % 3) * 8} rx={19} fill={cols[i % 3]} opacity={0.9} />)}<line x1={0} y1={500} x2={600} y2={500} stroke={p.fg} strokeWidth={6} opacity={0.4} /></g>;
    case "adventurer": return <g><path d="M0 560L150 260L230 380L340 140L470 370L540 290L600 560Z" fill={p.b} opacity={0.7} /><path d="M0 560L110 380L190 470L300 300L420 480L520 400L600 560Z" fill={p.a} /><path d="M40 520C140 440 200 520 300 420S450 380 560 470" fill="none" stroke={p.fg} strokeWidth={8} strokeDasharray="4 22" strokeLinecap="round" /><path d="M340 140v-80l60 28-60 28" fill={p.c} stroke={p.c} strokeWidth={6} strokeLinejoin="round" /></g>;
    default: return <g fill="none" stroke={p.fg} strokeWidth={8} strokeLinecap="round"><circle cx={300} cy={300} r={240} strokeDasharray="2 30" opacity={0.6} /><circle cx={300} cy={300} r={120} strokeDasharray="2 26" opacity={0.4} /><circle cx={300} cy={300} r={26} fill={p.a} stroke="none" /></g>;
  }
}

function wrap(text: string, max: number): string[] {
  const out: string[] = []; let line = "";
  for (const w of text.split(/\s+/)) { if ((line + " " + w).trim().length > max) { out.push(line); line = w; } else line = (line + " " + w).trim(); }
  if (line) out.push(line);
  return out;
}

/** A 1080×1350 identity card as one self-contained SVG (also what gets exported). */
export function IdentityCard({ card, p, period }: { card: IdentityCardData; p: CardPalette; period: string }) {
  const why = wrap(card.why, 46).slice(0, 4), ev = card.evidence.flatMap((e) => wrap(e, 52).slice(0, 2)).slice(0, 4);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CARD_W} ${CARD_H}`} role="img" aria-label={`Lore Identity card: ${card.name}. ${card.tagline}`} className="block h-auto w-full">
      <title>{`${card.name} — ${card.platform}`}</title>
      <rect width={CARD_W} height={CARD_H} fill={p.bg} />
      <g transform="translate(240 120) scale(0.98)"><Glyph id={card.id} p={p} /></g>
      <g fontFamily="sans-serif" fill={p.fg}>
        <text x={80} y={96} fontSize={34} fontWeight={700} opacity={0.85}>{card.platform} · {period}</text>
        <text x={80} y={860} fontSize={30} fontWeight={600} opacity={0.75}>{card.tagline}</text>
        <text x={80} y={960} fontSize={card.name.length > 16 ? 86 : 104} fontWeight={800} letterSpacing={-2}>{card.name}</text>
        {why.map((l, i) => <text key={i} x={80} y={1030 + i * 40} fontSize={29} opacity={0.85}>{l}</text>)}
        {ev.map((l, i) => <text key={i} x={80} y={1030 + why.length * 40 + 14 + i * 36} fontSize={26} fontWeight={700} fill={p.a}>{l}</text>)}
        <text x={80} y={1300} fontSize={26} fontWeight={700} opacity={0.7}>LORE · Every moment adds to your story.</text>
      </g>
    </svg>
  );
}
