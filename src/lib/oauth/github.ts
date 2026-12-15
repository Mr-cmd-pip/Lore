import type { Rec } from "../types";

/** One GraphQL query per calendar year (GitHub caps contributionsCollection at one year). */
export const CONTRIBUTIONS_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 25) { repository { nameWithOwner primaryLanguage { name } } contributions { totalCount } }
    }
  }
}`;

export interface YearData {
  year: number;
  totals: { commits: number; pullRequests: number; issues: number; reviews: number };
  days: { date: string; count: number }[];
  repos: { name: string; language: string | null; commits: number }[];
}

type Gql = { data?: { user?: { contributionsCollection?: {
  totalCommitContributions: number; totalPullRequestContributions: number; totalIssueContributions: number; totalPullRequestReviewContributions: number;
  contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
  commitContributionsByRepository: { repository: { nameWithOwner: string; primaryLanguage: { name: string } | null }; contributions: { totalCount: number } }[];
} } | null }; errors?: unknown[] };

export function parseYear(year: number, res: Gql): YearData | null {
  const c = res.data?.user?.contributionsCollection;
  if (!c) return null;
  return {
    year,
    totals: { commits: c.totalCommitContributions, pullRequests: c.totalPullRequestContributions, issues: c.totalIssueContributions, reviews: c.totalPullRequestReviewContributions },
    days: c.contributionCalendar.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount })).filter((d) => d.date.startsWith(String(year))),
    repos: c.commitContributionsByRepository.map((r) => ({ name: r.repository.nameWithOwner, language: r.repository.primaryLanguage?.name ?? null, commits: r.contributions.totalCount })),
  };
}

export interface ContributionDerived {
  years: YearData["totals"][] & { year?: number }[];
  repos: { name: string; language: string | null; commits: number }[];
  languages: { name: string; commits: number }[];
}

/**
 * Normalise yearly data. Days become records of kind "Contribution" (value = GitHub's contribution count:
 * commits + PRs + issues + reviews, so unit = "contributions", not commits). Commit totals, repos and languages
 * are kept as aggregates because GitHub reports them per year, not per day.
 */
export function toDataset(years: YearData[]): { records: Rec[]; derived: { years: ({ year: number } & YearData["totals"])[]; repos: { name: string; language: string | null; commits: number }[]; languages: { name: string; commits: number }[] } } {
  const records: Rec[] = [];
  const repoMap = new Map<string, { name: string; language: string | null; commits: number }>();
  const langMap = new Map<string, number>();
  for (const y of years) {
    for (const d of y.days) if (d.count > 0) records.push({ platform: "github", ts: Date.parse(`${d.date}T12:00:00Z`), kind: "Contribution", entity: "Contributions", item: "Contributions", value: d.count });
    for (const r of y.repos) {
      const cur = repoMap.get(r.name) ?? { name: r.name, language: r.language, commits: 0 };
      cur.commits += r.commits; repoMap.set(r.name, cur);
      if (r.language) langMap.set(r.language, (langMap.get(r.language) ?? 0) + r.commits);
    }
  }
  const byCommits = <T extends { commits: number; name: string }>(a: T[]) => a.sort((x, y) => y.commits - x.commits || x.name.localeCompare(y.name));
  return {
    records,
    derived: {
      years: years.map((y) => ({ year: y.year, ...y.totals })),
      repos: byCommits([...repoMap.values()]).slice(0, 10),
      languages: byCommits([...langMap].map(([name, commits]) => ({ name, commits }))).slice(0, 10),
    },
  };
}
