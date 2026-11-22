import { Bot, Heart, ShieldOff, Zap } from "lucide-react";
import { useState } from "react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { chat } from "@/lib/ai";
import { useAutoSwipe, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { TranslationKey } from "@/lib/i18n";
import type { Settings } from "@/lib/storage";

const patch = (value: Partial<Settings>) => void storage.setSettings(value);

export const SettingsTab = () => {
  const { t } = useT();
  const settings = useSettings();

  return (
    <div className="flex flex-col gap-3">
      <AiCard settings={settings} />

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Heart className="size-3.5" /> {t("settings.voice")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 px-4">
          {(
            [
              ["tone", ["warm", "playful", "direct", "thoughtful"]],
              ["formality", ["casual", "balanced", "polished"]],
              ["humor", ["light", "dry", "goofy"]],
              ["emoji", ["never", "occasional", "often"]],
            ] as const
          ).map(([field, options]) => (
            <div key={field} className="flex flex-col gap-1">
              <Label className="text-xs">{t(`settings.voice.${field}`)}</Label>
              <Select
                value={settings.voice[field]}
                onValueChange={(v) =>
                  patch({ voice: { ...settings.voice, [field]: v } })
                }
              >
                <SelectTrigger
                  className="w-full"
                  aria-label={t(`settings.voice.${field}`)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t(`voice.${field}.${key}` as TranslationKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <ShieldOff className="size-3.5" /> {t("settings.boundaries")}
          </CardTitle>
          <CardDescription className="text-xs">
            {t("settings.boundariesDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4">
          <BoundariesInput
            key={settings.boundaries.join("\n")}
            value={settings.boundaries}
          />
        </CardContent>
      </Card>

      <AutomationCard settings={settings} />

      <div className="flex items-center justify-between px-1 text-xs">
        <Label htmlFor="locale">{t("settings.language")}</Label>
        <Select
          value={settings.locale}
          onValueChange={(v) => patch({ locale: v as Settings["locale"] })}
        >
          <SelectTrigger id="locale" className="h-8 w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="ar">العربية</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

/** Local text state so typing a newline isn't eaten by the trim/filter. */
const BoundariesInput = ({ value }: { value: string[] }) => {
  const { t } = useT();
  const [text, setText] = useState(value.join("\n"));

  return (
    <Textarea
      rows={3}
      aria-label={t("settings.boundaries")}
      placeholder={t("settings.boundariesPlaceholder")}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() =>
        patch({
          boundaries: text
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean),
        })
      }
    />
  );
};

const Field = ({
  id,
  label,
  ...props
}: { id: string; label: string } & ComponentProps<typeof Input>) => (
  <div className="flex flex-col gap-1">
    <Label htmlFor={id} className="text-xs">
      {label}
    </Label>
    <Input id={id} {...props} />
  </div>
);

const AiCard = ({ settings }: { settings: Settings }) => {
  const { t } = useT();
  const [test, setTest] = useState<"idle" | "busy" | "ok" | "fail">("idle");
  // Auto needs nothing but an optional key; full fields only when a provider is pinned.
  const showCloud = settings.aiProvider === "openai";
  const showOllama = settings.aiProvider === "ollama";

  const runTest = async () => {
    setTest("busy");

    try {
      // Cloud endpoints are optional host permissions — this click is the
      // user gesture that grants them.
      if (
        settings.aiProvider !== "builtin" &&
        settings.aiProvider !== "ollama" &&
        settings.openaiKey
      ) {
        await chrome.permissions.request({
          origins: [`${new URL(settings.openaiBaseUrl).origin}/*`],
        });
      }

      const reply = await chat({
        system: "Reply with the single word OK.",
        prompt: "ping",
        temperature: 0,
      });
      setTest(reply ? "ok" : "fail");
    } catch {
      setTest("fail");
    }
  };

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <Bot className="size-3.5" /> {t("settings.ai")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 px-4">
        <Select
          value={settings.aiProvider}
          onValueChange={(v) =>
            patch({ aiProvider: v as Settings["aiProvider"] })
          }
        >
          <SelectTrigger className="w-full" aria-label={t("settings.ai")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(["auto", "builtin", "ollama", "openai"] as const).map((p) => (
              <SelectItem key={p} value={p}>
                {t(`settings.ai.${p}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {showOllama ? (
          <div className="grid grid-cols-2 gap-2">
            <Field
              id="ollama-url"
              label={t("settings.ollamaUrl")}
              key={settings.ollamaUrl}
              defaultValue={settings.ollamaUrl}
              onBlur={(e) =>
                patch({ ollamaUrl: e.target.value.trim().replace(/\/$/, "") })
              }
            />
            <Field
              id="ollama-model"
              label={t("settings.ollamaModel")}
              key={settings.ollamaModel}
              defaultValue={settings.ollamaModel}
              onBlur={(e) => patch({ ollamaModel: e.target.value.trim() })}
            />
          </div>
        ) : null}

        {showCloud ? (
          <div className="flex flex-col gap-2">
            <Field
              id="openai-url"
              label={t("settings.openaiBaseUrl")}
              key={settings.openaiBaseUrl}
              defaultValue={settings.openaiBaseUrl}
              onBlur={(e) =>
                patch({
                  openaiBaseUrl: e.target.value.trim().replace(/\/$/, ""),
                })
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <Field
                id="openai-key"
                type="password"
                autoComplete="off"
                label={t("settings.openaiKey")}
                key={settings.openaiKey}
                defaultValue={settings.openaiKey}
                onBlur={(e) => patch({ openaiKey: e.target.value.trim() })}
              />
              <Field
                id="openai-model"
                label={t("settings.openaiModel")}
                key={settings.openaiModel}
                defaultValue={settings.openaiModel}
                onBlur={(e) => patch({ openaiModel: e.target.value.trim() })}
              />
            </div>
          </div>
        ) : null}

        {settings.aiProvider === "auto" ? (
          <Field
            id="auto-key"
            type="password"
            autoComplete="off"
            label={t("settings.openaiKeyOptional")}
            key={settings.openaiKey}
            defaultValue={settings.openaiKey}
            onBlur={(e) => patch({ openaiKey: e.target.value.trim() })}
          />
        ) : null}

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={test === "busy"}
            onClick={() => void runTest()}
          >
            {test === "busy" ? t("settings.testing") : t("settings.test")}
          </Button>
          <span
            role="status"
            className={
              test === "fail"
                ? "text-destructive text-xs"
                : "text-muted-foreground text-xs"
            }
          >
            {test === "ok"
              ? t("settings.testOk")
              : test === "fail"
                ? t("ai.none")
                : ""}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};

const AutomationCard = ({ settings }: { settings: Settings }) => {
  const { t } = useT();
  const autoSwipe = useAutoSwipe();

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <Zap className="size-3.5" /> {t("settings.automation")}
        </CardTitle>
        <CardDescription className="text-xs">
          {t("settings.automationDesc")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4">
        <div className="flex items-center justify-between gap-3">
          <Label
            htmlFor="auto-swipe"
            className="flex flex-col items-start gap-0.5"
          >
            <span>{t("settings.autoSwipe")}</span>
            <span className="text-muted-foreground text-xs font-normal">
              {autoSwipe.enabled
                ? `${t(`autoswipe.status.${autoSwipe.status}`)} · ${autoSwipe.liked + autoSwipe.passed}/${settings.autoSwipeCap}${autoSwipe.lastAction ? ` · ${autoSwipe.lastAction}` : ""}`
                : t("settings.autoSwipeDesc")}
            </span>
          </Label>
          <Switch
            id="auto-swipe"
            checked={autoSwipe.enabled}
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
          <Label htmlFor="swipe-cap" className="text-xs font-normal">
            {t("settings.autoSwipeCap")}
          </Label>
          <Input
            id="swipe-cap"
            type="number"
            min={1}
            max={200}
            className="h-8 w-20"
            key={settings.autoSwipeCap}
            defaultValue={settings.autoSwipeCap}
            onBlur={(e) =>
              patch({
                autoSwipeCap: Math.min(
                  200,
                  Math.max(1, Number(e.target.value) || 50),
                ),
              })
            }
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label
            htmlFor="auto-send"
            className="flex flex-col items-start gap-0.5"
          >
            <span>{t("settings.autoSend")}</span>
            <span className="text-muted-foreground text-xs font-normal">
              {t("settings.autoSendDesc")}
            </span>
          </Label>
          <Switch
            id="auto-send"
            checked={settings.autoSend}
            onCheckedChange={(autoSend) => patch({ autoSend })}
          />
        </div>
      </CardContent>
    </Card>
  );
};
