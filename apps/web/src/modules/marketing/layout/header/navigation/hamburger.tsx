import { memo } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";

// CSS transitions, not Motion: Motion read the SVG's computed style on mount,
// a forced style recalculation while the page hydrated. Browsers that cannot
// transition `d` simply swap the shape.
const pathClassName =
  "stroke-foreground transition-[d,opacity] duration-200 motion-reduce:transition-none";

interface HamburgerProps extends React.ComponentProps<typeof Button> {
  readonly open: boolean;
}

export const Hamburger = memo<HamburgerProps>(({ open, ...props }) => {
  const { t } = useTranslation("common");
  return (
    <Button
      variant="ghost"
      size="icon"
      {...props}
      className={cn("size-11", props.className)}
    >
      <span className="sr-only">
        {open ? t("close") : t("open")} {t("menu")}
      </span>
      <svg
        viewBox="0 0 22 20"
        className="size-5"
        fill="transparent"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path
          d={open ? "M 3 15.5 L 16 4" : "M 2 4 L 20 4"}
          className={pathClassName}
        />
        <path
          d="M 2 10 L 20 10"
          className={cn(pathClassName, "duration-100", open && "opacity-0")}
        />
        <path
          d={open ? "M 3 4 L 16 16" : "M 2 16 L 20 16"}
          className={pathClassName}
        />
      </svg>
    </Button>
  );
});

Hamburger.displayName = "Hamburger";
