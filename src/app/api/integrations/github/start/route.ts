import { NextResponse } from "next/server";
import { pkceChallenge, randomToken, sealState } from "@/lib/oauth/crypto";
import { callbackUrl, integrationContext, STATE_COOKIE } from "@/lib/oauth/server";
import { PROVIDERS } from "@/lib/providers/registry";
import { rateLimit } from "@/lib/security";

// GET navigation is safe here: it only redirects to GitHub's consent screen; nothing is granted until the user approves there.
export async function GET() {
  const ctx = await integrationContext();
  if ("error" in ctx) return ctx.error;
  if (!rateLimit(`gh-start:${ctx.user.id}`, 10, 3_600_000)) return Response.json({ error: "Too many attempts." }, { status: 429 });
  const state = randomToken(), verifier = randomToken(48);
  const gh = PROVIDERS.find((p) => p.id === "github")!;
  const url = new URL(gh.authorization.authorizeUrl!);
  url.search = new URLSearchParams({
    client_id: process.env.GITHUB_OAUTH_CLIENT_ID!, redirect_uri: callbackUrl(), scope: gh.authorization.scopes.join(" "),
    state, code_challenge: pkceChallenge(verifier), code_challenge_method: "S256", allow_signup: "false",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, sealState({ state, verifier, uid: ctx.user.id, exp: Date.now() + 10 * 60_000 }, ctx.key), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/integrations/github", maxAge: 600,
  });
  return res;
}
