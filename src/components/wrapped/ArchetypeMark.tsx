/** An original symbol for each archetype, drawn in a 100×100 box with the recap's own colours. Decorative: it encodes no numbers, so it is aria-hidden. */
const A = "var(--rw-a)", B = "var(--rw-b)", C = "var(--rw-c)", FG = "var(--rw-fg)";

export function ArchetypeMark({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      {id === "night-owl" && (<>
        <path d="M62 14a36 36 0 1 0 24 56A30 30 0 0 1 62 14Z" fill={A} />
        <circle cx="78" cy="24" r="2.6" fill={FG} /><circle cx="88" cy="40" r="1.8" fill={B} /><circle cx="20" cy="18" r="1.8" fill={C} /><circle cx="70" cy="86" r="1.6" fill={FG} />
      </>)}
      {id === "early-bird" && (<>
        <path d="M14 70a36 36 0 0 1 72 0Z" fill={A} />
        {[-60, -30, 0, 30, 60].map((d) => <line key={d} x1="50" y1="70" x2={50 + 52 * Math.sin((d * Math.PI) / 180)} y2={70 - 52 * Math.cos((d * Math.PI) / 180)} stroke={B} strokeWidth="3" opacity="0.8" />)}
        <path d="M8 74h84" stroke={FG} strokeWidth="3" /><path d="M20 84h60" stroke={C} strokeWidth="3" opacity="0.7" />
      </>)}
      {id === "streak-keeper" && (<>
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={10 + i * 17} y={62 - i * 9} width="14" height="14" rx="4" fill={[A, B, C][i % 3]} />)}
        <path d="M17 62 L34 53 L51 44 L68 35 L85 26" stroke={FG} strokeWidth="2.5" strokeDasharray="1 5" />
        <path d="M80 12l5 9 10 1-7 7 2 10-10-5-10 5 2-10-7-7 10-1Z" fill={A} transform="translate(-6 -6) scale(.9)" />
      </>)}
      {id === "weekender" && (<>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={9 + i * 12.5} y={i > 4 ? 22 : 46} width="9.5" height={i > 4 ? 58 : 34} rx="3" fill={i > 4 ? A : FG} opacity={i > 4 ? 1 : 0.3} />)}
        <path d="M10 86h82" stroke={FG} strokeWidth="2" opacity="0.5" />
      </>)}
      {id === "binger" && (<>
        {[16, 22, 14, 90, 18, 12, 20].map((h, i) => <rect key={i} x={9 + i * 12.5} y={86 - h * 0.85} width="9.5" height={h * 0.85} rx="3" fill={h > 50 ? A : FG} opacity={h > 50 ? 1 : 0.35} />)}
        <path d="M18 8l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill={B} transform="translate(36 -4)" />
      </>)}
      {id === "regular" && (<>
        <circle cx="50" cy="50" r="38" stroke={FG} strokeWidth="4" opacity="0.25" />
        <path d="M50 12a38 38 0 1 1-38 38" stroke={A} strokeWidth="9" />
        <path d="M50 50V28M50 50l15 9" stroke={FG} strokeWidth="5" />
        <circle cx="50" cy="50" r="4" fill={B} />
      </>)}
      {id === "newcomer" && (<>
        <path d="M50 86V44" stroke={FG} strokeWidth="5" />
        <path d="M50 54C30 54 22 40 22 26c18 0 28 10 28 28Z" fill={A} /><path d="M50 44c0-14 10-24 28-24 0 14-8 24-28 24Z" fill={B} />
        <path d="M30 88h40" stroke={C} strokeWidth="5" />
      </>)}
      {(id === "explorer" || !["night-owl", "early-bird", "streak-keeper", "weekender", "binger", "regular", "newcomer"].includes(id)) && (<>
        <circle cx="50" cy="50" r="40" stroke={FG} strokeWidth="3" opacity="0.5" />
        {Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return <line key={i} x1={50 + 40 * Math.sin(a)} y1={50 - 40 * Math.cos(a)} x2={50 + (i % 4 === 0 ? 32 : 36) * Math.sin(a)} y2={50 - (i % 4 === 0 ? 32 : 36) * Math.cos(a)} stroke={FG} strokeWidth="2" opacity="0.6" />; })}
        <path d="M50 16l12 34-12 34-12-34Z" fill={B} /><path d="M50 16l12 34H38Z" fill={A} /><circle cx="50" cy="50" r="3.5" fill={FG} />
      </>)}
    </svg>
  );
}
