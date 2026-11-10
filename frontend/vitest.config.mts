import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    css: true,
    // Playwright end-to-end tests live in e2e/ and run with `npm run test:e2e`
    exclude: ["e2e/**", "node_modules/**"],
  },
});
