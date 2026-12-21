import { withTriage } from "./analyze";
import { activePlatform } from "./platforms";
import { storage } from "./storage";

import type { ListEntry } from "./platforms";
import type { Conversation } from "./storage";

/** The site of the page this runs on (the default one off-site). */
const site = () => activePlatform(location.href);

/**
 * Syncs the open tinder thread into local storage: merges new messages,
 * recomputes flags + triage, and drops a draft that new messages made
 * stale. Returns how many messages were new.
 */
export const syncOpenThread = async (doc: Document, url: string) => {
  const matchId = site().matchId(url);
  const name = site().currentMatchName(doc);

  if (!matchId || !name) {
    return null;
  }

  const existing = (await storage.getConversations()).find(
    (c) => c.matchId === matchId,
  );

  // SPA navigation: URL already points at the new thread but the DOM still
  // shows the old one — never merge one person's messages into another's.
  if (existing && existing.name !== name) {
    return null;
  }

  const visible = site().extractThread(doc);
  const identity = { platform: site().id, matchId, name };
  const preview = mergeThread(existing, identity, visible);
  const imported = preview.messages.length - (existing?.messages.length ?? 0);

  if (
    existing &&
    imported === 0 &&
    existing.triage?.category === preview.triage?.category
  ) {
    return { matchId, name, imported }; // nothing changed — skip the write
  }

  // Merge again on a fresh read so concurrent draft/insight writes survive.
  await storage.upsertConversation(matchId, (fresh) =>
    mergeThread(fresh, identity, visible),
  );

  return { matchId, name, imported };
};

/** Pure merge: appends unseen messages, keeps insight, invalidates stale drafts. */
export const mergeThread = (
  existing: Conversation | undefined,
  identity: Pick<Conversation, "platform" | "matchId" | "name">,
  visible: Conversation["messages"],
  now = Date.now(),
): Conversation => {
  const before = existing?.messages ?? [];
  const messages = mergeMessages(before, visible);
  const changed = messages.length !== before.length;

  return withTriage(
    {
      ...existing,
      ...identity,
      messages,
      // The real thread replaces the list preview (kept for text-less threads, e.g. GIFs only).
      preview: messages.length ? undefined : existing?.preview,
      updatedAt: changed ? now : (existing?.updatedAt ?? now),
      // A draft was written for the old thread — new messages make it wrong.
      draft: changed ? undefined : existing?.draft,
      // They answered: a new quiet spell may get its own follow-up.
      followedUp:
        changed && messages.at(-1)?.role === "them"
          ? undefined
          : existing?.followedUp,
    },
    now,
  );
};

type Messages = Conversation["messages"];

const same = (a: Messages[number], b: Messages[number]) =>
  a.role === b.role && a.content === b.content;

/** Index where `needle` occurs contiguously in `hay`, or -1. */
const indexOfRun = (hay: Messages, needle: Messages) => {
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((m, j) => same(m, hay[i + j]!))) return i;
  }
  return -1;
};

/**
 * Stitches the visible window onto the stored thread by overlap, so a
 * repeated message ("haha" twice) is kept, not deduped away.
 */
export const mergeMessages = (
  stored: Messages,
  visible: Messages,
): Messages => {
  if (visible.length === 0 || indexOfRun(stored, visible) >= 0) return stored;
  if (indexOfRun(visible, stored) >= 0) return visible; // scrolled up: superset

  // Window ends inside the stored head (scrolled to the top): prepend older ones.
  for (let k = Math.min(stored.length, visible.length) - 1; k > 0; k--) {
    if (
      stored
        .slice(0, k)
        .every((m, j) => same(m, visible[visible.length - k + j]!))
    ) {
      return [...visible.slice(0, visible.length - k), ...stored];
    }
  }

  for (let k = Math.min(stored.length, visible.length) - 1; k > 0; k--) {
    if (
      visible
        .slice(0, k)
        .every((m, j) => same(m, stored[stored.length - k + j]!))
    ) {
      return [...stored, ...visible.slice(k)];
    }
  }

  return [...stored, ...visible];
};

/**
 * Mirrors tinder's sidebar list: unknown matches/chats become stubs (name +
 * last-message preview) so Matches and Chats are complete before any chat
 * is opened. Opened threads own their messages; only stubs get previews.
 */
export const syncMatchList = async (doc: Document, now = Date.now()) => {
  const entries = site().readMatchList(doc);
  if (!entries.length) return;

  await storage.updateConversations((stored) =>
    mergeList(stored, entries, now),
  );
};

/** Pure: same array back when nothing changed (no write). */
export const mergeList = (
  stored: Conversation[],
  entries: ListEntry[],
  now = Date.now(),
): Conversation[] => {
  const byId = new Map(stored.map((c) => [c.matchId, c]));
  let changed = false;

  for (const e of entries) {
    const c = byId.get(e.matchId);
    const photo = e.photo ?? c?.photo;
    // Opened threads own their messages: only the photo may change.
    if (c?.messages.length) {
      if (c.photo !== photo) {
        changed = true;
        byId.set(e.matchId, { ...c, photo });
      }
      continue;
    }
    if (c && c.preview?.content === e.preview?.content && c.photo === photo)
      continue;
    changed = true;
    byId.set(
      e.matchId,
      withTriage(
        {
          ...c,
          matchId: e.matchId,
          name: e.name,
          messages: [],
          preview: e.preview,
          photo,
          updatedAt: c && !e.preview ? c.updatedAt : now,
        },
        now,
      ),
    );
  }

  return changed ? [...byId.values()] : stored;
};
