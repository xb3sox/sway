import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  MessageCircle,
  Settings2,
  Sparkles,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { browser } from "wxt/browser";

import { useTranslation } from "@workspace/i18n";
import {
  ConversationDetail,
  ConversationsScreen,
  DatesScreen,
  DiscoverScreen,
  invalidateSway,
  OnboardingScreen,
  setSwayApiClient,
  SwaySettingsScreen,
  swayMutations,
  swayQueries,
  SwayShellProvider,
  TodayScreen,
  type SwayDestination,
  type SwayLinkProps,
} from "@workspace/sway";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Skeleton } from "@workspace/ui-web/skeleton";

import { appConfig } from "~/config/app";
import { api } from "~/lib/api";

import { PageSyncCard } from "./page-sync";
import { useSessionRefreshOnFocus } from "./use-session-refresh";

// The shared screens fetch through the injected client; the extension shell
// wires the extension client (EXTENSION platform header) once at module load.
setSwayApiClient(api);

const TAB_ICONS = {
  today: Sparkles,
  discover: Users,
  conversations: MessageCircle,
  dates: CalendarDays,
  settings: Settings2,
} as const;

const TABS = Object.keys(TAB_ICONS) as Array<SwayDestination>;

const GateSkeleton = () => (
  <div className="flex flex-col gap-3 p-3">
    <Skeleton className="h-8 w-32 rounded-lg" />
    <Skeleton className="h-48 w-full rounded-xl" />
    <Skeleton className="h-24 w-full rounded-xl" />
  </div>
);

