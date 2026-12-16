import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14 leading-relaxed">
      <Link href="/" className="text-sm underline">← Lore</Link>
      <h1 className="mt-4 text-4xl font-bold tracking-tight">Privacy</h1>
      <p className="mt-2 text-muted">Plain-language summary of what Lore does with your data. Last updated 2026-12-16. This is a product description, not legal advice; the operator of a public deployment should review it against the laws that apply to them.</p>

      <h2 className="mt-8 text-xl font-bold">Guest mode (default)</h2>
      <p className="mt-2">Files you import are parsed in your browser and stored in this browser&apos;s IndexedDB. They are not uploaded. Lore has no analytics or tracking scripts and no error-reporting service that receives your data. The only network requests are ones you ask for: fetching public GitHub events for a username you type, and, if enabled, accounts.</p>

      <p className="mt-2">What is kept locally: normalized records (time, platform, a name such as an artist, show, repository or <b>ChatGPT conversation title</b>, and a count or duration). Message text is never read or stored. Titles and names stay on your device unless you export or share a recap that shows them; recaps have a hide-names option.</p>

      <h2 className="mt-8 text-xl font-bold">In this beta</h2>
      <p className="mt-2">Accounts, sync, sign-in with Google or GitHub, and public share links are switched off in beta builds until they have been verified against a live backend, so the sections below about accounts and share links describe what is built, not what this beta runs. Everything else happens on your device. The <Link href="/help" className="underline">Help page</Link> lists what is and isn&apos;t verified.</p>

      <h2 className="mt-8 text-xl font-bold">Private mode</h2>
      <p className="mt-2">Blocks every cloud connection, including sign-in, regardless of configuration.</p>

      <h2 className="mt-8 text-xl font-bold">Accounts (optional, only where a deployment enables them)</h2>
      <ul className="mt-2 list-disc pl-6">
        <li>We store your email (for sign-in), settings, and, only for recaps <b>you tick</b>, derived statistics (totals, peaks, rankings, monthly series). Never raw records or message text.</li>
        <li>Nothing is uploaded automatically, including after you sign in. Demo data is never uploaded.</li>
        <li>If you connect GitHub activity, the access token is stored encrypted on the server and used only when you press Sync. Disconnecting revokes it at GitHub and deletes it.</li>
        <li>Spotify and Discord have no live connection; you import their official exports.</li>
      </ul>

      <h2 className="mt-8 text-xl font-bold">Share links</h2>
      <p className="mt-2">A link shows only the statistics you explicitly approved, and nothing else. Links are unguessable, can expire, be password protected and be revoked at any time. Revoked, expired and unknown links look identical.</p>

      <h2 id="delete" className="mt-8 text-xl font-bold">Deleting your data</h2>
      <ul className="mt-2 list-disc pl-6">
        <li><b>On this device:</b> Settings → Delete everything (also removes datasets, recaps, settings and saved mappings), or delete one dataset from its list. You can also set automatic expiry (retention).</li>
        <li><b>In the cloud:</b> Settings → Storage mode &amp; account → <i>Delete my cloud data</i> (keeps the account) or <i>Delete my account</i> (removes the account and everything attached to it).</li>
        <li><b>GitHub grant:</b> Disconnect in Settings, or revoke at github.com/settings/applications.</li>
        <li>Clearing site data in your browser also removes everything stored locally.</li>
      </ul>

      <h2 className="mt-8 text-xl font-bold">Third parties</h2>
      <p className="mt-2">When enabled, Supabase hosts authentication and the derived data above; GitHub is contacted for the features above; Google if you choose Google sign-in. Fonts are served from this site.</p>
    </main>
  );
}
