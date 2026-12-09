// The three-step Slack file upload: files.getUploadURLExternal, POST the bytes, files.completeUploadExternal.
// Untested until the Slack connector exists (see PLAN.md, "Building without Slack").
import { callSlackApi } from "eve/channels/slack";

export type SlackTarget = {
  channelId: string;
  threadTs?: string;
  teamId?: string;
};

/** The bot token: SLACK_BOT_TOKEN when set, otherwise the Connect connector `slack/shipclip`. */
export async function slackBotToken() {
  if (process.env.SLACK_BOT_TOKEN) return process.env.SLACK_BOT_TOKEN;
  const { connectSlackCredentials } = await import("@vercel/connect/eve");
  return connectSlackCredentials("slack/shipclip").botToken;
}

export async function uploadToSlack(
  target: SlackTarget,
  file: {
    bytes: Uint8Array;
    filename: string;
    title: string;
    comment?: string;
  },
): Promise<{ fileId: string }> {
  const botToken = await slackBotToken();
  const call = async (operation: string, body: Record<string, unknown>) => {
    const res = await callSlackApi({
      botToken,
      context: target.teamId ? { teamId: target.teamId } : undefined,
      operation,
      body,
    });
    if (!res.ok)
      throw new Error(`Slack ${operation} failed: ${String(res.error)}`);
    return res as Record<string, unknown>;
  };

  const start = await call("files.getUploadURLExternal", {
    filename: file.filename,
    length: file.bytes.byteLength,
  });
  const uploadUrl = String(start.upload_url);
  const fileId = String(start.file_id);

  const put = await fetch(uploadUrl, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: new Blob([new Uint8Array(file.bytes)]),
  });
  if (!put.ok) throw new Error(`Slack upload POST failed: HTTP ${put.status}`);

  await call("files.completeUploadExternal", {
    files: JSON.stringify([{ id: fileId, title: file.title }]),
    channel_id: target.channelId,
    ...(target.threadTs ? { thread_ts: target.threadTs } : {}),
    ...(file.comment ? { initial_comment: file.comment } : {}),
  });
  return { fileId };
}

/** The Slack thread of the current session, or null when the session didn't come from Slack. */
export function slackThreadOf(
  channel: { kind: string; metadata?: unknown } | undefined,
): SlackTarget | null {
  if (channel?.kind !== "slack") return null;
  const m = (channel.metadata ?? {}) as Record<string, unknown>;
  const channelId = typeof m.channelId === "string" ? m.channelId : undefined;
  if (!channelId) return null;
  return {
    channelId,
    threadTs: typeof m.threadTs === "string" ? m.threadTs : undefined,
    teamId: typeof m.teamId === "string" ? m.teamId : undefined,
  };
}
