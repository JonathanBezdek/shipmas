import { defineAgent } from "eve";

export default defineAgent({
  // Vision is required: the self-check looks at the rendered stills.
  model: "anthropic/claude-sonnet-5.5",
  reasoning: "medium",
});
