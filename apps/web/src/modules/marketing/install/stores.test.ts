import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { getStoreLinks } from "./stores";

const CHROME = "https://chromewebstore.google.com/detail/yovlo/abc";
const EDGE = "https://microsoftedge.microsoft.com/addons/detail/yovlo/xyz";

describe("getStoreLinks", () => {
  it("returns no links when both store URLs are unset", () => {
    expect(getStoreLinks({})).toEqual([]);
  });

  it("returns Chrome and Edge links when both are set", () => {
    expect(getStoreLinks({ chrome: CHROME, edge: EDGE })).toEqual([
      { store: "chrome", href: CHROME },
      { store: "edge", href: EDGE },
    ]);
  });

  it("returns only the store that is set", () => {
    expect(getStoreLinks({ edge: EDGE })).toEqual([
      { store: "edge", href: EDGE },
    ]);
  });
});

describe(".env.example", () => {
  it("lists both store URLs with empty values", () => {
    const example = readFileSync(
      resolve(import.meta.dirname, "../../../../.env.example"),
      "utf8",
    );
    expect(example).toMatch(/^NEXT_PUBLIC_CHROME_STORE_URL=""$/m);
    expect(example).toMatch(/^NEXT_PUBLIC_EDGE_STORE_URL=""$/m);
  });
});
