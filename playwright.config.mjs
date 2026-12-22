import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    browserName: "chromium",
    baseURL: "http://127.0.0.1:8001",
    viewport: { width: 1100, height: 600 },
  },
  webServer: {
    command: "python3 -m http.server 8001 --bind 127.0.0.1",
    url: "http://127.0.0.1:8001/index.html",
  },
});
