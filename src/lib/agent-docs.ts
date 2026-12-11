// What agents read about shipmas: the homepage as Markdown, the Markdown 404,
// /llms.txt and the homepage's JSON-LD. Kept free of Next.js imports so
// `node --test` can load it directly.

export const SITE_URL = "https://shipmas.dev";

export const TAGLINE = "Merge a pull request, get a launch clip in Slack.";

const MARKDOWN_TYPES = ["text/markdown", "text/x-markdown"];
const HTML_TYPES = ["text/html", "application/xhtml+xml"];

/**
 * True when the Accept header asks for Markdown at least as much as HTML.
 * Browsers never list text/markdown, so they keep getting HTML; `*\/*` alone means HTML.
 */
export function prefersMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;
  let markdown = 0;
  let html = 0;
  for (const range of accept.split(",")) {
    const [type, ...params] = range.trim().toLowerCase().split(";");
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    const parsed = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    const q = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 1) : 1;
    const mediaType = type.trim();
    if (MARKDOWN_TYPES.includes(mediaType)) markdown = Math.max(markdown, q);
    if (HTML_TYPES.includes(mediaType)) html = Math.max(html, q);
  }
  return markdown > 0 && markdown >= html;
}

/** The "Paste this into your agent" prompt on the homepage: has a coding agent set shipmas up. */
export const SETUP_PROMPT = `Set up shipmas for my team: an eve agent on Vercel that turns merged pull requests into short launch clips in Slack, asks before posting them to our launch channel, and posts one recap clip of everything merged every morning.

Use the shipmas-setup skill in .claude/skills/shipmas-setup of the shipmas code and work through it in order:
1. Deploy the project to Vercel and connect a public Blob store.
2. Connect GitHub with the Vercel Connect connector github/shipmas (triggers to /eve/v1/github), install its app on the repos to watch, and set SHIPMAS_ALLOWED_OWNERS.
3. Connect Slack with slack/shipmas (triggers to /eve/v1/slack) in the workspace that has our launch channel, and check that the connector's workspace ID and trigger destination are right.
4. Have me invite @shipmas to the launch channel, then set SHIPMAS_LAUNCH_CHANNEL and SHIPMAS_LAUNCH_CHANNEL_NAME and redeploy.
5. Make a first clip with "@shipmas clip owner/repo#123" and run the daily recap schedule once.

Check every step before the next one, and tell me exactly what to click when a step needs my browser.`;

export const MARKDOWN_HEADERS = {
  "Content-Type": "text/markdown; charset=utf-8",
  Vary: "Accept",
} as const;

export const homeMarkdown = `# shipmas

> Merge a PR, get a launch clip

A short video of every merged pull request, posted to Slack.

shipmas is a Slack agent built on [eve](https://eve.dev). When a GitHub pull request merges, it reads the PR, writes an 8 to 15 second clip script from its title, description and diff, renders the clip to MP4 in a Vercel Sandbox, checks stills of its own render and posts the clip in your Slack thread. No video model: every frame is drawn by a film engine in headless Chromium, so a clip only shows words and numbers that are in the pull request.

## Get started

For you, in any Slack channel where @shipmas is invited:

\`\`\`
@shipmas clip owner/repo#123
\`\`\`

Paste this into your agent (Claude Code or any coding agent with the shipmas code):

\`\`\`
${SETUP_PROMPT}
\`\`\`

[Example clip (MP4)](${SITE_URL}/example-clip.mp4): the advent intro opens December 11th, then merge a PR, get a clip; from a Slack mention to a launch post; the files the pull request changed; the PR card going to merged.

## Lives in your Slack

1. **Ask.** Mention @shipmas with a pull request.
2. **Merge.** The merge wakes it. It renders the clip.
3. **Approve.** You approve in the thread. It posts.
4. **Recap.** Every morning, one clip of all merges.

## Links

- [llms.txt: when to use shipmas](${SITE_URL}/llms.txt)
- Built by [Jonathan Bezdek](https://www.jonathan.berlin) · [X](https://x.com/jonibezdek) · [GitHub](https://github.com/JonathanBezdek)
`;

/** Every page's Markdown version, by path. Every `page.tsx` must be listed (a test checks). */
export const markdownPages: Record<string, string> = { "/": homeMarkdown };

