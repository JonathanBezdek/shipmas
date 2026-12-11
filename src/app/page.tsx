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
  {
    label: "Website",
    href: "https://www.jonathan.berlin",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4 fill-none stroke-current stroke-[1.6]"
        aria-hidden
      >
        <circle cx="12" cy="12" r="9.5" />
        <path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5s1.3-6.7 3.9-9.5z" />
      </svg>
    ),
  },
  {
    label: "X",
    href: "https://x.com/jonibezdek",
    icon: (
      <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden>
        <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77zm-1.08 16.17h1.7L7.4 4.73H5.58z" />
      </svg>
    ),
  },
  {
    label: "GitHub",
    href: "https://github.com/JonathanBezdek",
    icon: (
      <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden>
        <path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.8c-2.92.63-3.54-1.4-3.54-1.4-.48-1.22-1.17-1.55-1.17-1.55-.95-.65.08-.64.08-.64 1.05.08 1.6 1.08 1.6 1.08.94 1.6 2.46 1.14 3.06.87.1-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.18 0-1.15.41-2.08 1.08-2.82-.1-.27-.47-1.34.1-2.78 0 0 .88-.29 2.89 1.08a10 10 0 0 1 5.26 0c2-1.37 2.88-1.08 2.88-1.08.58 1.44.21 2.51.1 2.78.68.74 1.08 1.67 1.08 2.82 0 4.02-2.45 4.9-4.79 5.17.38.33.71.97.71 1.96v2.9c0 .28.19.61.73.5A10.5 10.5 0 0 0 12 1.5z" />
      </svg>
    ),
  },
];

function SocialLinks() {
  return (
    <span className="flex items-center gap-4">
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          aria-label={l.label}
          title={l.label}
          className="text-muted transition-colors hover:text-foreground"
        >
          {l.icon}
        </a>
      ))}
    </span>
  );
}

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          {/* One logo per colour scheme; <picture> downloads only the one it shows. */}
          <picture>
            <source
              srcSet="/brand/shipmas-lockup-dark.svg"
              media="(prefers-color-scheme: dark)"
            />
            <img
              src="/brand/shipmas-lockup-light.svg"
              alt="shipmas"
              width={124}
              height={24}
              className="h-6 w-auto"
            />
          </picture>
          <nav className="flex items-center gap-6 text-sm text-muted">
            <a className="hover:text-foreground" href="#how-it-works">
              How it works
            </a>
            <SocialLinks />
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
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn per request by a Go Route Handler */}
            <img
              src="/advent.svg"
              alt="Today's door of the shipmas advent calendar"
              height={28}
              className="h-7 w-auto"
            />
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
          <SocialLinks />
        </footer>
      </main>
    </>
  );
}
