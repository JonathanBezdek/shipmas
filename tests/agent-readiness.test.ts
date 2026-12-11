// Agent-facing behaviour of shipmas.dev: Markdown content negotiation, the
// Markdown 404, /llms.txt, /index.md and the homepage JSON-LD.
// Run with `npm test` (node --test, no extra dependencies).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { GET as getIndexMd } from "../src/app/index.md/route.ts";
import { GET as getLlmsTxt } from "../src/app/llms.txt/route.ts";
import {
  SITE_URL,
  homeJsonLd,
  homeMarkdown,
  llmsTxt,
  markdownPages,
  notFoundMarkdown,
  prefersMarkdown,
  serializeJsonLd,
} from "../src/lib/agent-docs.ts";
import { config, proxy } from "../src/proxy.ts";

const BROWSER_ACCEPT =
  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";

function request(path: string, accept?: string, method = "GET") {
  return new NextRequest(`${SITE_URL}${path}`, {
    method,
    headers: accept ? { accept } : {},
  });
}

test("prefersMarkdown follows the Accept header's q-values", () => {
  assert.equal(prefersMarkdown("text/markdown"), true);
  assert.equal(prefersMarkdown("text/markdown; charset=utf-8"), true);
  assert.equal(prefersMarkdown("text/x-markdown"), true);
  assert.equal(prefersMarkdown("text/markdown, text/html;q=0.9"), true);
  assert.equal(prefersMarkdown("text/markdown, text/html"), true);
  assert.equal(prefersMarkdown("TEXT/MARKDOWN"), true);
  assert.equal(prefersMarkdown("text/html, text/markdown;q=0.5"), false);
  assert.equal(prefersMarkdown("text/markdown;q=0"), false);
  assert.equal(prefersMarkdown(BROWSER_ACCEPT), false);
  assert.equal(prefersMarkdown("*/*"), false);
  assert.equal(prefersMarkdown("text/html"), false);
  assert.equal(prefersMarkdown(""), false);
  assert.equal(prefersMarkdown(null), false);
});

