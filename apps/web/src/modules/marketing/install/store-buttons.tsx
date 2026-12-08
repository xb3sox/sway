import { cn } from "@workspace/ui";
import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";

import type { StoreLink } from "~/modules/marketing/install/stores";

export const StoreButtons = async ({
  links,
  className,
}: {
  links: StoreLink[];
  className?: string;
}) => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:gap-3", className)}>
      {links.map(({ store, href }, index) => (
        <a
          key={store}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: index === 0 ? "default" : "outline",
          })}
        >
          <Icons.Download className="size-4" aria-hidden />
          {t(`getExtension.${store}`)}
        </a>
      ))}
    </div>
  );
};
