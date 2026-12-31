import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e));
  page.setDefaultTimeout(30000);
  const url = process.env.TEST_URL || "http://127.0.0.1:3000";
  for (const width of [1440, 360, 390, 430]) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 900 : width === 360 ? 740 : 844,
    });
    await page.goto(url, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector(".gift");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "/tmp/greet" + width + ".png" });
    await page.locator(".gift").click();
    await page.waitForSelector(".story");
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    assert(
      await page.evaluate(
        () =>
          document.querySelector(".wish").getBoundingClientRect().top >
          document.querySelector(".night-copy").getBoundingClientRect().bottom,
      ),
    );
    assert.equal(await page.locator(".player").count(), 0);
  }
  await page.locator(".photo").first().click();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await page.locator("dialog[open] img").getAttribute("src"),
    await page.locator(".photo img").nth(1).getAttribute("src"),
  );
  await page.keyboard.press("Escape");
  const notes = page.locator(".note");
  const popup = page.getByRole("dialog");
  for (let i = 0; i < 3; i++) {
    await notes.nth(i).click();
    await popup.waitFor();
    assert.equal(
      await popup.locator("h3").innerText(),
      await notes.nth(i).innerText(),
    );
    assert((await popup.locator("p").innerText()).length > 0);
    if (i === 0) await page.keyboard.press("Escape");
    else if (i === 1) await page.mouse.click(5, 5);
    else await page.getByRole("button", { name: "Close note" }).click();
    await popup.waitFor({ state: "hidden" });
    assert(await notes.nth(i).evaluate((el) => el === document.activeElement));
  }
  const letter = page.locator(".stationery");
  assert.equal(await letter.count(), 0);
  const preview = await page.getByText(/Local preview/).count();
  const submit = page.locator(".night button");
  assert(await submit.isDisabled());
  await page.locator("#wish").fill(" A lovely year ");
  await page.locator(".wish").screenshot({ path: "/tmp/greeting-wish.png" });
  if (preview) {
    const started = Date.now();
    await submit.click();
    await page.getByText(/Preview complete/).waitFor();
    await page.locator(".burst i").first().waitFor();
    await page.waitForTimeout(1500);
    assert.equal(await letter.count(), 0);
    await letter.waitFor({ timeout: 3000 });
    assert(Date.now() - started >= 2000);
    await page.waitForSelector(".stationery:focus");
    await page.waitForFunction(
      () =>
        document.querySelector(".stationery").getBoundingClientRect().top <
        innerHeight,
    );
  } else {
    await page.getByText(/Your wish will be saved/).waitFor();
    assert(await submit.isEnabled());
  }
  await page.goto(url + "?card=new-year");
  await page
    .locator("h1")
    .filter({ hasText: /Three Years/ })
    .waitFor();
  await page.locator(".gift").click();
  await page.locator("#wish").waitFor();
  assert.equal(await page.locator(".note").count(), 3);
  assert.equal(await page.locator(".clock").count(), 0);
  assert.doesNotMatch(
    await page.locator("main").innerText(),
    /Happy New Year|2027/,
  );
  if (!process.env.TEST_URL) {
    const editor = await page.goto(url + "/editor");
    assert.equal(editor.status(), 404);
  }
  console.log("Passed");
} finally {
  await browser.close();
}
