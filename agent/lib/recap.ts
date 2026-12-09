// The daily recap: one clip each morning of the pull requests merged since the last recap.

/** Blob pathname that remembers when the last recap was posted, so the next one starts there. */
const LAST_RECAP = "recaps/last.json";

/** Hours a recap looks back when none was posted before. */
export const FIRST_RECAP_HOURS = 24;

export async function lastRecapAt(): Promise<Date | null> {
  const { head } = await import("@vercel/blob");
  const blob = await head(LAST_RECAP).catch(() => null);
  if (!blob) return null;
  const res = await fetch(`${blob.url}?t=${Date.now()}`);
  if (!res.ok) return null;
  const { until } = (await res.json()) as { until?: string };
  return until ? new Date(until) : null;
}

export async function recordRecap(until: Date, clipId: string) {
  const { put } = await import("@vercel/blob");
  await put(
    LAST_RECAP,
    JSON.stringify({ until: until.toISOString(), clipId }),
    {
      access: "public",
      contentType: "application/json",
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    },
  );
}

/** The recap's clip id for a day, e.g. recap-2026-12-10. One per day, so a replayed run can't post twice. */
export const recapClipId = (day: Date) =>
  `recap-${day.toISOString().slice(0, 10)}`;
