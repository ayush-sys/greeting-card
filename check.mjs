import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import anniversary from "./cards/anniversary.json" with { type: "json" };
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--autoplay-policy=no-user-gesture-required"],
});
try {
  const page = await browser.newPage();
  // Exercise real browser playback without contacting the music bucket.
  const silence = Buffer.alloc(44 + 16000);
  silence.write("RIFF");
  silence.writeUInt32LE(silence.length - 8, 4);
  silence.write("WAVEfmt ", 8);
  silence.writeUInt32LE(16, 16);
  silence.writeUInt16LE(1, 20);
  silence.writeUInt16LE(1, 22);
  silence.writeUInt32LE(8000, 24);
  silence.writeUInt32LE(16000, 28);
  silence.writeUInt16LE(2, 32);
  silence.writeUInt16LE(16, 34);
  silence.write("data", 36);
  silence.writeUInt32LE(silence.length - 44, 40);
  await page.route("**/music", (route) =>
    route.fulfill({ contentType: "audio/wav", body: silence }),
  );
  page.on("pageerror", (e) => console.error(e));
  page.setDefaultTimeout(30000);
  const url = process.env.TEST_URL || "http://127.0.0.1:3000";
  await page.goto(url);
  const audio = page.locator("audio");
  await page.waitForFunction(
    () => document.querySelector("audio")?.currentTime > 0,
  );
  await page.getByRole("button", { name: "Pause music" }).click();
  await page.locator(".gift").click();
  await page.waitForSelector(".story");
  assert(await audio.evaluate((el) => el.paused));

  // Simulate a browser requiring user activation on subsequent visits.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!navigator.userActivation.hasBeenActive)
        return Promise.reject(
          new DOMException("Gesture required", "NotAllowedError"),
        );
      return play.call(this);
    };
  });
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
    assert(await audio.evaluate((el) => el.paused));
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
    const player = page.locator(".player");
    await page.waitForFunction(
      () =>
        !document.querySelector("audio").paused &&
        document.querySelector("audio").currentTime > 0,
    );
    await player.click();
    await page.getByRole("button", { name: "Play music" }).waitFor();
    assert(await page.locator("audio").evaluate((audio) => audio.paused));
    await player.click();
    await page.getByRole("button", { name: "Pause music" }).waitFor();
    await player.click();
    const toggle = page.getByRole("button", { name: "Dark mode" });
    const wasDark = (await toggle.getAttribute("aria-pressed")) === "true";
    await toggle.click();
    await page.waitForFunction(
      (before) =>
        document.documentElement.classList.contains("dark") !== before,
      wasDark,
    );
    const box = await page.locator(".card-controls").boundingBox();
    assert(box.y < 50 && box.x + box.width <= width && box.x > width / 2 - 10);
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
  const submit = page.locator('.night button[type="submit"]');
  assert(await submit.isDisabled());
  await page.locator("#wish").fill(" A lovely year ");
  await page.locator(".wish").screenshot({ path: "/tmp/greeting-wish.png" });
  if (preview) {
    const before = await page.locator(".wish").boundingBox();
    const started = Date.now();
    await submit.click();
    await page.getByText(/Preview complete/).waitFor();
    await page.locator(".burst i").first().waitFor();
    const after = await page.locator(".wish-confirmation").boundingBox();
    assert(Math.abs(before.height - after.height) < 2);
    await page.waitForTimeout(1500);
    assert.equal(await letter.count(), 0);
    await letter.waitFor({ timeout: 3000 });
    assert(Date.now() - started >= 2000);
    await page.waitForSelector(".stationery:focus");
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".stationery article"))
          .opacity === "1",
    );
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
    .filter({ hasText: anniversary.hero.title })
    .waitFor();
  await page.locator(".gift").click();
  await page.locator("#wish").waitFor();
  assert.equal(await page.locator(".note").count(), 3);
  assert.equal(await page.locator(".clock").count(), 0);
  assert.equal(
    await page.locator(".night-copy h2").innerText(),
    anniversary.countdown.title,
  );
  assert.equal(await letter.count(), 0);
  if (!process.env.TEST_URL) {
    await page
      .getByRole("button", { name: "Preview letter without saving" })
      .click();
    await page.getByText(/Preview complete/).waitFor();
    await letter.waitFor();
    assert.deepEqual(
      await letter.locator("p").allTextContents(),
      anniversary.letter.paragraphs,
    );
    assert((await letter.innerText()).trim().endsWith(anniversary.sender.name));
    const editor = await page.goto(url + "/editor");
    assert.equal(editor.status(), 404);
  }
  console.log("Passed");
} finally {
  await browser.close();
}
