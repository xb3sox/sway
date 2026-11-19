"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Badge, badgeVariants } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Card, CardContent } from "@workspace/ui-web/card";
import { Field, FieldGroup, FieldLabel } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import { Skeleton } from "@workspace/ui-web/skeleton";
import { Spinner } from "@workspace/ui-web/spinner";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { dashboardPageClassName } from "~/modules/common/layout/dashboard/inset";
import { EmptyState } from "~/modules/sway/components/empty-state";
import { EngineBadge } from "~/modules/sway/components/engine-badge";
import {
  invalidateSway,
  swayMutations,
  swayQueries,
} from "~/modules/sway/lib/api";

export const ConversationDetail = () => {
  const { t } = useTranslation("sway");
  const params = useParams<{ conversationId: string }>();
  const conversationId = params.conversationId;
  const queryClient = useQueryClient();

  const detail = useQuery(swayQueries.conversations.get(conversationId));

  const [messageInput, setMessageInput] = useState("");
  const [role, setRole] = useState<"them" | "me">("them");
  const [suggestions, setSuggestions] = useState<{
    data: {
      suggestions: Array<{ text: string; language: string }>;
      reasoning: string;
    };
    engine: string;
    notes: string[];
  } | null>(null);
  const [memoryInput, setMemoryInput] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const invalidate = () => invalidateSway(queryClient);

  const addMessage = useMutation({
    ...swayMutations.conversations.addMessage,
    onSuccess: () => {
      setMessageInput("");
      invalidate();
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const suggest = useMutation({
    ...swayMutations.conversations.suggest,
    onSuccess: (data) => setSuggestions(data),
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const summarize = useMutation({
    ...swayMutations.conversations.summarize,
    onSuccess: () => invalidate(),
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const addMemory = useMutation({
    ...swayMutations.memory.create,
    onSuccess: () => {
      setMemoryInput("");
      invalidate();
    },
    onError: (error) =>
      toast.add({
        title:
          (error as { code?: string }).code === "sway.duplicateMemory"
            ? t("errors.duplicateMemory")
            : t("errors.generic"),
        type: "error",
      }),
  });

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 1500);
  };

  if (detail.isPending) {
    return <Skeleton className="my-6 h-72 w-full rounded-xl" />;
  }

  const data = detail.data;

  if (detail.isError) {
    return (
      <div className="py-6">
        <EmptyState title={t("errors.generic")} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-6">
        <EmptyState title={t("errors.notFound")} />
      </div>
    );
  }

  const { conversation, match, messages, memories } = data;
  const messagesEmpty = messages.length === 0;

  return (
    <div className={dashboardPageClassName}>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words">
            {match?.displayName}
          </h1>
          <p className="text-muted-foreground text-xs">
            {t(`conversations.status.${conversation.status}`)} ·{" "}
            {t(`platform.${conversation.platform}`)}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="shrink-0"
          onClick={() => summarize.mutate(conversation.id)}
          disabled={summarize.isPending || messagesEmpty}
        >
          {summarize.isPending ? <Spinner /> : null}
          {t("conversations.summarize")}
        </Button>
      </header>

      {conversation.summary ? (
        <div className="bg-accent/40 rounded-lg p-4">
          <p className="text-xs font-medium">{t("conversations.summary")}</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {conversation.summary}
          </p>
        </div>
      ) : null}

      <section
        className="flex flex-col gap-2"
        aria-label={t("conversations.threadLabel")}
      >
        {messagesEmpty ? (
          <EmptyState title={t("conversations.noConversations")} />
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex",
                message.role === "me" ? "justify-end" : "justify-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-2 text-sm",
                  message.role === "me"
                    ? "bg-primary text-primary-foreground"
                    : "bg-accent text-accent-foreground",
                )}
              >
                {message.content}
              </div>
            </div>
          ))
        )}
      </section>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <FieldGroup>
            <div className="flex gap-2">
              {(["them", "me"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={role === r}
                  onClick={() => setRole(r)}
                  className={cn(
                    badgeVariants({
                      variant: role === r ? "default" : "outline",
                    }),
                    "cursor-pointer",
                  )}
                >
                  {r === "them"
                    ? t("conversations.roleThem")
                    : t("conversations.roleMe")}
                </button>
              ))}
            </div>
            <Field>
              <FieldLabel htmlFor="message-input" className="sr-only">
                {t("conversations.addMessage")}
              </FieldLabel>
              <Textarea
                id="message-input"
                rows={2}
                placeholder={t("conversations.messagePlaceholder")}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() =>
                addMessage.mutate({
                  id: conversation.id,
                  json: { role, content: messageInput },
                })
              }
              disabled={addMessage.isPending || !messageInput.trim()}
            >
              {t("conversations.addMessage")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                suggest.mutate({
                  id: conversation.id,
                  json: { kind: messagesEmpty ? "opener" : "reply" },
                })
              }
              disabled={suggest.isPending}
            >
              {suggest.isPending ? <Spinner /> : null}
              {messagesEmpty
                ? t("conversations.suggestOpener")
                : t("conversations.suggestReply")}
            </Button>
          </div>

          {suggestions ? (
            <div className="border-primary/30 flex flex-col gap-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">
                  {t("conversations.suggestions")}
                </span>
                <EngineBadge engine={suggestions.engine} />
              </div>
              {suggestions.data.suggestions.map((s, index) => (
                <div
                  key={index}
                  className="bg-accent/60 flex items-center justify-between gap-2 rounded-md px-3 py-2"
                >
                  <span className="text-sm">“{s.text}”</span>
                  <div className="flex items-center gap-1">
                    <span
                      aria-hidden
                      className="bg-primary/70 size-1.5 rounded-full"
                    />
                    <span className="text-muted-foreground text-xs">
                      {t("conversations.memory")}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void copy(s.text)}
                    >
                      {copied === s.text
                        ? t("conversations.copied")
                        : t("conversations.copy")}
                    </Button>
                  </div>
                </div>
              ))}
              <p className="text-muted-foreground text-xs">
                {suggestions.data.reasoning}
              </p>
              {suggestions.notes.map((note) => (
                <p
                  key={note}
                  className="text-muted-foreground/80 text-xs italic"
                >
                  {note}
                </p>
              ))}
              <p className="text-muted-foreground/70 text-xs">
                {t("conversations.voiceLearning")}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-muted-foreground text-sm font-medium">
          {t("conversations.memory")}
        </h2>
        {memories.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("conversations.memoryEmpty", { name: match?.displayName ?? "" })}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {memories.map((memory) => (
              <Badge
                key={memory.id}
                variant={memory.pinned ? "default" : "secondary"}
              >
                {memory.content}
              </Badge>
            ))}
          </div>
        )}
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
            onClick={() =>
              addMemory.mutate({
                matchId: conversation.matchId,
                content: memoryInput,
                kind: "fact",
              })
            }
            disabled={!memoryInput.trim() || addMemory.isPending}
          >
            {t("conversations.addMemory")}
          </Button>
        </div>
      </section>
    </div>
  );
};
