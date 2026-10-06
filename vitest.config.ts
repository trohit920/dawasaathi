/**
 * @file Vitest configuration for the default (offline) test suite.
 * Library code runs in a node environment and React components in jsdom; live API
 * tests and snapshot-dependent data tests have their own configs and never run here.
 */
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const LIB_DIR = fileURLToPath(new URL("./lib", import.meta.url));
const COMPONENTS_DIR = fileURLToPath(new URL("./components", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@/lib": LIB_DIR, "@/components": COMPONENTS_DIR },
  },
  test: {
    setupFiles: ["./tests/setup/fast-check.ts"],
    projects: [
      {
        extends: true,
        test: {
          name: "lib",
          environment: "node",
          include: ["lib/**/*.test.ts", "scripts/**/*.test.ts", "mcp/src/**/*.test.ts", "media/src/**/*.test.ts", "media/audio/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "components",
          environment: "jsdom",
          include: ["components/**/*.test.tsx", "app/**/*.test.tsx"],
        },
      },
    ],
  },
});
