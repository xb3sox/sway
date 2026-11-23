import { useEffect, useState } from "react";

import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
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

import { useCloudAi, useSettings, useT } from "~/modules/sway/lib/hooks";
import {
  builtinStatus,
  downloadBuiltin,
  isSetUp,
  listModels,
  originOf,
  testProvider,
} from "~/modules/sway/lib/llm";
import {
  PRESETS,
  PRESET_IDS,
  baseUrlOf,
  isPreset,
} from "~/modules/sway/lib/providers";
import { storage } from "~/modules/sway/lib/storage";

import type { BuiltinStatus, TestResult } from "~/modules/sway/lib/llm";
import type {
  PresetId,
  Provider,
  ProviderConfig,
  Tier,
} from "~/modules/sway/lib/providers";
import type { Settings } from "~/modules/sway/lib/storage";

type Result = TestResult | "busy";

/**
 * AI providers: the auto chain in the user's order, each with its own key,
 * model and Test (which says how fast, or exactly why not). `autoTest`
 * checks everything once on mount (first run).
 */
export const AiSetup = ({ autoTest = false }: { autoTest?: boolean }) => {
  const { t } = useT();
  const settings = useSettings();
  const cloudAi = useCloudAi();
  const [results, setResults] = useState<Partial<Record<Provider, Result>>>({});
  const [open, setOpen] = useState<Provider | null>(null);

  const shown = settings.aiOrder.filter(
    (p) =>
      p === "builtin" ||
      p === "ollama" ||
      (p === "cloud" && (cloudAi || settings.aiProvider === "cloud")) ||
      (isPreset(p) && settings.providers[p]),
  );
  const addable = PRESET_IDS.filter((id) => !settings.providers[id]);

  const test = async (p: Provider) => {
    setResults((r) => ({ ...r, [p]: "busy" }));
    const result = await testProvider(p);
    setResults((r) => ({ ...r, [p]: result }));
    return result;
  };

  const testAll = async () => {
    // One click grants every hosted provider's site (the prompt must start
    // inside the click). Local AIs don't wait for it; all run side by side.
    const hosted = shown.filter(isPreset);
    const access = hosted.length
      ? requestAccess(hosted.map((p) => urlOf(p, settings)))
      : Promise.resolve(true);
    await Promise.all(
      shown.map(async (p) => {
        if (isPreset(p)) await access;
        await test(p);
      }),
    );
  };

  useEffect(() => {
    if (autoTest) void testAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const working = shown.find((p) => {
    const r = results[p];
    return r && r !== "busy" && r.ok;
  });
  const busy = Object.values(results).includes("busy");

  const move = (p: Provider, by: -1 | 1) => {
    const order = [...settings.aiOrder];
    const from = order.indexOf(p);
    // Swap with the next *shown* provider, so hidden ones never block a move.
    const to = order.indexOf(shown[shown.indexOf(p) + by]!);
    if (from < 0 || to < 0) return;
    [order[from], order[to]] = [order[to]!, order[from]!];
    void storage.setSettings({ aiOrder: order });
  };

  const add = async (id: PresetId) => {
    if (PRESETS[id].baseUrl) await requestAccess([PRESETS[id].baseUrl]);
    const fresh = await storage.getSettings();
    await storage.setSettings({
      providers: { ...fresh.providers, [id]: { key: "", model: "" } },
    });
    setOpen(id);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2" role="status">
        <span className="flex items-center gap-1.5 text-sm">
          {busy ? (
            <Icons.Loader2 className="text-muted-foreground size-4 animate-spin" />
          ) : working ? (
            <Icons.Check className="size-4 text-emerald-500" />
          ) : Object.keys(results).length ? (
            <Icons.X className="text-destructive size-4" />
          ) : null}
          {busy
            ? t("onb.ai.checking")
            : working
              ? t("ai.using", { name: nameOf(working, t) })
              : Object.keys(results).length
                ? t("ai.none")
                : t("ai.pick")}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void testAll()}
        >
          {t("ai.testAll")}
        </Button>
      </div>

      <Select
        value={settings.aiProvider}
        items={[
          { value: "auto", label: t("ai.autoOrder") },
          ...shown.map((p) => ({ value: p, label: nameOf(p, t) })),
        ]}
        onValueChange={(v) => v && void storage.setSettings({ aiProvider: v })}
      >
        <SelectTrigger className="w-full" aria-label={t("ai.use")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="auto">{t("ai.autoOrder")}</SelectItem>
          {shown.map((p) => (
            <SelectItem key={p} value={p}>
              {nameOf(p, t)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <ol className="flex flex-col gap-2" aria-label={t("ai.order")}>
        {shown.map((p, i) => (
          <ProviderRow
            key={p}
            provider={p}
            first={i === 0}
            last={i === shown.length - 1}
            result={results[p]}
            open={open === p}
            setUp={isSetUp(p, settings, cloudAi)}
            accessUrl={isPreset(p) ? urlOf(p, settings) : undefined}
            onToggle={() => setOpen(open === p ? null : p)}
            onMove={(by) => move(p, by)}
            onTest={() => void test(p)}
          />
        ))}
      </ol>

      {addable.length ? (
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs">{t("ai.add")}</span>
          {(["free", "paid", "local"] as const).map((tier) => {
            const ids = addable.filter((id) => PRESETS[id].tier === tier);
            return ids.length ? (
              <div key={tier} className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground w-14 text-xs">
                  {t(`ai.tier.${tier}`)}
                </span>
                {ids.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="hover:border-primary rounded-full border px-2.5 py-0.5 text-xs"
                    onClick={() => void add(id)}
                  >
                    <Icons.Plus className="me-1 inline size-3" />
                    {PRESETS[id].name}
                  </button>
                ))}
              </div>
            ) : null;
          })}
        </div>
      ) : null}
    </div>
  );
};

const ProviderRow = ({
  provider: p,
  first,
  last,
  result,
  open,
  setUp,
  accessUrl,
  onToggle,
  onMove,
  onTest,
}: {
  provider: Provider;
  first: boolean;
  last: boolean;
  result?: Result;
  open: boolean;
  setUp: boolean;
  /** A hosted provider's site, asked for inside the Test click. */
  accessUrl?: string;
  onToggle: () => void;
  onMove: (by: -1 | 1) => void;
  onTest: () => void;
}) => {
  const { t } = useT();
  const name = nameOf(p, t);
  const panelId = `ai-${p}`;

  return (
    <li className="bg-card rounded-xl border">
      <div className="flex min-h-11 items-center gap-1 ps-3 pe-1">
        <button
          type="button"
          className="flex flex-1 items-center gap-2 py-2 text-start"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <span className="flex flex-1 flex-col">
            <span className="flex items-center gap-1.5 text-sm font-medium">
              {name}
              <Badge variant="secondary" className="text-[10px]">
                {t(`ai.tier.${tierOf(p)}`)}
              </Badge>
            </span>
            <StatusLine result={result} setUp={setUp} />
          </span>
          <Icons.ChevronDown
            className={cn(
              "text-muted-foreground size-4 transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={first}
          aria-label={t("ai.up", { name })}
          onClick={() => onMove(-1)}
        >
          <Icons.ArrowUp />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={last}
          aria-label={t("ai.down", { name })}
          onClick={() => onMove(1)}
        >
          <Icons.ArrowDown />
        </Button>
      </div>

      {open ? (
        <div id={panelId} className="flex flex-col gap-2 border-t p-3">
          {p === "builtin" ? (
            <BuiltinBody onTest={onTest} />
          ) : p === "ollama" ? (
            <OllamaBody />
          ) : p === "cloud" ? (
            <span className="text-muted-foreground text-xs">
              {t("ai.cloudDesc")}
            </span>
          ) : (
            <PresetBody id={p} />
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={result === "busy"}
            onClick={() => {
              // Asked inside the click: the permission prompt needs the gesture.
              void (
                accessUrl ? requestAccess([accessUrl]) : Promise.resolve(true)
              ).then(onTest);
            }}
          >
            {t("settings.test")}
          </Button>
        </div>
      ) : null}
    </li>
  );
};

const StatusLine = ({ result, setUp }: { result?: Result; setUp: boolean }) => {
  const { t } = useT();
  if (result === "busy")
    return (
      <span className="text-muted-foreground text-xs">
        {t("onb.ai.checking")}
      </span>
    );
  if (!result)
    return (
      <span className="text-muted-foreground text-xs">
        {setUp ? t("ai.untested") : t("ai.err.setup")}
      </span>
    );
  return result.ok ? (
    <span className="text-xs text-emerald-600 dark:text-emerald-400">
      {t("ai.works", { s: (result.ms / 1000).toFixed(1) })}
      {result.model ? ` · ${result.model}` : ""}
    </span>
  ) : (
    <span className="text-destructive text-xs">
      {t(`ai.err.${result.code}`)}
    </span>
  );
};

const BuiltinBody = ({ onTest }: { onTest: () => void }) => {
  const { t } = useT();
  const [status, setStatus] = useState<BuiltinStatus | null>(null);
  useEffect(() => {
    void builtinStatus().then(setStatus);
  }, []);

  return (
    <div className="flex flex-col gap-2 text-xs">
      <span className="text-muted-foreground">
        {status ? t(`ai.builtin.${status}`) : t("onb.ai.checking")}
      </span>
      {status === "downloadable" ? (
        <Button
          size="sm"
          onClick={() => {
            setStatus("downloading");
            void (async () => {
              await downloadBuiltin();
              setStatus(await builtinStatus());
              onTest();
            })();
          }}
        >
          <Icons.Download /> {t("ai.download")}
        </Button>
      ) : null}
    </div>
  );
};

const OllamaBody = () => {
  const { t } = useT();
  const settings = useSettings();
  return (
    <>
      <Field
        id="ollama-url"
        label={t("ai.serverUrl")}
        value={settings.ollamaUrl}
        onSave={(ollamaUrl) => void storage.setSettings({ ollamaUrl })}
      />
      <ModelPicker
        provider="ollama"
        value={settings.ollamaModel}
        onChange={(ollamaModel) => void storage.setSettings({ ollamaModel })}
      />
      <span className="text-muted-foreground text-xs">
        {t("ai.ollamaHint")}
      </span>
    </>
  );
};

const PresetBody = ({ id }: { id: PresetId }) => {
  const { t } = useT();
  const settings = useSettings();
  const preset = PRESETS[id];
  const config = settings.providers[id] ?? { key: "", model: "" };
  const save = (patch: Partial<ProviderConfig>) =>
    void updateProvider(id, patch);

  return (
    <>
      {id === "custom" || id === "lmstudio" ? (
        <Field
          id={`${id}-url`}
          label={t("ai.serverUrl")}
          value={config.baseUrl ?? preset.baseUrl}
          placeholder="https://…/v1"
          onSave={(baseUrl) => {
            save({ baseUrl: baseUrl.replace(/\/+$/, "") });
            if (baseUrl) void requestAccess([baseUrl]);
          }}
        />
      ) : null}
      {preset.tier !== "local" ? (
        <Field
          id={`${id}-key`}
          type="password"
          label={t("ai.key")}
          value={config.key}
          placeholder={t("ai.keyHint")}
          onSave={(key) => save({ key })}
        />
      ) : null}
      {preset.keyUrl ? (
        <a
          href={preset.keyUrl}
          target="_blank"
          rel="noreferrer"
          className="text-primary flex items-center gap-1 text-xs underline-offset-2 hover:underline"
        >
          {t(preset.tier === "free" ? "ai.getFreeKey" : "ai.getKey", {
            name: preset.name,
          })}
          <Icons.ExternalLink className="size-3" />
        </a>
      ) : null}
      <ModelPicker
        provider={id}
        value={config.model}
        onChange={(model) => save({ model })}
      />
      <Button
        size="sm"
        variant="ghost"
        className="text-destructive self-start"
        onClick={() => void removeProvider(id)}
      >
        <Icons.Trash2 /> {t("ai.remove")}
      </Button>
    </>
  );
};

/** Models come from the provider itself; "auto" lets SWAY pick the best. */
const ModelPicker = ({
  provider,
  value,
  onChange,
}: {
  provider: "ollama" | PresetId;
  value: string;
  onChange: (model: string) => void;
}) => {
  const { t } = useT();
  const [models, setModels] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      setModels(await listModels(provider, await storage.getSettings()));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const options = [...new Set([...(value ? [value] : []), ...(models ?? [])])];
  const AUTO = "__auto";

  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs" htmlFor={`${provider}-model`}>
        {t("ai.model")}
      </Label>
      <div className="flex gap-1.5">
        <Select
          value={value || AUTO}
          items={[
            { value: AUTO, label: t("ai.modelAuto") },
            ...options.map((m) => ({ value: m, label: m })),
          ]}
          onValueChange={(v) => v && onChange(v === AUTO ? "" : v)}
        >
          <SelectTrigger
            id={`${provider}-model`}
            className="min-w-0 flex-1"
            dir="ltr"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={AUTO}>{t("ai.modelAuto")}</SelectItem>
            {options.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="icon"
          variant="outline"
          disabled={loading}
          aria-label={t("ai.loadModels")}
          onClick={() => void load()}
        >
          <Icons.RefreshCw className={cn(loading && "animate-spin")} />
        </Button>
      </div>
      {failed ? (
        <span className="text-destructive text-xs">{t("ai.modelsFailed")}</span>
      ) : null}
    </div>
  );
};

/** Text field that saves on blur or Enter (never on every keystroke).
 * Keyed by the saved value: a change from elsewhere resets the draft. */
const Field = (props: FieldProps) => (
  <FieldInput key={props.value} {...props} />
);

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onSave: (value: string) => void;
  type?: "text" | "password";
  placeholder?: string;
}

const FieldInput = ({
  id,
  label,
  value,
  onSave,
  type = "text",
  placeholder,
}: FieldProps) => {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    if (draft.trim() !== value) onSave(draft.trim());
  };
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        dir="ltr"
        type={type}
        autoComplete="off"
        spellCheck={false}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
      />
    </div>
  );
};

const tierOf = (p: Provider): Tier =>
  isPreset(p) ? PRESETS[p].tier : p === "cloud" ? "paid" : "local";

const nameOf = (
  p: Provider,
  t: (
    key: "settings.ai.builtin" | "settings.ai.ollama" | "settings.ai.cloud",
  ) => string,
) =>
  isPreset(p)
    ? PRESETS[p].name
    : t(
        p === "builtin"
          ? "settings.ai.builtin"
          : p === "ollama"
            ? "settings.ai.ollama"
            : "settings.ai.cloud",
      );

const urlOf = (p: PresetId, settings: Settings) =>
  baseUrlOf(p, settings.providers[p]);

/** Hosted providers are optional permissions: ask for exactly their sites. */
const requestAccess = async (urls: string[]) => {
  const origins = urls.filter(Boolean).map(originOf);
  if (!origins.length) return true;
  try {
    return await chrome.permissions.request({ origins });
  } catch {
    return false;
  }
};

const updateProvider = async (id: PresetId, patch: Partial<ProviderConfig>) => {
  const fresh = await storage.getSettings();
  const current = fresh.providers[id] ?? { key: "", model: "" };
  await storage.setSettings({
    providers: { ...fresh.providers, [id]: { ...current, ...patch } },
  });
};

const removeProvider = async (id: PresetId) => {
  const fresh = await storage.getSettings();
  await storage.setSettings({
    providers: Object.fromEntries(
      Object.entries(fresh.providers).filter(([k]) => k !== id),
    ),
    ...(fresh.aiProvider === id ? { aiProvider: "auto" as const } : {}),
  });
};
