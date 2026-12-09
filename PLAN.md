# shipclip: plan to submission (December 11)

Status: plan only, nothing below is built yet unless checked. Reviewed on December 8 against the eve 1.10.0 docs (`node_modules/eve/docs`; doc paths below are relative to that folder) and npm. Points marked **Open** still need checking.

## What the review changed

- **`@eve/video` cannot be used.** npm has only a `0.0.0` placeholder (an 11-byte `index.js`, no `/slack`, `/vercel` or `/tools` subpaths), although the docs describe it (`extensions/video.md`). Storage and Slack upload are now our own tool, `publish_clip`.
- **The GitHub App must be installed on the watched repo**, so the demo uses a repo we own, not `vercel/next.js`.
- **The App needs the `pull_request` webhook event**, and subscription input must be lowercase.
- **A PR that is already merged never sends an event**, so the agent reads the PR first and renders straight away in that case.
- **Reading the PR is our own tool**; `extension/github-tools` is not in the bundled docs.
- **The sandbox test moves to the first working day**; gallery, extra formats, Deploy button and most evals are cut first if time runs short.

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
│   └── clip-style/SKILL.md  the style skill (look, pace, text rules)
└── sandbox/
    ├── sandbox.ts           Vercel Sandbox, prepare: ffmpeg + renderer deps
    └── workspace/renderer/  the renderer, copied into every sandbox
src/app/                     website: landing page with an example clip
```

## Pieces

### 1. Slack channel (`agent/channels/slack.ts`)

- [ ] Credentials through Connect: `connectSlackCredentials("slack/shipclip")`.
- [ ] The Slack app needs the `files:write` scope for clip uploads; reinstall after adding it.
- [ ] The bot must be a member of the launch channel.
- **Blocked by:** the Slack connector, which needs a browser click in the Vercel dashboard (Connect → Slack, name `shipclip`) or `npx eve add channel/slack` on a local machine.

### 2. GitHub channel with subscriptions (`agent/channels/github.ts`)

- [ ] `githubChannel` with Connect credentials and `onComment: () => null`: no bot in GitHub comments, only subscriptions.
- [ ] Enable the `pull_request` webhook event on the GitHub App and accept it on the installation. Without it `eve__subscribe` rejects the subscription; an installation that hasn't accepted the new event passes the check and still receives nothing (`channels/github/index.mdx:125`).
- [ ] `experimental.subscriptions`:
  - `events: ["pull_request.closed"]`
  - `onSubscribe` allows only our own owners (hard-coded list to start with) and returns `{ input }` with `owner` and `repo` lowercased. Input matches exactly and must be lowercase (`channels/github/index.mdx:127`).
  - `onEvent` returns `null` unless `payload.pull_request.merged`. Otherwise it returns its own short message: repo, number, title, merge SHA, URL. The default message is the raw webhook JSON cut at 8,000 characters, which can lose the title and body (`channels/github/index.mdx:140`).
- The model subscribes with `eve__subscribe({ source: "github", event: "pull_request.closed", input: { owner, repo, number }, ttlMs })`, with `ttlMs` of 14 days. A session ends after 30 idle days and its subscriptions end with it (`_parts/agent-config/runtime-limits-and-caching.md:95`).
- Only repos where the GitHub App is installed deliver events.
- **Note:** subscriptions only work on the deployed agent, not locally. The API is experimental. Don't change the eve version once real subscriptions exist, or their sessions are stranded.

### 3. Reading the PR (`agent/tools/read_pull_request.ts`)

- [ ] Our own tool: title, description, changed files, diff summary, and whether the PR is merged.
- [ ] Public repos only for the submission, through the GitHub REST API without a token (60 requests per hour).
- [ ] The agent calls it in the first turn. If the PR is already merged it skips the subscription and renders.
- Later: private repos with `ctx.getToken(connect("github/..."))`.

### 4. The clip script: the contract between skill and renderer

A fixed JSON format the agent writes and the renderer reads. The model doesn't design freely; it fills these slots:

- `format`: `landscape` (1920×1080) only for the submission
- `scenes`, each with `seconds`:
  - `title`: title, optional label such as `repo#123`
  - `points`: 1–3 short points
  - `outro`: name plus subtitle
  - `code`: a few diff lines, added and removed (if time allows)
  - `stat`: a number plus label (if time allows)
