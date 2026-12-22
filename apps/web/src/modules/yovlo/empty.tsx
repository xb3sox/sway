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

export const YovloEmpty = async () => {
  const { t, i18n } = await getTranslation({ ns: "dashboard" });
  const { t: tMarketing } = await getTranslation({ ns: "marketing" });
  const install = getInstallAction(appConfig.stores);
  const number = new Intl.NumberFormat(i18n.language);

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia>
          <Icons.RefreshCw className="text-primary size-6" aria-hidden />
        </EmptyMedia>
        <EmptyTitle>{t("user.yovlo.empty.title")}</EmptyTitle>
        <EmptyDescription>{t("user.yovlo.empty.description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <ItemGroup className="gap-2 text-start">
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
        <p className="text-muted-foreground text-xs">
          {t("user.yovlo.empty.privacy")}
        </p>
        {install.external ? (
          <a
            href={install.href}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            {tMarketing(install.label)}
          </a>
        ) : (
          <TurboLink
            href={install.href}
            className={buttonVariants({ variant: "outline" })}
          >
            {tMarketing(install.label)}
          </TurboLink>
        )}
      </EmptyContent>
    </Empty>
  );
};
