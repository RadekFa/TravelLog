/// <reference types="vitest" />

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    // UI scénáře v e2e/ spouští Playwright, ne Vitest
    exclude: ["node_modules/**", "dist/**", "e2e/**"],
  },
});
