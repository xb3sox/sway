import { useEffect, useState } from "react";

import { cn } from "@workspace/ui";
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

import { UpgradePrompt } from "~/modules/yovlo/components/panel/account";
import { HIT } from "~/modules/yovlo/components/panel/kit";
import { useAccount } from "~/modules/yovlo/lib/account";
import {
  useCloudAi,
  useCloudConsent,
  useFreeConsent,
  useSettings,
  useT,
} from "~/modules/yovlo/lib/hooks";
import {
  builtinStatus,
  downloadBuiltin,
  cloudAllowed,
  chainOf,
  isOllamaSetUp,
  isSetUp,
  listModels,
  originOf,
  testProvider,
} from "~/modules/yovlo/lib/llm";
import {
  PRESETS,
  PRESET_IDS,
  baseUrlOf,
  isSafeAiUrl,
  isPreset,
} from "~/modules/yovlo/lib/providers";
import { getKeys } from "~/modules/yovlo/lib/secrets";
import { storage } from "~/modules/yovlo/lib/storage";

import type { BuiltinStatus, TestResult } from "~/modules/yovlo/lib/llm";
import type {
  PresetId,
  Provider,
  ProviderConfig,
} from "~/modules/yovlo/lib/providers";
import type { Settings } from "~/modules/yovlo/lib/storage";

type Result = TestResult | "busy";

/**
 * Not installed, not offered by this browser, or not set up: a state, not an
 * error. Shown in grey, so a first run is not a wall of red.
 */
const ABSENT = new Set([
  "offline",
  "internet",
  "unavailable",
  "setup",
  "plan",
  "download",
]);

/** These say that there is no AI to ask yet. */
const NOT_SET_UP = new Set(["unavailable", "setup", "plan", "download"]);

const isFailure = (result?: Result): boolean =>
  !!result && result !== "busy" && !result.ok && !ABSENT.has(result.code);

/**
 * AI providers: the auto chain in the user's order, each with its own key,
 * model and Test (which says how fast, or exactly why not). `autoTest`
 * checks everything once on mount (first run).
 */
