import { X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { Settings } from "@/lib/storage";

const patch = (value: Partial<Settings>) => void storage.setSettings(value);

/** How SWAY writes and what autopilot may do: tone, swipe cap, deal-breakers. */
export const Rules = () => {
  const { t } = useT();
  const settings = useSettings();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label className="text-muted-foreground text-xs">{t("auto.tone")}</Label>
        <ToggleGroup
          type="single"
          value={settings.tone}
          onValueChange={(v) => v && patch({ tone: v as Settings["tone"] })}
        >
          {(["warm", "playful", "direct", "thoughtful"] as const).map(
            (tone) => (
              <ToggleGroupItem key={tone} value={tone}>
                {t(`tone.${tone}`)}
              </ToggleGroupItem>
            ),
          )}
        </ToggleGroup>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label className="text-muted-foreground text-xs">{t("auto.cap")}</Label>
        <ToggleGroup
          type="single"
          size="sm"
          value={String(settings.autoSwipeCap)}
          onValueChange={(v) => v && patch({ autoSwipeCap: Number(v) })}
        >
          {[25, 50, 100].map((n) => (
            <ToggleGroupItem key={n} value={String(n)}>
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-muted-foreground text-xs">
          {t("auto.boundaries")}
        </Label>
        <Boundaries value={settings.boundaries} />
      </div>
    </div>
  );
};

/** One-tap common deal-breakers (matched as words in profiles and respected by drafts). */
const SUGGESTED = ["smoker", "married", "long distance", "no kids"];

/** Deal-breakers as removable chips; type one word, Enter adds it. */
const Boundaries = ({ value }: { value: string[] }) => {
  const { t } = useT();
  const [draft, setDraft] = useState("");

  return (
    <div className="flex flex-col gap-2">
      {value.length ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((b) => (
            <Badge key={b} variant="secondary" className="gap-1 pe-1">
              {b}
              <button
                type="button"
                className="hover:text-destructive rounded-full"
                aria-label={`Remove ${b}`}
                onClick={() =>
                  patch({ boundaries: value.filter((x) => x !== b) })
                }
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED.filter((b) => !value.includes(b)).map((b) => (
          <button
            key={b}
            type="button"
            className="text-muted-foreground hover:text-foreground hover:border-primary rounded-full border border-dashed px-2.5 py-0.5 text-xs"
            onClick={() => patch({ boundaries: [...value, b] })}
          >
            + {b}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const word = draft.trim();
          if (word && !value.includes(word))
            patch({ boundaries: [...value, word] });
          setDraft("");
        }}
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("auto.boundaryAdd")}
          aria-label={t("auto.boundaries")}
          className="h-8"
        />
      </form>
    </div>
  );
};
