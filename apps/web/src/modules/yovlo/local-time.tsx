"use client";

import { useSyncExternalStore } from "react";

import { useTranslation } from "@workspace/i18n";
import { intlLocale } from "@workspace/shared/utils";

const subscribe = () => () => undefined;
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "UTC";

/** Stable UTC server output, then the actual browser timezone after hydration. */
export const useBrowserTimeZone = () =>
  useSyncExternalStore(subscribe, browserZone, serverZone);

const options = {
  day: { day: "numeric", month: "short" },
  time: {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export function LocalTime({
  value,
  kind = "time",
  label,
}: {
  value: number | string;
  kind?: keyof typeof options;
  label?: "sync" | "deadline";
}) {
  const { t, i18n } = useTranslation("dashboard");
  const timeZone = useBrowserTimeZone();
  const date = new Date(value);
  const formatted = new Intl.DateTimeFormat(intlLocale(i18n.language), {
    ...options[kind],
    timeZone,
  }).format(date);
  const text =
    label === "sync"
      ? t("user.yovlo.syncedAt", { date: formatted })
      : label === "deadline"
        ? t("user.yovlo.goal.deadline", { date: formatted })
        : formatted;
  return (
    <time dateTime={date.toISOString()} data-kind={label}>
      {text}
    </time>
  );
}
