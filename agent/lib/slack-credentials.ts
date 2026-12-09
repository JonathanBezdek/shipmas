import { connectSlackCredentials } from "@vercel/connect/eve";

/**
 * The Slack connector's credentials. A connector can be installed in several workspaces;
 * SHIPMAS_SLACK_WORKSPACE (the workspace ID, T…) picks one, otherwise Connect's default installation.
 */
export function shipmasSlackCredentials() {
  const workspace = process.env.SHIPMAS_SLACK_WORKSPACE;
  return connectSlackCredentials(
    "slack/shipmas",
    workspace ? { installationId: workspace } : undefined,
  );
}
