import { SlackCard } from "./slack-card";

const steps = [
  {
    title: "Ask in Slack",
    body: "Mention shipmas with a pull request. It reads the PR and watches it until it merges.",
    code: "@shipmas clip owner/repo#123",
  },
  {
    title: "It renders on merge",
    body: "A durable subscription wakes the agent. It writes a script from the diff and renders the clip in a sandbox.",
    code: "pull_request.closed → render_clip",
  },
  {
    title: "You approve, it posts",
    body: "The clip plays in the thread with Approve and Deny. Approved clips go to the launch channel.",
    code: "Post this clip to #launches?",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-24 px-6 py-24">
      <section className="flex flex-col gap-10">
        <div className="flex flex-col gap-8">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG logo */}
            <img
              src="/brand/shipmas-lockup-light.svg"
              alt="shipmas"
              width={160}
              height={31}
              className="h-8 w-auto dark:hidden"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG logo */}
            <img
              src="/brand/shipmas-lockup-dark.svg"
              alt="shipmas"
              width={160}
              height={31}
              className="hidden h-8 w-auto dark:block"
            />
          </div>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Merge a pull request, get a launch clip in Slack.
          </h1>
        </div>
        <video
          className="aspect-video w-full rounded-xl border border-border bg-black"
          src="/example-clip.mp4"
          poster="/example-clip-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          aria-label="An example clip: launch clips from merged PRs, asked for in Slack, rendered in a sandbox, posted after approval."
        />
      </section>

      <section className="grid items-center gap-10 md:grid-cols-[1fr_1.3fr]">
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl font-semibold tracking-tight">
            It lives in your Slack thread
          </h2>
          <p className="text-muted">
            Ask in a channel and shipmas answers in the thread. A 🎅 means it
            picked up the request, the clip arrives when the PR merges, and a 🎁
            lands once it&rsquo;s posted. Every morning it also posts one recap
            of everything that shipped.
          </p>
        </div>
        <SlackCard />
      </section>

      <section className="flex flex-col gap-8">
        <h2 className="text-xl font-medium">How it works</h2>
        <ol className="grid gap-6 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li
              key={step.title}
              className="flex flex-col gap-3 border-t border-border pt-6"
            >
              <span className="font-mono text-sm text-muted">{i + 1}</span>
              <h3 className="font-medium">{step.title}</h3>
              <p className="text-muted">{step.body}</p>
              <code className="font-mono text-sm">{step.code}</code>
            </li>
          ))}
        </ol>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-sm text-muted">
        <span>
          No video model: every frame is drawn by a film engine in headless
          Chromium.
        </span>
        <a
          className="text-accent hover:underline"
          href="https://github.com/JonathanBezdek/shipmas"
        >
          GitHub
        </a>
      </footer>
    </main>
  );
}
