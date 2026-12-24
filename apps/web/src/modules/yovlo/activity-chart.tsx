"use client";
import { useId, useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { intlLocale } from "@workspace/shared/utils";
import { useBreakpoint } from "@workspace/ui-web";
import { Button } from "@workspace/ui-web/button";
import {
  Bar,
  BarChart,
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@workspace/ui-web/chart";

import { useBrowserTimeZone } from "./local-time";

import type { ChartConfig } from "@workspace/ui-web/chart";

interface PlotPoint {
  end: number;
  sent?: number;
  likes?: number;
  dates?: number;
  count?: number;
}
interface Series {
  key: "sent" | "likes" | "dates" | "count";
  label: string;
  color: string;
}

export function ActivityChart({
  data: points,
  series,
  title,
  filterLabel,
  mode = "bar",
  timeZone: fixedTimeZone,
}: {
  data: PlotPoint[];
  series: Series[];
  title: string;
  filterLabel?: string;
  mode?: "bar" | "area";
  /** Zone for the day labels. The browser's own when left out. */
  timeZone?: string;
}) {
  const { i18n } = useTranslation("dashboard");
  const browserTimeZone = useBrowserTimeZone();
  const timeZone = fixedTimeZone ?? browserTimeZone;
  const day = new Intl.DateTimeFormat(intlLocale(i18n.language), {
    day: "numeric",
    month: "short",
    timeZone,
  });
  const dayNumber = new Intl.DateTimeFormat(intlLocale(i18n.language), {
    day: "numeric",
    timeZone,
  });
  const data = points.map((point) => ({
    ...point,
    label: day.format(point.end),
    shortLabel: dayNumber.format(point.end),
  }));
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const mobile = useBreakpoint("sm", "max");
  const [selected, setSelected] = useState<Series["key"] | "all" | null>(null);
  const active =
    selected ??
    (mobile && series.length > 1 ? (series[0]?.key ?? "all") : "all");
  const visible =
    active === "all" ? series : series.filter((s) => s.key === active);
  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.label, color: s.color }]),
  );
  const chartCommon = {
    accessibilityLayer: true,
    data,
    margin: { left: -14, right: 8, top: 12, bottom: 0 },
  };
  const grid = (
    <CartesianGrid
      vertical={false}
      stroke="var(--border)"
      strokeDasharray="3 4"
    />
  );
  const xAxis = (
    <XAxis
      dataKey={mobile && mode === "bar" ? "shortLabel" : "label"}
      axisLine={false}
      tickLine={false}
      tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
      tickMargin={9}
      minTickGap={mobile ? 3 : 8}
    />
  );
  const yAxis = (
    <YAxis
      axisLine={false}
      tickLine={false}
      tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
      allowDecimals={false}
      tickCount={4}
      width={34}
      domain={[0, (max: number) => Math.max(max, 1)]}
    />
  );
  const tooltip = (
    <ChartTooltip
      cursor={{ fill: "var(--muted)" }}
      content={<ChartTooltipContent />}
    />
  );
  return (
    <div className="min-w-0" aria-label={title} role="group">
      {series.length > 1 && filterLabel && (
        <div
          className="mb-2 hidden items-center gap-1 sm:flex sm:w-fit sm:max-w-full sm:flex-wrap"
          role="group"
          aria-label={filterLabel}
        >
          <Button
            variant={active === "all" ? "outline" : "ghost"}
            size="sm"
            aria-pressed={active === "all"}
            className="h-8 rounded-md px-2.5 text-xs sm:w-auto"
            onClick={() => setSelected("all")}
          >
            {filterLabel}
          </Button>
          {series.map((s) => (
            <Button
              key={s.key}
              variant={active === s.key ? "outline" : "ghost"}
              size="sm"
              aria-pressed={active === s.key}
              className="h-8 rounded-md px-2 text-xs sm:w-auto"
              onClick={() => setSelected(s.key)}
            >
              <span
                className="size-2 rounded-sm"
                style={{ background: s.color }}
                aria-hidden
              />
              {s.label}
            </Button>
          ))}
        </div>
      )}
      {series.length > 1 && filterLabel && (
        <select
          aria-label={title}
          value={active}
          onChange={(e) => {
            const value = e.target.value;
            const matching = series.find((s) => s.key === value);
            setSelected(matching?.key ?? "all");
          }}
          className="bg-background text-foreground ms-auto mb-2 block h-10 max-w-full rounded-lg border px-3 text-sm sm:hidden"
        >
          <option value="all">{filterLabel}</option>
          {series.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      )}
      <ChartContainer
        id={id}
        config={config}
        dir="ltr"
        className={
          mode === "area"
            ? "aspect-auto h-[174px] w-full sm:h-[194px]"
            : "aspect-auto h-[190px] w-full sm:h-[222px]"
        }
      >
        {mode === "area" ? (
          <AreaChart {...chartCommon}>
            {grid}
            {xAxis}
            {yAxis}
            {tooltip}
            {visible.map((s) => (
              <Area
                key={s.key}
                type="linear"
                dataKey={s.key}
                stroke={`var(--color-${s.key})`}
                strokeWidth={2.5}
                fill={`var(--color-${s.key})`}
                fillOpacity={0.12}
                dot={{ r: 3, strokeWidth: 1.5, fill: "var(--card)" }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        ) : (
          <BarChart {...chartCommon} barGap={3}>
            {grid}
            {xAxis}
            {yAxis}
            {tooltip}
            {visible.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                fill={`var(--color-${s.key})`}
                radius={[4, 4, 0, 0]}
                maxBarSize={26}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        )}
      </ChartContainer>
      <div className="sr-only overflow-hidden">
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">{title}</th>
              {visible.map((s) => (
                <th key={s.key} scope="col">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.end}>
                <th scope="row">{point.label}</th>
                {visible.map((s) => (
                  <td key={s.key}>{point[s.key] ?? 0}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
