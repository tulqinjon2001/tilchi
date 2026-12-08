import { defineConfig } from "vitest/config";
import path from "node:path";

/** AI quality checks: real model calls, so they cost quota and are not part of `test` or CI. */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["evals/**/*.eval.ts"],
    globalSetup: ["./evals/setup.ts"],
    testTimeout: 600_000,
    fileParallelism: false, // the free tier allows few requests per minute
  },
});
