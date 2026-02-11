import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    testTimeout: 15000,
    typecheck: {
      tsconfig: "./tsconfig.test.json",
    },
  },
});
