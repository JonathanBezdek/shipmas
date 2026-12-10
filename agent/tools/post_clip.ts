import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import {
  blobPosted,
  blobVideo,
  CLIP_ID,
  LAUNCH_CHANNEL_NAME,
} from "../lib/clips";
import {
  REACTIONS,
  reactInSlack,
  slackThreadOf,
  uploadToSlack,
} from "../lib/slack-upload";

export default defineTool({
  description: `Post a published clip to the launch channel (${LAUNCH_CHANNEL_NAME}). Always needs the person's approval; ask for it by calling this tool after publish_clip, never before. Each clip is posted at most once.`,
  // Small input: the approval card prints it.
  inputSchema: z.object({
    clipId: z.string().regex(CLIP_ID),
    title: z.string().min(1).max(120),
  }),
  approval: {
    request: always(),
    prompt: () => `Post this clip to ${LAUNCH_CHANNEL_NAME}?`,
  },
  label: { start: () => `Post to ${LAUNCH_CHANNEL_NAME}` },
  async execute({ clipId, title }, ctx) {
    const { head, put } = await import("@vercel/blob");
    const found = async (path: string) =>
      head(path).then(
        (b) => b,
        () => null,
      );
    const video = await found(blobVideo(clipId));
    if (!video)
      throw new Error(
        `Clip ${clipId} is not published yet. Call publish_clip first.`,
      );

    // A replayed step can run the tool twice: record "posted" per clip and check it first.
    const posted = await found(blobPosted(clipId));
    if (posted) return { status: "already posted", clipId, url: video.url };

    const channelId = process.env.SHIPMAS_LAUNCH_CHANNEL;
    if (!channelId) {
      return {
        status: "would post",
        message: `would post ${video.url} to ${LAUNCH_CHANNEL_NAME}`,
        reason: "SHIPMAS_LAUNCH_CHANNEL is not set",
        clipId,
        url: video.url,
      };
    }

    const bytes = new Uint8Array(await (await fetch(video.url)).arrayBuffer());
    await uploadToSlack(
      { channelId },
      { bytes, filename: `${clipId}.mp4`, title, comment: title },
    );
    await put(
      blobPosted(clipId),
      JSON.stringify({ channelId, at: new Date().toISOString() }),
      {
        access: "public",
        contentType: "application/json",
        allowOverwrite: true,
      },
    );
    // 🎁 on the message that asked for the clip (the thread's first message).
    const thread = slackThreadOf(ctx.channel);
    if (thread?.threadTs) {
      await reactInSlack(
        {
          channelId: thread.channelId,
          ts: thread.threadTs,
          teamId: thread.teamId,
        },
        REACTIONS.posted,
      );
    }
    return {
      status: "posted",
      clipId,
      url: video.url,
      channel: LAUNCH_CHANNEL_NAME,
    };
  },
});
