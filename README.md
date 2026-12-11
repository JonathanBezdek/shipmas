<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/shipmas-lockup-dark.svg">
  <img alt="shipmas" src="public/brand/shipmas-lockup-light.svg" height="48">
</picture>

# shipmas

Merge a pull request, get a launch clip in Slack.

<video src="public/example-clip.mp4" poster="public/example-clip-poster.jpg" controls muted width="960"></video>

[Example clip (MP4)](public/example-clip.mp4), rendered by shipmas from [examples/sample-clip.json](examples/sample-clip.json).

You tell shipmas in Slack which pull request to watch. When it merges, an [eve](https://eve.dev) agent reads the PR, writes a 8 to 15 second clip script from its title, description and diff, renders it to MP4 in a Vercel Sandbox, looks at stills of its own render, and posts the clip in your thread. After you approve, it goes to your launch channel.

Every morning at 8:00 it also posts a **daily recap**: one clip of everything merged since the last one, with the list of PRs, straight to the launch channel. From December 1 to 24 every clip, the recap and single-PR clips alike, opens with the Shipmas advent intro: a terminal counts down to Christmas Eve, the eve flies onto an advent calendar and today's door opens.

No video model is used. Every frame is drawn by a small film engine in headless Chromium from a JSON script, so the clip only shows words and numbers that are in the PR.

> The repo is private for now: the film engine is adapted from a private repo. Steps that still need a person are in [MANUAL-STEPS.md](MANUAL-STEPS.md).

## Setup

1. Deploy this repo to Vercel.
2. Add a Blob store to the project (Storage → Blob, public). This sets `BLOB_READ_WRITE_TOKEN`.
3. In **Connect**, create a GitHub connector named `shipmas`. Give its App **Pull requests: Read-only** and the **Pull request** webhook event, and install it on the repos you want to watch.
4. In **Connect**, create a Slack connector named `shipmas` with the `files:write` scope. Invite the bot to your channel and to the launch channel.
5. Set the env vars below and redeploy. The first deploy builds the sandbox snapshot (ffmpeg, Chromium, the renderer), which takes a few minutes.
6. In Slack: `@shipmas clip <owner>/<repo>#123 when it merges`.

| Variable                      | What it is                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `SHIPMAS_ALLOWED_OWNERS`      | GitHub owners whose repos may be watched, comma-separated, lowercase. Default `jonathanbezdek`.                          |
| `SHIPMAS_LAUNCH_CHANNEL`      | Slack channel ID that approved clips go to. Without it, approving answers "would post … to #launches" and posts nothing. |
| `SHIPMAS_LAUNCH_CHANNEL_NAME` | The channel's name for messages, default `#launches`.                                                                    |
| `SHIPMAS_RECAP_TIMEZONE`      | Optional. Timezone of the 8:00 daily recap and of the advent day. Default `Europe/Berlin`.                               |
| `SHIPMAS_SLACK_WORKSPACE`     | Optional. The Slack workspace ID (T…) to use when the Slack connector is installed in more than one workspace.           |
| `GITHUB_TOKEN`                | Optional. Raises the GitHub API limit when reading public PRs.                                                           |

## Local development

```bash
npm install
npm run dev          # website and agent
npx eve              # talk to the agent in the terminal
npx eve eval         # evals/: a merge renders, publishes and stops at the approval
npm test             # tests/: Markdown negotiation, the Markdown 404, llms.txt, JSON-LD
npm run insights     # slowest recent dev requests (Request Insights), with `npm run dev` running
npm run analyze      # what is in the bundles, per route
```

`next dev` and `next build` need **Go 1.24+** on `PATH` (or `TURBOPACK_GO`): `/advent.svg`, today's advent door on the homepage, is a Go Route Handler (`src/app/advent.svg/route.go`, tests with `go test route.go route_test.go`). `.mcp.json` adds `next-devtools-mcp`, so a coding agent can call `get_request_insights` on the running dev server and be asked for the slowest requests.

### For agents

The site answers agents as well as browsers. `src/lib/agent-docs.ts` holds what they read:

- `Accept: text/markdown` on `/` returns the page as Markdown (`src/proxy.ts`), with `Vary: Accept`; an unknown path returns a Markdown 404. Browsers still get HTML.
- `/llms.txt` says what shipmas is and when to use it; `/index.md` is the homepage as Markdown.
- The homepage carries `SoftwareApplication` JSON-LD.

A new page needs a Markdown version in `markdownPages`; `npm test` fails until it has one.

The renderer runs without eve:

```bash
cd agent/sandbox/workspace/renderer
npm ci && npx playwright install chromium
node render.mjs ../../../../examples/sample-clip.json --out clip.mp4
node render.mjs ../../../../examples/sample-clip.json --stills auto --out clip.mp4   # writes clip-<t>.png
```

Subscriptions only work on a deployed agent. A PR that is already merged renders right away, so the whole flow can be tried locally without a webhook.

## Make it your own

| What                                                                          | Where                                                                                                       |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **How clips are written**: arc, which scenes, copy rules, the frame checklist | `agent/skills/clip-style/SKILL.md` and `references/design-system.md`                                        |
| Colours and fonts                                                             | `agent/sandbox/workspace/renderer/skins.json` (`reference`, `light`)                                        |
| Scene kinds and their fields                                                  | `agent/lib/clip-script.ts` (zod) and `renderer/film.js`                                                     |
| The flow and the agent's rules                                                | `agent/instructions.md`                                                                                     |
| Model                                                                         | `agent/agent.ts` (default `anthropic/claude-sonnet-5.5` via AI Gateway; it needs vision for the self-check) |
| Who may subscribe                                                             | `SHIPMAS_ALLOWED_OWNERS` and `onSubscribe` in `agent/channels/github.ts`                                    |

## How it works

```
Slack: "clip acme/app#123 when it merges"
  → read_pull_request          title, description, files, merged?
  → eve__subscribe             durable subscription to pull_request.closed (14 days)
  … PR merges, GitHub webhook wakes the same Slack session …
  → render_clip (preview)      script → stills → the agent checks them, fixes the script
  → render_clip                script → MP4 in the sandbox (about 25 s for 15 s of film)
  → publish_clip               MP4 → Vercel Blob → uploaded into the Slack thread
  → post_clip                  approval: Approve / Deny → launch channel, once per clip
```

The daily recap is an eve schedule (`agent/schedules/daily-recap.ts`):

```
08:00 Europe/Berlin
  → list_merged_pulls          every PR merged since the last recap, in the App's repos
  → read_pull_request          the (up to) five that matter most
  → render_clip (preview, then video)   format "recap", up to 30 s
  → publish_clip → post_recap  launch channel, no approval, once per day
```

What eve does here that would otherwise be a lot of glue:

- **A Slack conversation woken by a GitHub webhook.** The GitHub channel only carries subscriptions (`onComment` returns nothing). `onSubscribe` checks the owner allow-list; `onEvent` drops PRs closed without merging and hands the agent a short message.
- **A sandbox snapshot.** `prepare` installs ffmpeg and Chromium once per deploy; each clip gets a fresh 4 vCPU sandbox from that snapshot in about a second.
- **The approval step.** `post_clip` always asks first. A posted marker in Blob makes sure a replayed step can't post twice.
- **Images back to the model.** `render_clip` returns its stills as image parts, so the agent checks its own frames before it renders the video.

## Cost per clip

Measured: a 15 s clip renders in about 25 s on 4 vCPU, plus under a second for the stills. At Vercel Sandbox's list price ($0.128 per active CPU-hour and $0.0212 per GB-hour in `iad1`) the sandbox costs about one cent per clip. The model calls (reading the PR, writing the script, looking at three stills) are the larger part, an estimated 10 to 40 cents with Claude Sonnet; not measured yet. No paid video or image model is used.

## Design

Website rules: [DESIGN.md](DESIGN.md). Agent notes for contributors: [AGENTS.md](AGENTS.md).
