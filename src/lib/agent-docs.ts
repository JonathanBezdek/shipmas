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

/** The "For your agent" prompt on the homepage: has a coding agent set shipmas up. */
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

> Merge a pull request, get a launch clip

Ask in a Slack thread, approve the clip, and it goes to your launch channel. Plus one recap clip of everything merged, every morning.

eve · Vercel Sandbox · Slack · no video model

shipmas is a Slack agent built on [eve](https://eve.dev). When a GitHub pull request merges, it reads the PR, writes an 8 to 15 second clip script from its title, description and diff, renders the clip to MP4 in a Vercel Sandbox, checks stills of its own render and posts the clip in your Slack thread. No video model: every frame is drawn by a film engine in headless Chromium, so a clip only shows words and numbers that are in the pull request.

## Get started

For you, in any Slack channel where @shipmas is invited:

\`\`\`
@shipmas clip owner/repo#123
\`\`\`

For your agent: paste this into Claude Code or any coding agent with the shipmas code.

\`\`\`
${SETUP_PROMPT}
\`\`\`

## A clip it made

[Example clip (MP4)](${SITE_URL}/example-clip.mp4): launch clips from merged PRs, asked for in Slack, rendered in a sandbox, posted after approval.

## How it works

1. **Ask in Slack.** Mention @shipmas with a pull request, in any channel or a DM. It reacts 🎅 and watches the pull request until it merges.
   \`@shipmas clip owner/repo#123\`
2. **It renders on merge.** The merge wakes it. It writes a script from the pull request, checks preview stills, renders the clip in a sandbox and drops it in the thread.
   \`pull_request.closed → render_clip\`
3. **You approve, it posts.** Nothing goes out without your OK. Approve posts the clip to #launches and your request gets a 🎁. Deny, and it asks what to change.
   \`Post this clip to #launches?\`
4. **A recap every morning.** At 8:00 it posts one clip of everything merged since the last recap to #launches, with a link to every pull request. In December it opens with the day's advent door.
   \`0 8 * * * → post_recap\`

No video model: every frame is drawn by a film engine in headless Chromium. Built by Jonathan Bezdek.

## Links

- [llms.txt: when to use shipmas](${SITE_URL}/llms.txt)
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

Have a coding agent with the shipmas code run this prompt (it is also on the homepage, under "For your agent"):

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
  author: { "@type": "Person", name: "Jonathan Bezdek" },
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
      "An example clip: launch clips from merged PRs, asked for in Slack, rendered in a sandbox, posted after approval.",
    contentUrl: `${SITE_URL}/example-clip.mp4`,
    thumbnailUrl: `${SITE_URL}/example-clip-poster.jpg`,
    uploadDate: "2026-12-09",
  },
};

/** JSON-LD for a <script> tag: `<` escaped so the payload can't close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
