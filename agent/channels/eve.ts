import { eveChannel } from "eve/channels/eve";
import { localDev, placeholderAuth, vercelOidc } from "eve/channels/auth";

const oidc = vercelOidc();
const local = localDev();
const placeholder = placeholderAuth();

export default eveChannel({
  auth: [
    // Lets the eve TUI and your Vercel deployments reach the deployed agent.
    oidc,
    // Open on localhost for `eve dev`, the REPL and `eve eval`; ignored in production.
    // Only this local caller may replace tools with stubs (evals/), never a deployed caller.
    async (request) => {
      const caller = await local(request);
      return caller ? { ...caller, allowToolStubs: true } : null;
    },
    // This placeholder will not allow browser requests in production.
    // Replace it with your app's auth provider, like Auth.js or Clerk,
    // or use none() for a public demo.
    placeholder,
  ],
});
