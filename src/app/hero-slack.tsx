"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The hero's Slack window: someone asks for a clip, shipmas reacts and watches the PR, the PR merges, the
// clip lands in the thread and a card asks to post it. The button approves it (or it approves itself after
// a moment), then replays the whole thing. With reduced motion it shows the end state.

const TIMES = [0.3, 0.9, 1.6, 3.0, 4.0, 5.0]; // seconds at which phases 1 to 6 start
const APPROVE_AFTER = 3.5; // seconds the card waits before approving itself
const LAST = TIMES.length + 1; // 7: approved and posted

function PrIcon({ merged }: { merged: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={`size-5 shrink-0 fill-none stroke-current stroke-[1.8] ${merged ? "text-[#8957e5]" : "text-[#3fb950]"}`}
    >
      {merged ? (
        <>
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="18" cy="14" r="2.5" />
          <path d="M6 8.5v7M8.3 7.3c4 1 7.4 2.6 9.4 4.3" />
        </>
      ) : (
        <>
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="18" r="2.5" />
          <path d="M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-4" />
        </>
      )}
    </svg>
  );
}

function Shown({
  on,
  children,
  className = "",
}: {
  on: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`transition-all duration-500 ease-out motion-reduce:transition-none ${on ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"} ${className}`}
    >
      {children}
    </div>
  );
}

function Reaction({ on, children }: { on: boolean; children: string }) {
  return (
    <span
      className={`rounded-full border border-border px-2 py-0.5 text-xs transition-all duration-300 ease-out motion-reduce:transition-none ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
    >
      {children} 1
    </span>
  );
}

function Header({
  name,
  time,
  app,
}: {
  name: string;
  time: string;
  app?: boolean;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-medium">{name}</span>
      {app && (
        <span className="rounded bg-foreground/10 px-1.5 text-[11px] text-muted">
          App
        </span>
      )}
      <span className="text-xs text-muted">{time}</span>
    </div>
  );
}

function ShipmasAvatar() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static app icon
    <img
      src="/icon-192.png"
      alt=""
      className="size-9 shrink-0 rounded-lg bg-black"
    />
  );
}

export function HeroSlack() {
  const [phase, setPhase] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const play = useCallback(() => {
    clear();
    timers.current.push(setTimeout(() => setPhase(0), 0));
    TIMES.forEach((t, i) =>
      timers.current.push(setTimeout(() => setPhase(i + 1), t * 1000)),
    );
    timers.current.push(
      setTimeout(() => setPhase(LAST), (TIMES.at(-1)! + APPROVE_AFTER) * 1000),
    );
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timers.current.push(setTimeout(() => setPhase(LAST), 0));
      return clear;
    }
    play();
    return clear;
  }, [play]);

  const merged = phase >= 4;
  const posted = phase >= LAST;
  const waiting = phase === 6;

  return (
    <div className="relative pb-24 sm:pb-16">
      <div className="overflow-hidden rounded-xl border border-border bg-background text-sm shadow-2xl shadow-black/20">
        <div className="relative flex items-center border-b border-border px-4 py-3">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-3 rounded-full bg-[#ff5f57]" />
            <span className="size-3 rounded-full bg-[#febc2e]" />
            <span className="size-3 rounded-full bg-[#28c840]" />
          </div>
          <span className="absolute inset-x-0 text-center text-muted">
            # eng
          </span>
        </div>
        <div className="flex min-h-[26rem] flex-col gap-5 p-5">
          <Shown on={phase >= 1} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-foreground/10 font-medium"
            >
              A
            </span>
            <div className="flex flex-col gap-1">
              <Header name="Alex" time="10:02 AM" />
              <p>
                <span className="rounded bg-accent/15 px-0.5 text-accent">
                  @shipmas
                </span>{" "}
                clip acme/app#482 when it merges
              </p>
              <div className="flex gap-1.5">
                <Reaction on={phase >= 2}>🎅</Reaction>
                <Reaction on={posted}>🎁</Reaction>
              </div>
            </div>
          </Shown>

          <Shown on={phase >= 3} className="flex gap-3">
            <ShipmasAvatar />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Header name="shipmas" time="10:02 AM" app />
              <p>Watching it. I&rsquo;ll make the clip when it merges.</p>
              <div className="flex items-start gap-3 rounded-lg border border-border px-3.5 py-3">
                <PrIcon merged={merged} />
                <div className="flex min-w-0 flex-col">
                  <span className="font-medium">Faster cold starts</span>
                  <span className="truncate text-xs text-muted">
                    acme/app#482 · <span className="text-[#3fb950]">+84</span>{" "}
                    <span className="text-[#f85149]">−12</span> ·{" "}
                    {merged ? "merged by Sam" : "open"}
                  </span>
                </div>
              </div>
            </div>
          </Shown>

          <Shown on={phase >= 5} className="flex gap-3">
            <ShipmasAvatar />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Header name="shipmas" time="11:04 AM" app />
              <p>Merged. Here&rsquo;s the clip:</p>
              <div className="relative w-full max-w-72 overflow-hidden rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element -- static poster */}
                <img
                  src="/clip-thumb.jpg"
                  alt="A frame of a launch clip: a pipeline from PR merged to Clip"
                  className="aspect-video w-full bg-black object-cover"
                />
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-10 place-items-center rounded-full bg-white/90 text-black">
                    <svg
                      viewBox="0 0 24 24"
                      className="ml-0.5 size-4 fill-current"
                      aria-hidden
                    >
                      <path d="M7 4v16l13-8z" />
                    </svg>
                  </span>
                </span>
              </div>
            </div>
          </Shown>
        </div>
      </div>

      {/* The approval card, floating over the window's lower left corner. */}
      <Shown
        on={phase >= 6}
        className="absolute bottom-0 left-0 w-[min(22rem,90%)] sm:-left-8"
      >
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 text-sm shadow-2xl shadow-black/40">
          <span className="flex items-center gap-2 font-mono text-xs text-muted">
            <PrIcon merged /> acme/app#482
          </span>
          <span className="font-medium">
            {posted ? "Posted to #launches" : "Post this clip to #launches?"}
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1">
              <span className="size-2 rounded-full bg-[#3fb950]" /> Rendered
            </span>
            <span className="rounded-md border border-border px-2 py-1">
              12 s · 1080p
            </span>
            <span className="text-muted">
              {posted ? "Approved by Alex" : "Waiting for approval"}
            </span>
          </div>
          <div className="flex gap-2 border-t border-border pt-3 text-xs font-medium">
            <span
              className={`rounded-md px-3 py-1 transition-colors ${posted ? "bg-foreground text-background" : "border border-border"}`}
            >
              Approve
            </span>
            <span className="rounded-md border border-border px-3 py-1">
              Deny
            </span>
          </div>
        </div>
      </Shown>

      <button
        type="button"
        onClick={() => (waiting ? setPhase(LAST) : play())}
        className="absolute right-2 bottom-2 flex items-center gap-2 text-sm font-medium hover:text-accent sm:bottom-3"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5 fill-none stroke-current stroke-[1.6]"
          aria-hidden
        >
          <circle cx="12" cy="12" r="9.5" />
          <path d="M10 8.5v7l5.5-3.5z" className="fill-current" />
        </svg>
        {waiting ? "Approve clip" : "Replay"}
      </button>
    </div>
  );
}
