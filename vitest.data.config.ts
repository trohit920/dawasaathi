/**
 * @file Vitest configuration for tests that need a local catalogue snapshot.
 * Run only through `npm run test:data`; the snapshot is gitignored and absent in CI.
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const LIB_DIR = fileURLToPath(new URL("./lib", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@/lib": LIB_DIR } },
  test: {
    name: "data",
    environment: "node",
    include: ["tests/data/**/*.data.test.ts"],
    testTimeout: 120_000,
  },
});