export function notFoundMarkdown(pathname: string): string {
  return `# 404: page not found

There is no page at \`${pathname.replace(/`/g, "")}\` on shipmas.dev.

shipmas.dev has one page, the homepage. Try:

- [Homepage as Markdown](${SITE_URL}/index.md)
- [llms.txt](${SITE_URL}/llms.txt): what shipmas is and when to use it
`;
}

export const llmsTxt = `# shipmas

> shipmas is a Slack agent that turns a merged GitHub pull request into a short launch clip (a silent 8 to 15 second, 1920 x 1080 MP4) and posts it to a team's launch channel after the person who asked approves it. Every morning it also posts one recap clip of everything merged since the last recap.

shipmas runs on Vercel as an [eve](https://eve.dev) agent. Each team deploys its own copy and connects its own GitHub App and Slack app. Clips are drawn frame by frame by a film engine in headless Chromium from a JSON script, not by a video model, so a clip only shows words and numbers that are in the pull request.

## When to use shipmas

Reach for shipmas when the job is one of these:

- Announcing a merged pull request to a team in Slack with a short video instead of a text message.
- Getting a launch clip for a pull request that is still open: shipmas watches it for up to 14 days and renders the clip when it merges.
- Posting a daily summary clip of everything merged across a team's watched repositories.
- Producing changelog or release-note visuals that must stay factual: every word and number in a clip comes from the pull request's title, description and diff.

Don't use shipmas for:

- General video generation, footage, voice-over or music. Clips are silent motion graphics built from text.
- Repositories outside GitHub, or teams that don't use Slack.
- Posting without a person's approval. Single clips always wait for an Approve click in Slack; only the scheduled morning recap posts on its own.

## How to call it

shipmas has no public HTTP API for anonymous callers. Ask it in Slack, in a channel it has been invited to or in a DM:

- \`@shipmas clip owner/repo#123\`: clip a merged pull request now, or watch an open one and clip it when it merges.
- \`@shipmas clip https://github.com/owner/repo/pull/123\`: a pull request URL works too.

It answers in the thread, posts the MP4 there, then asks "Post this clip to #launches?" with Approve and Deny buttons. Only repositories whose owner is in the deployment's \`SHIPMAS_ALLOWED_OWNERS\` list can be watched.

An agent that runs inside the same Vercel team can reach the deployed eve agent over its authenticated eve channel (Vercel OIDC) at \`/eve/v1/session\`. Everyone else goes through Slack.

## How to set it up

Have a coding agent with the shipmas code run this prompt (it is also on the homepage, under "Paste this into your agent"):

\`\`\`
${SETUP_PROMPT}
\`\`\`

## Pages

- [Homepage as Markdown](${SITE_URL}/index.md): what shipmas does, step by step. ${SITE_URL}/ returns the same Markdown when you send \`Accept: text/markdown\`.
- [Example clip (MP4)](${SITE_URL}/example-clip.mp4): a clip rendered by shipmas.

## Optional

- [eve documentation](https://eve.dev/docs): the agent framework shipmas is built on.
`;

export const homeJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "shipmas",
  description: `${TAGLINE} A Slack agent that renders a short launch clip from a merged GitHub pull request and posts it to your launch channel after you approve it.`,
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/shipmas-og-1200x630.png`,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  author: {
    "@type": "Person",
    name: "Jonathan Bezdek",
    url: "https://www.jonathan.berlin",
    sameAs: ["https://x.com/jonibezdek", "https://github.com/JonathanBezdek"],
  },
  keywords: ["launch clip", "pull request", "Slack"],
  featureList: [
    "Launch clip from a merged pull request",
    "Approval in Slack before posting",
    "Daily recap clip of everything merged",
  ],
  video: {
    "@type": "VideoObject",
    name: "shipmas example launch clip",
    description:
      "A shipmas clip: the advent intro opens December 11th, then merge a PR, get a clip; from a Slack mention to a launch post; the files the pull request changed; the PR card going to merged.",
    contentUrl: `${SITE_URL}/example-clip.mp4`,
    thumbnailUrl: `${SITE_URL}/example-clip-poster.jpg`,
    uploadDate: "2026-12-11",
  },
};

/** JSON-LD for a <script> tag: `<` escaped so the payload can't close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
