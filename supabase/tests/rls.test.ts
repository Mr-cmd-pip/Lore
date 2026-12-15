import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";
let db: PGlite;

const service = () => db.exec("reset role");
async function as(uid: string | null) {
  await db.exec("reset role");
  if (uid === null) return db.exec("select set_config('request.jwt.claim.sub', '', false); set role anon");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec("set role authenticated");
}
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(fs.readFileSync(path.join(root, "tests/shim.sql"), "utf8"));
  for (const f of fs.readdirSync(path.join(root, "migrations")).sort()) await db.exec(fs.readFileSync(path.join(root, "migrations", f), "utf8"));
  await db.query("insert into auth.users (id, email) values ($1, 'a@example.test'), ($2, 'b@example.test')", [A, B]);
}, 60_000);

describe("signup", () => {
  it("creates a profile and a private-by-default settings row", async () => {
    await service();
    expect((await q("select sync_mode from user_settings where user_id = $1", [A]))[0]).toEqual({ sync_mode: "private" });
    expect(await q("select id from profiles")).toHaveLength(2);
  });
});

describe("recaps, slides and preferences are isolated per user", () => {
  let recapA: string;
  beforeAll(async () => {
    await as(A);
    recapA = (await q<{ id: string }>("insert into recaps (user_id, name, period, sources) values ($1, 'A recap', '{}', '{spotify}') returning id", [A]))[0].id;
    await db.query("insert into recap_slides (recap_id, position, kind) values ($1, 0, 'total')", [recapA]);
    await db.query("insert into recap_preferences (recap_id) values ($1)", [recapA]);
  });
  it("owner can read their rows", async () => {
    await as(A);
    expect(await q("select id from recaps")).toHaveLength(1);
    expect(await q("select id from recap_slides")).toHaveLength(1);
  });
  it("another user sees nothing", async () => {
    await as(B);
    expect(await q("select id from recaps")).toHaveLength(0);
    expect(await q("select id from recap_slides")).toHaveLength(0);
    expect(await q("select recap_id from recap_preferences")).toHaveLength(0);
  });
  it("another user cannot update or delete them (0 rows affected, data intact)", async () => {
    await as(B);
    expect((await db.query("update recaps set name = 'pwned' where id = $1", [recapA])).affectedRows).toBe(0);
    expect((await db.query("delete from recaps where id = $1", [recapA])).affectedRows).toBe(0);
    expect((await db.query("update recap_slides set hidden = true where recap_id = $1", [recapA])).affectedRows).toBe(0);
    await service();
    expect((await q<{ name: string }>("select name from recaps where id = $1", [recapA]))[0].name).toBe("A recap");
  });
  it("cannot insert rows owned by someone else or into someone else's recap", async () => {
    await as(B);
    await expect(db.query("insert into recaps (user_id, name, period, sources) values ($1, 'x', '{}', '{}')", [A])).rejects.toThrow(/row-level security/);
    await expect(db.query("insert into recap_slides (recap_id, position, kind) values ($1, 5, 'top')", [recapA])).rejects.toThrow(/row-level security/);
    await expect(db.query("insert into recap_preferences (recap_id) values ($1)", [recapA])).rejects.toThrow();
  });
  it("cannot reassign ownership of own rows", async () => {
    await as(A);
    await expect(db.query("update recaps set user_id = $1 where id = $2", [B, recapA])).rejects.toThrow(/row-level security/);
  });
  it("anonymous users have no access", async () => {
    await as(null);
    await expect(db.query("select * from recaps")).rejects.toThrow(/permission denied/);
  });
});

describe("datasets and import jobs", () => {
  let dsA: string;
  it("are isolated, and jobs cannot point at another user's dataset", async () => {
    await as(A);
    dsA = (await q<{ id: string }>("insert into datasets (user_id, platform, label, unit, source) values ($1, 'spotify', 'mine', '{}', 'file') returning id", [A]))[0].id;
    await db.query("insert into import_jobs (user_id, dataset_id, platform) values ($1, $2, 'spotify')", [A, dsA]);
    await as(B);
    expect(await q("select id from datasets")).toHaveLength(0);
    expect(await q("select id from import_jobs")).toHaveLength(0);
    await expect(db.query("insert into import_jobs (user_id, dataset_id, platform) values ($1, $2, 'spotify')", [B, dsA])).rejects.toThrow(/row-level security/);
  });
});

describe("settings", () => {
  it("users edit only their own settings and only allowed columns", async () => {
    await as(A);
    await db.query("update user_settings set sync_mode = 'account' where user_id = $1", [A]);
    await expect(db.query("update user_settings set sync_mode = 'bogus' where user_id = $1", [A])).rejects.toThrow(/check constraint/);
    await expect(db.query("update user_settings set user_id = $1 where user_id = $2", [B, A])).rejects.toThrow(/permission denied/);
    expect((await db.query("update user_settings set sync_mode = 'account' where user_id = $1", [B])).affectedRows).toBe(0);
    await as(B);
    await service();
    expect((await q<{ sync_mode: string }>("select sync_mode from user_settings where user_id = $1", [B]))[0].sync_mode).toBe("private");
  });
});

