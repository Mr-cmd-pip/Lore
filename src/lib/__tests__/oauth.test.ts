import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkState, keyFrom, open, pkceChallenge, randomToken, seal, sealState } from "../oauth/crypto";
import { parseYear, toDataset } from "../oauth/github";
import { PROVIDERS } from "../providers/registry";
import { analyze } from "../analytics";
import { highlights } from "../highlights";

const key = randomBytes(32);
const b64 = key.toString("base64");

describe("token encryption", () => {
  it("round-trips, uses a fresh IV and never contains the plaintext", () => {
    const a = seal("gho_secret", key), b = seal("gho_secret", key);
    expect(a).not.toBe(b);
    expect(a).not.toContain("gho_secret");
    expect(open(a, key)).toBe("gho_secret");
  });
  it("rejects tampering, a wrong key and garbage", () => {
    const s = seal("x", key);
    expect(open(s.slice(0, -2) + "AA", key)).toBeNull();
    expect(open(s, randomBytes(32))).toBeNull();
    expect(open("junk", key)).toBeNull();
  });
  it("requires a 32-byte key", () => {
    expect(() => keyFrom(undefined)).toThrow();
    expect(() => keyFrom(Buffer.from("short").toString("base64"))).toThrow();
    expect(keyFrom(b64)).toHaveLength(32);
  });
});

describe("oauth state", () => {
  const mk = (over = {}) => sealState({ state: "abc", verifier: "v", uid: "u1", exp: 2000, ...over }, key);
  it("accepts a matching, unexpired state for the same user", () => expect(checkState(mk(), "abc", "u1", key, 1000)?.verifier).toBe("v"));
  it("rejects mismatched state (CSRF), another user, expiry, tampering and missing values", () => {
    expect(checkState(mk(), "zzz", "u1", key, 1000)).toBeNull();
    expect(checkState(mk(), "abc", "u2", key, 1000)).toBeNull();
    expect(checkState(mk(), "abc", "u1", key, 3000)).toBeNull();
    expect(checkState(mk() + "x", "abc", "u1", key, 1000)).toBeNull();
    expect(checkState(undefined, "abc", "u1", key)).toBeNull();
    expect(checkState(mk(), null, "u1", key)).toBeNull();
  });
  it("PKCE challenge matches the RFC 7636 test vector", () => {
    expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(randomToken()).not.toBe(randomToken());
  });
});

const gql = (year: number) => ({ data: { user: { contributionsCollection: {
  totalCommitContributions: 40, totalPullRequestContributions: 5, totalIssueContributions: 2, totalPullRequestReviewContributions: 3,
  contributionCalendar: { weeks: [{ contributionDays: [{ date: `${year}-03-01`, contributionCount: 4 }, { date: `${year}-03-02`, contributionCount: 0 }, { date: `${year - 1}-12-31`, contributionCount: 9 }] }] },
  commitContributionsByRepository: [{ repository: { nameWithOwner: "a/b", primaryLanguage: { name: "TypeScript" } }, contributions: { totalCount: 30 } }, { repository: { nameWithOwner: "a/c", primaryLanguage: null }, contributions: { totalCount: 10 } }],
} } } });

describe("github graphql conversion", () => {
  it("keeps only days inside the year and drops zero days", () => {
    const y = parseYear(2025, gql(2025))!;
    expect(y.days).toHaveLength(2); // the Dec-31-of-previous-year day is filtered out by parseYear
    const { records } = toDataset([y]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ kind: "Contribution", value: 4, platform: "github" });
  });
  it("aggregates languages only from repos that report one, and never invents commits", () => {
    const { derived } = toDataset([parseYear(2025, gql(2025))!, parseYear(2024, gql(2024))!]);
    expect(derived.languages).toEqual([{ name: "TypeScript", commits: 60 }]);
    expect(derived.repos[0]).toMatchObject({ name: "a/b", commits: 60 });
  });
  it("returns null for errors or missing users", () => {
    expect(parseYear(2025, { errors: [{}] })).toBeNull();
    expect(parseYear(2025, { data: { user: null } })).toBeNull();
  });
  it("account totals surface as highlights with the correct unit label", () => {
    const { records } = toDataset([parseYear(2025, gql(2025))!]);
    const s = analyze(records, { tz: "UTC", unit: { kind: "count", noun: "contributions" }, aggregates: { words: [], emojis: [], github: { commits: 40, pullRequests: 5, reviews: 3, languages: [["TypeScript", 30]], repos: [] } } });
    const h = highlights({ platform: "github", stats: s } as never);
    expect(h.find((x) => x.title === "Commits")!.rows[0]).toEqual({ k: "Commits", v: "40" });
    expect(h.find((x) => x.title === "Languages")!.rows[0].v).toMatch(/commits/);
  });
});

describe("provider registry honesty", () => {
  it("only GitHub offers a direct connection; Spotify/Discord are export-only with guidance", () => {
    expect(PROVIDERS.filter((p) => p.status === "available").map((p) => p.id)).toEqual(["github"]);
    for (const p of PROVIDERS.filter((p) => p.status === "export-only")) { expect(p.recommendExport).toBeTruthy(); expect(p.authorization.method).toBe("none"); }
  });
  it("github asks only for read:user", () => expect(PROVIDERS[0].authorization.scopes).toEqual(["read:user"]));
});
