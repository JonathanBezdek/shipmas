# shipclip design

shipclip's own look, built the way Vercel builds on-brand work: one set of tokens and type, written down once, read by every person and agent that makes a page, a report or a clip.

shipclip is not a Vercel product. It uses Geist (open source, `geist` on npm) and a neutral palette, but never the Vercel logo, wordmark or voice. For the method, see Vercel's own guide at https://vercel.com/design.md; that file is for Vercel-authored artifacts, so take its principles (restraint, real evidence, one grid, scale per canvas), not its branding.

## Type

- Geist Sans for everything people read, Geist Mono for code, commit hashes, PR numbers and file names.
- Loaded from the `geist` package (`geist/font/sans`, `geist/font/mono`) in `src/app/layout.tsx`; Tailwind's `font-sans` and `font-mono` point at them.
- Two or three sizes per screen. Weight 400 for text, 500 or 600 for headings; no bold walls.

## Color

Tokens live in `src/app/globals.css` and switch with the system's light or dark mode.

| Token        | Light     | Dark      | Use                                    |
| ------------ | --------- | --------- | -------------------------------------- |
| `background` | `#ffffff` | `#0a0a0a` | page                                   |
| `foreground` | `#171717` | `#ededed` | text                                   |
| `muted`      | `#666666` | `#a1a1a1` | supporting text                        |
| `border`     | `#ebebeb` | `#2e2e2e` | lines and dividers                     |
| `accent`     | `#0070f3` | `#3291ff` | one highlight per screen, links, focus |

Neutral first. The accent marks one thing at a time; never a background fill for large areas, never gradients.

## Rules

- Say one thing per screen or scene. Cut copy before shrinking type.
- Show the real thing (the merged diff, the real number) instead of decoration or stock imagery.
- No hype words, no invented numbers.
- Motion (the clips): short, hard cuts or quick ease-outs, no bounces.

## Code style

Prettier with its defaults (`npm run format`) and Next.js's ESLint config (`npm run lint`). `@vercel/style-guide` is not used: its last release supports ESLint 8, TypeScript 5 and Next.js 14 at most, and this project runs Next.js 16 with ESLint 10.
