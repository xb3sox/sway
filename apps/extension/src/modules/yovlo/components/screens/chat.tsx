import { useEffect, useMemo, useRef, useState } from "react";

import { intlLocale } from "@workspace/shared/utils";
import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui-web/select";

import {
  AiNotice,
  DraftProblem,
  FreeDraftsLeft,
  useNeedsAi,
} from "~/modules/yovlo/components/panel/ai-notice";
import {
  Avatar,
  Card,
  EmptyState,
  HIT,
  ScreenHeader,
  Section,
  Segmented,
  SwitchRow,
  flagText,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { checkPhoto, openChat } from "~/modules/yovlo/components/panel/shared";
import { draftFor, generateInsight } from "~/modules/yovlo/lib/ai";
import { useAiNeed } from "~/modules/yovlo/lib/ai-need";
import { withTriage } from "~/modules/yovlo/lib/analyze";
import { ASK_WAYS, bestWay } from "~/modules/yovlo/lib/ask";
import { isStub, waitsForPlan } from "~/modules/yovlo/lib/auto-draft";
import {
  NEW_ACCOUNT_DAYS,
  accountCreated,
  ageInDays,
} from "~/modules/yovlo/lib/fake";
import { useConversations, useSettings, useT } from "~/modules/yovlo/lib/hooks";
import { dateReadiness, looksConfirmed } from "~/modules/yovlo/lib/learn";
import { draftErrorKey } from "~/modules/yovlo/lib/llm";
import { outboxOp } from "~/modules/yovlo/lib/outbox";
import {
  afterArrival,
  isEdit,
  isSameText,
  openBox,
  syncDraft,
  wordsToRestore,
} from "~/modules/yovlo/lib/reply-box";
import { useSendStates } from "~/modules/yovlo/lib/send-state";
import { isResting, isSlotBusy, sendStatus } from "~/modules/yovlo/lib/sends";
import { FLAVORS, storage } from "~/modules/yovlo/lib/storage";
import {
  YovloEvent,
  confirmDate,
  sentAs,
  trackEvent,
} from "~/modules/yovlo/lib/telemetry";
import { unsentReplies } from "~/modules/yovlo/lib/unsent";

import type { AskWay } from "~/modules/yovlo/lib/ask";
import type { DateReadiness } from "~/modules/yovlo/lib/learn";
import type { DraftErrorKey } from "~/modules/yovlo/lib/llm";
import type { DraftRequest } from "~/modules/yovlo/lib/reply-box";
import type { BoxState, SendStatus } from "~/modules/yovlo/lib/sends";
import type {
  Conversation,
  Flavor,
  Outbox,
  SentAs,
} from "~/modules/yovlo/lib/storage";

/** Send = hand the text to the tinder tab (outbox), which opens the chat and sends. */
export const sendNow = async (
  c: Conversation,
  text: string,
  base?: string,
  /** A retry keeps the first try's label (the draft may have changed since). */
  as?: SentAs,
  plan?: Outbox["plan"],
) => {
  // Stamped at the tap, so a Pause tapped while this saves still cancels it.
  const at = Date.now();
  // One send in flight at a time: a second chat's Send waits its turn. The
  // background checks and reserves the slot in one step, before anything
  // else awaits, so two quick taps can't both pass.
  const queued = await outboxOp({
    kind: "enqueue",
    entry: {
      ...(plan && { plan }),
      id: crypto.randomUUID(),
      matchId: c.matchId,
      text,
      at,
      as: as ?? sentAs(c.draft, text, base),
    },
    now: at,
    learn: { draft: c.draft, base },
  });
  // The background also marked the text as the user's (never autopilot's)
  // and learned from the edit, in the same step.
  if (queued) openChat(c.matchId);
  return queued;
};

/** One chat: the thread, YOVLO's suggestion to approve, and what YOVLO knows. */
export const ChatScreen = ({
  matchId,
  write = false,
}: {
  matchId: string;
  /** Opened by "Write a reply": start on it, no second tap. */
  write?: boolean;
}) => {
  const { t } = useT();
  const conversations = useConversations();
  const found = conversations.find((c) => c.matchId === matchId);
  const [view, setView] = useState<"chat" | "memory">("chat");
  // Lives here, not in the reply card, which remounts on every Chat/Notes
  // switch: one tap starts one draft.
  const autoWrite = useRef(write);
  const takeAutoWrite = () => {
    const wanted = autoWrite.current;
    autoWrite.current = false;
    return wanted;
  };

  if (!found)
    return (
      <>
        <ScreenHeader title={t("chat.chat")} />
        {/* An empty list is still loading: say nothing yet. */}
        {conversations.length ? (
          <EmptyState icon={<Icons.MessageCircle />} text={t("chat.gone")} />
        ) : null}
      </>
    );
  const c = withTriage(found);

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader
        title={
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar
              name={c.name}
              photo={c.photo}
              flagged={Boolean(c.flags?.length)}
              className="size-9"
            />
            <span className="flex min-w-0 flex-col items-start">
              {/* Its own direction, so a Latin name in the Arabic panel
                  (or the reverse) cuts at its end, not its start. */}
              <span dir="auto" className="max-w-full truncate leading-snug">
                {c.name}
              </span>
              {c.flags?.length ? (
                <span className="text-destructive max-w-full truncate text-xs leading-tight font-medium">
                  {flagText(c, t)}
                </span>
              ) : null}
              <AccountAge c={c} ids={conversations.map((x) => x.matchId)} />
            </span>
          </span>
        }
        right={
          <span className="flex shrink-0">
            {c.photo ? (
              <Button
                size="icon"
                variant="ghost"
                className="size-11"
                onClick={() => checkPhoto(c.photo!)}
                aria-label={t("check.photo")}
                title={t("check.photoDesc")}
              >
                <Icons.ScanSearch />
              </Button>
            ) : null}
            <Button
              size="icon"
              variant="ghost"
              className="size-11"
              onClick={() => openChat(c.matchId)}
              aria-label={t("common.openInTinder")}
              title={t("common.openInTinder")}
            >
              <Icons.ExternalLink />
            </Button>
          </span>
        }
      />
      <Segmented
        label={c.name}
        value={view}
        onChange={setView}
        options={[
          ["chat", t("chat.chat")],
          ["memory", t("chat.memory")],
        ]}
      />
      {view === "chat" ? (
        <Thread c={c} takeAutoWrite={takeAutoWrite} />
      ) : (
        <Memory c={c} />
      )}
    </div>
  );
};

