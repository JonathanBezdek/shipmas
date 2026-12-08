# shipclip: plan to submission (December 11)

Status: plan only, nothing below is built yet unless checked. Based on the eve 1.10 docs (`node_modules/eve/docs`); points marked **Open** still need checking.

## Goal

In Slack you say which PR to watch. Once it's merged, shipclip renders a short launch clip in your style and posts it in the thread. After your approval it goes to `#launches`.

## How someone uses it (also the demo)

1. **Deploy button** → a Vercel project with the Slack app, the GitHub app and the Blob store, all through Vercel Connect, so no keys by hand.
2. Invite the bot to a channel, install the GitHub app on the repo.
3. `@shipclip clip vercel/next.js#123 when it merges`. shipclip confirms that it's watching.
4. PR merged → about a minute later the clip plays in the thread, with **Approve / Deny**.
5. Approve → the clip appears in `#launches`.
6. Make it your own: edit the **style skill**.

## Architecture

```
agent/
├── agent.ts                 model: Claude via AI Gateway
├── instructions.md          the flow: watch → read → script → render → check → ask → post
├── channels/
│   ├── eve.ts               exists (HTTP, eve's terminal UI)
│   ├── slack.ts             slackChannel + slackVideoRenderer (inline player)
│   └── github.ts            githubChannel, subscriptions only
├── tools/
│   ├── render_clip.ts       clip script (JSON) → MP4 in the sandbox
│   └── post_clip.ts         approval: always() → upload to #launches
├── extensions/
│   └── video.ts             @eve/video, publish only: Blob + Slack upload
├── skills/
│   └── clip-style/SKILL.md  the style skill (look, pace, text rules)
└── sandbox/
    ├── sandbox.ts           Vercel Sandbox, prepare: ffmpeg + renderer deps
    └── workspace/renderer/  the renderer, copied into every sandbox
src/app/                     website: landing page, gallery, Deploy button
```

## Pieces

### 1. Slack channel (`agent/channels/slack.ts`)

- [ ] Credentials through Connect: `connectSlackCredentials("slack/shipclip")`.
- [ ] `renderers: [slackVideoRenderer()]`, so clips play inline in the thread.
- **Blocked by:** the Slack connector, which needs a browser click in the Vercel dashboard (Connect → Slack, name `shipclip`) or `npx eve add channel/slack` on a local machine.

### 2. GitHub channel with subscriptions (`agent/channels/github.ts`)

- [ ] `githubChannel` with Connect credentials and `onComment: () => null`: no bot in GitHub comments, only subscriptions.
- [ ] `experimental.subscriptions`:
  - `events: ["pull_request.closed"]`
  - `onSubscribe` allows only repos from an allow-list (env `SHIPCLIP_ALLOWED_OWNERS`)
  - `onEvent` passes the event on only if the PR was really **merged** (`payload.pull_request.merged`), otherwise `null`
- The model subscribes on its own with `eve__subscribe({ source: "github", event: "pull_request.closed", input: { owner, repo, number }, ttlMs })`, for example for 30 days.
- **Note:** subscriptions only work on the deployed agent, not locally. The API is experimental.

### 3. Reading the PR

- [ ] Title, description, changed files, diff summary.
- Either eve's `extension/github-tools` (read-only, through Connect) or our own small `read_pull_request` tool. **Open:** check `github-tools` first.

### 4. The clip script: the contract between skill and renderer

A fixed JSON format the agent writes and the renderer reads. The model doesn't design freely; it fills these slots:

- `format`: `landscape` (1920×1080) | `square` | `portrait`
- `scenes`, each with `seconds`:
  - `title`: title, optional label such as `repo#123`
  - `points`: 1–3 short points
  - `code`: a few diff lines, added and removed
  - `stat`: a number plus label
  - `outro`: name plus subtitle
- Limits: 8–15 s in total, maximum text length per field.

The skill decides how to fill those slots: tone, which scenes in which order, what's worth showing. Colors and fonts go in `renderer/style.json`.

- [ ] Agree on this contract before the skill is written.

### 5. Renderer (`agent/sandbox/workspace/renderer/`)

- [ ] Node with `@napi-rs/canvas` (Skia) and Geist fonts. Each frame is a function of time, and ffmpeg encodes to H.264 MP4. No browser, so it's light in the sandbox.
- [ ] `--stills`: single frames as PNG, so the agent can look at its own result before posting.
- [ ] Testable locally without eve: `node render.mjs clip.json out.mp4`.

### 6. Sandbox (`agent/sandbox/sandbox.ts`)

