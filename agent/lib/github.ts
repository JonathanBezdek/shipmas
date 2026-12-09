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