const SignInCard = ({ onRefresh }: { onRefresh: () => void }) => {
  const { t } = useTranslation("sway");
  const { t: tAuth } = useTranslation("auth");

  return (
    <div className="p-3">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("extension.signInTitle")}
          </CardTitle>
          <CardDescription>{t("extension.signInDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button
            render={
              <a
                href={`${appConfig.url}/auth/login`}
                target="_blank"
                rel="noreferrer"
                // Distinct accessible name: the header also renders a
                // "Sign in" icon link, and tests target this CTA precisely.
                aria-label={t("extension.signInTitle")}
              >
                {tAuth("login.cta")}
              </a>
            }
          />
          <Button variant="outline" size="sm" onClick={onRefresh}>
            {t("extension.refreshSession")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

const openSidePanel = async () => {
  const window = await browser.windows.getCurrent();
  const windowId = window.id;

  if (!windowId) {
    throw new Error("No focused window to attach the side panel to.");
  }

  await browser.sidePanel.open({ windowId });
};

// chrome.sidePanel is Chromium-only; Firefox builds hide the control.
const canOpenSidePanel = typeof browser.sidePanel?.open === "function";

/**
 * Shell value for the extension: destinations switch tabs in place, so shell
 * links render as buttons. Tab setters are stable React state setters, so the
 * identity only depends on nothing and is created once per mount.
 */
const createShellValue = (
  setTab: (tab: SwayDestination) => void,
  setConversationId: (id: string | null) => void,
) => ({
  pageClassName: "flex w-full flex-col gap-4",
  Link: ({ dest, conversationId, className, children }: SwayLinkProps) => (
    <button
      type="button"
      onClick={() => {
        setTab(dest);
        setConversationId(
          dest === "conversations" ? (conversationId ?? null) : null,
        );
      }}
      className={cn("cursor-pointer", className)}
    >
      {children}
    </button>
  ),
  navigate: (dest: SwayDestination, conversationId?: string) => {
    setTab(dest);
    setConversationId(
      dest === "conversations" ? (conversationId ?? null) : null,
    );
  },
});

/** Side panel / options app: session gate → onboarding gate → tab frame. */
export const SwayApp = () => {
  const { t } = useTranslation("sway");
  const session = useSessionRefreshOnFocus();
  const [tab, setTab] = useState<SwayDestination>("today");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const signedIn = !!session.data?.user;

  // GET /preferences answers 200 with `preferences: null` before onboarding.
  // The query stays disabled until the session resolves so a signed-out 401
  // can never cache an error into the gate.
  const preferences = useQuery({
    ...swayQueries.preferences.get(),
    retry: 1,
    enabled: signedIn,
  });

  const shellValue = useMemo(
    () => createShellValue(setTab, setConversationId),
    [],
  );

  // The shell wraps every gate state: OnboardingScreen navigates through the
  // shell (useSwayShell), so it must never render outside the provider.
  const gate = session.isPending ? (
    <GateSkeleton />
  ) : !signedIn ? (
    <SignInCard
      onRefresh={() => {
        void session.refetch();
      }}
    />
  ) : preferences.isPending ? (
    <GateSkeleton />
  ) : preferences.isError || !preferences.data?.preferences ? (
    <OnboardingScreen />
  ) : null;

  return (
    <SwayShellProvider value={shellValue}>
      {gate ?? (
        <>
          <PageSyncCard />
          <nav
            aria-label={t("brand.name")}
            className="bg-background/95 sticky top-0 z-10 flex items-stretch gap-1 border-b px-2 py-2 backdrop-blur"
          >
            {TABS.map((id) => {
              const Icon = TAB_ICONS[id];

              return (
                <button
                  key={id}
                  type="button"
                  aria-current={tab === id ? "page" : undefined}
                  onClick={() => {
                    setTab(id);
                    setConversationId(null);
                  }}
                  className={cn(
                    "flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-xs font-medium transition-colors",
                    tab === id
                      ? "text-primary bg-accent/60"
                      : "text-muted-foreground hover:bg-accent/40",
                  )}
                >
                  <Icon className="size-4" />
                  {t(`nav.${id}`)}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col gap-3 p-3">
            {tab === "today" ? <TodayScreen /> : null}
            {tab === "discover" ? <DiscoverScreen /> : null}
            {tab === "conversations" ? (
              conversationId ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={() => setConversationId(null)}
                  >
                    <ArrowLeft />
                    {t("extension.back")}
                  </Button>
                  <ConversationDetail conversationId={conversationId} />
                </>
              ) : (
                <ConversationsScreen />
              )
            ) : null}
            {tab === "dates" ? <DatesScreen /> : null}
            {tab === "settings" ? <SwaySettingsScreen /> : null}
          </div>
        </>
      )}
    </SwayShellProvider>
  );
};

/** Popup: session state plus today's next best action at a glance. */
export const SwayPopup = () => {
  const { t, i18n } = useTranslation("sway");
  const queryClient = useQueryClient();
  const session = useSessionRefreshOnFocus();
  const signedIn = !!session.data?.user;
  // Disabled while signed out — no 401 retry storms, no cached gate errors
  // after the in-place refresh.
  const recommendations = useQuery({
    ...swayQueries.recommendations.list(),
    enabled: signedIn,
  });
  const usage = useQuery({ ...swayQueries.usage.today(), enabled: signedIn });

  // Failures surface through the global mutation error toast.
  const decide = useMutation({
    ...swayMutations.recommendations.decide,
    onSuccess: () => invalidateSway(queryClient),
  });

  if (session.isPending) {
    return <GateSkeleton />;
  }

  if (!session.data?.user) {
    return (
      <SignInCard
        onRefresh={() => {
          void session.refetch();
        }}
      />
    );
  }

  const primary = (recommendations.data ?? []).find(
    (r) => r.status === "pending",
  );

  return (
    <main className="flex flex-col gap-3">
      {recommendations.isPending ? (
        <Skeleton className="h-32 w-full rounded-xl" />
      ) : primary ? (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="text-sm">
              {t("today.nextBestAction")}
            </CardTitle>
            <CardDescription className="text-foreground font-medium">
              {primary.action}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-muted-foreground text-xs">{primary.why}</p>
            <div className="flex gap-2">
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
            </div>
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground text-sm">
          {t("today.noNewActions")}
        </p>
      )}

      {usage.data ? (
        <p className="text-muted-foreground text-xs">
          {t("today.usage", {
            used: usage.data.usedToday,
            limit: usage.data.dailyLimit,
          })}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        {canOpenSidePanel ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void openSidePanel()}
          >
            {t("extension.openFullView")}
          </Button>
        ) : null}
        <a
          href={`${appConfig.url}/dashboard`}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground hover:text-foreground text-center text-xs underline-offset-2 hover:underline"
        >
          {t("brand.name")} · {new Date().toLocaleDateString(i18n.language)}
        </a>
      </div>
    </main>
  );
};
