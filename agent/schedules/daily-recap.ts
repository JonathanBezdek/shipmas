import { defineSchedule } from "eve/schedules";

// Every morning at 8:00 (SHIPMAS_RECAP_TIMEZONE, default Europe/Berlin, read at build time): one clip of
// everything merged since the last recap, posted to the launch channel. Nothing merged, nothing posted.
export default defineSchedule({
  cron: "0 8 * * *",
  timezone: process.env.SHIPMAS_RECAP_TIMEZONE ?? "Europe/Berlin",
  content: [
    "Make today's daily recap.",
    "Follow the daily recap flow in your instructions: list_merged_pulls, and if nothing was merged stop without posting.",
    "Otherwise read the pull requests you will show, write a recap clip with the clip-style skill (format recap),",
    "check the stills, render, publish_clip and post_recap.",
  ].join(" "),
});
