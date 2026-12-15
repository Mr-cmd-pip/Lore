import "server-only";
import { adminClient, serverClient } from "../cloud/server";
import { cloudConfigured } from "../cloud/config";
import { keyFrom } from "./crypto";

export const githubConfigured = () =>
  cloudConfigured() && !!process.env.GITHUB_OAUTH_CLIENT_ID && !!process.env.GITHUB_OAUTH_CLIENT_SECRET && !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.NEXT_PUBLIC_SITE_URL;

export const STATE_COOKIE = "lore_gh_oauth";
export const callbackUrl = () => `${process.env.NEXT_PUBLIC_SITE_URL!.replace(/\/$/, "")}/api/integrations/github/callback`;

/** Verified user (auth-server checked) + admin client + encryption key, or an error Response. */
export async function integrationContext() {
  if (!githubConfigured()) return { error: Response.json({ error: "GitHub integration isn't configured on this deployment." }, { status: 501 }) };
  const { data } = await (await serverClient()).auth.getUser();
  if (!data.user) return { error: Response.json({ error: "Sign in first." }, { status: 401 }) };
  const admin = adminClient()!;
  let key: Buffer;
  try { key = keyFrom(process.env.TOKEN_ENCRYPTION_KEY); } catch { return { error: Response.json({ error: "Server encryption key is missing or invalid." }, { status: 501 }) }; }
  return { user: data.user, admin, key };
}
