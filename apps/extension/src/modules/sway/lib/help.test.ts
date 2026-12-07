import { describe, expect, it } from "vitest";

import { helpUrl } from "./help";

describe("helpUrl", () => {
  it("opens the web contact page with version and locale only", () => {
    const url = new URL(
      helpUrl("https://yovlo.app", { version: "1.4.0", locale: "ar" }),
    );
    expect(url.origin + url.pathname).toBe("https://yovlo.app/contact");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      source: "extension",
      version: "1.4.0",
      locale: "ar",
    });
  });

  it("keeps a base path", () => {
    expect(
      helpUrl("https://example.com/app/", { version: "1.0.0", locale: "en" }),
    ).toBe(
      "https://example.com/app/contact?source=extension&version=1.0.0&locale=en",
    );
  });
});
