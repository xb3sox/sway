import { describe, expect, it } from "vitest";

import { nextRowIndex, tabStopId } from "./list-keys";

describe("nextRowIndex", () => {
  it("ArrowDown moves to the next row and stops at the last", () => {
    expect(nextRowIndex("ArrowDown", 0, 3)).toBe(1);
    expect(nextRowIndex("ArrowDown", 2, 3)).toBe(2);
  });

  it("ArrowUp moves to the previous row and stops at the first", () => {
    expect(nextRowIndex("ArrowUp", 2, 3)).toBe(1);
    expect(nextRowIndex("ArrowUp", 0, 3)).toBe(0);
  });

  it("Home and End jump to the first and last row", () => {
    expect(nextRowIndex("Home", 2, 5)).toBe(0);
    expect(nextRowIndex("End", 1, 5)).toBe(4);
  });

  it("ArrowDown from outside the list (the search field) enters at the first row", () => {
    expect(nextRowIndex("ArrowDown", -1, 4)).toBe(0);
  });

  it("leaves every other key alone", () => {
    for (const key of ["Enter", " ", "Tab", "Escape", "ArrowLeft", "a"])
      expect(nextRowIndex(key, 1, 3)).toBeNull();
  });

  it("does nothing in an empty list", () => {
    expect(nextRowIndex("ArrowDown", -1, 0)).toBeNull();
    expect(nextRowIndex("End", 0, 0)).toBeNull();
  });
});

describe("tabStopId", () => {
  const ids = ["a", "b", "c"];

  it("keeps the remembered row while it is still shown", () => {
    expect(tabStopId(ids, "b")).toBe("b");
  });

  it("starts on the first row", () => {
    expect(tabStopId(ids, null)).toBe("a");
  });

  it("falls back to the first row when search or a filter hid the remembered one", () => {
    expect(tabStopId(["a", "c"], "b")).toBe("a");
  });

  it("has no tab stop in an empty list", () => {
    expect(tabStopId([], "b")).toBeNull();
  });
});
