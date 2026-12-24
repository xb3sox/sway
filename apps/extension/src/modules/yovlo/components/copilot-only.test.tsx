// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import en from "../../../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import { checkDone } from "../lib/checked.fake";
import { useFlagGuards } from "../lib/flags";
import { MODES, storage } from "../lib/storage";
import { CopilotOnlyNotice } from "./panel/auto-paused";
import { ModePicker, NavContext } from "./panel/kit";
import { SettingsScreen } from "./screens/settings";

import type { AutoRegion } from "../lib/storage";
import type { Nav } from "./panel/kit";
import type { ReactNode } from "react";
import type { Root } from "react-dom/client";

/** The real English text, without loading the i18n runtime. */
vi.mock("@workspace/i18n", async (original) => ({
  ...(await original<object>()),
  useTranslation: () => ({
    t: (key: string) => {
      const text = key
        .split(".")
        .reduce<unknown>(
          (at, part) => (at as Record<string, unknown> | undefined)?.[part],
          en,
        );
      return typeof text === "string" ? text : key;
    },
    i18n: { language: "en" },
  }),
}));
// Settings here are written as the panel (an extension page).
vi.mock("../lib/secrets", () => import("../lib/secrets.fake"));
vi.mock("../lib/account", async (original) => ({
  ...(await original<object>()),
  useAccount: () => ({ user: null, cloudAi: false }),
}));

const nav: Nav = {
  tab: "today",
  detail: null,
  go: () => undefined,
  open: () => undefined,
  back: () => undefined,
};
// CI has no site address: the help link in Settings is not what we test.
vi.mock("~/config/app", () => ({
  appConfig: {
    name: "YOVLO",
    url: "https://yovlo.test",
    locale: "en",
    version: "0",
    theme: {},
  },
}));

const NOW = new Date(2026, 11, 24, 10, 0).getTime();
const HOUR = 3_600_000;

let root: Root;
let host: HTMLElement;

const Panel = ({ children }: { children?: ReactNode }) => {
  useFlagGuards();
  return (
    <>
      <CopilotOnlyNotice />
      {children}
    </>
  );
};

/** The panel of someone who had Autopilot on, with this answer stored. */
const show = async (region: AutoRegion | null, children?: ReactNode) => {
  await storage.setSettings({ actions: MODES.autopilot, onboarded: true });
  if (region) {
    await browserStorage.setItem("local:autoRegion", region);
    // As the server sends it: the kill switch follows the region.
    await storage.setKillSwitches({
      automation: region.allowed,
      photos: true,
    });
  }
  await act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NavContext.Provider value={nav}>
          <Panel>{children}</Panel>
        </NavContext.Provider>
      </QueryClientProvider>,
    ),
  );
  await wait(500);
};
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const radios = (name: string) =>
  [...host.querySelectorAll('[role="radio"]')].filter((el) =>
    el.textContent?.includes(name),
  );
const saved = async () => (await storage.getSavedSettings()).actions;

const INSIDE = { allowed: false, at: NOW };
const OUTSIDE = { allowed: true, at: NOW };

describe("where automatic actions are not offered", () => {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("chrome", fakeBrowser);
    // Storage merges wait a beat: let the fake clock move by itself.
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    fakeBrowser.reset();
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ["the server said no", INSIDE],
    ["no answer yet", null],
    ["the last yes is too old", { allowed: true, at: NOW - 2 * HOUR }],
  ])("offers only Copilot and says why: %s", async (_, region) => {
    await show(region, <ModePicker />);
    expect(radios("Autopilot")).toHaveLength(0);
    expect(radios("Copilot")[0]?.getAttribute("aria-checked")).toBe("true");
    expect(host.textContent).toContain(en.mode.region);
  });

  it("claims no region and keeps the mode while a new check is awaited", async () => {
    await show(OUTSIDE, <ModePicker />);
    await wait(9000);
    expect((await storage.getSettings()).actions).toEqual(MODES.copilot);
    expect(await saved()).toEqual(MODES.autopilot);
    expect(radios("Autopilot")[0]?.getAttribute("aria-checked")).toBe("true");
    expect(host.textContent).not.toContain(en.mode.region);
  });

  it("offers Autopilot elsewhere, without the line", async () => {
    await show(OUTSIDE, <ModePicker />);
    expect(radios("Autopilot")[0]?.getAttribute("aria-checked")).toBe("true");
    expect(host.textContent).not.toContain(en.mode.region);
  });

  it("Settings has no Auto for any action, nor auto-swipe", async () => {
    await show(INSIDE, <SettingsScreen initialTab="safety" />);
    expect(radios(en.level.ask).length).toBeGreaterThan(0);
    expect(radios(en.level.auto)).toHaveLength(0);
    expect(
      host.querySelector(
        `[role="radiogroup"][aria-label="${en.action.swipe}"]`,
      ),
    ).toBeNull();
  });

  it("moves Autopilot back to Copilot for good and says why once", async () => {
    await show(INSIDE);
    expect(await saved()).toEqual(MODES.copilot);
    await wait(9000);
    expect(host.textContent).toContain(en.mode.region);

    await act(async () =>
      host
        .querySelector<HTMLElement>(`[aria-label="${en.account.dismiss}"]`)
        ?.click(),
    );
    await wait(500);
    expect(host.textContent).not.toContain(en.mode.region);
  });

  it("keeps Autopilot for a traveller whose stored no is old", async () => {
    // Said while abroad; the panel opens at home before the next check.
    await show({ allowed: false, at: NOW - HOUR });
    await wait(9000);
    expect(await saved()).toEqual(MODES.autopilot);
    expect((await storage.getSettings()).actions).toEqual(MODES.copilot);

    // The check lands: switches first, then the region, as the background does.
    await act(() =>
      storage.setKillSwitches({ automation: true, photos: true }),
    );
    await act(() => storage.setAutoRegion(true));
    await act(checkDone);
    await wait(500);
    expect(await saved()).toEqual(MODES.autopilot);
    expect((await storage.getSettings()).actions).toEqual(MODES.autopilot);
    expect(host.textContent).not.toContain(en.mode.region);
  });

  it("moves to Copilot once the open panel gets a fresh no", async () => {
    await show({ allowed: false, at: NOW - HOUR });
    expect(await saved()).toEqual(MODES.autopilot);
    await act(() => storage.setAutoRegion(false));
    await wait(500);
    expect(await saved()).toEqual(MODES.copilot);
  });

  it("the emergency stop alone still shows in the saved mode", async () => {
    await show(OUTSIDE);
    await act(() =>
      storage.setKillSwitches({ automation: false, photos: true }),
    );
    await wait(500);
    expect(await saved()).toEqual(MODES.copilot);
  });

  it.each([
    ["no answer yet", null],
    ["an answer that ran out", { allowed: true, at: NOW - 2 * HOUR }],
  ])("keeps the saved Autopilot while unsure: %s", async (_, region) => {
    await show(region);
    await wait(9000);
    expect(await saved()).toEqual(MODES.autopilot);
    expect((await storage.getSettings()).actions).toEqual(MODES.copilot);
    expect(host.textContent).toContain(en.mode.region);

    // The answer arrives: Autopilot is back, with no tap.
    await act(() => storage.setAutoRegion(true));
    await act(checkDone);
    await wait(500);
    expect((await storage.getSettings()).actions).toEqual(MODES.autopilot);
    expect(host.textContent).not.toContain(en.mode.region);
  });
});
