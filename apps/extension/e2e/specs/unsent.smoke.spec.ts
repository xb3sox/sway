import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations } from "../helpers/a11y";

import type { BrowserContext } from "@playwright/test";

const now = Date.now();
const DRAFT = "Coffee sounds perfect, any favorite spot?";

const person = (matchId: string, name: string, draft?: object) => ({
  matchId,
  name,
  messages: [
    { role: "me", content: "Great, went hiking. Yours?" },
    { role: "them", content: "Lazy one, lots of coffee :)" },
  ],
  updatedAt: now - 60_000,
  draft,
});

const draftOf = (text: string) => ({ text, at: Date.now(), options: [text] });

const openPanel = async (
  context: BrowserContext,
  extensionId: string,
  settings: object = {},
) => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate((data) => chrome.storage.local.set(data), {
    uiLocale: "en",
    settings: {
      onboarded: true,
      disclosureAccepted: 1,
      locale: "en",
      ...settings,
    },
    conversations: [
      person("m-draft", "Lea", draftOf(DRAFT)),
      person("m-none", "Sam"),
    ],
  });
  await page.reload();
  await page.getByRole("button", { name: "Chats", exact: true }).click();
  return page;
};

test("a typed reply survives Notes and Back", async ({
  context,
  extensionId,
}) => {
  const page = await openPanel(context, extensionId);
  const row = page.getByRole("listitem").filter({ hasText: "Lea" });
  await row.getByRole("button").click();
  const box = page.getByRole("textbox", { name: "Suggested reply" });
  await box.fill("My own words");

  await page.getByRole("radio", { name: "Notes" }).click();
  await page.getByRole("radio", { name: "Chat" }).click();
  await expect(box).toHaveValue("My own words");

  await page.getByRole("button", { name: "Back" }).click();
  // The keyboard is back on the row it came from.
  await expect(row.getByRole("button")).toBeFocused();
  await row.getByRole("button").click();
  await expect(box).toHaveValue("My own words");

  // Kept in memory only: nothing typed reaches storage.
  const stored = await page.evaluate(async () =>
    JSON.stringify(await chrome.storage.local.get()),
  );
  expect(stored).not.toContain("My own words");
});

test("a draft that arrives while typing keeps words and focus", async ({
  context,
  extensionId,
}) => {
  const page = await openPanel(context, extensionId);
  await page.getByText("Sam", { exact: true }).click();
  const own = page.getByRole("textbox", { name: "Your message" });
  await own.fill("hey you");
  await own.focus();
  // YOVLO drafts by itself while the user types: words and focus stay.
  await page.evaluate(async (draft) => {
    const { conversations } = await chrome.storage.local.get<{
      conversations: { matchId: string }[];
    }>("conversations");
    await chrome.storage.local.set({
      conversations: conversations.map((c) =>
        c.matchId === "m-none" ? { ...c, draft } : c,
      ),
    });
  }, draftOf("An automatic draft"));
  const box = page.getByRole("textbox", { name: "Suggested reply" });
  await expect(box).toHaveValue("hey you");
  await expect(box).toBeFocused();
});

test("a reply can be written with no draft and no AI", async ({
  context,
  extensionId,
}) => {
  const page = await openPanel(context, extensionId);
  await page.getByText("Sam", { exact: true }).click();
  const send = page.getByRole("button", { name: "Send", exact: true });
  await expect(send).toHaveCount(0);
  await page.getByRole("textbox", { name: "Your message" }).fill("hey you");
  await expect(send).toBeEnabled();
  await expectNoA11yViolations(page, "own reply");
  await send.click();
  // The background saves it a moment after the click.
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await chrome.storage.local.get("outbox")).outbox,
      ),
    )
    .toMatchObject({ matchId: "m-none", text: "hey you", as: "own" });
});

test("a half-planned date survives Back", async ({ context, extensionId }) => {
  const page = await openPanel(context, extensionId);
  await page.getByText("Lea", { exact: true }).click();
  const askOut = page.getByRole("button", { name: /^Ask out/ });
  await askOut.click();
  await page.getByRole("radio", { name: "Dinner" }).click();
  await page.getByRole("radio", { name: /^9/ }).click();
  const place = page.getByRole("textbox").first();
  await place.fill("Little Owl");
  await page.getByRole("button", { name: "Back" }).click();
  await askOut.click();
  await expect(place).toHaveValue("Little Owl");
  await expect(page.getByRole("radio", { name: "Dinner" })).toBeChecked();
  await expect(page.getByRole("radio", { name: /^9/ })).toBeChecked();
});

