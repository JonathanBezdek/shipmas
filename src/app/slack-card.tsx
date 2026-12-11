"use client";

import { useEffect, useRef, useState } from "react";

// A Slack thread drawn in the site's own tokens, for the steps of "How it works". Each message (and each
// reaction) has a step; once the card scrolls into view they come in one after another. With reduced
// motion everything is there from the start.

export type Reaction = { emoji: string; count?: number; step: number };

export type ThreadMessage = {
  who: "shipmas" | "person";
  name: string;
  time: string;
  step: number;
  body: React.ReactNode;
  reactions?: Reaction[];
};

const STEP = 0.8;
const delay = (step: number) => ({ animationDelay: `${step * STEP}s` });

export function Mention({ children }: { children: React.ReactNode }) {
  return <span className="text-accent">{children}</span>;
}

export function ClipFile({
  name,
  poster,
  alt,
}: {
  name: string;
  poster: string;
  alt: string;
}) {
  return (
    <div className="mt-1 flex max-w-xs flex-col overflow-hidden rounded-md border border-border">
      {/* eslint-disable-next-line @next/next/no-img-element -- static poster */}
      <img
        src={poster}
        alt={alt}
        className="aspect-video w-full bg-black object-cover"
      />
      <span className="border-t border-border px-2.5 py-1.5 font-mono text-xs text-muted">
        {name}
      </span>
    </div>
  );
}

/** Approve and Deny; with `pressed`, Approve gets pressed at that step. */
export function Buttons({ pressed }: { pressed?: number }) {
  return (
    <div className="mt-1.5 flex gap-2">
      <span
        className={`rounded-md border border-border px-3 py-1 text-xs font-medium ${pressed === undefined ? "" : "slack-press"}`}
        style={pressed === undefined ? undefined : delay(pressed)}
      >
        Approve
      </span>
      <span className="rounded-md border border-border px-3 py-1 text-xs font-medium">
        Deny
      </span>
    </div>
  );
}

function Avatar({ who, name }: { who: ThreadMessage["who"]; name: string }) {
  if (who === "shipmas") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static app icon
      <img
        src="/icon-192.png"
        alt=""
        className="size-7 shrink-0 rounded-md bg-black"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-7 shrink-0 items-center justify-center rounded-md bg-foreground/10 text-xs font-medium"
    >
      {name[0]}
    </span>
  );
}

export function SlackThread({
  channel,
  messages,
}: {
  channel: string;
  messages: ThreadMessage[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPlay(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-play={play || undefined}
      className="slack-card flex flex-col rounded-lg border border-border text-sm"
    >
      <div className="flex items-baseline gap-2 border-b border-border px-4 py-2.5">
        <span className="font-medium">Thread</span>
        <span className="font-mono text-xs text-muted">{channel}</span>
      </div>
      <ol className="flex flex-col gap-4 p-4">
        {messages.map((m, i) => (
          <li key={i} className="slack-msg flex gap-2.5" style={delay(m.step)}>
            <Avatar who={m.who} name={m.name} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex items-baseline gap-2">
                <span className="font-medium">{m.name}</span>
                {m.who === "shipmas" && (
                  <span className="rounded border border-border px-1 font-mono text-[10px] uppercase text-muted">
                    App
                  </span>
                )}
                <span className="text-xs text-muted">{m.time}</span>
              </div>
              <div className="leading-relaxed">{m.body}</div>
              {m.reactions && (
                <div className="mt-1 flex gap-1.5">
                  {m.reactions.map((r) => (
                    <span
                      key={r.emoji}
                      className="slack-reaction rounded-full border border-border px-2 py-0.5 text-xs"
                      style={delay(r.step)}
                    >
                      {r.emoji} {r.count ?? 1}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
