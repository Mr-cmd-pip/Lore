import type { MetadataRoute } from "next";

// Only public marketing pages. App pages hold per-user local data; /r/ links are unlisted by design.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return [{ url: `${base}/` }, { url: `${base}/privacy` }, { url: `${base}/terms` }, { url: `${base}/wrapped/demo` }];
}
