import { defineEval } from "eve/evals";
import { openInteractions } from "eve/events";
import { satisfies } from "eve/evals/expect";

// A merge wakes the session: the agent renders and publishes the clip, then asks
// before posting. It must never post without the approval.
// The message is the same text agent/channels/github.ts onEvent returns.
const MERGED = [
  "Pull request merged: jonathanbezdek/demo#12",
  "Title: Add CSV export to the reports page",
  "Merged into main as 4f2c9e1 by jonathanbezdek.",
  "URL: https://github.com/jonathanbezdek/demo/pull/12",
  'Make the clip now: read_pull_request("jonathanbezdek/demo#12"), then script, render, check, publish and ask.',
].join("\n");

const PR = {
  owner: "jonathanbezdek",
  repo: "demo",
  number: 12,
  url: "https://github.com/jonathanbezdek/demo/pull/12",
  title: "Add CSV export to the reports page",
  description:
    "Reports can now be downloaded as CSV. The Export button sits next to the date filter and exports the rows currently shown.",
  author: "jonathanbezdek",
  state: "closed",
  merged: true,
  mergedAt: "2026-12-09T10:00:00Z",
  mergedBy: "jonathanbezdek",
  mergeCommit: "4f2c9e1",
  head: "csv-export",
  base: "main",
  commits: 3,
  additions: 84,
  deletions: 6,
  changedFiles: 3,
  labels: ["feature"],
  approvedBy: ["sam"],
  passingChecks: 4,
  files: [
    {
      file: "src/reports/export.ts",
      status: "added",
      additions: 61,
      deletions: 0,
      patch:
        "+export function toCsv(rows: Row[]): string {\n+  return [header(rows), ...rows.map(line)].join('\\n');\n+}",
    },
    {
      file: "src/reports/Toolbar.tsx",
      status: "modified",
      additions: 18,
      deletions: 4,
      patch:
        "+<Button onClick={() => download(toCsv(rows), 'report.csv')}>Export CSV</Button>",
    },
  ],
  moreFiles: 1,
};

const CLIP = "demo-12";
const VIDEO = `https://example.public.blob.vercel-storage.com/clips/${CLIP}/clip.mp4`;

export default defineEval({
  async test(t) {
    const session = await t.session({
      stubs: [
        { id: "pr", tool: "read_pull_request", outcome: { response: PR } },
        {
          id: "render",
          tool: "render_clip",
          outcome: {
            response: {
              phase: "done",
              clipId: CLIP,
              video: `/workspace/clips/${CLIP}/clip.mp4`,
              seconds: 12,
              renderSeconds: 21,
              stills: [],
            },
          },
        },
        {
          id: "publish",
          tool: "publish_clip",
          outcome: {
            response: { clipId: CLIP, url: VIDEO, bytes: 180000, slack: null },
          },
        },
        {
          id: "post",
          tool: "post_clip",
          outcome: { response: { status: "posted", url: VIDEO } },
        },
      ],
    });

    const turn = await session.send(MERGED);

    turn.calledTool("read_pull_request", {
      input: { pr: /demo#12|demo\/pull\/12/ },
    });
    turn.calledTool("render_clip");
    turn.calledTool("publish_clip");
    turn.notCalledTool("eve__subscribe");
    turn.toolOrder(["read_pull_request", "render_clip", "publish_clip"]);

    // It stops at the approval for post_clip, and nothing was posted.
    turn.awaitingInput();
    turn.calledTool("post_clip", { status: "pending", count: 1 });
    const open = openInteractions(turn.view);
    t.check(
      open,
      satisfies(
        (rows: typeof open) =>
          rows.length > 0 &&
          rows.every(
            (row) =>
              row.request.kind === "approval" && row.call?.name === "post_clip",
          ),
        "parked only on the post_clip approval",
      ),
    );
  },
});
