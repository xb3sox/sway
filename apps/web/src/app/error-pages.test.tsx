import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { initializeServerI18n } from "@workspace/i18n/server";

import PageError from "./[locale]/error";
import GlobalError from "./global-error";

const pathname = vi.hoisted(() => vi.fn<() => string>());

vi.mock("next/navigation", () => ({ usePathname: pathname }));
vi.mock("@workspace/monitoring-web", () => ({
  captureException: vi.fn<(error: unknown) => void>(),
}));
vi.mock("~/modules/common/turbo-link", () => ({
  TurboLink: ({ children }: { children: React.ReactNode }) => children,
}));

const RAW = "Failed query: select * from session";
const error = Object.assign(new Error(RAW), { digest: "1234567890" });
const retry = () => undefined;

const PAGES = [
  ["en", "/dashboard", "Something went wrong", "Try again"],
  ["es", "/es/dashboard", "Algo salió mal", "Intentar de nuevo"],
  ["ar", "/ar/dashboard", "حدث خطأ ما", "حاول مجددًا"],
] as const;

describe.each(PAGES)("a page that fails (%s)", (locale, path, title, again) => {
  it("has our words, a retry and the code for support", async () => {
    await initializeServerI18n({ locale, ns: "common" });
    const html = renderToStaticMarkup(
      <PageError error={error} retry={retry} />,
    );
    for (const text of [title, again, error.digest]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain(RAW);
  });

  it("says the same when the whole layout fails", () => {
    pathname.mockReturnValue(path);
    const html = renderToStaticMarkup(
      <GlobalError error={error} retry={retry} />,
    );
    for (const text of [`lang="${locale}"`, title, again, error.digest]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain(RAW);
    expect(html).not.toContain("Error:");
  });
});
