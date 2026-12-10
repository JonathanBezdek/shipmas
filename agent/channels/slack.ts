import {
  defaultSlackAuth,
  slackChannel,
  type SlackInboundMessageContext,
  type SlackMessage,
} from "eve/channels/slack";
import { shipmasSlackCredentials } from "../lib/slack-credentials";
import { REACTIONS, reactInSlack } from "../lib/slack-upload";

// Mention @shipmas in a channel or DM it. Each thread is one session; the clip, the approval and the
// merge wake-up all land in that thread. shipmas reacts 🎅 to a message it picks up.
const pickUp = async (
  ctx: SlackInboundMessageContext,
  message: SlackMessage,
) => {
  const auth = defaultSlackAuth(message, ctx);
  if (!ctx.edit) {
    await reactInSlack(
      { channelId: message.channelId, ts: message.ts, teamId: message.teamId },
      REACTIONS.picked,
    );
  }
  return { auth };
};

export default slackChannel({
  credentials: shipmasSlackCredentials(),
  onAppMention: pickUp,
  onDirectMessage: pickUp,
});
