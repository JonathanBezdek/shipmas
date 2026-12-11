// next ships no "exports" map, so Node's ESM resolver can't find `next/server`
// without its file extension. Bundlers (and Next.js itself) can. This hook adds
// the extension for the tests only.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server")
      return nextResolve("next/server.js", context);
    return nextResolve(specifier, context);
  },
});