/** How old their Tinder account is: fresh accounts are often fakes. */
const AccountAge = ({ c, ids }: { c: Conversation; ids: string[] }) => {
  const { t } = useT();
  const { locale } = useSettings();
  const created = accountCreated(c.matchId, ids);
  if (!created) return null;
  const days = ageInDays(created);
  const fresh = days < NEW_ACCOUNT_DAYS;

  return (
    <span
      className={cn(
        "flex items-start gap-1 text-xs leading-tight font-normal whitespace-normal",
        fresh ? "text-destructive font-medium" : "text-muted-foreground",
      )}
    >
      {fresh ? <Icons.TriangleAlert className="size-3.5 shrink-0" /> : null}
      {fresh
        ? t("check.fresh", { count: Math.max(days, 1) })
        : t("check.since", {
            when: new Date(created).toLocaleDateString(intlLocale(locale), {
              month: "short",
              year: "numeric",
            }),
          })}
    </span>
  );
};

/** Enough to answer well; the rest is one tap away, so the reply stays in view. */
const RECENT = 4;

const Thread = ({
  c,
  takeAutoWrite,
}: {
  c: Conversation;
  takeAutoWrite: () => boolean;
}) => {
  const { t } = useT();
  const { actions } = useSettings();
  const flagged = Boolean(c.flags?.length);
  const stub = isStub(c);
  const confirmable = looksConfirmed(c) || c.date?.stage === "proposed";
  const readiness = dateReadiness(c);
  // The user asked for the next draft, from the reply box or an ask below it.
  const [asked, setAsked] = useState<DraftRequest | null>(null);
  const [showsEarlier, setShowsEarlier] = useState(false);
  const thread = (
    c.messages.length ? c.messages : c.preview ? [c.preview] : []
  ).slice(-10);
  const recent = showsEarlier ? thread : thread.slice(-RECENT);

  return (
    <>
      {flagged ? (
        <Card className="border-destructive/40 bg-destructive/10 flex flex-col gap-2">
          <span className="text-destructive flex items-start gap-2 text-sm font-medium">
            <Icons.ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 break-words">{flagText(c, t)}</span>
          </span>
          <span className="text-muted-foreground text-xs">
            {t("chat.scamTip")}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-11 self-start"
            onClick={() =>
              void storage.updateConversation(c.matchId, (x) => ({
                ...x,
                safe: true,
                flags: undefined,
              }))
            }
          >
            <Icons.ShieldCheck /> {t("chat.safe")}
          </Button>
        </Card>
      ) : null}

      {recent.length < thread.length ? (
        <Button
          size="sm"
          variant="ghost"
          className="text-muted-foreground h-11 self-center"
          onClick={() => setShowsEarlier(true)}
        >
          {t("chat.earlier")}
        </Button>
      ) : null}
      <ol className="flex flex-col" aria-label={t("chat.chat")}>
        {recent.map((m, i, shown) => {
          // A run of one speaker reads as one block: tight inside the run,
          // a wider gap at a change, and the tail on the run's last bubble.
          const startsRun = shown[i - 1]?.role !== m.role;
          const endsRun = shown[i + 1]?.role !== m.role;
          return (
            <li
              key={i}
              className={cn(
                "max-w-[85%] min-w-0 rounded-2xl px-3 py-2 text-sm leading-relaxed break-words",
                i > 0 && (startsRun ? "mt-3" : "mt-0.5"),
                m.role === "me"
                  ? "bg-sent text-sent-foreground self-end"
                  : "bg-theirs text-theirs-foreground self-start",
                endsRun &&
                  (m.role === "me" ? "rounded-ee-md" : "rounded-es-md"),
              )}
            >
              <span className="sr-only">
                {m.role === "me" ? t("common.you") : `${c.name}:`}{" "}
              </span>
              {/* Its own direction: the label above must not flip it. */}
              <span dir="auto" className="block whitespace-pre-line">
                {m.content}
              </span>
            </li>
          );
        })}
      </ol>
      {!c.messages.length && !c.preview ? (
        <p className="text-muted-foreground py-2 text-center text-xs text-balance">
          {t("chat.newMatch")}
        </p>
      ) : null}

      {stub ? (
        <Card className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs">
            {t("chat.stub")}
          </span>
          <Button onClick={() => openChat(c.matchId)}>
            <Icons.ExternalLink /> {t("common.openInTinder")}
          </Button>
        </Card>
      ) : flagged ? null : (
        <>
          <Suggestion
            c={c}
            asked={asked}
            onAsked={setAsked}
            takeAutoWrite={takeAutoWrite}
          />
        </>
      )}

      {!stub && !flagged && confirmable ? (
        <Card className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Icons.CalendarCheck className="size-5 shrink-0" />
          <span className="min-w-32 flex-1 text-sm break-words">
            {t("chat.saidYes", { name: c.name })}
          </span>
          <Button
            size="sm"
            className="h-11 shrink-0"
            onClick={() => void confirmDate(c.matchId)}
          >
            {t("chat.confirm")}
          </Button>
        </Card>
      ) : null}
      {!stub &&
      !flagged &&
      !confirmable &&
      c.date?.stage !== "confirmed" &&
      c.messages.length ? (
        <TakeItFurther c={c} readiness={readiness} onAsked={setAsked} />
      ) : null}

      {Object.values(actions).some((a) => a === "auto") && !flagged ? (
        <SwitchRow
          id="handle-chat"
          label={t("chat.handle")}
          desc={t("chat.handleDesc")}
          checked={!c.excluded}
          onCheckedChange={(on) =>
            void storage.updateConversation(c.matchId, (x) => ({
              ...x,
              excluded: !on,
            }))
          }
        />
      ) : null}
    </>
  );
};

