# shipclip: plan to submission (December 11)

Status (Dec 9): built on branch `claude/project-thread-r07fnd` and tested through the eve channel on a preview deployment, except what is unchecked. Steps that need Jonathan are in `MANUAL-STEPS.md`. Reviewed on December 8 against the eve 1.10.0 docs (`node_modules/eve/docs`; doc paths below are relative to that folder) and npm. Points marked **Open** still need checking.

## What the review changed

- **`@eve/video` cannot be used.** npm has only a `0.0.0` placeholder (an 11-byte `index.js`, no `/slack`, `/vercel` or `/tools` subpaths), although the docs describe it (`extensions/video.md`). Storage and Slack upload are now our own tool, `publish_clip`.
- **The GitHub App must be installed on the watched repo**, so the demo uses a repo we own, not `vercel/next.js`.
- **The App needs the `pull_request` webhook event**, and subscription input must be lowercase.
- **A PR that is already merged never sends an event**, so the agent reads the PR first and renders straight away in that case.
- **Reading the PR is our own tool**; `extension/github-tools` is not in the bundled docs.
- **The renderer is not written from scratch.** It is the film engine from the `feature-film` skill in the `secani` repo (merged on `main`, including the risk register film), adapted to ship MP4s instead of building player pages. See pieces 4 to 6.
- **The sandbox test moves to the first working day**; gallery, extra formats, Deploy button and most evals are cut first if time runs short.

## Building without Slack

The Slack connector isn't set up yet. Everything except the Slack upload can be built and tested through the eve channel (`agent/channels/eve.ts`, the terminal UI and HTTP), on a preview deployment:

- **Works without Slack:** reading the PR, writing the script, rendering in the sandbox, the self-check with stills, storing the MP4 in Blob, and the approval step (the eve channel shows approvals too). The "already merged" path runs the whole flow in one turn.
- **Subscriptions** can be tested from an eve-channel session on the deployed agent, since a session on any channel can subscribe (`channels/github/index.mdx:96`). This needs the GitHub connector, not Slack.
- **Needs Slack:** the upload into the thread, the Approve / Deny buttons as Slack shows them, and posting to the launch channel.

So the tools must not assume a Slack thread:

- `publish_clip` always stores the clip in Blob and returns the URL. It uploads to Slack only when the session comes from the Slack channel (`ctx.channel.kind`).
- `post_clip` keeps its approval. Without Slack credentials or a launch channel it returns "would post <url> to #launches" instead of failing.
- `agent/channels/slack.ts` is added only once the connector exists, so the build doesn't depend on it.
- The Slack upload helper is written now and tested against Slack as the last step.

## Goal

In Slack you say which PR to watch. Once it's merged, shipclip renders a short launch clip in your style and posts it in the thread. After your approval it goes to `#launches`.

## How someone uses it (also the demo)

1. Deploy the project to Vercel and connect the Slack app, the GitHub app and a Blob store through Vercel Connect. Each connector needs a click in the dashboard.
2. Invite the bot to a channel and to the launch channel. Install the GitHub app on the repo.
3. `@shipclip clip <owner>/<repo>#123 when it merges`, with a repo where the app is installed. shipclip reads the PR and confirms that it's watching. If the PR is already merged, it renders right away.
4. PR merged → about a minute later the clip plays in the thread, with **Approve / Deny**.
5. Approve → the clip appears in `#launches`. Deny → shipclip asks what to change and renders again.
6. Make it your own: edit the **style skill**.

## Architecture

```
agent/
├── agent.ts                 model: Claude with vision, via AI Gateway
├── instructions.md          the flow: read → watch → script → render → check → publish → ask → post
├── channels/
│   ├── eve.ts               exists (HTTP, eve's terminal UI)
│   ├── slack.ts             slackChannel
│   └── github.ts            githubChannel, subscriptions only
├── tools/
│   ├── read_pull_request.ts title, body, files, diff summary, merged state
│   ├── render_clip.ts       clip script (JSON) → MP4 in the sandbox, returns stills
│   ├── publish_clip.ts      MP4 → Vercel Blob → upload into the Slack thread
│   └── post_clip.ts         approval: always() → upload to #launches
├── lib/
│   ├── clip-script.ts       the zod schema, shared by tool and renderer
│   └── slack-upload.ts      the three-step Slack file upload
├── skills/
│   └── clip-style/          the style skill, adapted from feature-film
│       ├── SKILL.md         workflow for one PR + the frame checklist
│       └── references/design-system.md   layouts, type roles, copy rules
└── sandbox/
    ├── sandbox.ts           Vercel Sandbox, prepare: ffmpeg + Chromium + fonts
    └── workspace/renderer/  the film engine, copied into every sandbox
        ├── film.js          draws every frame from the script (all scene kinds)
        ├── build.mjs        script → one HTML page, used only by render.mjs
        ├── render.mjs       script → MP4 or PNG stills
        ├── skins.json       the looks: colours and fonts per skin
        └── fonts/           Geist and Geist Mono files
src/app/                     website: landing page with an example clip
```

