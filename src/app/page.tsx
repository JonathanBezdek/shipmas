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
    <>
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG logo */}
          <img
            src="/brand/shipmas-lockup-light.svg"
            alt="shipmas"
            width={124}
            height={24}
            className="h-6 w-auto dark:hidden"
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG logo */}
          <img
            src="/brand/shipmas-lockup-dark.svg"
            alt="shipmas"
            width={124}
            height={24}
            className="hidden h-6 w-auto dark:block"
          />
          <nav className="flex items-center gap-6 text-sm text-muted">
            <a className="hover:text-foreground" href="#how-it-works">
              How it works
            </a>
            <a
              className="hover:text-foreground"
              href="https://x.com/jonibezdek"
            >
              X
            </a>
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-24 px-6 pb-24">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
        />
        <section className="flex flex-col">
          <div className="relative flex flex-col items-center gap-6 border-x border-b border-border px-6 py-20 text-center sm:py-28">
            {["-left-[5px] -bottom-[5px]", "-right-[5px] -bottom-[5px]"].map(
              (pos) => (
                <svg
                  key={pos}
                  aria-hidden
                  viewBox="0 0 9 9"
                  className={`absolute size-[9px] text-muted ${pos}`}
                >
                  <path d="M4.5 0v9M0 4.5h9" stroke="currentColor" />
                </svg>
              ),
            )}
            <h1 className="max-w-4xl text-balance text-[40px] leading-[1.1] font-semibold tracking-[-0.04em] sm:text-[64px] sm:leading-[1.05]">
              Merge a PR, get a launch clip
            </h1>
            <p className="max-w-xl text-lg text-muted">
              A short video of every merged pull request, posted to Slack.
            </p>
            <div className="mt-4">
              <HeroStart />
            </div>
          </div>
          <div className="border-x border-b border-border p-2 sm:p-3">
            <video
              className="aspect-video w-full rounded-md bg-black"
              src="/example-clip.mp4"
              poster="/example-clip-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              aria-label="A shipmas clip: the advent intro opens December 11th, then merge a PR, get a clip; from a Slack mention to a launch post; the files the pull request changed; the PR card going to merged."
            />
          </div>
        </section>

        <section
          id="how-it-works"
          className="grid scroll-mt-24 items-start gap-12 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0"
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
                  <span className="text-sm text-muted tabular-nums">
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-semibold">{step.title}</h3>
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
    </>
  );
}
