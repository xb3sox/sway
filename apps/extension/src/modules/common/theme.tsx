import { useTranslation } from "@workspace/i18n";
import { ThemeMode } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { StorageKey, useStorage } from "~/lib/storage";

/** Plain light/dark switch; colours, radius and font follow DESIGN.md (#268). */
export const ThemeToggle = () => {
  const { t } = useTranslation("common");
  const { set } = useStorage(StorageKey.THEME);

  const toggle = () => {
    const isDark = document.documentElement.classList.contains("dark");
    set({
      ...appConfig.theme,
      mode: isDark ? ThemeMode.LIGHT : ThemeMode.DARK,
    });
  };

  return (
    <Button
      variant="outline"
      size="icon-lg"
      className="rounded-full"
      aria-label={t("theme.toggle")}
      onClick={toggle}
    >
      <Icons.Moon className="size-5 dark:hidden" />
      <Icons.Sun className="hidden size-5 dark:block" />
    </Button>
  );
};
