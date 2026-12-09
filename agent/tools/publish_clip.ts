import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  blobScript,
  blobVideo,
  CLIP_ID,
  clipScriptPath,
  clipVideo,
} from "../lib/clips";
import { slackThreadOf, uploadToSlack } from "../lib/slack-upload";

export default defineTool({
  description:
    "Store a rendered clip in Vercel Blob and return its public MP4 URL. In a Slack session it also uploads the clip into the thread. Call it after render_clip, once the stills pass the self-check. Always give the person the URL.",
  inputSchema: z.object({
    clipId: z.string().regex(CLIP_ID).describe("From render_clip"),
    title: z
      .string()
      .min(1)
      .max(120)
      .describe("Shown with the file, e.g. the PR title and number"),
  }),
  label: {
    start: () => "Publish the clip",
    complete: (_i, o: { slack: string }) =>
      o.slack === "uploaded"
        ? "Published to Blob and the thread"
        : "Published to Blob",
  },
  async execute({ clipId, title }, ctx) {
    const sandbox = await ctx.getSandbox();
    const bytes = await sandbox.readBinaryFile({ path: clipVideo(clipId) });
    if (!bytes)
      throw new Error(
        `No rendered video for clip ${clipId}. Call render_clip without preview first.`,
      );
    const script = await sandbox.readTextFile({ path: clipScriptPath(clipId) });

    const { put } = await import("@vercel/blob");
    // Fixed pathnames and allowOverwrite: a replayed step replaces the same blob instead of adding one.
    const video = await put(blobVideo(clipId), Buffer.from(bytes), {
      access: "public",
      contentType: "video/mp4",
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
    if (script) {
      await put(blobScript(clipId), script, {
        access: "public",
        contentType: "application/json",
        allowOverwrite: true,
      });
    }

    let slack: "uploaded" | "skipped: not a Slack session" =
      "skipped: not a Slack session";
    const thread = slackThreadOf(ctx.channel);
    if (thread) {
      await uploadToSlack(thread, {
        bytes,
        filename: `${clipId}.mp4`,
        title,
        comment: `${title}\n${video.url}`,
      });
      slack = "uploaded";
    }
    return { clipId, url: video.url, bytes: bytes.byteLength, slack };
  },
});