- Limits: 8–15 s in total, maximum text length per field.

The skill decides how to fill those slots: tone, which scenes in which order, what's worth showing. Colors and fonts go in `renderer/style.json`.

- [ ] Write the contract once as the zod schema in `agent/lib/clip-script.ts`, before the skill. `render_clip` and the renderer both use it.

### 5. Renderer (`agent/sandbox/workspace/renderer/`)

- [ ] Node with `@napi-rs/canvas` (Skia) and Geist fonts. Each frame is a function of time, and ffmpeg encodes to H.264 MP4. No browser, so it's light in the sandbox.
- [ ] `--stills`: single frames as PNG, about 960 px wide, so the agent can look at its own result before posting.
- [ ] Testable locally without eve: `node render.mjs clip.json out.mp4`.

### 6. Sandbox (`agent/sandbox/sandbox.ts`)

- [ ] Vercel Sandbox. `prepare` runs `sudo apt-get update && sudo apt-get install -y ffmpeg` and installs the renderer's dependencies, captured in the snapshot.
- The default image is Ubuntu with Node 26 and passwordless `sudo` (`sandbox/docker.mdx:34`), so the install is supported.
- A failing `prepare` stops the deployment (`guides/deployment/vercel.mdx:44`). Try it on a preview deployment first.
- **Open:** how long one render takes (estimate: well under 2 minutes for 15 s). First thing to test.

### 7. Render tool (`agent/tools/render_clip.ts`)

- [ ] Input is the clip script (the zod schema from piece 4).
- [ ] Writes the JSON into the sandbox, runs the renderer, returns the path and 2–3 stills.
- [ ] Stills go to the model as images: `toolOutput.content([... toolOutputPart.file(base64, { mediaType: "image/png" })])`. eve warns above 3 MiB (`tools/index.mdx:185`).
- [ ] Self-check: if text overflows in a still, the agent shortens the script and renders once more.
- [ ] Report progress with `label.delta`. Slack clears the thread status after 2 minutes without it (`channels/slack/_parts/reference/delivery-and-hitl.mdx:24`).
- If a render takes more than about a minute, it becomes a workflow tool (task).

### 8. Storage and draft in Slack (`agent/tools/publish_clip.ts`)

- [ ] Add `@vercel/blob` to `package.json`.
- [ ] Read the MP4 from the sandbox with `sandbox.readBinaryFile`, store it with `put()`, return the URL.
- [ ] Upload it into the thread with `agent/lib/slack-upload.ts`: `files.getUploadURLExternal` → POST the bytes → `files.completeUploadExternal` with `channel_id` and `thread_ts` from `ctx.channel.metadata`.
- [ ] Post the Blob URL next to the clip, so it can be shared outside Slack.

### 9. Approval and posting (`agent/tools/post_clip.ts`)

- [ ] `approval: { request: always(), prompt }` with its own prompt: "Post this clip to #launches?". In Slack that shows as **Approve / Deny** buttons.
- [ ] Small input: the clip's Blob key and a title. The approval card prints the tool input (`human-in-the-loop.md:104`).
- [ ] After approval: upload the file to the channel from `SHIPCLIP_LAUNCH_CHANNEL` with the same upload helper.
- [ ] Post each clip once: record "posted" per clip key in Blob and check before uploading. A replayed step can run the tool twice.
- Only the person who asked for the clip can approve by default (`_parts/human-in-the-loop/authorizing-responses.md:3`). A `response` policy for other approvers comes later.

### 10. Website (`src/app/`, in the style of `DESIGN.md`)

- [ ] **Landing page:** one sentence, an example clip as the hero video, three steps "how it works", a link to the repo.
- **Gallery** (latest clips from the Blob store): only if time allows.
- No sign-in, no chat. The website shows; Slack is where you use it.

### 11. Deploy button

