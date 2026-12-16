"use client";
import Link from "next/link";

/** Shows nothing from the error itself: messages can contain file names or record values. The digest is for the operator's server logs only. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-3 px-6 text-center" role="alert">
      <h1 className="text-4xl font-bold tracking-tight">Something went wrong</h1>
      <p className="text-muted">Your imported data is stored on this device and wasn&apos;t changed. Try again, and if it keeps happening use Help &amp; feedback to build a report.{error.digest ? ` (ref ${error.digest})` : ""}</p>
      <div className="flex justify-center gap-3"><button className="btn btn-primary h-11" onClick={reset}>Try again</button><Link href="/help#feedback" className="btn h-11">Report it</Link></div>
    </main>
  );
}
