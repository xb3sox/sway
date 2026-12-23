import { describe, expect, it, vi } from "vitest";

import {
  isLocalSite,
  lifecyclePath,
  needsSwipePage,
  registerLifecycle,
} from "./lifecycle";

const BASE = "https://yovlo.test";
const LOCALES = { all: ["en", "ar", "es"], fallback: "en" };

type Listener = (details: { reason: string }) => void;

const setup = (lang = "en-US", base = BASE) => {
  const listeners: Listener[] = [];
  const runtime = {
    onInstalled: {
      addListener: vi.fn<(listener: Listener) => void>((listener) => {
        listeners.push(listener);
      }),
    },
    setUninstallURL: vi.fn<(url: string) => Promise<void>>(() =>
      Promise.resolve(),
    ),
  };
  const tabs = {
    create: vi.fn<(props: { url: string }) => Promise<unknown>>(() =>
      Promise.resolve(),
    ),
  };
  void registerLifecycle({ runtime, tabs, base, lang, locales: LOCALES });
  const install = (reason: string) => {
    for (const listener of listeners) listener({ reason });
  };
  return { runtime, tabs, install };
};

describe("install and uninstall pages", () => {
  it("opens /welcome on a fresh install only", () => {
    const { tabs, install } = setup();
    install("update");
    install("chrome_update");
    expect(tabs.create).not.toHaveBeenCalled();
    install("install");
    expect(tabs.create).toHaveBeenCalledExactlyOnceWith({
      url: `${BASE}/welcome`,
    });
  });

  it("sets the uninstall URL to /goodbye", () => {
    const { runtime } = setup();
    expect(runtime.setUninstallURL).toHaveBeenCalledWith(`${BASE}/goodbye`);
  });

  it("uses the browser language when the site has it", () => {
    const { runtime, tabs, install } = setup("ar");
    install("install");
    expect(tabs.create).toHaveBeenCalledWith({ url: `${BASE}/ar/welcome` });
    expect(runtime.setUninstallURL).toHaveBeenCalledWith(`${BASE}/ar/goodbye`);
  });

  it("falls back to the default locale", () => {
    expect(lifecyclePath("/welcome", "es-MX", LOCALES)).toBe("/es/welcome");
    expect(lifecyclePath("/welcome", "en-GB", LOCALES)).toBe("/welcome");
    expect(lifecyclePath("/goodbye", "fr", LOCALES)).toBe("/goodbye");
  });
});

describe("local builds", () => {
  it.each([
    ["http://localhost:3000", true],
    ["http://127.0.0.1:3000", true],
    ["https://www.yovlo.co", false],
  ])("%s is local: %s", (url, local) => {
    expect(isLocalSite(url)).toBe(local);
  });
});

it("a local build opens no page and clears an older uninstall page", () => {
  const { runtime, tabs, install } = setup("en-US", "http://localhost:3000");
  install("install");
  expect(tabs.create).not.toHaveBeenCalled();
  expect(runtime.setUninstallURL).toHaveBeenCalledExactlyOnceWith("");
});

describe("where Tinder goes after the first run", () => {
  it.each([
    [undefined, true],
    ["https://tinder.com/app/profile", true],
    ["https://tinder.com/app/settings", true],
    ["https://tinder.com/app/recs", false],
    ["https://tinder.com/app/messages/0123456789abcdef01234567", false],
    ["https://tinder.com/", false],
    ["https://www.help.tinder.com/hc/en-us", true],
  ])("%s opens the swipe page: %s", (url, opens) => {
    expect(needsSwipePage(url)).toBe(opens);
  });
});
