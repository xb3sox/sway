import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { useT } from "~/modules/sway/lib/hooks";

import type { Mode } from "~/modules/sway/lib/storage";

type DemoText =
  | "demo.copilot.them"
  | "demo.copilot.reply"
  | "demo.autopilot.match"
  | "demo.autopilot.open"
  | "demo.autopilot.them"
  | "demo.autopilot.reply"
  | "demo.autopilot.ask";

/** One thing on the demo phone, shown from frame `from` until `until`. */
interface Item {
  id: string;
  kind: "them" | "me" | "bot" | "card" | "note" | "ask";
  text: DemoText;
  from: number;
  until?: number;
}

const SCRIPT: Record<Mode, Item[]> = {
  copilot: [
    { id: "q", kind: "them", text: "demo.copilot.them", from: 1 },
    { id: "s", kind: "card", text: "demo.copilot.reply", from: 2, until: 4 },
    { id: "a", kind: "me", text: "demo.copilot.reply", from: 4 },
  ],
  autopilot: [
    { id: "m", kind: "note", text: "demo.autopilot.match", from: 1 },
    { id: "o", kind: "bot", text: "demo.autopilot.open", from: 2 },
    { id: "r", kind: "them", text: "demo.autopilot.them", from: 3 },
    { id: "b", kind: "bot", text: "demo.autopilot.reply", from: 4 },
    { id: "d", kind: "ask", text: "demo.autopilot.ask", from: 5 },
  ],
};

const FRAME_MS = 1400;
/** Frames the finished chat stays on screen before it replays. */
const HOLD = 2;

const enter = {
  initial: { opacity: 0, y: 10, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, scale: 0.96 },
  transition: { type: "spring", stiffness: 380, damping: 30 },
} as const;

/**
 * A tiny looping chat that shows what a mode does: Copilot writes and the
 * user taps Send; Autopilot chats on its own and asks before a date.
 * Decorative (the mode cards carry the same text); still when the user
 * prefers reduced motion. Key it by mode so a switch restarts it.
 */
export const ModeDemo = ({ mode }: { mode: Mode }) => {
  const { t } = useT();
  const reduce = useReducedMotion();
  const items = SCRIPT[mode];
  const last = Math.max(...items.map((i) => i.from));
  const [frame, setFrame] = useState(1);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(
      () => setFrame((f) => (f >= last + HOLD ? 1 : f + 1)),
      FRAME_MS,
    );
    return () => clearInterval(id);
  }, [reduce, last]);

  const now = reduce ? last : Math.min(frame, last);
  const visible = items.filter(
    (i) => i.from <= now && (i.until === undefined || now < i.until),
  );
  // Copilot: the Send button gets "tapped" one frame before it's sent.
  const tapping = mode === "copilot" && now === 3;

  return (
    <div
      aria-hidden
      className="bg-muted/40 relative h-60 overflow-hidden rounded-2xl border p-3"
    >
      <ol className="flex h-full flex-col justify-end gap-1.5">
        <AnimatePresence initial={false} mode="popLayout">
          {visible.map((item) => (
            <motion.li
              key={item.id}
              layout={!reduce}
              {...(reduce ? {} : enter)}
              className={cn(
                "max-w-[85%] text-xs",
                item.kind === "them" && "self-start",
                (item.kind === "me" || item.kind === "bot") && "self-end",
                (item.kind === "note" || item.kind === "card") && "self-center",
                item.kind === "ask" && "max-w-none self-stretch",
              )}
            >
              <Bubble item={item} text={t(item.text)} tapping={tapping} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </div>
  );
};

const Bubble = ({
  item,
  text,
  tapping,
}: {
  item: Item;
  text: string;
  tapping: boolean;
}) => {
  const { t } = useT();
  switch (item.kind) {
    case "them":
      return (
        <span className="bg-background block rounded-2xl rounded-es-md px-3 py-2 shadow-xs">
          {text}
        </span>
      );
    case "me":
    case "bot":
      return (
        <span className="flex flex-col items-end gap-0.5">
          {item.kind === "bot" ? (
            <span className="text-primary flex items-center gap-1 text-[10px] font-medium">
              <Icons.Bot className="size-3" /> SWAY
            </span>
          ) : null}
          <span className="bg-primary text-primary-foreground block rounded-2xl rounded-ee-md px-3 py-2">
            {text}
          </span>
        </span>
      );
    case "note":
      return (
        <span className="bg-background text-muted-foreground flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] shadow-xs">
          <Icons.Heart className="text-primary size-3" /> {text}
        </span>
      );
    case "card":
      return (
        <span className="bg-background border-primary/40 flex flex-col gap-2 rounded-xl border p-2.5 shadow-sm">
          <span className="text-primary flex items-center gap-1 text-[10px] font-medium">
            <Icons.Sparkles className="size-3" /> {t("chat.suggested")}
          </span>
          <span>{text}</span>
          <motion.span
            animate={tapping ? { scale: [1, 0.9, 1] } : { scale: 1 }}
            transition={{ duration: 0.45 }}
            className={cn(
              "bg-primary text-primary-foreground flex items-center justify-center gap-1 self-end rounded-lg px-3 py-1 text-[11px] font-medium",
              tapping && "ring-primary/30 ring-4",
            )}
          >
            <Icons.SendHorizontal className="size-3 rtl:rotate-180" />
            {t("chat.send")}
          </motion.span>
        </span>
      );
    case "ask":
      return (
        <span className="bg-background flex items-center gap-2 rounded-xl border p-2.5 shadow-sm">
          <Icons.CalendarHeart className="text-primary size-4 shrink-0" />
          <span className="flex-1">{text}</span>
          <span className="bg-primary text-primary-foreground rounded-md px-2 py-0.5 text-[11px] font-medium">
            {t("demo.autopilot.yes")}
          </span>
        </span>
      );
  }
};
