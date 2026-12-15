import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cloudAllowed, type Mode } from "./config";

let client: SupabaseClient | undefined;

/** Null unless Supabase is configured AND the user hasn't chosen Private mode. */
export function getSupabase(mode: Mode): SupabaseClient | null {
  if (!cloudAllowed(mode)) return null;
  client ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  return client;
}
