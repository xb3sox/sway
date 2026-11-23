import { useEffect, useState } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui-web/collapsible";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";
import { Label } from "@workspace/ui-web/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui-web/select";
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui-web/toggle-group";

import { chat } from "~/modules/sway/lib/ai";
import {
  useCloudAi,
  useGoal,
  useProfile,
  useSettings,
  useT,
} from "~/modules/sway/lib/hooks";
import { storage } from "~/modules/sway/lib/storage";

import type { ComponentProps } from "react";
import type { Settings } from "~/modules/sway/lib/storage";

const DAY = 86_400_000;

/** Selected toggle = filled pill (Base UI marks it `data-pressed`). */
const PILL =
  "data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:border-primary h-8 rounded-full px-3 text-xs";

const AI_PROVIDERS = ["auto", "builtin", "ollama", "openai", "cloud"] as const;
const SPANS = [
  [14, "goal.weeks2"],
  [30, "goal.month"],
  [90, "goal.months3"],
] as const;

export const daysLeft = (deadline: string) =>
  Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / DAY));

/** Goal in two taps: how many dates, by when. Text comes from the imported profile. */
export const GoalPicker = () => {
  const { t } = useT();
  const goal = useGoal();
  const profile = useProfile();
  const target = goal?.targetDates ?? 0;
  const span = goal
    ? Math.round((Date.parse(goal.deadline) - goal.createdAt) / DAY)
    : 0;

  const save = (targetDates: number, days: number) => {
    const createdAt = Date.now();
    void storage.setGoal({
      text: profile?.lookingFor || t("goal.default"),
      targetDates,
      datesDone: goal?.datesDone ?? 0,
      deadline: new Date(createdAt + days * DAY).toISOString(),
      createdAt,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label className="text-muted-foreground text-xs">
          {t("onb.goal.dates")}
        </Label>
        <ToggleGroup
          variant="outline"
          value={target ? [String(target)] : []}
          onValueChange={([v]) => v && save(Number(v), span || 30)}
        >
          {[1, 2, 3, 5].map((n) => (
            <ToggleGroupItem
              key={n}
              value={String(n)}
              className={cn(PILL, "w-11")}
            >
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-muted-foreground text-xs">
          {t("onb.goal.by")}
        </Label>
        <ToggleGroup
          variant="outline"
          value={
            span
              ? [
                  String(
                    SPANS.reduce(
                      (a, [d]) =>
                        Math.abs(d - span) < Math.abs(a - span) ? d : a,
                      30,
                    ),
                  ),
                ]
              : []
          }
          onValueChange={([v]) => v && save(target || 2, Number(v))}
        >
          {SPANS.map(([days, key]) => (
            <ToggleGroupItem key={days} value={String(days)} className={PILL}>
              {t(key)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
};

const patch = (value: Partial<Settings>) => void storage.setSettings(value);

/**
 * Free OpenAI-compatible tiers (checked 2026-11). One tap fills base URL +
 * model and opens the key page. shortcut: model ids drift, editable under Advanced.
 */
const FREE_PROVIDERS = [
  {
    name: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "openai/gpt-oss-120b",
    signup: "https://console.groq.com/keys",
  },
  {
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    signup: "https://openrouter.ai/settings/keys",
  },
];

const Field = ({
  id,
  label,
  ...props
}: { id: string; label: string } & ComponentProps<typeof Input>) => (
  <div className="flex flex-col gap-1">
    <Label htmlFor={id} className="text-xs">
      {label}
    </Label>
    <Input id={id} dir="ltr" {...props} />
  </div>
);

/**
 * AI status with one Test button; provider details hide under Advanced.
 * `autoTest` runs the check on mount (onboarding).
 */
export const AiSetup = ({ autoTest = false }: { autoTest?: boolean }) => {
  const { t } = useT();
  const settings = useSettings();
  const cloudAi = useCloudAi();
  const providers = AI_PROVIDERS.filter(
    (v) => v !== "cloud" || cloudAi || settings.aiProvider === "cloud",
  );
  const [test, setTest] = useState<"idle" | "busy" | "ok" | "fail">("idle");

  const runTest = async () => {
    setTest("busy");
    try {
      // Cloud endpoints are optional host permissions — this click grants them.
      if (
        settings.openaiKey &&
        (settings.aiProvider === "auto" || settings.aiProvider === "openai")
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

  useEffect(() => {
    if (autoTest) void runTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const p = settings.aiProvider;
  // First run: once an AI answers, the key fields are just noise.
  const showKey =
    (p === "auto" || p === "openai") && !(autoTest && test === "ok");
  const blur =
    (key: keyof Settings) => (e: React.FocusEvent<HTMLInputElement>) =>
      patch({ [key]: e.target.value.trim().replace(/\/$/, "") });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2" role="status">
        <span className="flex items-center gap-1.5 text-sm">
          {test === "busy" ? (
            <Icons.Loader2 className="text-muted-foreground size-4 animate-spin" />
          ) : test === "ok" ? (
            <Icons.Check className="size-4 text-emerald-500" />
          ) : test === "fail" ? (
            <Icons.X className="text-destructive size-4" />
          ) : null}
          {test === "busy"
            ? t("onb.ai.checking")
            : test === "ok"
              ? t("onb.ai.ok")
              : test === "fail"
                ? t("ai.none")
                : t(`settings.ai.${p}`)}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={test === "busy"}
          onClick={() => void runTest()}
        >
          {t("settings.test")}
        </Button>
      </div>

      {showKey ? (
        <Field
          id="ai-key"
          type="password"
          autoComplete="off"
          label={t("settings.openaiKey")}
          placeholder="sk-…"
          key={settings.openaiKey}
          defaultValue={settings.openaiKey}
          onBlur={blur("openaiKey")}
        />
      ) : null}

      {showKey ? (
        <div className="-mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">{t("settings.freeKey")}</span>
          {FREE_PROVIDERS.map((f) => (
            <button
              key={f.name}
              type="button"
              className="hover:border-primary rounded-full border px-2.5 py-0.5"
              onClick={() => {
                patch({ openaiBaseUrl: f.baseUrl, openaiModel: f.model });
                void chrome.tabs.create({ url: f.signup });
              }}
            >
              {f.name}
            </button>
          ))}
        </div>
      ) : null}

      <Collapsible>
        <CollapsibleTrigger className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs [&[data-panel-open]>svg]:rotate-180">
          {t("common.advanced")}{" "}
          <Icons.ChevronDown className="size-3.5 transition-transform" />
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-2 pt-2">
          <Select
            value={p}
            items={providers.map((v) => ({
              value: v,
              label: t(`settings.ai.${v}`),
            }))}
            onValueChange={(v) => v && patch({ aiProvider: v })}
          >
            <SelectTrigger
              className="w-full"
              aria-label={t("settings.ai.title")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {providers.map((v) => (
                <SelectItem key={v} value={v}>
                  {t(`settings.ai.${v}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {p === "auto" || p === "ollama" ? (
            <div className="grid grid-cols-2 gap-2">
              <Field
                id="ollama-url"
                label={t("settings.ollamaUrl")}
                key={settings.ollamaUrl}
                defaultValue={settings.ollamaUrl}
                onBlur={blur("ollamaUrl")}
              />
              <Field
                id="ollama-model"
                label={t("settings.ollamaModel")}
                key={settings.ollamaModel}
                defaultValue={settings.ollamaModel}
                onBlur={blur("ollamaModel")}
              />
            </div>
          ) : null}
          {p === "auto" || p === "openai" ? (
            <div className="grid grid-cols-2 gap-2">
              <Field
                id="openai-url"
                label={t("settings.openaiBaseUrl")}
                key={settings.openaiBaseUrl}
                defaultValue={settings.openaiBaseUrl}
                onBlur={blur("openaiBaseUrl")}
              />
              <Field
                id="openai-model"
                label={t("settings.openaiModel")}
                key={settings.openaiModel}
                defaultValue={settings.openaiModel}
                onBlur={blur("openaiModel")}
              />
            </div>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};

/**
 * Shows a tinder page in the user's existing tinder tab (focusing it), or
 * opens one. The panel controls; the actions happen in tinder.
 */
const openTinder = async (path: string) => {
  const url = `https://tinder.com${path}`;
  // Tinder allows one active tab: reuse the one used last (a full load reclaims it).
  const [tab] = (
    await chrome.tabs.query({
      url: ["https://tinder.com/*", "https://*.tinder.com/*"],
    })
  ).sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));

  if (tab?.id === undefined) {
    await chrome.tabs.create({ url });
    return;
  }

  await chrome.tabs.update(tab.id, { url, active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
};

export const openChat = (matchId?: string) => {
  if (matchId) void storage.setOpening({ matchId, at: Date.now() });
  void openTinder(matchId ? `/app/messages/${matchId}` : "/app/messages");
};

/** Opens the user's own tinder profile; the content script imports it. */
export const openTinderProfile = () => void openTinder("/app/profile");
