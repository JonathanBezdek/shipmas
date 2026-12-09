import { defineTool } from "eve/tools";
import { isScheduleAuth } from "eve/schedules";
import { z } from "zod";
import { blobPosted, blobVideo, LAUNCH_CHANNEL_NAME } from "../lib/clips";
import { recordRecap } from "../lib/recap";
import { uploadToSlack } from "../lib/slack-upload";

export default defineTool({
  description: `Post the daily recap clip to ${LAUNCH_CHANNEL_NAME} with a short list of the merged pull requests. Only the morning schedule may call it, after publish_clip; it needs no approval because the team asked for the recap to post on its own. Each day's recap is posted at most once.`,
  inputSchema: z.object({
    clipId: z.string().regex(/^recap-\d{4}-\d{2}-\d{2}$/),
    title: z
      .string()
      .min(1)
      .max(120)
      .describe('e.g. "Shipped yesterday: 4 pull requests"'),
    until: z
      .string()
      .datetime()
      .describe(
        "The `until` that list_merged_pulls returned; the next recap starts there",
      ),
    pulls: z
      .array(
        z.object({
          pr: z.string().min(3),
          title: z.string().min(1),
          url: z.string().url(),
        }),
      )
      .min(1)
      .max(200)
      .describe(
        "Every merged pull request in the window, from list_merged_pulls",
      ),
  }),
  label: { start: () => `Post the recap to ${LAUNCH_CHANNEL_NAME}` },
  async execute({ clipId, title, until, pulls }, ctx) {
    if (!isScheduleAuth(ctx.session.auth.current)) {
      throw new Error(
        "post_recap is only for the morning schedule. For a single PR use post_clip, which asks for approval.",
      );
    }
    const { head, put } = await import("@vercel/blob");
    const found = (path: string) => head(path).catch(() => null);
    const video = await found(blobVideo(clipId));
    if (!video)
      throw new Error(
        `Clip ${clipId} is not published yet. Call publish_clip first.`,
      );
    if (await found(blobPosted(clipId)))
      return { status: "already posted", clipId, url: video.url };

    const channelId = process.env.SHIPMAS_LAUNCH_CHANNEL;
    if (!channelId) {
      return {
        status: "would post",
        reason: "SHIPMAS_LAUNCH_CHANNEL is not set",
        clipId,
        url: video.url,
      };
    }
    const SHOWN = 25;
    const list = [
      ...pulls.slice(0, SHOWN).map((p) => `• <${p.url}|${p.pr}> ${p.title}`),
      ...(pulls.length > SHOWN ? [`…and ${pulls.length - SHOWN} more`] : []),
    ].join("\n");
    const bytes = new Uint8Array(await (await fetch(video.url)).arrayBuffer());
    await uploadToSlack(
      { channelId },
      {
        bytes,
        filename: `${clipId}.mp4`,
        title,
        comment: `*${title}*\n${list}`,
      },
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
    await recordRecap(new Date(until), clipId);
    return {
      status: "posted",
      clipId,
      url: video.url,
      channel: LAUNCH_CHANNEL_NAME,
    };
  },
});
