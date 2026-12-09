import { useMemo, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  Avatar,
  Card,
  EmptyState,
  Pill,
  Segmented,
  useNav,
} from "~/modules/sway/components/panel/kit";
import { useSiteConversations, useT } from "~/modules/sway/lib/hooks";
import { datesOf, whenOf } from "~/modules/sway/lib/journey";
import { confirmDate } from "~/modules/sway/lib/telemetry";

/** Dates: proposed (pending) and confirmed, upcoming first. */
export const Dates = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const conversations = useSiteConversations();
  const { upcoming, past } = useMemo(
    () => datesOf(conversations),
    [conversations],
  );
  const [view, setView] = useState<"upcoming" | "past">("upcoming");
  const list = view === "upcoming" ? upcoming : past;
  const fmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t("tab.dates")}
        value={view}
        onChange={setView}
        options={[
          ["upcoming", `${t("dates.upcoming")} ${upcoming.length || ""}`],
          ["past", t("dates.past")],
        ]}
      />
      {list.length ? (
        list.map((c) => {
          const d = c.date!;
          const confirmed = d.stage === "confirmed";
          // Unreadable text ("Sat 7 pm") is a normal state, never a crash.
          const at = whenOf(d.when);
          return (
            <Card key={c.matchId} className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={c.name} photo={c.photo} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">
                    {t("dates.with", { name: c.name })}
                  </span>
                  <span className="text-muted-foreground flex items-center gap-1 text-xs">
                    <Icons.Clock className="size-3" />
                    {at === null ? t("dates.noDay") : fmt.format(at)}
                  </span>
                  {d.place ? (
                    <span className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                      <Icons.MapPin className="size-3" /> {d.place}
                    </span>
                  ) : null}
                </span>
                <Pill tone={confirmed ? "success" : "muted"}>
                  {confirmed ? <Icons.CalendarCheck /> : <Icons.Clock />}{" "}
                  {t(`date.${d.stage}`)}
                </Pill>
              </div>
              <div className="flex gap-2">
                {at === null && view === "upcoming" ? (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      nav.open({ screen: "plan", matchId: c.matchId })
                    }
                  >
                    <Icons.CalendarHeart /> {t("dates.setDay")}
                  </Button>
                ) : !confirmed && view === "upcoming" ? (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => void confirmDate(c.matchId)}
                  >
                    <Icons.CalendarCheck /> {t("chat.confirm")}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() =>
                    nav.open({ screen: "chat", matchId: c.matchId })
                  }
                >
                  {t("dates.openChat")}
                </Button>
              </div>
            </Card>
          );
        })
      ) : (
        <EmptyState
          icon={<Icons.CalendarHeart />}
          text={view === "upcoming" ? t("dates.empty") : t("dates.emptyPast")}
          action={
            view === "upcoming" ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => nav.go("chats")}
              >
                {t("dates.goChats")}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
};
