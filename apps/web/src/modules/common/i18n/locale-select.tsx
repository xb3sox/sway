"use client";

import { usePathname, useRouter } from "next/navigation";

import {
  config,
  getPathname,
  isLocaleSupported,
  LocaleLabel,
  useTranslation,
} from "@workspace/i18n";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";

import { setLocaleCookie } from "./actions";

/**
 * Language picker on a native <select>: same behaviour as I18nControls, but
 * without the popover library in marketing pages' first-load JS (#290).
 */
export const LocaleSelect = () => {
  const { i18n, t } = useTranslation("common");
  const router = useRouter();
  const path = usePathname();

  const handleChange = async (locale: string) => {
    if (!isLocaleSupported(locale)) {
      return;
    }
    await setLocaleCookie(locale);
    router.push(getPathname({ locale, path, defaultLocale: appConfig.locale }));
    router.refresh();
    await i18n.changeLanguage(locale);
  };

  return (
    <div className="relative">
      <Icons.Globe2
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
      />
      <select
        aria-label={t("language.change")}
        value={i18n.language}
        onChange={(event) => void handleChange(event.target.value)}
        className="border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full cursor-pointer appearance-none rounded-md border bg-transparent ps-9 pe-9 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
      >
        {config.locales.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {LocaleLabel[locale]}
          </option>
        ))}
      </select>
      <Icons.ChevronDown
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2"
      />
    </div>
  );
};
