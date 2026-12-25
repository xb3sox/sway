import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { useT } from "~/modules/yovlo/lib/hooks";

import type { ReactNode } from "react";
import type { Mode } from "~/modules/yovlo/lib/storage";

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

const FRAME_MS = 1600;
/** Incoming messages show typing dots this long first. */
const TYPING_MS = 650;
/** Frames the finished chat stays on screen before it replays. */
const HOLD = 2;

/** Reduced motion: messages still arrive, they just fade (nothing moves). */
const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.3 },
} as const;

const enter = {
  initial: { opacity: 0, y: 10, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, scale: 0.96 },
  transition: { type: "spring", stiffness: 380, damping: 30 },
} as const;

/**
 * A tiny looping chat that shows what a mode does: Copilot writes and the
 * user taps Send; Autopilot chats on its own and asks before a date.
 * Decorative (the mode cards carry the same text); plays with fades only when the user
 * prefers reduced motion. Key it by mode so a switch restarts it.
 */
export const ModeDemo = ({ mode }: { mode: Mode }) => {
  const { t } = useT();
  const reduce = useReducedMotion();
  const items = SCRIPT[mode];
  const last = Math.max(...items.map((i) => i.from));
  // Opens on the finished chat, never on an empty box; the replay follows.
  const [frame, setFrame] = useState(last);

  useEffect(() => {
    const id = setInterval(
      () => setFrame((f) => (f >= last + HOLD ? 1 : f + 1)),
      FRAME_MS,
    );
    return () => clearInterval(id);
  }, [last]);

  const now = Math.min(frame, last);
  const visible = shownAt(items, now);
  // Copilot: the Send button gets "tapped" one frame before it's sent.
  const tapping = mode === "copilot" && now === 3;

  return (
    <div
      aria-hidden
      className="bg-muted/40 flex flex-col overflow-hidden rounded-2xl border"
    >
      {/* A tiny chat header, so it reads as a phone at a glance. */}
      <div className="bg-background/70 flex items-center gap-2 border-b px-3 py-2">
        <span className="bg-theirs text-theirs-foreground flex size-6 items-center justify-center rounded-full text-[11px] font-semibold">
          {t("demo.name").slice(0, 1)}
        </span>
        <span className="text-xs font-medium">{t("demo.name")}</span>
        <span className="text-primary ms-auto flex items-center gap-1 text-[10px] font-medium">
          {mode === "copilot" ? (
            <Icons.Zap className="size-3" />
          ) : (
            <Icons.Bot className="size-3" />
          )}
          {t(`mode.${mode}`)}
        </span>
      </div>
      {/* Every frame, invisible, in one grid cell: the box is exactly as
          tall as the busiest frame, so nothing is cut and nothing is empty. */}
      <div className="grid p-3">
        {Array.from({ length: last }, (_, f) => (
          <ol
            key={f}
            className="invisible col-start-1 row-start-1 flex flex-col gap-1.5"
          >
            {shownAt(items, f + 1).map((item) => (
              <li key={item.id} className={placeOf(item.kind)}>
                <Bubble item={item} text={t(item.text)} tapping={false} />
              </li>
            ))}
          </ol>
        ))}
        <ol className="col-start-1 row-start-1 flex flex-col justify-end gap-1.5">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((item) => (
              <motion.li
                key={item.id}
                layout={!reduce}
                {...(reduce ? fade : enter)}
                className={placeOf(item.kind)}
              >
                {item.kind === "them" || item.kind === "bot" ? (
                  <Typed>
                    <Bubble item={item} text={t(item.text)} tapping={tapping} />
                  </Typed>
                ) : (
                  <Bubble item={item} text={t(item.text)} tapping={tapping} />
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </div>
    </div>
  );
};

/** What is on screen at frame `at`. */
const shownAt = (items: Item[], at: number) =>
  items.filter((i) => i.from <= at && (i.until === undefined || at < i.until));

/** Where a bubble sits: theirs at the start, ours at the end. */
const placeOf = (kind: Item["kind"]) =>
  cn(
    "max-w-[85%] text-xs",
    kind === "them" && "self-start",
    (kind === "me" || kind === "bot") && "self-end",
    (kind === "note" || kind === "card") && "self-center",
    kind === "ask" && "max-w-none self-stretch",
  );

/** Three dots first, then the message: someone is typing. */
const Typed = ({ children }: { children: ReactNode }) => {
  const reduce = useReducedMotion();
  const [typing, setTyping] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setTyping(false), TYPING_MS);
    return () => clearTimeout(id);
  }, []);
  return typing ? (
    <span className="bg-background inline-flex gap-1 rounded-2xl px-3 py-2.5 shadow-xs">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="bg-muted-foreground/60 size-1.5 rounded-full"
          animate={
            reduce
              ? { opacity: [0.4, 1, 0.4] }
              : { y: [0, -3, 0], opacity: [0.5, 1, 0.5] }
          }
          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }}
        />
      ))}
    </span>
  ) : (
    <motion.span
      className="block"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.span>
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
        <span className="bg-theirs text-theirs-foreground block rounded-2xl rounded-es-md px-3 py-2">
          {text}
        </span>
      );
    case "me":
    case "bot":
      return (
        <span className="flex flex-col items-end gap-0.5">
          {item.kind === "bot" ? (
            <span className="text-primary flex items-center gap-1 text-[10px] font-medium">
              <Icons.Bot className="size-3" /> YOVLO
            </span>
          ) : null}
          <span className="bg-sent text-sent-foreground block rounded-2xl rounded-ee-md px-3 py-2">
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
            <Icons.Pencil className="size-3" /> {t("chat.draftUnsent")}
          </span>
          <span className="bg-draft text-draft-foreground rounded-2xl rounded-ee-md px-3 py-2">
            {text}
          </span>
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
