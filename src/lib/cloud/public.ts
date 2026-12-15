import { createClient } from "@supabase/supabase-js";
import type { PublicRecap } from "../share";

/** Anonymous, read-only access to the one public RPC. Safe for server and browser; no session, no cookies. */
export async function fetchShared(slug: string, password?: string): Promise<PublicRecap | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon || !/^[A-Za-z0-9_-]{16,64}$/.test(slug)) return null;
  const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("get_shared_recap", { p_slug: slug, p_password: password ?? null });
  return error ? null : (data as PublicRecap | null);
}
