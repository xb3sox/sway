import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "SWAY",
    description:
      "Your AI dating companion — triage, drafts and match insights, fully local.",
    permissions: ["storage", "sidePanel"],
    host_permissions: [
      "https://tinder.com/*",
      "https://*.tinder.com/*",
      // Match photos (Tinder CDN), read only for opt-in photo openers.
      "https://images-ssl.gotndr1.com/*",
      "http://localhost:11434/*",
    ],
    // Cloud AI endpoints the user configures — requested at settings-save
    // time, not installed up front (least privilege).
    optional_host_permissions: ["https://*/*"],
    action: { default_title: "Open SWAY" },
    side_panel: { default_path: "/sidepanel.html" },
    minimum_chrome_version: "116",
  },
  // Keep the tester zip name stable (the package is named "extension").
  zip: { artifactTemplate: "sway-{{version}}-{{browser}}.zip" },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
