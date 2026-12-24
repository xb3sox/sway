import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";

import type { ReactNode } from "react";

/**
 * Parts of the extension panel as it looks today (`apps/extension`,
 * `components/panel/kit.tsx`), drawn for the home page. Nothing here is a
 * control: every place that shows them says so in words.
 */
const tabs = [
  ["today", Icons.Home],
  ["chats", Icons.MessagesSquare],
  ["dates", Icons.CalendarHeart],
] as const;

export const PanelTabs = async ({
  on,
  className,
}: {
  on?: (typeof tabs)[number][0];
  className?: string;
}) => {
  const { t } = await getTranslation({ ns: "extension" });
  return (
    <div
      className={cn(
        "text-muted-foreground mt-auto grid min-h-16 shrink-0 grid-cols-3 border-t text-[13px] leading-[18px] font-medium",
        className,
      )}
    >
      {tabs.map(([tab, Icon]) => (
        <span
          key={tab}
          className={cn(
            "relative grid place-content-center justify-items-center gap-1",
            tab === on &&
              "text-foreground before:bg-primary font-bold before:absolute before:-top-px before:left-1/2 before:h-[3px] before:w-10 before:-translate-x-1/2 before:rounded-b-[3px]",
          )}
        >
          <Icon className="size-5" />
          {t(`tab.${tab}`)}
        </span>
      ))}
    </div>
  );
};

export const PanelAvatar = ({ children }: { children: ReactNode }) => (
  <span className="bg-theirs text-theirs-foreground grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold">
    {children}
  </span>
);

/** The state in words, with its icon. Color never says it alone. */
export const StateLabel = ({
  icon: Icon,
  className,
  children,
}: {
  icon: typeof Icons.Pencil;
  className?: string;
  children: ReactNode;
}) => (
  <p
    className={cn(
      "flex items-center gap-1.5 text-[15px] leading-[22px] font-semibold",
      className,
    )}
  >
    <Icon aria-hidden="true" className="size-4 shrink-0" />
    {children}
  </p>
);
