"use client";

import { useEffect, useRef, useState } from "react";

// Step 1 of "How it works": a small thread in the site's own look. Someone asks, shipmas reacts 🎅 and
// answers, and the 🎁 lands once the clip is posted. The lines come in one after another when the card
// scrolls into view; with reduced motion they're all there.

const STEP = 0.8;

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
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const at = (step: number) => ({ animationDelay: `${step * STEP}s` });

  return (
    <div
      ref={ref}
      data-play={play || undefined}
      className="slack-card flex flex-col gap-3 rounded-lg border border-border p-4 text-sm"
    >
      <span className="font-mono text-xs text-muted"># launches</span>
      <div className="slack-msg flex flex-col gap-1.5" style={at(0)}>
        <p>
          <span className="text-accent">@shipmas</span> clip acme/app#482
        </p>
        <div className="flex gap-1.5">
          {[
            { emoji: "🎅", step: 1 },
            { emoji: "🎁", step: 2.5 },
          ].map((r) => (
            <span
              key={r.emoji}
              className="slack-reaction rounded-full border border-border px-2 py-0.5 text-xs"
              style={{ animationDelay: `${r.step * STEP + 0.2}s` }}
            >
              {r.emoji} 1
            </span>
          ))}
        </div>
      </div>
      <div className="slack-msg flex items-start gap-2" style={at(1.5)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static app icon */}
        <img
          src="/icon-192.png"
          alt=""
          className="mt-0.5 size-5 shrink-0 rounded bg-black"
        />
        <p className="text-muted">Watching it. Clip on merge.</p>
      </div>
    </div>
  );
}
