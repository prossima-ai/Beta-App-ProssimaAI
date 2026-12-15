import path from "path";
import { defineConfig } from "vitest/config";

// Minimal config for the pure config-guard tests ONLY — the CORS allowlist
// test and the Datadog wiring guard (same rationale as
// vitest.urlparser.config.mjs): the default vite.config.mjs globalSetup
// demands a live test database that a pure filesystem test must not need.
//
// Use it with:
//   npx vitest --config vitest.cors.config.mjs --run
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["config/cors.test.ts", "config/datadog_guard.test.ts"],
    passWithNoTests: false,
  },
  resolve: {
    alias: {
      "@app": path.resolve(__dirname, "./"),
    },
  },
});
