"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";

import { handle } from "@workspace/api/utils";
import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Field, FieldGroup, FieldLabel } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui-web/select";
import { Skeleton } from "@workspace/ui-web/skeleton";
import { Spinner } from "@workspace/ui-web/spinner";
import { Switch } from "@workspace/ui-web/switch";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { invalidateSway, swayMutations, swayQueries } from "../lib/api";
import { getSwayApiClient } from "../lib/client";

const MODES = ["ask", "auto", "off"] as const;

/**
 * Known voice enum values → translation keys; unknown values fall back to
 * the raw value. Literal returns keep the key type t() expects.
 */
const voiceBadgeKey = (value: string) => {
  switch (value) {
    case "warm":
      return "settings.toneWarm" as const;
    case "playful":
      return "settings.tonePlayful" as const;
    case "direct":
      return "settings.toneDirect" as const;
    case "thoughtful":
      return "settings.toneThoughtful" as const;
    case "casual":
      return "settings.formalityCasual" as const;
    case "balanced":
      return "settings.formalityBalanced" as const;
    case "polished":
      return "settings.formalityPolished" as const;
    case "light":
      return "settings.humorLight" as const;
    case "dry":
      return "settings.humorDry" as const;
    case "goofy":
      return "settings.humorGoofy" as const;
    case "never":
      return "settings.emojiNever" as const;
    case "occasional":
      return "settings.emojiOccasional" as const;
    case "often":
      return "settings.emojiOften" as const;
    default:
      return null;
  }
};

