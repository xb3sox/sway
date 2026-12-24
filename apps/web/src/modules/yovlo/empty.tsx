import { intlLocale } from "@workspace/shared/utils";
import { buttonVariants } from "@workspace/ui-web/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui-web/empty";
import { Icons } from "@workspace/ui-web/icons";
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui-web/item";

import { appConfig } from "~/config/app";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";

import { getInstallAction } from "./install-action";

const steps = ["install", "signIn", "sync"] as const;

/** Honest install action: only verified configured listings, otherwise waitlist. */
export const YovloInstallAction = async ({
  primary = false,
}: {
  primary?: boolean;
}) => {
  const { t } = await getTranslation({ ns: "marketing" });
  const install = getInstallAction(appConfig.stores);
  const className = buttonVariants({
    variant: primary ? "default" : "outline",
  });
  return install.external ? (
    <a
      href={install.href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      <Icons.Download aria-hidden className="size-4" />
      {t(install.label)}
    </a>
  ) : (
    <TurboLink href={install.href} className={className}>
      {t(install.label)}
    </TurboLink>
  );
};

export const YovloEmpty = async () => {
  const { t, i18n } = await getTranslation({ ns: "dashboard" });
  const number = new Intl.NumberFormat(intlLocale(i18n.language));
  const isOut = getInstallAction(appConfig.stores).external;

  return (
    <Empty className="bg-card min-h-[330px] rounded-xl border px-4 py-7 sm:px-8 sm:py-10">
      <EmptyHeader>
        <EmptyMedia className="bg-muted text-foreground size-12 rounded-xl">
          <Icons.RefreshCw className="size-6" aria-hidden />
        </EmptyMedia>
        <EmptyTitle>{t("user.yovlo.empty.title")}</EmptyTitle>
        <EmptyDescription>
          {t(
            isOut ? "user.yovlo.empty.description" : "user.yovlo.empty.notOut",
          )}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {isOut && (
          <ItemGroup className="w-full max-w-md gap-2 text-start">
            {steps.map((step, index) => (
              <Item key={step} variant="outline" size="sm" render={<li />}>
                <ItemMedia className="bg-muted text-muted-foreground size-6 rounded-full text-xs font-medium">
                  {number.format(index + 1)}
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{t(`user.yovlo.empty.steps.${step}`)}</ItemTitle>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        )}
        <p className="text-muted-foreground text-xs">
          {t("user.yovlo.empty.privacy")}
        </p>
        <YovloInstallAction primary />
        {!isOut && (
          <p className="text-muted-foreground text-xs">
            {t("user.yovlo.empty.tester")}
          </p>
        )}
      </EmptyContent>
    </Empty>
  );
};