- [ ] Vercel Sandbox. `prepare` installs ffmpeg (`sudo apt-get install -y ffmpeg`) and the renderer's dependencies, captured in the snapshot.
- **Open:** whether this installs cleanly in eve's default image and how long one render takes (estimate: well under 2 minutes for 15 s). First thing to test.

### 7. Render tool (`agent/tools/render_clip.ts`)

- [ ] Input is the clip script (zod schema with the limits above).
- [ ] Writes the JSON into the sandbox, runs the renderer, returns the path and 2–3 stills.
- If rendering takes too long for a normal tool step, it becomes a workflow tool (task).

### 8. Storage and draft in Slack (`agent/extensions/video.ts`)

- [ ] Use only `video__publish` from `@eve/video`: it stores the MP4 in **Vercel Blob** and uploads it inline into the thread.
- [ ] Switch off the AI video tools (`generate`, `keyframe`, `models`) with `disableTool()`. We render ourselves, so no paid video models are used.

### 9. Approval and posting (`agent/tools/post_clip.ts`)

- [ ] `approval: always()` with its own prompt: "Post this clip to #launches?". In Slack that shows as buttons.
- [ ] After approval: upload the file to the channel from `SHIPCLIP_LAUNCH_CHANNEL` (`callSlackApi`: `files.getUploadURLExternal` → upload → `files.completeUploadExternal`).

### 10. Website (`src/app/`, in the style of `DESIGN.md`)

- [ ] **Landing page:** one sentence, an example clip as the hero video, the Deploy button, three steps "how it works".
- [ ] **Gallery:** the latest clips from the Blob store.
- No sign-in, no chat. The website shows; Slack is where you use it.

### 11. Deploy button

- [ ] `vercel.com/new/clone` with the repo, plus Connect for Slack (trigger path `/eve/v1/slack`), GitHub and a Blob store, as the official templates do.
- **Open:** check the exact parameter syntax against an official template.

### 12. Evals (`evals/`, using eve's tool stubs)

- [ ] "Clip #123 when it merges" → calls `eve__subscribe` with the right `owner`/`repo`/`number`.
- [ ] Event "merged" → `render_clip` with a valid script within the limits, then asks for approval and **never** posts without it.
- [ ] Event "closed without merge" → no clip.

### 13. README and repo

- [ ] Follows the pattern of the official templates: summary, Deploy button, three steps after deploying, local development, customization table (with the style skill as the main point), how it works.
- [ ] MIT license, `AGENTS.md`.
- [ ] The example clip as GIF or video at the top. None of the official templates has one, so it stands out.

## Schedule

| Day             | Goal                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Mon, Dec 8**  | Slack connector. The GitHub channel with subscriptions, deployed. Flow end to end with a **placeholder clip** (a fixed MP4). |
| **Tue, Dec 9**  | Fix the contract. Renderer local and in the sandbox, render tool, stills for self-checking. The style skill goes in.         |
| **Wed, Dec 10** | Publish to Blob and Slack, approval, posting to `#launches`. Website with example clip and gallery, Deploy button, README.   |
| **Thu, Dec 11** | Evals, record the demo video (real PR → clip → approve), make the repo public, post on X with @eve and the challenge.        |

The time zone of the deadline isn't on the challenge page. Plan to submit by Thursday midday.

## Decisions still open

1. **Launch channel:** which Slack channel do approved clips go to?
2. **Format:** 16:9 (1920×1080) as the default, because it works on X and YouTube. Square or 9:16 as well?
3. **Who may subscribe:** only repos from our own GitHub account or organization (the allow-list), or any repo where the GitHub app is installed?
4. **Model:** a Claude model through the AI Gateway, billed through the team?
5. **Contract first:** write the clip script format as a short spec before the skill?

## Risks

- **Two Connect setups need a browser click:** Slack and GitHub. Without them nothing runs end to end.
- **Subscriptions are experimental** and can only be tested on the deployed agent, which slows testing.
- **Rendering in Vercel Sandbox is unverified** (ffmpeg install, duration). Fallback: eve's Docker sandbox, or rendering in the function without a sandbox.
- **Quality of the clips** decides the entry. The style skill plus fixed scene templates keep it under control.
- **Commits by an author outside the Vercel team are blocked by Vercel** until they're on GitHub. Pushing first, then deploying works; the cleaner fix is adding the GitHub account to the Vercel team.

## Challenge facts

- eve Builder Challenge (https://eve.dev/challenge): judged on technical complexity, usefulness and creativity; a YouTube demo gets reviewed first.
- Public repository required, post on X tagging @eve and mentioning the Builder Challenge.
- Deadline December 11, 2026.
