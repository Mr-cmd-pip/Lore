import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicView } from "./PublicView";

// Shared recaps are unlisted by default: keep them out of search engines and give link-preview bots nothing personal.
export const metadata: Metadata = {
  title: "A Lore recap",
  description: "A year, as lore. Shared from Lore.",
  robots: { index: false, follow: false },
  openGraph: { title: "A Lore recap", description: "Every moment adds to your story.", type: "website" },
};

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={null}><Inner params={params} /></Suspense>;
}

async function Inner({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PublicView slug={slug} />;
}
