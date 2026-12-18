import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: "3137", OPENAI_API_KEY: "" },
});
let browser;
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  if (process.env.TEST_MAP)
    await page.route("**/world_1492.geojson", (r) =>
      r.fulfill({
        path: process.env.TEST_MAP,
        contentType: "application/json",
      }),
    );
  await page.goto("http://127.0.0.1:3137");
  const click = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).click();
  await page.getByText(/[1-9][0-9,.]* Wikidata events/).waitFor();
  const api = await (
    await page.request.get("http://127.0.0.1:3137/api/events?q=Kursk")
  ).json();
  assert.ok(api.total >= 1);
  await click("Borders");
  await page
    .locator('select[aria-label="Border snapshot"]')
    .selectOption("1492");
  if (process.env.TEST_MAP) await page.locator(".map path").first().waitFor();
  await click("Atlas");
  const screenshot = async (name) => {
    if (process.env.QA_DIR)
      await page.screenshot({ path: process.env.QA_DIR + "/" + name + ".png" });
  };
  await page.evaluate(async () => {
    const i = new Image();
    i.src = "/scenes.png";
    await i.decode();
  });
  await screenshot("atlas");
  await click("Run simulation →");
  await click("Compare indicators →");
  await page.locator("table").waitFor();
  await screenshot("compare");
  await click("Change");
  await click("Political");
  await page.locator("aside select").nth(1).selectOption("586");
  assert.ok((await page.locator(".pane").nth(1).innerText()).includes("areas"));
  await click("Save branch");
  await click(/Columbus reaches India instead/);
  await click("+ Change another event");
  await page.getByPlaceholder("Search within filters").fill("Plassey");
  await click(/1757 · Battle of Plassey/);
  await click("Run simulation →");
  await click("Compare indicators →");
  await click("Save branch");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await click("Saved (2)");
  await click(/2 event\(s\)/);
  await page.locator("table").waitFor();
  assert.equal(await page.locator("aside .step").count(), 2);
  await click("Atlas");
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot("mobile");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser?.close();
  server.kill();
}
