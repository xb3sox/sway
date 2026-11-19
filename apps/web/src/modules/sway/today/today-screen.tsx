"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Badge, badgeVariants } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Skeleton } from "@workspace/ui-web/skeleton";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { pathsConfig } from "~/config/paths";
import { dashboardPageClassName } from "~/modules/common/layout/dashboard/inset";
import { TurboLink as Link } from "~/modules/common/turbo-link";
import { EmptyState } from "~/modules/sway/components/empty-state";
import { EngineBadge } from "~/modules/sway/components/engine-badge";
import {
  invalidateSway,
  swayMutations,
  swayQueries,
} from "~/modules/sway/lib/api";

import type { RecommendationDecision } from "@workspace/api/schema";

export const TodayScreen = () => {
  const { t, i18n } = useTranslation("sway");
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const recommendations = useQuery(swayQueries.recommendations.list());
  const dates = useQuery(swayQueries.dates.list());
  const telegram = useQuery(swayQueries.telegram.status());
  const usage = useQuery(swayQueries.usage.today());

  const invalidate = () => {
    invalidateSway(queryClient);
  };

  const refresh = useMutation({
    ...swayMutations.recommendations.refresh,
    onSuccess: () => {
      invalidate();
      toast.add({ title: t("today.refresh"), type: "success" });
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const decide = useMutation({
    ...swayMutations.recommendations.decide,
    onSuccess: (_data, variables) => {
      invalidate();
      const decision: RecommendationDecision["decision"] =
        variables.json.decision;
      toast.add({
        title:
          decision === "approved"
            ? t("today.approvedToast")
            : decision === "snoozed"
              ? t("today.snoozedToast")
              : decision === "edited"
                ? t("today.editedToast")
                : t("today.skippedToast"),
        type: "success",
      });
      setEditingId(null);
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const data = recommendations.data ?? [];
  const primary = data.find((r) => r.status === "pending");
  const reminders = data.filter((r) => r.status === "snoozed");
  const upcomingDates = (dates.data ?? []).filter((d) =>
    ["proposed", "accepted", "confirmed"].includes(d.status),
  );

  return (
    <div className={dashboardPageClassName}>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("today.title")}
          </h1>
          <p className="text-muted-foreground text-sm">{t("today.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          {usage.data ? (
            <span className="text-muted-foreground text-xs">
              {t("today.usage", {
                used: usage.data.usedToday,
                limit: usage.data.dailyLimit,
              })}
            </span>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
          >
            {t("today.refresh")}
          </Button>
        </div>
      </header>

      {recommendations.isPending ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : primary ? (
        <Card className="border-primary/30 shadow-sm">
          <CardHeader>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-lg">
                {t("today.nextBestAction")}
              </CardTitle>
              <EngineBadge engine={primary.engine} />
            </div>
            <CardDescription className="text-foreground text-base font-medium">
              {primary.action}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-muted-foreground text-sm">{primary.why}</p>
            {primary.draft?.text ? (
              editingId === primary.id ? (
                <Textarea
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  rows={3}
                />
              ) : (
                <div className="bg-accent/60 text-foreground rounded-lg px-4 py-3 text-sm">
                  “{primary.draft.text}”
                </div>
              )
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {editingId === primary.id ? (
                <>
                  <Button
                    size="sm"
                    onClick={() =>
                      decide.mutate({
                        id: primary.id,
                        json: {
                          decision: "edited",
                          editedDraft: editDraft,
                        },
                      })
                    }
                    disabled={decide.isPending || !editDraft.trim()}
                  >
                    {t("today.approve")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingId(null)}
                    aria-label={t("today.cancelEdit")}
                  >
                    <X />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    onClick={() =>
                      decide.mutate({
                        id: primary.id,
                        json: { decision: "approved" },
                      })
                    }
                    disabled={decide.isPending}
                  >
                    {t("today.approve")}
                  </Button>
                  {primary.draft?.text ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(primary.id);
                        setEditDraft(primary.draft?.text ?? "");
                      }}
                    >
                      {t("today.edit")}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      decide.mutate({
                        id: primary.id,
                        json: { decision: "skipped" },
                      })
                    }
                    disabled={decide.isPending}
                  >
                    {t("today.skip")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      decide.mutate({
                        id: primary.id,
                        json: {
                          decision: "snoozed",
                          snoozeHours: 24,
                        },
                      })
                    }
                    disabled={decide.isPending}
                  >
                    {t("today.remindLater")}
                  </Button>
                </>
              )}
            </div>
            <p className="text-muted-foreground/80 text-xs">
              {t("ai.disclaimer")}
            </p>
          </CardContent>
        </Card>
      ) : reminders.length > 0 ? (
        // Matches exist and everything is snoozed — don't say "add your
        // first match"; point at the reminders below instead.
        <Card className="py-3">
          <CardContent className="px-4">
            <p className="text-muted-foreground text-sm">
              {t("today.noNewActions")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          title={t("today.emptyTitle")}
          description={t("today.emptyDescription")}
          action={
            <Button
              render={<Link href={pathsConfig.dashboard.user.discover} />}
            >
              {t("today.emptyCta")}
            </Button>
          }
        />
      )}

      {reminders.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-muted-foreground text-sm font-medium">
            {t("today.reminders")}
          </h2>
          {reminders.map((r) => (
            <Card key={r.id} className="py-3">
              <CardContent className="flex items-center justify-between px-4">
                <span className="text-sm">{r.action}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    decide.mutate({ id: r.id, json: { decision: "approved" } })
                  }
                >
                  {t("today.approve")}
                </Button>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-muted-foreground text-sm font-medium">
            {t("today.upcomingDates")}
          </h2>
          <Link
            href={pathsConfig.dashboard.user.dates}
            className={cn(badgeVariants({ variant: "outline" }))}
          >
            {t("dates.title")}
          </Link>
        </div>
        {upcomingDates.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("today.noDates")}</p>
        ) : (
          upcomingDates.slice(0, 3).map((d) => (
            <Card key={d.id} className="py-3">
              <CardContent className="flex items-center justify-between px-4">
                <div>
                  <p className="text-sm font-medium">
                    {d.activity} · {d.matchName}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {d.plannedFor
                      ? new Date(d.plannedFor).toLocaleString(i18n.language)
                      : "—"}
                    {d.location ? ` · ${d.location}` : ""}
                  </p>
                </div>
                <Badge
                  variant={d.status === "confirmed" ? "default" : "secondary"}
                >
                  {t(`dates.status.${d.status}`)}
                </Badge>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      {telegram.data && !telegram.data.configured ? (
        <p className="text-muted-foreground/70 text-center text-xs">
          {t("settings.telegramNotConfigured")}
        </p>
      ) : null}
    </div>
  );
};
