"use client";

import { config, Locale, LocaleLabel, useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";

import { Icons } from "#components/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#components/select";

interface LocaleCustomizerProps {
  readonly onChange?: (lang: Locale) => Promise<void>;
  readonly variant?: "default" | "icon";
  readonly container?: HTMLElement | null;
  readonly disabled?: boolean;
}

export const LocaleCustomizer = ({
  onChange,
  variant = "default",
  container,
  disabled,
}: LocaleCustomizerProps) => {
  const { i18n, t } = useTranslation("common");
  const locale = i18n.language as Locale;

  const handleLocaleChange = async (locale: Locale | null) => {
    if (!locale) return;
    await onChange?.(locale);
    await i18n.changeLanguage(locale);
  };

  // Languages, not countries: one globe icon, each name in its own language.
  const items = config.locales.map((lang) => ({
    label: (
      <span lang={lang} className="flex items-center gap-2">
        {LocaleLabel[lang]}
      </span>
    ),
    value: lang,
  }));

  return (
    <Select
      value={locale}
      onValueChange={handleLocaleChange}
      items={items}
      disabled={disabled}
    >
      <SelectTrigger
        className={cn({
          "w-full": variant === "default",
          "hover:bg-accent hover:text-accent-foreground flex size-10 items-center justify-center rounded-full border-none p-0 text-lg transition-colors [&>*:nth-child(2)]:hidden":
            variant === "icon",
        })}
        aria-label={t("language.change")}
      >
        {variant === "default" ? (
          <>
            <Icons.Globe2
              aria-hidden
              className="text-muted-foreground size-4"
            />
            <SelectValue aria-label={LocaleLabel[locale]} />
          </>
        ) : (
          <SelectValue aria-label={LocaleLabel[locale]}>
            <Icons.Globe2 aria-hidden className="size-5" />
          </SelectValue>
        )}
      </SelectTrigger>
      <SelectContent align="end" portal={{ container }}>
        {items.map((item) => (
          <SelectItem
            key={item.value}
            value={item.value}
            className="cursor-pointer"
          >
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
