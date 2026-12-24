import { describe, expect, it } from "vitest";

import { ThemeMode, themes, toHex } from "@workspace/ui";

import { getTemplate } from "../..";
import { EmailTemplate } from "../../../types";

/** Tailwind inlines colors as "rgb(25,24,27)". */
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")})`;

describe("email colors", () => {
  it("come from the shared theme, without peach (nothing of yours waits)", async () => {
    const { html } = await getTemplate({
      id: EmailTemplate.CONFIRM_EMAIL,
      locale: "en",
      variables: { url: "https://yovlo.test/confirm" },
    });
    const painted = html.replaceAll(" ", "").toLowerCase();
    const theme = themes.orange[ThemeMode.LIGHT];
    const shows = (hex: string) =>
      painted.includes(rgb(hex)) || painted.includes(hex.toLowerCase());

    expect(shows(toHex(theme.primary))).toBe(true);
    expect(shows(toHex(theme.border))).toBe(true);
    expect(shows(toHex(theme.draft))).toBe(false);
    expect(shows("#FA5425")).toBe(false);
  });
});
