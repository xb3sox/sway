"use client";

import { useTheme } from "next-themes";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { ThemeMode } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

/** Plain light/dark switch; colours, radius and font follow DESIGN.md (#268). */
export const useToggleTheme = () => {
  const { resolvedTheme, setTheme } = useTheme();
  return () =>
    setTheme(
      resolvedTheme === ThemeMode.DARK ? ThemeMode.LIGHT : ThemeMode.DARK,
    );
};

export const ThemeToggle = ({
  className,
  ...props
}: React.ComponentProps<typeof Button>) => {
  const { t } = useTranslation("common");
  const toggle = useToggleTheme();

  return (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label={t("theme.toggle")}
      onClick={toggle}
      {...props}
      className={cn(
        "text-muted-foreground hover:text-foreground rounded-[10px]",
        className,
      )}
    >
      <Icons.Moon className="size-5 dark:hidden" />
      <Icons.Sun className="hidden size-5 dark:block" />
    </Button>
  );
};
