"use client";

import { useTranslation } from "@workspace/i18n";
import { Badge } from "@workspace/ui-web/badge";

const ENGINE_KEYS = {
  local: "ai.engineLocal",
  cloud: "ai.engineCloud",
  heuristic: "ai.engineHeuristic",
} as const;

export const engineLabelKey = (engine: string) =>
  ENGINE_KEYS[engine as keyof typeof ENGINE_KEYS] ?? ENGINE_KEYS.heuristic;

export const EngineBadge = ({ engine }: { engine: string }) => {
  const { t } = useTranslation("sway");

  return <Badge variant="outline">{t(engineLabelKey(engine))}</Badge>;
};
