import { CalendarCheck, CalendarHeart, Clock, MapPin } from "lucide-react";
import { useMemo, useState } from "react";

import {
  Avatar,
  Card,
  EmptyState,
  Pill,
  Segmented,
  useNav,
} from "@/components/panel/kit";
import { Button } from "@/components/ui/button";
import { useConversations, useT } from "@/lib/hooks";
import { datesOf } from "@/lib/journey";
import { storage } from "@/lib/storage";

/** Dates: proposed (pending) and confirmed, upcoming first. */
export const Dates = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const conversations = useConversations();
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
          return (
            <Card key={c.matchId} className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={c.name} photo={c.photo} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">
                    {t("dates.with", { name: c.name })}
                  </span>
                  <span className="text-muted-foreground flex items-center gap-1 text-xs">
                    <Clock className="size-3" />
                    {d.when ? fmt.format(new Date(d.when)) : t("dates.noDay")}
                  </span>
                  {d.place ? (
                    <span className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                      <MapPin className="size-3" /> {d.place}
                    </span>
                  ) : null}
                </span>
                <Pill tone={confirmed ? "success" : "muted"}>
                  {confirmed ? <CalendarCheck /> : <Clock />}{" "}
                  {t(`date.${d.stage}`)}
                </Pill>
              </div>
              <div className="flex gap-2">
                {!confirmed && view === "upcoming" ? (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => void storage.confirmDate(c.matchId)}
                  >
                    <CalendarCheck /> {t("chat.confirm")}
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
          icon={<CalendarHeart />}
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
