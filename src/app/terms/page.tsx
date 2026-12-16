import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14 leading-relaxed">
      <Link href="/" className="text-sm underline">← Lore</Link>
      <h1 className="mt-4 text-4xl font-bold tracking-tight">Terms</h1>
      <p className="mt-2 text-muted">Plain-language terms for the Lore beta. Last updated 2026-12-16. This is a description of how a personal open-source project is offered, not legal advice.</p>

      <h2 className="mt-8 text-xl font-bold">This is a beta</h2>
      <p className="mt-2">Lore is a private-beta preview. It may be wrong, change, or disappear. Statistics are computed from the files you provide and may be inaccurate if an export has a layout Lore hasn&apos;t seen; only the ChatGPT importer has been checked against a real export. Don&apos;t rely on Lore for decisions that matter.</p>

      <h2 className="mt-8 text-xl font-bold">Your data and your rights</h2>
      <ul className="mt-2 list-disc pl-6">
        <li>You keep all rights to your data. Lore reads it in your browser and stores it only in this browser (see <Link href="/privacy" className="underline">Privacy</Link>).</li>
        <li>Only import data you are entitled to use. Follow the terms of the service you exported it from. Don&apos;t import other people&apos;s private data without their permission.</li>
        <li>Images, videos and PDFs you create from your own data are yours. Lore&apos;s own artwork and code are MIT-licensed (see the repository).</li>
      </ul>

      <h2 className="mt-8 text-xl font-bold">No warranty</h2>
      <p className="mt-2">Lore is provided &ldquo;as is&rdquo;, without warranty of any kind, as stated in the MIT license. Because data lives only in your browser, clearing site data or switching browsers removes it; keep your original exports.</p>

      <h2 className="mt-8 text-xl font-bold">Not affiliated</h2>
      <p className="mt-2">Spotify, Discord, GitHub, Netflix, YouTube, Letterboxd, Strava and ChatGPT are trademarks of their owners. Lore is not affiliated with or endorsed by them and reads only the exports you provide.</p>

      <h2 className="mt-8 text-xl font-bold">Accounts and sharing</h2>
      <p className="mt-2">Accounts, sync and public share links are switched off in this beta. If they are enabled in a later release these terms will be updated first.</p>
    </main>
  );
}
