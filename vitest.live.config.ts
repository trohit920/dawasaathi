/**
 * @file Vitest configuration for live tests that call paid external APIs.
 * Run only through `npm run test:live`; never part of the default suite.
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const LIB_DIR = fileURLToPath(new URL("./lib", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@/lib": LIB_DIR } },
  test: {
    name: "live",
    environment: "node",
    include: ["tests/live/**/*.live.test.ts"],
    testTimeout: 60_000,
  },
});
