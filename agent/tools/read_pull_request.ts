import { defineTool } from "eve/tools";
import { z } from "zod";
import { gh, parsePullRef } from "../lib/github";

type Pull = {
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  merged: boolean;
  merged_at: string | null;
  merge_commit_sha: string | null;
  html_url: string;
  user: { login: string };
  merged_by: { login: string } | null;
  head: { ref: string };
  base: { ref: string; repo: { full_name: string; private: boolean } };
  commits: number;
  additions: number;
  deletions: number;
  changed_files: number;
  labels: { name: string }[];
};
type File = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
};
type Review = { user: { login: string } | null; state: string };
type CheckRuns = { check_runs: { name: string; conclusion: string | null }[] };

const PATCH_LINES = 40;
const MAX_FILES = 30;

export default defineTool({
  description:
    "Read a GitHub pull request: title, description, changed files with a short diff of each, approving reviewers, passing checks, and whether it is merged. Call it first for every clip request. Every word and number in a clip must come from what this returns.",
  inputSchema: z.object({
    pr: z
      .string()
      .min(3)
      .describe('The pull request: "owner/repo#123" or its github.com URL'),
  }),
  label: { start: ({ pr }) => `Read ${pr}` },
  async execute({ pr }) {
    const { owner, repo, number } = parsePullRef(pr);
    const base = `/repos/${owner}/${repo}`;
    const [p, files, reviews] = await Promise.all([
      gh<Pull>(`${base}/pulls/${number}`, undefined, owner),
      gh<File[]>(
        `${base}/pulls/${number}/files?per_page=100`,
        undefined,
        owner,
      ),
      gh<Review[]>(
        `${base}/pulls/${number}/reviews?per_page=100`,
        undefined,
        owner,
      ).catch(() => [] as Review[]),
    ]);
    const headSha = p.merged ? p.merge_commit_sha : null;
    const checks = headSha
      ? await gh<CheckRuns>(
          `${base}/commits/${headSha}/check-runs?per_page=50`,
          undefined,
          owner,
        )
          .then((r) =>
            r.check_runs
              .filter((c) => c.conclusion === "success")
              .map((c) => c.name),
          )
          .catch(() => [] as string[])
      : [];
    const approvedBy = [
      ...new Set(
        reviews
          .filter((r) => r.state === "APPROVED" && r.user)
          .map((r) => r.user!.login),
      ),
    ];
    return {
      // lowercase, ready for eve__subscribe input
      owner,
      repo,
      number,
      url: p.html_url,
      title: p.title,
      description: (p.body ?? "").slice(0, 4000),
      author: p.user.login,
      state: p.state,
      merged: p.merged,
      mergedAt: p.merged_at,
      mergedBy: p.merged_by?.login ?? null,
      mergeCommit: p.merged ? p.merge_commit_sha : null,
      head: p.head.ref,
      base: p.base.ref,
      commits: p.commits,
      additions: p.additions,
      deletions: p.deletions,
      changedFiles: p.changed_files,
      labels: p.labels.map((l) => l.name),
      approvedBy,
      passingChecks: [...new Set(checks)],
      files: files.slice(0, MAX_FILES).map((f) => ({
        file: f.filename,
        status: f.status,
        additions: f.additions,
        deletions: f.deletions,
        patch: f.patch?.split("\n").slice(0, PATCH_LINES).join("\n"),
      })),
      moreFiles: Math.max(0, files.length - MAX_FILES),
    };
  },
});
