import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-3 px-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted">That page doesn&apos;t exist. Your data is untouched.</p>
      <Link href="/" className="btn btn-primary mx-auto h-11">Back to Lore</Link>
    </main>
  );
}
