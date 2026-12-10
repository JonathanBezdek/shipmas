"use client";

import { useEffect, useRef, useState } from "react";

// A Slack thread in #launches, shown on the landing page: someone asks for a clip, shipmas picks it up (🎅),
// watches the PR, posts the clip after the merge, and the request gets its 🎁 once the clip is posted.
// The messages come in one after another when the card scrolls into view; with reduced motion they're all there.

type Message = {
  who: "person" | "shipmas" | "teammate";
  name: string;
  time: string;
  body: React.ReactNode;
  reactions?: { emoji: string; at: number }[];
};

const Mention = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded bg-[#1d9bd1]/15 px-0.5 text-[#1d9bd1]">
    {children}
  </span>
);

const MESSAGES: Message[] = [
  {
    who: "person",
    name: "Alex",
    time: "9:14 AM",
    body: (
      <>
        <Mention>@shipmas</Mention> clip acme/app#482 when it merges
      </>
    ),
    reactions: [
      { emoji: "🎅", at: 1 },
      { emoji: "🎁", at: 4 },
    ],
  },
  {
    who: "shipmas",
    name: "shipmas",
    time: "9:14 AM",
    body: (
      <>
        PR #482 (&ldquo;Faster cold starts&rdquo;) is still open, so I&rsquo;m
        watching it. When it merges I&rsquo;ll make the clip and ask you before
        anything is posted.
      </>
    ),
  },
  {
    who: "shipmas",
    name: "shipmas",
    time: "11:02 AM",
    body: (
      <div className="flex flex-col gap-2">
        <span>Merged. Here&rsquo;s the clip for acme/app#482:</span>
        {/* eslint-disable-next-line @next/next/no-img-element -- static poster */}
        <img
          src="/example-clip-poster.jpg"
          alt="The first frame of a launch clip"
          className="aspect-video w-full max-w-sm rounded-md border border-white/10 object-cover"
        />
        <span className="text-white/60">Post this clip to #launches?</span>
        <div className="flex gap-2">
          <span className="rounded border border-[#2bac76] bg-[#2bac76] px-3 py-1 text-sm font-medium text-white">
            Approve
          </span>
          <span className="rounded border border-white/20 px-3 py-1 text-sm font-medium">
            Deny
          </span>
        </div>
      </div>
    ),
  },
  {
    who: "teammate",
    name: "Sam",
    time: "11:05 AM",
    body: <>Approved. That one goes in the changelog too 🎄</>,
  },
];

function Avatar({ who, name }: { who: Message["who"]; name: string }) {
  if (who === "shipmas") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static app icon
      <img
        src="/icon-192.png"
        alt=""
        className="size-9 shrink-0 rounded-md bg-black"
      />
    );
  }
  const bg = who === "person" ? "bg-[#3291ff]" : "bg-[#8e4ec6]";
  return (
    <span
      aria-hidden
      className={`flex size-9 shrink-0 items-center justify-center rounded-md text-sm font-semibold text-white ${bg}`}
    >
      {name[0]}
    </span>
  );
}

/** Seconds between messages, and when the n-th step of the thread shows. */
const STEP = 0.9;

export function SlackCard() {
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
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-play={play || undefined}
      className="slack-card overflow-hidden rounded-xl border border-white/10 bg-[#1a1d21] text-[15px] leading-relaxed text-[#d1d2d3]"
    >
      <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3.5">
        <SlackMark />
        <span className="text-white/50">#</span>
        <span className="font-medium text-white">launches</span>
      </div>
      <ol className="flex flex-col gap-4 px-5 py-5">
        {MESSAGES.map((m, i) => (
          <li
            key={i}
            className="slack-msg flex gap-3"
            style={{ animationDelay: `${i * STEP}s` }}
          >
            <Avatar who={m.who} name={m.name} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex items-baseline gap-2">
                <span className="font-semibold text-white">{m.name}</span>
                {m.who === "shipmas" && (
                  <span className="rounded bg-white/10 px-1 text-[11px] font-medium tracking-wide text-white/60">
                    AGENT
                  </span>
                )}
                <span className="text-xs text-white/40">{m.time}</span>
              </div>
              <div>{m.body}</div>
              {m.reactions && (
                <div className="mt-1 flex gap-1.5">
                  {m.reactions.map((r) => (
                    <span
                      key={r.emoji}
                      className="slack-reaction flex items-center gap-1 rounded-full border border-[#1d9bd1]/60 bg-[#1d9bd1]/10 px-2 py-0.5 text-xs text-white/80"
                      style={{ animationDelay: `${r.at * STEP + 0.3}s` }}
                    >
                      <span className="text-sm">{r.emoji}</span>1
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

function SlackMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path
        fill="#E01E5A"
        d="M5.04 15.16a2.53 2.53 0 0 1-2.52 2.53A2.53 2.53 0 0 1 0 15.16a2.53 2.53 0 0 1 2.52-2.52h2.52zm1.27 0a2.53 2.53 0 0 1 2.52-2.52 2.53 2.53 0 0 1 2.52 2.52v6.32A2.53 2.53 0 0 1 8.83 24a2.53 2.53 0 0 1-2.52-2.52z"
      />
      <path
        fill="#36C5F0"
        d="M8.83 5.04a2.53 2.53 0 0 1-2.52-2.52A2.53 2.53 0 0 1 8.83 0a2.53 2.53 0 0 1 2.52 2.52v2.52zm0 1.27a2.53 2.53 0 0 1 2.52 2.52 2.53 2.53 0 0 1-2.52 2.52H2.52A2.53 2.53 0 0 1 0 8.83a2.53 2.53 0 0 1 2.52-2.52z"
      />
      <path
        fill="#2EB67D"
        d="M18.96 8.83a2.53 2.53 0 0 1 2.52-2.52A2.53 2.53 0 0 1 24 8.83a2.53 2.53 0 0 1-2.52 2.52h-2.52zm-1.27 0a2.53 2.53 0 0 1-2.52 2.52 2.53 2.53 0 0 1-2.52-2.52V2.52A2.53 2.53 0 0 1 15.17 0a2.53 2.53 0 0 1 2.52 2.52z"
      />
      <path
        fill="#ECB22E"
        d="M15.17 18.96a2.53 2.53 0 0 1 2.52 2.52A2.53 2.53 0 0 1 15.17 24a2.53 2.53 0 0 1-2.52-2.52v-2.52zm0-1.27a2.53 2.53 0 0 1-2.52-2.52 2.53 2.53 0 0 1 2.52-2.52h6.31A2.53 2.53 0 0 1 24 15.17a2.53 2.53 0 0 1-2.52 2.52z"
      />
    </svg>
  );
}
