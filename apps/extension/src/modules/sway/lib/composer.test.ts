// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { sendIntoComposer } from "./tinder";

const chat = () => {
  document.body.innerHTML =
    '<form><textarea></textarea><button type="submit">Send</button></form>';
  const button = document.querySelector("button")!;
  const click = vi.fn<() => void>();
  button.addEventListener("click", (e) => {
    e.preventDefault();
    click();
  });
  return { click, composer: document.querySelector("textarea")! };
};

describe("sendIntoComposer", () => {
  it("never clicks Send once mayClick says no, and takes the text back", async () => {
    const { click, composer } = chat();
    const onClick = vi.fn<() => void>();
    const result = await sendIntoComposer(
      document,
      "hey",
      () => false,
      onClick,
    );
    expect(result).toBe("held");
    expect(click).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    expect(composer.value).toBe("");
  });

  it("keeps the user's own edits when it holds back", async () => {
    const { composer } = chat();
    const result = await sendIntoComposer(document, "hey", () => {
      composer.value = "hey you";
      return false;
    });
    expect(result).toBe("held");
    expect(composer.value).toBe("hey you");
  });

  it("holds back while Send is still disabled once mayClick says no", async () => {
    const { click, composer } = chat();
    document.querySelector("button")!.disabled = true;
    let visible = true;
    setTimeout(() => (visible = false), 150);
    const result = await sendIntoComposer(document, "hey", () => visible);
    expect(result).toBe("held");
    expect(click).not.toHaveBeenCalled();
    expect(composer.value).toBe("");
  });

  it("clicks Send when mayClick allows it", async () => {
    const { click } = chat();
    const order: string[] = [];
    click.mockImplementation(() => order.push("click"));
    // Nothing lands in this fake thread: the text stays, so "notSent".
    const result = await sendIntoComposer(
      document,
      "hey",
      () => true,
      () => order.push("onClick"),
    );
    expect(click).toHaveBeenCalledOnce();
    // The cancel window closes before the click, never while it lands.
    expect(order).toEqual(["onClick", "click"]);
    expect(result).toBe("notSent");
  }, 10_000);
});
