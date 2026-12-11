import { homeMarkdown } from "../../lib/agent-docs.ts";

// The homepage as Markdown at a stable URL, linked from /llms.txt.
export function GET() {
  return new Response(homeMarkdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
