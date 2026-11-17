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
  await page
    .getByRole("button", { name: "Accept All" })
    .click()
    .catch(() => {});
  await page.getByRole("textbox", { name: "Email" }).fill("sara@sway.test");
  await page.getByRole("textbox", { name: "Password" }).fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/dashboard/, { timeout: 15000 });
  ok("login → dashboard", page.url().includes("/dashboard"));
  await page.screenshot({ path: `${SHOTS}/01-today.png`, fullPage: false });

  // 3. Today — NBA card present
  await page
    .waitForSelector("text=Next best action", { timeout: 15000 })
    .catch(() => {});
  const nba = await page.getByText("Next best action").count();
  ok("today shows NBA card", nba > 0);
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

  // 8. Dates — create plan
  await page.goto(BASE + "/dashboard/dates");
  await page.getByRole("button", { name: "Plan a date" }).first().click();
  await page.getByLabel("Match").click();
  await page.getByRole("option", { name: "Lina" }).click();
  await page.getByLabel("Activity").fill("Coffee at the climbing gym café");
  await page.getByRole("button", { name: "Plan a date" }).last().click();
  await page.waitForSelector("text=Coffee at the climbing gym café", {
    timeout: 15000,
  });
  ok("date plan created", true);
  await page.screenshot({ path: `${SHOTS}/05-dates.png` });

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

  // 10. Arabic RTL
  await page.goto(BASE + "/ar/dashboard");
  await page.waitForTimeout(3000);
  const dir = await page.evaluate(() =>
    document.documentElement.getAttribute("dir"),
  );
  ok("ar locale is RTL", dir === "rtl");
  await page.screenshot({ path: `${SHOTS}/07-arabic.png` });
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
