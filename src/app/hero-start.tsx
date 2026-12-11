"use client";

import { useState } from "react";

// "For you | For your agent": the line to type in Slack, or a prompt that has a coding agent set shipmas up.
// The copy button copies the whole thing; the box shows its first line.

const SETUP_PROMPT = `Set up shipmas for my team: an eve agent on Vercel that turns merged pull requests into short launch clips in Slack, asks before posting them to our launch channel, and posts one recap clip of everything merged every morning.

Use the shipmas-setup skill in .claude/skills/shipmas-setup of the shipmas code and work through it in order:
1. Deploy the project to Vercel and connect a public Blob store.
2. Connect GitHub with the Vercel Connect connector github/shipmas (triggers to /eve/v1/github), install its app on the repos to watch, and set SHIPMAS_ALLOWED_OWNERS.
3. Connect Slack with slack/shipmas (triggers to /eve/v1/slack) in the workspace that has our launch channel, and check that the connector's workspace ID and trigger destination are right.
4. Have me invite @shipmas to the launch channel, then set SHIPMAS_LAUNCH_CHANNEL and SHIPMAS_LAUNCH_CHANNEL_NAME and redeploy.
5. Make a first clip with "@shipmas clip owner/repo#123" and run the daily recap schedule once.

Check every step before the next one, and tell me exactly what to click when a step needs my browser.`;

const TABS = [
  { id: "you", label: "For you", text: "@shipmas clip owner/repo#123" },
  {
    id: "agent",
    label: "For your agent",
    text: SETUP_PROMPT,
  },
] as const;

export function HeroStart() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("agent");
  const [copied, setCopied] = useState(false);
  const cur = TABS.find((t) => t.id === tab)!;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cur.text);
    } catch {
      return; // no clipboard (an insecure page or a denied permission): nothing to confirm
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex items-center gap-3 text-sm">
        {TABS.map((t, i) => (
          <span key={t.id} className="flex items-center gap-3">
            {i > 0 && <span aria-hidden className="h-4 w-px bg-border" />}
            <button
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={
                tab === t.id
                  ? "text-foreground"
                  : "text-muted hover:text-foreground"
              }
            >
              {t.label}
            </button>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={copy}
          className="flex h-12 max-w-full items-center gap-3 rounded-full border border-border px-5 font-mono text-sm hover:border-foreground/40"
          aria-label={
            tab === "agent" ? "Copy the setup prompt" : "Copy the Slack command"
          }
        >
          <span className="text-muted">{tab === "agent" ? ">" : "$"}</span>
          <span className="truncate">
            {tab === "agent" ? "Set up shipmas for my team…" : cur.text}
          </span>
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
          className="flex h-12 items-center rounded-full bg-foreground px-6 font-medium text-background hover:opacity-90"
        >
          How it works
        </a>
      </div>
      <p className="text-sm text-muted">
        {tab === "agent"
          ? "Paste it into Claude Code or any coding agent with the shipmas code."
          : "Type it in any Slack channel where @shipmas is invited."}
      </p>
    </div>
  );
}
