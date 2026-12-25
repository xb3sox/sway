import { cn } from "@workspace/ui";
import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { getLocale, getTranslation } from "~/lib/i18n";
import { StoreAnchor } from "~/modules/marketing/install/store-anchor";

import type { StoreLink } from "~/modules/marketing/install/stores";

export const StoreButtons = async ({
  links,
  className,
}: {
  links: StoreLink[];
  className?: string;
}) => {
  const { t } = await getTranslation({ ns: "marketing" });
  const locale = await getLocale();

  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:gap-3", className)}>
      {links.map(({ store, href }, index) => (
        <StoreAnchor
          key={store}
          store={store}
          locale={locale}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: index === 0 ? "default" : "outline" }),
            // Solid in dark: it can sit on the peach banner.
            index > 0 &&
              "text-foreground dark:bg-background dark:hover:bg-muted",
          )}
        >
          <Icons.Download className="size-4" aria-hidden />
          {t(`getExtension.${store}`)}
        </StoreAnchor>
      ))}
    </div>
  );
};
