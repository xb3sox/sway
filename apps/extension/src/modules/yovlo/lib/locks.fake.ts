/** In-memory stand-in for `navigator.locks` in tests (jsdom has none). */
export const fakeLocks = () => {
  const tails = new Map<string, Promise<unknown>>();
  return {
    request: <T>(name: string, run: () => Promise<T>): Promise<T> => {
      const next = (tails.get(name) ?? Promise.resolve()).then(run);
      tails.set(
        name,
        next.catch(() => undefined),
      );
      return next;
    },
  };
};
