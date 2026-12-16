"use client";

import { getAvailableIntervals } from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui-web/toggle-group";

import { usePricingControls } from ".";

export const IntervalSelector = () => {
  const { t } = useTranslation("common");
  const { controls, setControls } = usePricingControls();

  const intervals = getAvailableIntervals({ hidden: false });

  return (
    <ToggleGroup
      aria-label={t("interval")}
      variant="outline"
      value={controls.interval ? [controls.interval] : []}
      onValueChange={(value) => {
        const interval = intervals.find((item) => item === value[0]);
        if (interval) setControls({ interval });
      }}
    >
      {intervals.map((interval) => (
        <ToggleGroupItem
          key={interval}
          value={interval}
          className="min-w-24 capitalize"
        >
          {t(interval)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};
