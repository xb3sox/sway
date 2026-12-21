import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SidebarProvider } from "@workspace/ui-web/sidebar";

import { DashboardActionBar } from "./action-bar";
import { dashboardMenu } from "./menu";

import type { Menu } from "./sidebar/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/dashboard",
  useParams: () => ({ locale: "en" }),
}));

vi.mock("@workspace/i18n", () => ({
  isKey: () => false,
  useTranslation: () => ({ t: (key: string) => key, i18n: {} }),
}));

const hrefs = (menu: Menu): string[] =>
  menu.flatMap((group) =>
    group.items.flatMap((item) => [
      item.href,
      ...(item.menu ? hrefs(item.menu) : []),
    ]),
  );

describe("dashboard nav", () => {
  it("has no starter /dashboard/ai demo link", () => {
    for (const href of hrefs(dashboardMenu))
      expect(href).not.toMatch(/\/dashboard\/ai\b/);
  });

  it("lists Home and Settings only, without a duplicate YOVLO item", () => {
    const titles = dashboardMenu.flatMap((group) =>
      group.items.map((item) => item.title),
    );
    expect(titles).toEqual(["home", "settings"]);
    expect(hrefs(dashboardMenu)).not.toContain("/dashboard/yovlo");
  });

  it("renders a header without the starter discord.gg link", () => {
    const html = renderToStaticMarkup(
      <SidebarProvider>
        <DashboardActionBar menu={dashboardMenu} />
      </SidebarProvider>,
    );

    expect(html).not.toContain("discord.gg");
  });
});
