import { NextResponse, type NextRequest } from "next/server";
import {
  MARKDOWN_HEADERS,
  markdownPages,
  notFoundMarkdown,
  prefersMarkdown,
} from "./lib/agent-docs.ts";

// Markdown content negotiation (https://acceptmarkdown.com): a request that
// prefers text/markdown gets the page as Markdown, and an unknown path gets a
// Markdown 404. Everything else, browsers included, falls through to the app.
export function proxy(request: NextRequest) {
  if (
    (request.method !== "GET" && request.method !== "HEAD") ||
    !prefersMarkdown(request.headers.get("accept"))
  ) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  const page = Object.hasOwn(markdownPages, pathname)
    ? markdownPages[pathname]
    : undefined;
  const body = page ?? notFoundMarkdown(pathname);

  return new NextResponse(request.method === "HEAD" ? null : body, {
    status: page === undefined ? 404 : 200,
    headers: MARKDOWN_HEADERS,
  });
}

export const config = {
  // Pages only: not Next.js assets, the eve agent's routes or files with an
  // extension (public/, llms.txt, index.md), which keep their own content types.
  matcher: ["/((?!_next/|_eve_internal/|eve/|.*\\.[^/]+$).*)"],
};
