"use client";

import { useState } from "react";
import { SETUP_PROMPT } from "@/lib/agent-docs";

// One copy box: a prompt that has a coding agent set shipmas up (the box shows its first words), and an
// arrow that scrolls down to How it works.

export function HeroStart() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_PROMPT);
    } catch {
      return; // no clipboard (an insecure page or a denied permission): nothing to confirm
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm text-muted">Paste this into your agent</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={copy}
          className="flex h-12 min-w-0 items-center gap-3 rounded-full border border-border px-5 font-mono text-sm hover:border-foreground/40"
          aria-label="Copy the setup prompt"
        >
          <span className="text-muted">&gt;</span>
          <span className="truncate">Set up shipmas for my team…</span>
          <span className="shrink-0 text-muted">
            {copied ? (
              "Copied"
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="size-4 fill-none stroke-current stroke-[1.8]"
                aria-hidden
              >
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </svg>
            )}
          </span>
        </button>
        <a
          href="#how-it-works"
          aria-label="How it works"
          onClick={(e) => {
            const target = document.getElementById("how-it-works");
            if (!target) return;
            e.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className="grid size-12 shrink-0 place-items-center rounded-full border border-border text-muted hover:border-foreground/40 hover:text-foreground"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current stroke-2"
            aria-hidden
          >
            <path d="M12 5v14M6 13l6 6 6-6" />
          </svg>
        </a>
      </div>
    </div>
  );
}
