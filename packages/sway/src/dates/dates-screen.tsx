"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui-web/dialog";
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
import { toast } from "@workspace/ui-web/toast";

import { EmptyState } from "../components/empty-state";
import { QueryError } from "../components/query-error";
import { invalidateSway, swayMutations, swayQueries } from "../lib/api";
import { SwayPage } from "../shell";

export const DatesScreen = () => {
  const { t, i18n } = useTranslation("sway");
  const queryClient = useQueryClient();

  const dates = useQuery(swayQueries.dates.list());
  const matches = useQuery(swayQueries.matches.list());

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    matchId: "",
    activity: "",
    plannedFor: "",
    location: "",
    invitationDraft: "",
  });

  const invalidate = () => invalidateSway(queryClient);

  const create = useMutation({
    ...swayMutations.dates.create,
    onSuccess: () => {
      invalidate();
      setOpen(false);
      setForm({
        matchId: "",
        activity: "",
        plannedFor: "",
        location: "",
        invitationDraft: "",
      });
      toast.add({ title: t("dates.propose"), type: "success" });
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const update = useMutation({
    ...swayMutations.dates.update,
    onSuccess: invalidate,
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const data = dates.data ?? [];
  // Cancelled plans are history — collapsed behind a toggle so the active
  // plans stay scannable no matter how many past runs pile up.
  const active = data.filter((date) => date.status !== "cancelled");
  const past = data.filter((date) => date.status === "cancelled");
  const [showPast, setShowPast] = useState(false);

  const renderCard = (date: (typeof data)[number]) => (
    <Card key={date.id}>
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <CardTitle className="text-base">
            {date.activity} · {date.matchName}
          </CardTitle>
          <Badge
            className="shrink-0"
            variant={date.status === "confirmed" ? "default" : "secondary"}
          >
            {t(`dates.status.${date.status}`)}
          </Badge>
        </div>
        <CardDescription>
          {date.plannedFor
            ? new Date(date.plannedFor).toLocaleString(i18n.language)
            : t("dates.notScheduled")}
          {date.location ? ` · ${date.location}` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {date.status === "proposed" ? (
          <Button
            size="sm"
            onClick={() =>
              update.mutate({ id: date.id, json: { status: "confirmed" } })
            }
          >
            {t("dates.confirm")}
          </Button>
        ) : null}
        {date.status !== "cancelled" && date.status !== "completed" ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                update.mutate({ id: date.id, json: { status: "completed" } })
              }
            >
              {t("dates.complete")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                update.mutate({ id: date.id, json: { status: "cancelled" } })
              }
            >
              {t("dates.cancel")}
            </Button>
          </>
        ) : null}
        {date.invitationDraft ? (
          <p className="text-muted-foreground w-full text-xs italic">
            “{date.invitationDraft}”
          </p>
        ) : null}
      </CardContent>
    </Card>
  );

  return (
    <SwayPage>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("dates.title")}
          </h1>
          <p className="text-muted-foreground text-sm">{t("dates.subtitle")}</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button size="sm" />}>
            {t("dates.propose")}
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>{t("dates.propose")}</DialogTitle>
            <DialogDescription className="sr-only">
              {t("dates.propose")}
            </DialogDescription>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="date-match">{t("dates.match")}</FieldLabel>
                <Select
                  value={form.matchId}
                  onValueChange={(value) =>
                    setForm({ ...form, matchId: value ?? "" })
                  }
                >
                  <SelectTrigger id="date-match" className="w-full">
                    <SelectValue placeholder={t("dates.chooseMatch")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(matches.data ?? []).map((match) => (
                      <SelectItem key={match.id} value={match.id}>
                        {match.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="date-activity">
                  {t("dates.activity")}
                </FieldLabel>
                <Input
                  id="date-activity"
                  value={form.activity}
                  onChange={(e) =>
                    setForm({ ...form, activity: e.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="date-when">{t("dates.when")}</FieldLabel>
                <Input
                  id="date-when"
                  type="datetime-local"
                  value={form.plannedFor}
                  onChange={(e) =>
                    setForm({ ...form, plannedFor: e.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="date-where">{t("dates.where")}</FieldLabel>
                <Input
                  id="date-where"
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="date-invite">
                  {t("dates.invitationPreview")}
                </FieldLabel>
                <Input
                  id="date-invite"
                  value={form.invitationDraft}
                  onChange={(e) =>
                    setForm({ ...form, invitationDraft: e.target.value })
                  }
                />
              </Field>
            </FieldGroup>
            <Button
              onClick={() =>
                create.mutate({
                  matchId: form.matchId,
                  activity: form.activity,
                  plannedFor: form.plannedFor
                    ? new Date(form.plannedFor).toISOString()
                    : undefined,
                  location: form.location || undefined,
                  invitationDraft: form.invitationDraft || undefined,
                })
              }
              disabled={
                create.isPending || !form.matchId || !form.activity.trim()
              }
            >
              {create.isPending ? <Spinner /> : null}
              {t("dates.propose")}
            </Button>
          </DialogContent>
        </Dialog>
      </header>

      {dates.isPending ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : dates.isError ? (
        <QueryError onRetry={() => dates.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          title={t("dates.noDates")}
          description={t("dates.noDatesDescription")}
        />
      ) : (
        <>
          {active.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {active.map((date) => renderCard(date))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              {t("dates.noDates")}
            </p>
          )}
          {past.length > 0 ? (
            <section className="flex flex-col gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setShowPast((current) => !current)}
                aria-expanded={showPast}
              >
                {showPast
                  ? t("dates.hidePast")
                  : t("dates.showPast", { count: past.length })}
              </Button>
              {showPast ? (
                <div className="grid gap-3 opacity-70 sm:grid-cols-2">
                  {past.map((date) => renderCard(date))}
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </SwayPage>
  );
};
