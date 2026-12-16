"use client";
import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { analyze } from "@/lib/analytics";
import { browserTz } from "@/lib/recap";
import { PLATFORMS } from "@/lib/platforms";
import { useStore } from "@/lib/store";
import { fmtMonth, statNumber, fmtNumber } from "@/lib/format";
import type { PlatformId } from "@/lib/types";

/** Monthly activity for one platform, all time, computed from the stored records. */
export function Spark({ platform }: { platform: PlatformId }) {
  const { recordsFor, datasets } = useStore();
  const [data, setData] = useState<{ month: string; n: number }[]>([]);
  useEffect(() => {
    let dead = false;
    recordsFor(platform).then((r) => {
      const st = analyze(r, { tz: browserTz(), unit: PLATFORMS[platform].unit });
      if (!dead) setData(st.monthly.slice(-18).map((m) => ({ month: m.month, n: statNumber(m.value, PLATFORMS[platform].unit).n })));
    });
    return () => { dead = true; };
  }, [platform, recordsFor, datasets]);
  if (!data.length) return null;
  const color = PLATFORMS[platform].accent;
  return (
    <div className="h-16 w-full" role="img" aria-label={`${PLATFORMS[platform].label} monthly activity`}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, bottom: 0, left: 0, right: 0 }}>
          <XAxis dataKey="month" hide />
          <Tooltip cursor={{ fill: "var(--raise)" }} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, fontSize: 12 }}
            labelFormatter={(m) => fmtMonth(String(m))} formatter={(v) => [fmtNumber(Number(v)), PLATFORMS[platform].unit.kind === "duration" ? "minutes" : PLATFORMS[platform].unit.noun]} />
          <Bar dataKey="n" fill={color} radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
