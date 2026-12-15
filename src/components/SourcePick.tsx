"use client";
import Link from "next/link";
import { useMemo } from "react";
import { PLATFORMS, SUPPORTED } from "@/lib/platforms";
import { useStore } from "@/lib/store";

export interface Option { key: string; label: string; demo: boolean }

/** Real imported sources first; labelled demo sources are always available so every page works before any import. */
export function useOptions() {
  const { datasets } = useStore();
  return useMemo(() => {
    const real: Option[] = [...SUPPORTED.filter((p) => datasets.some((d) => d.platform === p)).map((p) => ({ key: p as string, label: PLATFORMS[p].label, demo: false })),
      ...datasets.filter((d) => d.platform === "custom").map((d) => ({ key: `custom:${d.id}`, label: d.label, demo: false }))];
    const demo: Option[] = SUPPORTED.map((p) => ({ key: `demo:${p}`, label: `${PLATFORMS[p].label} (demo data)`, demo: true }));
    return { real, demo, all: [...real, ...demo] };
  }, [datasets]);
}

function Group({ title, list, value, single, toggle }: { title: string; list: Option[]; value: string[]; single: boolean; toggle: (k: string) => void }) {
  return (
    <fieldset className="grid gap-1"><legend className="label mb-1">{title}</legend>
      {list.map((o) => (
        <label key={o.key} className="flex items-center gap-2 text-sm">
          <input type={single ? "radio" : "checkbox"} name={single ? "src" : undefined} className="size-4 accent-[var(--accent)]" checked={value.includes(o.key)} onChange={() => toggle(o.key)} />{o.label}
        </label>
      ))}
    </fieldset>
  );
}

export function SourceChecks({ options, value, onChange, single = false }: { options: ReturnType<typeof useOptions>; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  const toggle = (k: string) => onChange(single ? [k] : value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {options.real.length ? <Group title="Your data" list={options.real} value={value} single={single} toggle={toggle} /> : <p className="text-sm text-muted">No imported data yet. <Link href="/import" className="underline">Import some</Link>, or explore with the labelled demo data.</p>}
      <Group title="Demo data (synthetic)" list={options.demo} value={value} single={single} toggle={toggle} />
    </div>
  );
}
