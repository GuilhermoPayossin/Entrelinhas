import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = "https://thankful-flower-025085210.4.azurestaticapps.net/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: "pt-BR",
    });
    assert.equal((await context.cookies()).length, 0);
    const page = await context.newPage();
    const failures = [];
    const voices = new Set();
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("response", (r) => {
      const url = new URL(r.url());
      if (
        url.origin !== new URL(base).origin ||
        url.pathname.startsWith("/.auth/") ||
        !r.ok()
      )
        failures.push([url.pathname, r.status()]);
      if (url.pathname.endsWith(".mp3") && r.ok()) voices.add(url.pathname);
    });
    const first = await page.goto(mobile ? base + "#/graves/dynamo/3/4" : base);
    assert.equal(first?.status(), 200);
    assert.equal(first?.request().redirectedFrom(), null);
    const preview = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    assert.equal(preview, base + "preview.jpg");
    if (!mobile) {
      await page.locator(".mystery:enabled").waitFor();
      assert.equal(await page.locator(".portrait").count(), 44);
      await page.locator('[data-hero="graves"]').click();
      await page.locator('[data-hero="dynamo"]').click();
      await page.locator(".confirm:enabled").click();
    } else {
      await page.getByRole("button", { name: "Reproduzir", exact: true }).tap();
    }
    await page.waitForFunction(() => {
      const a = document.querySelector("audio[data-main]");
      return a && !a.paused && !a.error && a.currentTime > 0.03;
    });
    await page.waitForFunction(
      () => document.querySelectorAll(".actor img[data-ready]").length === 2,
    );
    if (mobile) {
      await page.waitForFunction(() => location.hash.endsWith("/3/5"));
      await page.waitForFunction(
        () => document.querySelector("audio[data-main]").currentTime > 0.03,
      );
      assert.match(await page.locator(".pane p").innerText(), /Defina/i);
      assert(voices.size >= 2);
    }
    assert(voices.size > 0);
    assert.deepEqual(failures, []);
    console.log(
      mobile ? "Mobile deep link" : "Desktop hero selection",
      "OK",
      page.url(),
      voices.size,
      "audio files received",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
