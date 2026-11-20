import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Spinner } from "@workspace/ui-web/spinner";
import { Switch } from "@workspace/ui-web/switch";

import { pageExtractionSchema, sendMessage } from "~/lib/messaging";
import { StorageKey, useStorage } from "~/lib/storage";

import { importPageExtraction } from "./lib/import";

/** tinder.com SPA routes live under /app. */
const TINDER_URL_RE = /^https:\/\/([a-z0-9-]+\.)*tinder\.com\/app/;

interface ActiveTab {
  id: number;
  url: string;
}

/** Structured outcome — the UI maps it to translated status copy. */
type SyncOutcome =
  | {
      ok: true;
      imported: number;
      matchName: string;
      unsupported: boolean;
      partial?: boolean;
    }
  | { ok: false; detail?: string };

/** Tracks the active tab of the focused window; reports tinder.com tabs. */
const useTinderTab = () => {
  const [tab, setTab] = useState<ActiveTab | null>(null);

  useEffect(() => {
    let disposed = false;

    const detect = async () => {
      try {
        const [active] = await browser.tabs.query({
          active: true,
          lastFocusedWindow: true,
        });
        const url = active?.url ?? "";

        if (!disposed) {
          setTab(
            active?.id != null && TINDER_URL_RE.test(url)
              ? { id: active.id, url }
              : null,
          );
        }
      } catch {
        // Tabs API unavailable (e.g., permissions stripped) — stay hidden.
      }
    };

    void detect();

    const onActivated = () => void detect();
    const onUpdated = (_tabId: number, changeInfo: { url?: string }) => {
      if (changeInfo.url != null) {
        void detect();
      }
    };

    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    // Window focus changes do not always emit tab events.
    const interval = setInterval(() => void detect(), 10_000);

    return () => {
      disposed = true;
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
      clearInterval(interval);
    };
  }, []);

  return tab;
};

/**
 * Assisted page access: when the focused tab is a supported dating site,
 * SWAY reads the visible page context (nothing leaves the page except this
 * explicit per-use request) and imports it as the source of truth. One sync
 * per tinder tab change; no clicks needed.
 */
export const PageSyncCard = () => {
  const { t } = useTranslation("sway");
  const tinderTab = useTinderTab();
  const pageSync = useStorage(StorageKey.PAGE_SYNC);
  const [attempt, setAttempt] = useState(0);

  const enabled = pageSync.data;
  const tabId = tinderTab?.id ?? null;

  const syncQuery = useQuery({
    queryKey: ["pageSync", tabId, tinderTab?.url ?? "", attempt],
    queryFn: async ({ client }): Promise<SyncOutcome> => {
      if (tabId == null) {
        return { ok: true, imported: 0, matchName: "", unsupported: true };
      }

      try {
        const response = await sendMessage(
          "extractPage",
          { platform: "tinder" },
          tabId,
        );

        if ("error" in response) {
          return { ok: false };
        }

        // Page content is untrusted — validate shape before importing.
        const extraction = pageExtractionSchema.parse(response);

        if (extraction.pageType !== "conversation") {
          return {
            ok: true,
            imported: 0,
            matchName: extraction.matchName ?? "",
            unsupported: true,
          };
        }

        const result = await importPageExtraction(client, extraction);

        return {
          ok: true,
          imported: result.created,
          matchName: result.matchName,
          unsupported: false,
          partial: result.partial,
        };
      } catch (error) {
        // Content script missing (stale page), import failure, or a rate
        // limit — the UI shows the matching copy; manual flows always work.
        // handle() attaches the API error code to the thrown Error
        // (isAPIError's zod shape does not match those thrown errors).
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String(error.code)
            : null;

        if (code === "rateLimited") {
          return { ok: false, detail: t("errors.rateLimited") };
        }
        console.error(
          "[sway] page sync failed",
          error instanceof Error ? error.message : error,
        );
        return { ok: false };
      }
    },
    enabled: tabId != null && enabled,
    retry: false,
    // Sync is user-event-driven (tab/URL change, manual resync) — never on
    // window focus, but keep the active thread fresh while they chat.
    refetchOnWindowFocus: false,
    refetchInterval: enabled && tabId != null ? 15_000 : false,
    staleTime: 15_000,
    // Keep the last outcome visible after the user leaves tinder — the
    // panel is the only place the result can be reviewed.
    placeholderData: keepPreviousData,
  });

  // Hidden only until the first tinder page is seen this session; after
  // that the card stays so the user can review the last sync.
  if (!tinderTab && syncQuery.data == null) {
    return null;
  }

  const failed = syncQuery.data?.ok === false;
  const synced = syncQuery.data?.ok === true ? syncQuery.data : null;
  const failure = syncQuery.data?.ok === false ? syncQuery.data : null;
  const rateLimited = failure?.detail != null;
  const detail = !enabled
    ? t("pageSync.paused")
    : syncQuery.isFetching
      ? t("pageSync.syncing")
      : rateLimited
        ? failure.detail
        : failed
          ? t("pageSync.error")
          : synced == null || synced.unsupported
            ? t("pageSync.unsupported")
            : t(
                synced.imported > 0 || synced.partial
                  ? "pageSync.syncedMessages"
                  : "pageSync.upToDate",
                { count: synced.imported, name: synced.matchName },
              );

  return (
    <section
      aria-label={t("pageSync.title")}
      className="border-primary/20 bg-accent/40 flex flex-col gap-2 rounded-xl border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {syncQuery.isFetching && enabled ? (
            <Spinner />
          ) : (
            <RefreshCw
              className={cn(
                "size-4 shrink-0",
                failed ? "text-destructive" : "text-primary",
              )}
              aria-hidden
            />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium">{t("pageSync.title")}</p>
            <p className="text-muted-foreground truncate text-xs">{detail}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {enabled ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("pageSync.resync")}
              onClick={() => {
                // Overlapping syncs would race the match/message imports.
                if (!syncQuery.isFetching) {
                  setAttempt((current) => current + 1);
                }
              }}
            >
              <RefreshCw />
            </Button>
          ) : null}
          <Switch
            checked={enabled}
            aria-label={t("pageSync.toggleAria")}
            onCheckedChange={(checked) => pageSync.set(checked)}
          />
        </div>
      </div>
    </section>
  );
};
