// A quick clip-quality hill-climb harness. For each case it asks a model to write a clip script from the
// clip-style skill and the PR data (one repair round with the schema errors, as render_clip would give),
// renders the stills, and has a judge model score them. Prints a mean score and per-run notes.
//
//   npx tsx --env-file=.env.local evals/clip-quality.mts [runsPerCase] [label]
//
// Needs VERCEL_OIDC_TOKEN (vercel env pull) for the AI Gateway and the GitHub App, and a local Chromium
// (FILM_CHROMIUM) and ffmpeg for the renderer.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateText } from "ai";
import { clipScript, stillTimes } from "../agent/lib/clip-script";
import { gh } from "../agent/lib/github";

const MODEL = process.env.EVAL_MODEL ?? "anthropic/claude-opus-5.5";
const JUDGE = process.env.EVAL_JUDGE ?? "anthropic/claude-opus-5.5";
const RUNS = Number(process.argv[2] ?? 2);
const LABEL = process.argv[3] ?? "run";
const OUT = join("/tmp/claude-0/clip-eval", LABEL);
const RENDERER = "agent/sandbox/workspace/renderer";

type Case = { name: string; prs: string[]; format: "launch" | "recap" };
const CASES: Case[] = [
  { name: "shipmas-4", prs: ["jonathanbezdek/shipmas#4"], format: "launch" },
  { name: "shipmas-5", prs: ["jonathanbezdek/shipmas#5"], format: "launch" },
  {
    name: "secani-3474",
    prs: ["jonathanbezdek/secani#3474"],
    format: "launch",
  },
  {
    name: "recap",
    prs: [
      "jonathanbezdek/secani#3468",
      "jonathanbezdek/secani#3474",
      "jonathanbezdek/secani#3473",
      "jonathanbezdek/shipmas#5",
      "jonathanbezdek/shipmas#6",
    ],
    format: "recap",
  },
];

async function readPr(ref: string) {
  const m = ref.match(/^(.+)\/(.+)#(\d+)$/)!;
  const [owner, repo, n] = [m[1], m[2], m[3]];
  const base = `/repos/${owner}/${repo}`;
  type P = {
    title: string;
    body: string | null;
    user: { login: string };
    head: { ref: string };
    base: { ref: string };
    merged: boolean;
    merge_commit_sha: string;
    additions: number;
    deletions: number;
    changed_files: number;
    commits: number;
    merged_by: { login: string } | null;
  };
  const [p, files] = await Promise.all([
    gh<P>(`${base}/pulls/${n}`, undefined, owner),
    gh<
      {
        filename: string;
        additions: number;
        deletions: number;
        patch?: string;
      }[]
    >(`${base}/pulls/${n}/files?per_page=30`, undefined, owner),
  ]);
  return {
    pr: ref,
    number: Number(n),
    title: p.title,
    description: (p.body ?? "").slice(0, 3000),
    author: p.user.login,
    head: p.head.ref,
    base: p.base.ref,
    merged: p.merged,
    mergeCommit: p.merge_commit_sha,
    mergedBy: p.merged_by?.login,
    commits: p.commits,
    additions: p.additions,
    deletions: p.deletions,
    changedFiles: p.changed_files,
    files: files
      .slice(0, 15)
      .map((f) => ({
        file: f.filename,
        additions: f.additions,
        deletions: f.deletions,
        patch: f.patch?.split("\n").slice(0, 25).join("\n"),
      })),
  };
}

const skill = () => {
  const dir = "agent/skills/clip-style";
  return [
    readFileSync(join(dir, "SKILL.md"), "utf8"),
    ...readdirSync(join(dir, "references")).map((f) =>
      readFileSync(join(dir, "references", f), "utf8"),
    ),
  ].join("\n\n---\n\n");
};
const schemaDoc = readFileSync("agent/lib/clip-script.ts", "utf8");
const json = (text: string) =>
  JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));

