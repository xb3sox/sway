import { intlLocale } from "@workspace/shared/utils";

import { whenOf } from "./journey";

/** Compare instants, so equivalent times in different zones collide. */
export const slotError = (
  when: string,
  others: (string | undefined)[],
  now = Date.now(),
) => {
  const at = whenOf(when);
  if (at === null || at <= now) return "plan.future" as const;
  return others.some((other) => whenOf(other) === at)
    ? ("plan.conflict" as const)
    : null;
};

interface PlanSummary {
  /** "Saturday, 10 May, 7:00 PM" in the panel language. */
  when: string;
  place: string | null;
}

/** The chosen day and place in plain words; null when the day is unreadable. */
export const planSummary = (
  when: string | undefined,
  place: string,
  locale: string,
): PlanSummary | null => {
  const at = whenOf(when);
  if (at === null) return null;
  return {
    when: new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(at),
    place: place.trim() || null,
  };
};

/** A calendar day as YYYY-MM-DD in local time (not UTC: near midnight they differ). */
export const dayKey = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
