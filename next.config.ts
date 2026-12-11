import type { NextConfig } from "next";
import { withEve } from "eve/next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The React Compiler, run by its native Rust port inside Turbopack (no Babel plugin to install).
  reactCompiler: true,
  experimental: {
    turbopackRustReactCompiler: true,
    // Go Route Handlers: src/app/advent.svg/route.go. Needs Go 1.24+ for `next dev` and `next build`.
    goRoutes: true,
    // Dev only: request timelines in the overlay, `npm run insights` and the dev MCP's
    // get_request_insights, so an agent can be asked for the slowest requests.
    requestInsights: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withEve(nextConfig);
