"use client";

import { useQuery } from "@tanstack/react-query";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Badge, badgeVariants } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Card, CardContent } from "@workspace/ui-web/card";
import { Skeleton } from "@workspace/ui-web/skeleton";

import { EmptyState } from "../components/empty-state";
import { QueryError } from "../components/query-error";
import { swayQueries } from "../lib/api";
import { SwayLink, SwayPage } from "../shell";

export const ConversationsScreen = () => {
  const { t, i18n } = useTranslation("sway");
  const conversations = useQuery(swayQueries.conversations.list());
  const matches = useQuery(swayQueries.matches.list());

  const data = conversations.data ?? [];

  return (
    <SwayPage>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("conversations.title")}
        </h1>
        <p className="text-muted-foreground text-sm">
          {t("conversations.subtitle")}
        </p>
      </header>

      {conversations.isPending ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : conversations.isError ? (
        <QueryError onRetry={() => conversations.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          title={t("conversations.noConversations")}
          description={t("conversations.noConversationsDescription")}
          action={
            (matches.data ?? []).length > 0 ? (
              <span className={cn(badgeVariants({ variant: "outline" }))}>
                {t("conversations.startFromMatch")}
              </span>
            ) : (
              <Button size="sm" render={<SwayLink dest="discover" />}>
                {t("discover.addMatch")}
              </Button>
            )
          }
        />
      ) : (
        <div className="flex flex-col gap-2">
          {data.map((conversation) => (
            <SwayLink
              key={conversation.id}
              dest="conversations"
              conversationId={conversation.id}
            >
              <Card className="hover:bg-accent/40 transition-colors">
                <CardContent className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {conversation.matchName}
                    </p>
                    {conversation.summary ? (
                      <p className="text-muted-foreground line-clamp-1 text-xs">
                        {conversation.summary}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {conversation.lastMessageAt ? (
                      <span className="text-muted-foreground text-xs whitespace-nowrap">
                        {new Date(
                          conversation.lastMessageAt,
                        ).toLocaleDateString(i18n.language)}
                      </span>
                    ) : null}
                    <Badge
                      variant={
                        conversation.status === "date_planned"
                          ? "default"
                          : "secondary"
                      }
                    >
                      {t(`conversations.status.${conversation.status}`)}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </SwayLink>
          ))}
        </div>
      )}
    </SwayPage>
  );
};