- Only if time allows. The README lists the setup steps instead.
- Don't promise "no keys by hand" until the flow has been run on a clean account.
- **Open:** the exact `vercel.com/new/clone` parameter syntax, to be checked against an official template.

### 12. Evals (`evals/`, using eve's tool stubs)

- [ ] One case first: event "merged" → `render_clip`, then asks for approval and **never** posts without it.
- If time allows: "Clip #123 when it merges" → calls `eve__subscribe` with the right `owner`/`repo`/`number`; "closed without merge" → no clip.
- The eve channel must grant `allowToolStubs` to the eval runner; stubs are rejected by default (`evals/tool-stubs.mdx:72`).
- `eve__subscribe` throws outside a deployed agent, so stub it. Simulate the merge by sending the same string `onEvent` returns.

### 13. README and repo

- [ ] Follows the pattern of the official templates: summary, setup steps, local development, customization table (with the style skill as the main point), how it works.
- [ ] Name what is specific to eve: a Slack session woken by a GitHub webhook through a durable subscription, the sandbox snapshot, the approval step.
- [ ] State that no paid video model is used, and the cost per clip.
- [ ] MIT license, `AGENTS.md`.
- [ ] The example clip as GIF or video at the top. None of the official templates has one, so it stands out.

## Schedule

| Day             | Goal                                                                                                                                                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tue, Dec 9**  | Slack and GitHub connectors. Sandbox test: ffmpeg + canvas in `prepare`, a fixed 15 s clip, timed. Subscription round trip on our own repo, deployed, with a fixed MP4 uploaded to the thread. Then contract and renderer with `title`, `points`, `outro`. |
| **Wed, Dec 10** | `render_clip` with stills and self-check, the style skill, `publish_clip`, approval and `post_clip`. Landing page with the example clip, README. A first full demo recording in the evening as a backup.                                                   |
| **Thu, Dec 11** | Final demo video (real PR → clip → approve), make the repo public, post on X with @eve and the challenge. One eval if time allows.                                                                                                                         |

The time zone of the deadline isn't on the challenge page. Plan to submit by Thursday midday.

**Cut first, in this order:** gallery, square and portrait formats, Deploy button, `code` and `stat` scenes, the allow-list env variable, the extra evals.

## Ideas that cost little

- Two style skills, and the same PR rendered in both for ten seconds of the demo.
- Show the self-check in the demo: the agent looks at its stills and renders again.
- Deny → the agent asks what to change and renders again.

## Decisions still open

1. **Launch channel:** which Slack channel do approved clips go to?
2. **Format:** 16:9 (1920×1080) only for the submission. Suggested: yes.
3. **Who may subscribe:** keep the allow-list. Without `onSubscribe`, any session can subscribe to any repo where the app is installed, private ones included (`channels/github/index.mdx:149`).
4. **Model:** `agent/agent.ts` still says `openai/gpt-6-luna-fast`. Suggested: a Claude model with vision through the AI Gateway, because the self-check needs to see the stills.
5. **Demo repo:** which of our own repos does the demo PR live in?

## Risks

- **Two Connect setups need a browser click:** Slack and GitHub. Without them nothing runs end to end.
- **Subscriptions are experimental** and can only be tested on the deployed agent, which slows testing. The "already merged" path can be tested without waiting for a webhook.
- **Rendering in Vercel Sandbox is unverified** (ffmpeg install, duration). Fallback: eve's Docker sandbox, or rendering in the function without a sandbox.
- **Quality of the clips** decides the entry. The style skill plus fixed scene templates keep it under control.
- **Commits by an author outside the Vercel team are blocked by Vercel** until they're on GitHub. Pushing first, then deploying works; the cleaner fix is adding the GitHub account to the Vercel team.
- **Not checked in the review:** the eve registry (`eve registry search`), because the review machine had Node 22 and the CLI needs Node 24 or newer.

## Challenge facts

- eve Builder Challenge (https://eve.dev/challenge): judged on technical complexity, usefulness and creativity; a YouTube demo gets reviewed first.
- Public repository required, post on X tagging @eve and mentioning the Builder Challenge.
- Deadline December 11, 2026.
