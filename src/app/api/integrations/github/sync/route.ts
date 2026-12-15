import { open } from "@/lib/oauth/crypto";
import { CONTRIBUTIONS_QUERY, parseYear, toDataset, type YearData } from "@/lib/oauth/github";
import { integrationContext } from "@/lib/oauth/server";
import { rateLimit, sameOrigin } from "@/lib/security";

const YEARS = 5;

/** Fetches contribution data with the user's stored token and returns it to the browser, which stores it locally. Nothing is persisted server-side except `last_synced_at`. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "Bad origin." }, { status: 403 });
  const ctx = await integrationContext();
  if ("error" in ctx) return ctx.error;
  if (!rateLimit(`gh-sync:${ctx.user.id}`, 10, 3_600_000)) return Response.json({ error: "Too many syncs. Try again later." }, { status: 429 });

  const { data: row } = await ctx.admin.from("connected_accounts").select("id, display_name, access_token_enc").eq("user_id", ctx.user.id).eq("provider", "github").maybeSingle();
  const token = row?.access_token_enc ? open(row.access_token_enc, ctx.key) : null;
  if (!row || !token) return Response.json({ error: "GitHub isn't connected." }, { status: 404 });

  const thisYear = new Date().getUTCFullYear();
  const years: YearData[] = [];
  for (let y = thisYear; y > thisYear - YEARS; y--) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "lore-app" },
      body: JSON.stringify({ query: CONTRIBUTIONS_QUERY, variables: { login: row.display_name, from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` } }),
    }).catch(() => null);
    if (!res) return Response.json({ error: "Couldn't reach GitHub." }, { status: 502 });
    if (res.status === 401) { await ctx.admin.from("connected_accounts").update({ status: "expired" }).eq("id", row.id); return Response.json({ error: "GitHub rejected the saved connection. Reconnect GitHub." }, { status: 401 }); }
    if (!res.ok) return Response.json({ error: `GitHub returned ${res.status}.` }, { status: 502 });
    const yd = parseYear(y, await res.json());
    if (yd) years.push(yd);
  }
  await ctx.admin.from("connected_accounts").update({ last_synced_at: new Date().toISOString(), status: "active" }).eq("id", row.id);
  return Response.json({ login: row.display_name, ...toDataset(years) });
}
