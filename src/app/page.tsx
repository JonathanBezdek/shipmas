import { homeJsonLd, serializeJsonLd } from "@/lib/agent-docs";
import {
  Buttons,
  ClipFile,
  Mention,
  SlackThread,
  type ThreadMessage,
} from "./slack-card";

const request = (reactions: ThreadMessage["reactions"]): ThreadMessage => ({
  who: "person",
  name: "Alex",
  time: "9:14 AM",
  step: 0,
  body: (
    <>
      <Mention>@shipmas</Mention> clip acme/app#482 when it merges
    </>
  ),
  reactions,
});

const steps: {
  title: string;
  body: string;
  code: string;
  channel: string;
  thread: ThreadMessage[];
}[] = [
  {
    title: "Ask in Slack",
    body: "Mention @shipmas with a pull request, in any channel or a DM. It reacts 🎅 and watches the pull request until it merges.",
    code: "@shipmas clip owner/repo#123",
    channel: "#eng",
    thread: [
      request([{ emoji: "🎅", step: 1 }]),
      {
        who: "shipmas",
        name: "shipmas",
        time: "9:14 AM",
        step: 1.6,
        body: (
          <>
            acme/app#482 &ldquo;Faster cold starts&rdquo; is still open, so
            I&rsquo;m watching it. I&rsquo;ll make the clip when it merges.
          </>
        ),
      },
    ],
  },
  {
    title: "It renders on merge",
    body: "The merge wakes it. It writes a script from the pull request, checks preview stills, renders the clip in a sandbox and drops it in the thread.",
    code: "pull_request.closed → render_clip",
    channel: "#eng",
    thread: [
      {
        who: "shipmas",
        name: "shipmas",
        time: "11:02 AM",
        step: 0,
        body: <>#482 merged. Writing the script and checking the stills.</>,
      },
      {
        who: "shipmas",
        name: "shipmas",
        time: "11:04 AM",
        step: 1.4,
        body: (
          <>
            Here&rsquo;s the clip:
            <ClipFile
              name="acme-app-482.mp4"
              poster="/example-clip-poster.jpg"
              alt="The first frame of a launch clip"
            />
          </>
        ),
      },
    ],
  },
  {
    title: "You approve, it posts",
    body: "Nothing goes out without your OK. Approve posts the clip to #launches and your request gets a 🎁. Deny, and it asks what to change.",
    code: "Post this clip to #launches?",
    channel: "#eng",
    thread: [
      request([
        { emoji: "🎅", step: 0 },
        { emoji: "🎁", step: 3.2 },
      ]),
      {
        who: "shipmas",
        name: "shipmas",
        time: "11:04 AM",
        step: 0.8,
        body: (
          <>
            Post this clip to #launches?
            <Buttons pressed={2} />
          </>
        ),
      },
      {
        who: "shipmas",
        name: "shipmas",
        time: "11:05 AM",
        step: 2.6,
        body: <>Posted to #launches.</>,
      },
      {
        who: "person",
        name: "Sam",
        time: "11:06 AM",
        step: 4,
        body: <>That one goes in the changelog too 🎄</>,
      },
    ],
  },
  {
    title: "A recap every morning",
    body: "At 8:00 it posts one clip of everything merged since the last recap to #launches, with a link to every pull request. In December it opens with the day's advent door.",
    code: "0 8 * * * → post_recap",
    channel: "#launches",
    thread: [
      {
        who: "shipmas",
        name: "shipmas",
        time: "8:00 AM",
        step: 0,
        body: (
          <>
            <span className="font-medium">
              Shipped yesterday: 4 pull requests
            </span>
            <ul className="text-muted">
              {[
                ["acme/app#482", "Faster cold starts"],
                ["acme/app#479", "Retry failed webhooks"],
                ["acme/web#121", "New pricing page"],
                ["acme/app#485", "Fix the login redirect on Safari"],
              ].map(([pr, title]) => (
                <li key={pr}>
                  • <Mention>{pr}</Mention> {title}
                </li>
              ))}
            </ul>
            <ClipFile
              name="recap-2026-12-11.mp4"
              poster="/recap-poster.jpg"
              alt="The advent calendar that opens a December recap"
            />
          </>
        ),
        reactions: [{ emoji: "🎄", count: 3, step: 1.4 }],
      },
    ],
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-24 px-6 py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
      />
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
          <p className="max-w-2xl text-lg text-muted">
            Ask in a thread, approve the clip, and it goes to your launch
            channel. Plus one recap clip of everything merged, every morning.
          </p>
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

      <section className="flex flex-col gap-8">
        <h2 className="text-xl font-medium">How it works</h2>
        <ol className="flex flex-col gap-12">
          {steps.map((step, i) => (
            <li
              key={step.title}
              className="grid items-start gap-6 border-t border-border pt-6 md:grid-cols-[2fr_3fr] md:gap-10"
            >
              <div className="flex flex-col gap-3">
                <span className="font-mono text-sm text-muted">{i + 1}</span>
                <h3 className="font-medium">{step.title}</h3>
                <p className="text-muted">{step.body}</p>
                <code className="font-mono text-sm">{step.code}</code>
              </div>
              <SlackThread channel={step.channel} messages={step.thread} />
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