test("sent words stay until they arrive, then the box is empty", async ({
  context,
  extensionId,
}) => {
  const page = await openPanel(context, extensionId);
  const sam = page.getByText("Sam", { exact: true });
  await sam.click();
  const box = page.getByRole("textbox", { name: "Your message" });
  await box.fill("hey you");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await chrome.storage.local.get("outbox")).outbox,
      ),
    )
    .toMatchObject({ text: "hey you" });

  // Tinder refused it: the words are still there after Back.
  await page.evaluate(async () => {
    const { outbox } = await chrome.storage.local.get<{ outbox: object }>(
      "outbox",
    );
    await chrome.storage.local.set({
      outbox: { ...outbox, tried: true, failed: true },
    });
  });
  await page.getByRole("button", { name: "Back" }).click();
  await sam.click();
  await expect(box).toHaveValue("hey you");

  // The thread shows it: nothing is left to send twice.
  await page.evaluate(async () => {
    const { conversations } = await chrome.storage.local.get<{
      conversations: { matchId: string; messages: object[] }[];
    }>("conversations");
    await chrome.storage.local.set({
      outbox: null,
      conversations: conversations.map((c) =>
        c.matchId === "m-none"
          ? {
              ...c,
              messages: [...c.messages, { role: "me", content: "hey you" }],
            }
          : c,
      ),
    });
  });
  await expect(box).toHaveValue("");
});

test("a reply delivered while away gives way to the next draft", async ({
  context,
  extensionId,
}) => {
  const page = await openPanel(context, extensionId);
  const sam = page.getByText("Sam", { exact: true });
  await sam.click();
  await page.getByRole("textbox", { name: "Your message" }).fill("hey you");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await chrome.storage.local.get("outbox")).outbox,
      ),
    )
    .toMatchObject({ text: "hey you" });
  await page.getByRole("button", { name: "Back" }).click();
  // It arrives, they answer, and YOVLO drafts the next reply.
  await page.evaluate(async (draft) => {
    const { conversations } = await chrome.storage.local.get<{
      conversations: { matchId: string; messages: object[] }[];
    }>("conversations");
    await chrome.storage.local.set({
      outbox: null,
      conversations: conversations.map((c) =>
        c.matchId === "m-none"
          ? {
              ...c,
              draft,
              messages: [
                ...c.messages,
                { role: "me", content: "hey you" },
                { role: "them", content: "Hey!" },
              ],
            }
          : c,
      ),
    });
  }, draftOf("How was the hike?"));
  await sam.click();
  await expect(
    page.getByRole("textbox", { name: "Suggested reply" }),
  ).toHaveValue("How was the hike?");
});

test("a sent invitation is kept until it arrives", async ({
  context,
  extensionId,
}) => {
  const page = await openPanel(context, extensionId);
  await page.getByText("Lea", { exact: true }).click();
  const when = new Date(Date.now() + 2 * 86_400_000);
  when.setHours(19, 0, 0, 0);
  // A failed invitation opens the plan with its text.
  await page.evaluate((outbox) => chrome.storage.local.set({ outbox }), {
    id: "o1",
    matchId: "m-draft",
    text: "Dinner with me?",
    at: Date.now(),
    as: "own",
    failed: true,
    plan: { when: when.toISOString(), place: "Little Owl" },
  });
  await page.getByRole("button", { name: "Edit date" }).click();
  await page
    .getByRole("textbox", { name: "Invitation" })
    .fill("Dinner with me on Friday?");
  await page.getByRole("button", { name: "Send invitation" }).click();
  // Another send took the slot and this one never arrived.
  await expect(page.getByRole("button", { name: /^Ask out/ })).toBeVisible();
  await page.evaluate(() => chrome.storage.local.set({ outbox: null }));
  await page.getByRole("button", { name: /^Ask out/ }).click();
  await expect(page.getByRole("textbox", { name: "Invitation" })).toHaveValue(
    "Dinner with me on Friday?",
  );
});
