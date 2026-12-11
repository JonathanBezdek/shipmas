import { llmsTxt } from "../../lib/agent-docs.ts";

// https://llmstxt.org: what shipmas is and when an agent should use it.
export function GET() {
  return new Response(llmsTxt, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
