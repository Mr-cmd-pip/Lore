import { cloudConfigured } from "@/lib/cloud/config";
import { adminClient, serverClient } from "@/lib/cloud/server";
import { limit, sameOrigin } from "@/lib/security";

/** Permanently deletes the signed-in user's Lore account. All cloud rows cascade from auth.users. Local (device) data is untouched. */
export async function POST(req: Request) {
  if (!cloudConfigured()) return Response.json({ error: "Accounts are not configured." }, { status: 501 });
  if (!sameOrigin(req)) return Response.json({ error: "Bad origin." }, { status: 403 });
  const sb = await serverClient();
  const { data } = await sb.auth.getUser(); // verified against the auth server, not just the cookie
  if (!data.user) return Response.json({ error: "Not signed in." }, { status: 401 });
  if (!(await limit(`delete:${data.user.id}`, 3, 3_600_000))) return Response.json({ error: "Too many attempts." }, { status: 429 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." }, { status: 501 });
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) return Response.json({ error: "Could not delete the account." }, { status: 500 });
  await sb.auth.signOut();
  return Response.json({ ok: true });
}
