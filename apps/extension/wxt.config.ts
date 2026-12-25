import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "url";
import { type Plugin, transformWithOxc } from "vite";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "wxt";

import { betaManifest, isBetaBuild } from "./src/config/beta";
import { localeMessages } from "./src/config/listing";

const svgJsxTransformPlugin = (): Plugin => ({
  name: "extension-svg-jsx-transform",
  async transform(code, id) {
    const path = id.split("?")[0] ?? id;

    if (!path.endsWith(".svg")) {
      return null;
    }

    const result = await transformWithOxc(code, id, {
      lang: "jsx",
      jsx: {
        runtime: "classic",
      },
    });

    return {
      code: result.code,
      map: null,
    };
  },
});

const ICONS = Object.fromEntries(
  [16, 32, 48, 128].map((size) => [size, `icons/${size}.png`]),
);

/** Tester build (`pnpm build:beta`): fixed ID, own folder and zip name. */
const BETA_FLAG = process.env.YOVLO_BETA_BUILD;
const BETA_SUFFIX = isBetaBuild(BETA_FLAG) ? "-beta" : "";

export default defineConfig({
  manifest: async () => {
    const { appConfig } = await import("./src/config/app");
    const { optionalSiteHosts, requiredSiteHosts } =
      await import("./src/modules/yovlo/lib/platforms/sites");
    // Sites turned on later: asked on enable (with `scripting`, to run there).
    const siteHosts = optionalSiteHosts();
    const site = URL.canParse(appConfig.url) ? new URL(appConfig.url) : null;
    const hosts = [
      ...(site ? [`${site.protocol}//${site.hostname}/*`] : []),
      // The launch site(s), granted at install.
      ...requiredSiteHosts(),
      // Match photos (Tinder CDN), read only for opt-in photo openers.
      "https://images-ssl.gotndr1.com/*",
    ];
    return {
      ...betaManifest(BETA_FLAG),
      // Store name and summary per language (src/config/listing.ts, STORE.md).
      name: "__MSG_extName__",
      description: "__MSG_extDescription__",
      default_locale: "en",
      permissions: ["storage", "sidePanel", "alarms"],
      ...(siteHosts.length && { optional_permissions: ["scripting"] }),
      host_permissions: hosts,
      // AI the user adds (a hosted provider, their own https endpoint, or a
      // local server: Ollama, LM Studio), asked one site at a time when they
      // add it, never at install. A dev build's site is localhost: Chrome
      // flags a repeat as redundant.
      optional_host_permissions: [
        ...siteHosts,
        "https://*/*",
        "http://localhost/*",
        "http://127.0.0.1/*",
      ].filter((p) => !hosts.includes(p)),
      // Drawn from store-assets/src: a heavier mark for the small sizes.
      icons: ICONS,
      action: { default_title: `Open ${appConfig.name}`, default_icon: ICONS },
      // Chrome and Edge only (DECISIONS.md): no Firefox build or gecko block.
      minimum_chrome_version: "116",
    };
  },
  hooks: {
    "build:publicAssets": async (_wxt, files) => {
      const { appConfig } = await import("./src/config/app");
      files.push(...localeMessages(appConfig.name));
    },
  },
  dev: {
    server: {
      port: 1234,
    },
  },
  // Keep the tester zip name stable (the package is named "extension").
  zip: { artifactTemplate: `yovlo-{{version}}-{{browser}}${BETA_SUFFIX}.zip` },
  srcDir: "src",
  entrypointsDir: "app",
  outDir: "build",
  outDirTemplate: `{{browser}}-mv{{manifestVersion}}{{modeSuffix}}${BETA_SUFFIX}`,
  modules: ["@wxt-dev/module-react"],
  imports: false,
  vite: () => ({
    plugins: [
      tailwindcss(),
      svgr({
        include: "**/*.svg",
      }),
      svgJsxTransformPlugin(),
    ],
    optimizeDeps: {
      entries: ["src/app/**/index.html"],
    },
    resolve: {
      dedupe: ["react", "react-dom"],
    },
    define: {
      "process.env": {
        ...Object.fromEntries(
          Object.entries(import.meta.env).filter(
            ([key]) => key.startsWith("VITE_") || key === "NODE_ENV",
          ),
        ),
        // Lets env validation skip installs and lint (envConfig.skip), as it
        // does everywhere else: `wxt prepare` runs on postinstall.
        SKIP_ENV_VALIDATION: process.env.SKIP_ENV_VALIDATION,
        npm_lifecycle_event: process.env.npm_lifecycle_event,
      },
    },
    alias: {
      "~": fileURLToPath(new URL("./src", import.meta.url)),
    },
  }),
});