export const AiSetup = ({ autoTest = false }: { autoTest?: boolean }) => {
  const { t } = useT();
  const settings = useSettings();
  const cloudAi = useCloudAi();
  const { user, plusOnSale, freeDrafts } = useAccount();
  const consent = useCloudConsent();
  const freeConsent = useFreeConsent();
  // Never in `candidates`: a test would take a free draft.
  const isFreeOn =
    !!user && !!freeDrafts && (consent ?? freeConsent) === user.id;
  const [results, setResults] = useState<Partial<Record<Provider, Result>>>({});
  const [open, setOpen] = useState<Provider | null>(null);
  const [browserStatus, setBrowserStatus] = useState<BuiltinStatus | null>(
    null,
  );
  useEffect(() => {
    let active = true;
    void builtinStatus().then((status) => {
      if (active) setBrowserStatus(status);
      return status;
    });
    return () => {
      active = false;
    };
  }, []);
  const candidates = chainOf(settings, cloudAllowed(cloudAi, consent));
  const browserReady =
    candidates.includes("builtin") && browserStatus === "available";

  const shown = settings.aiOrder.filter(
    (p) =>
      p === "builtin" ||
      p === "ollama" ||
      // Cloud needs the plan, a way to buy it or free drafts; a picked one
      // stays in view.
      (p === "cloud" &&
        (cloudAi ||
          plusOnSale ||
          freeDrafts !== null ||
          settings.aiProvider === "cloud")) ||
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
    const hosted = candidates.filter(isPreset);
    const urls = [
      ...hosted.map((p) => urlOf(p, settings)),
      ...(candidates.includes("ollama") ? [settings.ollamaUrl] : []),
    ];
    const access = urls.length ? requestAccess(urls) : Promise.resolve(true);
    await Promise.all(
      candidates.map(async (p) => {
        if (isPreset(p) || p === "ollama") await access;
        await test(p);
      }),
    );
  };

  useEffect(() => {
    if (autoTest) void testAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const working = candidates.find((p) => {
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

  const tested = candidates.some((p) => results[p] !== undefined);
  // Set up, and still no answer: "No AI connected" would be false.
  const isBroken = candidates.some((p) => {
    const r = results[p];
    if (!r || r === "busy" || r.ok || NOT_SET_UP.has(r.code)) return false;
    return p !== "ollama" || r.code !== "offline" || isOllamaSetUp(settings);
  });
  const hasFailure = !isFreeOn && candidates.some((p) => isFailure(results[p]));

  return (
    <div className="flex flex-col gap-3">
      {/* One answer first: is there an AI YOVLO can use right now? */}
      <div
        role="status"
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-xl border p-3",
          working
            ? "border-success/40 bg-success/10"
            : hasFailure && !busy
              ? "border-destructive/40 bg-destructive/10"
              : "bg-muted/40",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg",
            working
              ? "bg-success text-success-foreground"
              : hasFailure && !busy
                ? "bg-destructive text-destructive-foreground"
                : "bg-muted text-muted-foreground",
          )}
        >
          {busy ? (
            <Icons.Loader2 className="size-4 animate-spin" />
          ) : working ? (
            <Icons.Check className="size-4" />
          ) : hasFailure ? (
            <Icons.X className="size-4" />
          ) : (
            <Icons.Sparkles className="size-4" />
          )}
        </span>
        <span className="flex min-w-40 flex-1 flex-col">
          <span className="text-sm font-medium">
            {busy
              ? t("onb.ai.checking")
              : working
                ? t("ai.using", { name: nameOf(working, t) })
                : browserReady && !tested
                  ? t("ai.browserReady")
                  : isFreeOn
                    ? t("ai.using", { name: nameOf("cloud", t) })
                    : tested
                      ? t(isBroken ? "ai.err.unknown" : "ai.none")
                      : t("ai.testConfigured")}
          </span>
          {!busy && tested && !working && !isFreeOn && !isBroken ? (
            <span className="text-muted-foreground text-xs">
              {t("ai.noneHint")}
            </span>
          ) : null}
        </span>
        <Button
          size="sm"
          variant="ghost"
          className={cn(HIT, "shrink-0")}
          disabled={busy}
          onClick={() => void testAll()}
        >
          <Icons.RefreshCw className={cn("size-4", busy && "animate-spin")} />
          {t("settings.test")}
        </Button>
      </div>

      <ul className="flex flex-col gap-2" aria-label={t("ai.order")}>
        {shown.map((p) => (
          <ProviderRow
            key={p}
            provider={p}
            result={results[p]}
            open={open === p}
            setUp={isSetUp(
              p,
              settings,
              cloudAllowed(cloudAi, consent) || isFreeOn,
            )}
            canTest={p !== "cloud" || freeDrafts === null}
            accessUrl={
              isPreset(p)
                ? urlOf(p, settings)
                : p === "ollama"
                  ? settings.ollamaUrl
                  : undefined
            }
            onToggle={() => setOpen(open === p ? null : p)}
            onTest={() => void test(p)}
          />
        ))}
      </ul>

      {addable.length ? <AddProvider ids={addable} onAdd={add} /> : null}

      <Advanced shown={shown} onMove={move} />
    </div>
  );
};

/** "Add an AI": one button; the choices (free first) open under it. */
const AddProvider = ({
  ids,
  onAdd,
}: {
  ids: PresetId[];
  onAdd: (id: PresetId) => Promise<void>;
}) => {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        className={cn(HIT, "border-dashed")}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icons.Plus /> {t("ai.add")}
      </Button>
      {open ? (
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground flex gap-1.5 text-xs">
            <Icons.Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t("ai.hostedNote")}
          </span>
          {(["free", "paid", "local"] as const).map((tier) => {
            const list = ids.filter((id) => PRESETS[id].tier === tier);
            return list.length ? (
              <div key={tier} className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs">
                  {t(`ai.tier.${tier}`)}
                </span>
                <div className="flex flex-wrap gap-x-1.5 gap-y-2">
                  {list.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={cn(
                        HIT,
                        "hover:border-primary bg-card min-h-9 rounded-full border px-3 text-xs font-medium",
                      )}
                      onClick={() => {
                        setOpen(false);
                        void onAdd(id);
                      }}
                    >
                      {PRESETS[id].name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null;
          })}
        </div>
      ) : null}
    </div>
  );
};

/** Power users only: pin one AI, or change the fallback order. */
const Advanced = ({
  shown,
  onMove,
}: {
  shown: Provider[];
  onMove: (p: Provider, by: -1 | 1) => void;
}) => {
  const { t } = useT();
  const settings = useSettings();
  return (
    <details className="group">
      <summary
        className={cn(
          HIT,
          "text-muted-foreground hover:text-foreground flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-xs",
        )}
      >
        <Icons.ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
        {t("ai.advanced")}
      </summary>
      <div className="flex flex-col gap-3 pt-1">
        <Select
          value={settings.aiProvider}
          items={[
            { value: "auto", label: t("ai.autoOrder") },
            ...shown.map((p) => ({ value: p, label: nameOf(p, t) })),
          ]}
          onValueChange={(v) =>
            v && void storage.setSettings({ aiProvider: v })
          }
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
        {settings.aiProvider === "cloud" ? <UpgradePrompt /> : null}
        <ol className="flex flex-col gap-1">
          {shown.map((p, i) => {
            const name = nameOf(p, t);
            return (
              <li key={p} className="flex min-h-9 items-center gap-2 text-sm">
                <span className="text-muted-foreground w-4 shrink-0 text-xs tabular-nums">
                  {i + 1}
                </span>
                <span className="flex-1 truncate">{name}</span>
                <Button
                  size="icon-lg"
                  variant="ghost"
                  disabled={i === 0}
                  aria-label={t("ai.up", { name })}
                  onClick={() => onMove(p, -1)}
                >
                  <Icons.ArrowUp />
                </Button>
                <Button
                  size="icon-lg"
                  variant="ghost"
                  disabled={i === shown.length - 1}
                  aria-label={t("ai.down", { name })}
                  onClick={() => onMove(p, 1)}
                >
                  <Icons.ArrowDown />
                </Button>
              </li>
            );
          })}
        </ol>
      </div>
    </details>
  );
};

const ProviderRow = ({
  provider: p,
  result,
  open,
  setUp,
  canTest,
  accessUrl,
  onToggle,
  onTest,
}: {
  provider: Provider;
  result?: Result;
  open: boolean;
  setUp: boolean;
  canTest: boolean;
  /** A hosted provider's site, asked for inside the Test click. */
  accessUrl?: string;
  onToggle: () => void;
  onTest: () => void;
}) => {
  const { t } = useT();
  const name = nameOf(p, t);
  const panelId = `ai-${p}`;

  return (
    <li className="bg-card rounded-xl border">
      <div className="flex min-h-12 items-center">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-start"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <StatusDot result={result} setUp={setUp} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium [overflow-wrap:anywhere]">
              {name}
            </span>
            {canTest || !setUp ? (
              <StatusLine result={result} setUp={setUp} />
            ) : null}
          </span>
          <Icons.ChevronDown
            className={cn(
              "text-muted-foreground size-4 shrink-0 transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </div>

      {open ? (
        <div id={panelId} className="flex flex-col gap-2 border-t p-3">
          {p === "builtin" ? (
            <BuiltinBody onTest={onTest} />
          ) : p === "ollama" ? (
            <OllamaBody />
          ) : p === "cloud" ? (
            <CloudBody />
          ) : (
            <PresetBody id={p} />
          )}
          {canTest ? (
            <Button
              size="sm"
              className={HIT}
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
          ) : null}
        </div>
      ) : null}
    </li>
  );
};

/** Green = works, red = failed, grey = not checked yet. */
const StatusDot = ({ result, setUp }: { result?: Result; setUp: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "size-2 shrink-0 rounded-full",
      result === "busy"
        ? "bg-muted-foreground/50 animate-pulse"
        : result?.ok
          ? "bg-success"
          : isFailure(result)
            ? "bg-destructive"
            : setUp || result
              ? "bg-muted-foreground/40"
              : "border-muted-foreground/40 border",
    )}
  />
);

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
    <span className="text-success text-xs">
      {t("ai.works", { s: (result.ms / 1000).toFixed(1) })}
      {result.model ? (
        <>
          {" · "}
          <span dir="ltr">{result.model}</span>
        </>
      ) : null}
    </span>
  ) : (
    <span
      className={cn(
        "text-xs",
        isFailure(result) ? "text-destructive" : "text-muted-foreground",
      )}
    >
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
          className={HIT}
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
        validate={isSafeAiUrl}
        onSave={(url) => {
          const ollamaUrl = url.replace(/\/+$/, "");
          void storage.setSettings({ ollamaUrl });
          void requestAccess([ollamaUrl]);
        }}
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
  const key = useSavedKey(id, config);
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
          validate={isSafeAiUrl}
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
          value={key}
          placeholder={t("ai.keyHint")}
          onSave={(key) => save({ key })}
        />
      ) : null}
      {preset.keyUrl ? (
        <a
          href={preset.keyUrl}
          target="_blank"
          rel="noreferrer"
          className={cn(
            HIT,
            "text-primary flex min-h-8 items-center gap-1 text-xs underline-offset-2 hover:underline",
          )}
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
        className={cn(HIT, "text-destructive self-start")}
        onClick={() => void removeProvider(id)}
      >
        <Icons.Trash2 /> {t("ai.remove")}
      </Button>
    </>
  );
};

/** Models come from the provider itself; "auto" lets YOVLO pick the best. */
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
  /** Rejects a value: not saved, and the field says why. */
  validate?: (value: string) => boolean;
}

const FieldInput = ({
  id,
  label,
  value,
  onSave,
  type = "text",
  placeholder,
  validate,
}: FieldProps) => {
  const { t } = useT();
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const commit = () => {
    const next = draft.trim();
    if (next === value) return setInvalid(false);
    if (next && validate && !validate(next)) return setInvalid(true);
    setInvalid(false);
    onSave(next);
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
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
      />
      {invalid ? (
        <span
          id={`${id}-error`}
          role="alert"
          className="text-destructive text-xs"
        >
          {t("ai.urlHttps")}
        </span>
      ) : null}
    </div>
  );
};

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

/** The provider's key, read from the secret store (settings keep only `keySet`). */
const useSavedKey = (id: PresetId, config: ProviderConfig) => {
  const [key, setKey] = useState("");
  // Re-read whenever this provider's settings are saved (a new object).
  const version = config;
  useEffect(() => {
    let live = true;
    getKeys()
      .then((keys) => live && setKey(keys[id] ?? ""))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- re-read on save
  }, [id, version]);
  return key;
};

const updateProvider = async (id: PresetId, patch: Partial<ProviderConfig>) => {
  const fresh = await storage.getSettings();
  const current = fresh.providers[id] ?? { key: "", model: "" };
  await storage.setSettings({
    providers: {
      ...fresh.providers,
      // An emptied key field clears the saved key.
      [id]: {
        ...current,
        ...patch,
        ...(patch.key === "" && { keySet: false }),
      },
    },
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

/** Cloud row: what it is, then Upgrade (no Premium, on sale) or how to turn it on. */
const CloudBody = () => {
  const { t } = useT();
  const cloudAi = useCloudAi();
  const consent = useCloudConsent();
  const freeConsent = useFreeConsent();
  const { freeDrafts } = useAccount();
  return (
    <>
      <span className="text-muted-foreground text-xs">{t("ai.cloudDesc")}</span>
      {freeDrafts === null ? null : (
        <span className="text-muted-foreground text-xs">
          {t("ai.freeLeft", { count: freeDrafts })}
          {freeDrafts && !consent && !freeConsent
            ? `. ${t("account.cloudOff")}`
            : null}
        </span>
      )}
      {cloudAi ? (
        consent ? null : (
          <span className="text-muted-foreground text-xs">
            {t("account.cloudOff")}
          </span>
        )
      ) : (
        <UpgradePrompt />
      )}
    </>
  );
};
