import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const SHOTS = process.env["SHOTS"] ?? "../../.playwright-cli";
const results = [];
const ok = (name, cond, extra = "") => {
  results.push({ name, pass: Boolean(cond), extra });
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` — ${extra}` : ""}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
});
const page = await context.newPage();
page.setDefaultTimeout(20000);

try {
  // 1. Landing
  await page.goto(BASE + "/");
  ok("landing title", (await page.title()).includes("SWAY"));

  // 2. Login
  await page.goto(BASE + "/auth/login");
  // The banner mounts after hydration — give it a moment before giving up.
  await page
    .getByRole("button", { name: "Accept All" })
    .click({ timeout: 5000 })
    .catch(() => {});
  await page.getByRole("textbox", { name: "Email" }).fill("sara@sway.test");
  await page.getByRole("textbox", { name: "Password" }).fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  // First-run gate: an account without preferences lands on /onboarding —
  // complete onboarding via API, then proceed to the dashboard.
  await page.waitForURL(/dashboard|onboarding/, { timeout: 15000 });
  if (page.url().includes("/onboarding")) {
    await page.evaluate(async () => {
      const res = await fetch("/api/sway/onboarding", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          datingGoal: "long_term",
          seeking: "everyone",
          languages: ["en"],
          boundaries: [],
          automationMode: "ask",
        }),
      });
      if (!res.ok) throw new Error(`onboarding failed: ${res.status}`);
    });
    await page.goto(BASE + "/dashboard");
    await page.waitForURL(/dashboard/, { timeout: 15000 });
  }
  ok("login → dashboard", page.url().includes("/dashboard"));
  await page.screenshot({ path: `${SHOTS}/01-today.png`, fullPage: false });

  // 3. Today — NBA card present. The account may legitimately have nothing
  // pending (previous runs decided everything), so generate one.
  await page
    .waitForSelector("text=Next best action", { timeout: 5000 })
    .catch(() => {});
  if ((await page.getByText("Next best action").count()) === 0) {
    await page.getByRole("button", { name: "Check for new actions" }).click();
    await page.waitForSelector("text=Next best action", { timeout: 15000 });
  }
  ok(
    "today shows NBA card",
    (await page.getByText("Next best action").count()) > 0,
  );
  const engineBadge = await page.getByText("Rule-based assistant").count();
  ok("engine honestly labeled", engineBadge > 0);

  // 4. Discover — profile + match
  await page.goto(BASE + "/dashboard/discover");
  await page.waitForSelector("text=Your profile", { timeout: 15000 });
  await page.getByRole("textbox", { name: "Name" }).first().fill("Sara");
  await page
    .getByRole("textbox", { name: "Bio" })
    .fill(
      "Photographer chasing golden hour. Coffee snob, weekend climber. Arabic and English.",
    );
  await page.getByRole("textbox", { name: "Bio" }).blur();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Analyze my profile" }).click();
  await page.waitForSelector("text=Profile strength", { timeout: 15000 });
  ok("profile analysis renders", true);
  await page.screenshot({ path: `${SHOTS}/02-discover-analysis.png` });

  const lina = page.getByText("Lina", { exact: true }).first();
  ok("match Lina listed", (await lina.count()) > 0);
  const compat = await page.getByText("Compatibility").count();
  ok("compatibility shown", compat > 0);

  // 5. Start conversation → detail
  await page
    .getByRole("button", { name: "Start conversation" })
    .first()
    .click();
  await page.waitForURL(/conversations\//, { timeout: 15000 });
  ok(
    "conversation detail opens",
    page.url().includes("/dashboard/conversations/"),
  );
  await page.screenshot({ path: `${SHOTS}/03-conversation.png` });

  // 6. Log their message + suggest a reply
  await page.getByRole("button", { name: "Them" }).click();
  await page
    .getByPlaceholder(/Paste their message/i)
    .fill("hey! how was your weekend? did you go climbing?");
  await page.getByRole("button", { name: "Log a message" }).click();
  await page.waitForSelector("text=hey! how was your weekend?", {
    timeout: 10000,
  });
  ok("message logged", true);
  await page.getByRole("button", { name: "Suggest a reply" }).click();
  await page.waitForSelector("text=Suggestions", { timeout: 15000 });
  const suggestionText = await page
    .getByText(/climbing|sounds fun|ممتع/)
    .count();
  ok("AI suggestion rendered", suggestionText > 0);
  await page.screenshot({ path: `${SHOTS}/04-suggestions.png` });

  // 7. Memory — add fact about match
  await page
    .getByLabel("Add memory")
    .fill("Lina is a climbing coach, speaks Arabic and English");
  await page
    .getByRole("button", { name: "Add memory", exact: false })
    .last()
    .click();
  await page.waitForSelector("text=Lina is a climbing coach", {
    timeout: 10000,
  });
  ok("memory saved + visible", true);

  // 8. Dates — create plan. Assert the API response, not stale page text:
  // a rejected submit would otherwise pass because the previous run's card
  // is still on screen. Unique per run so the DOM assertion cannot match a
  // cancelled plan left behind by an earlier run.
  const TEST_ACTIVITY = `Coffee at the climbing gym café ${Date.now()}`;
  // Wait for the matches query: opening the select before it resolves leaves
  // the option list empty, because Base UI snapshots items on open.
  const matchesResponse = page.waitForResponse(
    (r) =>
      r.url().includes("/api/sway/matches") && r.request().method() === "GET",
    { timeout: 10000 },
  );
  await page.goto(BASE + "/dashboard/dates");
  const matches = await matchesResponse;
  ok(
    "matches loaded for date dialog",
    matches.ok(),
    `status ${matches.status()}`,
  );

  let created;
  const probeIds = [];
  try {
    await page.getByRole("button", { name: "Plan a date" }).first().click();
    await page.getByLabel("Match").click();
    await page.getByRole("option", { name: "Lina" }).click();
    await page.getByLabel("Activity").fill(TEST_ACTIVITY);
    const createResponse = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/sway/dates") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Plan a date" }).last().click();
    created = await (await createResponse).json();
    await page.waitForSelector(`text=${TEST_ACTIVITY}`, { timeout: 15000 });
    ok("date plan created", Boolean(created.id), `id ${created.id ?? "none"}`);

    const duplicate = await page.request.post(BASE + "/api/sway/dates", {
      data: { matchId: created.matchId, activity: "Duplicate guard probe" },
    });
    ok(
      "duplicate date plan rejected",
      duplicate.status() === 409,
      `status ${duplicate.status()}`,
    );
    // If the guard regresses the probe created a second active plan; cancel it
    // below instead of leaving the next run wedged on the duplicate guard.
    if (duplicate.status() < 300) {
      const { id } = await duplicate.json();
      if (id) probeIds.push(id);
    }
    await page.screenshot({ path: `${SHOTS}/05-dates.png` });
  } finally {
    // Cancel every plan this run created, even when a check above threw.
    // The router resets the match out of "planned" on cancel, so no separate
    // match PATCH is needed and reruns start from the same state.
    const ids = [created?.id, ...probeIds].filter(Boolean);
    const statuses = [];
    for (const id of ids) {
      try {
        const res = await page.request.patch(`${BASE}/api/sway/dates/${id}`, {
          data: { status: "cancelled" },
        });
        statuses.push(res.status());
      } catch {
        statuses.push("error");
      }
    }
    ok(
      "date plan cleanup",
      statuses.every((status) => status === 200),
      `${ids.length} plan(s): ${statuses.join(",") || "none"}`,
    );
  }

  // 9. Settings — automation + privacy visible
  await page.goto(BASE + "/dashboard/settings/sway");
  await page.waitForSelector("text=Your voice", { timeout: 15000 });
  const ask = await page.getByRole("button", { name: /Ask me first/ }).count();
  ok("automation ASK/OFF controls", ask > 0);
  const exportBtn = await page
    .getByRole("button", { name: "Export my data" })
    .count();
  ok("privacy export present", exportBtn > 0);
  await page.screenshot({ path: `${SHOTS}/06-settings.png` });

  // 9b. Automation rules CRUD (API surface added for the workflow engine).
  const ruleResponse = await page.request.post(
    BASE + "/api/sway/automation/rules",
    {
      data: {
        trigger: "journey_test",
        conditions: {},
        actionKey: "send_message",
        enabled: true,
      },
    },
  );
  const rule = await ruleResponse.json().catch(() => null);
  ok("automation rule create", ruleResponse.ok(), `id ${rule?.id ?? "none"}`);
  try {
    const rulePatch = rule?.id
      ? await page.request.patch(
          `${BASE}/api/sway/automation/rules/${rule.id}`,
          { data: { enabled: false } },
        )
      : null;
    ok(
      "automation rule update",
      rulePatch ? rulePatch.ok() : false,
      rulePatch ? String(rulePatch.status()) : "no rule",
    );
    const ruleList = await page.request.get(
      BASE + "/api/sway/automation/rules",
    );
    ok(
      "automation rule list",
      ruleList.ok() &&
        (await ruleList.json()).some((item) => item.id === rule?.id),
    );
    const ruleDelete = rule?.id
      ? await page.request.delete(
          `${BASE}/api/sway/automation/rules/${rule.id}`,
          // JSON content-type like the app's API client — a bare DELETE (no
          // content-type, no Origin) is treated as a form-post by CSRF.
          { headers: { "Content-Type": "application/json" } },
        )
      : null;
    ok(
      "automation rule delete",
      ruleDelete ? ruleDelete.ok() : false,
      ruleDelete ? String(ruleDelete.status()) : "no rule",
    );
  } finally {
    // Same cleanup contract as the dates section: a mid-flight failure must
    // not leak the journey's rule row. A no-op 404 after a successful delete.
    if (rule?.id) {
      await page.request
        .delete(`${BASE}/api/sway/automation/rules/${rule.id}`, {
          headers: { "Content-Type": "application/json" },
        })
        .catch(() => {});
    }
  }

  // 9c. Feedback write endpoint.
  const feedbackResponse = await page.request.post(
    BASE + "/api/sway/feedback",
    {
      data: {
        subjectType: "general",
        rating: 5,
        comment: "journey check",
        usedForLearning: false,
      },
    },
  );
  ok(
    "feedback write",
    feedbackResponse.ok(),
    String(feedbackResponse.status()),
  );

  // 9d. Settings UI: rules card + feedback form render and work.
  await page.goto(BASE + "/dashboard/settings/sway");
  await page.waitForSelector("text=Automation rules", { timeout: 15000 });
  ok("settings rules UI renders", true);
  await page.getByRole("radio", { name: "5" }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.waitForSelector("text=Thanks — feedback received.", {
    timeout: 15000,
  });
  ok("feedback via settings UI", true);

  // 10. Arabic RTL
  await page.goto(BASE + "/ar/dashboard");
  await page.waitForTimeout(3000);
  const dir = await page.evaluate(() =>
    document.documentElement.getAttribute("dir"),
  );
  ok("ar locale is RTL", dir === "rtl");
  await page.screenshot({ path: `${SHOTS}/07-arabic.png` });

  // Regression: the i18n client used to share one instance across requests, so
  // whichever locale the server rendered first leaked into every later request
  // and /ar hydrated English -> Arabic. SSR must already be Arabic.
  const ssrContext = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1280, height: 800 },
  });
  const ssrPage = await ssrContext.newPage();
  await ssrPage.goto(BASE + "/ar");
  const ssrHeading = await ssrPage.evaluate(
    () => document.querySelector("h2")?.textContent ?? "",
  );
  ok(
    "ar locale server-renders Arabic",
    /[\u0600-\u06FF]/.test(ssrHeading),
    ssrHeading.slice(0, 40),
  );
  await ssrContext.close();
} catch (error) {
  ok("journey completed without exception", false, String(error).slice(0, 200));
  await page.screenshot({ path: `${SHOTS}/99-failure.png` }).catch(() => {});
}

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(
  `\n${results.length - failed.length}/${results.length} checks passed`,
);
process.exit(failed.length ? 1 : 0);
