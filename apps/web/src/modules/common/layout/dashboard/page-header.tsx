import { isKey } from "@workspace/i18n";

import { getTranslation } from "~/lib/i18n";

import {
  DashboardHeader,
  DashboardHeaderDescription,
  DashboardHeaderTitle,
} from "./header";

import type { TranslationKey } from "@workspace/i18n";

interface PageHeaderProps {
  readonly title: TranslationKey;
  readonly description?: TranslationKey;
}

export const PageHeader = async ({ title, description }: PageHeaderProps) => {
  const { t, i18n } = await getTranslation();
  const text = (key: TranslationKey) =>
    isKey(key, i18n) ? (t(key) as string) : key;

  return (
    <DashboardHeader>
      <div className="flex flex-col gap-1">
        <DashboardHeaderTitle>{text(title)}</DashboardHeaderTitle>
        {description ? (
          <DashboardHeaderDescription>
            {text(description)}
          </DashboardHeaderDescription>
        ) : null}
      </div>
    </DashboardHeader>
  );
};
