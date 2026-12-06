// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { isLoggedOutPage, loggedOutState } from "./tinder";

const fixture = readFileSync(
  join(import.meta.dirname, "__fixtures__/tinder-login.html"),
  "utf8",
);

const load = (html: string) => {
  document.documentElement.innerHTML = html;
  return document;
};

describe("isLoggedOutPage", () => {
  it("spots Tinder's saved login page", () => {
    expect(isLoggedOutPage(load(fixture), "https://tinder.com/")).toBe(true);
  });

  it("spots it in Arabic too", () => {
    const html = fixture.replace("Log in", "تسجيل الدخول");
    expect(isLoggedOutPage(load(html), "https://tinder.com/ar")).toBe(true);
  });

  it("is never true inside the app (signed in)", () => {
    expect(isLoggedOutPage(load(fixture), "https://tinder.com/app/recs")).toBe(
      false,
    );
  });

  it("needs a log-in control, not just a page outside /app", () => {
    expect(
      isLoggedOutPage(
        load("<main><h1>Safety tips</h1></main>"),
        "https://tinder.com/safety",
      ),
    ).toBe(false);
  });
});

describe("loggedOutState", () => {
  it("is true on the login page, false inside /app", () => {
    expect(loggedOutState(load(fixture), "https://tinder.com/")).toBe(true);
    expect(loggedOutState(load(fixture), "https://tinder.com/app/recs")).toBe(
      false,
    );
  });

  it("is unknown on other pages, so a second tab never clears the flag", () => {
    expect(
      loggedOutState(
        load("<main><h1>Safety tips</h1></main>"),
        "https://tinder.com/safety",
      ),
    ).toBeNull();
  });
});