/** What the words in a message box are: a draft, on their way, or sent. */
export const BoxLabel = ({
  state,
  isInvite,
}: {
  state: BoxState;
  isInvite: boolean;
}) => {
  const { t } = useT();
  if (state === "draft")
    return (
      <>
        <Icons.Pencil aria-hidden className="size-4 shrink-0" />
        {t(isInvite ? "plan.invitationUnsent" : "chat.draftUnsent")}
      </>
    );
  if (state === "sending")
    return (
      <>
        <Icons.Loader2 aria-hidden className="size-4 shrink-0 animate-spin" />
        {t("chat.status.sending")}
      </>
    );
  if (state === "sent")
    return (
      <>
        <Icons.Check aria-hidden className="size-4 shrink-0" />
        {t("chat.status.sent")}
      </>
    );
  // Unsure: the message on top of the panel says so, and how to check.
  return t("chat.yourMessage");
};

/** After Send: sending, then sent, may have sent, or not sent (icon + text). */
const SendState = ({
  c,
  status,
  outbox,
  isShown,
}: {
  c: Conversation;
  status: SendStatus;
  outbox: Outbox | null;
  /** The box's own label already shows it: only read out here. */
  isShown: boolean;
}) => {
  const { t } = useT();
  const nav = useNav();
  if (!status || status === "unsure") return null;
  return (
    <p
      role="status"
      className={cn(
        isShown ? "sr-only" : "flex items-center gap-1.5 text-xs",
        status === "failed"
          ? "text-destructive"
          : status === "sent"
            ? "text-success"
            : "text-muted-foreground",
      )}
    >
      {status === "sending" ? (
        <Icons.Loader2 className="size-3.5 animate-spin" />
      ) : status === "sent" ? (
        <Icons.Check className="yovlo-pop size-3.5" />
      ) : (
        <Icons.CircleAlert className="size-3.5" />
      )}
      {t(`chat.status.${status}`)}
      {/* Retry is the user's tap only, and only when nothing was submitted
          (or Tinder refused it): an unsure send may have landed, so it gets
          no one-tap resend, only the pointer to check Tinder first. */}
      {status === "failed" && outbox?.matchId === c.matchId ? (
        <Button
          size="sm"
          variant="outline"
          className="ms-auto h-8"
          onClick={() =>
            outbox.plan
              ? nav.open({
                  screen: "plan",
                  matchId: c.matchId,
                  retry: outbox,
                })
              : void sendNow(c, outbox.text, undefined, outbox.as)
          }
        >
          <Icons.RotateCcw /> {outbox.plan ? t("plan.edit") : t("chat.retry")}
        </Button>
      ) : null}
    </p>
  );
};

