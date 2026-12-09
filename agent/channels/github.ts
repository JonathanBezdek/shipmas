import { connectGitHubCredentials } from "@vercel/connect/eve";
import { githubChannel } from "eve/channels/github";

// Subscriptions only: shipclip never answers @-mentions on GitHub. A session on any channel (eve today,
// Slack later) calls eve__subscribe for pull_request.closed on one PR and wakes up when it merges.

/** Accounts whose repos sessions may watch. Lowercase; the GitHub App must be installed there too. */
const OWNERS = (process.env.SHIPCLIP_ALLOWED_OWNERS ?? "jonathanbezdek")
  .split(",")
  .map((o) => o.trim().toLowerCase())
  .filter(Boolean);

type PullRequestPayload = {
  action?: string;
  number?: number;
  pull_request?: {
    number: number;
    title: string;
    html_url: string;
    merged: boolean;
    merge_commit_sha: string | null;
    merged_by?: { login: string } | null;
    base?: { ref: string };
  };
  repository?: { full_name: string };
};

export default githubChannel({
  credentials: connectGitHubCredentials("github/shipclip"),
  onComment: () => null,
  experimental: {
    subscriptions: {
      events: ["pull_request.closed"],
      onSubscribe: ({ subscription }) => {
        const owner = String(subscription.input.owner ?? "").toLowerCase();
        const repo =
          subscription.input.repo === undefined
            ? undefined
            : String(subscription.input.repo).toLowerCase();
        if (!OWNERS.includes(owner)) {
          throw new Error(
            `shipclip only watches repos of ${OWNERS.join(", ")}. ${owner || "That account"} is not on the list.`,
          );
        }
        if (!repo || subscription.input.number === undefined) {
          throw new Error(
            "Subscribe to one pull request: pass owner, repo and number.",
          );
        }
        // Input matches exactly and must be lowercase (channels/github/index.mdx:127).
        return { input: { ...subscription.input, owner, repo } };
      },
      onEvent: ({ event }) => {
        const p = event.data.payload as PullRequestPayload | undefined;
        const pr = p?.pull_request;
        if (!pr?.merged) return null; // closed without merging: no clip
        const repo =
          p?.repository?.full_name ?? String(event.data.repository ?? "");
        // Our own short message; the default is raw webhook JSON cut at 8,000 characters.
        return [
          `Pull request merged: ${repo}#${pr.number}`,
          `Title: ${pr.title}`,
          `Merged into ${pr.base?.ref ?? "the base branch"} as ${pr.merge_commit_sha ?? "unknown commit"}${pr.merged_by ? ` by ${pr.merged_by.login}` : ""}.`,
          `URL: ${pr.html_url}`,
          `Make the clip now: read_pull_request("${repo}#${pr.number}"), then script, render, check, publish and ask.`,
        ].join("\n");
      },
    },
  },
});
