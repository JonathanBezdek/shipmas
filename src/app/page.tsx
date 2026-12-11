import { homeJsonLd, serializeJsonLd } from "@/lib/agent-docs";
import { HeroSlack } from "./hero-slack";
import { HeroStart } from "./hero-start";

const steps = [
  { title: "Ask", body: "Mention @shipmas with a pull request." },
  { title: "Merge", body: "The merge wakes it. It renders the clip." },
  { title: "Approve", body: "You approve in the thread. It posts." },
  { title: "Recap", body: "Every morning, one clip of all merges." },
];

const links = [
  { label: "Website", href: "https://www.jonathan.berlin" },
  { label: "X", href: "https://x.com/jonibezdek" },
  { label: "GitHub", href: "https://github.com/JonathanBezdek" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-24 px-6 py-16 sm:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
      />
      <section className="flex flex-col gap-12">
        <div className="flex flex-col items-start gap-8">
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
          <h1 className="max-w-4xl text-5xl font-semibold tracking-tighter sm:text-7xl">
            Merge a PR, get a launch clip
          </h1>
          <p className="text-lg text-muted sm:text-xl">
            A short video of every merged pull request, posted to Slack.
          </p>
          <HeroStart />
        </div>
        <video
          className="aspect-video w-full rounded-xl border border-border bg-black"
          src="/example-clip.mp4"
          poster="/example-clip-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          aria-label="A shipmas clip: the advent intro opens December 11th, then merge a PR, get a clip; from a Slack mention to a launch post; the files the pull request changed; the PR card going to merged."
        />
      </section>

      <section
        id="how-it-works"
        className="grid scroll-mt-8 items-start gap-12 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0"
      >
        <div className="flex flex-col gap-8">
          <h2 className="text-3xl font-semibold tracking-tight">
            Lives in your Slack
          </h2>
          <ol className="flex flex-col">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="grid grid-cols-[2rem_1fr] gap-x-2 border-t border-border py-5"
              >
                <span className="font-mono text-sm text-muted">{i + 1}</span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-medium">{step.title}</h3>
                  <p className="text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <HeroSlack />
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-sm text-muted">
        <span>
          Built by{" "}
          <a
            className="text-foreground hover:text-accent"
            href="https://www.jonathan.berlin"
          >
            Jonathan Bezdek
          </a>
        </span>
        <span className="flex gap-5">
          {links.map((l) => (
            <a key={l.label} className="hover:text-foreground" href={l.href}>
              {l.label}
            </a>
          ))}
        </span>
      </footer>
    </main>
  );
}
