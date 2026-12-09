import { defineSandbox } from "eve/sandbox";
import { VercelSandbox } from "eve/sandbox/vercel";

// Every clip renders here: the film engine in workspace/renderer/ drives headless Chromium frame by frame
// and pipes the frames to ffmpeg. `prepare` runs once per snapshot, at build time, so sessions start with
// ffmpeg, Chromium and the renderer's packages already installed.
const steps = [
  "sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg",
  "cd /workspace/renderer && npm ci --no-audit --no-fund",
  // --with-deps installs Chromium's system libraries with apt (passwordless sudo in the default image).
  "cd /workspace/renderer && npx playwright install --with-deps chromium",
  // Fail the build here, not in the first session, if Chromium can't start.
  `cd /workspace/renderer && node -e "import('playwright').then(async ({ chromium }) => { const b = await chromium.launch(); console.log('chromium', b.version()); await b.close(); })"`,
];

export const environment = VercelSandbox.environment({
  prepare: async (sandbox) => {
    for (const command of steps) {
      const result = await sandbox.run({ command });
      if (result.exitCode !== 0) {
        throw new Error(
          `Sandbox setup failed: ${command}\n${result.stderr || result.stdout}`,
        );
      }
    }
  },
});

// Rendering is CPU bound: one Chromium tab plus x264. More vCPUs shorten every clip.
export default defineSandbox(() =>
  environment.open({ resources: { vcpus: 4 } }),
);
