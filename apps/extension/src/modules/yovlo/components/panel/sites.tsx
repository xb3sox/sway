import { useCallback, useEffect, useState } from "react";

import { Icons } from "@workspace/ui-web/icons";

import { setSiteView, useSiteView, useT } from "~/modules/yovlo/lib/hooks";
import { SITES } from "~/modules/yovlo/lib/platforms";
import {
  hasSiteAccess,
  removeSiteAccess,
  requestSiteAccess,
} from "~/modules/yovlo/lib/platforms/access";

import { Card, SwitchRow } from "./kit";

import type { PlatformId, Site } from "~/modules/yovlo/lib/platforms";
import type { SiteView } from "~/modules/yovlo/lib/storage";

const siteList = Object.values(SITES);

/** Header: which site the panel shows; "All sites" for Today and Insights. */
export const SiteSwitcher = () => {
  const { t } = useT();
  const stored = useSiteView();
  // An id this build doesn't know (a removed site, a downgrade) means all.
  const view: SiteView = stored in SITES ? stored : "all";
  const access = useSiteAccess();
  const on = siteList.filter((s) => access[s.id]);

  // A site turned off falls back to every site.
  useEffect(() => {
    if (stored !== view || (view !== "all" && access[view] === false)) {
      void setSiteView("all");
    }
  }, [stored, view, access]);

  // One site on: nothing to switch, so no chip (less header noise).
  if (on.length < 2) return null;

  const current = view === "all" ? t("site.all") : SITES[view].name;

  // A native select over a compact chip: the globe alone means all sites.
  return (
    <label
      title={`${t("site.label")}: ${current}`}
      className="bg-muted text-foreground focus-within:ring-ring relative flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium focus-within:ring-2"
    >
      <Icons.Globe2 className="size-3 shrink-0" aria-hidden />
      {view === "all" ? null : (
        <span className="max-w-20 truncate" aria-hidden>
          {current}
        </span>
      )}
      <Icons.ChevronDown className="size-3 shrink-0" aria-hidden />
      <select
        aria-label={t("site.label")}
        value={view}
        onChange={(e) => void setSiteView(e.target.value as SiteView)}
        className="absolute inset-[min(0px,calc((100%_-_2.75rem)/2))] cursor-pointer opacity-0"
      >
        <option value="all">{t("site.all")}</option>
        {on.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
};

/** Settings: turn sites on or off; each new site asks for its own access. */
export const SitesCard = () => {
  const { t } = useT();
  const access = useSiteAccess();
  const [denied, setDenied] = useState<PlatformId | null>(null);

  const toggle = async (site: Site, next: boolean) => {
    setDenied(null);
    // The browser asks for exactly this site's hosts, on this click.
    const ok = next
      ? await requestSiteAccess(site)
      : await removeSiteAccess(site);
    if (next && !ok) setDenied(site.id);
  };

  return (
    <Card className="flex flex-col gap-3">
      {siteList.map((site) => (
        <SwitchRow
          key={site.id}
          id={`site-${site.id}`}
          label={site.name}
          desc={
            site.optional
              ? t("site.ask", { name: site.name })
              : t("site.included")
          }
          disabled={!site.optional}
          checked={!!access[site.id]}
          onCheckedChange={(next) => void toggle(site, next)}
        />
      ))}
      {denied ? (
        <p role="status" className="text-destructive text-xs">
          {t("site.denied", { name: SITES[denied].name })}
        </p>
      ) : null}
    </Card>
  );
};

/** Which sites YOVLO may run on, kept in step with the browser's grants. */
const useSiteAccess = () => {
  const [access, setAccess] = useState<Partial<Record<PlatformId, boolean>>>(
    () =>
      Object.fromEntries(
        siteList.filter((s) => !s.optional).map((s) => [s.id, true]),
      ),
  );
  const refresh = useCallback(() => {
    void Promise.all(
      siteList.map(async (s) => [s.id, await hasSiteAccess(s)] as const),
    ).then((pairs) => setAccess(Object.fromEntries(pairs)));
  }, []);

  useEffect(() => {
    refresh();
    const events = chrome.permissions;
    if (!events?.onAdded) return;
    events.onAdded.addListener(refresh);
    events.onRemoved.addListener(refresh);
    return () => {
      events.onAdded.removeListener(refresh);
      events.onRemoved.removeListener(refresh);
    };
  }, [refresh]);

  return access;
};