test("the homepage answers Accept: text/markdown with Markdown and Vary: Accept", async () => {
  const res = proxy(request("/", "text/markdown"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(res.headers.get("vary"), "Accept");
  const body = await res.text();
  assert.equal(body, homeMarkdown);
  assert.match(body, /^# shipmas\n/);
});

test("HEAD with Accept: text/markdown gets the Markdown headers and no body", async () => {
  const res = proxy(request("/", "text/markdown", "HEAD"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(await res.text(), "");
});

test("browsers and HTML clients fall through to the HTML app", () => {
  for (const accept of [BROWSER_ACCEPT, "text/html", "*/*", undefined]) {
    const res = proxy(request("/", accept));
    assert.equal(res.headers.get("x-middleware-next"), "1", String(accept));
    assert.notEqual(
      res.headers.get("content-type"),
      "text/markdown; charset=utf-8",
    );
  }
});

test("non-GET requests are never answered by the proxy", () => {
  const res = proxy(request("/", "text/markdown", "POST"));
  assert.equal(res.headers.get("x-middleware-next"), "1");
});

test("an unknown path gets a Markdown 404 that explains the error and links llms.txt", async () => {
  const res = proxy(request("/__ora-404-probe-jfhl7dv8", "text/markdown"));
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(res.headers.get("vary"), "Accept");
  const body = await res.text();
  assert.ok(body.length >= 20);
  assert.match(body, /^# 404/);
  assert.ok(body.includes("`/__ora-404-probe-jfhl7dv8`"));
  assert.ok(body.includes(`(${SITE_URL}/llms.txt)`));
  assert.ok(body.includes(`(${SITE_URL}/index.md)`));
});

test("paths that only look like object keys are still a 404", () => {
  for (const path of ["/constructor", "/__proto__", "/toString"]) {
    assert.equal(proxy(request(path, "text/markdown")).status, 404, path);
  }
});

test("an unknown path for a browser keeps Next.js's HTML 404", () => {
  const res = proxy(request("/__ora-404-probe", BROWSER_ACCEPT));
  assert.equal(res.headers.get("x-middleware-next"), "1");
});

test("the Markdown 404 can't be broken out of its code span", () => {
  assert.ok(!notFoundMarkdown("/a`b").includes("a`b"));
});

test("the proxy matcher covers pages only", () => {
  // The matcher is one path-to-regexp group of plain regex, so it compiles as-is.
  const [source] = config.matcher;
  const matches = (path: string) => new RegExp(`^${source}$`).test(path);
  for (const path of ["/", "/__ora-404-probe-jfhl7dv8", "/docs/setup"]) {
    assert.ok(matches(path), path);
  }
  for (const path of [
    "/_next/static/chunks/a.js",
    "/eve/v1/session",
    "/_eve_internal/eve/eve/v1/health",
    "/llms.txt",
    "/index.md",
    "/favicon.svg",
    "/example-clip.mp4",
  ]) {
    assert.ok(!matches(path), path);
  }
});

test("every page has a Markdown version", () => {
  const appDir = join(import.meta.dirname, "..", "src", "app");
  const routes = (readdirSync(appDir, { recursive: true }) as string[])
    .filter((file) => file === "page.tsx" || file.endsWith(`${sep}page.tsx`))
    .map((file) => {
      const segments = file.split(sep).slice(0, -1);
      // Route groups like (marketing) don't appear in the URL.
      return `/${segments.filter((s) => !/^\(.*\)$/.test(s)).join("/")}`;
    });
  assert.deepEqual(routes.sort(), Object.keys(markdownPages).sort());
});

test("/index.md serves the homepage as Markdown", async () => {
  const res = getIndexMd();
  assert.equal(res.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(await res.text(), homeMarkdown);
});

test("/llms.txt follows llmstxt.org and says when to use shipmas", async () => {
  const res = getLlmsTxt();
  assert.equal(res.headers.get("content-type"), "text/plain; charset=utf-8");
  const body = await res.text();
  assert.equal(body, llmsTxt);

  const lines = body.split("\n");
  // An H1 with the name, then a blockquote summary, as the spec orders them.
  assert.equal(lines[0], "# shipmas");
  assert.equal(lines[1], "");
  assert.match(lines[2], /^> \S/);
  // Only H2 sections after the H1.
  assert.equal(lines.filter((l) => /^# /.test(l)).length, 1);
  const sections = lines
    .filter((l) => l.startsWith("## "))
    .map((l) => l.slice(3));
  assert.ok(sections.includes("When to use shipmas"));
  assert.ok(sections.includes("How to call it"));
  assert.equal(sections.at(-1), "Optional");
  // File lists are "- [name](url): notes" with absolute URLs.
  const links = [...body.matchAll(/^- \[[^\]]+\]\((\S+)\)(?::| |$)/gm)].map(
    (m) => m[1],
  );
  assert.ok(links.length >= 3);
  for (const url of links) assert.match(url, /^https:\/\//);
  assert.ok(links.includes(`${SITE_URL}/index.md`));
});

test("homepage JSON-LD is a SoftwareApplication with name, description and url", () => {
  assert.equal(homeJsonLd["@context"], "https://schema.org");
  assert.equal(homeJsonLd["@type"], "SoftwareApplication");
  assert.equal(homeJsonLd.name, "shipmas");
  assert.equal(homeJsonLd.url, `${SITE_URL}/`);
  assert.ok(homeJsonLd.description.length > 20);
  assert.ok(homeJsonLd.applicationCategory);
  assert.ok(homeJsonLd.operatingSystem);
});

test("every JSON-LD keyword appears in the homepage's own copy", () => {
  const page = readFileSync(
    join(import.meta.dirname, "..", "src", "app", "page.tsx"),
    "utf8",
  ).toLowerCase();
  for (const keyword of homeJsonLd.keywords) {
    assert.ok(page.includes(keyword.toLowerCase()), keyword);
    assert.ok(
      homeMarkdown.toLowerCase().includes(keyword.toLowerCase()),
      keyword,
    );
  }
});

test("the homepage renders its JSON-LD", () => {
  const page = readFileSync(
    join(import.meta.dirname, "..", "src", "app", "page.tsx"),
    "utf8",
  );
  assert.ok(page.includes('type="application/ld+json"'));
  assert.ok(page.includes("serializeJsonLd(homeJsonLd)"));
});

test("serializeJsonLd escapes < so a value can't close the script tag", () => {
  const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
  assert.ok(!out.includes("<"));
  assert.deepEqual(JSON.parse(out), {
    name: "</script><script>alert(1)</script>",
  });
});
