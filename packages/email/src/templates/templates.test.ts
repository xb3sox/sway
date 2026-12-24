import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ThemeMode, themes, toHex } from "@workspace/ui";

import { getTemplate } from ".";
import { EmailTemplate } from "../types";

import type { EmailVariables } from "../types";

const ORIGIN = "https://yovlo.test";
const LOCALES = ["en", "es", "ar"] as const;
const LOGO = "/images/email-icon.png";

const link = { url: `${ORIGIN}/action?token=1` };
const lifecycle = {
  url: `${ORIGIN}/dashboard`,
  unsubscribeUrl: `${ORIGIN}/api/email/unsubscribe?token=abc`,
};

/** Typed by template, so a new one cannot be left out. */
const variables: { [K in EmailTemplate]: EmailVariables[K] } = {
  "reset-password": link,
  "magic-link": link,
  "sign-in-otp": { ...link, otp: "123456" },
  "confirm-email": link,
  "existing-account": { ...link, resetUrl: `${ORIGIN}/auth/password/forgot` },
  "delete-account": link,
  "change-email": { ...link, newEmail: "new@example.com" },
  "organization-invitation": {
    ...link,
    inviter: "Sam",
    organization: "Acme",
  },
  "contact-form": {
    topic: "billing",
    name: "Sam",
    email: "sam@example.com",
    message: "Where is my invoice?",
  },
  welcome: lifecycle,
  activation: lifecycle,
  "trial-ending": lifecycle,
  "trial-ended": lifecycle,
  "win-back": lifecycle,
  "waitlist-launch": lifecycle,
};

const themeColors = new Set(
  [ThemeMode.LIGHT, ThemeMode.DARK].flatMap((mode) =>
    Object.entries(themes.orange[mode])
      // Peach marks what you have not sent: no email has that.
      .filter(([token]) => !token.startsWith("draft"))
      .map(([, color]) => toHex(color).toLowerCase()),
  ),
);

/** Peach, orange, persimmon, lavender, butter and violet from earlier brands. */
const OLD_COLORS = new Set([
  "#ffe5d2",
  "#4b332b",
  "#ffc497",
  "#fa5425",
  "#f2490c",
  "#bc3209",
  "#ff7043",
  "#eadcf8",
  "#33293f",
  "#fff0be",
  "#40391f",
  "#8b5cf6",
  "#030712",
]);

/** Every color the HTML paints, as lowercase hex. */
const colorsIn = (html: string) => {
  const hex = html.match(/(?<!&)#[0-9a-f]{6}\b|(?<!&)#[0-9a-f]{3}\b/gi) ?? [];
  const rgb = [...html.matchAll(/rgb\(\s*(\d+)\D+(\d+)\D+(\d+)/g)].map(
    ([, ...channels]) =>
      `#${channels.map((c) => Number(c).toString(16).padStart(2, "0")).join("")}`,
  );
  return [...hex.map((value) => value.toLowerCase()), ...rgb];
};

const cases = Object.values(EmailTemplate).flatMap((id) =>
  LOCALES.map((locale) => [id, locale] as const),
);

it("covers all 14 templates", () => {
  expect(Object.values(EmailTemplate)).toHaveLength(15);
});

describe.each(cases)("%s email (%s)", (id, locale) => {
  const render = () => getTemplate({ id, locale, variables: variables[id] });

  it("matches the snapshot", async () => {
    const { subject, text } = await render();
    expect({ subject, text }).toMatchSnapshot();
  });

  it("paints only theme colors, none of the old ones", async () => {
    const colors = colorsIn((await render()).html);
    expect(colors.filter((color) => !themeColors.has(color))).toEqual([]);
    expect(colors.filter((color) => OLD_COLORS.has(color))).toEqual([]);
  });

  it("shows the current icon as a PNG with alt text and a fixed size", async () => {
    const { html } = await render();
    const images = html.match(/<img[^>]*>/g) ?? [];
    expect(images).toHaveLength(1);
    expect(images[0]).toContain(`${LOGO}"`);
    expect(images[0]).toContain('alt="YOVLO"');
    expect(images[0]).toContain('width="48"');
    expect(images[0]).toContain('height="48"');
    expect(html).not.toMatch(/logo-text|logo\.png|\.svg/);
  });

  it("follows the language direction and the mail app's dark mode", async () => {
    const { html } = await render();
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('content="light dark"');
    expect(html).toContain("prefers-color-scheme: dark");
  });
});

const readApp = (path: string) =>
  readFileSync(new URL(`../../../../apps/${path}`, import.meta.url));

describe("logo file", () => {
  it("is the approved icon, served from the public folder at 2x or more", () => {
    const logo = readApp(`web/public${LOGO}`);
    expect(logo.equals(readApp("extension/public/icons/128.png"))).toBe(true);
    expect(logo.readUInt32BE(16)).toBeGreaterThanOrEqual(96);
  });
});
