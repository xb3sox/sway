import {
  Flame,
  MessageCircle,
  ShieldOff,
  TriangleAlert,
  X,
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAutoSwipe, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { Settings } from "@/lib/storage";

const patch = (value: Partial<Settings>) => void storage.setSettings(value);

/** Everything SWAY may do on its own — each switch off by default. */
export const AutopilotTab = () => {
  const { t } = useT();
  const settings = useSettings();
  const swipe = useAutoSwipe();
  const [confirmSend, setConfirmSend] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <MessageCircle className="size-4" /> {t("auto.chat")}
          </CardTitle>
          <p className="text-muted-foreground text-xs">{t("auto.draftNote")}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-muted-foreground text-xs">
              {t("auto.tone")}
            </Label>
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
            <Label
              htmlFor="auto-send"
              className="flex flex-col items-start gap-0.5"
            >
              <span>{t("auto.send")}</span>
              <span className="text-muted-foreground text-xs font-normal">
                {t("auto.sendDesc")}
              </span>
            </Label>
            <Switch
              id="auto-send"
              checked={settings.autoSend}
              // Turning on needs an explicit second tap; turning off is instant.
              onCheckedChange={(on) =>
                on ? setConfirmSend(true) : patch({ autoSend: false })
              }
            />
          </div>
          {confirmSend && !settings.autoSend ? (
            <div className="bg-destructive/10 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="text-destructive flex items-center gap-1.5 text-xs">
                <TriangleAlert className="size-3.5" /> {t("auto.warn")}
              </span>
              <div className="flex gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7"
                  onClick={() => setConfirmSend(false)}
                  aria-label="Cancel"
                >
                  <X />
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-7 text-xs"
                  onClick={() => {
                    patch({ autoSend: true });
                    setConfirmSend(false);
                  }}
                >
                  {t("auto.sendConfirm")}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Flame className="size-4" /> {t("auto.swipe")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          <div className="flex items-center justify-between gap-3">
            <Label
              htmlFor="auto-swipe"
              className="flex flex-col items-start gap-0.5"
            >
              <span>{t("auto.swipeOn")}</span>
              <span className="text-muted-foreground text-xs font-normal">
                {swipe.enabled
                  ? `${t(`autoswipe.status.${swipe.status}`)} · ♥ ${swipe.liked} · ✗ ${swipe.passed}${swipe.lastAction ? ` · ${swipe.lastAction}` : ""}`
                  : t("auto.swipeDesc")}
              </span>
            </Label>
            <Switch
              id="auto-swipe"
              checked={swipe.enabled}
              // Enabling starts a new session: counters reset.
              onCheckedChange={(enabled) =>
                void storage.setAutoSwipe(
                  enabled
                    ? {
                        enabled,
                        liked: 0,
                        passed: 0,
                        lastAction: null,
                        status: "idle",
                      }
                    : { enabled },
                )
              }
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label className="text-muted-foreground text-xs">
              {t("auto.cap")}
            </Label>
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
          {swipe.enabled || settings.autoSend ? (
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <TriangleAlert className="size-3.5" /> {t("auto.warn")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <ShieldOff className="size-4" /> {t("auto.boundaries")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4">
          <Boundaries value={settings.boundaries} />
        </CardContent>
      </Card>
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
