---
name: shipmas-setup
description: Set up your own shipmas (launch clips from merged PRs, in Slack) on Vercel, check that it works, and use it. Use when someone wants to deploy shipmas, connect its GitHub or Slack, fix a setup that doesn't answer, or asks how to make a clip.
---

# Set up and use shipmas

shipmas is an eve agent on Vercel. You mention it in Slack with a pull request; when the PR merges it renders an 8 to 15 second launch clip in a Vercel Sandbox, posts it in your thread, and after you approve it posts it to your launch channel. This skill takes a person from a fresh copy of the repo to their first posted clip.

Work through the steps in order. Do every step you can yourself (CLI, API, files). Steps that need the person's browser are marked **Person**: give them the exact link and what to click, then check the result yourself before moving on. Never guess whether a step worked; each step ends with a check.

## What you need

- A Vercel team (Pro or Hobby) and the Vercel CLI 64 or newer, signed in (`vercel whoami`).
- A GitHub account that owns the repos to watch.
- A Slack workspace where the person may install apps.
- Node 24 or newer.

## 1. Deploy the project

1. Put the code in the person's own GitHub repo, keep it private unless they decide otherwise, and import it in Vercel (or `vercel link` and `vercel deploy`).
2. Add a public Blob store: `vercel blob create-store shipmas-clips` (or Storage → Blob in the dashboard) and connect it to the project. This sets `BLOB_READ_WRITE_TOKEN`.
3. Pull a development token for local checks: `vercel env pull .env.local`. It expires after a while; pull again when Connect calls fail with "No authentication found".

**Check:** the first deploy's build log ends with the sandbox `prepare` step (ffmpeg and Chromium install and a Chromium launch check). If `prepare` fails, the deploy fails; read its log before going on.

## 2. Connect GitHub

The code uses the connector UID `github/shipmas`, so the connector's name must be `shipmas`.

1. Create it with triggers to production: `vercel connect create github --name shipmas --triggers --trigger-path /eve/v1/github`. This creates a GitHub App and may open a browser.
2. **Person:** in the GitHub App's settings (Permissions & events), set **Pull requests: Read-only** and tick the **Pull request** webhook event. Save.
3. **Person:** install the App on the repos to watch: `https://github.com/apps/<app-slug>/installations/new` (the slug is in `vercel connect list --all-projects` or the connector page). "Only select repositories" is fine.
4. Attach it to the project in every environment if `create` didn't: `vercel connect attach github/shipmas`.
5. Set `SHIPMAS_ALLOWED_OWNERS` to the GitHub owners whose repos may be watched, lowercase and comma-separated. The default is the original author's account, so a new owner must set it.

**Check:** with `.env.local` loaded, a short script with `getToken("github/shipmas", { subject: { type: "app" } })` from `@vercel/connect` returns a `ghs_` token, and `GET https://api.github.com/installation/repositories` with it lists the repos. `ConnectorInstallationRequiredError` means the App isn't installed yet (step 3); Connect sees the installation a minute or so after GitHub does.

## 3. Connect Slack

The code uses `slack/shipmas`, so the connector's name must be `shipmas`.

Connect creates a Slack app inside the workspace the browser is signed in to, and that app can't be installed anywhere else. Get the workspace right first; if it's wrong, the only fix is to delete the connector and create it again.

