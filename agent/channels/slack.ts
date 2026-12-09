import { connectSlackCredentials } from "@vercel/connect/eve";
import { slackChannel } from "eve/channels/slack";

// Mention @shipmas in a channel or DM it. Each thread is one session; the clip, the approval and the
// merge wake-up all land in that thread.
export default slackChannel({
  credentials: connectSlackCredentials("slack/shipmas"),
});
