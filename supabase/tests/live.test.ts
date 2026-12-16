/**
 * Integration tests against a REAL local Supabase stack (Postgres + GoTrue + PostgREST). Skipped unless the three SUPABASE_LIVE_* variables are set.
 * Run with scripts/verify-supabase-local.sh (needs Docker). They only ever touch users they create, with throwaway emails, on the local stack.
 * STATUS: written but NOT yet executed (Docker was unavailable when this was authored); see RELEASE_CHECKLIST.md.
 * The PGlite suite (rls.test.ts) stays as the fast, Docker-free check of the same policies.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const URL = process.env.SUPABASE_LIVE_URL, ANON = process.env.SUPABASE_LIVE_ANON_KEY, SERVICE = process.env.SUPABASE_LIVE_SERVICE_KEY, MAIL = process.env.SUPABASE_LIVE_MAIL_URL;
const live = URL && ANON && SERVICE ? describe : describe.skip;
if (URL && !/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL)) throw new Error("SUPABASE_LIVE_URL must point at the LOCAL stack; refusing to run against a remote project.");

const opt = { auth: { persistSession: false, autoRefreshToken: false } };
const stamp = Date.now();
const mk = (n: string) => ({ email: `lore-live-${n}-${stamp}@example.test`, password: `pw-${stamp}-${n}-Zq9!` });
const A = mk("a"), B = mk("b");
let admin: SupabaseClient, a: SupabaseClient, b: SupabaseClient, anon: SupabaseClient;
const ids: Record<string, string> = {};

live("local Supabase stack", () => {
  beforeAll(async () => {
    admin = createClient(URL!, SERVICE!, opt); anon = createClient(URL!, ANON!, opt);
    for (const [k, u] of [["a", A], ["b", B]] as const) {
      const r = await admin.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true });
      expect(r.error).toBeNull(); ids[k] = r.data.user!.id;
    }
    a = createClient(URL!, ANON!, opt); b = createClient(URL!, ANON!, opt);
    expect((await a.auth.signInWithPassword(A)).error).toBeNull();
    expect((await b.auth.signInWithPassword(B)).error).toBeNull();
  }, 60_000);
  afterAll(async () => { for (const id of Object.values(ids)) await admin?.auth.admin.deleteUser(id); });

  describe("account creation and sessions", () => {
    it("signup trigger creates a profile and a private-by-default settings row", async () => {
      const s = await admin.from("user_settings").select("sync_mode").eq("user_id", ids.a).single();
      expect(s.data).toEqual({ sync_mode: "private" });
      expect((await admin.from("profiles").select("id").eq("id", ids.a)).data).toHaveLength(1);
    });
    it("a session refreshes to a new access token and still identifies the same user", async () => {
      const before = (await a.auth.getSession()).data.session!;
      const r = await a.auth.refreshSession();
      expect(r.error).toBeNull();
      expect(r.data.session!.access_token).not.toBe(before.access_token);
      expect((await a.auth.getUser()).data.user!.id).toBe(ids.a);
    });
    it("signing out revokes the session", async () => {
      const c = createClient(URL!, ANON!, opt); await c.auth.signInWithPassword(A);
      await c.auth.signOut();
      expect((await c.from("profiles").select("id")).data ?? []).toHaveLength(0);
    });
    (MAIL ? it : it.skip)("magic link: an email is delivered and its link signs the user in", async () => {
      const c = createClient(URL!, ANON!, opt);
      expect((await c.auth.signInWithOtp({ email: A.email })).error).toBeNull();
      await new Promise((r) => setTimeout(r, 1500));
      const list = await (await fetch(`${MAIL}/api/v1/messages`)).json() as { messages: { ID: string; To: { Address: string }[] }[] };
      const m = list.messages.find((x) => x.To.some((t) => t.Address === A.email));
      expect(m, "no email arrived in the local mail inbox").toBeDefined();
      const body = await (await fetch(`${MAIL}/api/v1/message/${m!.ID}`)).json() as { Text: string };
      const link = body.Text.match(/https?:\/\/\S+\/auth\/v1\/verify\S+/)?.[0];
      expect(link).toBeDefined();
      const hop = await fetch(link!.replace(/[)>\]]+$/, ""), { redirect: "manual" });
      const loc = hop.headers.get("location") ?? "";
      const tokens = new URLSearchParams(loc.split("#")[1] ?? "");
      expect(tokens.get("access_token"), "verify redirect carried no session").toBeTruthy();
      expect((await c.auth.setSession({ access_token: tokens.get("access_token")!, refresh_token: tokens.get("refresh_token")! })).error).toBeNull();
      expect((await c.auth.getUser()).data.user!.id).toBe(ids.a);
    });
  });

  describe("row-level security and cross-user isolation", () => {
    let recap: string;
    beforeAll(async () => {
      const r = await a.from("recaps").insert({ user_id: ids.a, name: "A's recap", period: { mode: "year", year: 2026 }, sources: ["spotify"], stats: { total: 123 } }).select("id").single();
      expect(r.error).toBeNull(); recap = r.data!.id;
      expect((await a.from("recap_slides").insert({ recap_id: recap, position: 0, kind: "intro" })).error).toBeNull();
      expect((await a.from("recap_preferences").insert({ recap_id: recap, palette: "paper" })).error).toBeNull();
    });
    it("the owner reads back exactly what was synced", async () => {
      const r = await a.from("recaps").select("name, sources, stats, recap_slides(kind), recap_preferences(palette)").eq("id", recap).single();
      expect(r.data).toMatchObject({ name: "A's recap", sources: ["spotify"], stats: { total: 123 }, recap_slides: [{ kind: "intro" }], recap_preferences: { palette: "paper" } });
    });
    it("another user sees nothing and changes nothing", async () => {
      expect((await b.from("recaps").select("id").eq("id", recap)).data).toEqual([]);
      expect((await b.from("recaps").update({ name: "hacked" }).eq("id", recap).select()).data).toEqual([]);
      expect((await b.from("recaps").delete().eq("id", recap).select()).data).toEqual([]);
      expect((await b.from("recap_slides").select("id").eq("recap_id", recap)).data).toEqual([]);
      expect((await admin.from("recaps").select("name").eq("id", recap).single()).data!.name).toBe("A's recap");
    });
    it("a user can't write rows owned by someone else, or attach slides to someone else's recap", async () => {
      expect((await b.from("recaps").insert({ user_id: ids.a, name: "forged", period: {}, sources: [] })).error).not.toBeNull();
      expect((await b.from("recap_slides").insert({ recap_id: recap, position: 5, kind: "intro" })).error).not.toBeNull();
    });
    it("anonymous clients read nothing", async () => {
      for (const t of ["recaps", "datasets", "profiles", "share_links", "connected_accounts", "user_settings"]) {
        const r = await anon.from(t).select("*"); expect(r.data ?? []).toEqual([]);
      }
    });
    it("provider token columns can't be selected by the client at all", async () => {
      await admin.from("connected_accounts").insert({ user_id: ids.a, provider: "github", provider_account_id: "1", display_name: "x", scopes: [], status: "active", access_token_enc: "SECRET" });
      expect((await a.from("connected_accounts").select("access_token_enc")).error).not.toBeNull();
      expect(JSON.stringify((await a.from("connected_accounts").select("provider, display_name")).data)).not.toContain("SECRET");
    });
  });

  describe("public sharing", () => {
    let recap: string;
    beforeAll(async () => { recap = (await a.from("recaps").insert({ user_id: ids.a, name: "Shared", period: {}, sources: ["spotify"], stats: { secret: "never public" } }).select("id").single()).data!.id; });
    const share = async (over: Partial<{ expires: string | null; password: string | null }> = {}) =>
      a.rpc("create_share_link", { p_recap_id: recap, p_visibility: "unlisted", p_expires_at: over.expires ?? null, p_password: over.password ?? null, p_approved_keys: ["total"], p_approved_stats: { total: 42 } });

    it("a public viewer gets only the approved statistics, never the stored recap", async () => {
      const slug = (await share()).data as string;
      const r = await anon.rpc("get_shared_recap", { p_slug: slug });
      expect(r.data).toMatchObject({ locked: false, keys: ["total"], stats: { total: 42 } });
      expect(JSON.stringify(r.data)).not.toContain("never public");
      expect((await anon.from("share_links").select("slug")).data ?? []).toEqual([]);
    });
    it("only the owner can create a link for a recap", async () => {
      const r = await b.rpc("create_share_link", { p_recap_id: recap, p_visibility: "unlisted", p_expires_at: null, p_password: null, p_approved_keys: ["total"], p_approved_stats: {} });
      expect(r.error).not.toBeNull();
      expect((await anon.rpc("create_share_link", { p_recap_id: recap, p_visibility: "unlisted", p_expires_at: null, p_password: null, p_approved_keys: ["total"], p_approved_stats: {} })).error).not.toBeNull();
    });
    it("password-protected links stay locked without the right password", async () => {
      const slug = (await share({ password: "correct-horse" })).data as string;
      expect((await anon.rpc("get_shared_recap", { p_slug: slug })).data).toEqual({ locked: true });
      expect((await anon.rpc("get_shared_recap", { p_slug: slug, p_password: "wrong-guess" })).data).toEqual({ locked: true });
      expect((await anon.rpc("get_shared_recap", { p_slug: slug, p_password: "correct-horse" })).data).toMatchObject({ locked: false, stats: { total: 42 } });
    });
    it("links expire, and a missing, expired or revoked link is indistinguishable (all null)", async () => {
      const slug = (await share({ expires: new Date(Date.now() + 3000).toISOString() })).data as string;
      expect((await anon.rpc("get_shared_recap", { p_slug: slug })).data).not.toBeNull();
      await new Promise((r) => setTimeout(r, 3500));
      const expired = (await anon.rpc("get_shared_recap", { p_slug: slug })).data;
      const missing = (await anon.rpc("get_shared_recap", { p_slug: "x".repeat(24) })).data;
      expect(expired).toBeNull(); expect(missing).toBeNull();
    });
    it("the owner can revoke a link and the revocation takes effect immediately; other users can't", async () => {
      const slug = (await share()).data as string;
      const row = (await a.from("share_links").select("id").eq("slug", slug).single()).data!;
      expect((await b.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("id", row.id).select()).data).toEqual([]);
      expect((await anon.rpc("get_shared_recap", { p_slug: slug })).data).not.toBeNull();
      expect((await a.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("id", row.id)).error).toBeNull();
      expect((await anon.rpc("get_shared_recap", { p_slug: slug })).data).toBeNull();
    });
    it("clients can never read password hashes", async () => {
      expect((await a.from("share_links").select("password_hash")).error).not.toBeNull();
    });
  });

  describe("account deletion", () => {
    it("delete_my_cloud_data removes the user's cloud rows and nobody else's", async () => {
      await b.from("recaps").insert({ user_id: ids.b, name: "B keeps", period: {}, sources: [] });
      expect((await a.rpc("delete_my_cloud_data")).error).toBeNull();
      expect((await a.from("recaps").select("id")).data).toEqual([]);
      expect((await a.from("share_links").select("id")).data).toEqual([]);
      expect((await b.from("recaps").select("name")).data).toEqual([{ name: "B keeps" }]);
    });
    it("deleting the auth user cascades to the profile and settings", async () => {
      const c = await admin.auth.admin.createUser({ email: `lore-live-del-${stamp}@example.test`, password: "pw-delete-Zq9!", email_confirm: true });
      const id = c.data.user!.id;
      expect((await admin.auth.admin.deleteUser(id)).error).toBeNull();
      expect((await admin.from("profiles").select("id").eq("id", id)).data).toEqual([]);
      expect((await admin.from("user_settings").select("user_id").eq("user_id", id)).data).toEqual([]);
    });
  });
});