## Pieces

### 1. Slack channel (`agent/channels/slack.ts`)

- [ ] Credentials through Connect: `connectSlackCredentials("slack/shipclip")`.
- [ ] The Slack app needs the `files:write` scope for clip uploads; reinstall after adding it.
- [ ] The bot must be a member of the launch channel.
- **Not set up yet.** Built last; see "Building without Slack". Blocked by the Slack connector, which needs a browser click in the Vercel dashboard (Connect → Slack, name `shipclip`) or `npx eve add channel/slack` on a local machine.

### 2. GitHub channel with subscriptions (`agent/channels/github.ts`)

- [x] `githubChannel` with Connect credentials and `onComment: () => null`: no bot in GitHub comments, only subscriptions.
- [ ] Enable the `pull_request` webhook event on the GitHub App and accept it on the installation. Without it `eve__subscribe` rejects the subscription; an installation that hasn't accepted the new event passes the check and still receives nothing (`channels/github/index.mdx:125`).
- [x] `experimental.subscriptions`:
  - `events: ["pull_request.closed"]`
  - `onSubscribe` allows only our own owners (hard-coded list to start with) and returns `{ input }` with `owner` and `repo` lowercased. Input matches exactly and must be lowercase (`channels/github/index.mdx:127`).
  - `onEvent` returns `null` unless `payload.pull_request.merged`. Otherwise it returns its own short message: repo, number, title, merge SHA, URL. The default message is the raw webhook JSON cut at 8,000 characters, which can lose the title and body (`channels/github/index.mdx:140`).
- The model subscribes with `eve__subscribe({ source: "github", event: "pull_request.closed", input: { owner, repo, number }, ttlMs })`, with `ttlMs` of 14 days. A session ends after 30 idle days and its subscriptions end with it (`_parts/agent-config/runtime-limits-and-caching.md:95`).
- Only repos where the GitHub App is installed deliver events.
- **Note:** subscriptions only work on the deployed agent, not locally. The API is experimental. Don't change the eve version once real subscriptions exist, or their sessions are stranded.

### 3. Reading the PR (`agent/tools/read_pull_request.ts`)

- [x] Our own tool: title, description, changed files, diff summary, and whether the PR is merged.
- [x] Public repos only for the submission, through the GitHub REST API without a token (60 requests per hour).
- [x] The agent calls it in the first turn. If the PR is already merged it skips the subscription and renders.
- Later: private repos with `ctx.getToken(connect("github/..."))`.

### 4. The clip script: the contract between skill and renderer

The contract is the film script the `feature-film` engine already reads: JSON with a `skin` and a list of `scenes`, each with `at`, `dur`, a `kind` and that kind's fields. Every frame is a function of time, so stills and video always agree.

- Scene kinds for the submission: `headline` (words that build), `pr` (a pull request card), `terminal` (typed commands), `command` (an install line) and `end` (the repo and PR in type; a logo comes later).
- If time allows: `split` (title left, small vignette right), `pipeline` and `feed`. The engine also has `window`, `board`, `register`, `matrix`, `decision` and `loop`; they stay out of the schema until a clip needs them.
- Format: 1920 × 1080, 30 fps, H.264. Limits: 8 to 15 s in total, each title or caption at most six words.
- [x] Write the zod schema for these kinds in `agent/lib/clip-script.ts`, taken from the engine's fields. `render_clip` validates with it, so a script the engine can't draw never reaches the sandbox.

The skill decides how to fill the scenes: tone, which kinds in which order, what's worth showing. Colours and fonts are a skin, never values in a script.

### 5. Renderer and style skill, adapted from `feature-film`

Source: `secani/.claude/skills/feature-film/` (`engine/film.js`, `engine/build.mjs`, `engine/render.mjs`, `SKILL.md`, `references/design-system.md`). It renders in headless Chromium frame by frame and pipes the frames to ffmpeg.

What changes, so it ships videos instead of building artifacts:

