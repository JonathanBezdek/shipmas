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

Connect's Slack connector is a **managed Slack app**: Vercel creates the app inside the workspace the person's browser is signed in to, and that app is not distributed. It can only ever be installed in that one workspace. If it lands in the wrong one, Slack later refuses any other workspace with `invalid_team_for_non_distributed_app`, and the person can't change that (the app isn't theirs on api.slack.com, so its Distribute page is a 404). The only fix is to delete the connector and create it again. So get the workspace right first.

1. **Find the right workspace.** Ask the person to open the workspace with their launch channel in the browser and send the URL: the `T…` in `app.slack.com/client/T…` is its ID. People often have two workspaces with the same name (here both were called "Secani": `secani.slack.com` and `secanispace.slack.com`), so compare IDs, never names.
2. **Person: sign the browser in to that workspace only.** Sign out of the other workspaces at `<domain>.slack.com` first, or use a browser profile with only the right one. Slack picks the signed-in workspace; its workspace switcher on the OAuth page is easy to miss.
3. **Person: create the connector in the dashboard.** Vercel → Connect → Create Connector → Slack, with these settings:
   - Name `shipmas`
   - Project `shipmas`
   - Triggers on, path `/eve/v1/slack`

   Then click Allow in Slack and check the top right shows the right workspace. The CLI (`vercel connect create slack --name shipmas --triggers --trigger-path /eve/v1/slack`) only works where it can open a browser and keep polling. In a headless or cloud session it fails with `spawn xdg-open ENOENT` or "Setup request expired", so send the person to the dashboard instead.

4. **Check the workspace before anything else:** `GET https://api.vercel.com/v1/connect/connectors/<scl_id>?teamId=<team>` must show `data.slackTeam.id` and `defaultInstallationId` equal to the `T…` from step 1. Also check `triggers.enabled: true`, and that `GET …/connectors/<scl_id>/projects` lists the project in production, preview and development. `vercel connect list --all-projects` gives the `scl_` ID.
5. **Person: invite the bot.** Create the launch channel (for example `#launches`) and run `/invite @shipmas` in it, and in every channel where they'll mention it. The bot has no `channels:join` and can't create channels, so you can't do this for them. In Slack's "Add apps" search the app only shows up in the workspace it was created in.
6. **Find the channel's ID** (it starts with `C`): `conversations.list?types=public_channel` with the bot token (see below), or the channel's "About" panel in Slack.
7. **Set the channel on the project**, for Production and Preview: `SHIPMAS_LAUNCH_CHANNEL` (the ID) and `SHIPMAS_LAUNCH_CHANNEL_NAME` (for example `#launches`). Then redeploy production so they take effect (`vercel redeploy <production-domain> --target production`).

Without `SHIPMAS_LAUNCH_CHANNEL`, approving a clip answers "would post … to #launches" and posts nothing. That is the safe default while testing.

Only one workspace per connector is the normal case. If a connector does have several installations, `SHIPMAS_SLACK_WORKSPACE` (the `T…` ID) picks one; without it Connect uses `defaultInstallationId`.

**Getting the bot token for checks.** `vercel connect token slack/shipmas --subject app` answers "Token subject is not accessible to this requester": app tokens are only issued to the project. Pull `.env.local` (`vercel env pull`), then run a small script from the repo root with `node --env-file=.env.local`:

```js
import { connectSlackCredentials } from "@vercel/connect/eve";
const c = connectSlackCredentials("slack/shipmas");
const token =
  typeof c.botToken === "function" ? await c.botToken() : await c.botToken;
// call https://slack.com/api/auth.test and conversations.list with `authorization: Bearer ${token}`
```

**Check:** `auth.test` answers `ok: true` with `team_id` equal to the workspace from step 1, and the launch channel appears in `conversations.list` with `is_member: true`.

**Don't touch other Slack connectors.** A Vercel team can have Slack connectors for other apps (here `slack/secani`). When cleaning up a wrong `slack/shipmas`, delete only that one: `vercel connect delete <scl_id> --disconnect-all`, after the person agrees.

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

## 6. Make it your own

- The way clips are written (arc, scene choice, copy rules, the frame checklist): `agent/skills/clip-style/`.
- Colours and fonts: `agent/sandbox/workspace/renderer/skins.json`.
- A logo on the end card: add `logos/<name>-dark.svg` and `-light.svg` next to the renderer and allow the name in `endScene.logo` in `agent/lib/clip-script.ts`.
- The model: `agent/agent.ts`. It needs vision, because the agent checks stills of its own render.

## When something doesn't answer

| Symptom                                                                        | Likely cause                                                                                        | Fix                                                                                                                                                                                     |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shipmas doesn't appear in Slack's "Add apps"                                   | The managed app was created in another workspace, often one with the same name                      | Compare `data.slackTeam.id` on the connector with the `T…` in the person's Slack URL. If they differ, delete and recreate the connector while signed in to the right workspace (step 3) |
| `invalid_team_for_non_distributed_app`                                         | Installing the managed app into a second workspace                                                  | Same: recreate the connector in the right workspace. It can't be distributed                                                                                                            |
| Slack's OAuth page asks to sign in to the wrong workspace                      | The browser is signed in to the other workspace                                                     | Sign out of it, or use a browser profile with only the right workspace                                                                                                                  |
| `vercel connect create slack` fails with `xdg-open` or "Setup request expired" | No browser in this session                                                                          | Have the person create the connector in the dashboard                                                                                                                                   |
| Mentioning @shipmas does nothing                                               | The Slack trigger points at a deployment without the Slack channel, or the bot isn't in the channel | Check the connector's trigger destination and `/invite @shipmas`                                                                                                                        |
| "GitHub 404 … The repo may be private"                                         | The App isn't installed on that repo, or the owner isn't in `SHIPMAS_ALLOWED_OWNERS`                | Install the App there; set the env var; redeploy                                                                                                                                        |
| `eve__subscribe` rejects the subscription                                      | The App lacks the `pull_request` event, or the installation hasn't accepted new permissions         | Tick the event; accept the permissions on the installation page                                                                                                                         |
| The clip never arrives after a merge                                           | The PR was merged before the subscription, or the trigger goes to another deployment                | Ask again: an already merged PR renders immediately                                                                                                                                     |
| "would post … to #launches"                                                    | `SHIPMAS_LAUNCH_CHANNEL` isn't set                                                                  | Set it and redeploy                                                                                                                                                                     |
| Deploy fails in `prepare`                                                      | ffmpeg or Chromium didn't install in the sandbox                                                    | Read the build log; the snapshot builds on every deploy                                                                                                                                 |
