// Where a clip lives: in the session's sandbox while it is being made, then in Vercel Blob.

/** Sandbox directory of one clip, relative to /workspace. */
export const clipDir = (clipId: string) => `clips/${clipId}`;
export const clipVideo = (clipId: string) => `${clipDir(clipId)}/clip.mp4`;
export const clipScriptPath = (clipId: string) =>
  `${clipDir(clipId)}/clip.json`;

/** Blob pathnames. Fixed names, so a replayed step overwrites instead of duplicating. */
export const blobVideo = (clipId: string) => `clips/${clipId}/clip.mp4`;
export const blobScript = (clipId: string) => `clips/${clipId}/clip.json`;
export const blobPosted = (clipId: string) => `clips/${clipId}/posted.json`;

export const CLIP_ID = /^[a-z0-9-]{6,64}$/;

/** A short id that sorts by time: base36 milliseconds plus four random characters. */
export function newClipId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const LAUNCH_CHANNEL_NAME =
  process.env.SHIPCLIP_LAUNCH_CHANNEL_NAME ?? "#launches";
