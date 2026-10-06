/**
 * @file Bundles the server into dist/server.js with esbuild (matcher vocabulary is
 * inlined; the SDK and zod stay runtime dependencies). No catalogue data is bundled.
 */
import { build } from "esbuild";

await build({
  entryPoints: ["src/server.ts"],
  outfile: "dist/server.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["@modelcontextprotocol/sdk", "zod"],
  banner: { js: "#!/usr/bin/env node" },
  legalComments: "none",
});
