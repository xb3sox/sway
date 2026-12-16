"use client";

import { getAvailableIntervals } from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { Icons } from "@workspace/ui-web/icons";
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
          className="aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-foreground text-muted-foreground min-w-24 capitalize"
        >
          {controls.interval === interval && (
            <Icons.Check aria-hidden="true" className="size-3.5" />
          )}
          {t(interval)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};