export const SwaySettingsScreen = () => {
  const { t, i18n } = useTranslation("sway");
  const queryClient = useQueryClient();

  const preferences = useQuery(swayQueries.preferences.get());
  const automation = useQuery(swayQueries.automation.get());
  const rules = useQuery(swayQueries.automationRules.list());
  const memory = useQuery(swayQueries.memory.list());
  const matches = useQuery(swayQueries.matches.list());
  const telegram = useQuery(swayQueries.telegram.status());

  const [memoryInput, setMemoryInput] = useState("");
  const [memoryMatchId, setMemoryMatchId] = useState("");
  const [boundaryInput, setBoundaryInput] = useState("");
  const [sampleInput, setSampleInput] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [ruleTrigger, setRuleTrigger] = useState("");
  const [ruleAction, setRuleAction] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState("");

  const invalidate = () => invalidateSway(queryClient);

  const onError = () =>
    toast.add({ title: t("errors.generic"), type: "error" });

  const updateVoice = useMutation({
    ...swayMutations.voice.update,
    onSuccess: () => {
      invalidate();
      toast.add({ title: t("settings.voice"), type: "success" });
    },
    onError,
  });

  const addBoundary = useMutation({
    ...swayMutations.boundaries.create,
    onSuccess: () => {
      setBoundaryInput("");
      invalidate();
    },
    onError,
  });

  const removeBoundary = useMutation({
    ...swayMutations.boundaries.remove,
    onSuccess: invalidate,
    onError,
  });

  const updateAutomation = useMutation({
    ...swayMutations.automation.update,
    onSuccess: invalidate,
    onError,
  });

  const addMemory = useMutation({
    ...swayMutations.memory.create,
    onSuccess: () => {
      setMemoryInput("");
      invalidate();
    },
    onError: (error) => {
      toast.add({
        title:
          (error as { code?: string }).code === "sway.duplicateMemory"
            ? t("errors.duplicateMemory")
            : t("errors.generic"),
        type: "error",
      });
    },
  });

  const removeMemory = useMutation({
    ...swayMutations.memory.remove,
    onSuccess: invalidate,
    onError,
  });

  const linkTelegram = useMutation({
    ...swayMutations.telegram.link,
    onSuccess: invalidate,
    onError,
  });

  const addRule = useMutation({
    ...swayMutations.automationRules.create,
    onSuccess: () => {
      setRuleTrigger("");
      setRuleAction("");
      invalidate();
    },
    onError,
  });

  const toggleRule = useMutation({
    ...swayMutations.automationRules.update,
    onSuccess: invalidate,
    onError,
  });

  const removeRule = useMutation({
    ...swayMutations.automationRules.remove,
    onSuccess: invalidate,
    onError,
  });

  const sendFeedback = useMutation({
    ...swayMutations.feedback.create,
    onSuccess: () => {
      setFeedbackRating(0);
      setFeedbackComment("");
      toast.add({ title: t("settings.feedbackThanks"), type: "success" });
    },
    onError,
  });

  const unlinkTelegram = useMutation({
    ...swayMutations.telegram.unlink,
    onSuccess: invalidate,
    onError,
  });

  const voice = preferences.data?.voice;
  const automationData = automation.data?.settings;
  const permissions = automation.data?.permissions ?? [];
  const rulesData = rules.data ?? [];
  const memoryData = memory.data ?? [];
  const matchesData = matches.data ?? [];
  const matchNames = new Map(matchesData.map((m) => [m.id, m.displayName]));
  const telegramData = telegram.data;

  const [exporting, setExporting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      // Through the injected API client — a relative /api URL would resolve
      // against the extension origin in the side panel.
      const dump = await handle(getSwayApiClient().sway.privacy.export.$get)();
      const blob = new Blob([JSON.stringify(dump, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `sway-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.add({ title: t("errors.generic"), type: "error" });
    } finally {
      setExporting(false);
    }
  };

  const deleteData = useMutation({
    ...swayMutations.privacy.deleteData,
    onSuccess: () => {
      invalidate();
      toast.add({ title: t("settings.deleteData"), type: "success" });
    },
    onError,
  });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("settings.title")}
        </h1>
      </header>

      {/* Voice */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("settings.voice")}</CardTitle>
          <CardDescription>{t("settings.voiceDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {voice ? (
            <div className="flex flex-wrap gap-2 text-sm">
              {(["tone", "formality", "humor", "emojiUse"] as const).map(
                (field) => {
                  const value = voice[field];
                  const key = voiceBadgeKey(value);
                  return (
                    <Badge key={field} variant="secondary">
                      {key ? t(key) : value}
                    </Badge>
                  );
                },
              )}
            </div>
          ) : null}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="voice-sample">
                {t("settings.voiceSamples")}
              </FieldLabel>
              <Textarea
                id="voice-sample"
                rows={2}
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            disabled={!sampleInput.trim() || updateVoice.isPending}
            onClick={() => {
              updateVoice.mutate({
                sampleSnippets: [
                  ...(voice?.sampleSnippets ?? []),
                  sampleInput.trim(),
                ].slice(-10),
              });
              setSampleInput("");
            }}
          >
            {t("settings.addSample")}
          </Button>
          {(voice?.sampleSnippets ?? []).length > 0 ? (
            <ul className="flex flex-col gap-1 text-sm">
              {(voice?.sampleSnippets ?? []).map((snippet) => (
                <li key={snippet} className="text-muted-foreground">
                  “{snippet}”
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>

      {/* Boundaries */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("settings.boundaries")}
          </CardTitle>
          <CardDescription>
            {t("settings.boundariesDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {(preferences.data?.boundaries ?? []).map((boundary) => (
            <div
              key={boundary.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <span className="text-sm">{boundary.rule}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => removeBoundary.mutate(boundary.id)}
                aria-label={t("settings.removeBoundary")}
              >
                <X />
              </Button>
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              value={boundaryInput}
              onChange={(e) => setBoundaryInput(e.target.value)}
              placeholder={t("settings.boundaryRule")}
              aria-label={t("settings.addBoundary")}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                addBoundary.mutate({
                  category: "custom",
                  rule: boundaryInput.trim(),
                })
              }
              disabled={!boundaryInput.trim() || addBoundary.isPending}
            >
              {t("settings.addBoundary")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Automation */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("settings.automation")}
          </CardTitle>
          <CardDescription>
            {t("settings.permissionsDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={automationData?.mode === mode}
                onClick={() => updateAutomation.mutate({ mode })}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-sm transition-colors",
                  automationData?.mode === mode
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-accent/40",
                )}
              >
                {t(
                  mode === "ask"
                    ? "onboarding.automationAsk"
                    : mode === "auto"
                      ? "onboarding.automationAuto"
                      : "onboarding.automationOff",
                )}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Switch
              id="pause-automation"
              checked={automationData?.paused ?? false}
              onCheckedChange={(paused) => updateAutomation.mutate({ paused })}
            />
            <label htmlFor="pause-automation" className="text-sm">
              {automationData?.paused
                ? t("settings.paused")
                : t("settings.pause")}
            </label>
          </div>
          {automationData?.pausedUntil &&
          new Date(automationData.pausedUntil) > new Date() ? (
            <p className="text-muted-foreground text-sm">
              {t("settings.pausedUntil", {
                time: new Date(automationData.pausedUntil).toLocaleString(
                  i18n.language,
                  { dateStyle: "medium", timeStyle: "short" },
                ),
              })}
            </p>
          ) : null}
          {permissions.length > 0 ? (
            <div className="flex flex-col gap-1">
              <p className="text-muted-foreground text-xs font-medium">
                {t("settings.permissions")}
              </p>
              {permissions.map((permission) => (
                <div
                  key={permission.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span>{permission.actionKey}</span>
                  <Badge variant={permission.allowed ? "default" : "secondary"}>
                    {permission.allowed ? "✓" : "—"}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Automation rules */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("settings.rules")}</CardTitle>
          <CardDescription>{t("settings.rulesDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {rules.isPending ? (
            <Skeleton className="h-8 w-full rounded-md" />
          ) : (
            rulesData.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between rounded-md border px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  <span className="truncate">{rule.trigger}</span>
                  <span className="text-muted-foreground">→</span>
                  <span className="truncate">{rule.actionKey}</span>
                  <Badge variant={rule.enabled ? "default" : "secondary"}>
                    {rule.enabled ? "✓" : "—"}
                  </Badge>
                </span>
                <span className="flex items-center gap-1">
                  <Switch
                    checked={rule.enabled}
                    onCheckedChange={(enabled) =>
                      toggleRule.mutate({ id: rule.id, json: { enabled } })
                    }
                    aria-label={t("settings.ruleEnabled")}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeRule.mutate(rule.id)}
                    aria-label={t("settings.removeRule")}
                  >
                    <X />
                  </Button>
                </span>
              </div>
            ))
          )}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input
                value={ruleTrigger}
                onChange={(e) => setRuleTrigger(e.target.value)}
                placeholder={t("settings.ruleTrigger")}
                aria-label={t("settings.ruleTrigger")}
              />
              <Input
                value={ruleAction}
                onChange={(e) => setRuleAction(e.target.value)}
                placeholder={t("settings.ruleAction")}
                aria-label={t("settings.ruleAction")}
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              className="self-start"
              disabled={
                !ruleTrigger.trim() || !ruleAction.trim() || addRule.isPending
              }
              onClick={() =>
                addRule.mutate({
                  trigger: ruleTrigger.trim(),
                  actionKey: ruleAction.trim(),
                  conditions: {},
                  enabled: true,
                })
              }
            >
              {addRule.isPending ? <Spinner /> : null}
              {t("settings.addRule")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Memory */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("settings.memory")}</CardTitle>
          <CardDescription>{t("settings.memoryDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {memoryData.map((memory) => (
            <div
              key={memory.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <span className="text-sm">
                {memory.content}
                {matchNames.get(memory.matchId) ? (
                  <Badge variant="outline" className="ms-2">
                    {matchNames.get(memory.matchId)}
                  </Badge>
                ) : null}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => removeMemory.mutate(memory.id)}
                aria-label={t("settings.removeMemory")}
              >
                <X />
              </Button>
            </div>
          ))}
          {matches.isPending ? (
            <Skeleton className="h-8 w-full rounded-md" />
          ) : matchesData.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("settings.memoryNoMatches")}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <Select
                value={memoryMatchId}
                onValueChange={(value) => setMemoryMatchId(value ?? "")}
              >
                <SelectTrigger
                  className="w-full"
                  aria-label={t("dates.chooseMatch")}
                >
                  <SelectValue placeholder={t("dates.chooseMatch")} />
                </SelectTrigger>
                <SelectContent>
                  {matchesData.map((match) => (
                    <SelectItem key={match.id} value={match.id}>
                      {match.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Input
                  value={memoryInput}
                  onChange={(e) => setMemoryInput(e.target.value)}
                  placeholder={t("conversations.memoryPlaceholder")}
                  aria-label={t("conversations.addMemory")}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={
                    !memoryInput.trim() || !memoryMatchId || addMemory.isPending
                  }
                  onClick={() => {
                    if (memoryMatchId) {
                      addMemory.mutate({
                        matchId: memoryMatchId,
                        content: memoryInput.trim(),
                        kind: "preference",
                        pinned: false,
                      });
                    }
                  }}
                >
                  {addMemory.isPending ? <Spinner /> : null}
                  {t("conversations.addMemory")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Telegram */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("settings.telegram")}</CardTitle>
          <CardDescription>
            {telegramData?.configured
              ? null
              : t("settings.telegramNotConfigured")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {telegramData?.status === "linked" ? (
            <>
              <p className="text-sm">
                {t("settings.telegramLinked", {
                  username: telegramData.username ?? "",
                })}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => unlinkTelegram.mutate()}
              >
                {t("settings.telegramUnlink")}
              </Button>
            </>
          ) : telegramData?.linkCode ? (
            <>
              <p className="text-muted-foreground text-sm">
                {t("settings.telegramCode", { code: telegramData.linkCode })}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => linkTelegram.mutate()}
              >
                {t("settings.telegramLink")}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              className="self-start"
              onClick={() => linkTelegram.mutate()}
              disabled={!telegramData?.configured || linkTelegram.isPending}
            >
              {linkTelegram.isPending ? <Spinner /> : null}
              {t("settings.telegramLink")}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Privacy */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("settings.privacy")}</CardTitle>
          <CardDescription>{t("settings.localFirst")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() => void exportData()}
            disabled={exporting}
          >
            {exporting ? <Spinner /> : null}
            {t("settings.exportData")}
          </Button>
          <Field>
            <FieldLabel htmlFor="delete-confirm">
              {t("settings.deleteConfirm")}
            </FieldLabel>
            <Input
              id="delete-confirm"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              autoComplete="off"
            />
          </Field>
          <Button
            size="sm"
            variant="destructive"
            className="self-start"
            disabled={deleteConfirm !== "DELETE" || deleteData.isPending}
            onClick={() => deleteData.mutate()}
          >
            {deleteData.isPending ? <Spinner /> : null}
            {t("settings.deleteData")}
          </Button>
        </CardContent>
      </Card>

      {/* Feedback */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("settings.feedback")}</CardTitle>
          <CardDescription>{t("settings.feedbackDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div
            className="flex gap-2"
            role="radiogroup"
            aria-label={t("settings.feedbackRating")}
          >
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                type="button"
                role="radio"
                aria-checked={feedbackRating === rating}
                aria-label={String(rating)}
                onClick={() => setFeedbackRating(rating)}
                className={cn(
                  "size-9 rounded-full border text-sm transition-colors",
                  feedbackRating === rating
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-accent/40",
                )}
              >
                {rating}
              </button>
            ))}
          </div>
          <Textarea
            rows={2}
            value={feedbackComment}
            onChange={(e) => setFeedbackComment(e.target.value)}
            placeholder={t("settings.feedbackComment")}
            aria-label={t("settings.feedbackComment")}
          />
          <Button
            size="sm"
            className="self-start"
            disabled={feedbackRating === 0 || sendFeedback.isPending}
            onClick={() =>
              sendFeedback.mutate({
                subjectType: "general",
                rating: feedbackRating,
                comment: feedbackComment.trim() || undefined,
                usedForLearning: true,
              })
            }
          >
            {sendFeedback.isPending ? <Spinner /> : null}
            {t("settings.feedbackSend")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