describe("connected accounts keep tokens server-side", () => {
  beforeAll(async () => {
    await service();
    await db.query("insert into connected_accounts (user_id, provider, provider_account_id, scopes, access_token_enc, refresh_token_enc) values ($1, 'github', '42', '{read:user}', 'CIPHERTEXT', 'CIPHER2')", [A]);
  });
  it("owner can list metadata but not token columns", async () => {
    await as(A);
    expect(await q("select id, provider, scopes, status from connected_accounts")).toHaveLength(1);
    await expect(db.query("select access_token_enc from connected_accounts")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from connected_accounts")).rejects.toThrow(/permission denied/);
  });
  it("other users see nothing, and clients cannot insert or update connections", async () => {
    await as(B);
    expect(await q("select id from connected_accounts")).toHaveLength(0);
    await expect(db.query("insert into connected_accounts (user_id, provider, provider_account_id) values ($1, 'spotify', '1')", [B])).rejects.toThrow(/permission denied/);
    await as(A);
    await expect(db.query("update connected_accounts set access_token_enc = 'x'")).rejects.toThrow(/permission denied/);
  });
  it("owner can disconnect; others cannot disconnect it", async () => {
    await as(B);
    expect((await db.query("delete from connected_accounts")).affectedRows).toBe(0);
    await as(A);
    expect((await db.query("delete from connected_accounts")).affectedRows).toBe(1);
  });
});

describe("share links", () => {
  let recapA: string, slug: string, pwSlug: string;
  const stats = { total: 1234 };
  beforeAll(async () => {
    await as(A);
    recapA = (await q<{ id: string }>("insert into recaps (user_id, name, period, sources) values ($1, 'Shared one', '{}', '{spotify}') returning id", [A]))[0].id;
    slug = (await q<{ s: string }>("select create_share_link($1, 'unlisted', null, null, '{total}', $2) as s", [recapA, stats]))[0].s;
    pwSlug = (await q<{ s: string }>("select create_share_link($1, 'unlisted', null, 'hunter22', '{total}', $2) as s", [recapA, stats]))[0].s;
  });
  it("generates long unguessable slugs", () => {
    expect(slug).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(slug).not.toBe(pwSlug);
  });
  it("anyone can view only approved stats via the function; the table is closed to anon", async () => {
    await as(null);
    const r = (await q<{ r: { stats: unknown; name: string; locked: boolean } }>("select get_shared_recap($1) as r", [slug]))[0].r;
    expect(r).toMatchObject({ locked: false, name: "Shared one", stats });
    await expect(db.query("select * from share_links")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from recaps")).rejects.toThrow(/permission denied/);
  });
  it("enforces passwords and never exposes the hash", async () => {
    await as(null);
    const get = async (pw: string | null) => (await q<{ r: { locked?: boolean } | null }>("select get_shared_recap($1, $2) as r", [pwSlug, pw]))[0].r;
    expect(await get(null)).toEqual({ locked: true });
    expect(await get("wrong-pass")).toEqual({ locked: true });
    expect(await get("hunter22")).toMatchObject({ locked: false });
    await as(A);
    await expect(db.query("select password_hash from share_links")).rejects.toThrow(/permission denied/);
    await service();
    expect((await q<{ h: string }>("select password_hash as h from share_links where slug = $1", [pwSlug]))[0].h).toMatch(/^\$2[aby]\$/);
  });
  it("counts views", async () => {
    await service();
    expect((await q<{ v: number }>("select view_count as v from share_links where slug = $1", [slug]))[0].v).toBeGreaterThan(0);
  });
  it("unknown, expired and revoked links are indistinguishable (null)", async () => {
    await as(null);
    expect((await q<{ r: unknown }>("select get_shared_recap('does-not-exist-at-all-1234') as r"))[0].r).toBeNull();
    await as(A);
    const expiring = (await q<{ s: string }>("select create_share_link($1, 'unlisted', now() + interval '1 hour', null, '{total}', $2) as s", [recapA, stats]))[0].s;
    await service();
    await db.query("update share_links set expires_at = now() - interval '1 minute' where slug = $1", [expiring]);
    await as(null);
    expect((await q<{ r: unknown }>("select get_shared_recap($1) as r", [expiring]))[0].r).toBeNull();
    await as(A);
    await db.query("update share_links set revoked_at = now() where slug = $1", [slug]);
    await as(null);
    expect((await q<{ r: unknown }>("select get_shared_recap($1) as r", [slug]))[0].r).toBeNull();
  });
  it("other users cannot create, list, revoke or delete someone else's links", async () => {
    await as(B);
    await expect(db.query("select create_share_link($1, 'unlisted', null, null, '{total}', '{}')", [recapA])).rejects.toThrow(/recap not found/);
    expect(await q("select id from share_links")).toHaveLength(0);
    expect((await db.query("update share_links set revoked_at = now()")).affectedRows).toBe(0);
    expect((await db.query("delete from share_links")).affectedRows).toBe(0);
  });
  it("rejects empty approvals, short passwords and anonymous creation", async () => {
    await as(A);
    await expect(db.query("select create_share_link($1, 'unlisted', null, null, '{}', '{}')", [recapA])).rejects.toThrow(/nothing approved/);
    await expect(db.query("select create_share_link($1, 'unlisted', null, 'abc', '{total}', '{}')", [recapA])).rejects.toThrow(/too short/);
    await as(null);
    await expect(db.query("select create_share_link($1, 'unlisted', null, null, '{total}', '{}')", [recapA])).rejects.toThrow(/permission denied/);
  });
});

describe("cloud data deletion", () => {
  it("removes only the caller's data and returns them to private mode", async () => {
    await as(B);
    await db.query("insert into recaps (user_id, name, period, sources) values ($1, 'B recap', '{}', '{}')", [B]);
    await as(A);
    await db.exec("select delete_my_cloud_data()");
    expect(await q("select id from recaps")).toHaveLength(0);
    expect(await q("select id from datasets")).toHaveLength(0);
    await service();
    expect((await q<{ n: number }>("select count(*)::int as n from recaps where user_id = $1", [B]))[0].n).toBe(1);
    expect((await q<{ sync_mode: string }>("select sync_mode from user_settings where user_id = $1", [A]))[0].sync_mode).toBe("private");
    await as(null);
    await expect(db.exec("select delete_my_cloud_data()")).rejects.toThrow(/permission denied/);
  });
});