1. **Person:** open the workspace with the launch channel in the browser and sign out of any other workspace. Note the `T…` in `app.slack.com/client/T…`: that's the workspace ID. Two workspaces can share a name, so compare IDs.
2. **Person:** Vercel → Connect → Create Connector → Slack. Name `shipmas`, project `shipmas`, triggers on with path `/eve/v1/slack`. Click Allow in Slack. (The CLI, `vercel connect create slack --name shipmas --triggers --trigger-path /eve/v1/slack`, also works where it can open a browser.)
3. **Check:** `GET https://api.vercel.com/v1/connect/connectors/<scl_id>` shows `data.slackTeam.id` equal to that `T…`, and `triggerDestinations` lists the project with path `/eve/v1/slack`. Creating the connector in the dashboard can leave `triggerDestinations` empty even with triggers on; then mentions never arrive. Fix it with `vercel connect attach slack/shipmas --project shipmas --triggers --trigger-path /eve/v1/slack --yes`.
4. **Person:** create the launch channel (for example `#launches`) and run `/invite @shipmas` there and in every channel where they'll mention it. The bot can't join or create channels.
5. Set `SHIPMAS_LAUNCH_CHANNEL` (the channel ID, `C…`, from the channel's "About" panel or `conversations.list`) and `SHIPMAS_LAUNCH_CHANNEL_NAME` (`#launches`) for Production and Preview, then redeploy.

Without `SHIPMAS_LAUNCH_CHANNEL`, approving a clip answers "would post … to #launches" and posts nothing. That's the safe default while testing.

**Bot token for checks:** app tokens are only issued to the project, not to `vercel connect token`. After `vercel env pull .env.local`, run with `node --env-file=.env.local`:

```js
import { connectSlackCredentials } from "@vercel/connect/eve";
const c = connectSlackCredentials("slack/shipmas");
const token =
  typeof c.botToken === "function" ? await c.botToken() : await c.botToken;
```

**Check:** `auth.test` with it answers `ok: true` with the right `team_id`, and the launch channel shows `is_member: true` in `conversations.list`.

## 4. Where events go

Connect forwards Slack and GitHub events to the deployment its trigger points at: production unless `--git-branch` was given. So the code that handles them must be deployed there. To test a branch first, create a second pair of connectors for preview (see the eve Slack reference, "Test a preview branch") instead of moving the production ones.

## 5. Make a clip

In Slack, in a channel the bot is in:

```
@shipmas clip owner/repo#123 when it merges
```

- An open PR: shipmas reads it, says it's watching, and wakes up when the PR merges (subscription for 14 days).
- An already merged PR: it renders right away.
- A PR closed without merging: no clip.

When the clip is ready it plays in the thread with its Blob URL and an **Approve / Deny** card for "Post this clip to #launches?". Only the person who asked can approve. Deny, and say what to change; it renders again.

From the terminal instead of Slack: `npx eve` against the deployment, or `POST /eve/v1/session` with a Vercel OIDC token. The eve channel shows the same approval.

## 6. The daily recap

Every morning at 8:00 (Europe/Berlin; set `SHIPMAS_RECAP_TIMEZONE` before deploying to change it) a schedule makes one clip of every PR merged since the last recap, in every repo the GitHub App is installed on and whose owner is in `SHIPMAS_ALLOWED_OWNERS`, and posts it to the launch channel with a list of the PRs. It posts without approval. If nothing merged, it posts nothing. The time is the cron in `agent/schedules/daily-recap.ts`.

- Run it now instead of waiting: `vercel schedules invoke eve.<project>.daily-recap` (the name `vercel schedules ls` shows; here `eve.shipmas.daily-recap`). Its history: `vercel schedules executions list eve.shipmas.daily-recap`.
- It needs `SHIPMAS_LAUNCH_CHANNEL`; without it, it renders and stops at "would post".
- Schedules only run on production deployments.

## 7. Make it your own

- The way clips are written (arc, scene choice, copy rules, the frame checklist): `agent/skills/clip-style/`.
- Colours and fonts: `agent/sandbox/workspace/renderer/skins.json`.
- A logo on the end card: add `logos/<name>-dark.svg` and `-light.svg` next to the renderer and allow the name in `endScene.logo` in `agent/lib/clip-script.ts`.
- The model: `agent/agent.ts`. It needs vision, because the agent checks stills of its own render.

## When something doesn't answer

| Symptom                                                                        | Likely cause                                                                                        | Fix                                                                                      |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| shipmas isn't in Slack's "Add apps", or `invalid_team_for_non_distributed_app` | The Slack app was created in another workspace                                                      | Delete the connector and create it again while signed in to the right workspace (step 3) |
| Mentioning @shipmas does nothing                                               | The Slack trigger points at a deployment without the Slack channel, or the bot isn't in the channel | Check the connector's trigger destination and `/invite @shipmas`                         |
| "GitHub 404 … The repo may be private"                                         | The App isn't installed on that repo, or the owner isn't in `SHIPMAS_ALLOWED_OWNERS`                | Install the App there; set the env var; redeploy                                         |
| `eve__subscribe` rejects the subscription                                      | The App lacks the `pull_request` event, or the installation hasn't accepted new permissions         | Tick the event; accept the permissions on the installation page                          |
| The clip never arrives after a merge                                           | The PR was merged before the subscription, or the trigger goes to another deployment                | Ask again: an already merged PR renders immediately                                      |
| "would post … to #launches"                                                    | `SHIPMAS_LAUNCH_CHANNEL` isn't set                                                                  | Set it and redeploy                                                                      |
| Deploy fails in `prepare`                                                      | ffmpeg or Chromium didn't install in the sandbox                                                    | Read the build log; the snapshot builds on every deploy                                  |
