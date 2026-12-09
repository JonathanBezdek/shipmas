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

The code uses `slack/shipmas`.

1. Check which workspace the person actually uses (the `T…` ID in `app.slack.com/client/T…` in their browser); people often have two with the same name. If the connector ends up installed in more than one, set `SHIPMAS_SLACK_WORKSPACE` to that ID.
2. `vercel connect create slack --name shipmas --triggers --trigger-path /eve/v1/slack`, then install the app in the workspace when asked.
3. Make sure the bot has `files:write`, `chat:write`, `app_mentions:read` and `channels:history` (the managed Slack app includes them). After adding a scope, reinstall the app.
4. **Person:** create the launch channel (for example `#launches`) and run `/invite @shipmas` in it, and in every channel where they'll mention it. The bot can't create channels.
5. Find the channel's ID (it starts with `C`): `conversations.list` with the connector's bot token, or the channel's "About" panel in Slack.
6. Set on the project, for Production and Preview: `SHIPMAS_LAUNCH_CHANNEL` (the ID) and `SHIPMAS_LAUNCH_CHANNEL_NAME` (for example `#launches`). Redeploy.

Without `SHIPMAS_LAUNCH_CHANNEL`, approving a clip answers "would post … to #launches" and posts nothing. That is the safe default while testing.

**Check:** `auth.test` with the bot token answers `ok: true`, and the launch channel appears in `conversations.list` with `is_member: true`.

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

| Symptom                                   | Likely cause                                                                                        | Fix                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Mentioning @shipmas does nothing          | The Slack trigger points at a deployment without the Slack channel, or the bot isn't in the channel | Check the connector's trigger destination and `/invite @shipmas` |
| "GitHub 404 … The repo may be private"    | The App isn't installed on that repo, or the owner isn't in `SHIPMAS_ALLOWED_OWNERS`                | Install the App there; set the env var; redeploy                 |
| `eve__subscribe` rejects the subscription | The App lacks the `pull_request` event, or the installation hasn't accepted new permissions         | Tick the event; accept the permissions on the installation page  |
| The clip never arrives after a merge      | The PR was merged before the subscription, or the trigger goes to another deployment                | Ask again: an already merged PR renders immediately              |
| "would post … to #launches"               | `SHIPMAS_LAUNCH_CHANNEL` isn't set                                                                  | Set it and redeploy                                              |
| Deploy fails in `prepare`                 | ffmpeg or Chromium didn't install in the sandbox                                                    | Read the build log; the snapshot builds on every deploy          |
