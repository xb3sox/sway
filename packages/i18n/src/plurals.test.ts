import { createInstance } from "i18next";
import { describe, expect, it } from "vitest";

import { getInitOptions } from "./config";
import { loadLocaleResources } from "./utils";

const COUNTS = [0, 1, 2, 3, 11, 100] as const;

const daysRemaining = async (locale: string) => {
  const i18n = createInstance();
  await i18n.init({
    ...getInitOptions({ locale }),
    resources: await loadLocaleResources(locale),
    initAsync: false,
  });
  return COUNTS.map((count) => i18n.t("common:daysRemaining", { count }));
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
    expect(await daysRemaining(locale)).toEqual(texts);
  });
});
