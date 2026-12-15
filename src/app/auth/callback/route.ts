import { NextResponse } from "next/server";
import { cloudConfigured } from "@/lib/cloud/config";
import { serverClient } from "@/lib/cloud/server";
import { safeNext } from "@/lib/security";

/** OAuth / magic-link return point (PKCE code exchange). This signs the user into Lore only; it does not grant access to any third-party data. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const dest = (path: string) => NextResponse.redirect(new URL(path, url.origin));
  const code = url.searchParams.get("code");
  if (!cloudConfigured() || !code) return dest("/login?error=callback");
  const { error } = await (await serverClient()).auth.exchangeCodeForSession(code);
  return error ? dest("/login?error=callback") : dest(safeNext(url.searchParams.get("next")));
}
