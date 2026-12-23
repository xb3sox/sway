"use client";

import { useTranslation } from "@workspace/i18n";

import { I18nControls } from "~/modules/common/i18n/controls";
import {
  SettingsCard,
  SettingsCardContent,
  SettingsCardDescription,
  SettingsCardFooter,
  SettingsCardHeader,
  SettingsCardTitle,
} from "~/modules/common/layout/dashboard/settings-card";

export const LanguageSwitcher = ({
  compact = false,
  disabled = false,
}: {
  compact?: boolean;
  disabled?: boolean;
}) => {
  const { t } = useTranslation("common");

  return (
    <SettingsCard
      className={
        compact
          ? "sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-x-4"
          : undefined
      }
    >
      <SettingsCardHeader>
        <SettingsCardTitle>{t("language.label")}</SettingsCardTitle>
        <SettingsCardDescription>
          {compact ? t("language.info") : t("language.description")}
        </SettingsCardDescription>
      </SettingsCardHeader>

      <SettingsCardContent className={compact ? "min-w-0" : undefined}>
        <div className="max-w-xs">
          <I18nControls disabled={disabled} />
        </div>
      </SettingsCardContent>

      {!compact && (
        <SettingsCardFooter>{t("language.info")}</SettingsCardFooter>
      )}
    </SettingsCard>
  );
};
