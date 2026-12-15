import type { SupabaseClient } from "@supabase/supabase-js";
import { slideRows, type CloudClient, type RecapSnapshot } from "./sync";

export function supabaseAdapter(sb: SupabaseClient): CloudClient {
  const must = <T extends { error: { message: string } | null }>(r: T) => { if (r.error) throw new Error(r.error.message); return r; };
  return {
    async upsertRecap(userId, snap: RecapSnapshot) {
      must(await sb.from("recaps").upsert({
        id: snap.id, user_id: userId, name: snap.name, period: snap.config.period, sources: snap.config.sources,
        config: snap.config, stats: { sources: snap.sources }, updated_at: new Date().toISOString(),
      }));
      must(await sb.from("recap_preferences").upsert({ recap_id: snap.id, palette: snap.config.palette, font: snap.config.font, intensity: snap.config.intensity, pattern: snap.config.pattern }));
      must(await sb.from("recap_slides").delete().eq("recap_id", snap.id));
      const rows = slideRows(snap).map((r) => ({ ...r, recap_id: snap.id }));
      if (rows.length) must(await sb.from("recap_slides").insert(rows));
    },
    async listRecaps() {
      const r = must(await sb.from("recaps").select("id, name, config, stats, updated_at").order("updated_at", { ascending: false }));
      return (r.data ?? []) as never;
    },
    async listConnections() {
      const r = must(await sb.from("connected_accounts").select("provider, display_name, status, last_synced_at"));
      return r.data ?? [];
    },
    async deleteMyCloudData() { must(await sb.rpc("delete_my_cloud_data")); },
    async setSyncMode(userId, mode) { must(await sb.from("user_settings").update({ sync_mode: mode, updated_at: new Date().toISOString() }).eq("user_id", userId)); },
  };
}
