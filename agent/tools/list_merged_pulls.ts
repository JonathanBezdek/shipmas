import { defineTool } from "eve/tools";
import { z } from "zod";
import { listMergedPulls } from "../lib/github";
import { FIRST_RECAP_HOURS, lastRecapAt } from "../lib/recap";

export default defineTool({
  description:
    "List the pull requests merged since the last daily recap (or the last 24 hours if there was none), across every repo the GitHub App is installed on. Oldest merge first. Call it first when making the daily recap, then read_pull_request for the ones you show.",
  inputSchema: z.object({
    since: z
      .string()
      .datetime()
      .optional()
      .describe("ISO time to start from instead of the last recap"),
  }),
  label: { start: () => "List merged pull requests" },
  async execute({ since }) {
    const until = new Date();
    const from = since
      ? new Date(since)
      : ((await lastRecapAt()) ??
        new Date(until.getTime() - FIRST_RECAP_HOURS * 3600_000));
    const pulls = await listMergedPulls(from);
    return {
      since: from.toISOString(),
      until: until.toISOString(),
      count: pulls.length,
      pulls,
    };
  },
});