- [x] **Output is the MP4 and stills only.** Drop the player page as a deliverable, the artifact publishing, the contact sheet hand-over and the `script.md` beat sheet. `build.mjs` stays as an internal step that `render.mjs` uses to get the page it screenshots; the play, scrub and skin controls come out.
- [x] **No network while rendering.** The page loads Geist from Google Fonts today. Bundle the Geist and Geist Mono files in `renderer/fonts/` and load them with `@font-face`.
- [x] **No Secani paths.** `build.mjs` reads `public/brand/secani-logo-on-dark.svg` from the repo root, and `render.mjs` requires `@playwright/test`. Take the logo out of the end card for now and use the `playwright` package with the Chromium installed in `prepare`.
- [x] **Skins move to `renderer/skins.json`.** Keep the neutral `reference` look as the default and add one more skin. "Make it your own" is then: edit a skin and the style skill.
- [x] **Stills at 960 px wide** for the self-check, at the moment each scene lands.
- [x] **The skill becomes `clip-style`.** Keep the arc (hook, mechanism, proof, mark), the frame checklist and the copy rules. Replace "find the feature in the product" with "read the PR". The rule "a capability on screen must exist in the code" becomes: every word and number comes from the PR's title, description or diff; nothing is invented.
- [x] Leave out what is specific to Secani or to other people's films: the examples (Nordlicht sample data), the glossary rule, the Secani skin and logo, and the three second-by-second breakdowns of third-party launch films.
- [x] Testable locally without eve: `node render.mjs clip.json --out out.mp4`, and `--stills 2,7,13`.

**Decided (Dec 9):** the repo stays private. The engine comes from the private `secani` repo and is not published. The challenge asks for a public repository, so before submitting, either this decision changes or the engine is swapped for something that can be public.

### 6. Sandbox (`agent/sandbox/sandbox.ts`)

- [x] Vercel Sandbox. `prepare` runs `sudo apt-get update && sudo apt-get install -y ffmpeg`, then `npm ci` in `renderer/` and `npx playwright install --with-deps chromium`, all captured in the snapshot.
- The default image is Ubuntu with Node 26 and passwordless `sudo` (`sandbox/docker.mdx:34`), so the installs are supported.
- A failing `prepare` stops the deployment (`guides/deployment/vercel.mdx:44`). Try it on a preview deployment first.
- **Checked (Dec 9):** Chromium 159 and ffmpeg 8 install and start in `prepare`. A 15 s clip renders in about 25 s on 4 vCPU; the 48 s example took 110 s. Was open: The skill reports about one second of wall time per second of film in a cloud session; a 15 s clip is 450 screenshots. First thing to test, with one of the skill's example scripts.
- Fallback if Chromium doesn't run there: render in eve's Docker sandbox for the demo.

### 7. Render tool (`agent/tools/render_clip.ts`)

- [x] Input is the clip script (the zod schema from piece 4).
- [x] Writes the JSON into the sandbox, runs `render.mjs` once for the stills and once for the MP4, returns the path and 2–3 stills.
- [x] Stills go to the model as images: `toolOutput.content([... toolOutputPart.file(base64, { mediaType: "image/png" })])`. eve warns above 3 MiB (`tools/index.mdx:185`).
- [x] Self-check against the frame checklist in the style skill: one idea per frame, nothing cut off, every typed line finished before the cut. If a still fails, the agent fixes the script and renders once more.
- [x] Report progress with `label.delta`. Slack clears the thread status after 2 minutes without it (`channels/slack/_parts/reference/delivery-and-hitl.mdx:24`).
- If a render takes more than about a minute, it becomes a workflow tool (task).

### 8. Storage and draft in Slack (`agent/tools/publish_clip.ts`)

- [x] Add `@vercel/blob` to `package.json`.
- [x] Read the MP4 from the sandbox with `sandbox.readBinaryFile`, store it with `put()`, return the URL.
- [ ] Upload it into the thread with `agent/lib/slack-upload.ts` (written, untested until Slack exists): `files.getUploadURLExternal` → POST the bytes → `files.completeUploadExternal` with `channel_id` and `thread_ts` from `ctx.channel.metadata`.
- [x] Post the Blob URL next to the clip, so it can be shared outside Slack.

### 9. Approval and posting (`agent/tools/post_clip.ts`)

- [x] `approval: { request: always(), prompt }` with its own prompt: "Post this clip to #launches?". In Slack that shows as **Approve / Deny** buttons.
- [x] Small input: the clip's Blob key and a title. The approval card prints the tool input (`human-in-the-loop.md:104`).
- [ ] After approval: upload the file to the channel from `SHIPCLIP_LAUNCH_CHANNEL` with the same upload helper. (Written; without Slack it answers "would post". Untested.)
- [x] Post each clip once: record "posted" per clip key in Blob and check before uploading. A replayed step can run the tool twice.
- Only the person who asked for the clip can approve by default (`_parts/human-in-the-loop/authorizing-responses.md:3`). A `response` policy for other approvers comes later.

### 10. Website (`src/app/`, in the style of `DESIGN.md`)

- [x] **Landing page:** one sentence, an example clip as the hero video, three steps "how it works", a link to the repo.
- **Gallery** (latest clips from the Blob store): only if time allows.
- No sign-in, no chat. The website shows; Slack is where you use it.

