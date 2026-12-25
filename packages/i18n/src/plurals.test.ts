import { createInstance } from "i18next";
import { describe, expect, it } from "vitest";

import { getInitOptions } from "./config";
import { loadLocaleResources } from "./utils";

/** One number per Arabic plural form: zero, one, two, few, many, other. */
const COUNTS = [0, 1, 2, 3, 11, 100] as const;

type PluralKey =
  | "common:daysRemaining"
  | "common:lastDays"
  | "common:lastMonths"
  | "common:seat"
  | "common:credit"
  | "billing:trial.period"
  | "marketing:blog.timeToRead"
  | "extension:matches.count"
  | "extension:insights.liked"
  | "extension:insights.words"
  | "extension:check.fresh";

const atEachCount = async (locale: string, key: PluralKey) => {
  const i18n = createInstance();
  await i18n.init({
    ...getInitOptions({ locale }),
    resources: await loadLocaleResources(locale),
    initAsync: false,
  });
  return COUNTS.map((count) => i18n.t(key, { count }));
};

describe("days remaining", () => {
  it.each([
    [
      "en",
      [
        "Less than a day remaining",
        "1 day remaining",
        "2 days remaining",
        "3 days remaining",
        "11 days remaining",
        "100 days remaining",
      ],
    ],
    [
      "es",
      [
        "Queda menos de un día",
        "1 día restante",
        "2 días restantes",
        "3 días restantes",
        "11 días restantes",
        "100 días restantes",
      ],
    ],
    [
      "ar",
      [
        "بقي أقل من يوم",
        "بقي يوم واحد",
        "بقي يومان",
        "بقي 3 أيام",
        "بقي 11 يومًا",
        "بقي 100 يوم",
      ],
    ],
  ])("uses the right plural in %s", async (locale, texts) => {
    expect(await atEachCount(locale, "common:daysRemaining")).toEqual(texts);
  });
});

describe("trial button", () => {
  it.each([
    [
      "en",
      [
        "Try for free",
        "Try free for 1 day",
        "Try free for 2 days",
        "Try free for 3 days",
        "Try free for 11 days",
        "Try free for 100 days",
      ],
    ],
    [
      "es",
      [
        "Prueba gratis",
        "Prueba gratis durante 1 día",
        "Prueba gratis durante 2 días",
        "Prueba gratis durante 3 días",
        "Prueba gratis durante 11 días",
        "Prueba gratis durante 100 días",
      ],
    ],
  ])("reads right in %s", async (locale, texts) => {
    expect(await atEachCount(locale, "billing:trial.period")).toEqual(texts);
  });
});

describe("Arabic plurals", () => {
  it.each<[PluralKey, string[]]>([
    [
      "common:lastDays",
      [
        "آخر 0 يوم",
        "آخر يوم",
        "آخر يومين",
        "آخر 3 أيام",
        "آخر 11 يومًا",
        "آخر 100 يوم",
      ],
    ],
    [
      "common:lastMonths",
      [
        "آخر 0 شهر",
        "الشهر الماضي",
        "آخر شهرين",
        "آخر 3 أشهر",
        "آخر 11 شهرًا",
        "آخر 100 شهر",
      ],
    ],
    ["common:seat", ["مقعد", "مقعد", "مقعدين", "مقاعد", "مقعدًا", "مقعد"]],
    ["common:credit", ["رصيد", "رصيد", "رصيدين", "أرصدة", "رصيدًا", "رصيد"]],
    [
      "billing:trial.period",
      [
        "جرّب مجانًا",
        "جرّب مجانًا ليوم واحد",
        "جرّب مجانًا ليومين",
        "جرّب مجانًا لمدة 3 أيام",
        "جرّب مجانًا لمدة 11 يومًا",
        "جرّب مجانًا لمدة 100 يوم",
      ],
    ],
    [
      "marketing:blog.timeToRead",
      [
        "أقل من دقيقة قراءة",
        "دقيقة قراءة",
        "دقيقتا قراءة",
        "3 دقائق قراءة",
        "11 دقيقة قراءة",
        "100 دقيقة قراءة",
      ],
    ],
    [
      "extension:matches.count",
      [
        "لا مطابقات جديدة تنتظر أول رسالة",
        "مطابقة جديدة تنتظر أول رسالة",
        "مطابقتان جديدتان تنتظران أول رسالة",
        "3 مطابقات جديدة تنتظر أول رسالة",
        "11 مطابقة جديدة تنتظر أول رسالة",
        "100 مطابقة جديدة تنتظر أول رسالة",
      ],
    ],
    [
      "extension:insights.liked",
      [
        "لا إعجابات",
        "إعجاب واحد",
        "إعجابان",
        "3 إعجابات",
        "11 إعجابًا",
        "100 إعجاب",
      ],
    ],
    [
      "extension:insights.words",
      [
        "~0 كلمة",
        "~كلمة واحدة",
        "~كلمتان",
        "~3 كلمات",
        "~11 كلمة",
        "~100 كلمة",
      ],
    ],
    [
      "extension:check.fresh",
      [
        "حساب جديد، عمره أقل من يوم. انتبه",
        "حساب جديد، عمره يوم واحد. انتبه",
        "حساب جديد، عمره يومان. انتبه",
        "حساب جديد، عمره 3 أيام. انتبه",
        "حساب جديد، عمره 11 يومًا. انتبه",
        "حساب جديد، عمره 100 يوم. انتبه",
      ],
    ],
  ])("%s has all six forms", async (key, texts) => {
    expect(await atEachCount("ar", key)).toEqual(texts);
  });
});

describe("Spanish periods", () => {
  it.each<[PluralKey, string, string]>([
    ["common:lastDays", "Último día", "Últimos 3 días"],
    ["common:lastMonths", "Último mes", "Últimos 3 meses"],
  ])("%s", async (key, one, three) => {
    const texts = await atEachCount("es", key);
    expect([texts[1], texts[3]]).toEqual([one, three]);
  });
});
