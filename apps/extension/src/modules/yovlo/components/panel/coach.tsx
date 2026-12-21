import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";

import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { coach } from "~/modules/yovlo/lib/coach";
import { useConversations, useT } from "~/modules/yovlo/lib/hooks";

import { Card, Section } from "./kit";

import type { CoachNote } from "~/modules/yovlo/lib/coach";

/**
 * The user's strengths and what to work on, from their own chats. Each
 * note says what YOVLO saw and one thing to try. Nothing shows until
 * there's enough data to be fair.
 */
export const Coach = () => {
  const { t } = useT();
  const conversations = useConversations();
  const notes = useMemo(() => coach(conversations), [conversations]);

  return (
    <Section title={t("coach.title")}>
      {notes.length ? (
        <div className="flex flex-col gap-2">
          <Group notes={notes.filter((n) => n.good)} good />
          <Group notes={notes.filter((n) => !n.good)} good={false} />
        </div>
      ) : (
        <Card className="text-muted-foreground flex items-center gap-3 text-xs">
          <Icons.Sparkles className="text-primary size-4 shrink-0" />
          {t("coach.empty")}
        </Card>
      )}
    </Section>
  );
};

const Group = ({ notes, good }: { notes: CoachNote[]; good: boolean }) => {
  const { t } = useT();
  const reduce = useReducedMotion();
  if (!notes.length) return null;

  return (
    <Card className="flex flex-col gap-3">
      <span
        className={cn(
          "flex items-center gap-1.5 text-xs font-medium",
          good ? "text-success" : "text-primary",
        )}
      >
        {good ? (
          <Icons.ThumbsUp className="size-3.5" />
        ) : (
          <Icons.TrendingUp className="size-3.5" />
        )}
        {t(good ? "coach.good" : "coach.improve")}
      </span>
      <ul className="flex flex-col gap-3">
        {notes.map((note, i) => {
          const values = {
            ...note.values,
            ...(note.way && { way: t(`ask.${note.way}`) }),
          };
          return (
            <motion.li
              key={note.code}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08, duration: 0.3, ease: "easeOut" }}
              className="flex items-start gap-2.5"
            >
              <span
                aria-hidden
                className={cn(
                  "mt-1.5 size-1.5 shrink-0 rounded-full",
                  good ? "bg-success" : "bg-primary",
                )}
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {t(`coach.${note.code}.title`, values)}
                </span>
                <span className="text-muted-foreground text-xs">
                  {t(`coach.${note.code}.tip`, values)}
                </span>
              </span>
            </motion.li>
          );
        })}
      </ul>
    </Card>
  );
};