### 11. Deploy button

- Only if time allows. The README lists the setup steps instead.
- Don't promise "no keys by hand" until the flow has been run on a clean account.
- **Open:** the exact `vercel.com/new/clone` parameter syntax, to be checked against an official template.

### 12. Evals (`evals/`, using eve's tool stubs)

- [x] One case first: event "merged" → `render_clip`, then asks for approval and **never** posts without it.
- If time allows: "Clip #123 when it merges" → calls `eve__subscribe` with the right `owner`/`repo`/`number`; "closed without merge" → no clip.
- The eve channel must grant `allowToolStubs` to the eval runner; stubs are rejected by default (`evals/tool-stubs.mdx:72`).
- Done in `evals/merged-needs-approval.eval.ts`, 8/8 gates on Dec 9 (`npx eve eval`). Stubs are granted only to the local-dev caller in `agent/channels/eve.ts`. It asserts `eve__subscribe` is not called instead of stubbing it.
- `eve__subscribe` throws outside a deployed agent, so stub it. Simulate the merge by sending the same string `onEvent` returns.

### 13. README and repo

- [x] Follows the pattern of the official templates: summary, setup steps, local development, customization table (with the style skill as the main point), how it works.
- [x] Name what is specific to eve: a Slack session woken by a GitHub webhook through a durable subscription, the sandbox snapshot, the approval step.
- [x] State that no paid video model is used, and the cost per clip.
- [x] `AGENTS.md`. No license file while the repo is private.
- [x] The example clip as GIF or video at the top. None of the official templates has one, so it stands out.

## Schedule

| Day             | Goal                                                                                                                                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tue, Dec 9**  | GitHub connector. Sandbox test: ffmpeg + Chromium in `prepare`, one of the feature-film example scripts rendered and timed. Subscription round trip on our own repo, deployed, from an eve-channel session. Then copy the film engine in and adapt it (fonts, logo, skins, no player), and write the zod schema. |
| **Wed, Dec 10** | `render_clip` with stills and self-check, the style skill, `publish_clip`, approval and `post_clip`, all tested through the eve channel. Slack channel and upload as soon as the connector exists. Landing page with the example clip, README. A first full demo recording in the evening as a backup.           |
| **Thu, Dec 11** | Final demo video (real PR → clip → approve), post on X with @eve and the challenge. One eval if time allows.                                                                                                                                                                                                     |

The time zone of the deadline isn't on the challenge page. Plan to submit by Thursday midday.

**Cut first, in this order:** gallery, square and portrait formats, Deploy button, the `split`, `pipeline` and `feed` kinds, the second skin, the allow-list env variable, the extra evals.

## Ideas that cost little

- Two skins, and the same PR rendered in both for ten seconds of the demo. The engine already switches skins, so this costs one skin file.
- Show the self-check in the demo: the agent looks at its stills and renders again.
- Deny → the agent asks what to change and renders again.

## Decisions still open

1. **Launch channel:** which Slack channel do approved clips go to?
2. **Format:** 16:9 (1920×1080) only for the submission. Suggested: yes.
3. **Who may subscribe:** keep the allow-list. Without `onSubscribe`, any session can subscribe to any repo where the app is installed, private ones included (`channels/github/index.mdx:149`).
4. **Model:** done, `anthropic/claude-sonnet-5.5`. Was: a Claude model with vision through the AI Gateway, because the self-check needs to see the stills.
5. **Demo repo:** which of our own repos does the demo PR live in?
6. **Submission:** the challenge requires a public repository and the repo stays private for now. What gets submitted on Dec 11?

## Risks

- **Two Connect setups need a browser click:** Slack and GitHub. Without them nothing runs end to end.
- **Subscriptions are experimental** and can only be tested on the deployed agent, which slows testing. The "already merged" path can be tested without waiting for a webhook.
- **Rendering in Vercel Sandbox is unverified** (ffmpeg and Chromium install, duration). Chromium makes the snapshot heavier than the first plan's canvas renderer; in return the renderer already exists with fourteen scene kinds. Fallback: eve's Docker sandbox for the demo.
- **Quality of the clips** decides the entry. The style skill plus fixed scene templates keep it under control.
- **Commits by an author outside the Vercel team are blocked by Vercel** until they're on GitHub. Pushing first, then deploying works; the cleaner fix is adding the GitHub account to the Vercel team.
- **Not checked in the review:** the eve registry (`eve registry search`), because the review machine had Node 22 and the CLI needs Node 24 or newer.

## Challenge facts

- eve Builder Challenge (https://eve.dev/challenge): judged on technical complexity, usefulness and creativity; a YouTube demo gets reviewed first.
- Public repository required, post on X tagging @eve and mentioning the Builder Challenge.
- Deadline December 11, 2026.
