import type { Conversation } from "./storage";

export const FILTERS = {
  all: () => true,
  yourTurn: (c: Conversation) => c.triage?.category === "needs_reply",
  waiting: (c: Conversation) => c.triage?.category === "awaiting",
  quiet: (c: Conversation) =>
    c.triage?.category === "stale" || c.triage?.category === "dead",
  scam: (c: Conversation) => c.triage?.category === "flagged",
} as const;
export type Filter = keyof typeof FILTERS;

/** Lowercase, no accents, no Arabic tashkeel/tatweel, one alef. */
export const normalizeName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625]/g, "\u0627")
    .toLowerCase();

export const matchesQuery = (name: string, query: string) => {
  const q = normalizeName(query.trim());
  return !q || normalizeName(name).includes(q);
};

interface ListView {
  filter: Filter;
  query: string;
}

export const filterChats = (chats: Conversation[], view: ListView) =>
  chats.filter(
    (c) => FILTERS[view.filter](c) && matchesQuery(c.name, view.query),
  );

export const countByFilter = (chats: Conversation[], query: string) => {
  const found = chats.filter((c) => matchesQuery(c.name, query));
  const counts = {} as Record<Filter, number>;
  for (const f of Object.keys(FILTERS) as Filter[]) {
    counts[f] = found.filter(FILTERS[f]).length;
  }
  return counts;
};

const initial: ListView = { filter: "all", query: "" };
let view = initial;
const listeners = new Set<() => void>();

const emit = (next: ListView) => {
  if (next.filter === view.filter && next.query === view.query) return;
  view = next;
  for (const listener of listeners) listener();
};

/** Search text and filter, kept in memory so they survive opening a chat. Never stored. */
export const chatListStore = {
  get: () => view,
  subscribe: (cb: () => void) => {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  set: (patch: Partial<ListView>) => emit({ ...view, ...patch }),
  reset: () => emit(initial),
};
