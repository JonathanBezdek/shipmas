# Steps Jonathan has to do himself

Everything here needs a click in a dashboard, a decision, or an account that the build session can't use. The list is in the order to do it. Each step says what it unblocks.

Vercel project: `shipclip` in the team "jonathan-bezdeks-projects". Branch with the work: `claude/project-thread-r07fnd`.

## 1. Answer the pending approval (2 minutes)

A test session on the preview deployment rendered a clip of `sindresorhus/slugify#73` and is waiting at "Post this clip to #launches?".

- Session: `wrun_41M9C43AD30GQ93G402SJ2NVJ8` on `shipclip-459o2bzb9-jonathan-bezdeks-projects.vercel.app`.
- Clip: https://4gmwxupcf4abqftr.public.blob.vercel-storage.com/clips/slugify-73/clip.mp4
- Approve it from the eve terminal UI (`npx eve` against that deployment) or with the HTTP API. Without Slack it must answer "would post … to #launches" and post nothing.
- Unblocks: checking the "would post" branch of `post_clip`. The build session was not allowed to approve its own agent's approval.

## 2. Create the GitHub connector (5 minutes)

1. Vercel dashboard → the `shipclip` project → **Connect** → **GitHub** → create a connector named exactly `shipclip` (the code uses `github/shipclip`).
2. In the GitHub App it creates, under **Permissions & events**: give **Pull requests: Read-only** and tick the **Pull request** webhook event. Save.
3. Install the App on the demo repo (one we own, see decision 2 below). If it was installed before step 2, accept the new permissions on the installation page (GitHub shows a banner).
4. Redeploy the preview (push any commit, or "Redeploy" in the dashboard), so the build picks up the connector.

Unblocks: `eve__subscribe` on the deployed agent, the merge wake-up, and reading private PRs in our own repos.

## 3. Create the Slack connector (10 minutes), then tell the build session

1. Vercel dashboard → `shipclip` → **Connect** → **Slack** → connector named `shipclip`.
2. In the Slack app: add the bot scope `files:write` (also `chat:write`, `app_mentions:read`, `channels:history` if the connector didn't add them) and reinstall the app to the workspace.
3. Invite the bot to the channel you'll talk to it in, and to the launch channel.
4. Set these env vars on the Vercel project (Production and Preview):
   - `SHIPCLIP_LAUNCH_CHANNEL` = the launch channel's ID (starts with `C`, from the channel's "About" panel).
   - `SHIPCLIP_LAUNCH_CHANNEL_NAME` = its name, for example `#launches` (only used in messages).
   - `SHIPCLIP_SLACK_CONNECTED` = `1`.
5. Tell the build session "the Slack connector exists". It then adds `agent/channels/slack.ts` and tests the upload, the Approve / Deny buttons and the post to the launch channel. None of that has run yet.

## 4. Decisions

1. **Launch channel:** which Slack channel do approved clips go to? (`#launches` is the placeholder.)
2. **Demo repo:** which of our repos gets the demo PR? The GitHub App must be installed on it. It must be owned by `jonathanbezdek`, or add the owner to `SHIPCLIP_ALLOWED_OWNERS` (comma-separated, lowercase).
3. **Submission:** the challenge needs a public repo; this one stays private because the renderer comes from `secani`. Either that changes, or the engine is replaced before submitting.
4. **Model:** set to `anthropic/claude-sonnet-5.5` through AI Gateway. Change it in `agent/agent.ts` if you prefer another.

## 5. Clean up when testing is done

- **Revoke the protection-bypass secret** created for testing: Vercel → `shipclip` → Settings → Deployment Protection → Protection Bypass for Automation → delete the secret with the note "shipclip agent testing from Claude".
- Test clips sit in the Blob store `shipclip-clips` under `clips/`. Delete them there if you don't want them public. The store is public, so anyone with a clip URL can watch it.

## 6. Before the submission (Dec 11)

- Merge the branch, or open a PR and ask the build session to (no PR was opened, as asked).
- Record the demo: `@shipclip clip <owner>/<repo>#N when it merges` in Slack → merge → clip in the thread → Approve → clip in the launch channel. Upload to YouTube.
- Post on X tagging @eve and mentioning the Builder Challenge.
- Check the cost line in the README against the first real invoice if you want an exact number.
