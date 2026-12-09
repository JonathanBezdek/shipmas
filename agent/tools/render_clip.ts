import type { SandboxSession } from "eve/sandbox";
import { defineTool, toolOutput, toolOutputPart } from "eve/tools";
import { z } from "zod";
import { adventDay, clipScript, stillTimes } from "../lib/clip-script";
import {
  CLIP_ID,
  clipDir,
  clipScriptPath,
  clipVideo,
  newClipId,
} from "../lib/clips";

const RENDERER = "/workspace/renderer";

type Still = { at: number; base64: string };
type Output = {
  phase: string;
  clipId?: string;
  video?: string;
  seconds?: number;
  renderSeconds?: number;
  stills?: Still[];
};

/** Runs a renderer command, yielding its progress lines; throws with stderr on a non-zero exit. */
async function* runRender(
  sandbox: SandboxSession,
  command: string,
  signal: AbortSignal,
): AsyncGenerator<string, string> {
  const proc = await sandbox.spawn({
    command,
    workingDirectory: RENDERER,
    signal,
  });
  const reader = proc.stdout.getReader();
  const decoder = new TextDecoder();
  const errText = new Response(proc.stderr).text();
  let all = "";
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    all += text;
    buf += text;
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) if (line.startsWith("frame ")) yield line;
  }
  const { exitCode } = await proc.wait();
  if (exitCode !== 0)
    throw new Error(
      `Render failed (exit ${exitCode}): ${(await errText).slice(-2000)}`,
    );
  return all;
}

const resultOf = (stdout: string) => {
  const line = stdout.split("\n").findLast((l) => l.startsWith("RESULT "));
  if (!line) throw new Error("The renderer printed no RESULT line.");
  return JSON.parse(line.slice(7)) as {
    duration: number;
    seconds: number;
    stills?: { at: number; path: string }[];
  };
};

export default defineTool({
  description: [
    "Render a clip script to an MP4 in the sandbox and return stills of each scene as it lands, for the self-check.",
    "The script must follow the clip-style skill: 8 to 15 s, at most six words per title or caption, the last scene an end card.",
    "Set preview to true to get only the stills (about a second) before committing to the video render.",
    "To fix a clip, call again with the corrected script and the same clipId.",
  ].join(" "),
  inputSchema: z.object({
    script: clipScript,
    clipId: z
      .string()
      .regex(CLIP_ID)
      .optional()
      .describe("Reuse to replace an earlier render of the same clip"),
    preview: z.boolean().optional().describe("Only render the stills"),
  }),
  label: {
    start: ({ preview }) => (preview ? "Render stills" : "Render the clip"),
    delta: (_input, partial: Output) => partial.phase,
    complete: (_input, output: Output) =>
      output.renderSeconds
        ? `Rendered in ${output.renderSeconds} s`
        : "Rendered stills",
  },
  async *execute(
    { script, clipId: given, preview },
    ctx,
  ): AsyncGenerator<Output> {
    const clipId = given ?? newClipId();
    const sandbox = await ctx.getSandbox();
    await sandbox.run({ command: `mkdir -p ${clipDir(clipId)}` });
    await sandbox.writeTextFile({
      path: clipScriptPath(clipId),
      content: JSON.stringify(script, null, 2),
    });
    const json = `/workspace/${clipScriptPath(clipId)}`;
    const mp4 = `/workspace/${clipVideo(clipId)}`;

    yield { phase: "Rendering stills", clipId };
    const times = stillTimes(script).join(",");
    const stillRun = runRender(
      sandbox,
      `node render.mjs ${json} --out ${mp4} --stills ${times}`,
      ctx.abortSignal,
    );
    let r = await stillRun.next();
    while (!r.done) r = await stillRun.next();
    const stillResult = resultOf(r.value);
    const stills: Still[] = [];
    for (const s of stillResult.stills ?? []) {
      const bytes = await sandbox.readBinaryFile({ path: s.path });
      if (bytes)
        stills.push({
          at: s.at,
          base64: Buffer.from(bytes).toString("base64"),
        });
    }
    if (preview) {
      yield {
        phase: "Stills ready",
        clipId,
        seconds: stillResult.duration,
        stills,
      };
      return;
    }

    // The daily recap opens with the Shipmas advent intro from December 1 to 24. It is added only to the
    // video, so the clip's own timing, its rules and its stills stay the same.
    const day =
      script.format === "recap"
        ? adventDay(new Date(), process.env.SHIPMAS_RECAP_TIMEZONE)
        : null;
    let videoJson = json;
    if (day) {
      videoJson = json.replace(/\.json$/, ".video.json");
      await sandbox.writeTextFile({
        path: videoJson.replace(/^\/workspace\//, ""),
        content: JSON.stringify({ ...script, intro: { day } }, null, 2),
      });
    }

    const started = Date.now();
    let last = 0;
    const videoRun = runRender(
      sandbox,
      `node render.mjs ${videoJson} --out ${mp4}`,
      ctx.abortSignal,
    );
    let v = await videoRun.next();
    while (!v.done) {
      // Keep the channel's status alive (Slack clears it after 2 minutes without an update).
      if (Date.now() - last > 3000) {
        last = Date.now();
        yield { phase: `Rendering video, ${v.value}`, clipId };
      }
      v = await videoRun.next();
    }
    const video = resultOf(v.value);
    yield {
      phase: "Done",
      clipId,
      video: clipVideo(clipId),
      seconds: video.duration,
      renderSeconds: Math.round((Date.now() - started) / 1000),
      stills,
    };
  },
  toModelOutput(output: Output) {
    const head = output.video
      ? `Clip ${output.clipId}: ${output.seconds} s, rendered to ${output.video} in ${output.renderSeconds} s. Check each still against the frame checklist before publishing.`
      : `Stills for clip ${output.clipId} (${output.seconds} s). Check each against the frame checklist.`;
    return toolOutput.content([
      toolOutputPart.text(head),
      ...(output.stills ?? []).flatMap((s) => [
        toolOutputPart.text(`Still at ${s.at} s:`),
        toolOutputPart.file(s.base64, { mediaType: "image/png" }),
      ]),
    ]);
  },
});
