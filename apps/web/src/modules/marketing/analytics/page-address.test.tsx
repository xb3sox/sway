import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Provider } from "@workspace/analytics-web";

interface PageEvent {
  type: "pageview" | "event";
  url: string;
}

const sent = vi.hoisted(() => ({
  beforeSend: undefined as ((event: PageEvent) => unknown) | undefined,
}));
vi.mock("@vercel/analytics/react", () => ({
  Analytics: (props: typeof sent) => {
    sent.beforeSend = props.beforeSend;
    return null;
  },
}));

describe("page addresses in analytics", () => {
  it("keep the page and its campaign, and nothing else", () => {
    renderToStaticMarkup(<Provider>{null}</Provider>);
    const send = (url: string) =>
      sent.beforeSend?.({ type: "pageview", url }) as PageEvent | undefined;

    expect(
      send("https://yovlo.test/ar/waitlist/unsubscribe?token=t&x=1#top")?.url,
    ).toBe("https://yovlo.test/ar/waitlist/unsubscribe");
    expect(
      send("https://yovlo.test/?utm_source=reddit&email=a%40b.c")?.url,
    ).toBe("https://yovlo.test/?utm_source=reddit");
  });
});