async function write(c: Case, prs: unknown[]) {
  const system = `You are shipmas. Write a clip script following this skill. Answer with the JSON script only.\n\n${skill()}\n\n# The script schema (zod)\n\n${schemaDoc}`;
  const prompt = `${c.format === "recap" ? `Write the daily recap (format "recap") for these merged pull requests, oldest first. 24 pull requests were merged in total.` : "Write the launch clip for this merged pull request."}\n\n${JSON.stringify(prs, null, 1)}`;
  const messages: { role: "user" | "assistant"; content: string }[] = [
    { role: "user", content: prompt },
  ];
  for (let attempt = 0; attempt < 2; attempt++) {
    const { text } = await generateText({ model: MODEL, system, messages });
    let parsed;
    try {
      parsed = clipScript.safeParse(json(text));
    } catch {
      parsed = { success: false as const, error: { message: "not JSON" } };
    }
    if (parsed.success) return { script: parsed.data, repairs: attempt };
    messages.push(
      { role: "assistant", content: text },
      {
        role: "user",
        content: `render_clip rejected it: ${parsed.error.message.slice(0, 2000)}. Fix and answer with the JSON only.`,
      },
    );
  }
  return { script: null, repairs: 2 };
}

async function judge(
  c: Case,
  prs: unknown[],
  stills: string[],
  script: unknown,
) {
  const { text } = await generateText({
    model: JUDGE,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `You judge a short silent launch clip${c.format === "recap" ? " (a daily recap; 24 PRs merged in total, the five below are the ones it shows)" : ""} made from pull request data. Score it 1 to 10 on: faithful to the PR (no invented facts), clear single idea per scene, copy rules (at most six words, plain, no hype), visual quality of the stills (nothing cut off, readable, not crowded, not empty; there is a picture with motion in most scenes, not just words on black), and whether a teammate would understand what shipped. Be strict; 10 is rare. Answer JSON {"score": n, "issues": ["..."]}.\n\nPR data:\n${JSON.stringify(prs).slice(0, 60000)}\n\nScript:\n${JSON.stringify(script)}\n\nStills, one per scene just before its cut:`,
          },
          ...stills.map((p) => ({
            type: "image" as const,
            image: readFileSync(p),
          })),
        ],
      },
    ],
  });
  return json(text) as { score: number; issues: string[] };
}

async function run(c: Case, i: number, prs: unknown[]) {
  const dir = join(OUT, `${c.name}-${i}`);
  mkdirSync(dir, { recursive: true });
  const { script, repairs } = await write(c, prs);
  if (!script)
    return {
      case: c.name,
      i,
      score: 0,
      repairs,
      issues: ["no valid script after a repair"],
    };
  writeFileSync(join(dir, "clip.json"), JSON.stringify(script, null, 2));
  const out = execFileSync(
    "node",
    [
      "render.mjs",
      join(dir, "clip.json"),
      "--out",
      join(dir, "clip.mp4"),
      "--stills",
      stillTimes(script).join(","),
    ],
    { cwd: RENDERER, encoding: "utf8" },
  );
  const res = JSON.parse(
    out
      .split("\n")
      .findLast((l) => l.startsWith("RESULT "))!
      .slice(7),
  );
  const j = await judge(
    c,
    prs,
    res.stills.map((s: { path: string }) => s.path),
    script,
  );
  return {
    case: c.name,
    i,
    score: j.score,
    repairs,
    issues: j.issues,
    seconds: res.duration,
  };
}

const data = Object.fromEntries(
  await Promise.all(
    CASES.map(async (c) => [c.name, await Promise.all(c.prs.map(readPr))]),
  ),
);
const results = await Promise.all(
  CASES.flatMap((c) =>
    Array.from({ length: RUNS }, (_, i) =>
      run(c, i, data[c.name]).catch((e) => ({
        case: c.name,
        i,
        score: 0,
        repairs: -1,
        issues: [String(e).slice(0, 300)],
      })),
    ),
  ),
);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "results.json"), JSON.stringify(results, null, 2));
const mean = results.reduce((a, r) => a + r.score, 0) / results.length;
for (const r of results)
  console.log(
    `${r.case}#${r.i} score ${r.score} repairs ${r.repairs} | ${r.issues.slice(0, 3).join(" / ")}`,
  );
console.log(`MEAN ${mean.toFixed(2)} over ${results.length} runs (${LABEL})`);
