// Small GitHub REST helpers. Public repos work without a token (60 requests an hour per IP); set
// GITHUB_TOKEN to raise the limit. Private repos come later through Connect.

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

export async function gh<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "shipclip",
  };
  if (process.env.GITHUB_TOKEN)
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { ...headers, ...init?.headers },
  });
  if (!res.ok) {
    const left = res.headers.get("x-ratelimit-remaining");
    const hint =
      res.status === 404
        ? " The repo may be private; shipclip reads public repos only for now."
        : left === "0"
          ? " GitHub's unauthenticated rate limit is used up; set GITHUB_TOKEN or wait an hour."
          : "";
    throw new Error(`GitHub ${res.status} for ${path}.${hint}`);
  }
  return (await res.json()) as T;
}
