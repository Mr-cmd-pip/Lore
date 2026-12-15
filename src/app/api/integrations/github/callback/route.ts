import { NextResponse } from "next/server";
import { checkState, seal } from "@/lib/oauth/crypto";
import { callbackUrl, integrationContext, STATE_COOKIE } from "@/lib/oauth/server";
import { cookies } from "next/headers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => { const r = NextResponse.redirect(new URL(`/settings?github=${q}`, url.origin)); r.cookies.delete({ name: STATE_COOKIE, path: "/api/integrations/github" }); return r; };
  const ctx = await integrationContext();
  if ("error" in ctx) return back("unavailable");
  const st = checkState((await cookies()).get(STATE_COOKIE)?.value, url.searchParams.get("state"), ctx.user.id, ctx.key);
  const code = url.searchParams.get("code");
  if (url.searchParams.get("error") || !st || !code) return back("denied");

  const tok = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.GITHUB_OAUTH_CLIENT_ID, client_secret: process.env.GITHUB_OAUTH_CLIENT_SECRET, code, redirect_uri: callbackUrl(), code_verifier: st.verifier }),
  }).then((r) => r.json() as Promise<{ access_token?: string; refresh_token?: string; expires_in?: number; scope?: string }>).catch(() => null);
  if (!tok?.access_token) return back("failed");

  const me = await fetch("https://api.github.com/user", { headers: { Authorization: `Bearer ${tok.access_token}`, Accept: "application/vnd.github+json", "User-Agent": "lore-app" } })
    .then((r) => (r.ok ? (r.json() as Promise<{ id: number; login: string }>) : null)).catch(() => null);
  if (!me) return back("failed");

  const { error } = await ctx.admin.from("connected_accounts").upsert({
    user_id: ctx.user.id, provider: "github", provider_account_id: String(me.id), display_name: me.login,
    scopes: (tok.scope ?? "").split(/[,\s]+/).filter(Boolean), status: "active",
    access_token_enc: seal(tok.access_token, ctx.key), refresh_token_enc: tok.refresh_token ? seal(tok.refresh_token, ctx.key) : null,
    expires_at: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000).toISOString() : null,
  }, { onConflict: "user_id,provider" });
  return back(error ? "failed" : "connected");
}
