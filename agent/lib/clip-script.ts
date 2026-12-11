import { z } from "zod";

// The contract between the clip-style skill and the film engine in agent/sandbox/workspace/renderer/film.js.
// A clip is JSON: a skin and a list of scenes. Each scene has `at` and `dur` in seconds (absolute), a `kind`
// and that kind's fields, named exactly as film.js reads them. render_clip validates with this schema, so a
// script the engine can't draw never reaches the sandbox. Colours and fonts are a skin, never script values.

export const SKINS = ["reference", "light"] as const;
export const MIN_SECONDS = 8;
export const MAX_SECONDS = 15;
/** A daily recap covers several pull requests, so it may run longer and hold more scenes. */
export const RECAP_MAX_SECONDS = 30;
export const RECAP_MAX_SCENES = 12;
export const MAX_WORDS = 6;
/** Each scene holds still this long after its last typed character or landed word before the cut. */
export const HOLD_SECONDS = 0.4;

const seconds = z.number().min(0).max(60);
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const short = z
  .string()
  .min(1)
  .refine((t) => words(t) <= MAX_WORDS, `at most ${MAX_WORDS} words`);

/** Text that changes during a scene: a string, or entries that take over at their `at` (scene-local). */
const timedText = z.union([
  short,
  z.array(z.object({ at: seconds, text: short })).min(1),
]);

const base = {
  at: seconds.describe(
    "Start of the scene, seconds from the start of the clip",
  ),
  dur: z.number().min(1).max(8).describe("Length of the scene in seconds"),
  caption: timedText
    .optional()
    .describe("Mono caption under the scene, at most six words"),
  fadeIn: z.number().min(0).max(1).optional(),
  fadeOut: z.number().min(0).max(1).optional(),
  push: z
    .number()
    .min(1)
    .max(1.15)
    .optional()
    .describe(
      "Slow push-in: the picture scales from 1 to this over the scene (default 1.04; 1 holds still; end cards default to 1)",
    ),
  pushAt: z
    .array(z.number())
    .length(2)
    .optional()
    .describe("[x, y] the push-in moves toward, default [960, 470]"),
};

/** Centred words that build: later title entries keep the earlier words and fade the new ones in. */
export const headlineScene = z.object({
  kind: z.literal("headline"),
  ...base,
  title: timedText.describe(
    'The headline, or entries such as [{at:0,text:"Faster builds"},{at:1,text:"Faster builds on main"}]',
  ),
  subs: z
    .array(
      z.object({
        at: seconds,
        text: z
          .string()
          .min(1)
          .describe('Sub-line; "{3>300}" counts from 3 to 300 as it appears'),
        count: z
          .number()
          .min(0.2)
          .max(3)
          .optional()
          .describe("Seconds the count takes"),
      }),
    )
    .optional(),
  size: z.literal("big").optional(),
});

/** A pull request card that goes from open to merged at `mergeAt` (scene-local seconds). */
export const prScene = z.object({
  kind: z.literal("pr"),
  ...base,
  title: z.string().min(1).max(80),
  number: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
  author: z.string().min(1),
  head: z.string().min(1).describe("Branch the PR merges from"),
  base: z
    .string()
    .min(1)
    .optional()
    .describe("Branch it merges into, default main"),
  checks: z
    .array(z.string().min(1))
    .max(4)
    .optional()
    .describe("Names of passing checks"),
  commits: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Number of commits, from the PR"),
  reviewer: z
    .string()
    .min(1)
    .optional()
    .describe("Only a real approving reviewer from the PR"),
  mergedBy: z
    .string()
    .min(1)
    .optional()
    .describe("Who merged it, default the author"),
  commit: z
    .string()
    .regex(/^[0-9a-f]{7,40}$/)
    .optional()
    .describe("Merge commit SHA, shown short"),
  mergeAt: seconds.optional(),
});

const terminalLine = z.union([
  z.object({
    at: seconds,
    cmd: z.string().min(1).max(60).describe("Typed after a $ prompt"),
  }),
  z.object({ at: seconds, out: z.string().max(70).describe("Printed output") }),
]);

/** Typed shell commands with output lines and a block cursor. */
export const terminalScene = z.object({
  kind: z.literal("terminal"),
  ...base,
  lines: z.array(terminalLine).min(1).max(7),
  cps: z
    .number()
    .min(8)
    .max(60)
    .optional()
    .describe("Typing speed, characters per second (22)"),
  top: z.number().optional(),
  left: z.number().optional(),
});

