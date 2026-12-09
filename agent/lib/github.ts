// Small GitHub REST helpers. Public repos work without a token (60 requests an hour per IP); set
// GITHUB_TOKEN to raise the limit. Repos of the allowed owners are also read with the GitHub App's
// installation token from Connect (`github/shipmas`) once that connector exists, so private repos work.

/** Accounts whose repos sessions may watch and read privately. Lowercase. */
export const ALLOWED_OWNERS = (
  process.env.SHIPMAS_ALLOWED_OWNERS ?? "jonathanbezdek"
)
  .split(",")
  .map((o) => o.trim().toLowerCase())
  .filter(Boolean);

/** The GitHub App's installation token, or null when the connector isn't set up. */
async function appToken(): Promise<string | null> {
  try {
    const { getToken } = await import("@vercel/connect");
    return await getToken("github/shipmas", { subject: { type: "app" } });
  } catch (error) {
    console.warn(
      "shipmas: no GitHub App token",
      error instanceof Error ? `${error.name}: ${error.message}` : error,
    );
    return null;
  }
}

export type PullRef = { owner: string; repo: string; number: number };

/** Accepts "owner/repo#123", "owner/repo/pull/123" or a github.com pull request URL. */
export function parsePullRef(ref: string): PullRef {
  const m =
    ref.trim().match(/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)/i) ??
    ref.trim().match(/^([\w.-]+)\/([\w.-]+)(?:#|\/pull\/)(\d+)$/);
  if (!m)
    throw new Error(
      `Not a pull request reference: "${ref}". Use owner/repo#123 or a PR URL.`,
    );
  // Subscription input must be lowercase (channels/github/index.mdx:127), so normalize here once.
  return {
    owner: m[1].toLowerCase(),
    repo: m[2].toLowerCase(),
    number: Number(m[3]),
  };
}

export async function gh<T>(
  path: string,
  init?: RequestInit,
  owner?: string,
): Promise<T> {
  try {
    return await ghOnce<T>(path, init);
  } catch (error) {
    // A private repo answers 404 without a token: retry as the App for our own owners.
    if (
      !(error instanceof GitHubError) ||
      error.status !== 404 ||
      !owner ||
      !ALLOWED_OWNERS.includes(owner)
    ) {
      throw error;
    }
    const token = await appToken();
    if (!token) throw error;
    return await ghOnce<T>(path, init, token);
  }
}

class GitHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function ghOnce<T>(
  path: string,
  init?: RequestInit,
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "shipmas",
  };
  const auth = token ?? process.env.GITHUB_TOKEN;
  if (auth) headers.authorization = `Bearer ${auth}`;
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { ...headers, ...init?.headers },
  });
  if (!res.ok) {
    const left = res.headers.get("x-ratelimit-remaining");
    const hint =
      res.status === 404
        ? ` The repo may be private: shipmas reads private repos only for ${ALLOWED_OWNERS.join(", ")}, through the GitHub App.`
        : left === "0"
          ? " GitHub's unauthenticated rate limit is used up; set GITHUB_TOKEN or wait an hour."
          : "";
    throw new GitHubError(
      `GitHub ${res.status} for ${path}.${hint}`,
      res.status,
    );
  }
  return (await res.json()) as T;
}

type MergedPull = {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  merged_at: string | null;
  user: { login: string } | null;
};

/**
 * Pull requests merged since `since` in every repo the GitHub App is installed on, limited to the allowed
 * owners. Oldest merge first. Needs the `github/shipmas` connector.
 */
export async function listMergedPulls(since: Date) {
  const token = await appToken();
  if (!token)
    throw new Error(
      "No GitHub App token: the github/shipmas connector isn't set up or the App isn't installed.",
    );
  const repos: { full_name: string; owner: { login: string } }[] = [];
  for (let page = 1; page <= 10; page++) {
    const r = await ghOnce<{
      repositories: { full_name: string; owner: { login: string } }[];
    }>(
      `/installation/repositories?per_page=100&page=${page}`,
      undefined,
      token,
    );
    repos.push(...r.repositories);
    if (r.repositories.length < 100) break;
  }
  const watched = repos.filter((r) =>
    ALLOWED_OWNERS.includes(r.owner.login.toLowerCase()),
  );
  const perRepo = await Promise.all(
    watched.map(async (r) => {
      // Sorted by last update: once a page's oldest update is before `since`, older pages can't hold a newer merge.
      const pulls = await ghOnce<MergedPull[]>(
        `/repos/${r.full_name}/pulls?state=closed&sort=updated&direction=desc&per_page=50`,
        undefined,
        token,
      ).catch(() => [] as MergedPull[]);
      return pulls
        .filter((p) => p.merged_at && new Date(p.merged_at) >= since)
        .map((p) => ({
          pr: `${r.full_name.toLowerCase()}#${p.number}`,
          repo: r.full_name.toLowerCase(),
          number: p.number,
          title: p.title,
          author: p.user?.login ?? null,
          mergedAt: p.merged_at!,
          url: p.html_url,
          description: (p.body ?? "").slice(0, 600),
        }));
    }),
  );
  return perRepo.flat().sort((a, b) => a.mergedAt.localeCompare(b.mergedAt));
}
