"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { PLATFORMS } from "@/lib/platforms";
import { resolvePeriod } from "@/lib/recap";
import { Icon, Logo, ThemeToggle } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: "home", hint: "Your data and recaps" },
  { href: "/import", label: "Import studio", icon: "upload", hint: "Upload, preview, manage" },
  { href: "/studio", label: "Wrapped studio", icon: "spark", hint: "Build and style a recap" },
  { href: "/life", label: "Life Lore", icon: "spark", hint: "All platforms, timeline, identity" },
  { href: "/compare", label: "Lore vs. Lore", icon: "spark", hint: "Compare two periods" },
  { href: "/identity", label: "Lore Identity", icon: "spark", hint: "Your pattern labels, with the rules" },
  { href: "/loreprint", label: "Loreprint", icon: "spark", hint: "Generative art from your data" },
  { href: "/help", label: "Help & feedback", icon: "spark", hint: "Guides, status, report a problem" },
  { href: "/settings", label: "Settings", icon: "gear", hint: "Privacy and deletion" },
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { recaps } = useStore();
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* tier 1: icon rail */}
      <nav aria-label="Primary" className="hidden w-16 shrink-0 flex-col items-center gap-2 border-r border-line bg-surface py-4 md:flex">
        <Link href="/" aria-label="Lore home" className="mb-4 grid size-10 place-items-center rounded-xl bg-accent text-on-accent"><Logo className="size-5" /></Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-label={n.label} aria-current={path === n.href ? "page" : undefined}
            className={`grid size-10 place-items-center rounded-xl transition-colors ${path === n.href ? "bg-raise text-fg" : "text-muted hover:text-fg"}`}>
            <Icon name={n.icon} />
          </Link>
        ))}
      </nav>
      {/* tier 2: context panel */}
      <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-line p-5 md:flex">
        <div className="text-lg font-bold tracking-tight">Lore</div>
        <ul className="flex flex-col gap-1">
          {NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href} aria-current={path === n.href ? "page" : undefined} className={`block rounded-lg px-3 py-2 text-sm font-medium ${path === n.href ? "bg-raise" : "text-muted hover:text-fg"}`}>{n.label}</Link>
            </li>
          ))}
        </ul>
        <div>
          <div className="label mb-2 px-3 uppercase tracking-wider">Saved recaps</div>
          <ul className="flex flex-col gap-1">
            {recaps.slice(0, 6).map((r) => (
              <li key={r.id}><Link href={`/wrapped/${r.id}`} className="block truncate rounded-lg px-3 py-1.5 text-sm text-muted hover:text-fg">{r.name || resolvePeriod(r.period).label}</Link></li>
            ))}
            {!recaps.length && <li className="px-3 text-sm text-muted">None yet</li>}
            <li><Link href="/wrapped/demo" className="block rounded-lg px-3 py-1.5 text-sm text-muted hover:text-fg">Demo recap ↗</Link></li>
          </ul>
        </div>
        <div className="mt-auto"><ThemeToggle className="w-full" /></div>
      </aside>
      {/* small screens */}
      <header className="flex items-center gap-1 overflow-x-auto border-b border-line px-3 py-2 md:hidden">
        <Link href="/" aria-label="Lore home" className="mr-2 grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-on-accent"><Logo className="size-4" /></Link>
        {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${path === n.href ? "bg-raise" : "text-muted"}`}>{n.label}</Link>)}
      </header>
      <main className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">{children}</main>
    </div>
  );
}

export const platformLabel = (p: keyof typeof PLATFORMS) => PLATFORMS[p].label;