/** One big typed command, such as the install line. */
export const commandScene = z.object({
  kind: z.literal("command"),
  ...base,
  text: z.string().min(1).max(40),
  typeAt: seconds.optional(),
  cps: z
    .number()
    .min(6)
    .max(40)
    .optional()
    .describe("Typing speed, characters per second (14)"),
  size: z.number().min(48).max(120).optional(),
  x: z.number().optional(),
});

/** The end card: the repo in type and the PR in mono under it, or a logo in place of the word. */
export const endScene = z.object({
  kind: z.literal("end"),
  ...base,
  word: z.string().min(1).max(32).describe("Usually the repo name"),
  logo: z
    .enum(["shipmas"])
    .optional()
    .describe(
      "Show this logo in place of the word. Only for clips about shipmas itself; never for other repos.",
    ),
  url: z.string().min(1).max(60).optional().describe("Usually owner/repo#123"),
  by: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe(
      "A small line under the url, such as who built it. Only when asked for.",
    ),
});

/** Steps along a line per item: dots fill, a chip lands at the end. */
export const pipelineScene = z.object({
  kind: z.literal("pipeline"),
  ...base,
  steps: z.array(z.string().min(1).max(14)).min(2).max(6),
  items: z
    .array(
      z.object({
        label: z.string().min(1).max(24),
        chip: z.string().min(1).max(14).optional(),
        at: seconds.optional(),
        dur: z.number().min(0.5).max(6).optional(),
        stopAt: z.number().min(0).max(1).optional(),
      }),
    )
    .min(1)
    .max(5),
  x: z.number().optional(),
  y: z.number().optional(),
  dx: z.number().optional(),
  dy: z.number().optional(),
  zoom: z
    .number()
    .min(1)
    .max(3)
    .optional()
    .describe("Scale around the centre; about 2.2 for a full-screen pipeline"),
});

/** Rows of a work feed pushing in from the top: [where, who, what]. */
export const feedScene = z.object({
  kind: z.literal("feed"),
  ...base,
  title: z.string().min(1).max(24).optional(),
  // Plain arrays, not tuples: tuples convert to draft-07 `items: [...]`, which model providers reject.
  rows: z
    .array(z.array(z.string()).length(3).describe("[where, who, what]"))
    .min(3)
    .max(20),
  rowEvery: z.number().min(0.3).max(3).optional(),
  start: z.number().int().optional(),
  full: z.boolean().optional(),
});

/** The changed files from read_pull_request: rows come in, +/− count up, bars grow to each file's share. */
export const filesScene = z.object({
  kind: z.literal("files"),
  ...base,
  files: z
    .array(
      z.object({
        file: z.string().min(1).describe("Path as read_pull_request gives it"),
        additions: z.number().int().min(0),
        deletions: z.number().int().min(0),
      }),
    )
    .min(1)
    .max(6),
  total: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("All changed files in the PR, when more than the rows shown"),
  additions: z.number().int().min(0).optional().describe("PR total"),
  deletions: z.number().int().min(0).optional().describe("PR total"),
  focus: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Row to lift: the file the clip is about"),
  rowEvery: z.number().min(0.1).max(1).optional(),
});

/** A few real lines of one file's patch, added lines tinted, coming in one after another. */
export const diffScene = z.object({
  kind: z.literal("diff"),
  ...base,
  file: z.string().min(1),
  label: z
    .string()
    .max(24)
    .optional()
    .describe('Right side of the header, e.g. "+42 −3"'),
  lines: z
    .array(
      z
        .string()
        .max(60)
        .refine(
          (l) => l === "" || "+- ".includes(l[0]),
          'starts with "+", "-" or a space, as in the patch',
        ),
    )
    .min(2)
    .max(10)
    .describe("Lines copied from the patch, at most 60 characters each"),
  lineEvery: z.number().min(0.05).max(0.6).optional(),
});

/** Boxes in a row joined by wires; a dot runs along them and lights each box. */
export const flowScene = z.object({
  kind: z.literal("flow"),
  ...base,
  nodes: z
    .array(
      z.object({
        label: z.string().min(1).max(14),
        sub: z
          .string()
          .min(1)
          .max(18)
          .optional()
          .describe("Mono line under the label"),
      }),
    )
    .min(2)
    .max(5),
  step: z.number().min(0.2).max(1.5).optional(),
  hop: z.number().min(0.3).max(1.5).optional(),
});

