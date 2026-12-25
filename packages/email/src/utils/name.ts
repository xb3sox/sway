const MAX_LENGTH = 40;

/**
 * A name somebody chose, for an email to a stranger: short, without markup,
 * and without anything a mail app would turn into a link.
 */
export const toPlainName = (name: string) => {
  const plain = name
    .slice(0, MAX_LENGTH * 10)
    .normalize("NFKC")
    // What nobody sees, like a zero-width space, could hide an address.
    .replace(/[\p{Cf}\p{Surrogate}]/gu, "")
    .replace(/[<>@/\\\p{Cc}]/gu, " ")
    // A dot inside a word, as in a web address. "Inc." keeps its own.
    .replace(/[.:\u3002]+(?![.:\u3002\s]|$)/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();

  // Without the half of a character the cut can leave.
  return plain
    .slice(0, MAX_LENGTH)
    .replace(/\p{Surrogate}$/u, "")
    .trim();
};