/** YOVLO's next message: edit, redo, reject, or send. */
const Suggestion = ({
  c,
  asked,
  onAsked,
  takeAutoWrite,
}: {
  c: Conversation;
  /** True once when opened to write: draft at once if there is nothing yet. */
  takeAutoWrite: () => boolean;
  /** The user asked for the next draft (here or under Take it further). */
  asked: DraftRequest | null;
  onAsked: (asked: DraftRequest | null) => void;
}) => {
  const { t } = useT();
  const settings = useSettings();
  const { tone } = settings;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<DraftErrorKey | null>(null);
  // This chat's mood: starts at the user's default, one tap to re-draft.
  const [picked, setFlavor] = useState<Flavor | null>(null);
  const flavor = picked ?? tone;
  // What the user left here (Notes, Back, another chat) comes first.
  const [opened] = useState(() => {
    const left = unsentReplies.get(c.matchId);
    return {
      ...openBox(c.draft, left),
      previous: left?.previous,
      sent: left?.sent,
    };
  });
  const [text, setText] = useState(opened.text);
  // The option the user started from, so edits are learned against it.
  const [base, setBase] = useState(opened.base);
  const [synced, setSynced] = useState(c.draft?.text);
  // This chat's message that is out: its words stay until the thread moves on.
  const [sent, setSent] = useState(opened.sent);
  // The request this box has already answered: each one replaces once.
  const [spent, setSpent] = useState<DraftRequest | null>(null);
  // The user's own words, when a draft or an option took their place.
  const [previous, setPrevious] = useState(opened.previous);
  // Counts replacements (not typing); its parity picks the fade's keyframe name.
  const [swaps, setSwaps] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const states = useSendStates();
  const words = states.words(c);
  // A new draft replaces what's in the box, unless it arrived by itself
  // (auto-drafted) while the user was editing: their words stay.
  if (sent && states.hasEnded(sent, c)) {
    const next = afterArrival({ text, base, previous }, sent, c.draft?.text);
    setSent(undefined);
    setText(next.text);
    setBase(next.base);
    setPrevious(next.previous);
  } else if (words && words.at !== sent?.at) {
    // Sent here, in another panel or by Autopilot: that is what the box is
    // about, unless the user is writing something else.
    const isOther =
      isEdit({ text, base }) && !(sent && isSameText(text, sent.text));
    setSent(words);
    if (!isOther && !isSameText(text, words.text)) {
      setText(words.text);
      // An option is a suggestion; anything else is the user's own.
      setBase(c.draft?.options?.find((option) => option === words.text));
    }
  } else if (synced !== c.draft?.text) {
    const next = syncDraft(
      { text, base, spent },
      { next: c.draft?.text, request: asked },
    );
    setSynced(c.draft?.text);
    if (next.text !== text) {
      setSwaps((n) => n + 1);
      setPrevious(wordsToRestore({ text, base }, previous));
    }
    setText(next.text);
    setBase(next.base);
    setSpent(next.spent);
  }
  // Keep unsent words for when the user comes back to this chat.
  useEffect(() => {
    const unsent = text !== c.draft?.text;
    unsentReplies.set(
      c.matchId,
      (unsent && text.trim()) || previous || sent
        ? { text, base, previous, sent }
        : undefined,
    );
  }, [c.matchId, c.draft?.text, text, base, previous, sent]);
  // The box already shows one option; list only the others.
  const others = (c.draft?.options ?? []).filter((option) => option !== text);

  const draft = async (mood: Flavor | null = picked) => {
    setBusy(true);
    onAsked({ way: "auto" });
    setFailed(null);
    try {
      const result = await draftFor(
        c,
        "auto",
        undefined,
        true,
        // None picked: the saved default, read when drafting.
        mood ?? undefined,
      );
      if (result.text)
        await storage.setDraft(
          c.matchId,
          result.text,
          c.messages.length,
          result.kind,
          result.options,
        );
      else setFailed(draftErrorKey(result.error));
      // Nothing new will show: the request is over.
      if (!result.text || result.text === c.draft?.text) onAsked(null);
    } catch (error) {
      onAsked(null);
      throw error;
    } finally {
      setBusy(false);
    }
  };

  // "Write a reply" was the tap: start on it, once.
  useEffect(() => {
    const start = setTimeout(() => {
      if (takeAutoWrite() && !c.draft && !text.trim()) void draft();
    });
    return () => clearTimeout(start);
  });

  const { log } = states;
  const { outbox } = log;
  const inSlot = useConversations().find((x) => x.matchId === outbox?.matchId);
  const pending = isSlotBusy(log, inSlot);
  const justSent = isResting(log, c, "panel");
  const status = sendStatus(outbox, log.activity, c);
  const state = states.box(c, text);
  // Words that are out, or may be, are never one tap from going out again.
  const canSend = state === "draft" && !justSent && !busy && !pending;
  // One path for the button and Ctrl/Cmd+Enter, so both mark the text as sent.
  const send = () => sendNow(c, text.trim(), base);

  // Nothing to send, and nobody known to write it.
  const { need, canTry } = useAiNeed();
  const needsAi = useNeedsAi(failed);
  const isStuck = need !== null && !busy && !c.draft && !text.trim();
  // The switch, its consent text and Write need the room.
  const isTight = isStuck && need === "cloudOff" && canTry;

  // One tree with or without a draft, so one that arrives while the user is
  // typing never remounts the box (and drops their focus).
  const kind = c.draft?.kind;
  const writeLabel = busy
    ? t("chat.writing")
    : c.messages.length
      ? t("chat.write")
      : t("chat.writeOpener");

  return (
    <>
      <SendState
        c={c}
        status={status}
        outbox={outbox}
        isShown={status === state}
      />
      <Card
        className={cn(
          "border-primary/40 flex flex-col",
          isTight ? "gap-1.5" : "gap-3",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2
            id={`state-${c.matchId}`}
            className="flex items-center gap-1.5 text-sm font-semibold"
          >
            <BoxLabel state={state} isInvite={kind === "date"} />
          </h2>
          <Select
            value={flavor}
            items={FLAVORS.map((f) => ({
              value: f,
              label: t(`style.${f}`),
            }))}
            onValueChange={(v) => {
              if (!v) return;
              setFlavor(v);
              // With no draft yet, picking a mood only sets it for the first one.
              if (c.draft) void draft(v);
            }}
          >
            <SelectTrigger
              size="sm"
              className={cn(
                HIT,
                "bg-muted dark:bg-muted h-9 w-auto gap-1 rounded-full border-0 px-3 text-xs font-medium shadow-none",
              )}
              aria-label={t("style.flavor")}
              title={t("style.flavor")}
              disabled={busy}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FLAVORS.map((f) => (
                <SelectItem key={f} value={f}>
                  {t(`style.${f}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <textarea
          ref={box}
          dir="auto"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSend) {
              e.preventDefault();
              void send();
            }
          }}
          rows={isTight ? 1 : 2}
          aria-label={c.draft ? t("chat.suggested") : t("chat.yourMessage")}
          placeholder={t("chat.typeOwn")}
          aria-busy={busy}
          aria-describedby={`state-${c.matchId} send-note-${c.matchId}`}
          className={cn(
            "focus-visible:ring-ring/50 [field-sizing:content] max-h-48 w-full resize-none rounded-2xl rounded-ee-md border px-3 text-base leading-relaxed transition-opacity outline-none focus-visible:ring-[3px]",
            isTight ? "min-h-11 py-2" : "min-h-16 py-2.5",
            state === "draft"
              ? "border-draft-edge bg-draft text-draft-foreground"
              : "border-input placeholder:text-muted-foreground bg-transparent",
            busy && "opacity-50",
            swaps > 0 && (swaps % 2 ? "yovlo-swap-a" : "yovlo-swap-b"),
          )}
        />
        <DraftProblem
          failed={failed}
          hasNotice={isStuck}
          onReady={() => setFailed(null)}
        />
        {/* Only the user's own words need this: a replaced option is back in
          the list below. */}
        {previous && !c.draft?.options?.includes(previous.text) ? (
          <Button
            size="sm"
            variant="outline"
            className="h-11 self-start"
            onClick={() => {
              // Swaps, so words typed since then can come back too.
              setPrevious(wordsToRestore({ text, base }));
              setText(previous.text);
              setBase(previous.base);
              box.current?.focus();
            }}
          >
            <Icons.RotateCcw /> {t("chat.undoChoice")}
          </Button>
        ) : null}
        <div className="flex flex-col gap-1.5">
          {/* One main button: with nothing to send yet, it is the draft. */}
          {c.draft || text.trim() ? (
            <Button size="lg" disabled={!canSend} onClick={() => void send()}>
              <Icons.SendHorizontal className="rtl:rotate-180" />
              {kind === "date" ? t("chat.sendInvite") : t("chat.send")}
            </Button>
          ) : isStuck ? (
            <AiNotice
              isAnswer={needsAi}
              onReady={() => setFailed(null)}
              tryWriting={{ label: writeLabel, onWrite: () => void draft() }}
            />
          ) : (
            <Button size="lg" disabled={busy} onClick={() => void draft()}>
              {busy ? (
                <Icons.Loader2 className="animate-spin" />
              ) : (
                <Icons.Sparkles />
              )}
              {writeLabel}
            </Button>
          )}
          <FreeDraftsLeft />
          <p
            id={`send-note-${c.matchId}`}
            // Nothing to send yet: the room goes to the notice.
            hidden={isStuck}
            className="text-muted-foreground text-center text-xs text-balance"
          >
            {/* Autopilot left this one to the user: say why. */}
            {!justSent && state === "draft" && waitsForPlan(c, settings) ? (
              <span className="text-foreground block">
                {t("chat.planWaits")}
              </span>
            ) : null}
            {justSent
              ? t("chat.justSent", { name: c.name })
              : t("chat.sendNote")}
          </p>
        </div>
        {c.draft || text.trim() ? (
          <div className="flex flex-wrap justify-between gap-x-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-11 px-2"
              disabled={busy}
              onClick={() => void draft()}
            >
              <Icons.RefreshCw className={cn(busy && "animate-spin")} />
              {c.draft && !busy ? t("chat.redo") : writeLabel}
            </Button>
            {c.draft ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-muted-foreground h-11 px-2"
                disabled={busy}
                onClick={() =>
                  void storage
                    .dislikeDraft(c.matchId, c.draft!.text)
                    .then(() => {
                      trackEvent(YovloEvent.NOT_LIKE_ME);
                      return draft();
                    })
                }
              >
                <Icons.ThumbsDown /> {t("chat.dislike")}
              </Button>
            ) : null}
          </div>
        ) : null}
        {others.length ? (
          <div className="flex flex-col gap-1 border-t pt-3">
            <h3
              id={`options-${c.matchId}`}
              className="text-muted-foreground text-xs font-medium"
            >
              {t("chat.options")}
            </h3>
            <ul
              aria-labelledby={`options-${c.matchId}`}
              className={cn(
                "divide-border flex flex-col divide-y transition-opacity",
                busy && "opacity-50",
              )}
            >
              {others.map((option) => (
                <li key={option} className="flex">
                  <button
                    type="button"
                    dir="auto"
                    disabled={busy}
                    onClick={() => {
                      setPrevious(wordsToRestore({ text, base }, previous));
                      setText(option);
                      setSwaps((n) => n + 1);
                      setBase(option);
                      // The picked option leaves this list: focus follows it.
                      box.current?.focus();
                    }}
                    className="hover:bg-accent/60 min-h-11 flex-1 rounded-lg py-2.5 text-start text-sm leading-snug break-words transition-colors"
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>
    </>
  );
};

/** What YOVLO knows about this match (AI summary, made on demand). */
const Memory = ({ c }: { c: Conversation }) => {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DraftErrorKey | "unreadable" | null>(null);
  const { freeDrafts } = useAiNeed();
  const insight = c.insight;
  const canLearn = c.messages.some((m) => m.role === "them");

  const learn = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await generateInsight(c);
      if ("error" in result)
        setError(
          result.error === "noAi" ? draftErrorKey(result.code) : result.error,
        );
      else
        await storage.updateConversation(c.matchId, (x) => ({
          ...x,
          insight: result.insight,
        }));
    } finally {
      setBusy(false);
    }
  };

  const problem =
    error === "unreadable" ? (
      <span role="alert" className="text-destructive text-xs">
        {t("memory.unreadable")}
      </span>
    ) : error && freeDrafts !== null ? (
      <span role="alert" className="text-muted-foreground text-xs">
        {t("ai.byHand")}
      </span>
    ) : (
      <DraftProblem failed={error} onReady={() => setError(null)} />
    );

  if (!insight) {
    return (
      <EmptyState
        icon={<Icons.Brain />}
        text={
          canLearn
            ? t("memory.none", { name: c.name })
            : t("memory.tooEarly", { name: c.name })
        }
        action={
          canLearn ? (
            <div className="flex max-w-full flex-col items-center gap-2">
              <Button
                size="sm"
                className="h-auto min-h-11 max-w-full py-2 whitespace-normal"
                disabled={busy}
                onClick={() => void learn()}
              >
                {busy ? (
                  <Icons.Loader2 className="animate-spin" />
                ) : (
                  <Icons.Brain />
                )}
                {t("memory.learn", { name: c.name })}
              </Button>
              {problem}
            </div>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* The AI's words may not be in the panel's language: each line
          finds its own direction. */}
      <Card className="flex flex-col gap-1.5">
        <p dir="auto" className="text-sm leading-relaxed break-words">
          {insight.summary}
        </p>
        {insight.vibe ? (
          <p dir="auto" className="text-muted-foreground text-xs break-words">
            {insight.vibe}
          </p>
        ) : null}
      </Card>
      {insight.interests.length ? (
        <Section title={t("memory.interests")}>
          <div className="flex flex-wrap gap-1.5">
            {insight.interests.map((i) => (
              <Badge
                key={i}
                variant="secondary"
                dir="auto"
                className="h-auto max-w-full shrink py-1 text-start break-words whitespace-normal"
              >
                {i}
              </Badge>
            ))}
          </div>
        </Section>
      ) : null}
      {insight.dateIdeas.length ? (
        <Section title={t("memory.dateIdeas")}>
          <Card className="py-1">
            <ul className="divide-border flex flex-col divide-y text-sm">
              {insight.dateIdeas.map((d) => (
                <li key={d} className="flex items-start gap-2 py-2">
                  <Icons.CalendarHeart
                    aria-hidden
                    className="text-primary mt-0.5 size-4 shrink-0"
                  />
                  <span dir="auto" className="min-w-0 flex-1 break-words">
                    {d}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      ) : null}
      {insight.redFlags.length ? (
        <Section title={t("memory.redFlags")}>
          <Card className="border-destructive/40 py-1">
            <ul className="divide-border flex flex-col divide-y text-sm">
              {insight.redFlags.map((d) => (
                <li key={d} className="flex items-start gap-2 py-2">
                  <Icons.TriangleAlert
                    aria-hidden
                    className="text-destructive mt-0.5 size-4 shrink-0"
                  />
                  <span dir="auto" className="min-w-0 flex-1 break-words">
                    {d}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground h-11 self-center"
        disabled={busy}
        onClick={() => void learn()}
      >
        <Icons.RefreshCw className={cn(busy && "animate-spin")} />
        {t("memory.refresh")}
      </Button>
      {problem}
    </div>
  );
};

const WAY_ICON = {
  date: Icons.CalendarHeart,
  number: Icons.Phone,
  snapchat: Icons.Ghost,
  instagram: Icons.Camera,
} as const;

/**
 * Date, number, Snapchat or Instagram: people differ, so the user picks.
 * YOVLO marks the way that suits this match (their hints, what worked for the
 * user) and drafts the ask in the user's voice; a date opens the planner.
 */
const TakeItFurther = ({
  c,
  readiness,
  onAsked,
}: {
  c: Conversation;
  readiness: DateReadiness;
  /** Tells the reply box the next draft was asked for, so it replaces an edit. */
  onAsked: (asked: DraftRequest | null) => void;
}) => {
  const { t } = useT();
  const nav = useNav();
  const { askWay } = useSettings();
  const all = useConversations();
  const [busy, setBusy] = useState<AskWay | null>(null);
  const [failed, setFailed] = useState<DraftErrorKey | null>(null);
  const best = useMemo(() => bestWay(c, all, askWay), [c, all, askWay]);

  const pick = async (way: AskWay) => {
    if (way === "date") {
      nav.open({ screen: "plan", matchId: c.matchId });
      return;
    }
    setBusy(way);
    onAsked({ way });
    setFailed(null);
    try {
      const result = await draftFor(c, way, undefined, true);
      if (result.text)
        await storage.setDraft(
          c.matchId,
          result.text,
          c.messages.length,
          result.kind,
          result.options,
        );
      else setFailed(draftErrorKey(result.error));
      if (!result.text || result.text === c.draft?.text) onAsked(null);
    } catch (error) {
      onAsked(null);
      throw error;
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label={t("ask.title")} className="flex flex-col gap-2">
      <span className="flex flex-wrap items-baseline gap-x-1.5 text-sm font-medium">
        {t("ask.title")}
        {readiness === "ready" ? (
          <span className="text-success text-xs font-normal">
            · {t("chat.dateReady")}
          </span>
        ) : isWait(readiness) ? (
          <span className="text-muted-foreground text-xs font-normal">
            · {t(`chat.dateWait.${readiness}`, { name: c.name })}
          </span>
        ) : null}
      </span>
      <div className="grid grid-cols-2 gap-1.5">
        {ASK_WAYS.map((way) => {
          const Icon = WAY_ICON[way];
          // Marked only with a reason: a date once the chat is warm enough, a
          // contact when they hinted at it or it works for the user.
          const top =
            best.way === way &&
            (way === "date" ? readiness === "ready" : best.why !== "default");
          return (
            <button
              key={way}
              type="button"
              disabled={busy !== null}
              onClick={() => void pick(way)}
              className={cn(
                "bg-card hover:border-primary/60 flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-start transition-colors disabled:opacity-60",
                // A hint, not a pick: a stronger outline, no fill.
                top && "border-primary inset-ring-primary inset-ring-1",
              )}
            >
              {busy === way ? (
                <Icons.Loader2 className="size-4 shrink-0 animate-spin" />
              ) : (
                <Icon className="size-4 shrink-0" />
              )}
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium break-words">
                  {t(`ask.${way}`)}
                </span>
                {top && best.why !== "default" ? (
                  <span className="text-xs leading-tight break-words">
                    {t(`ask.why.${best.why}`, { name: c.name })}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <DraftProblem failed={failed} onReady={() => setFailed(null)} />
    </section>
  );
};

/** Not the moment to ask out, and the user should know why. */
type DateWait = "waiting" | "slow" | "oneSided" | "lowEnergy";

const isWait = (r: DateReadiness): r is DateWait =>
  r === "waiting" || r === "slow" || r === "oneSided" || r === "lowEnergy";