const splitChild = z.discriminatedUnion("kind", [
  prScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
  terminalScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
  commandScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
  pipelineScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
  filesScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
  diffScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
  flowScene
    .omit({ at: true, dur: true, caption: true })
    .extend({ at: seconds.optional() }),
]);

/** Title on the left, a smaller vignette of another kind on the right. */
export const splitScene = z.object({
  kind: z.literal("split"),
  ...base,
  title: timedText,
  child: splitChild,
  box: z
    .array(z.number())
    .length(4)
    .optional()
    .describe("[x, y, width, height]"),
  scale: z.number().min(0.3).max(0.8).optional(),
});

export const scene = z.discriminatedUnion("kind", [
  headlineScene,
  prScene,
  terminalScene,
  commandScene,
  endScene,
  splitScene,
  pipelineScene,
  feedScene,
  filesScene,
  diffScene,
  flowScene,
]);

export type Scene = z.infer<typeof scene>;

/** Seconds after a scene's start when its last character is typed (0 when nothing is typed). */
export function typedUntil(s: Scene): number {
  if (s.kind === "command")
    return (s.typeAt ?? 0) + s.text.length / (s.cps ?? 14);
  if (s.kind === "terminal") {
    let end = 0;
    for (const l of s.lines)
      if ("cmd" in l) end = Math.max(end, l.at + l.cmd.length / (s.cps ?? 22));
    return end;
  }
  return 0;
}

export const clipScript = z
  .object({
    title: z.string().max(120).optional().describe("For people, not drawn"),
    skin: z.enum(SKINS).default("reference"),
    format: z
      .enum(["launch", "recap"])
      .default("launch")
      .describe(
        `launch: one PR, ${MIN_SECONDS} to ${MAX_SECONDS} s, up to 8 scenes. recap: the daily recap of several PRs, up to ${RECAP_MAX_SECONDS} s and ${RECAP_MAX_SCENES} scenes`,
      ),
    scenes: z.array(scene).min(2).max(RECAP_MAX_SCENES),
  })
  .strict()
  .superRefine((clip, ctx) => {
    const scenes = clip.scenes;
    const recap = clip.format === "recap";
    const max = recap ? RECAP_MAX_SECONDS : MAX_SECONDS;
    const end = Math.max(...scenes.map((s) => s.at + s.dur));
    if (end < MIN_SECONDS || end > max) {
      ctx.addIssue({
        code: "custom",
        path: ["scenes"],
        message: `The clip runs ${end.toFixed(1)} s; a ${clip.format} clip must be ${MIN_SECONDS} to ${max} s`,
      });
    }
    if (!recap && scenes.length > 8) {
      ctx.addIssue({
        code: "custom",
        path: ["scenes"],
        message: `A launch clip has at most 8 scenes; this one has ${scenes.length}`,
      });
    }
    scenes.forEach((s, i) => {
      const prev = scenes[i - 1];
      if (prev && s.at < prev.at + prev.dur - 0.01) {
        ctx.addIssue({
          code: "custom",
          path: ["scenes", i, "at"],
          message: `Scene ${i} starts at ${s.at} s, before scene ${i - 1} ends at ${prev.at + prev.dur} s`,
        });
      }
      const typed = typedUntil(s);
      if (typed > s.dur - HOLD_SECONDS) {
        ctx.addIssue({
          code: "custom",
          path: ["scenes", i],
          message: `Typing in scene ${i} (${s.kind}) ends ${typed.toFixed(1)} s in; the scene is ${s.dur} s and must hold ${HOLD_SECONDS} s after it. Shorten the text, raise cps or lengthen dur.`,
        });
      }
    });
    if (scenes.at(-1)?.kind !== "end") {
      ctx.addIssue({
        code: "custom",
        path: ["scenes"],
        message: "The last scene must be an end card",
      });
    }
  });

export type ClipScript = z.infer<typeof clipScript>;

/** Times for the self-check stills: half a second before each cut, when typing and counts have landed. */
export function stillTimes(clip: ClipScript): number[] {
  return clip.scenes.map((s) =>
    Number(Math.max(s.at, s.at + s.dur - 0.5).toFixed(2)),
  );
}

/** The advent calendar's door for a date in Berlin: 1 to 24 from December 1 to 24, otherwise null. */
export function adventDay(
  now: Date,
  timeZone = "Europe/Berlin",
): number | null {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return month === 12 && day >= 1 && day <= 24 ? day : null;
}
