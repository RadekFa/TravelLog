/// <reference types="vitest" />

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import { searchForWorkspaceRoot } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // test quizCapitals.test.ts porovnává překlady s názvy hlavních měst na serveru (jen tahle složka mimo projekt)
      allow: [searchForWorkspaceRoot(process.cwd()), "../travel-log-backend/src/main/resources/quiz"],
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    // UI scénáře v e2e/ spouští Playwright, ne Vitest
    exclude: ["node_modules/**", "dist/**", "e2e/**"],
  },
});
