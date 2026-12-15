import { open } from "@/lib/oauth/crypto";
import { integrationContext } from "@/lib/oauth/server";
import { sameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "Bad origin." }, { status: 403 });
  const ctx = await integrationContext();
  if ("error" in ctx) return ctx.error;
  const { data: row } = await ctx.admin.from("connected_accounts").select("id, access_token_enc").eq("user_id", ctx.user.id).eq("provider", "github").maybeSingle();
  let revoked = false;
  const token = row?.access_token_enc ? open(row.access_token_enc, ctx.key) : null;
  if (token) {
    const basic = Buffer.from(`${process.env.GITHUB_OAUTH_CLIENT_ID}:${process.env.GITHUB_OAUTH_CLIENT_SECRET}`).toString("base64");
    const r = await fetch(`https://api.github.com/applications/${process.env.GITHUB_OAUTH_CLIENT_ID}/grant`, {
      method: "DELETE", headers: { Authorization: `Basic ${basic}`, Accept: "application/vnd.github+json", "User-Agent": "lore-app" }, body: JSON.stringify({ access_token: token }),
    }).catch(() => null);
    revoked = !!r && (r.status === 204 || r.status === 404);
  }
  await ctx.admin.from("connected_accounts").delete().eq("user_id", ctx.user.id).eq("provider", "github");
  return Response.json({ ok: true, revokedAtGithub: revoked });
}
